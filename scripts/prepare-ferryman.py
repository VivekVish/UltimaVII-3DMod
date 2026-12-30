"""Dress the MetaHuman-derived skeleton from prepare-skeleton.py for the crossing.

The actor uses the skeleton's 16 joints. Export the skull and lower teeth
separately so the boatman can pivot them in deck space on the moving ferry.
Measurements below are in millimetres in the skeleton's rest pose.
"""
import gzip
import struct
from importlib import import_module
from io import BytesIO

import numpy as np
from numpy import cos, pi, sin
from PIL import Image

monsters = import_module('prepare-monsters')
smooth = monsters.smooth


def anatomy(model):
    raw = gzip.decompress((monsters.OUT/'skeleton.bin').read_bytes())
    magic, n, start, end = struct.unpack_from('<4sIII', raw)
    assert magic == b'SKL1' and 0 < start < end < n
    v = np.frombuffer(raw, '<i2', 3*n, 16).reshape(-1, 3)/16000
    color = np.frombuffer(raw, 'u1', 3*n, 16+6*n).reshape(-1, 3)/255
    joint = np.frombuffer(raw, 'u1', n, 16+9*n)
    faces = np.frombuffer(raw, '<u2', offset=16+10*n).reshape(-1, 3)
    spark = np.zeros(n, bool)
    spark[start:end] = True
    # Both cowls shade the crown, temples and the back of the jaw.
    x, y, z = v.T
    shade = .51*smooth((y-1.789)/.125)+.27*smooth((abs(x)-.067)/.055)
    under = (joint == 2) | (joint == 3)
    shade = (1-shade)*(.44+.56*smooth((z+.053)/.16))
    color[under] *= shade[under, None]
    # Cold light in the sockets, like the lamps on deck.
    color[spark] = [.045, .59, .69]
    color[spark & (v[:, 2] > .108)] = [.51, .98, 1]
    # Omit the rib cage, pelvis and thighs entirely enclosed by wool.
    limbs = np.isin(joint, [5, 6, 8, 9, 11, 12, 14, 15])
    for slot, take, bone in [('skull', (joint == 2) & ~spark, 2), ('mandible', joint == 3, 3),
                             ('sparks', spark, 2), ('bones', limbs, None)]:
        visible = faces[take[faces].all(1)]
        used, compact = np.unique(visible.ravel(), return_inverse=True)
        skin = None
        if bone is None:
            skin = np.zeros((len(used), 8), 'u1')
            skin[:, 0], skin[:, 4] = joint[used], 255
        model.add(slot, v[used], compact.reshape(-1, 3), color[used], bone, skin=skin)


def weave():
    y, x = np.mgrid[:192, :192]
    twill = 7*cos((x+y)*pi/2) + 6*sin((2*y-x)*pi/3) + 5*cos(y*pi)
    luminance = np.clip(220 + twill + np.random.default_rng(952).normal(0, 12, x.shape), 0, 255)
    out = BytesIO()
    Image.fromarray(luminance.astype('u1')).save(out, 'JPEG', quality=89)
    return out.getvalue()


# Linear pigments. Shading at seams and in the valleys of folds is baked in.
wool = np.array([.049, .048, .084])
mantle = np.array([.064, .065, .108])
braid = np.array([.41, .236, .083])
lining = np.array([.007, .006, .014])
sea = np.array([.03, .22, .236])


def blend(a, b, weight):
    w = np.rint(255*weight).astype(int)
    return np.c_[a+0*w, b+0*w, w*0, w*0, 255-w, w, w*0, w*0].astype('u1')


class Cloth:
    """Collect tube sections into one skinned batch with a shared wool weave."""
    def __init__(self):
        self.panels = []
        self.count = 0

    def panel(self, rows, n, shape, reverse=False):
        # Each ring ends with a duplicate vertex for the texture seam.
        t, i = np.mgrid[0:rows, 0:n+1].reshape(2, -1)
        a = 2*pi*i/n
        x, y, z, dye, weights = shape(t, a)
        v = np.c_[x, y, z]
        skin = blend(weights, 0, t*0) if np.isscalar(weights) else weights
        # Lay the grain along each seam, following the entire folded length.
        grid = v.reshape(rows, n+1, 3)
        course = np.linalg.norm(np.diff(grid, axis=0), axis=2).mean(1)
        around = np.linalg.norm(np.diff(grid, axis=1), axis=2).sum(1).max()
        uv = np.c_[i/n*round(around/245), np.r_[0, course.cumsum()][t]/245]
        ids = monsters.loops(rows, n+1)
        # Leave the strip between the coincident ends unstitched.
        ids = ids[np.ptp(ids % (n+1), axis=1) == 1]
        if not reverse:
            ids = ids[:, ::-1]
        self.panels.append((v/1000, ids+self.count, dye, skin, uv))
        self.count += len(v)

    def save(self, model):
        v, ids, color, skin, uv = map(np.vstack, zip(*self.panels))
        model.add('robe', v, ids, color, None, uv=uv, texture=weave(), skin=skin, rough=.93)


