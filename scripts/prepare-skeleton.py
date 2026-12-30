"""Bake the replacement skeleton from the fitted MetaHuman in cast/npc-001.bin.

Run from the repository root with NumPy, SciPy, scikit-image and fast-simplification.
The cranium, eye spacing and dental arches use the cast model. Each neck, torso
and limb bone is an original sculpt in the coordinates of the existing rig.
"""
from pathlib import Path
import gzip
import json
import struct

import fast_simplification
import numpy as np
from scipy import ndimage
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import ConvexHull
from skimage.measure import marching_cubes

ROOT = Path('dist/first-person')


def portrait():
    with gzip.open(ROOT / 'cast/npc-001.bin', 'rb') as f:
        meta = json.loads(f.read(struct.unpack('<I', f.read(4))[0]))
        data = f.read()

    def decode(offset, count, width):
        planes = np.frombuffer(data, 'u1', count*2*width, offset)
        raw = planes.reshape(width*2, count).T.copy().view('<u2')
        return np.cumsum(raw, axis=0, dtype='u2')

    def parts(name):
        for p in meta['parts']:
            if p['slot'] == name:
                offset, start, span = p['pos']
                points = start + span*(decode(offset, p['vertices'], 3)/65535)
                tris = decode(p['index'], p['indices'], 1).reshape(-1, 3)
                yield points*1000, tris

    # Undo the fitted portrait's yaw and centre space on the eyes.
    eyes = np.array([(p.min(0)+p.max(0))*.5 for p, _ in parts('eyes')])
    right = eyes[0]-eyes[1]
    distance = np.linalg.norm(right)
    right /= distance
    forward = np.cross(right, [0, 1, 0])
    up = np.cross(forward, right)

    def orient(points):
        return (points-eyes.mean(0)) @ np.stack([right, up, forward]).T

    face, _ = next(parts('face'))
    teeth, tri = next(parts('teeth'))
    # The arches are independent, even where they overlap the tongue.
    edges = tri.ravel(), np.roll(tri, 1, axis=1).ravel()
    graph = csr_matrix((np.ones(tri.size), edges), shape=(len(teeth),)*2)
    labels = connected_components(graph, directed=False)[1]
    arches = []
    for row in (np.argmax(teeth[:, 1]), np.argmin(teeth[:, 1])):
        ids = np.flatnonzero(labels == labels[row])
        faces = tri[labels[tri[:, 0]] == labels[row]]
        arches.append((orient(teeth[ids]), np.searchsorted(ids, faces)))
    return orient(face), distance/2, arches


def minimum(a, b, smooth):
    return np.minimum(a, b)-np.maximum(smooth-np.abs(a-b), 0)**2/(4*smooth)


class Sculpt:
    """Blend ellipsoids and tapered sweeps to retain a closed surface per joint."""

    def __init__(self, low, high, step):
        self.low = np.array(low)
        self.step = step
        dims = np.ceil((np.array(high)-self.low)/step).astype(int)
        self.field = np.full(dims, 150, dtype='f')
        self.axes = [np.arange(size, dtype='f')*step+x for size, x in zip(dims, low)]

    def stamp(self, a, b, radii, end, blend, cut):
        delta = np.array(b)-a
        scale = np.asarray(radii, dtype='f')
        pad = scale*max(end, 1)+blend+2*self.step
        lo = np.maximum(0, np.floor((np.minimum(a, b)-pad-self.low)/self.step)).astype(int)
        hi = np.ceil((np.maximum(a, b)+pad-self.low)/self.step).astype(int)
        region = tuple(slice(i, j) for i, j in zip(lo, hi))
        axes = np.ix_(*(axis[s]-x for axis, s, x in zip(self.axes, region, a)))
        h = 0
        if np.any(delta):
            h = np.clip(sum(d*x for d, x in zip(delta, axes))/float(delta@delta), 0, 1)
        d2 = sum(((x-h*d)/r)**2 for x, d, r in zip(axes, delta, scale))
        d = (np.sqrt(d2)-1-h*(end-1))*scale.min()
        old = self.field[region]
        old[:] = -minimum(-old, d, blend) if cut else minimum(old, d, blend)

    def orb(self, p, radii, blend=3, cut=False):
        self.stamp(p, p, radii, 1, blend, cut)

    def line(self, *knots, blend=3, flat=(1, 1, 1), cut=False):
        for a, b in zip(knots, knots[1:]):
            self.stamp(a[:3], b[:3], np.array(flat)*a[3], b[3]/a[3], blend, cut)

    def surface(self, triangles):
        values = ndimage.gaussian_filter(self.field, .66)
        v, f, _, _ = marching_cubes(values, 0)
        v = v*self.step+self.low
        if len(f) > triangles:
            v, f = fast_simplification.simplify(v, f.copy(), target_count=triangles)
        return v, f


