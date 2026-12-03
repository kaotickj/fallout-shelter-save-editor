#!/usr/bin/env python3
"""Rebuild the original V.A.S. terminal effects without external dependencies.

All waveforms are synthesized here. No game recordings or sampled assets are used.
Output: 22,050 Hz, mono, signed 16-bit PCM WAV files in assets/audio/.
"""
from __future__ import annotations

import math
from pathlib import Path
import random
import struct
import wave

RATE = 22050
DESTINATION = Path(__file__).resolve().parents[1] / "assets" / "audio"
TAU = math.tau


def envelope(t: float, length: float, attack: float = 0.008, release: float = 0.035) -> float:
    if not 0 <= t < length:
        return 0.0
    return min(1.0, t / attack) * min(1.0, (length - t) / release)


def tone(t: float, frequency: float, end_frequency: float | None = None,
         length: float = 1.0, grit: float = 0.12) -> float:
    frequency_end = frequency if end_frequency is None else end_frequency
    phase = TAU * (frequency * t + (frequency_end - frequency) * t * t / (2 * length))
    return (math.sin(phase) + grit * math.sin(3 * phase)) / (1 + grit)


def synthesize(name: str, duration: float, notes: list[tuple], noise: float = 0.0) -> None:
    # Seed independently so adding a sound never changes any existing output.
    rng = random.Random("V.A.S. / " + name)
    samples = []
    for sample_number in range(round(duration * RATE)):
        t = sample_number / RATE
        value = 0.0
        for start, length, frequency, frequency_end, gain in notes:
            local_t = t - start
            value += gain * envelope(local_t, length) * tone(local_t, frequency, frequency_end, length)
        # A faint decaying contact click, never harsh full-scale noise.
        if noise:
            value += noise * rng.uniform(-1, 1) * math.exp(-t * 100) * envelope(t, duration, 0.001, 0.01)
        samples.append(value)
    peak = max(abs(sample) for sample in samples) or 1.0
    # Moderate asset level plus the controller's 20% default gain.
    scale = min(1.0, 0.68 / peak)
    pcm = struct.pack("<" + "h" * len(samples), *(round(sample * scale * 32767) for sample in samples))
    DESTINATION.mkdir(parents=True, exist_ok=True)
    path = DESTINATION / (name + ".wav")
    with wave.open(str(path), "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(RATE)
        output.writeframes(pcm)
    print(f"{path.name}: {duration:.2f}s, {path.stat().st_size:,} bytes")


def main() -> None:
    synthesize("rotary", 0.045, [(0, 0.038, 550, 310, 0.38)], noise=0.12)
    synthesize("select", 0.15, [(0, 0.06, 640, 640, 0.34), (0.065, 0.075, 960, 960, 0.29)])
    synthesize("power", 0.63, [
        (0, 0.22, 90, 210, 0.25),
        (0.10, 0.22, 280, 620, 0.20),
        (0.34, 0.08, 640, 640, 0.27),
        (0.45, 0.14, 960, 960, 0.23),
    ], noise=0.04)
    synthesize("save", 0.32, [
        (0, 0.075, 520, 520, 0.28),
        (0.085, 0.075, 780, 780, 0.27),
        (0.17, 0.13, 1040, 1040, 0.25),
    ])
    synthesize("error", 0.26, [(0, 0.10, 190, 155, 0.29), (0.135, 0.11, 155, 125, 0.26)])
    synthesize("tab", 0.11, [(0, 0.095, 460, 750, 0.27)], noise=0.035)


if __name__ == "__main__":
    main()
