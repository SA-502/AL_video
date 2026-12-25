"""(crew) Foley + quiet room tone + narration → out/mix.wav   (NO MUSIC, the owner's rule: natural sound effects only)
Everything hangs on events.json, which the page writes from the spoken words.
usage: python mix.py <lemo root>"""
import sys, os, json
import numpy as np, soundfile as sf
sys.path.insert(0, sys.argv[1])
from core.audio.sfx import SR, add, limit, bp, lp, hp, clack, click, whoosh, thump, t_, env_exp, norm
from scipy.ndimage import uniform_filter1d
HERE = os.path.dirname(os.path.abspath(__file__))
E = json.load(open(os.path.join(HERE, 'events.json'), encoding='utf-8')); DUR, EV = E['dur'], E['ev']
N = int(DUR * SR); tt = np.arange(N) / SR; rng = np.random.default_rng(1224)
amb = np.zeros((N, 2)); fx = np.zeros((N, 2))
nz = lambda d: rng.standard_normal(int(round(d * SR)))
def fade(x, a=.12, b=.25):
    n = len(x); e = np.minimum(1, np.arange(n) / (a * SR)) * np.minimum(1, (n - np.arange(n)) / (b * SR)); return x * np.clip(e, 0, 1)
def rms(x, r): return x * (r / (np.sqrt(np.mean(x ** 2)) + 1e-9))
# —— long sounds ——
def pump(d):     # induction motor: 120 Hz hum with harmonics, bearing hiss, slow wobble, half a second to spin up
    t = t_(d); up = 1 - np.exp(-t / .18); ph = 2 * np.pi * np.cumsum(118 * up) / SR
    return rms((np.sin(ph) + .55 * np.sin(2 * ph + .4) + .22 * np.sin(4 * ph) + .3 * np.sin(ph / 2)) * (1 + .06 * np.sin(2 * np.pi * 3.1 * t)) * .5 + bp(nz(d), 500, 2600) * .5 * up, 1)
def water(d):    # a stream falling into a tank: broadband body + bubbles
    x = bp(nz(d), 350, 5200) * (1 + .35 * uniform_filter1d(nz(d), int(.03 * SR)) * 12); out = rms(x, 1)
    for _ in range(int(d * 22)):
        f = 380 + rng.random() * 900; q = .05 + rng.random() * .05; tq = t_(q); b = np.sin(2 * np.pi * (f * tq + f * 1.6 * tq ** 2)) * env_exp(q, .018) * (1 + rng.random() * 2); s = int(rng.random() * max(1, len(out) - len(b))); out[s:s + len(b)] += b[:len(out) - s] * .9
    return rms(lp(out, 6000), 1)
def hum(d): t = t_(d); return rms(np.sin(2 * np.pi * 120 * t) + .5 * np.sin(2 * np.pi * 240 * t + .3) + .2 * np.sin(2 * np.pi * 360 * t), 1)
def fan(d): t = t_(d); return rms(bp(nz(d), 120, 1500) * (1 + .15 * np.sin(2 * np.pi * 31 * t)), 1)
def servo(d):
    t = t_(d); v = np.abs(np.sin(2 * np.pi * .9 * t)); ph = 2 * np.pi * np.cumsum(180 + 260 * v) / SR; return rms(np.sin(ph) * v * .5 + bp(nz(d), 700, 3000) * v * .35, 1)
def oven(d): return rms(lp(nz(d), 420) + .3 * bp(nz(d), 500, 1400), 1)
def sizzle(d): x = hp(nz(d), 2600) * (.35 + .65 * (uniform_filter1d((rng.random(int(round(d * SR))) > .9985).astype(float), 160) * 60).clip(0, 1)); return rms(lp(x, 9000), 1)
def rain(d):
    out = np.zeros(int(d * SR))
    for _ in range(int(d * 16)):
        q = .04; f = 900 + rng.random() * 1800; b = np.sin(2 * np.pi * f * t_(q)) * env_exp(q, .007) + hp(nz(q), 2000) * env_exp(q, .003) * .5; s = int(rng.random() * max(1, len(out) - len(b))); out[s:s + len(b)] += b * (.3 + rng.random())
    return rms(out, 1)
