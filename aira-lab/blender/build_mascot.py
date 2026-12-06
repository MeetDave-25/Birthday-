"""
Aira Lab mascot builder — run with Blender's Python (pip install bpy) or inside Blender:

    python3 aira-lab/blender/build_mascot.py

Builds a stylised 3D character entirely from code and exports aira-lab/models/aira.glb

Nodes the website drives (names matter):
  Head            – rotates to follow the pointer
  EyeL / EyeR     – eyeballs, rotate to look
  LidL / LidR     – eyelids, rotate on X to blink / squint
  BrowL / BrowR   – eyebrows, move up/down and tilt
  Mouth           – shape keys: Smile, Open, Sad
  Glasses         – hidden (scale 0) until "Focus" mood
  Nose            – raycast target for the "boop"

Geometry below is written in three.js-style coordinates (x right, y up, z toward viewer)
and converted to Blender's Z-up on the way in; the glTF exporter converts it back.
"""
import math, os, random
import bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

random.seed(7)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "models", "aira.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------------------------------------------------------------- helpers
def B(v):  # three-style -> blender
    return Vector((v[0], -v[2], v[1]))


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def material(name, color, rough=0.5, metal=0.0, coat=0.0, sheen=0.0, emit=0.0, vcol=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*srgb(color), 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Coat Weight"].default_value = coat
    p.inputs["Sheen Weight"].default_value = sheen
    if emit:
        p.inputs["Emission Color"].default_value = (*srgb(color), 1)
        p.inputs["Emission Strength"].default_value = emit
    if vcol:
        n = m.node_tree.nodes.new("ShaderNodeVertexColor")
        n.layer_name = "Col"
        m.node_tree.links.new(n.outputs["Color"], p.inputs["Base Color"])
    return m


MAT = {
    "skin": material("Skin", "#e8a47a", 0.5, sheen=0.3, vcol=True),
    "skin_plain": material("SkinPlain", "#e3a074", 0.5, sheen=0.3),
    "hair": material("Hair", "#1e1714", 0.42, coat=0.35),
    "brow": material("Brow", "#1a1311", 0.6),
    "white": material("EyeWhite", "#fbfbf8", 0.12, coat=1),
    "iris": material("Iris", "#5a3218", 0.2, coat=1),
    "pupil": material("Pupil", "#060404", 0.05, coat=1),
    "shine": material("Shine", "#ffffff", 0.0, emit=3),
    "lash": material("Lash", "#140d0b", 0.5),
    "mouth": material("MouthInside", "#4a0f12", 0.6),
    "lip": material("Lip", "#a04436", 0.45),
    "teeth": material("Teeth", "#fbf7ef", 0.25, coat=0.5),
    "tongue": material("Tongue", "#e0606a", 0.45),
    "hoodie": material("Hoodie", "#9fe3c6", 0.82, sheen=0.8),
    "hoodie2": material("HoodieDark", "#7fcfae", 0.85, sheen=0.8),
    "string": material("String", "#f4f1ea", 0.7),
    "accent": material("Accent", "#ff5a2c", 0.35, coat=0.6),
    "phones": material("Headphones", "#22252a", 0.3, metal=0.2, coat=0.8),
    "frame": material("Frame", "#111111", 0.2, metal=0.5, coat=1),
}
MAT_LIST = list(MAT.values())
MAT_INDEX = {k: i for i, k in enumerate(MAT)}

NODES = {}  # name -> (object, world pivot)


def empty(name, pivot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    _place(o, pivot, parent)
    NODES[name] = (o, Vector(pivot))
    return o


def _place(o, pivot, parent):
    pv = Vector(pivot)
    if parent:
        po, ppv = NODES[parent]
        o.parent = po
        o.location = B(pv - ppv)
    else:
        o.location = B(pv)


def add(name, verts, faces, mats, parent=None, pivot=None, smooth=True, mods=()):
    """verts in world three-coords. mats: one key or a per-face list of keys."""
    pivot = Vector(pivot) if pivot is not None else Vector((0, 0, 0))
    me = bpy.data.meshes.new(name)
    me.from_pydata([B(Vector(v) - pivot) for v in verts], [], faces)
    me.update()
    keys = [mats] * len(faces) if isinstance(mats, str) else mats
    used = sorted(set(keys), key=lambda k: MAT_INDEX[k])
    for k in used:
        me.materials.append(MAT[k])
    for poly, k in zip(me.polygons, keys):
        poly.material_index = used.index(k)
        poly.use_smooth = smooth
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    _place(o, pivot, parent)
    NODES[name] = (o, pivot)
    for kind, kw in mods:
        m = o.modifiers.new(kind, kind)
        for a, v in kw.items():
            setattr(m, a, v)
    return o


def ico(subdiv):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1)
    v = [Vector(x.co) for x in bm.verts]
    f = [[x.index for x in face.verts] for face in bm.faces]
    bm.free()
    return v, f


def uvsphere(seg=32, ring=16):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1)
    # bmesh uv sphere is Z-up; swap so poles are on Y like three.js
    v = [Vector((x.co.x, x.co.z, -x.co.y)) for x in bm.verts]
    f = [[x.index for x in face.verts] for face in bm.faces]
    bm.free()
    return v, f


