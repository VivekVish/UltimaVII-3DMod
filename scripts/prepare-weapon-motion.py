"""Retarget CMU swordplay and archery, plus ACCAD defense and gestures. See finishers/CREDITS.md."""
import io
import sys
import zipfile
from pathlib import Path

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation

OUT = Path(__file__).resolve().parents[1] / 'dist' / 'first-person' / 'finishers'
JOINTS = (
    'Hips Spine1 Neck1 Head LeftArm LeftForeArm LeftHand RightArm RightForeArm RightHand '
    'LeftUpLeg LeftLeg LeftFoot LeftToeBase RightUpLeg RightLeg RightFoot RightToeBase'
).split()

# Original take, start and stop at 30 Hz, heading, active range within
# the excerpt, contacts (release for the bow). Stops are exclusive.
CUTS = {
    'diagonal':  ('02_07', 180, 242, -16, 0, 62, (40,)),
    'sword7':    ('02_07',   0,  65, -24, 0, 65, (42,)),
    'doublecut': ('02_07', 301, 387, -20, 0, 86, (26, 65)),
    'lowsweep':  ('02_07', 445, 540, -20, 3, 88, (22, 53)),
    'turncut':   ('02_09',   4,  98,  25, 11, 93, (62,)),
    'sword9':    ('02_09', 151, 249,  42, 12, 80, (45,)),
    'sword8':    ('02_08',   3,  82, -48, 6, 76, (56,)),
    'bow':       ('79_86',  62, 138, None, 0, 76, (49,)),
}

# The recording has wrists but no blade. Frame, yaw about Y from +Z
# and elevation in degrees. More than 90 degrees carries the head of
# the hammer over the crown without reversing its direction.
ORIENTATIONS = {
    'diagonal': [
        (0, 49, -16), (9, 14, 52), (21, -110, 55), (25, -119, 48), (31, -73, 63),
        (36, -36, 46), (40, -9, 14), (43, 28, -18), (48, 82, -34), (54, 92, -31),
        (61, 54, -15),
    ],
    'sword7': [
        (0, 8, 27), (9, 6, 78), (19, 3, 136), (24, 3, 141), (31, 3, 112),
        (35, 3, 79), (39, 3, 32), (42, 3, 0), (47, 3, -31), (52, 4, -38),
        (58, 5, -28), (64, 6, 3),
    ],
    'doublecut': [
        (0, -17, -12), (9, -66, 23), (15, -100, 21), (20, -66, 15), (24, -22, 6),
        (27, 22, -4), (34, 105, -11), (39, 113, 1), (47, 83, 20), (55, 106, 13),
        (60, 67, 7), (64, 9, -3), (68, -52, -9), (75, -115, 4), (85, -64, 32),
    ],
    'lowsweep': [
        (0, -19, 36), (9, -108, 4), (15, -91, -14), (20, -28, -15), (23, 17, -13),
        (31, 98, -6), (37, 115, 6), (43, 89, 0), (49, 47, -10), (52, 9, -15),
        (55, -35, -15), (64, -106, -6), (73, -66, 2), (83, 1, 28), (94, 5, 45),
    ],
    'sword8': [
        (0, 5, 38), (7, -12, 35), (19, -58, 21), (30, -129, 9), (35, -148, 6),
        (42, -126, 6), (49, -81, -10), (54, -18, -8), (57, 22, -2), (62, 89, 12),
        (68, 117, 23), (78, 76, 40),
    ],
    'sword9': [
        (0, -4, -12), (7, 59, -26), (14, 95, -19), (24, 130, 4), (30, 115, 2),
        (36, 65, -18), (41, 23, -27), (44, -2, -10), (49, -47, 28), (56, -84, 62),
        (63, -41, 48), (72, -5, 5), (80, 22, 1), (97, 16, 35),
    ],
    'turncut': [
        (0, -5, 40), (16, 0, 31), (25, 29, 22), (36, 96, 13), (45, 137, 4),
        (50, 131, -3), (56, 72, -10), (60, 25, -5), (63, -7, 1), (69, -72, 11),
        (73, -88, 21), (81, -39, 27), (93, 15, 21),
    ],
}


