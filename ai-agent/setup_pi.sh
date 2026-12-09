#!/usr/bin/env bash
# One-time setup on a Raspberry Pi (Raspberry Pi OS). Run from the ai-agent folder:  bash setup_pi.sh
set -euo pipefail
cd "$(dirname "$0")"

echo "==> 1/4 Installing system packages (speech, microphone, GPIO)..."
sudo apt-get update
sudo apt-get install -y python3-venv python3-dev build-essential \
  portaudio19-dev flac espeak-ng libespeak-ng1 alsa-utils python3-gpiozero python3-lgpio
sudo apt-get install -y libespeak1 2>/dev/null || true   # older voice library some versions of pyttsx3 look for

echo "==> 2/4 Creating a Python environment in .venv ..."
python3 -m venv --system-site-packages .venv   # system site packages = the Pi's GPIO libraries
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

echo "==> 3/4 Saving your Claude API key (kept on this Pi only, never in the code folder)..."
CONF="$HOME/.config/voice-agent"
mkdir -p "$CONF"
if [ -s "$CONF/env" ]; then
  echo "    A key is already saved in $CONF/env (delete that file to enter a new one)."
else
  read -rsp "    Paste your API key (starts with sk-ant-) and press Enter: " KEY; echo
  printf 'ANTHROPIC_API_KEY=%s\n' "$KEY" > "$CONF/env"
  chmod 600 "$CONF/env"
fi

echo "==> 4/4 Sound check: you should hear a voice now."
espeak-ng "Hello. My voice is working." || echo "    No sound? Check the speaker (see the guide, step 7)."

echo
echo "Done. Start the assistant with:   bash run.sh"
