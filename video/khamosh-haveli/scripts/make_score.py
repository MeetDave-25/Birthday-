"""Composes the KHAMOSH HAVELI trailer score as MIDI and renders it with real sampled instruments.

Instruments: FluidR3 General-MIDI soundfont (apt install fluidsynth fluid-soundfont-gm).
Structure (seconds, synced to src/timeline.ts):
  0-10   music-box lullaby (A minor) + low string pad
  10-30  low string ostinato building, chord walk Am-F-Dm-E, timpani on scene changes
  22-38  choir + dissonant tremolo strings (corridor / ghost), rising brass, timpani roll
  38     ORCHESTRA HIT (photo reveal), then silence; detuned music box returns (eyes)
  44-50  montage: taiko + timpani + brass hits, 16th ostinato, snare roll, hard cut to silence
  51     title: full orchestra + choir chord; 56-59 lullaby ends unresolved
Output: .voice/score.wav (48 kHz stereo)
"""
import subprocess
import sys
from pathlib import Path

import mido
import numpy as np
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, Gain
from pedalboard.io import AudioFile

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '.voice'
OUT.mkdir(exist_ok=True)
SF2 = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/sounds/sf2/FluidR3_GM.sf2'
TPB = 960  # ticks per beat; tempo = 60 bpm so 1 beat = 1 second

PROGRAMS = {  # channel: GM program
    0: 10,   # music box
    1: 49,   # slow strings pad
    2: 48,   # string ensemble (ostinato)
    3: 43,   # contrabass
    4: 44,   # tremolo strings
    5: 52,   # choir aahs
    6: 61,   # brass section
    7: 47,   # timpani
    8: 55,   # orchestra hit
    10: 116,  # taiko
    11: 0,   # grand piano
    12: 119,  # reverse cymbal
    13: 60,  # french horns
}
events = []  # (time_s, msg)


def note(t, dur, pitch, vel, ch):
    vel = int(max(1, min(127, vel)))
    events.append((t, mido.Message('note_on', channel=ch, note=pitch, velocity=vel)))
    events.append((t + dur, mido.Message('note_off', channel=ch, note=pitch, velocity=0)))


def chord(t, dur, pitches, vel, ch):
    for p in pitches:
        note(t, dur, p, vel, ch)


def cc_ramp(t0, t1, v0, v1, ch, cc=11, steps=40):
    for k in range(steps + 1):
        t = t0 + (t1 - t0) * k / steps
        events.append((t, mido.Message('control_change', channel=ch, control=cc, value=int(v0 + (v1 - v0) * k / steps))))


def bend(t, cents, ch):
    events.append((t, mido.Message('pitchwheel', channel=ch, pitch=int(8191 * cents / 200))))


# ------------------------------------------------------------------ 1. lullaby + pad
LULLABY = [(76, 1), (81, 1), (83, 1), (84, 2), (83, 1), (81, 1), (80, 2), (81, 3)]


def lullaby(t, unit, vel, ch=0, end=None):
    seq = LULLABY if end is None else end
    for p, d in seq:
        note(t, d * unit * 1.6, p, vel, ch)
        t += d * unit
    return t


t = lullaby(0.4, 0.42, 70)
lullaby(t + 0.3, 0.44, 55)
note(4.0, 6.0, 33, 90, 11)  # low piano "dong"
note(4.0, 6.0, 21, 70, 11)

CHORDS = [(4, [45, 52, 57]), (10, [41, 48, 57]), (16, [38, 50, 53]), (22, [40, 47, 56]), (28, [45, 52, 57])]
for i, (t0, notes) in enumerate(CHORDS):
    end = CHORDS[i + 1][0] if i + 1 < len(CHORDS) else 38
    chord(t0, end - t0 + 0.4, notes, 55 + i * 8, 1)
    note(t0, end - t0 + 0.4, notes[0] - 12, 70 + i * 6, 3)
