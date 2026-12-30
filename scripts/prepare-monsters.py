"""Build fitted monster heads and costumes from the mod's MetaHuman cast.

Run with Python, numpy and Pillow. No installed game data or Unreal project
is needed. Face measurements below are in mm in a local interocular frame.
The exported bind pose uses the same metres and bone order as people.js.
"""
import gzip
import json
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'dist' / 'first-person'
OUT = ROOT / 'monsters'


def source(name):
    data = gzip.decompress((ROOT/'cast'/(name+'.bin')).read_bytes())
    start = 4 + int.from_bytes(data[:4], 'little')
    meta = json.loads(data[4:start])

    def attr(offset, n, k, dtype=np.uint16, delta=False):
        step = np.dtype(dtype).itemsize*k
        flat = np.frombuffer(data, np.uint8, step*n, start+offset)
        a = flat.reshape(step, n).T.copy().view(dtype).reshape(n, k)
        return a.cumsum(axis=0, dtype=dtype) if delta else a

    def expand(desc, n):
        offset, low, span = desc
        return attr(offset, n, len(low), delta=True)*(np.array(span)/65535) + low

    def load(p):
        n = p['vertices']
        ids = attr(p['index'], p['indices'], 1, delta=True).reshape(-1, 3)
        color = attr(p['color'], n, 3, np.uint8)/255 if 'color' in p else np.ones((n, 3))
        skin = None
        if 'skin' in p:
            skin = attr(p['skin'], n, 8, np.uint8)
        uv = texture = None
        if 'map' in p and p['map'] is not None and p['map'] >= 0:
            off, size = meta['maps'][p['map']]
            texture = data[start+off:start+off+size]
            uv = expand(p['uv'], n)
        poses = [attr(m[0], n, 3, np.int8)*m[1] if m else np.zeros((n, 3)) for m in p.get('morph', [])]
        return dict(slot=p['slot'], v=expand(p['pos'], n), ids=ids, color=color, uv=uv,
                    normal=attr(p['normal'], n, 3, np.int8),
                    texture=texture, skin=skin, bone=p.get('bone'), poses=poses)

    return [load(p) for p in meta['parts']], meta['eye']


def unit(a):
    return a / np.maximum(1e-12, np.linalg.norm(a, axis=-1, keepdims=True))