def robe(cloth):
    # The hem can follow each shin independently during a stride. The fabric
    # between the legs shares their movement, with the waist fixed to the hip.
    rings = [
        (78, 354, 289), (84, 356, 290), (88, 355, 289), (96, 351, 287), (104, 351, 286),
        (109, 350, 286), (116, 346, 283), (141, 338, 277), (191, 316, 260),
        (297, 289, 243), (411, 269, 220), (514, 252, 201), (644, 232, 184),
        (770, 219, 169), (872, 204, 157), (944, 184, 142), (986, 179, 140),
        (1022, 184, 142), (1055, 194, 148), (1094, 196, 148), (1150, 207, 148),
        (1235, 221, 157), (1332, 240, 166), (1431, 254, 151), (1489, 204, 129),
        (1498, 130, 106), (1502, 23, 37)]
    def skirt(t, a):
        y, w, d = np.array(rings)[t].T
        low = smooth((953-y)/895)
        ripple = a+.032*sin(5*a+y/201)+.017*cos(2*a-y/174)
        fold = .62*cos(14*ripple)+.37*sin(9*ripple)+.21*sin(23*ripple)
        drape = 1+(.052+.03*low)*fold
        x, z = w*sin(a)*drape, d*cos(a)*drape
        y = y + low**4*(19*cos(a)+13*sin(4*a+.55)+5*sin(11*a)+4*sin(21*a))
        shade = (.86+.28*fold)*(1-.44*smooth((y-1220)/106))
        shade *= 1-.44*np.exp(-((y-984)/64)**2)
        color = wool*shade[:, None]
        color[t == 2] = braid*.69
        color[t == 4] = braid*.51
        # Blend into the back above the sash and into each thigh at the knee.
        side = smooth((x+166)/332)
        # At most four influences per vertex. Shift from hip to thighs
        # before the cloth starts following the shins.
        leg = smooth((943-y)/410)
        shin = smooth((530-y)/342)
        thigh = leg-shin
        w = np.rint(255*np.c_[thigh*(1-side), thigh*side, shin*(1-side), 1-leg+shin*side])
        joints = np.tile([4, 10, 5, 11], (len(t), 1))
        joints[y >= 530, 3] = 0
        w[np.arange(len(t)), w.argmax(1)] += 255-w.sum(1)
        skin = np.c_[joints, w].astype('u1')
        torso = y >= 944
        skin[torso] = blend(0, 1, smooth((y[torso]-956)/165))
        return x, y, z, color, skin
    cloth.panel(len(rings), 112, skirt)


def sleeves(cloth):
    # Turn the cuffs back inside the opening to leave room for the ulna,
    # radius and each phalanx. The shoulder cap disappears under the cape.
    rings = [(973, 22, 30), (936, 76, 90), (897, 98, 113), (874, 105, 123),
             (862, 110, 128), (867, 114, 131), (874, 115, 131), (879, 114, 132),
             (888, 114, 130), (894, 113, 130), (901, 112, 129), (928, 105, 122),
             (984, 93, 112), (1058, 82, 98), (1101, 91, 101), (1121, 86, 93),
             (1135, 85, 97), (1160, 88, 101), (1232, 98, 112), (1300, 105, 119),
             (1373, 108, 122), (1448, 87, 101), (1492, 45, 74), (1508, 14, 29)]
    for sign, upper in [(-1, 7), (1, 13)]:
        def sleeve(t, a):
            h, w, d = np.array(rings)[t].T
            high = smooth((h-1116)/353)
            cuff = smooth((1120-h)/251)
            fold = .7*cos(7*a+.006*h+sign)+.27*sin(11*a+h*.002)
            r = 1+fold*.048
            x = sign*(248-43*high)+w*sin(a)*r
            z = d*cos(a)*r-14*cuff
            y = h+cuff*(34*cos(a)-9*sign*sin(a)+5*fold)
            color = wool*(.98+.28*fold-.51*high)[:, None]
            color[t < 4] = lining
            color[(t == 6) | (t == 9)] = braid*.83
            return x, y, z, color, blend(upper+1, upper, smooth((h-1051)/136))
        cloth.panel(len(rings), 52, sleeve)