# Bone indices correspond to skeleton() in people-depths.js.
pieces = []


def emit(part, joint, paint=1):
    v, f = part
    pieces.append((v, f, joint, np.ones_like(v)*paint))


def paired(part, joint, paint=1):
    v, f = part
    emit((v*[-1, 1, 1], f[:, ::-1]), joint, paint)
    emit((v, f), joint+6, paint)


def skull():
    face, eye, arches = portrait()
    s = Sculpt([-100, -90, -205], [100, 130, 58], 1.2)
    # Project the portrait hull along the forward axis. Strip the ears,
    # nose tip and lips before thinning the outer shell to the bone.
    x, y, z = face.T
    use = (y > -66) & ((y > 10) | (np.abs(x) < 76)) & ((y > 6) | (z < 19))
    hull = ConvexHull(face[use])
    X, Y, Z = np.ix_(*s.axes)
    near = np.full((len(X), Y.shape[1], 1), -220.)
    far = np.full_like(near, 60.)
    for a, b, c, bias in hull.equations:
        if abs(c) < 1e-7:
            continue
        depth = -(a*X+b*Y+bias)/c
        if c > 0:
            np.minimum(far, depth, out=far)
        else:
            np.maximum(near, depth, out=near)
    envelope = (near <= Z) & (Z <= far)
    s.field[:] = s.step*(ndimage.distance_transform_edt(~envelope) -
                         ndimage.distance_transform_edt(envelope))+6
    # Reduce the skull base progressively from occiput to the eye sockets.
    s.field[:] = -minimum(-s.field, Y+50-.38*(Z+115), 22)
    for k in (-1, 1):
        s.orb((k*71, -14, -37), (23, 46, 46), 9, True)
        s.orb((k*53, -44, -85), (13, 15, 14), 7)
        s.orb((k*53, -38, -62), (14, 9, 25), 7)
        s.orb((k*eye, -1, -17), (30, 31, 34), 6)
        # Zygomatic arch, infraorbital rim and frontal process.
        s.line((k*64, -32, -74, 5), (k*68, -30, -40, 4), (k*63, -25, -16, 7),
               (k*52, -22, 1, 11), (k*34, -27, 9, 9), (k*16, -20, 14, 10), blend=6)
        s.line((k*58, -25, -6, 9), (k*60, 4, -8, 7), (k*56, 15, -5, 10), blend=5)
        s.line((k*5, 12, 18, 11), (k*26, 16, 17, 11), (k*45, 21, 7, 9),
               (k*57, 15, -5, 8), flat=(1, .77, 1), blend=6)
        s.line((k*17, 16, 13, 10), (k*12, -16, 15, 10), (k*20, -39, 7, 12),
               (k*31, -49, -5, 8), blend=8)
        s.line((k*49, -25, -2, 9), (k*30, -44, 1, 9), (k*27, -58, -6, 9),
               (k*18, -59, 9, 8), (0, -59, 13, 7), blend=7)
        s.orb((k*16, -47, 1), (17, 17, 14), 7)
        s.line((k*23, -58, 4, 9), (k*30, -59, -8, 9), (k*33, -60, -22, 8),
               (k*35, -52, -28, 7), (k*34, -34, -15, 9), blend=5)
    s.orb((0, -39, 0), (25, 22, 24), 6)
    s.line((0, 13, 19, 8), (0, -9, 21, 7), (0, -20, 29, 5), blend=5)
    s.orb((0, -60, -4), (34, 7, 24), 5)
    # Excavate real sockets. The rear wall catches little illumination.
    for k in (-1, 1):
        s.line((k*eye, -3, 26, 21), (k*eye, -2, 1, 21), (k*(eye-3), -2, -20, 15),
               flat=(1.07, .94, 1), blend=2, cut=True)
        s.line((k*3, -28, 33, 6), (k*6, -44, 17, 8), (k*4, -42, -8, 8), blend=3, cut=True)
        s.orb((k*30, -34, 13), (2.2, 2.3, 4), 1, True)
    s.line((0, -21, 35, 5), (0, -34, 18, 8), (0, -39, -2, 8), blend=3, cut=True)
    # Recess a crooked fracture in the outer table of the forehead.
    path = [(-33, 23), (-34, 36), (-27, 45), (-29, 53), (-23, 57),
            (-27, 61), (-19, 75), (-22, 78), (-15, 88), (-8, 91)]
    crack = []
    for x, y in path:
        i, j = np.rint((np.array([x, y])-s.low[:2])/s.step).astype(int)
        z = s.axes[2][np.flatnonzero(s.field[i, j] < 0)[-1]]
        crack.append((x, y, z+1.1, 1.35))
    s.line(*crack, blend=.5, cut=True)
    v, f = s.surface(10700)
    x, y, z = v.T
    socket = np.hypot((abs(x)-eye)/25, (y+1)/23)
    hollow = np.clip((1.18-socket)*5, 0, 1)*np.clip((17-z)/17, 0, 1)*np.clip((z+54)/14, 0, 1)
    nose = (abs(x)<14) & (y < -20) & (y > -52) & (z < 16) & (z > -22)
    pigment = (1-.965*np.maximum(hollow, nose))[:, None]
    for a, b in zip(crack, crack[1:]):
        edge = np.subtract(b[:3], a[:3])
        point = v-a[:3]
        t = np.clip(point@edge/(edge@edge), 0, 1)
        dist = np.linalg.norm(point-t[:, None]*edge, axis=1)
        pigment *= 1-.65*np.exp(-dist[:, None]**2/4)
    scale = 1.5
    offset = np.array([0, 1750, 122])
    emit((v*scale+offset, f), 2, pigment)

    # A mobile jaw with separate condyles and a strong angle behind the teeth.
    s = Sculpt([-85, -144, -76], [85, -16, 45], 1.1)
    for k in (-1, 1):
        s.line((k*54, -42, -55, 7), (k*52, -61, -46, 6), (k*49, -88, -40, 7),
               (k*39, -98, -23, 8), (k*22, -105, 4, 10), (0, -107, 12, 11),
               flat=(.87, 1.23, 1), blend=5)
        s.line((k*48, -45, -24, 3), (k*47, -71, -28, 7), (k*41, -85, -21, 9),
               (k*25, -91, -1, 7), (k*14, -93, 8, 7), (0, -94, 10, 7), blend=5)
        s.orb((k*49, -76, -35), (6, 16, 16), 6)
        s.line((k*22, -94, 5, 8), (k*30, -93, -7, 8),
               (k*34, -90, -22, 7), (k*47, -81, -28, 8), blend=5)
        s.orb((k*55, -41, -55), (9, 5, 5), 3)
        s.orb((k*7, -110, 17), (9, 7, 5), 4)
        s.orb((k*24, -99, 11), (2, 2, 6), 1, True)
    v, f = s.surface(2600)
    emit((v*scale+offset, f), 3)
    for i, (v, f) in enumerate(arches):
        v[:, 0] *= 1.24
        v[:, 1] += 3 if i == 0 else -3
        v[:, 2] += 2
        x, y, z = v.T
        paint = np.where((y < -65) & (y > -90), 1.3, .68)[:, None]
        emit((v*scale+offset, f), i+2, paint)
    # The game portrait ends just behind the premolars. Carry each arch
    # back to the ramus with individual worn crowns.
    for i in range(2):
        for k in (-1, 1):
            s = Sculpt([-45, -104, -35], [45, -50, 16], 1)
            for j in range(3):
                y = -70-j*.3 if i == 0 else -85+j*.2
                s.orb((k*(30+j*.83), y, -4-9*j), (5, 7.5, 5), .5)
            v, f = s.surface(280)
            emit((v*scale+offset, f), i+2, 1.1)
    for k in (-1, 1):
        p = k*eye
        s = Sculpt([p-11, -11, -19], [p+11, 11, -1], 1)
        s.orb((p, -1, -10), (4.8, 5.5, 4.2))
        v, f = s.surface(140)
        emit((v*scale+offset, f), 2, [2, 0, 0])



