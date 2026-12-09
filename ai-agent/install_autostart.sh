#!/usr/bin/env bash
# Make the assistant start by itself whenever the Pi turns on (needs the LED + button wired, see the guide).
# Run once:  bash install_autostart.sh      Undo:  systemctl --user disable --now voice-agent
set -euo pipefail
cd "$(dirname "$0")"
HERE="$(pwd)"
mkdir -p "$HOME/.config/systemd/user"
cat > "$HOME/.config/systemd/user/voice-agent.service" <<UNIT
[Unit]
Description=Voice AI agent
After=network-online.target sound.target

[Service]
WorkingDirectory=$HERE
ExecStart=/usr/bin/env bash $HERE/run.sh --led-pin 17 --button-pin 27
Restart=on-failure
RestartSec=5

[Install]
WantedBy=default.target
UNIT
sudo loginctl enable-linger "$USER"   # let it run without anyone logged in
systemctl --user daemon-reload
systemctl --user enable --now voice-agent
echo "Installed. See what it's doing with:  journalctl --user -u voice-agent -f"
