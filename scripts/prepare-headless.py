"""Fit the Avatar Atelier MetaHuman body to the shape 514 rig.

Run with Python, NumPy, Pillow and SciPy. Pass a local copy of the UE editor's
conforming body export (little-endian vertex/index counts, XYZ float32 cm,
uint32 triangle indices). Only the dressed monster export goes in the mod.
"""
import argparse
from importlib import import_module
from pathlib import Path
import struct

import numpy as np
from scipy.sparse import coo_matrix


def ramp(v, start, end):
    u = np.clip((v-start)/(end-start), 0, 1)
    return u*u*(3-2*u)


def bell(v, center, spread):
    return np.exp(-((v-center)/spread)**2)


def body(source):
    with source.open('rb') as f:
        n, m = struct.unpack('<II', f.read(8))
        if (n, m) != (30455, 182448):
            raise ValueError('Expected a MetaHuman Creator body in the Atelier rest pose')
        p = np.fromfile(f, '<f4', n*3).reshape(-1, 3).astype(float)
        t = np.fromfile(f, '<u4', m).reshape(-1, 3)
    # Follow the open collar edge in winding order. Fill in the missing
    # shoulder girdle with a low, continuous arch from clavicles to back.
    edges = (t.ravel(), np.roll(t, -1, axis=1).ravel())
    adj = coo_matrix((np.ones(m), edges), shape=(n, n)).tocsr()
    order = dict(zip(*(adj > adj.T).nonzero()))
    rim = [next(iter(order))]
    for _ in range(len(order)-1):
        rim.append(order[rim[-1]])
    assert len(rim) == 92 and rim[0] == order[rim[-1]]
    ring = np.array(rim)
    points, faces = [p], [t]
    tip = np.array([0., -2., 157.5])
    start = n
    for a in np.linspace(0, np.pi/2, 14)[1:-1]:
        q = tip + (p[rim]-tip)*np.cos(a)
        q[:, 2] = p[rim, 2] + (tip[2]-p[rim, 2])*np.sin(a)
        q[:, 2] += 1.05*np.sin(2*a)*bell(abs(q[:, 0]), 7.5, 5.)
        points.append(q)
        nxt = np.arange(start, start+len(rim))
        faces.extend([np.c_[ring, nxt, np.roll(ring, -1)],
                      np.c_[nxt, np.roll(nxt, -1), np.roll(ring, -1)]])
        ring = nxt
        start += len(rim)
    points.append(tip[None, :])
    faces.append(np.c_[ring, np.full(len(rim), start), np.roll(ring, -1)])
    return np.vstack(points), np.vstack(faces).astype(int)


