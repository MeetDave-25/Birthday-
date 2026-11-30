#!/usr/bin/env bash
# Imports the AI clips made by colab/khamosh_haveli_ai_video.ipynb (khamosh_clips.zip).
# AI clips replace the depth-parallax clips with the same name; the film picks them up automatically.
# Usage: bash scripts/import_ai_clips.sh path/to/khamosh_clips.zip && npm run render
set -euo pipefail
cd "$(dirname "$0")/.."
ZIP=$(realpath "$1")
TMP=$(mktemp -d)
unzip -q "$ZIP" -d "$TMP"
python3 - "$TMP" <<'PY'
import json, shutil, subprocess, sys
from pathlib import Path
src = Path(sys.argv[1]); dst = Path('public/clips'); dst.mkdir(parents=True, exist_ok=True)
manifest = json.loads(Path('src/clips.json').read_text()) if Path('src/clips.json').exists() else {}
for mp4 in sorted(src.rglob('*.mp4')):
    out = dst / mp4.name
    # 30 fps, 1920x1080 cover-crop, high quality, so they cut cleanly with the rest of the film
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(mp4), '-vf',
                    'scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30',
                    '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-an', str(out)], check=True)
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(out)]))
    manifest[mp4.stem] = round(dur, 2)
    print('imported', mp4.stem, f'{dur:.1f}s')
Path('src/clips.json').write_text(json.dumps(manifest, indent=1))
PY
rm -rf "$TMP"
echo "Done. Now run: npm run render"
