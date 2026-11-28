"""Trailer-style Hinglish narration + dialogue for KHAMOSH HAVELI.

Each line is split into short phrases with dramatic pauses (how trailer narrators deliver),
and three voices are used:
  narrator - deeper storyteller (formant-preserving pitch shift, slower, close-mic)
  rhea     - Rhea calling out in the empty corridor (natural voice, big stone-hall reverb)
  ghost    - distant echoing whisper

Engines (VOICE_ENGINE env var):
  google  - default: Google Translate's natural Hindi voice (no key; unofficial endpoint, personal use)
  kokoro  - fully offline fallback (pass the dir with kokoro-v1.0.onnx + voices-v1.0.bin)

Writes .voice/narration.wav (60 s, 48 kHz) and src/narration.json (subtitle timings from the real audio).
Then: python scripts/make_soundtrack.py .voice/narration.wav && npm run render
"""
import json
import os
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import soundfile as sf
from pedalboard import Pedalboard, Compressor, HighpassFilter, LowShelfFilter, PeakFilter, Reverb, Delay, Gain

ROOT = Path(__file__).resolve().parent.parent
MODELS = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / '.voice' / 'models')
OUT = ROOT / '.voice'
OUT.mkdir(exist_ok=True)
SR = 48000
ENGINE = os.environ.get('VOICE_ENGINE', 'google')

# Each line: start (s), latest end (s), voice, subtitle text, [(phrase in Devanagari, pause after in s)]
LINES = [
    (4.6, 9.8, 'narrator', 'Kehte hain... is haveli mein... waqt ruk gaya hai.',
     [('कहते हैं...', 0.55), ('इस हवेली में...', 0.6), ('वक़्त रुक गया है।', 0)]),
    (10.6, 15.6, 'narrator', 'Pachattar saal se... yahan se koi zinda nahi lauta.',
     [('पचहत्तर साल से...', 0.5), ('यहाँ से, कोई ज़िंदा नहीं लौटा।', 0)]),
    (17.4, 21.8, 'narrator', 'Phir ek raat... Rhea aayi.',
     [('फिर एक रात...', 0.6), ('रिया आई।', 0)]),
    (22.7, 24.6, 'rhea', 'Koi hai...?',
     [('कोई है?', 0)]),
    (25.45, 28.7, 'narrator', 'Lekin is haveli mein... woh akeli nahi thi.',
     [('लेकिन इस हवेली में...', 0.45), ('वो अकेली नहीं थी।', 0)]),
    (31.0, 37.0, 'narrator', 'Phir usne... woh album khola.',
     [('फिर उसने...', 0.7), ('वो एल्बम खोला।', 0)]),
    (39.3, 43.6, 'narrator', '...aur usme apni hi tasveer thi.',
     [('और उसमें...', 0.55), ('अपनी ही तस्वीर थी।', 0)]),
    (46.8, 49.9, 'ghost', 'Rhea... tum wapas aa gayi.',
     [('रिया...', 0.35), ('तुम वापस आ गई।', 0)]),
    (56.3, 59.7, 'narrator', 'Kuch darwaze... band hi rehne chahiye.',
     [('कुछ दरवाज़े...', 0.55), ('बंद ही रहने चाहिए।', 0)]),
]

KOKORO_VOICE = {'narrator': ('hm_omega', 0.85), 'rhea': ('hf_beta', 0.95), 'ghost': ('hf_alpha', 0.8)}
_kokoro = None


def synth_raw(voice: str, text: str, out: Path):
    global _kokoro
    if ENGINE == 'google':
        q = urllib.parse.urlencode({'ie': 'UTF-8', 'client': 'gtx', 'tl': 'hi', 'q': text})
        req = urllib.request.Request('https://translate.googleapis.com/translate_tts?' + q, headers={'User-Agent': 'Mozilla/5.0'})
        mp3 = out.with_suffix('.mp3')
        mp3.write_bytes(urllib.request.urlopen(req, timeout=30).read())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(mp3), '-ar', str(SR), '-ac', '1', str(out)], check=True)
        return
    from kokoro_onnx import Kokoro

    if _kokoro is None:
        _kokoro = Kokoro(str(MODELS / 'kokoro-v1.0.onnx'), str(MODELS / 'voices-v1.0.bin'))
    name, speed = KOKORO_VOICE[voice]
    s, sr = _kokoro.create(text, voice=name, speed=speed, lang='hi')
    tmp = out.with_name(out.stem + '_k.wav')
    sf.write(tmp, s, sr)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-ar', str(SR), '-ac', '1', str(out)], check=True)


TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse'
# Voice character: formant-preserving pitch/tempo (rubberband) keeps it human.
SHAPE = {
    'narrator': 'rubberband=pitch=0.89:tempo=0.92:formant=preserved:pitchq=quality,' + TRIM,
    'rhea': 'rubberband=pitch=1.02:formant=preserved,' + TRIM,
    'ghost': 'rubberband=pitch=0.94:tempo=0.88:formant=preserved:pitchq=quality,' + TRIM,
}

BOARDS = {
    'narrator': Pedalboard([
        HighpassFilter(70), LowShelfFilter(cutoff_frequency_hz=180, gain_db=4), PeakFilter(3500, 2.0, 1.0),
        Compressor(threshold_db=-24, ratio=3, attack_ms=8, release_ms=180),
        Reverb(room_size=0.35, damping=0.6, wet_level=0.08, dry_level=1.0),
    ]),
    'rhea': Pedalboard([
        HighpassFilter(120), Compressor(threshold_db=-22, ratio=2),
        Reverb(room_size=0.95, damping=0.3, wet_level=0.42, dry_level=0.75, width=1.0),
    ]),
    'ghost': Pedalboard([
        HighpassFilter(300), PeakFilter(6500, 4.0, 1.0),
        Delay(delay_seconds=0.32, feedback=0.25, mix=0.18),
        Reverb(room_size=0.9, damping=0.3, wet_level=0.38, dry_level=0.75, width=1.0),
        Gain(-2),
    ]),
}
LEVEL = {'narrator': 0.95, 'rhea': 0.55, 'ghost': 0.62}
TAIL = {'narrator': 0.0, 'rhea': 1.2, 'ghost': 1.8}  # reverb tails allowed past the line end

timeline = np.zeros(int(60 * SR), dtype=np.float32)
subs = []
report = []
for li, (start, end_by, voice, subtitle, phrases) in enumerate(LINES):
    clips = []
    for pi, (text, pause) in enumerate(phrases):
        raw = OUT / f'l{li}p{pi}_raw.wav'
        synth_raw(voice, text, raw)
        shaped = OUT / f'l{li}p{pi}.wav'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-af', SHAPE[voice], '-ar', str(SR), str(shaped)], check=True)
        x, _ = sf.read(shaped, dtype='float32')
        clips.append((x, pause))
    speech = sum(len(c) for c, _ in clips) / SR
    pauses = sum(p for _, p in clips)
    budget = end_by - start
    scale = 1.0
    if speech + pauses > budget:  # tighten pauses first, then (rarely) the speech itself
        pause_scale = max(0.3, (budget - speech) / pauses) if pauses else 1
        clips = [(c, p * pause_scale) for c, p in clips]
        pauses = sum(p for _, p in clips)
        if speech + pauses > budget:
            scale = (speech + pauses) / budget
    dry = np.concatenate([np.concatenate([c, np.zeros(int(p * SR), dtype=np.float32)]) for c, p in clips])
    if scale > 1.0:
        tmp = OUT / f'l{li}_tight.wav'
        sf.write(tmp, dry, SR)
        tight = tmp.with_name(tmp.stem + '2.wav')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', f'rubberband=tempo={min(scale, 1.2):.3f}:formant=preserved', str(tight)], check=True)
        dry, _ = sf.read(tight, dtype='float32')
    line_dur = len(dry) / SR
    padded = np.concatenate([dry, np.zeros(int(TAIL[voice] * SR) + SR // 2, dtype=np.float32)])
    wet = BOARDS[voice](padded[None, :], SR)[0]
    wet = wet / (np.max(np.abs(wet)) + 1e-9) * LEVEL[voice]
    at = int(start * SR)
    seg = wet[: len(timeline) - at]
    timeline[at:at + len(seg)] += seg
    sub = {'from': round(start * 30) - 3, 'to': round((start + line_dur) * 30) + 12, 'text': subtitle}
    if voice in ('ghost', 'rhea'):
        sub['whisper'] = True
    subs.append(sub)
    report.append(f'{li} {voice:8s} {start:5.2f}s  {line_dur:4.2f}s (budget {budget:.1f}s{", tightened x%.2f" % scale if scale > 1 else ""})')

sf.write(OUT / 'narration.wav', timeline, SR)
(ROOT / 'src' / 'narration.json').write_text(json.dumps(subs, indent=1, ensure_ascii=False))
print('\n'.join(report))
print('wrote', OUT / 'narration.wav', 'and src/narration.json')
