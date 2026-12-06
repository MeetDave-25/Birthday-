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
- `index.html` – layout
- `hero.css` – styling (colors live in `:root`)
- `mascot.js` – loads the character and handles every interaction
- `models/aira.glb` – the 3D character (made in Blender, ~1 MB)
- `blender/build_mascot.py` – the Blender script that builds `aira.glb`
- `vendor/` – three.js r170 + GLTFLoader kept locally (MIT, see THREE-LICENSE), so there is no CDN dependency

## Rebuilding / editing the character
```bash
pip install bpy                       # Blender as a Python module (free)
python3 aira-lab/blender/build_mascot.py
```
Colours are in the `MAT` table at the top of the script; face shape in `head_shape()`;
hair in the `tufts` section. You can also open the `.glb` in Blender, sculpt it by hand and
re-export, as long as you keep these node names: Head, EyeL/EyeR, LidL/LidR, BrowL/BrowR,
Mouth (shape keys Smile, Open, Sad), Glasses, Nose.

## Interactions
| Do this | Aira does this |
|---|---|
| Move the mouse | head and eyes follow you; wanders around when you stop |
| Click the face | squash-and-stretch bounce, new expression and speech bubble, poke counter |
| Click the nose / hair / headphones / badge | special reactions |
| Drag | spins, then springs back |
| Hover Zoom / Stretch / Think / Design / Focus / Unique | camera zoom, bouncing, thinking pose, color-cycling sun, glasses, wink and spin |

## Swapping in an AI-made model later
If you make a model with Meshy / Tripo / Hunyuan3D, replace `models/aira.glb` and name
its head node `Head` (and eyes `EyeL`/`EyeR` if it has separate eyes) so the follow code finds them.
