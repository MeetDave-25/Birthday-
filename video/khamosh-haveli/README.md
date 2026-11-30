# KHAMOSH HAVELI — 60s horror teaser

An original Hinglish mystery/horror trailer, made entirely in code with Remotion
(no stock footage, no samples, no copyright issues).

**Story:** A Rajasthan haveli where time stopped in 1947. Journalist Rhea arrives
for a story, is not alone in the corridor, and finds her own photograph in a
75-year-old album.

## Files
| Path | What it is |
|---|---|
| `src/timeline.ts` | Scene timings + narration lines (single source of truth) |
| `src/scenes.tsx` | All 11 animated scenes (haveli, clock, corridor ghost, album, jump scare, title) |
| `src/fx.tsx` | Film look: grain, letterbox, teal/amber grade, fog, dust, subtitles |
| `scripts/make_score.py` | Composes the orchestral trailer score (MIDI) and renders it with real sampled instruments (FluidR3 soundfont) |
| `scripts/make_soundtrack.py` | Mixes score + sound effects + voice (music ducks under narration) |
| `scripts/make_voice.py` / `make_voice.sh` | Trailer-style narration in short phrases with pauses: narrator, Rhea's dialogue and the ghost whisper; writes subtitle timings to `src/narration.json`, fitted to subtitle windows, then re-mixed |
| `src/three/Plates.tsx` + `scripts/render-plates.sh` | Realistic 3D still plates (Three.js, PBR, shadows, bloom, DOF) |

## Commands
```bash
npm install
python3 scripts/make_soundtrack.py        # needs numpy + scipy
npm run studio                            # live preview / tweak in the browser
npm run render                            # -> out/khamosh-haveli.mp4
bash scripts/make_voice.sh && npm run render   # with spoken narration
```

## Moving shots
- **Depth parallax (runs anywhere, CPU):** `python scripts/make_motion_clips.py depth_anything_v2_vits.onnx`
  uses Depth Anything V2 (ONNX, from github.com/fabio-sim/Depth-Anything-ONNX releases) to turn every still
  into a real 3D camera move -> `public/clips/*.mp4` + `src/clips.json`.
- **Real AI video (free GPU):** open `colab/khamosh_haveli_ai_video.ipynb` in Google Colab
  ([direct link](https://colab.research.google.com/github/MeetDave-25/Birthday-/blob/ccr-7866fe0d-e1qjfp/video/khamosh-haveli/colab/khamosh_haveli_ai_video.ipynb)),
  choose a T4 GPU, Run all. It animates each still with LTX-Video and downloads `khamosh_clips.zip`.
  Then: `bash scripts/import_ai_clips.sh khamosh_clips.zip && npm run render`.