def trunk():
    s = Sculpt([-200, 760, -156], [200, 1060, 140], 2)
    s.line((0, 992, -66, 37), (0, 949, -74, 42), (0, 861, -88, 8), flat=(1, 1, .62))
    for k in (-1, 1):
        # Scooped iliac wings and a pair of open obturator foramina.
        s.orb((k*100, 964, -52), (75, 65, 39), 10)
        s.line((k*62, 991, -72, 18), (k*111, 1022, -68, 15), (k*159, 1015, -34, 18),
               (k*176, 975, -6, 13), (k*149, 944, 2, 14), blend=10)
        s.line((k*70, 987, -59, 35), (k*137, 954, -32, 34), (k*138, 945, 11, 25),
               (k*106, 895, -6, 34), (k*81, 831, -34, 20), (k*30, 836, 44, 14),
               (k*12, 864, 65, 17), blend=13)
        s.line((k*115, 891, -5, 24), (k*64, 876, 37, 15), (0, 868, 64, 14), blend=7)
        s.orb((k*80, 983, 0), (70, 56, 55), 9, True)
        s.orb((k*132, 893, 3), (25, 24, 24), 6, True)
        for j in range(3):
            s.orb((k*(23-3*j), 961-23*j, -72), (6, 6, 35), 2, True)
    emit(s.surface(3100), 0)

    s = Sculpt([-113, 946, -170], [113, 1699, 74], 1.9)
    for j in range(24):
        t = j/23
        y = 991+649*(1.26*t-.26*t*t)
        z = -57-36*np.sin((t-.118)*np.pi*1.89)
        w = 32-14*t
        s.orb((0, y, z), (w, 17-7*t, w*.76), .5)
        s.line((0, y, z-8, 12), (0, y-6, z-31, 11), (0, y-14, z-57+8*t, 5), blend=5)
        for k in (-1, 1):
            s.line((k*14, y, z-11, 11), (k*24, y+7, z-28, 8),
                   (k*(48-10*t), y+5, z-34, 6), blend=4)
    emit(s.surface(8100), 1, .87)
    s = Sculpt([-246, 1030, -185], [246, 1540, 189], 2.1)
    for k in (-1, 1):
        for i in range(12):
            # Follow each rib from the thoracic spine to the sternum.
            # Ribs 8–10 meet the costal margin, the final two end freely.
            fullness = np.sin(.274*i+.36)
            radius, depth = 93+88*fullness, 76+68*fullness
            y = 1467-29*i
            arc = []
            limit = 1 if i < 7 else [.85, .76, .68, .51, .37][i-7]
            for a in np.linspace(0, limit, 17):
                x = 16+(radius-16)*np.sin(a*np.pi)**.87
                z = -depth*np.cos(a*np.pi)+(depth-87)*max(0, 1-a*5)
                drop = 63*a-11*np.sin(2*np.pi*a)-max(0, a-.79)*92
                arc.append((k*x, y-drop, z, (7+2*np.sin(a*np.pi))*(.8 if i>9 else 1)))
            if i >= 10:
                arc[-1] = (*arc[-1][:3], 3)
            s.line(*arc, flat=(.86, 1, .73), blend=1.4)
            if 7 <= i <= 9:
                s.line(arc[-1], (k*78, 1195, 111, 8), (k*43, 1230, 131, 7),
                       (k*16, 1252, 145, 8), blend=2)
        # The clavicles have an S curve. The shoulder blades end in a
        # broad acromion above each moving humeral head.
        s.line((k*9, 1462, 95, 13), (k*55, 1472, 105, 10), (k*115, 1478, 73, 8),
               (k*174, 1482, 24, 10), (k*205, 1481, 13, 14), blend=5)
        for j in range(9):
            q = j/8
            s.line((k*(82+30*q), 1456-129*q, -146+6*q, 9),
                   (k*(149-21*q), 1458-122*q, -118-9*q, 10),
                   (k*(193-65*q), 1436-100*q, -62-66*q, 10),
                   flat=(1, 1.3, .53), blend=5)
        s.line((k*85, 1437, -149, 6), (k*151, 1455, -131, 11),
               (k*198, 1466, -72, 17), (k*214, 1478, -25, 16),
               (k*218, 1475, 8, 14), blend=5)
        s.line((k*175, 1432, -76, 12), (k*198, 1440, -21, 17), blend=5)
    s.line((0, 1461, 97, 20), (0, 1429, 105, 22), (0, 1361, 131, 14),
           (0, 1298, 144, 20), (0, 1248, 144, 11), (0, 1228, 139, 3),
           blend=6, flat=(1, 1, .51))
    emit(s.surface(10400), 1)