def slide(d): return rms(bp(nz(d), 600, 3800), 1) * np.sin(np.pi * np.linspace(0, 1, int(round(d * SR)))) ** .7
def shower(d):   # many small drops on tile: bright, even hiss with a soft body
    x = bp(nz(d), 700, 7500) + .5 * bp(nz(d), 200, 900); k = (rng.random(int(round(d * SR))) > .9988).astype(float); return rms(x * (1 + .12 * uniform_filter1d(nz(d), int(.05 * SR)) * 14) + bp(np.convolve(k, np.exp(-np.arange(500) / 90), 'same') * nz(d), 900, 5000) * 2, 1)
def blast(d): t = t_(d); return rms(bp(nz(d), 140, 4200) * (1 + .2 * np.sin(2 * np.pi * 23 * t)) + .8 * lp(nz(d), 260), 1)
def engine(d):   # starter, then a quiet idle that lifts and moves away
    t = t_(d); st_ = np.clip((t - .28) / .12, 0, 1); f = 26 + 16 * np.clip((t - .3) / 1.2, 0, 1); ph = 2 * np.pi * np.cumsum(f) / SR; idle = sum(np.sin(ph * k + k) / k ** .8 for k in (1, 2, 3, 4, 6, 8)); crank = bp(nz(d), 300, 1800) * (.5 + .5 * np.sin(2 * np.pi * 11 * t)) * (1 - st_); return rms((lp(idle * (1 + .25 * lp(nz(d), 40) * 3), 900) * st_ + crank * .8), 1)
def steps(d):    # tiny dry feet
    out = np.zeros(int(d * SR))
    for q in np.arange(0, d - .05, .052): b = hp(nz(.012), 2500) * env_exp(.012, .002); s = int((q + rng.random() * .012) * SR); m = min(len(b), len(out) - s); out[s:s + m] += b[:m] * (.5 + rng.random())
    return rms(out, 1)
def walk(d):     # guests coming to the door: soft shoes on tile, two people, getting closer
    out = np.zeros(int(d * SR))
    for off, per in ((0, .47), (.21, .51)):
        for q in np.arange(off, d - .18, per): b = lp(nz(.14), 900) * env_exp(.14, .03) + np.sin(2 * np.pi * 92 * t_(.14)) * env_exp(.14, .035) * .8 + hp(nz(.14), 1800) * env_exp(.14, .012) * .12; s = int(q * SR); m = min(len(b), len(out) - s); out[s:s + m] += b[:m] * (.35 + .65 * q / d) * (.8 + .3 * rng.random())
    return rms(out, 1)
def cooling(d):  # a burnt part settling: a few faint, irregular grains
    out = np.zeros(int(d * SR)); n = int(d * 5)
    for q in np.sort(rng.random(n)) * d * .8: b = bp(nz(.02), 900, 5000) * env_exp(.02, .003); s = int(q * SR); m = min(len(b), len(out) - s); out[s:s + m] += b[:m] * np.exp(-q / d * 2) * (.4 + rng.random())
    return rms(out, 1)
