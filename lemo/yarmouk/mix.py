"""Natural soundscape + foley + seamless narration -> lemo/yarmouk/out/mix.wav
NO MUSIC (strict owner rule, 2026-12-04): pure atmospheric & natural foley only!

Continuous desert wind bed underneath the ENTIRE film (zero silent dropouts),
paired with subtle, grounded historical foley: gorge river rush, hooves,
distant sword/shield impacts, arrow volleys, night crickets, and the roaring
Day-6 sandstorm. Voice sits cleanly on top with smooth ducking.

usage: <lemo>/.venv/bin/python lemo/yarmouk/mix.py <lemo root>
"""
import json, os, sys
import numpy as np
import soundfile as sf

LIB = sys.argv[1]
sys.path.insert(0, LIB)
from core.audio.sfx import SR, limit, bp, lp, hp, whoosh, thump, crash, step

HERE = os.path.dirname(os.path.abspath(__file__))
TM = json.load(open(os.path.join(HERE, 'timing.json'), encoding='utf-8'))
SC = {s['id']: s for s in TM['scenes']}
DUR = float(TM['dur'])
N = int(round(DUR * SR))
rng = np.random.default_rng(636)

mix = np.zeros((N, 2), dtype=np.float32)

def put(x, at, gain=1.0, pan=0.0):
    i = int(round(at * SR))
    if i >= N or i + len(x) <= 0:
        return
    a = max(0, i)
    b = min(N, i + len(x))
    seg = x[a - i:b - i]
    if seg.ndim == 1:
        seg = np.stack([seg * np.sqrt(max(0.0, 1.0 - pan)), seg * np.sqrt(max(0.0, 1.0 + pan))], axis=1)
    mix[a:b] += (seg * gain).astype(np.float32)

def smooth_env(x, w_sec):
    k = max(1, int(w_sec * SR))
    c = np.cumsum(np.concatenate([[0.0], x.astype(np.float64)]))
    y = (c[k:] - c[:-k]) / k
    if len(y) < len(x):
        y = np.concatenate([y, np.full(len(x) - len(y), y[-1] if len(y) else 0.0)])
    return y.astype(np.float32)

def fade(n, fi=0.8, fo=0.8):
    e = np.ones(n, dtype=np.float32)
    a = min(n, int(fi * SR))
    b = min(n, int(fo * SR))
    if a > 0:
        e[:a] *= np.linspace(0, 1, a, dtype=np.float32)
    if b > 0:
        e[-b:] *= np.linspace(1, 0, b, dtype=np.float32)
    return e

def noise(n):
    return rng.standard_normal(n).astype(np.float32)

# 1. Continuous velvet desert wind bed (ENTIRE film — zero dead silence!)
n_full = noise(N)
gust = 0.62 + 0.38 * smooth_env(np.abs(noise(N)), 2.2) * 2.0
wind_l = (lp(n_full, 360) * 0.85 + bp(n_full, 420, 1300) * 0.15) * gust
wind_r = np.roll(wind_l, int(0.41 * SR))
mix += np.stack([wind_l, wind_r], axis=1) * 0.032

# 2. Helper natural foley generators (zero musical pitches!)
def add_river(t0, t1, level=0.025):
    n = int((t1 - t0) * SR)
    if n <= 0: return
    w = (lp(noise(n), 820) * 0.65 + bp(noise(n), 900, 2600) * 0.35) * fade(n, 1.5, 1.5)
    put(np.stack([w, np.roll(w, 1200)], axis=1), t0, level)

def add_hooves(t0, t1, rate=2.8, level=0.14, pan_from=-0.2, pan_to=0.2):
    t = t0
    k = 0
    while t < t1 - 0.15:
        p = pan_from + (pan_to - pan_from) * ((t - t0) / max(0.01, t1 - t0))
        for j, dt in enumerate((0.0, 0.075, 0.18)):
            if rng.random() < 0.25: continue
            s = lp(step(0.55), 1400)
            put(s, t + dt, level * (0.85 if j == 0 else 0.55), pan=float(np.clip(p + (rng.random() - 0.5) * 0.2, -0.8, 0.8)))
        t += (1.0 / rate) * (0.88 + rng.random() * 0.24)
        k += 1

