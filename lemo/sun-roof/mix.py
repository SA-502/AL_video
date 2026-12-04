"""Score + ambience + foley + narration → out/mix.wav

Score: a minimalist tuned-percussion ensemble (marimba, vibraphone, glockenspiel, woodblock, frame drum) at 120 BPM,
so the 8 Hz time-lapse stutter is a 16th note. The story decides the density: sparse dawn → busy day → urgent noon →
TAPE-STOP into real time on «إلا هذا البيت» → one glockenspiel note for every panel that lands → bright D major payoff
→ soft vibraphone night → each neighbour's roof lighting up is a note → final chord under the end card.
The first note of the film is the top note of the final chord. Music ducks ~8 dB under the voice.

usage: <lemo>/.venv/bin/python mix.py <lemo root>
"""
import sys, os, json
import numpy as np, soundfile as sf
LIB = sys.argv[1]
sys.path.insert(0, LIB)
from core.audio import sampler as S
from core.audio.sfx import SR, add, limit, bp, lp, hp, clack, whoosh, t_
from scipy.ndimage import uniform_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))
TM = json.load(open(os.path.join(HERE, 'timing.json'), encoding='utf-8'))
EVJ = json.load(open(os.path.join(HERE, 'events.json'), encoding='utf-8'))
DUR, EV = EVJ['dur'], EVJ['ev']
N = int(DUR * SR); tt = np.arange(N) / SR
SC = {s['id']: s for s in TM['scenes']}
cut = {e['id']: e['t'] for e in EV if e['type'] == 'cut'}; cut['hook'] = 0.0
DROP = next(e['t'] for e in EV if e['type'] == 'drop')
END0 = next(e['t'] for e in EV if e['type'] == 'end')
rng = np.random.default_rng(1204); S.seed(1204)
seg = lambda t, a, b: np.clip((t - a) / (b - a), 0, 1)
def envw(a, b, fi=.3, fo=.3): return np.minimum(seg(tt, a, a + fi), 1 - seg(tt, b - fo, b))

BEAT = .5; S16 = BEAT / 4
minor = [['D3', 'F3', 'A3', 'C4', 'D4', 'F4', 'A4', 'C5'], ['Bb2', 'D3', 'F3', 'A3', 'Bb3', 'D4', 'F4', 'A4'], ['F3', 'A3', 'C4', 'E4', 'F4', 'A4', 'C5', 'E5'], ['C3', 'E3', 'G3', 'Bb3', 'C4', 'E4', 'G4', 'Bb4']]
major = [['D3', 'F#3', 'A3', 'C#4', 'D4', 'F#4', 'A4', 'E5'], ['G2', 'B2', 'D3', 'F#3', 'G3', 'B3', 'D4', 'F#4'], ['B2', 'D3', 'F#3', 'A3', 'B3', 'D4', 'F#4', 'A4'], ['A2', 'C#3', 'E3', 'G3', 'A3', 'C#4', 'E4', 'G4']]
PAT = [0, 4, 2, 5, 1, 6, 3, 7, 0, 5, 2, 6, 4, 7, 3, 5]   # skeleton: index into the bar's chord tones, one per 16th

# density of the marimba skeleton over time (0..1) per section
def section_density(t):
    if t < cut['day']: return .18 + .1 * (t / cut['day'])
    if t < cut['noon']: return .35 + .5 * (t - cut['day']) / (cut['noon'] - cut['day'])
    if t < DROP: return 1.0
    if t < cut['payoff'] - .05: return 0.0
    if t < cut['night']: return .95
    if t < cut['cta']: return .3
    if t < END0: return .4 + .55 * (t - cut['cta']) / (END0 - cut['cta'])
    return 0.0