def fit(p):
    xx, y, z = p.T
    sign, x = np.sign(xx), abs(xx)
    # Work in millimetres in the local space of the game's bind pose.
    # The creature has a deep chest and a compact waist under a hide belt.
    height = np.interp(z, [0, 8, 52, 93, 103, 128, 144, 158],
                          [4, 91, 469, 852, 934, 1164, 1318, 1436])
    chest = ramp(z, 108, 141)
    out = x * (8.8 + 5.0*chest + 1.65*bell(z, 121, 10))
    d = y - np.interp(z, [92, 102, 114, 128, 140, 154], [2, 2, 4, 1.8, -.8, -1.3])
    front = (9.2 + 3.65*chest)*d
    # Emphasise the pectorals, obliques and scapulae. Taper into the
    # centre line instead of leaving an opening where a neck would be.
    pec = bell(x, 8.6, 6.8)*bell(z, 136.5, 5.5)
    belly = bell(x, 4.5, 3.8)*sum(bell(z, h, 2.9) for h in (111, 118, 125))
    blade = bell(x, 9, 5.9)*bell(z, 141, 8)
    front += ramp(y, 3, 10)*(22*pec + 13*belly - 9*bell(x, 0, 1.2)*chest)
    front -= ramp(y, -3, -9)*(19*blade + 5*bell(x, 0, 2)*np.cos(1.38*z))
    front -= 22*ramp(z, 123, 158)
    # Feet in the export point outwards. Straighten their long axes to
    # place the balls of both feet over the gait solver's contact points.
    foot = ramp(z, 21, 8)
    leg = ramp(z, 93, 69)
    axis = np.interp(z, [8, 38, 54, 73, 90], [14.1, 14.4, 12.2, 10.6, 10])
    across = x - axis - .214*y*foot
    width = 10.8 + 2.7*bell(z, 35, 12) + 4*foot
    out += leg*(116 + across*width - out)
    behind = np.interp(z, [8, 24, 40, 54, 80], [0, 2, 2, 1.9, 3.6])
    front += leg*((y-behind)*(12.5-2.65*foot)-front)
    # Convert the A-pose to lowered arms. The elbow is already bent in
    # the source, so use a second tangent from the elbow to fingertips.
    reach = .61*(x-20)-.792*(z-144)
    lateral = .792*(x-20)+.61*(z-144)
    fore = .8*(reach-29)+.6*y
    depth = .8*y-.6*(reach-29)
    elbow = ramp(reach, 19, 35)
    wrist = ramp(fore, 20, 26)
    arm = ramp(x, 17.2, 23.2)
    arm = np.maximum(arm, ramp(x, 17.8, 20)*ramp(z, 142, 134))
    arm *= ramp(z, 72, 86)*np.maximum(ramp(z, 118, 130), ramp(x, 22, 30))
    radius = 16.4 + 4.6*bell(reach, 1, 8) + 2.9*bell(reach, 13, 7) + 2.1*bell(fore, 8, 6)
    radius += 1.8*wrist
    ax = 271 + 38*ramp(reach, -6, 14)
    ax += radius*(lateral - .85*elbow)
    az = (y+2.25)*(1-elbow) + (depth-.5)*elbow
    az = az*radius - 9*wrist
    ax -= 34*ramp(fore, 34, 44)
    ay = 1318 - 12.6*reach + 18*bell(reach, -5, 6)
    ay += elbow*(953 - 15.25*fore + 3.3*np.maximum(0, fore-23) - ay)
    out += arm*(ax-out)
    front += arm*(az-front)
    height += arm*(ay-height)

    # Paint smooth skinning envelopes in the source pose, before the
    # arms approach the sides. Order matches createHeadless().
    w = np.zeros((len(p), 14))
    spine = ramp(z, 93, 108)
    for side, start in ((-1, 2), (1, 8)):
        same = sign == side
        thigh = same*ramp(z, 96, 75)*ramp(x, 0, 4)*(1-arm)
        knee, ankle = ramp(z, 59, 45), ramp(z, 14, 5)
        shoulder = same*arm*ramp(reach+.46*lateral, -6, 12)
        forearm = ramp(reach, 22, 35)
        w[:, start:start+6] = np.c_[thigh*(1-knee), thigh*(knee-ankle), thigh*ankle,
                                       shoulder*(1-forearm), shoulder*(forearm-wrist),
                                       shoulder*wrist]
    w[:, 1] = (1-w.sum(1))*spine
    w[:, 0] = 1-w.sum(1)
    return np.c_[sign*out, height, front]*.001, w


def smooth(p, t, w):
    # Even out the collar and arm transitions without blurring fingers.
    edges = (t.ravel(), np.roll(t, -1, axis=1).ravel())
    adj = coo_matrix((np.ones(t.size), edges), shape=(len(p), len(p))).tocsr()
    assert (adj != adj.T).nnz == 0
    adj = adj.multiply(1/adj.sum(axis=1))
    x, y, z = p.T
    mask = .52*ramp(y, 1.09, 1.26) + .36*bell(y, .88, .10)
    for _ in range(6):
        p += (adj@p - p)*mask[:, None]
        w += (adj@w - w)*.45
    return p, w


def normals(p, t):
    a, b, c = p[t].transpose(1, 0, 2)
    cross = np.cross(b-a, c-a)
    n = np.zeros_like(p)
    for col in t.T:
        np.add.at(n, col, cross)
    return n / np.linalg.norm(n, axis=1, keepdims=True)


