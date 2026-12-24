"""(rules-1) Ambience + foley + narration → out/mix.wav   (NO MUSIC, the owner's rule: natural sound effects only)
A calm morning: soft wind, a very faint street, a few sparrows; an aluminium clack for panels landing, one soft thump for the stamp.
usage: python mix.py <lemo root>"""
import sys, os, json
import numpy as np, soundfile as sf
sys.path.insert(0, sys.argv[1])
from core.audio.sfx import SR, add, limit, bp, lp, hp, clack, whoosh, thump, t_
from scipy.ndimage import uniform_filter1d
HERE = os.path.dirname(os.path.abspath(__file__))
E = json.load(open(os.path.join(HERE, 'events.json'), encoding='utf-8')); DUR, EV = E['dur'], E['ev']
N = int(DUR * SR); tt = np.arange(N) / SR; rng = np.random.default_rng(1222)
cut = {e['id']: e['t'] for e in EV if e['type'] == 'cut'}; END0 = next(e['t'] for e in EV if e['type'] == 'end')
seg = lambda t, a, b: np.clip((t - a) / (b - a), 0, 1)
amb = np.zeros((N, 2)); fx = np.zeros((N, 2)); noise = lambda lo, hi: bp(rng.standard_normal(N), lo, hi, 2)
w = lp(noise(35, 450), 320) * .75 + noise(450, 1800) * .25; gust = uniform_filter1d(.55 + .45 * np.abs(rng.standard_normal(N)), int(.9 * SR))
edge = np.minimum(seg(tt, 0, .8), 1 - seg(tt, DUR - 1.2, DUR)); rise = seg(tt, cut['cta'], END0) * (1 - seg(tt, END0, DUR))
amb[:, 0] = w * gust * (.04 + .03 * rise) * edge; amb[:, 1] = np.roll(w, int(.31 * SR)) * gust * (.04 + .03 * rise) * edge
amb += ((noise(80, 900) * .5 + noise(900, 3000) * .12) * .011 * edge)[:, None]
for k in range(int(DUR * .9)):   # sparrows, sparse and quiet
    t0 = k / .9 + rng.random() * .8
    for p in range(1 + int(rng.random() * 3)):
        d = .07; f = np.linspace(5200, 3600, int(d * SR)) + rng.random() * 600
        if t0 + p * .11 + d < DUR - 1: add(amb, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t_(d) / d) ** 2, t0 + p * .11, .009, (rng.random() - .5) * 1.2)
for i, e in enumerate(e for e in EV if e['type'] == 'panel'): add(fx, clack(1.3 + rng.random() * .3, .5), e['t'] - .02, .13, (i % 5 - 2) * .14)
for e in EV:
    if e['type'] == 'stamp': add(fx, thump(2, 70), e['t'], .2, 0)
add(fx, whoosh(.6, 1), END0 - .3, .05, 0); add(fx, thump(1, 60), END0, .1, 0)
voice, vsr = sf.read(os.path.join(HERE, 'voice.wav'), dtype='float32'); assert vsr == SR
vo = np.zeros(N); vo[:min(N, len(voice))] = voice[:N]
env = uniform_filter1d(np.abs(vo), int(.08 * SR)); duck = uniform_filter1d(1 - .6 * np.clip(env / (env.max() + 1e-9) * 4, 0, 1), int(.15 * SR))
mix = (amb + fx) * duck[:, None] ** .35 + np.stack([vo, vo], 1) * .92
for ch in range(2): mix[:, ch] = limit(mix[:, ch], .95)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True); sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR, subtype='PCM_24')
print('mix', round(N / SR, 2), 's; peak', round(float(np.abs(mix).max()), 3))
