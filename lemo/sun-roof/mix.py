"""Ambience + foley + narration → out/mix.wav   (NO MUSIC: the owner's rule, 2026-12-04 — sound effects only)

Sound follows the speed of time: a faint sped-up city hiss and clock ticks while time runs fast; at real time on the roof
the world turns real (AC condensers humming, distant street, hot wind); every panel that lands is an aluminium clack;
night has crickets; the final rise has wind. The voice sits on top; effects duck a little under it.

usage: <lemo>/.venv/bin/python mix.py <lemo root>
"""
import sys, os, json
import numpy as np, soundfile as sf
LIB = sys.argv[1]
sys.path.insert(0, LIB)
from core.audio.sfx import SR, add, limit, bp, lp, hp, clack, click, whoosh, thump, t_
from scipy.ndimage import uniform_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))
TM = json.load(open(os.path.join(HERE, 'timing.json'), encoding='utf-8'))
EVJ = json.load(open(os.path.join(HERE, 'events.json'), encoding='utf-8'))
DUR, EV = EVJ['dur'], EVJ['ev']
N = int(DUR * SR); tt = np.arange(N) / SR
cut = {e['id']: e['t'] for e in EV if e['type'] == 'cut'}; cut['hook'] = 0.0
DROP = next(e['t'] for e in EV if e['type'] == 'drop')
END0 = next(e['t'] for e in EV if e['type'] == 'end')
rng = np.random.default_rng(1204)
seg = lambda t, a, b: np.clip((t - a) / (b - a), 0, 1)
def envw(a, b, fi=.3, fo=.3): return np.minimum(seg(tt, a, a + fi), 1 - seg(tt, b - fo, b))
pan_ev = [e for e in EV if e['type'] == 'panel']

# —— Ambience ——
amb = np.zeros((N, 2))
def colored(lo, hi, o=2): return bp(rng.standard_normal(N), lo, hi, o)
far = colored(80, 900) * .5 + colored(900, 3000) * .12
lvl = np.zeros(N)
for a, b, v in [(0, DROP, .5), (cut['payoff'], cut['cta'] + 2, .55)]: lvl += v * envw(a, b, .4, .2)
grain = colored(600, 5000) * (.55 + .45 * np.sin(2 * np.pi * (11 + 3 * np.sin(tt * .7)) * tt) ** 2)
amb += (grain * lvl * .06)[:, None]
# time-lapse clock: soft relay clicks, 8 per second while time runs fast (the 8 Hz stutter)
for k in range(int(DUR * 8)):
    t = k / 8
    fast = (1.0 < t < DROP) or (cut['payoff'] <= t < cut['cta'] + 2)
    if fast and rng.random() < .5: add(amb, click(.7 + rng.random() * .2, 1), t, .035, (rng.random() - .5) * .8)
amb += (far * .03 * envw(0, cut['day'] + .5, .6, .5))[:, None]
# real time on the roof: AC condensers humming, distant street, a light hot wind
real = envw(DROP + .3, cut['payoff'] + .3, .25, .4)
hum = lp(sum(np.sin(2 * np.pi * f * tt + rng.random() * 6) for f in (98, 100, 196.5)) / 3 + .6 * colored(60, 500), 700)
amb += (hum * .05 * real)[:, None] + (far * .05 * real)[:, None]
wind = hp(lp(np.cumsum(rng.standard_normal(N)) * .01, 500), 40); wind /= np.abs(wind).max()
amb[:, 0] += wind * .05 * real; amb[:, 1] += np.roll(wind, 4000) * .05 * real
# night: crickets
crk = np.zeros(N)
for k in range(int((cut['cta'] + 3 - cut['night']) * 6)):
    t0 = cut['night'] + k / 6 + rng.random() * .05
    d = .05; x = np.sin(2 * np.pi * 4300 * t_(d)) * (np.abs(np.sin(2 * np.pi * 60 * t_(d))) ** 2) * np.sin(np.pi * t_(d) / d)
    s0 = int(t0 * SR); crk[s0:s0 + len(x)] += x[:max(0, N - s0)]
amb[:, 0] += crk * .025 * envw(cut['night'], cut['cta'] + 3, .6, 1.2); amb[:, 1] += np.roll(crk, 900) * .02 * envw(cut['night'], cut['cta'] + 3, .6, 1.2)
# the rise: wind sweeping up
rise = hp(lp(rng.standard_normal(N), 2500), 200) * envw(cut['cta'], END0 + 1.5, 1.2, 1.5) * np.clip((tt - cut['cta']) / (END0 - cut['cta']), 0, 1)
amb += (rise * .04)[:, None]

# —— Foley: panels land (aluminium clack), small whooshes on cuts, the drop ——
fx = np.zeros((N, 2))
for e in EV:
    if e['type'] == 'panel':
        add(fx, clack(1.3 + rng.random() * .3, .5), e['t'] - .02, .32, (rng.random() - .5) * .6)
        add(fx, click(1.6, 1), e['t'] + .09, .08, (rng.random() - .5) * .6)
    if e['type'] == 'roof': add(fx, clack(1.5, .4), e['t'], .12, (rng.random() - .5) * .8)
    if e['type'] == 'cut' and e['id'] in ('day', 'noon', 'night'): add(fx, whoosh(.45, 1), e['t'] - .3, .05, 0)
d = .6; down = np.sin(2 * np.pi * np.cumsum(np.linspace(220, 60, int(d * SR))) / SR) * np.linspace(1, 0, int(d * SR)) ** 2
add(fx, down, DROP, .05, 0)
add(fx, whoosh(.6, 1), END0 - .3, .06, 0); add(fx, thump(1, 60), END0, .12, 0)

# —— Voice + ducking ——
voice, vsr = sf.read(os.path.join(HERE, 'voice.wav'), dtype='float32'); assert vsr == SR
if voice.ndim > 1: voice = voice.mean(1)
vo = np.zeros(N); vo[:min(N, len(voice))] = voice[:N]
env = uniform_filter1d(np.abs(vo), int(.08 * SR)); env = env / (env.max() + 1e-9)
duck = 1 - .6 * np.clip(env * 4, 0, 1)
duck = uniform_filter1d(duck, int(.15 * SR))
mix = (amb + fx) * duck[:, None] ** .35 + np.stack([vo, vo], 1) * .92
for ch in range(2): mix[:, ch] = limit(mix[:, ch], .95)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR, subtype='PCM_24')
print('mix', round(N / SR, 2), 's; peak', round(float(np.abs(mix).max()), 3))
