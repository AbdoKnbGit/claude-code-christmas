#!/bin/sh
# Downloads Santa's "Ho ho ho" from Freesound (CC0, see sounds/CREDITS.md) and processes it as the
# mod ships it; then performs Jingle Bells. Needs curl, ffmpeg, python with numpy.
set -e
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
curl -sSL -A "christmas-snow-theme (hobby mod)" -o "$tmp/santa.mp3" "https://cdn.freesound.org/previews/325/325180_1754432-hq.mp3"
ffmpeg -v error -y -i "$tmp/santa.mp3" \
  -af "atrim=start=4.2:end=7.0,asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=2.7:d=0.1,asetrate=44100*0.94,aresample=44100,bass=g=4:f=140,treble=g=-2:f=6000,apad=pad_dur=1.6,aecho=0.85:0.8:90|230|430:0.35|0.24|0.14,loudnorm=I=-14:TP=-1.5,atrim=end=4.1,afade=t=out:st=3.7:d=0.4" \
  -ac 1 -ar 22050 -c:a pcm_s16le sounds/ho-ho-ho.wav
python tools/make-jingle-bells.py
ffmpeg -v error -y -i sounds/jingle-bells.wav -ar 22050 -c:a pcm_s16le "$tmp/jb.wav" && mv "$tmp/jb.wav" sounds/jingle-bells.wav
rm -rf "$tmp"
echo "sounds/ho-ho-ho.wav and sounds/jingle-bells.wav are ready"