def legs():
    s = Sculpt([30, 430, -82], [222, 960, 86], 1.8)
    s.orb((127, 894, 2), (27, 29, 27), 5)
    s.line((129, 893, 0, 19), (167, 864, 4, 21), (174, 884, 2, 17), blend=6)
    s.line((166, 866, 3, 24), (154, 791, 10, 18), (134, 663, 15, 16),
           (122, 564, 6, 19), (116, 501, 1, 33), blend=11)
    s.line((135, 828, -11, 10), (141, 755, -7, 4), (126, 604, -4, 3), blend=3)
    for k in (-1, 1):
        s.orb((116+21*k, 496, -4), (21, 28, 37), 8)
    paired(s.surface(1350), 4)
    s = Sculpt([41, 45, -98], [199, 564, 93], 1.7)
    s.line((111, 469, 0, 31), (108, 414, 4, 21), (107, 312, 0, 15),
           (112, 168, 1, 13), (111, 89, 0, 22), blend=6)
    s.line((105, 453, 20, 12), (109, 366, 15, 5), (112, 177, 12, 3), blend=3)
    s.orb((116, 466, -9), (41, 12, 29), 8)
    s.orb((117, 495, 37), (21, 23, 11), 2)
    s.line((157, 452, -11, 14), (148, 355, -14, 7), (148, 182, -8, 6),
           (151, 103, -5, 10), (149, 77, 2, 13), blend=2)
    paired(s.surface(1360), 5)
    s = Sculpt([40, -11, -100], [209, 128, 224], 1.3)
    s.line((121, 39, -43, 26), (124, 46, -9, 27), (126, 65, 0, 26), blend=4)
    for j in range(5):
        x, z = 81+j*20, 154-j*5
        w = 8.3-j*.77
        s.orb((102+11*j, 47-j*3, 33+j), (12, 16, 19), 1)
        s.line((101+j*12, 48-j*4, 50, w*1.4), (93+j*16, 33-j, 84, w*.84),
               (x, 17, 121-j*4, w*1.23), blend=1)
        s.line((x, 16, 125-j*4, w), (x-1, 14, z-8, w*.68), (x-2, 12, z, w), blend=.66)
        s.line((x-2, 11, z+6, w*.79), (x-1, 9, z+24-2*j, w*.82), blend=.55)
    paired(s.surface(2050), 6)