def add_crickets(t0, t1, level=0.008):
    n = int((t1 - t0) * SR)
    if n <= 0: return
    tt = np.arange(n, dtype=np.float32) / SR
    out = np.zeros(n, dtype=np.float32)
    for k in range(2):
        f = 4150 + 620 * k
        env = np.clip(np.sin(2 * np.pi * (14 + 3 * k) * tt + k) - 0.5, 0, 1) * np.clip(np.sin(2 * np.pi * 0.27 * tt + k * 1.9) + 0.1, 0, 1)
        out += np.sin(2 * np.pi * f * tt) * smooth_env(env, 0.006)
    out *= fade(n, 2.0, 2.0)
    put(np.stack([out, np.roll(out, 850)], axis=1), t0, level)

def add_arrows(t0, t1, level=0.06):
    t = t0
    while t < t1 - 0.2:
        m = int((0.18 + rng.random() * 0.14) * SR)
        sw = bp(noise(m), 1800, 5600) * np.sin(np.linspace(0, np.pi, m)) ** 1.5
        put(sw, t, level * (0.5 + 0.5 * rng.random()), pan=float(rng.random() - 0.5))
        t += 0.14 + rng.random() * 0.28

def add_clashes(t0, t1, density=0.9, level=0.08):
    t = t0
    while t < t1 - 0.3:
        m = int(0.14 * SR)
        tt = np.arange(m, dtype=np.float32) / SR
        # Metallic noise burst (non-musical, realistic distant shield/sword hit)
        cl = bp(noise(m), 1400, 5200) * np.exp(-tt * 34.0)
        put(cl, t, level * (0.55 + 0.45 * rng.random()), pan=float(rng.random() - 0.5))
        t += (0.5 + rng.random() * 1.2) / max(0.2, density)

def add_storm(t0, t1, level=0.14):
    n = int((t1 - t0) * SR)
    if n <= 0: return
    nv = noise(n)
    sw = 0.65 + 0.35 * smooth_env(np.abs(noise(n)), 0.75) * 2.2
    gale = (lp(nv, 580) * 0.72 + bp(nv, 650, 2600) * 0.28) * sw
    sand = hp(noise(n), 3200) * 0.08 * sw
    x = (gale + sand) * fade(n, 2.2, 3.0)
    put(np.stack([x, np.roll(x, int(0.28 * SR))], axis=1), t0, level)

# 3. Map natural soundscapes cleanly to every narrative chapter
# Hook: gorge wind + river echo + soft rumble
add_river(0.0, 24.0, 0.030)
put(lp(whoosh(2.0, 0.55), 1400), 0.3, 0.16)
put(lp(thump(1.0, 48), 180), 1.0, 0.28)

# Samawah desert march: sweeping hooves + sand wind
put(lp(whoosh(1.6, 0.5), 1600), SC['m01']['t0'] - 0.3, 0.16)
add_hooves(SC['m02']['t0'], SC['m04']['t0'] + 4.0, rate=2.6, level=0.11, pan_from=0.35, pan_to=-0.35)
add_storm(SC['m02']['t0'], SC['m03']['t1'], level=0.045)

# Retreat & dive to Yarmouk
add_hooves(SC['r01']['t0'], SC['r03']['t1'], rate=2.2, level=0.09, pan_from=-0.25, pan_to=0.15)
put(lp(whoosh(1.8, 0.6), 1300), SC['r03']['t0'] + 5.0, 0.18)

# Terrain cross-section cut (signature sweep!) + river gorge
add_river(SC['t01']['t0'], SC['t02']['t1'], 0.036)
put(lp(whoosh(1.5, 0.6), 900), SC['t01']['t0'] + 0.8, 0.25)
put(lp(thump(1.0, 52), 180), SC['t01']['t0'] + 1.0, 0.26)
put(lp(thump(0.8, 60), 200), SC['t03']['t0'] + 0.4, 0.18)