LONG = {'steps2': (walk, .020), 'crackle': (cooling, .004), 'shower': (shower, .030), 'blast': (blast, .040), 'engine': (engine, .036), 'steps': (steps, .006), 'pump': (pump, .020), 'water': (water, .017), 'hum': (hum, .010), 'fan': (fan, .017), 'servo': (servo, .012), 'oven': (oven, .022), 'sizzle': (sizzle, .013), 'drops': (rain, .016), 'sweep': (slide, .017), 'copper': (slide, .010), 'slide': (slide, .015)}
# —— short sounds ——
def relay(): x = np.zeros(int(.12 * SR)); a = click(.75, 1); b = clack(1.7, .7); x[:len(a)] += a[:len(x)]; s = int(.011 * SR); m = min(len(b), len(x) - s); x[s:s + m] += b[:m]; return norm(x)
def zap(k): d = .9 * k; x = hp(nz(d), 1100) * (rng.random(int(round(d * SR))) > .965) * env_exp(d, .16) * 3 + bp(nz(d), 200, 2500) * env_exp(d, .05); return norm(x)
def beep(f, d=.13): return fade(np.sin(2 * np.pi * f * t_(d)), .006, .02)
def key(): d = .045; return norm(bp(nz(d), 1100, 4800) * env_exp(d, .006) + np.sin(2 * np.pi * 190 * t_(d)) * env_exp(d, .01) * .5)
pan = lambda i: ((i * 7) % 5 - 2) * .11
for i, e in enumerate(EV):
    ty, t, k = e['type'], e['t'], e.get('k', 1)
    if ty in LONG:
        f, g = LONG[ty]; d = e['t1'] - t
        if d > .08: add(fx, fade(f(d)), t, g * k, 0)
    elif ty == 'roof': pass
    elif ty == 'drop': add(fx, thump(1, 90), t, .13 * k, pan(i)); add(fx, clack(1.1, .6), t, .13 * k, pan(i))
    elif ty == 'lid': add(fx, thump(1, 120), t, .10 * k, 0); add(fx, clack(.9, .5), t + .01, .07 * k, 0)
    elif ty == 'parts': [add(fx, click(1.1 + rng.random() * .5, .5), t + j * .06 + rng.random() * .02, .035, (j % 5 - 2) * .2) for j in range(12)]
    elif ty == 'click': add(fx, click(1.2, .6), t, .07 * k, 0)
    elif ty == 'relay': add(fx, relay(), t, .17 * k, -.1)
    elif ty == 'zap': add(fx, zap(1), t, .15 * k, 0); add(fx, thump(1, 60), t, .15 * k, 0)
    elif ty == 'zapS': add(fx, zap(.5), t, .08, -.1)
    elif ty == 'sizz': add(fx, zap(.4), t, .07, .1)
    elif ty == 'snap': add(fx, click(.8, 1), t, .12, .15)
    elif ty == 'powerdown':   # the motor coasts down: the hum falls and fades
        add(fx, clack(.7, .7), t, .12, 0); d = 1.1; q = t_(d); ph = 2 * np.pi * np.cumsum(118 * np.exp(-q / .45)) / SR; add(fx, fade((np.sin(ph) + .5 * np.sin(2 * ph + .4) + .25 * np.sin(4 * ph)) * np.exp(-q / .5), .01, .2), t, .045 * k, 0)
    elif ty == 'knock':   # a knuckle on a solid wooden door
        d = .3; q = t_(d); b = sum(np.sin(2 * np.pi * f * q) * np.exp(-q / z) * a for f, z, a in ((148, .05, 1), (262, .035, .6), (431, .02, .35))) + bp(nz(d), 500, 2400) * env_exp(d, .006) * .5; add(fx, norm(b), t, .17 * (.9 + .2 * rng.random()), .12)
    elif ty == 'blip': add(fx, click(1.4, .6), t, .06, 0)
    elif ty == 'ping': [add(fx, click(1.9, .3), q, .028, 0) for q in np.arange(t, e['t1'], 1 / .55)]
    elif ty == 'key': add(fx, key(), t + rng.random() * .015, .05 + rng.random() * .02, .05)
    elif ty == 'data': [add(fx, click(1.8, .3), q + rng.random() * .03, .012, (rng.random() - .5) * .8) for q in np.arange(t, e['t1'], .085)]
    elif ty == 'rattle': [add(fx, clack(1.2 + rng.random() * .6, .5), t + j * .07, .06, (rng.random() - .5) * .5) for j in range(6)]
    elif ty == 'tick': add(fx, click(1.7, .4), t, .05, 0)
    elif ty == 'pick': add(fx, click(1.0, .7), t, .085, pan(i)); add(fx, thump(1, 95), t, .045, pan(i))
    elif ty == 'press': add(fx, thump(1, 80), t, .12, .1); add(fx, clack(1.1, .5), t + .02, .06, .1)
    elif ty == 'beep': add(fx, beep(1480), t, .028, 0)
    elif ty == 'buzz': add(fx, fade(np.sign(np.sin(2 * np.pi * 196 * t_(.22))) * .5, .008, .03), t, .02, 0)
    elif ty == 'screw': add(fx, slide(.14), t, .02, pan(i)); add(fx, click(.9, .5), t + .5, .05, pan(i))
    elif ty == 'pop': add(fx, zap(.35), t, .10 * k, 0); add(fx, click(.7, 1), t, .14 * k, 0)
    elif ty == 'squeak': d = .22; f = np.linspace(620, 410, int(round(d * SR))); add(fx, fade(np.sin(2 * np.pi * np.cumsum(f) / SR) * (.6 + .4 * np.sin(2 * np.pi * 47 * t_(d))), .03, .08), t, .012, 0); add(fx, thump(1, 110), t + .14, .06, 0)
    elif ty == 'drip': d = .16; f = 700 + 900 * t_(d) / d; add(fx, fade(np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(d, .035), .004, .05), t, .06, .05)
    elif ty == 'shout':   # a short open "ho" as the well would give it back: noise through a voice-like body, with the well's own tail
        d = .9; q = t_(d); ph = 2 * np.pi * np.cumsum(168 - 26 * q) / SR; v = sum(np.sin(ph * n) * np.exp(-((n * 160 - 480) / 420) ** 2) for n in range(1, 9)) * np.clip(q / .03, 0, 1) * np.exp(-q / .13); o = v.copy()
        for j, (dl, a) in enumerate([(.045, .5), (.083, .4), (.127, .3), (.19, .2), (.26, .12)]): s = int(dl * SR); o[s:] += lp(v, 1400)[:len(v) - s] * a
        add(fx, norm(lp(o, 2200)), t, .055 * k, 0)
    elif ty == 'glass': d = .5; q = t_(d); add(fx, fade(sum(np.sin(2 * np.pi * f * q) * np.exp(-q / b) for f, b in ((2310, .16), (3890, .09), (5480, .06))), .002, .1), t, .022, .2); add(fx, click(1.6, 1), t, .1, .2)
    elif ty == 'switch': add(fx, clack(1.5, .6), t, .13, -.1); add(fx, click(1.0, .8), t + .012, .08, -.1)
    elif ty == 'button': add(fx, thump(1, 105), t, .10, 0); add(fx, click(.9, .9), t + .015, .10, 0)
    elif ty == 'whoosh': add(fx, whoosh(.8, 1), t, .05, 0)
    elif ty == 'end': add(fx, thump(1, 65), t, .09, 0)
    elif ty == 'cut': pass
    else: raise SystemExit('unknown sound: ' + ty)
