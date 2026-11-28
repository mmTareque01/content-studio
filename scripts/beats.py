"""Find the beat grid of a music track so cuts and cues can land on it.

  .venv/bin/python scripts/beats.py public/assets/music/track.mp3 [out.json]

Prints the tempo, every beat time, and the strongest onsets (drops, hits): the best cut points.
Writes beats.json next to the track unless an output path is given.
"""
import json
import sys
from pathlib import Path

import librosa
import numpy as np

src = sys.argv[1]
out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(src).with_suffix(".beats.json")

y, sr = librosa.load(src, sr=22050, mono=True)
tempo, frames = librosa.beat.beat_track(y=y, sr=sr, units="frames")
beats = librosa.frames_to_time(frames, sr=sr)
env = librosa.onset.onset_strength(y=y, sr=sr)
strength = env[frames] if len(frames) else np.array([])
# Beats much louder than their neighbours: drops, snare hits, section changes.
hits = [round(float(beats[i]), 3) for i in np.argsort(-strength)[: max(4, len(beats) // 8)]]
bpm = float(np.atleast_1d(tempo)[0])

data = {
    "bpm": round(bpm, 2),
    "beat": round(60 / bpm, 4) if bpm else None,
    "duration": round(len(y) / sr, 3),
    "beats": [round(float(b), 3) for b in beats],
    "bars": [round(float(b), 3) for b in beats[::4]],  # assumes the first detected beat is a downbeat
    "hits": sorted(hits),
}
out.write_text(json.dumps(data, indent=1))
print(f"{bpm:.1f} BPM, {len(beats)} beats, first at {beats[0] if len(beats) else 0:.2f}s -> {out}")
print("strong hits:", ", ".join(f"{h:.2f}" for h in data["hits"]))
