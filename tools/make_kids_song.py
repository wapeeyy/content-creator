"""Original, royalty-free kids' song for the "Count the Balloons" short.

Everything is synthesised here with numpy: own melody, own arrangement, no samples,
no existing song -> nothing that YouTube Content ID can match.

Usage: python tools/make_kids_song.py OUT.wav
Timeline (120 BPM, 1 beat = 0.5 s, 64 beats = 32 s) must match remotion/src/kids/timeline.ts
"""

import sys
import wave

import numpy as np

SR = 48000
BPM = 120
BEAT = 60 / BPM
BEATS = 64
rng = np.random.default_rng(3)

N = int(SR * BEAT * BEATS)
mix = np.zeros(N)


def hz(note):
    names = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
    semi = names[note[0]] + (1 if "#" in note else 0)
    octave = int(note[-1])
    return 440.0 * 2 ** ((semi + 12 * (octave + 1) - 69) / 12)


def place(buf, beat, gain=1.0):
    i = int(beat * BEAT * SR)
    j = min(N, i + len(buf))
    if i < N:
        mix[i:j] += buf[: j - i] * gain


def tt(d):
    return np.arange(int(SR * d)) / SR


def marimba(f, d=0.9):
    t = tt(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 4.5)
    x += 0.35 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 18)
    x += 0.15 * np.sin(2 * np.pi * f * 10 * t) * np.exp(-t * 40)
    a = int(SR * 0.003)
    x[:a] *= np.linspace(0, 1, a)
    return x


def glock(f, d=1.2):
    t = tt(d)
    x = np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 3) + 0.3 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 9)
    a = int(SR * 0.002)
    x[:a] *= np.linspace(0, 1, a)
    return x


def bass(f, d):
    t = tt(d)
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    e = np.exp(-t * 2.5)
    a = int(SR * 0.005)
    e[:a] *= np.linspace(0, 1, a)
    r = int(SR * 0.03)
    e[-r:] *= np.linspace(1, 0, r)
    return x * e


def pad(freqs, d):
    t = tt(d)
    x = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) + 0.5 * np.sin(2 * np.pi * f * 1.003 * t) for f in freqs)
    e = np.minimum(1, t / 0.25) * np.minimum(1, (d - t) / 0.3)
    return x * e


def kick():
    t = tt(0.25)
    f = 50 + 110 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)


def clap():
    t = tt(0.18)
    n = rng.standard_normal(len(t))
    n = n - np.concatenate([[0], n[:-1]])  # brighten
    return n * np.exp(-t * 28)


def shaker():
    t = tt(0.06)
    n = rng.standard_normal(len(t))
    n = n - np.concatenate([[0], n[:-1]])
    return n * np.exp(-t * 70) * np.minimum(1, t / 0.01)


# ---- harmony: C G Am F, one chord per bar (4 beats) ----
CHORDS = {
    "C": (["C3"], ["C4", "E4", "G4"]),
    "G": (["G2"], ["B3", "D4", "G4"]),
    "Am": (["A2"], ["C4", "E4", "A4"]),
    "F": (["F2"], ["C4", "F4", "A4"]),
}
PROG = ["C", "G", "Am", "F"]
ARP = {"C": ["C5", "E5", "G5", "E5"], "G": ["B4", "D5", "G5", "D5"], "Am": ["A4", "C5", "E5", "C5"], "F": ["A4", "C5", "F5", "C5"]}

for bar in range(16):
    ch = PROG[bar % 4]
    root, triad = CHORDS[ch]
    b0 = bar * 4
    place(pad([hz(n) for n in triad], 4 * BEAT), b0, 0.035)
    for k, off in enumerate([0, 1.5, 2, 3]):
        place(bass(hz(root[0]) * (2 if k == 3 else 1), BEAT * (1.4 if off == 0 else 0.9)), b0 + off, 0.32)
    # drums (lighter in the intro, none in the very first beat so frame 0 is clean)
    for b in range(4):
        if bar == 0 and b == 0:
            continue
        if b in (0, 2):
            place(kick(), b0 + b, 0.55)
        if b in (1, 3) and bar >= 1:
            place(clap(), b0 + b, 0.11)
        for h in (0, 0.5):
            place(shaker(), b0 + b + h, 0.05 if h == 0 else 0.08)

# ---- melody ----
mel = []  # (beat, note, gain, instrument)
# intro (bars 0-1): "count with me" call
for b, n in [(0, "G5"), (0.5, "E5"), (1, "G5"), (2, "E5"), (3, "C5"), (4, "D5"), (5, "E5"), (6, "G5")]:
    mel.append((b, n, 0.5, "m"))

COUNT = ["C5", "D5", "E5", "F5", "G5"]
for k in range(5):
    b0 = 8 + k * 8  # each balloon = 2 bars
    ch = PROG[(b0 // 4) % 4]
    for i, n in enumerate(ARP[ch]):  # bar A: arpeggio while the balloon inflates
        mel.append((b0 + i, n, 0.42, "m"))
    # bar B: the counting note (same beat the number pops on screen) + echo
    mel.append((b0 + 4, COUNT[k], 0.6, "m"))
    mel.append((b0 + 4, COUNT[k], 0.35, "g"))
    mel.append((b0 + 6, COUNT[k], 0.4, "m"))
    mel.append((b0 + 6.5, COUNT[k], 0.3, "m"))

# recap (bars 12-13): 1-2-3-4-5 on consecutive beats, then "yay!"
for i, n in enumerate(COUNT):
    mel.append((48 + i, n, 0.55, "m"))
    mel.append((48 + i, n, 0.3, "g"))
for n in ["G5", "B5", "D6"]:
    mel.append((54, n, 0.3, "m"))
mel.append((54, "G5", 0.35, "g"))
# outro (bars 14-15): balloons float away, falling line back to the intro
for b, n in [(56, "E5"), (57, "D5"), (58, "C5"), (59, "E5"), (60, "D5"), (61, "C5"), (62, "D5"), (63, "G4")]:
    mel.append((b, n, 0.42, "m"))

for b, n, g, ins in mel:
    place(marimba(hz(n)) if ins == "m" else glock(hz(n)), b, g)

# soft fade on the last 30 ms so the loop point does not click
mix[-int(SR * 0.03):] *= np.linspace(1, 0, int(SR * 0.03))
mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.85
pcm = (mix * 32767).astype(np.int16)
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("wrote", sys.argv[1], f"{N / SR:.1f}s")
