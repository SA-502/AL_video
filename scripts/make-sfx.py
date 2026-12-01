"""Synthesises the series' sound effects into public/sfx/*.wav (no third-party audio, no licence questions).

    python3 scripts/make-sfx.py
"""

import os
import wave

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "sfx")
rng = np.random.default_rng(7)


def t_of(sec):
    return np.arange(int(SR * sec)) / SR


def one_pole_lowpass(x, cutoff):
    """Lowpass whose cutoff (Hz) may change per sample."""
    cutoff = np.broadcast_to(cutoff, x.shape)
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a[i]) * x[i] + a[i] * acc
        y[i] = acc
    return y


def bandpass(x, lo, hi):
    return one_pole_lowpass(x, hi) - one_pole_lowpass(x, lo)


def save(name, x, gain=0.9):
    x = x / (np.max(np.abs(x)) + 1e-9) * gain
    stereo = np.stack([x, x], axis=1)
    pcm = (stereo * 32767).astype(np.int16)
    with wave.open(os.path.join(OUT, f"{name}.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(f"{name}.wav  {len(x) / SR:.2f}s")


def whoosh(d=0.55, lo=300, hi=3500):
    t = t_of(d)
    n = rng.standard_normal(len(t))
    sweep = lo + (hi - lo) * np.sin(np.pi * t / d) ** 2
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.6
    return bandpass(n, sweep * 0.35, sweep) * env


def click(d=0.05, f=2400):
    t = t_of(d)
    return (np.sin(2 * np.pi * f * t) + 0.5 * rng.standard_normal(len(t))) * np.exp(-t * 140)


def switch():
    a = click(0.04, 1800)
    gap = np.zeros(int(SR * 0.035))
    b = click(0.06, 1200) * 0.8
    thump = np.sin(2 * np.pi * 90 * t_of(0.12)) * np.exp(-t_of(0.12) * 35) * 0.7
    out = np.concatenate([a, gap, b])
    out[: len(thump)] += thump
    return out


def ding(f=1318.5, d=1.4):
    t = t_of(d)
    tone = sum(a * np.sin(2 * np.pi * f * m * t) for m, a in [(1, 1), (2.01, 0.35), (2.76, 0.2), (5.4, 0.08)])
    return tone * np.exp(-t * 3.2) * (1 - np.exp(-t * 600))


def pop(d=0.16):
    t = t_of(d)
    f = 900 * np.exp(-t * 18) + 220
    phase = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(phase) * np.exp(-t * 26)


def thunk(d=0.35):
    t = t_of(d)
    f = 140 * np.exp(-t * 9) + 45
    phase = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(phase) * np.exp(-t * 11)
    hit = one_pole_lowpass(rng.standard_normal(len(t)), 1800) * np.exp(-t * 60) * 0.6
    return body + hit


def snap():
    """MC4 connector clicking home."""
    t = t_of(0.09)
    return (one_pole_lowpass(rng.standard_normal(len(t)), 5000) * np.exp(-t * 90)) + click(0.09, 3200) * 0.5


def zap(d=0.5):
    """Electric buzz for the shock / wrong current."""
    t = t_of(d)
    saw = 2 * ((t * 120) % 1) - 1
    crackle = (rng.random(len(t)) > 0.985) * rng.standard_normal(len(t)) * 2.5
    return (saw * 0.6 + crackle + 0.25 * rng.standard_normal(len(t))) * np.exp(-t * 4) * (1 - np.exp(-t * 300))


def power_down(d=1.1):
    t = t_of(d)
    f = 220 * np.exp(-t * 2.6) + 30
    phase = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(phase) + 0.3 * np.sin(phase * 2)) * np.exp(-t * 2.2)


def power_up(d=0.9):
    t = t_of(d)
    f = 60 + 400 * (t / d) ** 1.5
    phase = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(phase) + 0.25 * np.sin(phase * 3)) * np.sin(np.pi * t / d) ** 0.5


def coins(d=0.7):
    out = np.zeros(int(SR * d))
    for k, start in enumerate([0.0, 0.09, 0.17]):
        seg = ding(2600 + 300 * k, d - start) * 0.6
        i = int(start * SR)
        out[i : i + len(seg)] += seg[: len(out) - i]
    return out


def tick(d=0.03):
    t = t_of(d)
    return np.sin(2 * np.pi * 4200 * t) * np.exp(-t * 300)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    save("whoosh", whoosh(), 0.8)
    save("whoosh-short", whoosh(0.3, 600, 5000), 0.8)
    save("click", click(), 0.8)
    save("switch", switch(), 0.9)
    save("ding", ding(), 0.8)
    save("pop", pop(), 0.85)
    save("thunk", thunk(), 0.95)
    save("snap", snap(), 0.9)
    save("zap", zap(), 0.75)
    save("power-down", power_down(), 0.9)
    save("power-up", power_up(), 0.8)
    save("coins", coins(), 0.8)
    save("tick", tick(), 0.6)
