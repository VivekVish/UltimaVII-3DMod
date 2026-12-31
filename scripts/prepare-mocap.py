"""Fit 100STYLE BVH recordings to the mod's procedural human rig.

Run python scripts/prepare-mocap.py <100STYLE directory> with NumPy and SciPy.
See dist/first-person/people/CREDITS.md for the sources and license.
"""
import csv
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation

OUT = Path(__file__).resolve().parents[1] / 'dist' / 'first-person'


def recording(folder, style, action):
    with (folder / 'Frame_Cuts.csv').open() as cuts:
        row = next(r for r in csv.DictReader(cuts) if r['STYLE_NAME'] == style)
    path = folder / style / f'{style}_{action}.bvh'
    if not path.is_file():
        path = folder / path.name
    # The Xsens files all have the same intrinsic YXZ order. Read the
    # offsets from each take instead of assuming identical body dimensions.
    joints, parents = {}, []
    with path.open() as bvh:
        for line in bvh:
            tokens = line.split()
            if tokens[0] in ('ROOT', 'JOINT'):
                parents.append(tokens[1])
            elif tokens[0] == 'End':
                parents.append(None)
            elif tokens[0] == 'OFFSET' and parents[-1]:
                parent = parents[-2] if len(parents) > 1 else None
                joints[parents[-1]] = parent, np.array(tokens[1:], float)
            elif tokens[0] == 'CHANNELS' and tokens[-3:] != ['Yrotation', 'Xrotation', 'Zrotation']:
                raise ValueError(f'Unexpected joint order in {path}')
            elif tokens[0] == '}':
                parents.pop()
            elif tokens[0] == 'MOTION':
                break
        first, stop = (int(row[f'{action}_{key}']) for key in ('START', 'STOP'))
        frames = np.loadtxt(bvh, skiprows=2 + first, max_rows=stop - first)

    positions, rotations = {}, {}
    for i, (name, (parent, offset)) in enumerate(joints.items(), start=1):
        local = Rotation.from_euler('YXZ', frames[:, i*3:i*3+3], degrees=True)
        positions[name] = frames[:, :3] if not parent else positions[parent] + rotations[parent].apply(offset)
        rotations[name] = local if not parent else rotations[parent] * local
    return positions, rotations


def arm(vector):
    # A relaxed arm points down, and swings towards +Z on negative X.
    x, y, z = vector.T
    return np.arctan2(-z, -y), np.arctan2(x, np.hypot(y, z))


def tracks(positions, rotations, idle):
    hips = positions['Hips']
    yaw = np.unwrap(rotations['Hips'].as_euler('YXZ')[:, 0])
    facing = np.full_like(yaw, yaw.mean()) if idle else gaussian_filter1d(yaw, 18)
    local = Rotation.from_euler('Y', -facing[:,None])
    p = {key: local.apply(v - hips) for key, v in positions.items()}

    # Collapse four spine joints and both clavicles onto the trunk.
    x, y, z = p['Neck'].T
    pitch = np.arctan2(z, y)
    roll = np.arctan2(-x, np.hypot(z, y))
    span = p['LeftShoulder'] - p['RightShoulder']
    twist = np.arctan2(-span[:, 2], span[:, 0])
    torso = Rotation.from_euler('XYZ', np.column_stack((pitch, twist, roll)))
    centre = hips.mean(axis=0) if idle else gaussian_filter1d(hips, 18, axis=0)
    lateral = local.apply(hips - centre)[:, 0] / 100  # cm to model units
    curves = [pitch, twist, roll, lateral]
    for side in ('Right', 'Left'):
        upper = torso.inv().apply(p[side+'Elbow'] - p[side+'Shoulder'])
        fore = torso.inv().apply(p[side+'Wrist'] - p[side+'Elbow'])
        bend, spread = arm(upper)
        shoulder = Rotation.from_euler('XZ', np.column_stack((bend, spread)))
        curves.extend([bend, spread, *arm(shoulder.inv().apply(fore))])
    if not idle:
        # Express ankle travel and hip compression as fractions of leg
        # length. The runtime adapts these to each costume's dimensions.
        length = sum(np.linalg.norm(p[a] - p[b], axis=1).mean() for a, b in
                     [('LeftHip', 'LeftKnee'), ('LeftKnee', 'LeftAnkle')])
        for side in ('Right', 'Left'):
            ankle = side + 'Ankle'
            height = positions[ankle][:, 1]
            floor = np.percentile(height, 5)
            roll = rotations[ankle].as_euler('YXZ')[:, 1]
            curves.extend([p[ankle][:, 2] / length, (height-floor) / length, roll])
        curves.append(1 - (hips[:, 1] - floor) / length)
    return np.column_stack(curves), p, yaw