def arms():
    s = Sculpt([152, 1040, -81], [322, 1505, 75], 1.6)
    s.orb((215, 1436, 0), (30, 32, 29), 5)
    s.line((227, 1442, 6, 21), (222, 1386, 4, 17), (236, 1289, -10, 15),
           (241, 1181, -6, 12), (248, 1115, 0, 19), blend=6)
    s.line((245, 1385, 0, 5), (250, 1301, -5, 7), (244, 1259, -7, 5), blend=4)
    s.line((226, 1117, -3, 13), (246, 1115, 0, 16), (264, 1117, -4, 13), blend=3)
    paired(s.surface(990), 7)
    s = Sculpt([190, 776, -75], [312, 1170, 80], 1.6)
    s.line((243, 1100, 15, 12), (241, 1078, 12, 9), (235, 1020, 18, 11),
           (234, 944, 20, 9), (241, 846, 15, 15), blend=3)
    s.line((244, 1116, -21, 17), (249, 1077, -16, 14), (253, 997, -16, 9),
           (255, 894, -16, 7), (254, 847, -16, 11), blend=3)
    paired(s.surface(980), 8)
    s = Sculpt([146, 619, -81], [310, 865, 103], 1.25)
    for j in range(3):
        s.orb((247, 829, 20-j*17), (13, 12, 11), 1)
    s.line((242, 826, 19, 9), (219, 798, 53, 6), (207, 789, 66, 8), blend=1)
    s.line((204, 785, 64, 8), (194, 757, 53, 6), (190, 749, 49, 7), blend=1)
    s.line((190, 744, 45, 6), (190, 731, 31, 5), blend=1)
    for j in range(4):
        z = 34-j*22
        y = 707+6*(j-1)**2
        s.line((249, 822, z*.78, 8), (258, 786, z*.89, 5), (259, 763, z, 8), blend=1)
        s.line((259, 757, z, 7), (255, (757+y)*.5, z, 5), (249, y, z, 7), blend=.8)
        s.line((246, y-3, z, 6), (232, y-14, z, 4), (226, y-18, z, 5), blend=.8)
        s.line((221, y-18, z, 5), (207, y-17, z, 4), blend=.8)
    paired(s.surface(2600), 9)