ev = []
nb = int(DUR / S16)
for k in range(nb):
    t = k * S16
    d = section_density(t)
    if d <= 0: continue
    bar = int(t // (4 * BEAT)) % 4
    chords = major if t >= cut['payoff'] - .05 else minor
    tones = chords[bar]
    i16 = k % 16
    if rng.random() < d:
        pitch = tones[PAT[i16]]
        v = .42 + .18 * (i16 % 4 == 0) + rng.random() * .08
        inst = 'vibraphone' if cut['night'] <= t < cut['cta'] else 'marimba'
        ev.append((t, inst, pitch, .5, v * (.75 if inst == 'vibraphone' else 1), (rng.random() - .5) * .6))
    # phased second marimba line at noon: the same skeleton one 16th late, an octave up
    if cut['noon'] <= t < DROP and rng.random() < .8:
        ev.append((t + S16 * .5, 'marimba', S.name(S.midi(tones[PAT[(i16 + 3) % 16]]) + 12), .3, .34, .5))
    # bass on the downbeat of each bar
    if i16 == 0 and t >= cut['day'] - .1 and not (DROP <= t < cut['payoff'] - .05) and t < END0:
        ev.append((t, 'marimba', S.name(S.midi(tones[0]) - 12 if S.midi(tones[0]) > 45 else S.midi(tones[0])), 1.5, .62, 0))
    # woodblock ticks = the time-lapse clock, only while time runs fast
    fast = (t < DROP) or (cut['payoff'] <= t < cut['cta'] + 2)
    if fast and t > 1.2 and i16 % 2 == 0 and rng.random() < .55 * min(1, d + .2):
        ev.append((t, 'woodblock', None, None, .16 + .1 * (i16 % 8 == 0), .35 if i16 % 4 else -.35))
    # frame drum: a soft Gulf-style pulse under the noon and the payoff
    if (cut['noon'] <= t < DROP or cut['payoff'] <= t < cut['night']) and i16 in (0, 6, 8, 11):
        ev.append((t, 'frame_drum', None, None, .38 if i16 == 0 else .24, -.1))

# the first note of the film = top note of the final chord
ev.append((.6, 'glockenspiel', 'A5', 2.5, .5, .2))
ev.append((.6, 'vibraphone', 'D4', 2.5, .3, -.2))
# panels: one glockenspiel note each, climbing D major pentatonic; neighbours' roofs: a two-note figure each
penta = ['D5', 'E5', 'F#5', 'A5', 'B5', 'D6', 'E6', 'F#6', 'A6']
pan_ev = [e for e in EV if e['type'] == 'panel']
for j, e in enumerate(pan_ev):
    ev.append((e['t'], 'glockenspiel', penta[min(len(penta) - 1, j * len(penta) // len(pan_ev))], 1.2, .42 + .2 * (j == len(pan_ev) - 1), (j % 6 - 2.5) / 4))
for j, e in enumerate([e for e in EV if e['type'] == 'roof']):
    p = penta[(j * 2) % len(penta)]
    ev.append((e['t'], 'glockenspiel', p, 1.0, .36, (j % 5 - 2) / 3))
    ev.append((e['t'] + S16 * 2, 'marimba', S.name(S.midi(p) - 12), .6, .38, 0))
# final chord on the end card: D major add9, top note A5
for p, inst, v in [('D3', 'marimba', .7), ('A3', 'vibraphone', .5), ('F#4', 'vibraphone', .45), ('E5', 'glockenspiel', .4), ('A5', 'glockenspiel', .5)]:
    ev.append((END0, inst, p, 4.5, v, 0))
for p in ('D4', 'F#4', 'A4'): ev.append((END0 - .2, 'vibraphone_bowed', p, 4.2, .55, 0))

music = S.render(ev, dur=DUR + 1)[:N]
# —— Tape-stop at the drop: varispeed 1 → 0.15 over 0.7 s, then silence until the panels' first note ——
ts = int(DROP * SR); L = int(.7 * SR)
if ts + L < N:
    sp = np.linspace(1, .15, L); pos = np.cumsum(sp); src = ts + pos
    for ch in range(2):
        seg_ = np.interp(src, np.arange(N), music[:, ch]) * np.linspace(1, 0, L) ** 1.5
        music[ts:ts + L, ch] = seg_
    first_panel = pan_ev[0]['t'] - .05 if pan_ev else cut['payoff']
    gate = np.ones(N); a, b = ts + L, int(first_panel * SR); gate[a:b] = 0
    # inside the real-time gap keep only the panel notes: re-render them alone and add back
    music *= gate[:, None]
    lone = S.render([x for x in ev if x[0] >= first_panel - .01 and x[0] < cut['payoff'] - .05 and x[1] == 'glockenspiel'], dur=DUR + 1)[:N]
    music[b:int((cut['payoff'] - .05) * SR)] += lone[b:int((cut['payoff'] - .05) * SR)]
music = S.room(music, size=.4, mix=.16)

# —— Ambience ——
amb = np.zeros((N, 2))
def colored(lo, hi, o=2): return bp(rng.standard_normal(N), lo, hi, o)
far = colored(80, 900) * .5 + colored(900, 3000) * .12
lvl = np.zeros(N)
for a, b, v in [(0, DROP, .5), (cut['payoff'], cut['cta'] + 2, .55)]: lvl += v * envw(a, b, .4, .2)
grain = colored(600, 5000) * (.55 + .45 * np.sin(2 * np.pi * (11 + 3 * np.sin(tt * .7)) * tt) ** 2)
amb += (grain * lvl * .045)[:, None]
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
    if e['type'] == 'panel': add(fx, clack(1.3 + rng.random() * .3, .5), e['t'] - .02, .25, (rng.random() - .5) * .6)
    if e['type'] == 'roof': add(fx, clack(1.5, .4), e['t'], .12, (rng.random() - .5) * .8)
    if e['type'] == 'cut' and e['id'] in ('day', 'noon', 'night'): add(fx, whoosh(.45, 1), e['t'] - .3, .05, 0)
d = .6; down = np.sin(2 * np.pi * np.cumsum(np.linspace(220, 60, int(d * SR))) / SR) * np.linspace(1, 0, int(d * SR)) ** 2
add(fx, down, DROP, .06, 0)

# —— Voice + ducking ——
voice, vsr = sf.read(os.path.join(HERE, 'voice.wav'), dtype='float32'); assert vsr == SR
if voice.ndim > 1: voice = voice.mean(1)
vo = np.zeros(N); vo[:min(N, len(voice))] = voice[:N]
env = uniform_filter1d(np.abs(vo), int(.08 * SR)); env = env / (env.max() + 1e-9)
duck = 1 - .6 * np.clip(env * 4, 0, 1)                       # ≈ −8 dB under speech
duck = uniform_filter1d(duck, int(.15 * SR))
mix = music * .95 * duck[:, None] + amb * duck[:, None] ** .5 + fx + np.stack([vo, vo], 1) * .92
for ch in range(2): mix[:, ch] = limit(mix[:, ch], .95)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR, subtype='PCM_24')
print('mix', round(N / SR, 2), 's; peak', round(float(np.abs(mix).max()), 3))
with open(os.path.join(HERE, 'CREDITS.music'), 'w') as f: f.write('\n'.join(S.credits(sorted({x[1] for x in ev}))) + '\n')
