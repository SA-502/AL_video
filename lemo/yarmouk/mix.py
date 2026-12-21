"""«اليرموك» (yarmouk) Ambience + foley + voices → out/mix.wav   (NO MUSIC: the owner's rule, 2026-12-04 — sound effects only)

Natural, calm sound under a storyteller (owner's note 2026-12-14: no hiss, no "symbolic" clicks). Every shot has a bed that
fits its place and time: desert wind and crickets at night, a breeze and a few sparrows at dawn, a soft market murmur, the sea
and gulls in Kuwait, a campfire, distant cannon thuds and fire during the siege, hooves when riders move. Paper and lamp sounds
only where the lamp or a paper card moves. The voice sits on top; the beds duck under it. Built segment by segment (a 15-minute
film is 42 M samples: one float32 stereo buffer, no full-length temporaries).

usage: <lemo>/.venv/bin/python mix.py <lemo root>
"""
import sys, os, json
import numpy as np, soundfile as sf
LIB = sys.argv[1]
sys.path.insert(0, LIB)
from core.audio.sfx import SR, limit, bp, lp, hp, click, whoosh, thump, creak, crash, step, rumble

HERE = os.path.dirname(os.path.abspath(__file__))
EVJ = json.load(open(os.path.join(HERE, 'events.json'), encoding='utf-8'))
DUR, EV = EVJ['dur'], EVJ['ev']
N = int(DUR * SR)
rng = np.random.default_rng(1932)
mix = np.zeros((N, 2), np.float32)

def put(x, at, gain=1.0, pan=0.0):
    """add a mono or stereo clip at time `at` (seconds)"""
    i = int(at * SR)
    if i >= N or i + len(x) <= 0: return
    a, b = max(0, i), min(N, i + len(x)); x = x[a - i:b - i]
    if x.ndim == 1: x = np.stack([x * (1 - pan) ** .5, x * (1 + pan) ** .5], 1) / 1.0
    mix[a:b] += (x * gain).astype(np.float32)

def fade(n, fi, fo):
    e = np.ones(n); a, b = int(fi * SR), int(fo * SR)
    if a: e[:a] = np.linspace(0, 1, a)
    if b: e[-b:] = np.minimum(e[-b:], np.linspace(1, 0, b))
    return e

def noise(n): return rng.standard_normal(n)
def smooth(x, w): k = max(1, int(w * SR)); c = np.cumsum(np.concatenate([[0], x])); y = (c[k:] - c[:-k]) / k; return np.concatenate([y, np.full(len(x) - len(y), y[-1] if len(y) else 0)])

# —— beds (each returns stereo for n samples) ——
def wind(n, level=1.0):
    g = .55 + .45 * smooth(np.abs(noise(n)), 1.2) * 2.2
    l = (lp(noise(n), 380) * .8 + bp(noise(n), 400, 1600) * .2) * g
    return np.stack([l, np.roll(l, int(.37 * SR))], 1) * .05 * level
def crickets(n, level=1.0):
    out = np.zeros(n); t = np.arange(n) / SR
    for k in range(3):
        f = 4300 + 500 * k; rate = 15 + 4 * k
        chirp = (np.sin(2 * np.pi * rate * t + k) > .55).astype(float) * (np.sin(2 * np.pi * .23 * t + k * 2) > -.2)
        out += np.sin(2 * np.pi * f * t) * smooth(chirp, .004)
    return np.stack([out, np.roll(out, 900)], 1) * .006 * level
def sparrows(n, level=1.0):
    out = np.zeros((n, 2)); k = 0
    while True:
        t0 = k * .9 + rng.random() * .7; k += 1
        if t0 * SR > n - SR: break
        if rng.random() < .45: continue
        for p in range(1 + int(rng.random() * 3)):
            d = .06 + rng.random() * .04; m = int(d * SR); f = np.linspace(5200 + rng.random() * 800, 3400, m)
            x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * np.arange(m) / m) ** 2
            i = int((t0 + p * .1) * SR); pan = rng.random() - .5
            out[i:i + m, 0] += x * (1 - pan) * .5; out[i:i + m, 1] += x * (1 + pan) * .5
    return out * .02 * level