cc_ramp(4, 37.9, 60, 120, 1)
cc_ramp(4, 37.9, 70, 120, 3)

# ------------------------------------------------------------------ 2. ostinato 10-38
ROOTS = {10: 41, 16: 38, 22: 40, 28: 45, 34: 45}
t = 10.0
while t < 37.9:
    root = [r for s, r in sorted(ROOTS.items()) if s <= t][-1]
    step = 0.25 if t < 30 else 0.125
    pattern = [0, 0, 12, 0, 0, 0, 15, 12] if t >= 22 else [0, 0, 0, 12]
    i = int(round((t - 10) / step))
    vel = 45 + (t - 10) / 28 * 70
    note(t, step * 0.6, root + pattern[i % len(pattern)], vel + (12 if i % 4 == 0 else 0), 2)
    t += step
for t0 in (10.0, 16.0, 22.0):
    note(t0, 1.5, 45, 85, 7)  # timpani on scene changes

# ------------------------------------------------------------------ 3. corridor: choir, tremolo, ghost stings
chord(22.0, 16.0, [57, 60, 64], 50, 5)
cc_ramp(22, 37.9, 50, 115, 5)
chord(22.5, 8.0, [76, 77], 40, 4)
cc_ramp(22.5, 30, 40, 110, 4)
for t0, p in ((23.2, 96), (25.3, 97), (27.1, 95), (28.9, 98)):
    chord(t0, 1.2, [p, p + 1], 70, 11)  # high piano dissonances (ghost moments)
note(25.3, 0.8, 57, 90, 8)
# riser 34-38: chromatic tremolo climb
for k in range(16):
    chord(34 + k * 0.25, 0.3, [69 + k, 76 + k], 60 + k * 4, 4)
# rising brass 30-38
for k, p in enumerate([45, 48, 50, 52]):
    chord(30 + k * 2, 2.1, [p, p + 12], 60 + k * 15, 6)
    note(30 + k * 2, 2.1, p + 7, 55 + k * 15, 13)
# timpani roll + reverse cymbal into the hit
for k in range(int(4.0 / 0.07)):
    note(34 + k * 0.07, 0.06, 45, 40 + k * 1.4, 7)
note(35.6, 3.0, 60, 110, 12)

# ------------------------------------------------------------------ 4. THE HIT at 38 + silence + detuned lullaby (eyes)
HITS = [38.0, 44.0, 45.5, 47.0, 48.5]
for h in HITS:
    big = h == 38.0
    chord(h, 1.4 if big else 0.9, [57, 69], 127, 8)
    chord(h, 1.6, [33, 45], 127 if big else 115, 6)
    note(h, 1.6, 33, 127, 13)
    note(h, 1.0, 45, 127, 7)
    note(h, 0.5, 35, 127, 9)  # kick
    note(h, 2.0 if big else 1.0, 49, 120, 9)  # crash
    note(h, 3.0, 28, 127, 3)
bend(40.0, -60, 0)
lullaby(40.2, 0.6, 60, end=[(76, 1), (81, 1), (83, 1), (84, 2), (83, 3)])
bend(44.0, 0, 0)

# ------------------------------------------------------------------ 5. montage 44-50: taiko + 16ths, snare roll, cut
t = 44.0
k = 0
while t < 49.95:
    gap = max(0.14, 0.42 - (t - 44) * 0.05)
    note(t, 0.3, 60 if k % 2 == 0 else 62, 110 if k % 4 == 0 else 85, 10)
    t += gap
    k += 1
t = 44.0
while t < 49.95:
    note(t, 0.08, 45 + (12 if int((t - 44) / 0.125) % 4 == 2 else 0), 90, 2)
    t += 0.125
chord(44.0, 5.9, [69, 70, 75], 70, 4)
cc_ramp(44, 49.9, 70, 125, 4)
for k in range(int(1.45 / 0.05)):
    note(48.5 + k * 0.05, 0.04, 38, 50 + k * 2.6, 9)  # snare roll