def gauss(p, c, sigma):
    return math.exp(-((p - Vector(c)).length_squared) / (2 * sigma * sigma))


def catmull(pts, n):
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    segs = len(P) - 3
    for i in range(n + 1):
        t = i / n * segs
        k = min(int(t), segs - 1)
        u = t - k
        p0, p1, p2, p3 = P[k:k + 4]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u
                          + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    return out


def tube(pts, r0, r1=None, sides=14, segs=40, flat=1.0, closed=False, rfunc=None, up=(0, 1, 0)):
    """tapered tube along a smooth curve -> verts, faces"""
    r1 = r0 if r1 is None else r1
    C = catmull(pts, segs) if not closed else catmull(pts + pts[:3], segs)[: segs]
    n = len(C)
    T = [(C[min(i + 1, n - 1)] - C[max(i - 1, 0)]).normalized() for i in range(n)]
    if closed:
        T = [(C[(i + 1) % n] - C[i - 1]).normalized() for i in range(n)]
    N = T[0].cross(Vector(up))
    if N.length < 1e-4:
        N = T[0].cross(Vector((1, 0, 0)))
    N.normalize()
    verts, faces = [], []
    for i in range(n):
        if i:
            N = (N - T[i] * N.dot(T[i])).normalized()
        Bn = T[i].cross(N)
        t = i / (n - 1)
        r = rfunc(t) if rfunc else r0 + (r1 - r0) * t
        for s in range(sides):
            a = 2 * math.pi * s / sides
            verts.append(C[i] + (N * math.cos(a) * flat + Bn * math.sin(a)) * r)
    rings = n if not closed else n
    for i in range(rings - 1 + (1 if closed else 0)):
        a0, b0 = i * sides, ((i + 1) % n) * sides
        for s in range(sides):
            s1 = (s + 1) % sides
            faces.append([a0 + s, a0 + s1, b0 + s1, b0 + s])
    if not closed:
        c0 = len(verts); verts.append(C[0])
        c1 = len(verts); verts.append(C[-1])
        for s in range(sides):
            s1 = (s + 1) % sides
            faces.append([c0, s1, s])
            e = (n - 1) * sides
            faces.append([c1, e + s, e + s1])
    return verts, faces


def merge(*parts):
    V, F = [], []
    for v, f in parts:
        o = len(V)
        V += v
        F += [[i + o for i in face] for face in f]
    return V, F


# ---------------------------------------------------------------- layout
HC = Vector((0, 0.35, 0))          # head centre (world)
NECK = Vector((0, -0.55, 0))       # head pivot

empty("Aira")
empty("Body", (0, 0, 0), "Aira")
empty("Head", NECK, "Aira")


# ---------------------------------------------------------------- head
def head_shape(p):
    d = p.normalized()
    r = 1.0
    r += 0.07 * gauss(d, (0.62, -0.30, 0.72), 0.25) + 0.07 * gauss(d, (-0.62, -0.30, 0.72), 0.25)  # cheeks
    r += 0.05 * gauss(d, (0, -0.80, 0.55), 0.22)                                                   # chin
    r -= 0.05 * gauss(d, (0.36, 0.14, 0.92), 0.16) + 0.05 * gauss(d, (-0.36, 0.14, 0.92), 0.16)    # sockets
    r += 0.03 * gauss(d, (0.36, 0.40, 0.86), 0.16) + 0.03 * gauss(d, (-0.36, 0.40, 0.86), 0.16)    # brow ridge
    r += 0.04 * gauss(d, (0, 0.35, -0.95), 0.45)                                                   # back of skull
    v = d * r
    v.x *= 1.0 + 0.06 * max(0, -v.y)       # rounder, wider jaw
    return Vector((v.x * 1.0, v.y * 1.06, v.z * 0.95))