def murmur(n, level=1.0):
    v = bp(noise(n), 250, 1400) * (.6 + .4 * smooth(np.abs(noise(n)), .18) * 2.5)
    return np.stack([v, np.roll(v, int(.21 * SR))], 1) * .018 * level
def sea(n, level=1.0):
    t = np.arange(n) / SR; sw = .5 + .5 * np.sin(2 * np.pi * t / 6.5) ** 2
    w = lp(noise(n), 900) * sw + hp(noise(n), 2500) * sw ** 3 * .3
    return np.stack([w, np.roll(w, int(1.3 * SR))], 1) * .05 * level
def gulls(n, level=1.0):
    out = np.zeros((n, 2))
    for k in range(int(n / SR / 4)):
        i = int((k * 4 + rng.random() * 3) * SR); m = int(.35 * SR)
        if i + m >= n or rng.random() < .4: continue
        f = 1500 + 700 * np.sin(np.linspace(0, np.pi, m)); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * np.arange(m) / m)
        out[i:i + m] += np.stack([x * .6, x * .4], 1)
    return out * .008 * level
def fire(n, level=1.0):
    roar = lp(noise(n), 300) * .5
    cr = np.zeros(n); idx = rng.integers(0, n, int(n / SR * 9)); cr[idx] = rng.standard_normal(len(idx)) * 3
    cr = bp(cr, 1500, 6000)
    x = roar + cr
    return np.stack([x, x], 1) * .03 * level
def room(n, level=1.0):
    x = lp(noise(n), 200) * .4
    return np.stack([x, x], 1) * .01 * level
def hooves(n, rate=2.6, level=1.0):
    out = np.zeros((n, 2)); k = 0
    while (t := k / rate) * SR < n - SR * .3:
        for j, dt in enumerate((0, .07)):
            s = step(.6) if hasattr(step, '__call__') else None
            if s is None: break
            i = int((t + dt) * SR); s = lp(s, 1800); m = min(len(s), n - i)
            out[i:i + m] += np.stack([s[:m], s[:m]], 1) * (.7 if j else 1)
        k += 1
    return out * .25 * level
def cannons(n, level=1.0):
    out = np.zeros((n, 2)); k = 0
    while (t := 1.5 + k * 2.7 + rng.random() * 1.2) * SR < n - 2 * SR:
        x = lp(thump(1, 45), 200); m = len(x); i = int(t * SR); pan = rng.random() - .5
        out[i:i + m] += np.stack([x * (1 - pan), x * (1 + pan)], 1) * .5
        k += 1
    return out * .35 * level


def clang(n=None, v=1.0, base=None):
    """a sword/shield clang: inharmonic ringing partials + a noise strike"""
    base = base or (1800 + rng.random() * 1800); d = .5
    t = np.arange(int(d * SR)) / SR
    x = sum(np.sin(2 * np.pi * base * r * t) * np.exp(-t / (.035 + .03 * k)) for k, r in enumerate((1, 1.51, 2.03, 2.76, 3.9)))
    x = x * .22 + bp(noise(len(t)), 1500, 7000) * np.exp(-t / .02) * .5
    return (x * v).astype(np.float32)
def roar(n, level=1.0):
    """distant crowd and battle roar: band-limited noise that swells and ebbs"""
    sw = .5 + .5 * smooth(np.abs(noise(n)), .9) * 3.2
    v = (bp(noise(n), 160, 900) * .7 + bp(noise(n), 900, 2600) * .25) * sw
    return np.stack([v, np.roll(v, int(.17 * SR))], 1) * .035 * level
def arrow_volley(dur=3.2, v=1.0):
    """many arrows: a rising 'hiss' each, then soft thuds on the ground"""
    out = np.zeros(int(dur * SR) + SR, np.float32)
    for k in range(36):
        t0 = rng.random() * dur * .7; m = int((.5 + rng.random() * .5) * SR)
        f = np.linspace(5200 - rng.random() * 1500, 1800, m)
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * .05 + bp(noise(m), 2500, 9000) * .18
        x *= np.sin(np.pi * np.arange(m) / m) ** 1.5
        i = int(t0 * SR); out[i:i + m] += x[:len(out) - i].astype(np.float32)
        j = i + m
        if j + 4000 < len(out): out[j:j + 3000] += (lp(thump(1, 120), 500)[:3000] * .25).astype(np.float32)
    return out * v
