"""
Turn any character picture into the two files the hero needs:
  assets/aira-color.webp  (character cut out, transparent background)
  assets/aira-depth.png   (AI depth map, used for the 3D effect)

Free tools used:
  rembg + BiRefNet-portrait  -> background removal (great with hair)
  Depth Anything V2 (ONNX)   -> depth map

Setup (once):
  pip install "rembg[cpu]" onnxruntime pillow numpy
  curl -L -o depth_anything_v2_vits.onnx \
    https://github.com/fabio-sim/Depth-Anything-ONNX/releases/download/v2.0.0/depth_anything_v2_vits.onnx

Run (main picture):
  python3 aira-lab/tools/prepare_art.py my-character.png depth_anything_v2_vits.onnx
Run (expression pictures, same framing as the main one):
  python3 aira-lab/tools/prepare_art.py aira-angry.png depth_anything_v2_vits.onnx furious
  ...names: wince, worried, surprised, furious -> assets/expressions/<name>.webp + <name>-depth.png

If you change the picture, also update the eye positions (EYE_L / EYE_R) and the skin
colours (uSkinL / uSkinR) at the top of mascot.js.
"""
import os, sys
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter
from rembg import remove, new_session

src_path, model_path = sys.argv[1], sys.argv[2]
name = sys.argv[3] if len(sys.argv) > 3 else None
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", *(["expressions"] if name else []))
os.makedirs(out, exist_ok=True)

src = Image.open(src_path).convert("RGB")
W, H = src.size

# 1. cut out
cut = remove(src, session=new_session("birefnet-portrait")).convert("RGBA")
alpha = cut.split()[-1]

# 2. depth (higher = closer)
sess = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
inp = sess.get_inputs()[0]
x = np.asarray(src.resize((518, 518), Image.BICUBIC), np.float32) / 255
x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
d = sess.run(None, {inp.name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze()
a = np.asarray(alpha.resize(d.shape[::-1]), np.float32) / 255
lo, hi = np.percentile(d[a > 0.5], 1), np.percentile(d[a > 0.5], 99.5)
dn = np.clip((d - lo) / (hi - lo), 0, 1) * a
depth = Image.fromarray((dn * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(2))

# 3. grow the depth past the silhouette so hair edges move with the hair
grown = depth
for _ in range(3):
    grown = grown.filter(ImageFilter.MaxFilter(9))
mask = alpha.point(lambda v: 255 if v > 128 else 0).filter(ImageFilter.GaussianBlur(3))
depth = Image.composite(depth, grown, mask).filter(ImageFilter.GaussianBlur(3))

if name:   # expressions must line up with the main picture
    main = Image.open(os.path.join(out, "..", "aira-color.webp"))
    if cut.size != main.size:
        cut, depth = cut.resize(main.size, Image.LANCZOS), depth.resize(main.size, Image.BICUBIC)
cut.save(os.path.join(out, f"{name or 'aira-color'}.webp"), quality=90, method=6)
depth.save(os.path.join(out, f"{name}-depth.png" if name else "aira-depth.png"), optimize=True)
print("saved to", os.path.abspath(out))