def weather(vertices, faces, pigment):
    """Bake diffuse occlusion between nearby surfaces, including across joints."""
    from scipy.spatial import cKDTree
    triangles = vertices[faces]
    centers = triangles.mean(1)
    a, b, c = triangles.swapaxes(0, 1)
    areas = np.cross(b-a, c-a)
    normals = np.zeros_like(vertices)
    for column in faces.T:
        np.add.at(normals, column, areas)
    normals /= np.maximum(1e-9, np.linalg.norm(normals, axis=1, keepdims=True))
    tree = cKDTree(centers)
    shadow = np.zeros(len(vertices))
    for start in range(0, len(vertices), 512):
        batch = slice(start, start+512)
        v = vertices[batch]
        distance, near = tree.query(v, 300)
        direction = centers[near]-v[:, None]
        receive = np.maximum(0, (normals[batch, None]*direction).sum(2))
        block = np.maximum(0, -(areas[near]*direction).sum(2))
        shadow[batch] = (receive*block/(distance**2+6)**2).sum(1)/(2*np.pi)
    x, y, z = vertices.T
    wear = .84+.1*np.cos(y*.045+x*.07)+.08*np.sin(z*.09+y*.03)
    wear += np.random.default_rng(528).normal(0, .073, len(vertices))
    light = np.clip(wear*np.exp(-2.05*shadow), .12, 1.2)[:, None]
    color = pigment*light*[.69, .595, .44]*np.minimum(1, light+[.65, .52, .4])
    # The material identifies the hot cores by their yellow pigment.
    spark = pigment[:, 0] == 2
    color[spark] = [1, .06, .006]
    color[spark & (z > 108)] = [1, .86, .012]
    return np.clip(np.rint(color*255), 0, 255).astype('u1'), np.flatnonzero(spark)


def bake():
    v = np.vstack([p for p, *_ in pieces])
    offsets = np.cumsum([0]+[len(p) for p, *_ in pieces])
    f = np.vstack([part[1]+i for part, i in zip(pieces, offsets[:-1])]).astype('<u2')
    pigment = np.vstack([color for *_, color in pieces])
    color, sparks = weather(v, f, pigment)
    assert len(v) < 65536 and np.all(np.diff(sparks) == 1)
    assert not np.any(f >= len(v))
    joints = np.concatenate([np.full(len(p), j, dtype='u1') for p, _, j, _ in pieces])
    points = np.rint(v*16).astype('<i2')
    assert np.allclose(points/16, v, atol=.032)
    header = struct.pack('<4sIII', b'SKL1', len(v), sparks[0], sparks[-1]+1)
    data = header + points.tobytes() + color.tobytes() + joints.tobytes() + f.tobytes()
    target = ROOT / 'monsters/skeleton.bin'
    target.parent.mkdir(exist_ok=True)
    target.write_bytes(gzip.compress(data, mtime=0))
    print(target, len(v), 'vertices', len(f), 'triangles')


if __name__ == '__main__':
    skull()
    trunk()
    legs()
    arms()
    bake()