def horses(dur, rate, v=1.0):
    n = int(dur * SR); out = np.zeros((n, 2), np.float32); k = 0
    while (t := k / rate + rng.random() * .03) * SR < n - SR * .3:
        for dt in (0, .09, .19):
            s = lp(step(.8), 1800); i = int((t + dt) * SR); m = min(len(s), n - i)
            if m > 0: out[i:i + m] += np.stack([s[:m], s[:m]], 1) * (1.0 if dt == 0 else .6)
        k += 1
    return out * .3 * v

BED = {
    'wind': [(wind, .8), (sparrows, .15)], 'night': [(wind, .5), (crickets, 1.0), (fire, .15)], 'desert': [(wind, 1.25), ('hooves', .22)],
    'battle': [(wind, .9), (roar, 1.0), ('hooves', .35), (fire, .1)], 'city': [(murmur, 1.0), (wind, .4), (sparrows, .25)],
    'map': [(room, 1.0), (wind, .3)], 'card': [(room, 1.0)],
}
shots = [e for e in EV if e['type'] == 'shot']
for k, e in enumerate(shots):
    t0 = max(0, e['t'] - .6); t1 = min(DUR, (shots[k + 1]['t'] if k + 1 < len(shots) else DUR) + 1.0)
    n = int((t1 - t0) * SR)
    if n <= 0: continue
    env = fade(n, 1.0, 1.0)[:, None]
    for f, lv in BED.get(e['id'], [(wind, .6)]):
        if f == 'hooves': put(hooves(n, 2.2 if e['id'] == 'desert' else 2.8) * env, t0, lv); continue
        put(f(n) * env, t0, lv)

# —— foley events ——
for e in EV:
    t, ty = e['t'], e['type']
    if ty == 'card':
        put(lp(thump(1, 46), 280), t, .8); put(lp(whoosh(1.8, .5), 2400), t + .05, .16); put(lp(rumble(2.4, .5), 220), t, .35)
    elif ty == 'cut':
        if e.get('id') in ('battle', 'map'): put(lp(whoosh(.3, .5), 3000), t - .05, .16); put(lp(thump(1, 70), 260), t, .3)
        else: put(lp(whoosh(.35, .4), 2600), t - .05, .09)
    elif ty == 'arrows': put(arrow_volley(3.4, .9), t, .55)
    elif ty == 'charge': put(horses(5.0, 4.6) * fade(int(5.0 * SR), 1.2, 1.6)[:, None], t, 1.0); put(lp(thump(1, 50), 300), t, .35)
    elif ty == 'march': put(horses(4.2, 2.6) * fade(int(4.2 * SR), .8, 1.2)[:, None], t, .8); [put(clang(v=.18, base=1500 + 300 * j), t + .4 + .55 * j, .5) for j in range(6)]
    elif ty == 'clash': [put(clang(v=.8), t + rng.random() * 2.2, .22, pan=rng.random() - .5) for _ in range(5)]

# —— voice + ducking ——
voice, vsr = sf.read(os.path.join(HERE, 'voice.wav'), dtype='float32'); assert vsr == SR
if voice.ndim > 1: voice = voice.mean(1)
vo = np.zeros(N, np.float32); vo[:min(N, len(voice))] = voice[:N]
env = smooth(np.abs(vo).astype(np.float64), .08); env = env / (env.max() + 1e-9)
duck = smooth(1 - .6 * np.clip(env * 4, 0, 1), .15).astype(np.float32)
mix *= (duck ** .4)[:, None]
mix += (vo * .92)[:, None]
for ch in range(2): mix[:, ch] = limit(mix[:, ch], .95)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix, SR, subtype='PCM_24')
print('mix', round(N / SR, 2), 's; peak', round(float(np.abs(mix).max()), 3))