note(48.0, 2.5, 60, 115, 12)  # reverse cymbal into the title (it is cut by the silence, tail returns at 51)

# ------------------------------------------------------------------ 6. title 51 + ending
chord(51.0, 5.0, [57, 69], 127, 8)
chord(51.0, 5.5, [33, 45, 57], 127, 6)
chord(51.0, 5.5, [45, 52, 57, 64], 120, 13)
chord(51.0, 6.0, [45, 57, 60, 64, 69], 115, 5)
chord(51.0, 6.0, [45, 52, 57, 60, 64], 110, 1)
note(51.0, 6.0, 21, 127, 3)
note(51.0, 2.0, 45, 127, 7)
note(51.0, 0.5, 35, 127, 9)
note(51.0, 3.0, 49, 127, 9)
note(51.0, 4.0, 52, 110, 9)  # china cymbal
for ch in (1, 3, 5, 6, 13):
    cc_ramp(51.5, 56.0, 127, 0, ch)
lullaby(56.2, 0.5, 58, end=[(76, 1), (81, 1), (83, 1), (84, 1), (80, 4)])

# ------------------------------------------------------------------ write MIDI (channel 9 = GM drums)
mid = mido.MidiFile(ticks_per_beat=TPB)
track = mido.MidiTrack()
mid.tracks.append(track)
track.append(mido.MetaMessage('set_tempo', tempo=1_000_000, time=0))
for ch, prog in PROGRAMS.items():
    track.append(mido.Message('program_change', channel=ch, program=prog, time=0))
    track.append(mido.Message('control_change', channel=ch, control=91, value=70, time=0))  # reverb send
    track.append(mido.Message('control_change', channel=ch, control=7, value=110, time=0))
    track.append(mido.Message('control_change', channel=ch, control=11, value=100, time=0))
track.append(mido.Message('control_change', channel=0, control=11, value=127, time=0))
events.sort(key=lambda e: (e[0], 0 if e[1].type == 'note_off' else 1))
last = 0
for t, msg in events:
    tick = int(round(t * TPB))
    track.append(msg.copy(time=max(0, tick - last)))
    last = max(last, tick)
track.append(mido.MetaMessage('end_of_track', time=TPB * 2))
midi_path = OUT / 'score.mid'
mid.save(midi_path)

raw = OUT / 'score_raw.wav'
subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.7', '-r', '48000', '-F', str(raw), SF2, str(midi_path)], check=True)

with AudioFile(str(raw)) as f:
    audio = f.read(f.frames)
    sr = f.samplerate
board = Pedalboard([
    HighpassFilter(28),
    Reverb(room_size=0.88, damping=0.4, wet_level=0.28, dry_level=0.8, width=1.0),
    Compressor(threshold_db=-16, ratio=2.5, attack_ms=20, release_ms=250),
    Gain(2.0),
])
wet = board(audio, sr)
n = int(60 * sr)
wet = wet[:, :n] if wet.shape[1] >= n else np.pad(wet, ((0, 0), (0, n - wet.shape[1])))
# hard silences (trailer "drop-outs") with short fades
t_ax = np.arange(n) / sr
gate = np.ones(n)
for a, b in ((38.9, 40.0), (50.0, 51.0)):
    gate *= np.clip(np.abs(t_ax - (a + b) / 2) - (b - a) / 2 + 0.06, 0, 0.06) / 0.06
gate[t_ax > 38.25] *= np.where((t_ax > 38.25) & (t_ax < 40.0), np.clip(1 - (t_ax - 38.25) / 0.7, 0, 1), 1)[t_ax > 38.25]
wet *= gate
wet /= np.max(np.abs(wet)) + 1e-9
with AudioFile(str(OUT / 'score.wav'), 'w', sr, wet.shape[0]) as f:
    f.write((wet * 0.95).astype(np.float32))
print('wrote', OUT / 'score.wav')
