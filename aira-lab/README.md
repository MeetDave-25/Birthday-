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
- `mascot.js` – the three.js character and every interaction
- `vendor/` – three.js r170 kept locally (MIT, see THREE-LICENSE), so there is no CDN dependency

## Interactions
| Do this | Aira does this |
|---|---|
| Move the mouse | head and eyes follow you; wanders around when you stop |
| Click the face | squash-and-stretch bounce, new expression and speech bubble, poke counter |
| Click the nose / antenna tips | special reactions |
| Drag | spins, then springs back |
| Hover Zoom / Stretch / Think / Design / Focus / Unique | camera zoom, bouncing, thinking pose, color-cycling sun, glasses, wink and spin |

## Using a real character model later
Export a `.glb` from Blender or Spline, load it with `GLTFLoader`, and point the
same head/eye-follow code at the model's head and eye bones.
