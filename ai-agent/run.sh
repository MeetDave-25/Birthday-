#!/usr/bin/env bash
# Start the assistant. Extra options are passed on, e.g.:  bash run.sh --text
cd "$(dirname "$0")"
set -a; . "$HOME/.config/voice-agent/env"; set +a
exec .venv/bin/python main.py --project "${PROJECT_DIR:-..}" "$@"