hv, hf = ico(5)
head_verts = [HC + head_shape(v) for v in hv]
head = add("HeadMesh", head_verts, hf, "skin", "Head", NECK)

# vertex colours: skin + cheek blush + slightly warmer ears/nose area
skin_c, blush_c = Vector(srgb("#e8a47a")), Vector(srgb("#f0787a"))
col = head.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
for i, v in enumerate(hv):
    d = v.normalized()
    b = max(gauss(d, (0.6, -0.26, 0.76), 0.17), gauss(d, (-0.6, -0.26, 0.76), 0.17)) * 0.55
    c = skin_c.lerp(blush_c, b)
    col.data[i].color = (*c, 1)
# the material multiplies vertex colour by base colour, so make base white
MAT["skin"].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (1, 1, 1, 1)

bvh = BVHTree.FromPolygons(head_verts, hf)


def surf(x, y):
    hit = bvh.ray_cast(Vector((x, y, 5)), Vector((0, 0, -1)))
    return hit[0].z if hit[0] else 0.0


# ears
for s, nm in ((-1, "EarL"), (1, "EarR")):
    v, f = ico(3)
    ev = []
    for p in v:
        q = Vector((p.x * 0.17, p.y * 0.3, p.z * 0.24))
        q.x -= s * 0.07 * gauss(p, (s, 0, 0.2), 0.45)   # cup
        ev.append(HC + Vector((s * 0.98, 0.02, -0.06)) + q)
    add(nm, ev, f, "skin_plain", "Head", NECK)

# nose
nz = surf(0, 0.27)
nose_parts = []
for c, sc in (((0, 0.29, nz - 0.04), (0.15, 0.13, 0.13)),
              ((0.085, 0.24, nz - 0.07), (0.075, 0.065, 0.07)),
              ((-0.085, 0.24, nz - 0.07), (0.075, 0.065, 0.07))):
    v, f = ico(3)
    nose_parts.append(([Vector(c) + Vector((p.x * sc[0], p.y * sc[1], p.z * sc[2])) for p in v], f))
nv, nf = merge(*nose_parts)
add("Nose", nv, nf, "skin_plain", "Head", NECK)

# ---------------------------------------------------------------- eyes
for s, side in ((-1, "L"), (1, "R")):
    ex, ey = s * 0.35, 0.49
    ez = surf(ex, ey) - 0.13
    ec = Vector((ex, ey, ez))
    R = 0.22
    v, f = uvsphere(40, 24)
    # rotate sphere so the pole faces +z (pupil centre)
    v = [Vector((p.x, -p.z, p.y)) for p in v]
    ev = [ec + p * R for p in v]
    keys = []
    for face in f:
        cz = sum(v[i].z for i in face) / len(face)
        keys.append("pupil" if cz > 0.955 else "iris" if cz > 0.82 else "white")
    eye = add("Eye" + side, ev, f, keys, "Head", ec)
    # catch-light (child of eye so it moves with it)
    lv, lf = ico(2)
    add("Shine" + side, [ec + Vector((0.06, 0.07, R * 0.93)) + p * 0.028 for p in lv], lf, "shine", "Eye" + side, ec)

    # eyelid: top hemisphere + dark lash rim; pivot at eye centre, website rotates it on X
    rows, cols, RL = 12, 40, R + 0.018
    lv, lf, keys = [], [], []
    for i in range(rows + 3):
        th = (math.pi / 2) * min(i, rows) / rows + (0.07 * (i - rows) if i > rows else 0)
        rr = RL + (0.012 * (i - rows) if i > rows else 0)
        for j in range(cols):
            ph = 2 * math.pi * j / cols
            lv.append(ec + Vector((rr * math.sin(th) * math.cos(ph), rr * math.cos(th), rr * math.sin(th) * math.sin(ph))))
    for i in range(rows + 2):
        for j in range(cols):
            j1 = (j + 1) % cols
            lf.append([i * cols + j, i * cols + j1, (i + 1) * cols + j1, (i + 1) * cols + j])
            keys.append("lash" if i >= rows else "skin_plain")
    add("Lid" + side, lv, lf, keys, "Head", ec)

    # eyebrow: thick tapered stroke hugging the forehead
    pts = []
    for t in (0, 0.33, 0.66, 1):
        x = s * (0.15 + 0.4 * t)
        y = 0.84 + 0.07 * math.sin(math.pi * (t * 0.9 + 0.05)) - 0.03 * t
        pts.append(Vector((x, y, surf(x, y) + 0.015)))
    mid = pts[1].lerp(pts[2], 0.5)
    bv, bf = tube(pts, 0.065, 0.032, sides=12, segs=24, flat=0.5, up=(0, 0, 1))
    add("Brow" + side, bv, bf, "brow", "Head", mid)

