"""
Build a real 3D model (GLB) of Aira from the character art + its AI depth map.

    pip install numpy scipy trimesh pillow
    python3 aira-lab/tools/build_3d.py

Reads  assets/aira-color.webp, assets/aira-depth.png
Writes models/aira-3d.glb with two meshes:
  Front – the textured front surface (depth relief + rounded "inflated" volume)
  Back  – the back of the head/body (hair and hoodie colours), sealed to the front at the outline
Units: the bust is 2 units tall, bottom at y = 0, facing +z (glTF / three.js convention).
"""
import os
import numpy as np
import trimesh
from PIL import Image, ImageFilter
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
STEP = 5                      # grid spacing in image pixels
HEIGHT_UNITS = 2.0

img = Image.open(os.path.join(ROOT, "assets", "aira-color.webp")).convert("RGBA")
W, H = img.size
S = HEIGHT_UNITS / H          # units per pixel
rgba = np.asarray(img, np.float32) / 255
depth = np.asarray(Image.open(os.path.join(ROOT, "assets", "aira-depth.png")).convert("L")
                   .filter(ImageFilter.GaussianBlur(2)), np.float32) / 255

# silhouette: solid, one piece
mask = rgba[..., 3] > 0.5
mask = ndimage.binary_fill_holes(mask)
lab, n = ndimage.label(mask)
mask = lab == (np.argmax(np.bincount(lab.ravel())[1:]) + 1)
dt = ndimage.distance_transform_edt(mask)

# volume: round "pillow" profile from the outline + the AI depth for detail (nose, cheeks, hood folds)
R = 280.0
dn = np.clip(dt / R, 0, 1)
inflate = np.sqrt(1 - (1 - dn) ** 2) * R * S * 1.05
edge = np.clip(dt / 30.0, 0, 1)
relief = 0.2 * depth * edge * edge * (3 - 2 * edge)
z_front = inflate + relief
z_back = -inflate * 1.1

# back colours: hair behind the head, blurred hoodie colours behind the body
hair = np.array([0.105, 0.078, 0.066])
w = rgba[..., 3:4] * mask[..., None]
blur = lambda a: ndimage.gaussian_filter(a, (40, 40, 0))
hoodie = blur(rgba[..., :3] * w) / np.maximum(blur(w), 1e-3)
yy = np.arange(H)[:, None, None]
t = np.clip((yy - 620) / 80.0, 0, 1)
back_col = hair * (1 - t) + hoodie * t

# grid
xs = np.arange(0, W, STEP)
ys = np.arange(0, H, STEP)
keep = ndimage.binary_dilation(mask, iterations=STEP + 1)
gx, gy = np.meshgrid(xs, ys)
inside = keep[gy, gx]
idx = -np.ones(inside.shape, int)
idx[inside] = np.arange(inside.sum())
px, py = gx[inside], gy[inside]

pos_xy = np.stack([(px - W / 2) * S, (H - py) * S], 1)
uv = np.stack([px / (W - 1), 1 - py / (H - 1)], 1)       # OpenGL convention; trimesh flips for glTF


def tris(flip):
    a, b = idx[:-1, :-1], idx[:-1, 1:]      # a b   (top row)
    c, d = idx[1:, :-1], idx[1:, 1:]        # c d   (bottom row)
    sets = [((a, c, b), None), ((b, c, d), None),   # the usual two triangles per cell
            ((a, c, d), b), ((a, d, b), c)]         # extra triangle when b or c is missing
    out = []
    for (p, q, r), missing in sets:
        ok = (p >= 0) & (q >= 0) & (r >= 0)
        if missing is not None:
            ok &= missing < 0
        f = np.stack([p[ok], q[ok], r[ok]], 1)
        out.append(f[:, ::-1] if flip else f)
    return np.concatenate(out)


front_faces = tris(False)
back_faces = tris(True)

front_v = np.column_stack([pos_xy, z_front[py, px]])
back_v = np.column_stack([pos_xy, z_back[py, px]])

tex = Image.open(os.path.join(ROOT, "assets", "aira-color.webp")).convert("RGBA")
mat = trimesh.visual.material.PBRMaterial(
    name="AiraFront", baseColorTexture=tex, metallicFactor=0.0, roughnessFactor=0.65,
    alphaMode="MASK", alphaCutoff=0.5)
front = trimesh.Trimesh(front_v, front_faces, process=False,
                        visual=trimesh.visual.TextureVisuals(uv=uv, material=mat))
cols = (np.clip(back_col[py, px], 0, 1) * 255).astype(np.uint8)
back = trimesh.Trimesh(back_v, back_faces, process=False,
                       vertex_colors=np.column_stack([cols, np.full(len(cols), 255, np.uint8)]))

# make sure faces point outward (front: +z, back: -z)
if front.face_normals[:, 2].mean() < 0:
    front.invert()
if back.face_normals[:, 2].mean() > 0:
    back.invert()

scene = trimesh.Scene()
scene.add_geometry(front, node_name="Front", geom_name="Front")
scene.add_geometry(back, node_name="Back", geom_name="Back")
out = os.path.join(ROOT, "models", "aira-3d.glb")
os.makedirs(os.path.dirname(out), exist_ok=True)
scene.export(out)
print("wrote", out, os.path.getsize(out) // 1024, "KB,", len(front_v), "verts per side")

# light web version: geometry only (the page textures it itself)
web = trimesh.Scene()
web.add_geometry(trimesh.Trimesh(front_v, front.faces, process=False), node_name="Front", geom_name="Front")
web.add_geometry(trimesh.Trimesh(back_v, back.faces, process=False, vertex_colors=back.visual.vertex_colors),
                 node_name="Back", geom_name="Back")
out_web = os.path.join(ROOT, "models", "aira-3d-web.glb")
web.export(out_web)
# same model as glTF JSON (for hosts that do not serve .glb)
import base64, json, struct
_b = open(out_web, "rb").read()
_n = struct.unpack("<I", _b[12:16])[0]
_js = json.loads(_b[20:20 + _n])
_js["buffers"][0]["uri"] = "data:application/octet-stream;base64," + base64.b64encode(_b[20 + _n + 8:]).decode()
open(out_web.replace(".glb", ".gltf.json"), "w").write(json.dumps(_js, separators=(",", ":")))
print("wrote", out_web, os.path.getsize(out_web) // 1024, "KB")