def cape(cloth):
    rings = [(1294, 354, 207), (1297, 361, 213), (1304, 363, 216), (1310, 363, 216),
             (1321, 362, 215), (1326, 361, 214), (1333, 361, 214), (1360, 358, 208),
             (1401, 341, 202), (1444, 315, 187), (1482, 271, 178), (1506, 244, 168),
             (1513, 230, 166), (1523, 237, 177), (1532, 236, 179), (1541, 218, 167),
             (1558, 210, 156), (1580, 194, 133), (1595, 139, 108), (1597, 34, 42)]
    def shoulder(t, a):
        h, w, d = np.array(rings)[t].T
        front = np.maximum(0, cos(a))
        lift = smooth((1558-h)/260)
        fold = .6*sin(10*a+.009*h)+.44*cos(16*a-.007*h)+.33*sin(6*a)
        r = 1+.038*fold
        x, z = w*sin(a)*r, d*cos(a)*r
        y = h+lift*(81*abs(sin(a))-42*front**6+7*fold)-35*front**3
        y -= smooth((h-1440)/145)*(23+26*front+18*front**2)
        y -= smooth((h-1540)/55)*(59-43*front)
        shade = (1+.22*fold)*(1-.74*smooth((h-1465)/130))
        color = mantle*shade[:, None]
        color[(t == 2) | (t == 5)] = braid*.82
        color[t == 3] = sea*.46
        arm = np.where(x < 0, 7, 13)
        weight = smooth((abs(x)-181)/155)*smooth((1501-h)/170)*.78
        return x, y, z, color, blend(1, arm, weight)
    cloth.panel(len(rings), 112, shoulder)


def hood(cloth):
    # From nape to visor, then back into the dark lining. The peak extends
    # over the brow, with a low opening that clears the moving lower teeth.
    rings = [(-244, .12, .19), (-236, 76, 114), (-208, 132, 182), (-158, 171, 224),
             (-92, 192, 248), (-25, 200, 257), (34, 202, 264), (94, 201, 260),
             (138, 195, 254), (163, 191, 247), (180, 183, 238), (186, 179, 233),
             (190, 175, 229), (193, 172, 226), (194, 170, 224), (195, 167, 221),
             (195, 164, 218), (194, 161, 215), (190, 158, 212), (183, 156, 211),
             (170, 155, 211), (141, 158, 213), (95, 162, 218), (51, 164, 220),
             (2, 143, 202), (-25, 100, 146), (-43, .12, .19)]
    def cowl(t, a):
        depth, w, h = np.array(rings)[t].T
        top, side = cos(a), sin(a)
        peak = np.maximum(0, top)**20
        fold = .52*sin(7*a+depth/185)+.24*cos(11*a)+.28*sin(5*a-.3)
        r = 1+.041*fold+.044*peak
        x = w*side*r*(1-.094*top)
        y = 1733+h*top*r
        z = depth+smooth((depth+116)/248)*(27*top+14*peak+8*fold)
        color = mantle*(.97+.22*fold)[:, None]
        color[t > 18] = lining
        color[t > 21] = [.003, .003, .008]
        color[(t == 11) | (t == 17)] = .92*braid
        edge = (t > 11) & (t < 17)
        color[edge] = sea*.42
        stitch = edge & (np.abs(cos(18*a))-.047*abs(t-14) > .89)
        color[stitch] = braid
        return x, y, z, color, 2
    cloth.panel(len(rings), 216, cowl, reverse=True)


def regalia(cloth):
    # Wrap the waist once in gathered silk and cross the ends of the sash.
    for sign in (-1, 1):
        def sash(t, a):
            w = np.array([0, 3, 5, 3, 2, 5, 1, 3, 0])[t]+sign*2
            x = (199+w)*sin(a)
            y = 983+8*(t-4)+sign*(x*.109+7*sin(2*a+.014*t))
            z = (155+w)*cos(a)
            color = [.059, .079, .094]*(.81+.15*sin(5*a+t)+.06*w)[:, None]
            color[(t == 1) | (t == 7)] = braid*.57
            return x, y, z, color, blend(0, 1, smooth((y-956)/165))
        cloth.panel(9, 96, sash)

    # Gilt edging and a sea-glass clasp echo the one worn at the helm.
    def cord(t, a):
        u = (t-36)/36
        x = u*259
        y = 1338+114*u*u+5*sin(a)
        z = 223-61*u*u-66*u**6+5*cos(a)
        color = braid*(.96+.24*cos(44*pi*u))[:, None]
        return x, y, z, color, 1
    cloth.panel(73, 10, cord)

    def clasp(t, a):
        r, depth = np.array([(26, 191), (49, 211), (51, 218), (49, 225), (46, 226),
                             (44, 224), (39, 224), (38, 227), (35, 230), (32, 228),
                             (30, 226), (28, 230), (21, 237), (12, 241), (.2, 242)])[t].T
        relief = np.maximum(cos(12*a), 0)**4
        depth += 5*relief*(t == 5)
        color = braid*(1.13+.17*cos(a)-.61*(t == 6)-.76*(t == 10))[:, None]
        glass = t > 10
        color[glass] = sea*(1.1+.6*cos(a[glass])+.34*cos(8*a[glass]))[:, None]
        return r*sin(a), 1340+r*cos(a), depth, color, 1
    cloth.panel(15, 96, clasp, reverse=True)


if __name__ == '__main__':
    model = monsters.Model('ferryman')
    anatomy(model)
    cloth = Cloth()
    robe(cloth)
    sleeves(cloth)
    cape(cloth)
    hood(cloth)
    regalia(cloth)
    cloth.save(model)
    model.save()
