"""Turns every 3D still in public/plates into a moving clip with real depth parallax ("3D photo" camera moves).

1. Depth Anything V2 (small, ONNX, CPU) estimates how far away every pixel is.
2. A virtual camera dollies / drifts through the scene: near pixels move more than far ones,
   so foreground and background separate like real camera movement.
3. Clips are written to public/clips/<id>.mp4 and listed in src/clips.json; the film then uses
   them instead of the stills (AI clips from the Colab notebook use the same folder and override these).

Model: https://github.com/fabio-sim/Depth-Anything-ONNX/releases (depth_anything_v2_vits.onnx)
Usage: python scripts/make_motion_clips.py <path to depth_anything_v2_vits.onnx> [id ...]
"""
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort

ROOT = Path(__file__).resolve().parent.parent
PLATES = ROOT / 'public' / 'plates'
CLIPS = ROOT / 'public' / 'clips'
CLIPS.mkdir(parents=True, exist_ok=True)
MANIFEST = ROOT / 'src' / 'clips.json'
W, H, FPS = 1920, 1080, 30

# per shot: seconds, dolly strength (near pixels zoom more), lateral drift (px at nearest depth), vertical drift
MOVES = {
    'ext': (7, 0.10, 26, -6), 'ext-ghost': (7, 0.10, 26, -6), 'gate': (7, 0.14, -18, -4),
    'clock-a': (7, 0.08, 14, 0), 'clock-b': (7, 0.08, 14, 0),
    'corr-bright': (9, 0.22, 10, 0), 'corr-dim': (9, 0.22, 10, 0), 'corr-ghost-far': (9, 0.22, 10, 0),
    'corr-ghost-near': (2, 0.12, -10, 0), 'corr-dark': (9, 0.22, 10, 0),
    'album-1': (9, 0.09, 20, 8), 'album-2': (9, 0.09, 20, 8),
    'photo': (7, 0.07, -16, 6), 'photo-eyes': (7, 0.07, -16, 6),
    'title-a': (6, 0.05, 22, 0), 'title-b': (6, 0.05, 22, 0),
}


def estimate_depth(sess, img):
    x = cv2.resize(img, (518, 518), interpolation=cv2.INTER_CUBIC)[:, :, ::-1].astype(np.float32) / 255.0
    x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    d = sess.run(None, {sess.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0]
    d = cv2.resize(d, (W, H), interpolation=cv2.INTER_CUBIC)
    d = (d - np.percentile(d, 1)) / (np.percentile(d, 99) - np.percentile(d, 1) + 1e-6)
    d = np.clip(d, 0, 1).astype(np.float32)  # 1 = nearest
    # soften edges so depth steps stretch smoothly instead of tearing; dilate near objects to avoid halos
    d = cv2.dilate(d, np.ones((9, 9), np.uint8))
    d = cv2.GaussianBlur(d, (0, 0), 6)
    return d


def render_clip(img, depth, sid):
    secs, dolly, lateral, vertical = MOVES[sid]
    n = int(secs * FPS)
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    cx, cy = W / 2, H * 0.48
    base = 1.07  # small overscan so edges never show
    out = CLIPS / f'{sid}.mp4'
    ff = subprocess.Popen(
        ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
         '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', str(out)],
        stdin=subprocess.PIPE,
    )
    for k in range(n):
        t = k / max(1, n - 1)
        e = t * t * (3 - 2 * t)  # ease in-out
        z = dolly * e
        lx = lateral * (e - 0.5) * 2
        ly = vertical * (e - 0.5) * 2
        # backward warp with two fixed-point refinements (depth looked up at the source position)
        sx, sy = xs, ys
        for _ in range(2):
            d = cv2.remap(depth, sx, sy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
            scale = base * (1 + z * (0.25 + d))
            sx = cx + (xs - cx) / scale - lx * d
            sy = cy + (ys - cy) / scale - ly * d
        frame = cv2.remap(img, sx, sy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
        ff.stdin.write(frame.tobytes())
    ff.stdin.close()
    ff.wait()
    return secs


def main():
    sess = ort.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
    ids = sys.argv[2:] or list(MOVES)
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    for sid in ids:
        img = cv2.imread(str(PLATES / f'{sid}.jpg'))
        img = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)
        depth = estimate_depth(sess, img)
        cv2.imwrite(str(CLIPS / f'{sid}.depth.jpg'), (depth * 255).astype(np.uint8))
        manifest[sid] = render_clip(img, depth, sid)
        print(sid, 'ok')
    MANIFEST.write_text(json.dumps(manifest, indent=1))


if __name__ == '__main__':
    main()