def recording(source, guard=False):
    order = 'ZXY' if guard else 'ZYX'
    joints, parents = {}, []
    with io.StringIO(source) as bvh:
        for line in bvh:
            row = line.split()
            if not row:
                continue
            if row[0] in ('ROOT', 'JOINT'):
                parents.append(row[1])
            elif row[0] == 'End':
                parents.append(None)
            elif row[0] == 'OFFSET' and parents[-1]:
                parent = parents[-2] if len(parents) > 1 else None
                joints[parents[-1]] = parent, np.array(row[1:], float)
            elif row[0] == 'CHANNELS' and row[-3:] != [axis+'rotation' for axis in order]:
                raise ValueError(f'Expected {order} rotation channels')
            elif row[0] == '}':
                parents.pop()
            elif row[0] == 'MOTION':
                break
        next(bvh)
        if round(1 / float(next(bvh).split()[-1])) != (30 if guard else 120):
            raise ValueError(f'Unexpected BVH frame rate')
        frames = np.loadtxt(bvh, skiprows=0 if guard else 1)  # CMU conversion adds a T-pose.

    positions, rotations = {}, {}
    for i, (name, (parent, offset)) in enumerate(joints.items(), start=1):
        local = Rotation.from_euler(order, frames[:, 3*i:3*i+3], degrees=True)
        positions[name] = frames[:, :3] if not parent else positions[parent] + rotations[parent].apply(offset)
        rotations[name] = local if not parent else rotations[parent] * local
    if guard:
        positions['Neck1'] = positions['Neck']
    return np.stack([positions[joint] for joint in JOINTS], axis=1)


def cmu(folder, take):
    path = folder / (take + '.bvh')
    if not path.is_file():
        path = folder / ('0' + take[:2]) / path.name
    poses = recording(path.read_text())
    sigma = 1.25 if take == '79_86' else 1.8
    return gaussian_filter1d(poses, sigma, axis=0)[::4]


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def wrist(p, i):
    return p[:, i] + .19 * (p[:, i] - p[:, i-1])


def floor(p):
    return p[:, [12, 13, 16, 17], 1].min()


def align(take, start, stop, heading):
    p = take[start:stop].copy()
    origin = p[0, 0].copy()
    if heading is None:
        # Align archery along the draw just before the release.
        dx, _, dz = (wrist(take, 6) - wrist(take, 9))[100:111].mean(axis=0)
        yaw = np.arctan2(dx, dz)
        origin[1] = floor(take)
        scale = 1.62 / (np.median(take[:20, 3, 1]) - origin[1])
    else:
        yaw = np.radians(heading)
        origin[1] = floor(p)
        scale = .066  # Subject 02 scaled to the fitted human rig.
    p = Rotation.from_euler('Y', -yaw).apply((p - origin).reshape(-1, 3)).reshape(p.shape)
    return np.round(p * scale, 3)