# ---------------------------------------------------------------- mouth (shape keys)
MU, MV = 28, 10
MY = 0.35 - 0.43  # centre y (world)


def mouth_shape(w, top, bot, depth=0.0):
    """top/bot: functions u-> y offset. returns verts grid MU x MV"""
    out = []
    for j in range(MV):
        v = j / (MV - 1)
        for i in range(MU):
            u = -1 + 2 * i / (MU - 1)
            x = u * w / 2
            y = MY + top(u) * (1 - v) + bot(u) * v
            z = surf(x, y) + 0.014 - depth * math.sin(math.pi * v) * (1 - u * u)
            out.append(Vector((x, y, z)))
    return out


neutral = mouth_shape(0.34, lambda u: 0.06 * u * u, lambda u: 0.06 * u * u - 0.05 * (1 - u * u))
smile = mouth_shape(0.44, lambda u: 0.07 * u * u + 0.01, lambda u: 0.07 * u * u + 0.01 - 0.2 * (1 - u * u) ** 0.75, 0.03)
openm = mouth_shape(0.2, lambda u: 0.11 * math.sqrt(max(0, 1 - u * u)), lambda u: -0.13 * math.sqrt(max(0, 1 - u * u)), 0.03)
sad = mouth_shape(0.26, lambda u: -0.04 * u * u, lambda u: -0.04 * u * u - 0.04 * (1 - u * u))

mf, mk = [], []
for j in range(MV - 1):
    for i in range(MU - 1):
        mf.append([j * MU + i, j * MU + i + 1, (j + 1) * MU + i + 1, (j + 1) * MU + i])
        u = -1 + 2 * (i + 0.5) / (MU - 1)
        v = (j + 0.5) / (MV - 1)
        if v < 0.2 and abs(u) < 0.75:
            mk.append("teeth")
        elif v > 0.62 and abs(u) < 0.5:
            mk.append("tongue")
        else:
            mk.append("mouth")
mouth_pivot = Vector((0, MY, surf(0, MY)))
mouth = add("Mouth", neutral, mf, mk, "Head", mouth_pivot)
mouth.shape_key_add(name="Basis")
for name, shape in (("Smile", smile), ("Open", openm), ("Sad", sad)):
    k = mouth.shape_key_add(name=name)
    for i, p in enumerate(shape):
        k.data[i].co = B(p - mouth_pivot)

# lip line around the mouth (follows nothing, sits just below — subtle upper-lip crease)
# ---------------------------------------------------------------- hair
hair_v, hair_f = ico(5)
cv = []
for p in hair_v:
    d = p.normalized()
    az = math.atan2(d.x, d.z)
    line = 0.6 - 1.05 * (abs(az) / math.pi) ** 1.25
    k = min(1.0, max(0.0, (d.y - line) / 0.12))          # 0 below hairline -> 1 above
    k = k * k * (3 - 2 * k)
    cv.append(HC + head_shape(p) * (0.96 + 0.09 * k) + Vector((0, 0.02 * k, 0)))
add("HairCap", cv, hair_f, "hair", "Head", NECK)


def sph(az_deg, el_deg):
    az, el = math.radians(az_deg), math.radians(el_deg)
    return Vector((math.cos(el) * math.sin(az), math.sin(el), math.cos(el) * math.cos(az)))


