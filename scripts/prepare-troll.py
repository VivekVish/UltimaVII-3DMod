"""Fit the Atelier MetaHuman body to the shape 533 troll.

Run with the same Python environment and local body export as prepare-headless.py.
The creature's tunic, shoulder fur and wraps remain on the game's rig.
"""
import argparse
from importlib import import_module
from pathlib import Path

import numpy as np

atelier = import_module('prepare-headless')
monsters = import_module('prepare-monsters')
bell, ramp = atelier.bell, atelier.ramp


def sculpt(points, w):
    # Translate the lowered A-pose from the Headless to the troll. Calves
    # and forearms must meet the original straps even at full extension.
    xx, y, z = (points*1000).T
    sign, x = np.sign(xx), abs(xx)
    legs = w[:, 2:5].sum(1) + w[:, 8:11].sum(1)
    arms = w[:, 5:8].sum(1) + w[:, 11:].sum(1)
    trunk = 1-legs-arms
    height = np.interp(y, [0, 91, 469, 852, 1318, 1436], [0, 86, 500, 914, 1440, 1552])
    width = x*1.27
    depth = z*1.20
    # Align ankles and knees, add weight to the thighs and calves.
    sock = bell(y, 177, 59)
    calf = bell(y, 360, 128)
    shank = 1.33+.34*sock-.10*calf+.15*ramp(y, 423, 557)
    lx = 171+11*calf+4*sock+(x-116)*shank
    # The lower rim of the tunic flares to 274 mm on either side.
    lx -= 55*bell(height, 707, 150)*ramp(lx, 90, 310)
    lz = z*(1.11+.14*sock+.15*calf)+26*sock+26*calf
    # Squeeze the calf and wrist only where a leather band bears on it.
    pressure = ramp(height, 121, 152)*ramp(height, 252, 213)
    radius = np.hypot((lx-177)/74, lz/78)
    scale = 1-pressure*(1-1/np.maximum(1, radius))
    lx = 177+(lx-177)*scale
    lz *= scale
    width += legs*(lx-width)
    depth += legs*(lz-depth)
    # The knuckles hang near the knees. Broaden the deltoids and offset
    # the wrist towards the centre of the leather bindings.
    sleeve = bell(y, 663, 87)
    upper = ramp(y, 1020, 1320)
    ax = 409-43*upper+(x-310-14*sleeve+9*upper)*(1.28+.34*sleeve)
    az = (z-13*sleeve-11*bell(y, 963, 95))*(1.33-.34*ramp(y, 621, 545))
    ay = np.interp(y, [360, 598, 953, 1318, 1436], [505, 731, 1082, 1440, 1552])
    pressure = ramp(ay, 693, 721)*ramp(ay, 881, 851)
    taper = np.clip(ay-724, 0, 119)
    radius = np.hypot((ax-407)/(65+.22*taper), az/(78+.18*taper))
    scale = 1-pressure*(1-1/np.maximum(1, radius))
    ax = 407+(ax-407)*scale
    az *= scale
    # Keep the shoulder cap inside the fur as the arm rises.
    width += arms*(ax-width)
    depth += arms*(az-depth)
    height += arms*(ay-height)
    return np.c_[sign*width, height, depth]*.001, trunk


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    args = parser.parse_args()
    source, triangles = atelier.body(args.source)
    p, weights = atelier.fit(source)
    p, weights = atelier.smooth(p, triangles, weights)
    p, trunk = sculpt(p, weights)
    n = atelier.normals(p, triangles)
    # Match the warm russet head and darken the contacts under the cuffs.
    x, y, z = p.T
    limb = weights[:, 5:8].sum(1) + weights[:, 11:].sum(1)
    shade = .36+.64*atelier.occlusion(p, n)
    shade *= 1-.21*limb*bell(y, .785, .095)-.23*(1-limb)*bell(y, .19, .056)
    shade *= 1-.18*limb*bell(y, .572, .076)-.24*(1-limb)*bell(y, .039, .10)
    shade *= 1+.093*np.sin(133*x+19*y)*np.sin(119*y-91*z)
    shade *= 1+np.random.default_rng(533).normal(0, .046, len(p))
    shade *= 1-.2*ramp(y, 1.34, 1.47)
    color = shade[:, None]*[.373, .112, .052]
    joint = limb*bell(y, 1.08, .06) + (1-limb)*bell(y, .506, .081)
    color *= 1+joint[:, None]*[.07, -.041, -.046]
    # Keep the underlayer in the tunic's leather colour between panels.
    liner = ramp(y+.17*abs(x), .814, .844)*(1-limb)
    color += liner[:, None]*([.075, .032, .012]-color)

    # Reserve joints 2 and 3 for the independently fitted head and jaw.
    index = np.argsort(-weights, axis=1)[:, :4]
    strengths = np.take_along_axis(weights, index, axis=1)
    joints = index+2*(index>=2)
    influence = np.rint(strengths*255/strengths.sum(1)[:, None])
    influence[:, 0] += 255-influence.sum(1)
    assert np.isfinite(influence).all() and influence.min() >= 0
    skin = np.c_[joints, influence].astype('u1')
    # Omit the torso enclosed by the tunic.
    triangles = triangles[~(trunk[triangles] > .97).all(1)]
    used, compact = np.unique(triangles.ravel(), return_inverse=True)
    model = monsters.Model('troll-body')
    model.add('body', p[used], compact.reshape(-1, 3), color[used], None, skin=skin[used])
    monsters.OUT.mkdir(exist_ok=True)
    model.save()


if __name__ == '__main__':
    main()
