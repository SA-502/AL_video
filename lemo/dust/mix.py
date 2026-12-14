"""(lemo-dust) Ambience + foley + narration → out/mix.wav   (NO MUSIC: the owner's rule, 2026-12-04 — sound effects only)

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
END0 = next(e['t'] for e in EV if e['type'] == 'end')
rng = np.random.default_rng(1204)
seg = lambda t, a, b: np.clip((t - a) / (b - a), 0, 1)
def envw(a, b, fi=.3, fo=.3): return np.minimum(seg(tt, a, a + fi), 1 - seg(tt, b - fo, b))

# —— Ambience (natural only, no music): wind that grows into a dust storm, sand hiss, settling breeze,
#    early-morning birds and water spray during the cleaning, calm wind at the end ——
amb = np.zeros((N, 2))
def colored(lo, hi, o=2): return bp(rng.standard_normal(N), lo, hi, o)
ev = {e['type']: e['t'] for e in EV}
T_STORM, T_IN, SP0, SP1 = cut['storm'], ev['storm'], ev['spray0'], ev['spray1']
gust = uniform_filter1d(.55 + .45 * np.abs(rng.standard_normal(N)), int(.9 * SR))
w1 = lp(colored(35, 450), 320) * .75 + colored(450, 1800) * .25; w2 = np.roll(w1, int(.31 * SR))
storm = envw(T_STORM - .6, cut['after'] + 1.5, 1.8, 2.0)                     # the storm: wind roars, then drops
calm = .045 + .03 * storm * (.6 + .4 * seg(tt, T_STORM, T_IN)) + .03 * envw(cut['after'], cut['clean'], .5, .8)
amb[:, 0] += w1 * gust * calm; amb[:, 1] += w2 * gust * calm
sand = hp(colored(2500, 9000), 2000) * uniform_filter1d(np.abs(rng.standard_normal(N)), int(.05 * SR))   # grains hitting walls and glass
amb += (sand * .1 * storm * seg(tt, T_STORM + .4, T_IN + .3))[:, None]
far = colored(80, 900) * .5 + colored(900, 3000) * .12
amb += (far * .012 * (envw(0, T_STORM + .5, .6, .8) + envw(cut['payoff'], DUR, .8, 1.0)))[:, None]
# early morning: a few sparrows (short downward chirps), quiet
for k in range(int((cut['payoff'] + 2 - cut['clean']) * 2.2)):
    t0 = cut['clean'] + k / 2.2 + rng.random() * .3
    for p in range(1 + int(rng.random() * 3)):
        d = .07; f = np.linspace(5200, 3600, int(d * SR)) + rng.random() * 600
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t_(d) / d) ** 2
        add(amb, x, t0 + p * .11, .018 * float(envw(cut['clean'] - .3, cut['payoff'] + 2.5, .6, 1.0)[min(N - 1, int(t0 * SR))]), (rng.random() - .5) * 1.2)
# water spray while the man cleans: bright hiss with a little flutter
sp = envw(SP0, SP1 + .2, .15, .3)
spray = bp(rng.standard_normal(N), 1800, 7000, 2) * (.8 + .2 * np.sin(2 * np.pi * 13 * tt))
amb += (spray * .05 * sp)[:, None]
# the rise: a soft swell of wind
rise = hp(lp(rng.standard_normal(N), 1800), 150) * envw(cut['cta'], END0 + 1.5, 1.2, 1.5) * np.clip((tt - cut['cta']) / (END0 - cut['cta']), 0, 1)
amb += (rise * .025)[:, None]

fx = np.zeros((N, 2))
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