tufts = []
# fringe sweeping up and to the side (quiff)
for az in range(-55, 60, 14):
    d = sph(az, 48)
    side = Vector((math.sin(math.radians(az)) * 0.5 + 0.12, 0, 0))
    p0 = HC + d * 0.88
    p1 = HC + d * 1.1 + Vector((0, 0.1, 0.06))
    p2 = p1 + Vector((0, 0.24, 0.12)) + side * 0.4
    p3 = p2 + Vector((0, 0.16, -0.02)) + side * 0.6
    tufts.append(([p0, p1, p2, p3], 0.2))
# crown, pushed up and back
for az in range(-150, 151, 30):
    for el in (68, 82):
        d = sph(az + random.uniform(-8, 8), el)
        p0 = HC + d * 0.9
        p1 = HC + d * 1.12
        p2 = p1 + d * 0.22 + Vector((0, 0.18, -0.12))
        tufts.append(([p0, p1, p2], 0.2))
# the two tall flame tufts from the sketch
for s in (-1, 1):
    base = HC + Vector((s * 0.25, 0.95, 0.15))
    tufts.append(([base - Vector((0, 0.15, 0)), base + Vector((s * 0.02, 0.3, 0.05)),
                   base + Vector((s * 0.12, 0.62, 0.0)), base + Vector((s * 0.32, 0.82, -0.05))], 0.19))
# sides and back
for az in list(range(65, 125, 18)) + list(range(-120, -60, 18)) + list(range(140, 230, 22)):
    d = sph(az, 32)
    down = Vector((0, -0.12, 0)) - Vector((d.x, 0, d.z)) * -0.05
    p0 = HC + d * 0.9
    p1 = HC + d * 1.08
    p2 = p1 + d * 0.08 + down + Vector((0, 0, -0.1))
    tufts.append(([p0, p1, p2], 0.17))

parts = []
for pts, r in tufts:
    parts.append(tube(pts, r, sides=12, segs=22, flat=0.7, rfunc=lambda t, r=r: r * (1 - t) ** 0.85 + 0.006))
tv, tf = merge(*parts)
add("HairTufts", tv, tf, "hair", "Head", NECK)

# ---------------------------------------------------------------- glasses (hidden by default)
gparts = []
for s in (-1, 1):
    ex, ey = s * 0.35, 0.49
    c = Vector((ex, ey, surf(ex, ey) + 0.1))
    ring = [c + Vector((0.24 * math.cos(a), 0.22 * math.sin(a), 0)) for a in [2 * math.pi * i / 16 for i in range(16)]]
    gparts.append(tube(ring, 0.028, sides=10, segs=64, closed=True))
    arm = [c + Vector((s * 0.24, 0.02, 0)), c + Vector((s * 0.62, 0.05, -0.35)), c + Vector((s * 0.68, 0.0, -0.75))]
    gparts.append(tube(arm, 0.02, sides=8, segs=16))
bz = surf(0, 0.52) + 0.06
gparts.append(tube([Vector((-0.11, 0.5, bz)), Vector((0, 0.55, bz + 0.02)), Vector((0.11, 0.5, bz))], 0.024, sides=8, segs=12))
gv, gf = merge(*gparts)
gl = add("Glasses", gv, gf, "frame", "Head", Vector((0, 0.49, 0.9)))

# ---------------------------------------------------------------- neck + body
nv, nf = tube([Vector((0, -0.25, -0.05)), Vector((0, -0.8, -0.02)), Vector((0, -1.35, 0))], 0.36, 0.4, sides=28, segs=10)
add("Neck", nv, nf, "skin_plain", "Body")

TC = Vector((0, -2.25, -0.05))


def torso_shape(p):
    x, y, z = p.x, p.y, p.z
    sx = math.copysign(abs(x) ** 0.78, x)
    sy = math.copysign(abs(y) ** 0.85, y)
    w = 1.45 - 0.35 * max(0, y) ** 2          # shoulders slope in towards the neck
    return Vector((sx * w * (1 + 0.08 * max(0, -y)), sy * (1.15 if y > 0 else 2.2), z * 0.82 + 0.06 * max(0, y)))


tv, tfc = ico(4)
torso_v = [TC + torso_shape(p) for p in tv]
add("Hoodie", torso_v, tfc, "hoodie", "Body")
tbvh = BVHTree.FromPolygons(torso_v, tfc)


def tsurf(x, y):
    hit = tbvh.ray_cast(Vector((x, y, 5)), Vector((0, 0, -1)))
    return hit[0].z if hit[0] else 0.5


