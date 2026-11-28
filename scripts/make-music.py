"""Synthesize a royalty-free lofi bed at an exact tempo, so cuts can land on the beat.

A real track (YouTube Audio Library, Pixabay Music...) will always sound better; this is the free fallback.

  .venv/bin/python scripts/make-music.py out.wav --bpm 80 --bars 10 --intro 1 --outro 1

Bar 1..intro: keys + bass only. Drums enter on the first beat after the intro with a riser into it
(time = intro * 4 * 60/bpm, a strong cut point). The last `outro` bars drop the drums and ring out.
"""
import argparse

import numpy as np
import scipy.io.wavfile as wf
import scipy.signal as sg

ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--bpm", type=float, default=80)
ap.add_argument("--bars", type=int, default=10)
ap.add_argument("--intro", type=int, default=1)
ap.add_argument("--outro", type=int, default=1)
ap.add_argument("--seed", type=int, default=3)
a = ap.parse_args()

SR = 44100
BEAT = 60 / a.bpm
BAR = 4 * BEAT
DUR = a.bars * BAR + 2.5  # tail for the reverb to ring out
rng = np.random.default_rng(a.seed)
N = int(SR * DUR)
mix = {k: np.zeros((N, 2)) for k in ("keys", "bass", "drums", "fx")}


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def add(bus, sig, start, gain=1.0, pan=0.0):
    i = int(start * SR)
    n = min(len(sig), N - i)
    if n <= 0 or i < 0:
        return
    mix[bus][i:i + n, 0] += sig[:n] * gain * np.sqrt((1 - pan) / 2) * 1.414
    mix[bus][i:i + n, 1] += sig[:n] * gain * np.sqrt((1 + pan) / 2) * 1.414


def lp(x, hz_, order=2):
    return sg.lfilter(*sg.butter(order, hz_ / (SR / 2)), x)


def hp(x, hz_, order=2):
    return sg.lfilter(*sg.butter(order, hz_ / (SR / 2), "high"), x)


def epiano(m, length):
    """Rhodes-ish: bell attack + warm sine body, slight detune and tremolo."""
    t = np.arange(int(SR * length)) / SR
    f = hz(m)
    body = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.001 * t) * np.exp(-t * 1.5)
    bell = 0.25 * np.sin(2 * np.pi * f * 7.02 * t) * np.exp(-t * 9)
    env = np.minimum(1, t / 0.006) * np.exp(-t * 0.55) * np.minimum(1, (length - t) / 0.25)
    trem = 1 + 0.12 * np.sin(2 * np.pi * 4.2 * t)
    return (body + bell) * env * trem


def kick():
    t = np.arange(int(SR * 0.5)) / SR
    f = 48 + 90 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) + 0.3 * np.exp(-t * 300) * rng.standard_normal(len(t))


def snare():
    t = np.arange(int(SR * 0.35)) / SR
    noise = sg.lfilter(*sg.butter(2, [1200 / (SR / 2), 7000 / (SR / 2)], "band"), rng.standard_normal(len(t)))
    return noise * np.exp(-t * 16) * 0.9 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25) * 0.5


def hat(open_=False):
    t = np.arange(int(SR * (0.25 if open_ else 0.06))) / SR
    return hp(rng.standard_normal(len(t)), 7500) * np.exp(-t * (14 if open_ else 70))


def riser(length):
    t = np.arange(int(SR * length)) / SR
    noise = rng.standard_normal(len(t))
    out = np.zeros_like(noise)
    # sweep a band-pass upward in small blocks
    blocks = 40
    for b in range(blocks):
        s, e = b * len(t) // blocks, (b + 1) * len(t) // blocks
        fc = 400 * (12 ** (b / blocks))
        out[s:e] = sg.lfilter(*sg.butter(2, [fc / (SR / 2), min(0.99, fc * 1.6 / (SR / 2))], "band"), noise[s:e])
    return out * (t / length) ** 2


# Fmaj7 - Em7 - Dm9 - Cmaj7, one chord per bar (voicings around middle C), roots for the bass.
prog = [([53, 57, 60, 64], 41), ([52, 55, 59, 62], 40), ([50, 53, 57, 60, 64], 38), ([48, 52, 55, 59], 36)]
melody_pool = [69, 72, 74, 76, 79, 81]
drums_from, drums_to = a.intro, a.bars - a.outro