# Days 1-3 clashes & mobile cavalry charge
add_clashes(SC['d01']['t0'] + 4.0, SC['d01']['t1'], density=0.6, level=0.055)
add_clashes(SC['d02']['t0'] + 1.5, SC['d02']['t1'], density=1.2, level=0.075)
add_hooves(SC['d03']['t0'], SC['d03']['t1'], rate=3.6, level=0.16, pan_from=0.45, pan_to=-0.45)
add_clashes(SC['d03']['t0'] + 2.0, SC['d03']['t1'], density=1.0, level=0.065)

# Day 4 arrows & Ikrimah's stand
add_arrows(SC['d04']['t0'] + 0.8, SC['d04']['t1'] - 2.0, level=0.055)
add_clashes(SC['d04']['t0'] + 6.0, SC['d04']['t1'], density=1.1, level=0.07)

# Day 5 night stealth raid (calm crickets + quiet hooves!)
add_crickets(SC['d05']['t0'] + 2.0, SC['d05']['t1'] + 1.5, level=0.011)
add_hooves(SC['d05']['t0'] + 5.0, SC['d05']['t1'], rate=2.1, level=0.085, pan_from=0.35, pan_to=-0.35)

# Day 6 climax: pincer charge + howling dust storm + bridge collapse
add_hooves(SC['d06']['t0'], SC['d07']['t0'] + 4.0, rate=4.0, level=0.18, pan_from=0.5, pan_to=-0.5)
add_clashes(SC['d06']['t0'] + 2.0, SC['d08']['t0'] + 4.0, density=1.3, level=0.075)
add_storm(SC['d07']['t0'] - 0.5, SC['d08']['t1'] + 1.5, level=0.14)
add_river(SC['d08']['t0'], SC['d08']['t1'] + 2.0, 0.04)
put(lp(crash(0.9), 700), SC['d08']['t0'] + 2.2, 0.16)
put(lp(thump(1.1, 44), 160), SC['d08']['t0'] + 2.2, 0.30)

# Aftermath: calm open breeze
put(lp(whoosh(2.2, 0.45), 1100), SC['a01']['t0'], 0.12)

# Gentle end fade on ambience tail
mix[-int(2.2 * SR):] *= np.linspace(1, 0, int(2.2 * SR), dtype=np.float32)[:, None]

# 4. Blend seamless voiceover with smooth ducking on background bed
voice, vsr = sf.read(os.path.join(HERE, 'voice.wav'), dtype='float32')
assert vsr == SR, f'Expected {SR} Hz voice.wav, got {vsr}'
if voice.ndim > 1:
    voice = voice.mean(axis=1)
vo = np.zeros(N, dtype=np.float32)
vo[:min(N, len(voice))] = voice[:N]

v_env = smooth_env(np.abs(vo), 0.10)
v_env /= (float(v_env.max()) + 1e-9)
duck = smooth_env(1.0 - 0.62 * np.clip(v_env * 3.8, 0.0, 1.0), 0.18)
mix *= (duck[:, None] ** 0.55)
mix += (vo * 0.94)[:, None]

# Transparent peak limiting
for ch in range(2):
    mix[:, ch] = limit(mix[:, ch], 0.94)

os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
out_wav = os.path.join(HERE, 'out', 'mix.wav')
sf.write(out_wav, mix, SR, subtype='PCM_24')
peak_db = 20 * np.log10(float(np.abs(mix).max()) + 1e-9)
rms_db = 20 * np.log10(float(np.sqrt(np.mean(mix * mix))) + 1e-9)
print(f'MIX READY: {DUR:.2f}s  peak={peak_db:.1f} dBFS  rms={rms_db:.1f} dBFS  (NO MUSIC: pure foley + voice)')