# hood rolled behind the neck + front collar
hood = [Vector((-0.62, -1.28, 0.22)), Vector((-0.58, -1.12, -0.25)), Vector((0, -1.05, -0.55)),
        Vector((0.58, -1.12, -0.25)), Vector((0.62, -1.28, 0.22))]
hv_, hf_ = tube(hood, 0.24, sides=18, segs=40, flat=0.8, rfunc=lambda t: 0.16 + 0.1 * math.sin(math.pi * t))
add("Hood", hv_, hf_, "hoodie2", "Body")
collar = [Vector((-0.62, -1.28, 0.2)), Vector((-0.3, -1.36, 0.46)), Vector((0, -1.42, 0.52)),
          Vector((0.3, -1.36, 0.46)), Vector((0.62, -1.28, 0.2))]
cv_, cf_ = tube(collar, 0.09, sides=14, segs=30)
add("Collar", cv_, cf_, "hoodie2", "Body")

# drawstrings
sparts, aparts = [], []
for s in (-1, 1):
    x0 = s * 0.18
    a = Vector((x0, -1.42, tsurf(x0, -1.42) + 0.04))
    m = Vector((x0 * 1.1, -1.75, tsurf(x0, -1.75) + 0.05))
    b = Vector((x0 * 1.15, -2.05, tsurf(x0, -2.05) + 0.05))
    sparts.append(tube([a, m, b], 0.028, sides=8, segs=12))
    aparts.append(tube([b, b + Vector((0, -0.13, 0.0))], 0.04, sides=10, segs=2))
sv, sf = merge(*sparts)
add("Strings", sv, sf, "string", "Body")
av, af = merge(*aparts)
add("Aglets", av, af, "accent", "Body")

# headphones resting around the neck
band = [Vector((-0.6, -1.0, 0.05)), Vector((-0.42, -0.86, -0.35)), Vector((0, -0.82, -0.5)),
        Vector((0.42, -0.86, -0.35)), Vector((0.6, -1.0, 0.05))]
pparts = [tube(band, 0.055, sides=12, segs=30)]
accent_parts = []
for s in (-1, 1):
    c = Vector((s * 0.62, -1.08, 0.18))
    ax = Vector((s * 1.0, -0.15, 0.35)).normalized()
    pparts.append(tube([c - ax * 0.08, c + ax * 0.08], 0.2, sides=28, segs=3))
    accent_parts.append(tube([c + ax * 0.08, c + ax * 0.1], 0.13, sides=28, segs=2))
pv, pf = merge(*pparts)
add("Headphones", pv, pf, "phones", "Body")
av, af = merge(*accent_parts)
add("HeadphoneAccent", av, af, "accent", "Body")

# chest badge with "AL"
bx, by = 0.62, -1.75
bzz = tsurf(bx, by)
n = Vector((0.35, 0.12, 1)).normalized()
bc = Vector((bx, by, bzz))
bv_, bf_ = tube([bc - n * 0.02, bc + n * 0.03], 0.19, sides=40, segs=2)
add("Badge", bv_, bf_, "accent", "Body")

cu = bpy.data.curves.new("ALText", "FONT")
cu.body = "AL"
cu.size = 0.2
cu.extrude = 0.012
cu.align_x = "CENTER"
cu.align_y = "CENTER"
txt = bpy.data.objects.new("BadgeText", cu)
bpy.context.collection.objects.link(txt)
bpy.context.view_layer.objects.active = txt
txt.select_set(True)
bpy.ops.object.convert(target="MESH")
txt = bpy.context.view_layer.objects.active
txt.data.materials.clear()
txt.data.materials.append(MAT["string"])
txt.parent = NODES["Body"][0]
tp = bc + n * 0.04
txt.location = B(tp)
# face the text along the badge normal (blender: front is -Y)
txt.rotation_mode = "QUATERNION"
txt.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(B(n))

NODES["Body"][0].location.z += 0.3

# ---------------------------------------------------------------- export
os.makedirs(os.path.dirname(OUT), exist_ok=True)
kw = dict(filepath=OUT, export_format="GLB", export_apply=True, export_yup=True)
try:
    bpy.ops.export_scene.gltf(**kw, export_morph=True, export_vertex_color="MATERIAL")
except TypeError:
    bpy.ops.export_scene.gltf(**kw)
print("exported", OUT, os.path.getsize(OUT) // 1024, "KB")