for bar in range(a.bars):
    t0 = bar * BAR
    notes, root = prog[bar % 4]
    # keys: chord on beat 1 (strummed), a softer re-hit on the "and" of 2
    for j, m in enumerate(notes):
        add("keys", epiano(m, BAR + 0.6), t0 + j * 0.012, gain=0.16, pan=-0.3 + 0.15 * j)
    for j, m in enumerate(notes[1:]):
        add("keys", epiano(m + 12, BEAT * 1.2), t0 + BEAT * 1.5 + j * 0.01, gain=0.05, pan=0.3)
    # sparse melody after the intro
    if drums_from <= bar < drums_to:
        for b in (0, 1.5, 2.5, 3):
            if rng.random() < 0.55:
                add("keys", epiano(int(rng.choice(melody_pool)), BEAT * 1.5), t0 + b * BEAT, gain=0.07, pan=rng.uniform(-0.5, 0.5))
    # bass: root on 1, fifth on the "and" of 3
    tb = np.arange(int(SR * BEAT * 2)) / SR
    for when, note in ((0, root), (2.5, root + 7)):
        s = np.sin(2 * np.pi * hz(note) * tb) * np.exp(-tb * 1.2) * np.minimum(1, tb / 0.01)
        add("bass", s, t0 + when * BEAT, gain=0.42)
    # drums: boom-bap with swing
    if drums_from <= bar < drums_to:
        swing = BEAT * 0.08
        for k in (0, 2.5):
            add("drums", kick(), t0 + k * BEAT, gain=0.9)
        if rng.random() < 0.5:
            add("drums", kick(), t0 + 3.75 * BEAT, gain=0.5)
        for k in (1, 3):
            add("drums", snare(), t0 + k * BEAT, gain=0.42)
        for k in range(8):
            when = t0 + k * BEAT / 2 + (swing if k % 2 else 0)
            add("drums", hat(open_=(k == 7 and bar % 2 == 1)), when, gain=0.11 if k % 2 else 0.16, pan=0.25)

# riser + crash-ish noise into the drum entry
if drums_from > 0:
    add("fx", riser(BEAT * 2), drums_from * BAR - BEAT * 2, gain=0.12)
    t = np.arange(int(SR * 1.8)) / SR
    add("fx", hp(rng.standard_normal(len(t)), 5000) * np.exp(-t * 3), drums_from * BAR, gain=0.07)

# mix: lofi tone on keys, sidechain-ish pump from the kick, vinyl crackle, small room
out = mix["keys"].copy()
for ch in range(2):
    out[:, ch] = lp(out[:, ch], 3800)
out += mix["bass"] + mix["drums"] * 0.9 + mix["fx"]
for ch in range(2):
    out[:, ch] = lp(out[:, ch], 9000)
crackle = np.zeros(N)
pops = rng.integers(0, N, int(DUR * 6))
crackle[pops] = rng.uniform(-1, 1, len(pops))
crackle = hp(lp(crackle, 5000), 1000) * 0.5 + hp(rng.standard_normal(N), 3000) * 0.004
out += crackle[:, None] * 0.25
ir_t = np.arange(int(SR * 1.6)) / SR
for ch in range(2):
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 3.5)
    ir[0] = 0
    out[:, ch] += sg.fftconvolve(out[:, ch], ir)[:N] * 0.012
tt = np.arange(N) / SR
out *= np.minimum(1, tt / 0.3)[:, None] * np.minimum(1, (DUR - tt) / 1.5)[:, None]
out = np.tanh(out / np.abs(out).max() * 1.4) / np.tanh(1.4) * 0.89
wf.write(a.out, SR, (out * 32767).astype(np.int16))
print(f"{a.out}: {DUR:.2f}s at {a.bpm:g} BPM, beat {BEAT:.3f}s, bar {BAR:.3f}s, drums in at {drums_from * BAR:.2f}s, out at {drums_to * BAR:.2f}s")