# —— room tone everywhere; a breeze on the roof only ——
room = lp(rng.standard_normal(N), 260); room = rms(room, .0030); amb += np.stack([room, np.roll(room, 9000)], 1)
gust = uniform_filter1d(rng.standard_normal(N), int(.9 * SR)); gust = .6 + .4 * gust / (np.abs(gust).max() + 1e-9); wind = rms(bp(rng.standard_normal(N), 90, 700), .012) * gust; g = np.zeros(N)
for e in EV:
    if e['type'] == 'roof': g = np.maximum(g, np.clip((tt - e['t']) / .4, 0, 1) * np.clip((e['t1'] - tt) / .4, 0, 1))
amb += np.stack([wind * g, np.roll(wind, 15000) * g], 1); amb *= (np.clip(tt / .5, 0, 1) * np.clip((DUR - tt) / 1.0, 0, 1))[:, None]
voice, vsr = sf.read(os.path.join(HERE, 'voice.wav'), dtype='float32'); assert vsr == SR
vo = np.zeros(N); vo[:min(N, len(voice))] = voice[:N]; act = np.abs(vo) > .02; vr = np.sqrt(np.mean(vo[act] ** 2)); vo *= .135 / vr   # speech level of the series
env = uniform_filter1d(np.abs(vo), int(.08 * SR)); duck = uniform_filter1d(1 - .45 * np.clip(env / .08, 0, 1), int(.15 * SR))
fx *= 1.95   # against the real voice the effects were 27 dB down: a little too shy
mix = (amb + fx) * duck[:, None] + np.stack([vo, vo], 1)
for ch in range(2): mix[:, ch] = limit(mix[:, ch], .93)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True); sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR, subtype='PCM_24')
sp = duck < .7; r = lambda x, m: 20 * np.log10(np.sqrt(np.mean(x[m] ** 2)) + 1e-9)
print('mix', round(N / SR, 2), 's; peak', round(float(np.abs(mix).max()), 3), '; speech', round(r(vo, sp), 1), 'dB, effects under speech', round(r(((amb + fx) * duck[:, None])[:, 0], sp), 1), 'dB')