def weapon(name, p, two_hands):
    if name == 'bow':
        grip, string = wrist(p, 6), wrist(p, 9)
        aim = unit(grip + [0, .089, 0] - string)
        # Start in guard, then follow the draw. The bow holds its line
        # after the arrow leaves the string.
        blend = np.clip((np.arange(len(p)) - 6) / 15, 0, 1)[:, None]
        direction = unit(aim * blend + [0, 0, 1] * (1 - blend))
        release = CUTS[name][-1][0]
        direction[release+1:] = direction[release]
        axis = unit(gaussian_filter1d(direction, .86, axis=0))
        return grip, string, axis, unit([0, 1, 0] - axis * axis[:, 1:2])

    key, yaw, pitch = np.array(ORIENTATIONS[name]).T
    yaw, pitch = np.radians(PchipInterpolator(key, [yaw, pitch], axis=1)(np.arange(len(p))))
    axis = np.column_stack((np.sin(yaw)*np.cos(pitch), np.sin(pitch), np.cos(yaw)*np.cos(pitch)))
    axis = unit(gaussian_filter1d(axis, .85, axis=0))
    normal = {'sword7': [1, 0, 0], 'diagonal': [.69, .72, 0], 'sword9': [.74, .67, 0]}
    edge = unit(np.cross(normal.get(name, [-.12, .99, .06]), axis))
    if name in ('sword9', 'turncut'):
        edge = -edge

    right = p[:, 9] + .063 * unit(p[:, 9] - p[:, 8])
    left = p[:, 6] + .063 * unit(p[:, 6] - p[:, 5])
    if two_hands:
        grip = (right + left) / 2
        return grip, grip + .082 * axis, axis, edge
    return right, left, axis, edge


def facing(p, left, right):
    dx, _, dz = (p[:, right] - p[:, left]).T
    return np.unwrap(np.arctan2(dz, -dx))


def posture(p):
    # The game faces +X. A positive y-axis turn advances the right shoulder.
    turn = facing(p, 4, 7)
    twist = facing(p, 10, 14)
    x, y, z = (p[:, 2] - p[:, 0]).T
    forward = x * np.sin(turn) + z * np.cos(turn)
    sideways = x * np.cos(turn) - z * np.sin(turn)
    lean = np.arctan2(forward, y)
    roll = np.arctan2(-sideways, np.hypot(forward, y))
    return turn, twist, lean, roll


def tracks(p, grip, off, axis, edge):
    turn, twist, lean, roll = posture(p)
    base = p[:, 0] * [1, 0, 1]
    channels = [p[:, 0] - p[0, 0], grip-base, off-base, axis, edge, p[:, 16]-base, p[:, 12]-base]
    stage = [v[:, [2, 1, 0]] * [1, 1, -1] for v in channels]
    return np.column_stack([*stage, turn, twist, lean, roll])