class Model:
    def __init__(self, name):
        self.name = name
        self.raw = bytearray()
        self.parts = []
        self.maps = []

    def put(self, a, delta=False):
        off = len(self.raw)
        if delta:
            a = np.diff(a, axis=0, prepend=np.zeros_like(a[:1]))
        self.raw.extend(np.ascontiguousarray(a).view(np.uint8).T.tobytes())
        return off

    def encode(self, v):
        low, span = v.min(0), np.ptp(v, axis=0)
        code = np.rint((v-low)*65535/np.maximum(span, 1e-9)).astype('<u2')
        return [self.put(code, True), low.tolist(), span.tolist()]

    def add(self, slot, v, ids, color, bone, poses=(), uv=None, texture=None, skin=None, rough=.68,
            fallback_normals=None):
        assert len(v) < 65536 and ids.max() < len(v)
        a, b, c = v[ids].transpose(1, 0, 2)
        face = np.cross(b-a, c-a)
        normals = np.zeros_like(v)
        for column in ids.T:
            np.add.at(normals, column, face)
        # Smooth shared vertices on opposite sides of a UV seam.
        _, inv = np.unique(np.round(v*1e5).astype(int), axis=0, return_inverse=True)
        merged = np.zeros_like(v)
        np.add.at(merged, inv, normals)
        # Opposite sides of thin fabric can cancel at a seam. Use the
        # unmerged normal there. Horance's cloak trim shares indices on
        # both sides, so rigid garments supply their original normals.
        smooth = merged[inv]
        cancelled = np.linalg.norm(smooth, axis=1) < 1e-12
        smooth[cancelled] = (normals if fallback_normals is None else fallback_normals)[cancelled]
        normals = unit(smooth)
        assert np.all(np.linalg.norm(normals, axis=1) > .99), (self.name, slot)
        color = np.broadcast_to(color, v.shape)
        part = dict(slot=slot, vertices=len(v), indices=ids.size, rough=rough, metal=0,
                    pos=self.encode(v), normal=self.put(np.rint(normals*127).astype('i1')),
                    color=self.put(np.rint(255*np.clip(color, 0, 1)).astype('u1')),
                    index=self.put(ids.astype('<u2').reshape(-1, 1), True))
        if skin is not None:
            part['skin'] = self.put(skin)
        else:
            part['bone'] = bone
        if len(poses):
            part['morph'] = []
            for pose in poses:
                scale = np.max(abs(pose))/127
                part['morph'].append([self.put(np.rint(pose/scale).astype('i1')), scale] if scale else None)
        if texture:
            part['uv'] = self.encode(uv)
            part['map'] = len(self.maps)
            self.maps.append([len(self.raw), len(texture)])
            self.raw.extend(texture)
        self.parts.append(part)

    def save(self):
        meta = dict(id='monster-'+self.name, version=1, parts=self.parts, maps=self.maps, inverse=[])
        header = json.dumps(meta, separators=(',', ':')).encode()
        data = gzip.compress(len(header).to_bytes(4, 'little') + header + self.raw, compresslevel=6, mtime=0)
        (OUT/(self.name+'.bin')).write_bytes(data)
        print(self.name, sum(p['indices']//3 for p in self.parts), 'triangles,', len(data), 'bytes')


def smooth(x):
    t = x.clip(0, 1)
    return t*t*(3-2*t)


def albedo(texture, tint, saturation, contrast=1.):
    """Preserve pore detail and mottling in a species-specific palette."""
    im = Image.open(BytesIO(texture)).convert('RGB')
    src = np.asarray(im, dtype=float)
    grey = src @ [.37, .49, .14]
    mid = np.percentile(grey[grey > 25], 65)
    value = (grey / mid).clip(0, 2)**contrast
    rgb = value[..., None]*tint + saturation*(src-grey[..., None])
    out = BytesIO()
    Image.fromarray(np.clip(rgb, 0, 255).astype('u1')).save(out, 'JPEG', quality=90)
    return out.getvalue()


def granite():
    # Cut the same warm granite as the shoulders, with small quartz
    # inclusions. Replacing the scan albedo also removes the hairline.
    rng = np.random.default_rng(111)
    size = 512
    grain = rng.normal(0, 12, (size, size))
    for side, sigma in ((120, 12), (48, 7), (14, 6)):
        layer = rng.normal(0, sigma, (side, side)).astype('f')
        grain += np.asarray(Image.fromarray(layer).resize((size, size), Image.Resampling.BICUBIC))
    grain += np.where(grain > 27, 33, np.where(grain < -27, -22, 0))
    rgb = np.clip(grain[..., None]+[169, 162, 152], 0, 255)
    out = BytesIO()
    Image.fromarray(rgb.astype('u1')).save(out, 'JPEG', quality=93)
    return out.getvalue()


# Base head, resting eye center (y,z), width, height, depth, skin dye and
# the joint of each creature's existing animation rig that owns the head.
SCULPTS = {
    'cyclops': ('npc-087', 1771, 129, 1.94, 1.50, 1.58, [163, 122, 80], 3),
    'iskander': ('npc-018', 1771, 129, 1.83, 1.49, 1.59, [185, 140, 101], 3),
    'troll': ('shape-259', 1712, 234, 2.05, 1.70, 1.87, [165, 97, 63], 2),
    'gharl': ('npc-001', 1770, 126, 1.68, 1.52, 1.50, [138, 153, 105], 3),
    'hill-troll': ('npc-087', 1770, 129, 1.95, 1.48, 1.56, [146, 151, 98], 3),
    'gargoyle': ('npc-007', 1914, 158, 1.86, 1.69, 1.68, [171, 57, 42], 4),
    'forskis': ('npc-018', 1914, 158, 1.85, 1.64, 1.68, [151, 49, 35], 4),
    'lich': ('npc-001', 1770, 114, 1.48, 1.47, 1.43, [168, 152, 110], 3),
    'horance': ('npc-141', 1770, 114, 1.47, 1.48, 1.45, [162, 168, 140], 3),
    'ferryman': ('npc-016', 1770, 114, 1.50, 1.49, 1.46, [120, 154, 151], 3),
    'golem': ('shape-247', 1981, 291, 2.81, 2.25, 2.18, [169, 162, 152], 2),
    'ghost': ('npc-001', 14, 110, 1.25, 1.27, 1.10, [106, 180, 166], 0),
}


def head_frame(parts):
    eyes = [p['v'] for p in parts if p['slot']=='eyes']
    left, right = sorted([(a.max(0)+a.min(0))*.5 for a in eyes], key=lambda p: p[0])
    side = unit(right-left)
    forward = unit(np.cross(side, [0, 1, 0]))
    # Align different tilts and inter-pupillary distances before shaping.
    frame = np.stack([side, np.cross(forward, side), forward]).T
    return (left+right)*.5, frame*(66/np.linalg.norm(right-left))



def separate_sleeves(v, ids, color, uv, skin):
    """Split the scan's welded cuffs at the side seam, keeping a soft shoulder."""
    # Each triangle below the armpit belongs either to a sleeve or the body.
    # Make two copies of vertices along that cut so the two sides can part.
    joints = skin[:, :4]
    arm = np.isin(joints, [6, 7, 11, 12])
    arm_weight = (skin[:, 4:]*arm).sum(1) / 255
    upper = v[:, 1] > 1.36
    sleeve = arm_weight[ids].mean(1) > .42
    keys = np.where(sleeve[:, None] & ~upper[ids], ids.astype(int)+len(v), ids)
    sources, index = np.unique(keys, return_inverse=True)
    pts = sources % len(v)
    index = index.reshape(-1, 3)
    pos = v[pts].copy()
    dye = color[pts].copy()
    coords = uv[pts]
    weights = skin[pts].copy()
    # Inside of each sleeve and ribs have separate, dark lining. Each strip
    # tapers to an inset point at the armpit instead of a hole into the mesh.
    side = np.sign(pos[:, 0])
    upper_arm = np.where(side>0, 11, 6)
    fore = smooth((1.19-pos[:, 1])/.171)
    outer = sources >= len(v)
    join = smooth((1.36-pos[:, 1])/.175)
    coverage = join*outer + (1-join)*arm_weight[pts]
    mixed = np.c_[1-coverage, coverage*(1-fore), coverage*fore]
    change = (arm_weight[pts] > 0) | outer
    w = np.rint(mixed[change]*255).astype(int)
    w[np.arange(len(w)), w.argmax(1)] += 255-w.sum(1)
    weights[change, :4] = np.c_[np.full(len(w), 2), upper_arm[change], upper_arm[change]+1, np.zeros(len(w))]
    weights[change, 4:] = np.c_[w, np.zeros(len(w))]
    # Close only the new cuts, not the garment openings or UV seams.
    welded = np.unique(np.round(pos, 4), axis=0, return_inverse=True)[1].ravel()
    weld_class = welded + outer*(welded.max()+1)
    edges = index[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2)
    _, inv, n = np.unique(np.sort(weld_class[edges], axis=1), axis=0, return_counts=True, return_inverse=True)
    border = edges[n[inv.ravel()] == 1]
    seam = np.intersect1d(welded[outer], welded[~outer])
    edge_mask = np.isin(welded[border], seam).any(axis=1)
    border = border[edge_mask]
    for sign in (-1, 1):
        for cloth in (False, True):
            ring = border[(side[border[:, 0]]==sign)&(outer[border].any(1)==cloth)]
            if not len(ring):
                continue
            # Bridge the inner edge to an inset row at each vertex's own
            # height, so flexing the elbow also flexes the sleeve lining.
            unique, inverse = np.unique(ring, return_inverse=True)
            inset = pos[unique].copy()
            inset[:, 0] += sign*(.042 if cloth else -.053)
            inset[:, 2] *= .28
            new = inverse.reshape(-1, 2)+len(pos)
            a, b = ring.T
            c, d = new.T
            index = np.vstack([index, np.c_[a, c, b], np.c_[b, c, d]])
            pos = np.vstack([pos, inset])
            dye = np.vstack([dye, dye[unique]*.43])
            coords = np.vstack([coords, coords[unique]])
            weights = np.vstack([weights, weights[unique]])
    return pos, index, dye, coords, weights



def costume(model, key, robe=False):
    parts, eye = source(key)
    # The standard outfit has 14 joints, including an unused head joint and
    # a cloak. The creature adds separate skirt, eyelid and jaw controls.
    bones = np.array([0, 2, 3, 2, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])
    for p in parts:
        if p['slot'] not in ('body', 'cloak'):
            continue
        stretch = np.array([1.18 if robe else 1.31, 1., 1.13])
        v = p['v'] * (1.77/eye) * stretch
        skin = p['skin']
        if skin is not None:
            skin[:, :4] = bones[skin[:, :4]]
        color = p['color'].copy()
        if model.name=='horance' and p['slot']=='cloak':
            # Carry the charcoal hood down over the shoulders, including the silver trim.
            color = np.outer(color[:, 0], [.26, .343, .49])
        elif robe:
            color *= [.44, .48, .59] if model.name!='horance' else [.6, .33, .53]
            exposed = (v[:, 1]<.1)|((abs(v[:, 0])>.26)&(v[:, 1]<1.02))
            color[exposed] *= [.89, 1.45, 1.1]
        elif p['slot']=='cloak':
            color *= [1., .42, .25] if model.name=='cyclops' else [.63, .73, .49]
        ids, uv = p['ids'], p['uv']
        if skin is not None:
            v, ids, color, uv, skin = separate_sleeves(v, ids, color, uv, skin)
        model.add(p['slot'], v, ids, color, int(bones[p['bone'] or 0]),
                  uv=uv, texture=p['texture'], skin=skin, rough=.86,
                  fallback_normals=p['normal']/stretch if skin is None else None)


def sculpt(model, spec):
    source_id, height, depth, sx, sy, sz, pigment, head = spec
    parts, _ = source(source_id)
    center, frame = head_frame(parts)
    size, origin = np.array([sx, sy, sz])*.001, np.array([0., height, depth])*.001
    name = model.name
    giant = name in ('cyclops', 'iskander')
    troll = name in ('troll', 'hill-troll', 'gharl')
    horned = name in ('gargoyle', 'forskis')
    stone = name == 'golem'
    ghost = name == 'ghost'
    dead = name in ('lich', 'ferryman', 'horance') or ghost

    def warp(coords, drape_beard):
        x, y, z = coords.T
        a = abs(x)

        def mass(cx, cy, w, h):
            return np.exp(-((a-cx)/w)**2-((y-cy)/h)**2)*smooth((z+48)/39)

        brow = mass(33, 22, 31, 16)
        cheek = mass(44, -25, 25, 23)
        nose = mass(0, -39, 21, 18)
        jaw = mass(18, -93, 47, 34)
        orbit = mass(33, 0, 23, 14)
        muzzle = mass(0, -71, 47, 16)
        ear = smooth((a-60)/26)*smooth((-z-15)/34)
        X, Y, Z = coords.T.copy()
        if giant:
            X += x*(.18*jaw+.44*nose+.12*muzzle)
            Y -= 6*nose + 6*jaw
            Z += 10*jaw + 5*cheek
            Z += mass(0, 43, 55, 16)*8
        elif troll or horned:
            narrow = name=='gharl'
            X += x*(.24*jaw+.57*nose+.21*muzzle+.12*brow+.1*cheek)
            X += x*ear*(-.25 if horned else .12)
            Y += ear*(2 if horned else 14) + 6*jaw - 5*nose
            Z += 18*jaw + 8*cheek + 17*brow + 9*muzzle - 4*orbit
            # Open the sockets beneath the brow. Carry the eyeballs and
            # eyelashes through the same local transform as the lids.
            Y += y*.55*orbit
            X += .23*orbit*(x-33*np.sign(x))
            if narrow:
                X -= x*mass(57, -55, 24, 31)*.2
            if troll:
                pinna = smooth((a-73)/23)*np.exp(-((y+9)/43)**2)*smooth((-z-12)/32)
                X += x*.38*pinna
                Y += 32*pinna
                Z += .002*(a-30)**2*nose + 10*nose + 8*jaw
                Y -= 8*mass(0, -75, 58, 33)
            else:
                Z += 11*muzzle - 9*nose
        elif dead:
            X += x*(.08*cheek-.20*mass(48, -61, 26, 23)-.18*jaw)
            Z += 8*cheek - 12*orbit + 6*brow - 15*nose - 12*mass(42, -57, 20, 20)
            Y -= 9*jaw + 6*muzzle
        elif stone:
            X += x*(.25*jaw+.54*nose+.11*cheek)
            Z += 11*cheek + 19*brow + 12*jaw - 6*orbit
            Y -= 7*brow
            Z += np.sin(.12*y+.23*x)*np.sin(.4*z)*1.35
            Y += y*.48*orbit
        if drape_beard:
            # Lay the point over the collar, clear of the clasp as the jaw opens.
            drape = smooth((-y-88)/119)
            Z += 59*drape
            X *= 1-.32*smooth((-y-96)/60)
            Y += 19*drape
            return np.column_stack([X, Y, Z])*size + origin
        # Gather the low edge of the MetaHuman shoulder bib inside the collar.
        tuck = smooth((-y-102)/83)
        X *= 1-.72*tuck
        Z = Z*(1-.72*tuck) + (-depth/sz-9)*.72*tuck
        Y = np.maximum(Y, -186+(Y+186)*.14)
        return np.column_stack([X, Y, Z])*size + origin

    for p in parts:
        slot = p['slot']
        if slot not in ('face', 'brows', 'eyes', 'teeth', 'lashes', 'beard', 'hair'):
            continue
        if ghost and slot!='face':
            continue
        if slot=='hair' and name not in ('iskander',):
            continue
        if slot=='beard' and name not in ('iskander', 'horance'):
            continue
        if slot in ('brows', 'eyes', 'lashes') and (giant or (slot!='eyes' and (stone or dead))):
            continue
        coords = (p['v']-center)@frame
        x, y, z = coords.T
        drape_beard = slot=='beard' and name=='horance'
        color = p['color'].copy()
        if drape_beard:
            horance_beard(coords, color)
        v = warp(coords, drape_beard)
        poses = [warp(coords+d@frame, drape_beard)-v for d in p['poses']]
        texture = p['texture']
        if slot=='face':
            texture = granite() if stone else albedo(texture, pigment, .04 if dead else .23, 1.23 if dead else 1.06)
            color = np.sqrt(color)
            if dead:
                # Fade away the donor's painted hairline and stubble.
                top = smooth((y-52)/34)
                value = np.asarray(Image.open(BytesIO(texture)), dtype=float)
                j,i = value.shape[:2]
                u,w = p['uv'].T
                samples = value[np.clip((w*j).astype(int),0,j-1), np.clip((u*i).astype(int),0,i-1)]
                gain = (np.array(pigment)/(samples+4)).clip(.6, 1.9)
                color *= 1+top[:, None]*(gain**2-1)
            if giant:
                poses[2][:] = poses[4][:] = 0
                v, ids, color, poses, uv, texture = socket(coords, v, p['ids'], color, poses,
                                                           p['uv'], texture, origin, size, pigment)
                model.add(slot, v, ids, color, head, poses, uv, texture)
                continue
            if dead:
                eye = np.hypot((abs(x)-33)/24, y/16)
                shade = np.minimum(smooth((eye-.48)/1.09), smooth(np.hypot(x/16, (y+40)/19)))
                shade *= .33+.67*smooth(np.hypot(x/40, (y+76)/13))
                decay = .88+.13*np.sin(x*2+y)*np.cos(z*1.5)
                color *= ((1-(1-shade)*smooth((z+25)/24))*decay)[:, None]
            if stone:
                color = np.tile((.92+.08*np.sin(1.8*x+.4*y)*np.cos(.6*z))[:, None], (1, 3))
                # Iron deposits on a fault running from the scalp to one cheek.
                seam = abs(x-39-.21*y-4*np.cos(y*.14)-2*np.sin(y*.41))
                color *= (1-.82*np.exp(-(seam/2.65)**2)*smooth((y+60)/26))[:, None]
            if troll or horned:
                color *= (.93+.07*np.cos(.73*z+.6*x)*np.sin(.62*y))[:, None]
        if slot=='eyes':
            # The original glint and limbal ring survive the change in iris.
            r = np.hypot(abs(x)-33, y)
            if dead or stone or horned or troll:
                texture = None
                dark = [.016, .005, .003] if dead else [.09, .073, .061]
                light = [1., .19, .016] if dead else [.89, .69, .29]
                if name=='horance':
                    light = [.29, .92, 1.]
                color = np.array(dark)+np.outer(np.exp(-(r/4.8)**2), light)
                if troll or horned:
                    pupil = smooth((r-1.5)/2.1)
                    sclera = smooth((r-6.8)/1.8)
                    iris = pupil*(1-smooth((r-5.4)/1.7))
                    gold = [1., .43, .052] if horned else [.95, .61, .22]
                    glint = np.exp(-((abs(x)-34)**2+(y-2.8)**2)/2.7)
                    color = .014+np.outer(iris, gold)+np.outer(sclera, [.49, .38, .24])+glint[:, None]
        if slot=='brows':
            color *= [.48, .31, .19]
            # Keep individual hair strips visible at conversation distance.
            pairs = v.reshape(-1, 2, 3)
            pairs += (pairs-pairs.mean(1, keepdims=True))*2
            v[:, 2] += .0025
        if slot=='hair':
            color *= [.47, .38, .33]
        model.add(slot, v, p['ids'], color, head, poses, p['uv'], texture, rough=.26 if slot=='eyes' else .69)

    if name=='horance':
        horance_hood(model, head, origin, size)
    if giant:
        single_eye(model, head, origin, size)
    if troll or horned:
        tusks(model, head, origin, size, horned)


def horance_beard(coords, color):
    # His own silver beard has five pairs of vertices per lock, from root
    # to tip. Fan the locks over the hollow cheeks, keeping the lips clear.
    locks = coords.reshape(-1, 5, 2, 3)
    t = np.linspace(0, 1, 5)[None, :, None]
    y = locks[..., 1]
    short = 1-smooth((y[:, :1]-y[:, -1:]-10)/36)
    lip = (1-smooth((abs(locks[:, :1, :, 0])-6)/18))*smooth((y[:, :1]+81)/16)
    y -= t*short*(10-10*lip)
    locks[..., 2] += 5*np.sin(2.2*t)+2*t
    locks += (locks-locks.mean(axis=2, keepdims=True))*1.3
    light = (.43+.65*smooth((locks[..., 2]+26)/64))*(.26+.74*smooth(t*2))
    color *= np.outer(light, [.89, 1., 1.13])


def horance_hood(model, head, origin, size):
    # Fit Nicodemus's hood in the same eye frame as the face. Bring the
    # lining forward of the brow and open it out around the beard.
    parts, _ = source('npc-102')
    center, frame = head_frame(parts)
    hood = next(p for p in parts if p['slot']=='headgear')
    fit = (hood['v']-center)@frame
    x, y, z = fit.T
    rim = smooth((z+52)/68)
    x *= 1-.24*rim+.17*rim*smooth((-y-65)/78)
    y -= 9*rim
    z += 12+3*rim
    dye = np.outer(hood['color'][:, 2], [.215, .25, .35])
    model.add('hood', fit*size+origin, hood['ids'], dye, head,
              uv=hood['uv'], texture=hood['texture'], rough=.86)


def loops(rows, cols):
    j, i = np.mgrid[0:rows-1, 0:cols]
    a = j.ravel()*cols+i.ravel()
    b = j.ravel()*cols+(i.ravel()+1)%cols
    return np.vstack([np.stack([a, a+cols, b], 1), np.stack([b, a+cols, b+cols], 1)])


def single_eye(model, head, origin, size):
    """A single corneal cap with an elliptical aperture and fleshy, mobile lids."""
    rings, n = 44, 112
    t, phi = np.mgrid[0:rings, 0:n].reshape(2, -1)
    angle = phi*(2*np.pi/n)
    c, s = np.cos(angle), np.sin(angle)
    radius = .005+34*t/(rings-1)
    x, y = radius*c, radius*s
    z = np.sqrt(36**2-radius**2)
    # The cornea extends under the lids, inside a single socket.
    cornea = np.stack([x, y*.73+5, z-1], 1)
    r = np.hypot(x, .74*y)
    iris = smooth((16-r)/1.7)
    fibers = .73+.18*np.sin(angle*51+.3*r)+.09*np.cos(angle*97-.47*r)
    radial = (.06+.91*smooth((15.7-r)/3.5))*smooth((r-5.7)/1.5)*fibers
    tint = [.41, .64, .30] if model.name=='iskander' else [.96, .45, .08]
    color = np.outer((1-iris)*(.75-.46*smooth((r-16)/14)), [.98, .83, .63])
    color += np.outer(iris*radial, tint)+.011
    color *= (.62+.38*smooth((13-y)/12))[:, None]
    for cx, cy, w in ((-6, 7, 2.55), (-2, 10, .9)):
        color += np.exp(-((x-cx)**2+(y-cy)**2)/w**2)[:, None]
    model.add('eye', cornea*size+origin, loops(rings, n), color, head, rough=.19)


def socket(coords, v, ids, color, poses, uv, texture, origin, size, pigment):
    """Remove BOTH orbital openings. Weld one mobile rim into their boundary."""
    x, y, z = coords.T
    r = np.hypot(x/58, (y-4)/27)
    ids = ids[~((r < 1) & (z > -23))[ids].any(axis=1)]
    edges = ids[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2)
    pairs, counts = np.unique(np.sort(edges, axis=1), axis=0, return_counts=True)
    boundary = pairs[(counts == 1) & (r[pairs] < 1.57).all(1) & (z[pairs] > -45).all(1)]
    neighbors = {}
    for a, b in boundary:
        neighbors.setdefault(a, []).append(b)
        neighbors.setdefault(b, []).append(a)
    ring = [next(iter(neighbors))]
    while len(ring) < len(neighbors):
        ring.append(next(k for k in neighbors[ring[-1]] if k not in ring))
    assert ring[0] in neighbors[ring[-1]]
    n = len(ring)
    angles = np.unwrap(np.arctan2((y[ring]-4)/27, x[ring]/58))
    if angles[-1] < angles[0]:
        ring.reverse()
        angles = angles[::-1]
    theta = (np.arange(n)*2*np.pi/n)
    theta += np.mean(angles-theta)
    c, s = np.cos(theta), np.sin(theta)
    # Round out the arc above the eye. The lower lid joins the nose bridge.
    edge = (v[ring]-origin)/size
    outer = edge
    for _ in range(4):
        outer = .42*outer + .29*(np.roll(outer, 1, 0)+np.roll(outer, -1, 0))
    v[ring] = outer*size+origin

    def shape(blink):
        rows, dye = [], []
        # The inner tarsal plate hugs the cornea. A narrow fold separates
        # the upper lid from the low sweeping brow.
        for i, (rx, ry, lift, tone) in enumerate([
                (26, 11, -2, .10), (26.9, 11.4, .45, .32), (28, 12, 1.35, .62),
                (29.2, 13.4, 1.9, .87), (31.6, 15.7, 1.3, .68), (34, 17.3, .95, .45),
                (37, 18.8, 1.9, .66), (40, 20.3, 2.1, .77)]):
            xx = rx*c
            aperture = ry*s*(1+.16*s)
            yy = 5+aperture + 1.6*c*c - blink*(aperture+1)*max(0, 1-(max(0, i-2)/6)**1.2)
            cap = np.sqrt(np.maximum(0, 36**2-xx**2-((yy-5)/.73)**2))-1
            zz = np.maximum(cap, 22-.012*xx**2) + lift
            zz += 1.7*blink*s**2
            row = np.stack([xx, yy, zz], 1)
            color = tone*(.91-.14*s+.07*np.sin(26*theta))
            if i>4:
                f = (i-4)/4
                zz = 23+.49*(outer[:, 2]-21) + (6+6*s)*s**2 - c*c*11
                row[:, 2] = np.maximum(cap+1, row[:, 2]*(1-f)+zz*f)
                color *= (1-.63*f*np.maximum(0, s))
            rows.append(row)
            dye.append(color)
        start = rows[-1]
        for f in [.16, .32, .5, .67, .83]:
            row = (1-f)*start+f*outer
            row[:, 2] += np.sin(f*np.pi)*(3+7*np.maximum(0, s)-1.5*c*c)
            rows.append(row)
            dye.append(1-(1-f)*(.48-.13*s)-.37*np.exp(-((f-.35)/.186)**2)*np.maximum(0,s))
        return np.vstack(rows)*size+origin, np.concatenate(dye)

    open_lid, shade = shape(0)
    closed, _ = shape(1)
    # Paint in the opening on the original atlas. A continuous transition
    # preserves the scan's skin texture on the nose, cheek and temple.
    rgb = np.array(Image.open(BytesIO(texture)), dtype=float)
    h, w = rgb.shape[:2]
    center = uv[ring].mean(0)
    du = uv[ring]-center
    u, v0 = np.mgrid[0:h, 0:w]
    distance = np.hypot((v0/w-center[0])/.18, (u/h-center[1])/.105)
    noise = np.random.default_rng(42).normal(0, 3.1, (h, w, 1))
    mask = smooth((1.18-distance)/.44)[:, :, None]
    out = BytesIO()
    rgb += mask*(np.array(pigment)+noise-rgb)
    Image.fromarray(rgb.clip(0, 255).astype('u1')).save(out, 'JPEG', quality=93)
    bands = len(open_lid)//n
    # Reuse boundary vertices so tangent shading stays continuous as the eye closes.
    remap = np.r_[np.arange(len(v), len(v)+len(open_lid)), ring].astype(int)
    ids = np.vstack([ids, remap[loops(bands+1, n)]])
    lid_uv = np.vstack([center+du*f for f in np.linspace(.17, .94, bands)])
    extra = np.zeros_like(open_lid)
    for j in range(len(poses)):
        delta = closed-open_lid if j in (2, 4) else extra
        if j == 1:
            delta = extra.copy()
            delta[:, 1] = .008*smooth((open_lid[:, 1]-origin[1]-.014)/.025)
        poses[j] = np.vstack([poses[j], delta])
    used, compact = np.unique(ids, return_inverse=True)
    return (np.vstack([v, open_lid])[used], compact.reshape(-1, 3),
            np.vstack([color, np.tile(shade[:, None], (1, 3))])[used],
            [pose[used] for pose in poses], np.vstack([uv, lid_uv])[used], out.getvalue())



def tusks(model, head, origin, size, horned):
    n, steps = 18, 20
    t, phi = np.mgrid[0:steps, 0:n].reshape(2, -1)
    t = t/(steps-1)
    a = phi*(2*np.pi/n)
    for sign in (-1, 1):
        w = (.2+(1-t)**.65)*(6.1 if horned else 8.2)
        x = sign*(30+9*np.sin(t*2.4))+w*np.sin(a)
        if horned:
            y, z = -64-32*t, 36+13*np.sin(t*2.2)+w*np.cos(a)
        else:
            y, z = -102+52*t, 45+20*np.sin(t*2.36)+w*np.cos(a)
        v = np.stack([x, y, z], 1)*size+origin
        tooth = np.outer((.32+.63*t+.04*np.sin(t*49))*(.87+.13*np.cos(a*5)), [1., .81, .49])
        still = np.zeros_like(v)
        drop = still if horned else np.tile([0, -.019, -.004], (len(v), 1))
        model.add('fang', v, loops(steps, n), tooth, head, [drop, still, still, still, still])


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for name, spec in SCULPTS.items():
        model = Model(name)
        sculpt(model, spec)
        if name in ('cyclops', 'iskander'):
            costume(model, 'shape-401' if name=='cyclops' else 'npc-018')
        if name=='hill-troll':
            costume(model, 'npc-061')
        if name in ('lich', 'horance', 'ferryman'):
            costume(model, 'shape-154' if name=='horance' else 'shape-884', True)
        model.save()