def stride(folder, style, action):
    positions, rotations = recording(folder, style, action)
    curves, p, yaw = tracks(positions, rotations, False)

    def contacts(side):
        # At phase zero the planted left boot passes under the hips.
        ankle = side + 'Ankle'
        z = p[ankle][:, 2]
        i, = np.where((z[:-1] >= 0) & (z[1:] < 0) & (positions[ankle][:-1, 1] < 16))
        return i + z[i] / (z[i] - z[i+1])

    left, right = contacts('Left'), contacts('Right')
    period = np.median(np.diff(left))
    cycles = []
    for a, b in zip(left, left[1:]):
        middle = right[(a < right) & (right < b)]
        if len(middle) != 1 or abs(b - a - period) > .2 * period:
            continue
        if abs((middle[0] - a) / (b - a) - .5) > .09:
            continue
        # Reject corners, starts and stops. Align each half separately
        # so the two support feet coincide with the gait solver's timing.
        facing = yaw[int(a):int(b)]
        if abs(facing[-1] - facing[0]) > .32 or np.ptp(facing) > .6:
            continue
        t = np.interp(np.arange(32), [0, 16, 32], [a, middle[0], b])
        i = t.astype(int)
        cycles.append(curves[i] + (curves[i+1] - curves[i]) * (t-i)[:, None])
    if len(cycles) < 3:
        raise ValueError(f'No steady stride in {style}_{action}')
    clip = np.median(cycles, axis=0)
    # Remove residual lean into the path and close the seam on the circle.
    clip[:, 1:4] -= clip[:, 1:4].mean(axis=0)
    return gaussian_filter1d(clip, 1, axis=0, mode='wrap')


def idle(folder, style):
    curves, _, _ = tracks(*recording(folder, style, 'ID'), True)
    # Keep a second of overlap at each join. Idle plays at 10 samples/s.
    clip = gaussian_filter1d(curves, 3, axis=0)[::6]
    blend = .5 - .5 * np.cos(np.linspace(0, np.pi, 10))[:, None]
    clip[:10] = clip[-10:] * (1 - blend) + clip[:10] * blend
    return clip[:-10]


def bake(folder):
    neutral = idle(folder, 'Neutral')
    rest = neutral.mean(axis=0)
    walk = stride(folder, 'Neutral', 'FW')
    clips = {
        'walk': walk,
        'run': stride(folder, 'Neutral', 'FR'),
        'march': stride(folder, 'March', 'FW'),
        'old': stride(folder, 'Old', 'FW'),
        'idle': neutral,
        'stand': idle(folder, 'ArmsBySide'),
    }
    rows = ['// Derived from 100STYLE by Ian Mason (CC BY 4.0). See people/CREDITS.md.',
            '// Generated by scripts/prepare-mocap.py. Milliradians and millimetres.',
            '// Trunk XYZ, hip shift, then upper arm XZ and elbow XZ (right, left).',
            '// Strides append ankle Z, lift, roll (right, left) and hip drop.',
            '// Travel and drop are in thousandths of the character’s leg length.']
    for name, clip in clips.items():
        # A scanned character already has a rest pose. Store movements
        # relative to that pose instead of baking in the performer's stance.
        if name in ('idle', 'stand'):
            clip -= clip.mean(axis=0)
        else:
            clip[:, :len(rest)] -= rest
            clip[:, 1:4] -= clip[:, 1:4].mean(axis=0)
        rows.append(f'export const {name}=new Int16Array([')
        rows.extend('  ' + ','.join(map(str, frame)) + ',' for frame in np.rint(1000*clip).astype(int))
        rows.append(']);')
    (OUT / 'people-mocap-data.js').write_text('\n'.join(rows) + '\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    bake(Path(sys.argv[1]))
