"""Ambience + foley + narration → out/mix.wav   (NO MUSIC: the owner's rule, 2026-12-04 — sound effects only)

Calm, natural sound (owner's note 2026-12-14): soft desert wind under everything, crickets before sunrise and at night,
a very faint distant street by day, a quiet AC hum on the roof at real time, an aluminium clack for every panel that lands,
and a soft swell of wind on the final rise. No hiss, no clock ticks. The voice sits on top; effects duck a little under it.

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

# —— Ambience: calm and natural (owner, 2026-12-14: no strange hiss; crickets + wind + very light effects) ——
amb = np.zeros((N, 2))
def colored(lo, hi, o=2): return bp(rng.standard_normal(N), lo, hi, o)
far = colored(80, 900) * .5 + colored(900, 3000) * .12            # distant street, very faint
# desert wind for the whole film: low rumble + airy band, slow gusts, a little wider in stereo
gust = .55 + .45 * uniform_filter1d(np.abs(rng.standard_normal(int(DUR) + 4)), 3)[np.minimum((tt).astype(int), int(DUR) + 3)]
gust = uniform_filter1d(gust, int(1.5 * SR))
w1 = lp(colored(40, 400), 300) * .7 + colored(400, 1600) * .25
w2 = np.roll(w1, int(.37 * SR))
wl = .045 + .02 * envw(DROP + .3, cut['payoff'] + .3, .3, .5)     # a touch more wind on the roof at real time
amb[:, 0] += w1 * gust * wl; amb[:, 1] += w2 * gust * wl
amb += (far * .012 * envw(cut['day'] - .5, cut['night'] + .5, 1.0, 1.0))[:, None]
# real time on the roof: AC condensers humming, quietly
real = envw(DROP + .3, cut['payoff'] + .3, .25, .4)
hum = lp(sum(np.sin(2 * np.pi * f * tt + rng.random() * 6) for f in (98, 100, 196.5)) / 3 + .6 * colored(60, 500), 700)
amb += (hum * .03 * real)[:, None]
# crickets: before sunrise (they fade as the sun comes up) and at night; two or three insects, each chirping in short trains
def crickets(t0, t1, n_ins=3):
    out = np.zeros((N, 2))
    for i in range(n_ins):
        f0 = 4150 + 180 * i + rng.random() * 60; pan = (i - (n_ins - 1) / 2) * .6; t = t0 + rng.random() * .4
        while t < t1:
            for p in range(3 + int(rng.random() * 2)):                # one chirp = 3–4 quick pulses
                d = .028; x = np.sin(2 * np.pi * f0 * t_(d)) * np.sin(np.pi * t_(d) / d) ** 2
                add(out, x, t + p * .045, 1, pan)
            t += .55 + rng.random() * .35
    return out
dawn = envw(0, cut['day'] + 1.2, .6, 1.6)
night = envw(cut['night'] + .4, cut['cta'] + 4, 1.0, 1.8)
c1 = crickets(0, cut['day'] + 1.5); c2 = crickets(cut['night'], cut['cta'] + 4.5)
amb += c1 * (dawn * .022)[:, None] + c2 * (night * .022)[:, None]
# the rise: a soft swell of wind
rise = hp(lp(rng.standard_normal(N), 1800), 150) * envw(cut['cta'], END0 + 1.5, 1.2, 1.5) * np.clip((tt - cut['cta']) / (END0 - cut['cta']), 0, 1)
amb += (rise * .025)[:, None]

# —— Foley: panels land (aluminium clack), small whooshes on cuts, the drop ——
fx = np.zeros((N, 2))
for e in EV:
    if e['type'] == 'panel':
        add(fx, clack(1.3 + rng.random() * .3, .5), e['t'] - .02, .24, (rng.random() - .5) * .6)
        add(fx, click(1.6, 1), e['t'] + .09, .05, (rng.random() - .5) * .6)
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
