"""Performs the famous chorus of Jingle Bells into ../sounds/jingle-bells.wav.

"Jingle bells, jingle bells, jingle all the way, oh what fun it is to ride in a one-horse open
sleigh, hey!" twice through, as everyone knows it: James Pierpont's 1857 tune, long in the public
domain, arranged and played here by code, so the recording is original to this mod.

Glockenspiel and celesta on the melody, an oom-pah piano with a bass, sleigh bells shaking all the
way, a bell on "hey!", in a warm room. Run: python tools/make-jingle-bells.py (needs numpy).
"""
import os
import wave

import numpy as np

RATE = 44100
BPM = 132
BEAT = 60 / BPM
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sounds', 'jingle-bells.wav')
rng = np.random.default_rng(1857)

G3, A3, B3, C4, D4, E4, Fs4, G4, A4, B4, C5, D5, E5 = 55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 72, 74, 76

# The chorus in G: (MIDI note, beats). Sung twice, the second time ending home on G.
FIRST = [
    (B4, 1), (B4, 1), (B4, 2),
    (B4, 1), (B4, 1), (B4, 2),
    (B4, 1), (D5, 1), (G4, 1.5), (A4, 0.5),
    (B4, 4),
    (C5, 1), (C5, 1), (C5, 1.5), (C5, 0.5),
    (C5, 1), (B4, 1), (B4, 1), (B4, 0.5), (B4, 0.5),
    (B4, 1), (A4, 1), (A4, 1), (B4, 1),
    (A4, 2), (D5, 2),
]
SECOND = FIRST[:11] + [
    (C5, 1), (C5, 1), (C5, 1), (C5, 1),
    (C5, 1), (B4, 1), (B4, 1), (B4, 0.5), (B4, 0.5),
    (D5, 1), (D5, 1), (C5, 1), (A4, 1),
    (G4, 4),
]
# One chord a bar: (root, chord tones).
CHORDS = {
    'G': (G3, [G3, B3, D4]), 'C': (C4 - 12, [C4, E4, G4]), 'A7': (A3, [A3, C4 + 1, E4, G4]),
    'D7': (D4 - 12, [D4, Fs4, A4, C5]),
}
BARS = ['G', 'G', 'G', 'G', 'C', 'G', 'A7', 'D7', 'G', 'G', 'G', 'G', 'C', 'G', 'D7', 'G']
INTRO_BEATS = 4


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env(n, attack, decay):
    t = np.arange(n) / RATE
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / decay)


def glock(freq, seconds):
    n = int(RATE * seconds)
    t = np.arange(n) / RATE
    tone = sum(a * np.sin(2 * np.pi * freq * m * t) for m, a in [(1, 1.0), (2.76, 0.32), (5.4, 0.12)])
    return tone * env(n, 0.002, 0.55)


def celesta(freq, seconds):
    n = int(RATE * seconds)
    t = np.arange(n) / RATE
    tone = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(2 * np.pi * freq * 2 * t) + 0.08 * np.sin(2 * np.pi * freq * 3 * t)
    return tone * env(n, 0.004, 0.9)


def piano(freq, seconds):
    n = int(RATE * seconds)
    t = np.arange(n) / RATE
    detune = [1.0, 1.0015, 0.9985]
    tone = sum(sum(a / k * np.sin(2 * np.pi * freq * k * d * t) for k, a in [(1, 1), (2, 0.5), (3, 0.25), (4, 0.12)]) for d in detune) / 3
    return tone * env(n, 0.003, 0.5)


def bass(freq, seconds):
    n = int(RATE * seconds)
    t = np.arange(n) / RATE
    return (np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * freq * 2 * t)) * env(n, 0.005, 0.35)


def sleigh_bells(seconds, accent):
    """A shake of sleigh bells: a cluster of tiny high bells, bright and quick."""
    n = int(RATE * seconds)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    for _ in range(7):
        f = rng.uniform(4200, 7800)
        start = int(rng.uniform(0, 0.025) * RATE)
        part = np.sin(2 * np.pi * f * t[: n - start]) * np.exp(-t[: n - start] / rng.uniform(0.03, 0.07))
        out[start:] += part
    noise = rng.standard_normal(n) * np.exp(-t / 0.03)
    noise = np.diff(noise, prepend=0)  # brighter: keep the highs
    return (out * 0.12 + noise * 0.05) * accent


def add(buf, at_beats, sound, gain):
    i = int(at_beats * BEAT * RATE)
    end = min(len(buf), i + len(sound))
    buf[i:end] += sound[: end - i] * gain


def reverb(x, wet=0.22):
    """A small warm room: a few combs into an allpass."""
    out = np.zeros(len(x) + RATE)
    src = np.concatenate([x, np.zeros(RATE)])
    for d, g in [(0.0297, 0.77), (0.0371, 0.74), (0.0411, 0.72), (0.0437, 0.7)]:
        k = int(d * RATE)
        y = src.copy()
        for i in range(k, len(y), k):
            y[i:i + k] += y[i - k:i][: len(y[i:i + k])] * g
        out += y
    out /= 4
    return np.concatenate([x, np.zeros(RATE)]) * (1 - wet) + out * wet


def main():
    melody = FIRST + SECOND
    total_beats = INTRO_BEATS + sum(b for _, b in melody) + 4
    buf = np.zeros(int(total_beats * BEAT * RATE) + RATE)

    # Sleigh bells all the way: on every eighth, louder on the beat; a shake to bring it in.
    for k in range(int((total_beats - 3) * 2)):
        beat = k / 2
        accent = 1.0 if k % 2 == 0 else 0.55
        if beat < INTRO_BEATS:
            accent *= 0.6 + 0.4 * beat / INTRO_BEATS
        add(buf, beat, sleigh_bells(0.18, accent), 1.0)

    # The tune: glockenspiel and celesta together.
    at = INTRO_BEATS
    for note, beats in melody:
        add(buf, at, glock(hz(note + 12), max(0.6, beats * BEAT + 0.3)), 0.32)
        add(buf, at, celesta(hz(note), max(0.6, beats * BEAT + 0.4)), 0.42)
        at += beats

    # Oom-pah: the bass on beats one and three, the chord on two and four.
    for bar, name in enumerate(BARS):
        root, tones = CHORDS[name]
        start = INTRO_BEATS + bar * 4
        for b in (0, 2):
            add(buf, start + b, bass(hz(root), BEAT * 1.6), 0.45 if b == 0 else 0.32)
        for b in (1, 3):
            for m in tones:
                add(buf, start + b, piano(hz(m), BEAT * 1.4), 0.09)

    # "Hey!": a bright bell and a shake where the first chorus ends, a last ring at the very end.
    hey = INTRO_BEATS + sum(b for _, b in FIRST) - 2
    add(buf, hey, glock(hz(D5 + 12), 1.2), 0.5)
    add(buf, hey, sleigh_bells(0.5, 1.6), 1.0)
    end = INTRO_BEATS + sum(b for _, b in melody)
    for m in (G4, B4, D5, G4 + 12):
        add(buf, end, celesta(hz(m), 2.5), 0.25)
    add(buf, end, sleigh_bells(0.6, 1.4), 1.0)

    mix = reverb(buf)
    fade = int(0.8 * RATE)
    mix[-fade:] *= np.linspace(1, 0, fade)
    mix = mix / np.max(np.abs(mix)) * 0.89
    pcm = (mix * 32767).astype('<i2')
    with wave.open(OUT, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(pcm.tobytes())
    print(f'jingle-bells.wav: {len(pcm) / RATE:.1f} s, {os.path.getsize(OUT)} bytes')


if __name__ == '__main__':
    main()
