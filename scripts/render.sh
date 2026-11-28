#!/usr/bin/env bash
# Render the final vertical video, then level the audio to -14 LUFS (the TikTok / Reels / Shorts target).
# Usage: scripts/render.sh <name>
set -euo pipefail
cd "$(dirname "$0")/.."
name="$1"
mkdir -p output "work/$name"
raw="work/$name/render-raw.mp4"
npx remotion render src/index.ts Explainer "$raw" \
  --props="{\"name\":\"$name\"}" --codec=h264 --crf=18 --concurrency=4
ffmpeg -v error -y -i "$raw" -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 -c:a aac -b:a 192k \
  -movflags +faststart "output/$name.mp4"
echo "-> output/$name.mp4"
