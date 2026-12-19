"""(saudi-founding) Ambience + foley + narration → out/mix.wav   (NO MUSIC: the owner's rule, 2026-12-04 — sound effects only)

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
from core.audio.sfx import SR, limit, bp, lp, hp, click, whoosh, thump, creak, crash, step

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

BED = {
    'pNight': [(wind, .9), (crickets, .5)], 'pTowns': [(wind, .9), (crickets, .4), ('hooves', .3)], 'pWadi': [(wind, .6), (crickets, 1.0)],
    'card': [(room, 1)],
    'aDawn': [(wind, .5), (sparrows, .8)], 'aFound': [(wind, .5), (sparrows, .7)], 'aRoads': [(wind, .6), (sparrows, .4), ('hooves', .25)],
    'aMajlis': [(fire, .35), (crickets, .5)], 'aChain': [(wind, .7), (crickets, .3)],
    'bTuraif': [(wind, .45), (sparrows, .6), (murmur, .3)], 'map': [(room, 1)], 'bMarket': [(murmur, 1.0), (wind, .4), ('hooves', .2)],
    'cMarch': [(wind, 1.1), ('hooves', .35)], 'cSiege': [(wind, .8), (fire, .5), (cannons, 1.0)], 'cGate': [(wind, .7)], 'cRuins': [(wind, .9), (fire, .8)],
    'dSouth': [(wind, .9), (crickets, .5), ('hooves', .3)], 'dRiyadh': [(wind, .5), (crickets, .8)], 'dHail': [(wind, 1.0), (crickets, .3)], 'dLeave': [(wind, .9), (crickets, .4), ('hooves', .25)],
    'eKuwait': [(sea, 1.0), (gulls, 1.0), (wind, .4)], 'eRide': [(wind, 1.0), ('hooves', .5)], 'eLetter': [(fire, .7), (wind, .5), (crickets, .4)], 'eApproach': [(wind, .8), (crickets, .5), ('hooves', .3)],
    'eMasmak': [(wind, .5), (crickets, .9)], 'eSpear': [(wind, .5)], 'eSunrise': [(wind, .5), (sparrows, 1.0)],
    'fVista': [(wind, 1.0)], 'fTravel': [(wind, .8), ('hooves', .55)], 'fHijaz': [(wind, .6), (crickets, .4)],
    'gName': [(room, 1)], 'hLamp': [(room, 1.2)],
}
shots = [e for e in EV if e['type'] == 'shot']
for k, e in enumerate(shots):
    t0 = max(0, e['t'] - .6); t1 = min(DUR, (shots[k + 1]['t'] if k + 1 < len(shots) else DUR) + 1.0)
    n = int((t1 - t0) * SR)
    if n <= 0: continue
    env = fade(n, 1.0, 1.0)[:, None]
    for f, lv in BED.get(e['id'], [(wind, .6)]):
        if f == 'hooves': put(hooves(n) * env, t0, lv); continue
        if f is crickets and e.get('phase') == 'gate': continue
        put(f(n) * env, t0, lv)

# —— foley events ——
for e in EV:
    t = e['t']
    if e['type'] == 'lamp': put(click(.8, .6), t, .25); put(lp(whoosh(1.4, .5), 2500), t + .1, .15)
    elif e['type'] == 'card': put(lp(whoosh(.7, .6), 3000), t, .2); put(click(1.4, .4), t + .6, .12)
    elif e['type'] == 'boom': put(crash(1.0), t, .3); put(lp(thump(1, 40), 300), t, .8)
    elif e['type'] == 'gate': put(creak(1.0), t, .35); put(lp(thump(1, 60), 400), t + 1.5, .3)
    elif e['type'] == 'thud': put(lp(thump(1, 55), 300), t, .5)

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