def occlusion(p, n):
    # Bake soft contact shadows on the inner arms and between the toes.
    lit, total = np.zeros((2, len(p)))
    for i in range(80):
        angle = i*2.399963
        z = (i+.5)/40 - 1
        u = np.array([np.cos(angle), np.sin(angle), 0])
        v = np.array([-u[1]*z, u[0]*z, np.sqrt(1-z*z)])
        d = np.cross(u, v)
        px, py = ((p@a*87).astype(int)+160 for a in (u, v))
        depth = p@d
        front = np.full((320, 320), -2.)
        np.maximum.at(front, (px, py), depth)
        light = np.maximum(0, n@d)
        lit += light*ramp(front[px, py]-depth, .031, .006)
        total += light
    return lit/total


def paint(p, n, w):
    x, y, z = p.T
    hand = w[:, 7] + w[:, 13]
    foot = w[:, 4] + w[:, 10]
    tone = .42 + .58*occlusion(p, n)
    tone *= 1 - .33*hand - .28*foot - .31*bell(y, .915, .045)
    color = tone[:, None]*[.365, .151, .079]
    # Highlight the knuckles, shoulders, and sternum. Redden the elbows
    # and knees, which have a thinner layer between skin and bone.
    limb = w[:, 5:8].sum(1) + w[:, 11:].sum(1)
    red = limb*bell(y, .95, .09) + (1-limb)*bell(y, .476, .052)
    color *= 1+red[:, None]*[.16, -.09, -.12]
    color *= 1+bell(y, 1.35, .17)[:, None]*[.08, .09, .10]
    # Dark leather under the split skirt, including the underside.
    covered = ramp(y, .929, .896)*ramp(y+.18*abs(x), .776, .797)
    covered *= 1-w[:, 5:8].sum(1)-w[:, 11:].sum(1)
    color += covered[:, None]*([.056, .025, .012]-color)
    return color


def talons(p, t, weights, rgb):
    # Each nail grows on the last finger segment and curls back towards
    # the palm. Anchor it to the same wrist as its fingertip.
    points, faces, skin, colors = [p], [t], [weights], [rgb]
    offset = len(p)
    u, a = np.meshgrid(np.linspace(0, 1, 9), np.arange(10)*np.pi/5, indexing='ij')
    u, a = u.ravel(), a.ravel()
    i = np.arange(80)
    j = i+1-(i % 10 == 9)*10
    tris = np.vstack([np.c_[i, j, i+10], np.c_[j, j+10, i+10]])
    for k, joint in ((-1, 7), (1, 13)):
        for x, y, z in [(220, 426, -71), (215, 392, -37), (224, 373, 20),
                        (234, 384, 69), (236, 453, 119)]:
            r = (.01+1-u)**.72
            tip = np.c_[k*(x+13-u*54), y-4-27*u+28*u*u+10*r*np.cos(a), z+12*r*np.sin(a)]
            points.append(tip*.001)
            faces.append((tris if k == -1 else tris[:, ::-1])+offset)
            offset += len(tip)
            w = np.zeros((len(tip), 14))
            w[:, joint] = 1.
            skin.append(w)
            colors.append(np.outer(.25+.75*u, [.72, .54, .29]))
    return tuple(map(np.vstack, (points, faces, skin, colors)))


def pack(p, t, w, rgb):
    monsters = import_module('prepare-monsters')
    monsters.OUT.mkdir(exist_ok=True)
    model = monsters.Model('headless')
    joints = np.argsort(-w, axis=1)[:, :4]
    strengths = np.take_along_axis(w, joints, axis=1)
    weights = np.rint(strengths*255/strengths.sum(1)[:, None])
    weights[:, 0] += 255-weights.sum(1)
    assert np.isfinite(weights).all() and weights.min() >= 0
    skin = np.c_[joints, weights].astype('u1')
    model.add('body', p, t, rgb, None, skin=skin)
    model.save()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    args = parser.parse_args()
    source, t = body(args.source)
    p, w = fit(source)
    p, w = smooth(p, t, w)
    n = normals(p, t)
    pack(*talons(p, t, w, paint(p, n, w)))


if __name__ == '__main__':
    main()
