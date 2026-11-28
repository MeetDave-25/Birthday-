#!/usr/bin/env bash
# Regenerates the Hinglish narration with the free offline Kokoro voice model and re-mixes the soundtrack.
# Model files are downloaded from the kokoro-onnx GitHub release (no API key needed).
# Usage (from video/khamosh-haveli):  bash scripts/make_voice.sh && npm run render
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .voice/models
python3 -m venv .voice/venv >/dev/null 2>&1 || true
.voice/venv/bin/pip install -q kokoro-onnx numpy scipy soundfile
REL=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
for f in kokoro-v1.0.onnx voices-v1.0.bin; do
  [ -f .voice/models/$f ] || curl -sSL -o .voice/models/$f "$REL/$f"
done
.voice/venv/bin/python scripts/make_voice.py .voice/models
.voice/venv/bin/python scripts/make_soundtrack.py .voice/narration.wav
echo "Narration mixed into public/soundtrack.wav. Now run: npm run render"
