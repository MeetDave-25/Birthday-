"""Hinglish narration for KHAMOSH HAVELI with the free, offline Kokoro voice model (pip install kokoro-onnx).

Model files come from the kokoro-onnx GitHub release (no API key):
  kokoro-v1.0.onnx + voices-v1.0.bin
Voices: hm_omega (narrator, Hindi male), hf_alpha (ghost, Hindi female).

Engines (VOICE_ENGINE env var):
  google  - default: Google Translate's natural Hindi voice (no key; unofficial endpoint, personal use)
  kokoro  - fully offline fallback

Usage:
  [VOICE_ENGINE=kokoro] python scripts/make_voice.py <dir with kokoro-v1.0.onnx and voices-v1.0.bin>
Writes .voice/narration.wav (60 s, 48 kHz), then run:
  python scripts/make_soundtrack.py .voice/narration.wav && npm run render
"""
import json
import os
import urllib.parse
import urllib.request
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
MODELS = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / '.voice' / 'models')
OUT = ROOT / '.voice'
OUT.mkdir(exist_ok=True)
FPS = 30
SR = 48000

# (start frame, end frame, text in Devanagari for natural pronunciation, voice)
# Windows match NARRATION in src/timeline.ts (the on-screen subtitles).
LINES = [
    (135, 285, 'कहते हैं, इस हवेली में, वक़्त रुक गया है।', 'narrator'),
    (315, 465, 'पचहत्तर साल से, यहाँ से कोई ज़िंदा नहीं लौटा।', 'narrator'),
    (520, 650, 'रिया, सिर्फ़ एक स्टोरी के लिए आई थी।', 'narrator'),
    (690, 880, 'लेकिन इस हवेली में, वो अकेली नहीं थी।', 'narrator'),
    (940, 1120, 'फिर उसने, वो एल्बम खोला।', 'narrator'),
    (1170, 1300, 'और उसमें, अपनी ही तस्वीर थी।', 'narrator'),
    (1405, 1499, 'रिया, तुम वापस आ गई।', 'ghost'),
    (1685, 1795, 'कुछ दरवाज़े, बंद ही रहने चाहिए।', 'narrator'),
]

VOICES = {
    'narrator': ('hm_omega', 0.88),  # (voice, speed) - a little slower = more dramatic
    'ghost': ('hf_alpha', 0.82),
}

# Light, natural processing only (pitch-shifting and short echoes are what make TTS sound robotic).
# Room reverb is added later in make_soundtrack.py.
FX = {
    'narrator': 'highpass=f=60,equalizer=f=140:t=q:w=1.2:g=3,equalizer=f=4000:t=q:w=2:g=1.5,'
    'acompressor=threshold=-22dB:ratio=2.5:attack=15:release=200',
    'ghost': 'highpass=f=250,equalizer=f=6000:t=q:w=2:g=3,aecho=0.6:0.5:260|520:0.22|0.12,volume=0.9',
}

_kokoro = None
ENGINE = os.environ.get('VOICE_ENGINE', 'google')


def synth_google(text: str, out: Path):
    q = urllib.parse.urlencode({'ie': 'UTF-8', 'client': 'gtx', 'tl': 'hi', 'q': text})
    req = urllib.request.Request('https://translate.googleapis.com/translate_tts?' + q, headers={'User-Agent': 'Mozilla/5.0'})
    mp3 = out.with_suffix('.mp3')
    mp3.write_bytes(urllib.request.urlopen(req, timeout=30).read())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(mp3), str(out)], check=True)


def synth(voice: str, text: str, out: Path):
    global _kokoro
    if ENGINE == 'google':
        return synth_google(text, out)
    from kokoro_onnx import Kokoro

    if _kokoro is None:
        _kokoro = Kokoro(str(MODELS / 'kokoro-v1.0.onnx'), str(MODELS / 'voices-v1.0.bin'))
    name, speed = VOICES[voice]
    samples, sr = _kokoro.create(text, voice=name, speed=speed, lang='hi')
    sf.write(out, samples, sr)


def duration(path: Path) -> float:
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)]))


timeline = np.zeros((int(60 * SR), ), dtype=np.float32)
report = []
for i, (start, end, text, voice) in enumerate(LINES):
    raw = OUT / f'line{i}_raw.wav'
    synth(voice, text, raw)
    fx = OUT / f'line{i}.wav'
    chain = FX[voice].format(sr=sf.info(raw).samplerate)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-af', chain, '-ar', str(SR), '-ac', '1', str(fx)], check=True)
    window = (end - start) / FPS - 0.3
    d = duration(fx)
    if d > window:  # speed up just enough to fit its subtitle window
        tempo = min(1.35, d / window)
        fit = OUT / f'line{i}_fit.wav'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(fx), '-af', f'atempo={tempo:.3f}', str(fit)], check=True)
        fx = fit
        d = duration(fx)
    clip, _ = sf.read(fx, dtype='float32')
    clip = clip / (np.max(np.abs(clip)) + 1e-9) * (0.6 if voice == 'ghost' else 0.95)
    at = int((start / FPS + 0.15) * SR)
    timeline[at:at + len(clip)] += clip[: len(timeline) - at]
    report.append({'line': i, 'voice': voice, 'start_s': round(start / FPS + 0.15, 2), 'dur_s': round(d, 2), 'window_s': round(window, 2)})

sf.write(OUT / 'narration.wav', timeline, SR)
print(json.dumps(report, indent=1))
print('wrote', OUT / 'narration.wav')
