# Aira Lab — interactive 3D mascot hero

Hero section for aira-lab.in, built from the hand-drawn layout sketch:
logo + search on top, a big wordmark, the 3D face in the middle with squiggles
on both sides, the keyword list on the left, the "interactive 3D face" note and stats on the right.

## Run it
```bash
cd aira-lab
python3 -m http.server 8000   # then open http://localhost:8000
```
(It has to be served over http; opening the file directly blocks ES modules.)

## Files
- `index.html` – the hero (uses your AI character art)
- `hero.css` – styling (colours live in `:root`)
- `mascot.js` – the "3D photo" renderer and every interaction
- `assets/aira-color.webp` – character cut out from its background (rembg + BiRefNet)
- `assets/aira-depth.png` – AI depth map (Depth Anything V2) that powers the 3D effect
- `tools/prepare_art.py` – makes both files from any new character picture
- `blender.html`, `mascot-blender.js`, `models/aira.glb`, `blender/build_mascot.py` – the earlier
  fully-3D Blender mascot, kept as an alternative version
- `vendor/` – three.js r170 kept locally (MIT, see THREE-LICENSE)

## How the 3D effect works
The picture is drawn on a WebGL plane. A shader shifts each pixel by its depth when the
pointer moves (parallax), lights it from the cursor using normals from the depth map, moves
the irises inside the eye areas, and draws eyelids for blinks/winks. Eye positions and skin
colours are set at the top of `mascot.js`.

## Interactions
| Do this | Aira does this |
|---|---|
| Move the mouse | head turns in 3D, eyes follow you, light follows the cursor; looks around when you stop |
| Click | bounce + speech bubble; nose, eyes, smile, hair, AL badge, sleeve and hoodie each have their own line and blink/wink/glitch |
| Grab his face and pull | the skin stretches like jelly (cheeks especially) and wobbles back when you let go; keep pulling and he gets angry: red face, angry brows and eyes, gritted teeth, 💢, shaking |
| Drag the hoodie | swivels, then springs back |
| Hover Zoom / Stretch / Think / Design / Focus / Unique | zoom to face, bouncing, looks up thinking, colour-cycling light, spotlight, glitch + wink |

## Using a new character picture
1. Run `tools/prepare_art.py` on the new image (see the top of that file).
2. Update `EYE_L`, `EYE_R`, `EYE_ANGLE` and the skin colours `uSkinL` / `uSkinR` in `mascot.js`.

## Pull stages (like the reference)
Every pull costs Aira patience (the Patience meter; "Pulls by you" counts them):
Calm → Wince → Worried → Surprised → Furious, each with its own line and "Model sheet" label.
He calms down by himself a few seconds after you stop.

Each stage's face is made by bending the main picture. For real drawn faces, make the same
picture in your AI tool with that expression, then run:

    python3 aira-lab/tools/prepare_art.py aira-furious.png depth_anything_v2_vits.onnx furious

(names: wince, worried, surprised, furious). The page picks the files up automatically.

## Real 3D model
`models/aira-3d.glb` (textured, open it in Blender or any glTF viewer) and the lighter
`models/aira-3d-web.glb` the page uses are built from the art and its depth map:

    python3 aira-lab/tools/build_3d.py

It is a closed 3D bust (front surface + rounded back sealed at the outline). On the page
the head turns on the neck toward the pointer, the body swivels when you drag the hoodie
(up to about 35°), and pulled skin moves out in 3D. It is made from one front picture, so it
looks right from the front and partway round, not from behind.