def bake(folder):
    lines = ['// CMU Graphics Lab. See CREDITS.md and scripts/prepare-weapon-motion.py.',
             '// Millimetres, unit vectors × 1000, milliradians. Cues are fractions of each take.',
             '// Hip travel, grip, offhand, weapon axis, edge, right and left ankle,',
             '// shoulder and hip yaw, trunk pitch and roll.',
             'export const weaponClips={']
    recordings = {take: cmu(folder, take) for take in sorted({cut[0] for cut in CUTS.values()})}
    for name, (take, start, stop, heading, a, b, hits) in CUTS.items():
        p = align(recordings[take], start, stop, heading)
        grip = weapon(name, p, take == '02_07')
        curves = tracks(p[a:b], *(v[a:b] for v in grip))
        # Keep both endpoints and approximately 15 samples per second.
        last = len(curves) - 1
        samples = CubicSpline(np.arange(last+1), curves)(np.linspace(0, last, len(curves)//2+1))
        assert samples.shape[1] == 25 and np.isfinite(samples).all()
        first = f'first:{hits[0]-a}/{last},' if len(hits) > 1 else ''
        lines.append(f'  {name}:{{{first}hit:{hits[-1]-a}/{last},frames:new Int16Array([')
        lines.extend('    ' + ','.join(map(str, row)) + ',' for row in np.rint(samples*1000).astype(int))
        lines.append('  ])},')
    lines.append('}')
    (OUT / 'weapon-motion-data.js').write_text('\n'.join(lines)+'\n', encoding='utf-8', newline='\n')


def guards(archive):
    # Take one pivot, one full pair of backward steps and the active
    # portion of the slip and block. Locomotion still owns all footfalls.
    clips = {
        'pivot':   ('E1_TurnAroundRight',  63,  69, 104),
        'retreat': ('E5_Retreat',          32,  91, 121),
        'slip':    ('E19_DodgeLeft',        5,  14,  59),
        'block':   ('E11_BlockLeftHigh',    5,  17,  47),
    }
    lines = ['// Adapted from the ACCAD Open Motion Project (CC BY 3.0). See finishers/CREDITS.md.',
             '// Generated by scripts/prepare-weapon-motion.py. Deltas from the ready pose.',
             '// Pitch, roll, twist (mrad), hip drop, shield lift, sword lift (mm).']
    with zipfile.ZipFile(archive) as z:
        for key, (name, rest, first, last) in clips.items():
            p = recording(z.read('Male2_' + name + '.bvh').decode(), guard=True) * (1.75 / 171)
            turn, twist, lean, roll = posture(p)
            hip = p[:, 0, 1]
            curves = np.column_stack([lean, roll, turn-twist, -hip, p[:, 6, 1]-hip, p[:, 9, 1]-hip])
            curves -= curves[rest:rest+4].mean(axis=0)
            sample = gaussian_filter1d(curves, 1.2, axis=0)[first:last+1:3]
            if key == 'retreat':
                # The leading and trailing boots alternate under a continuous guard.
                sample -= np.linspace(-.5, .5, len(sample))[:, None] * (sample[-1] - sample[0])
            lines.append(f'export const {key}=new Int16Array([')
            lines.extend('  ' + ','.join(map(str, row)) + ',' for row in np.rint(sample*1000).astype(int))
            lines.append('])')
    (OUT.parent / 'guard-motion-data.js').write_text('\n'.join(lines)+'\n', encoding='utf-8', newline='\n')


def gestures(archive):
    # Speaker gestures are relative to her relaxed arms, in torso space.
    # Keep the two forearms independent so the accent can be one-handed.
    with zipfile.ZipFile(archive) as z:
        p = recording(z.read('Female1_D3_ConversationGestures.bvh').decode(), guard=True)
    turn, _, lean, roll = posture(p)
    torso = Rotation.from_euler('YXZ', np.column_stack([turn, lean, roll]))

    def arm(delta):
        x, y, z = delta.T
        return np.arctan2(-z, -y), np.arctan2(x, np.hypot(y, z))

    angles = []
    for shoulder, elbow, wrist in [(7, 8, 9), (4, 5, 6)]:
        x, z = arm(torso.inv().apply(p[:, elbow] - p[:, shoulder]))
        fore = torso.inv().apply(p[:, wrist] - p[:, elbow])
        local = Rotation.from_euler('XZ', np.column_stack([x, z])).inv().apply(fore)
        angles.extend([x, z, *arm(local)])
    curves = np.column_stack(angles)
    curves -= curves[120:135].mean(axis=0)
    lines = ['// Adapted from the ACCAD Open Motion Project (CC BY 3.0). See finishers/CREDITS.md.',
             '// Generated by scripts/prepare-weapon-motion.py. Right and left upper arm and elbow XZ in mrad.',
             'export const gestures={']
    for key, first, last in [('explain', 136, 198), ('emphasis', 630, 720), ('welcome', 990, 1091)]:
        take = gaussian_filter1d(curves[first:last], 1.5, axis=0)
        sample = CubicSpline(np.arange(len(take)), take)(np.linspace(0, len(take)-1, 20))
        lines.append(f'  {key}:new Int16Array([')
        lines.extend('    ' + ','.join(map(str, row)) + ',' for row in np.rint(sample*1000).astype(int))
        lines.append('  ]),')
    lines.append('}')
    (OUT.parent / 'people-gesture-data.js').write_text('\n'.join(lines)+'\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    bake(Path(sys.argv[1]))
    if len(sys.argv) > 2:
        guards(Path(sys.argv[2]))
    if len(sys.argv) > 3:
        gestures(Path(sys.argv[3]))
