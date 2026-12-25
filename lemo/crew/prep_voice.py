"""A film with several characters: every character's lines come from their own take; this puts them on one timeline.

Reads src/videos/<video>/script.json (every scene = one line, with "speaker") and
public/voiceover/<video>/<speaker's take>/<line>.mp3 + .json, and writes
  voice.wav     48 kHz mono, all characters mixed (they may overlap)
  timing.json   {dur, voiceEnd, speakers, scenes: [{id, spk, t0, t1, text, words, env}]}  env = loudness 0..1, 30 values a second (the parts move with it)

<take> = the cast, "esp=esp-a,eye=eye-b,…", or "cast" = read crew/cast.json
usage: python prep_voice.py <al_video root> <video> <take> [--lead 0.35] [--tail 2.6]
"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt

SR, FPS = 48000, 30
root, video, take = sys.argv[1:4]
opt = lambda k, d: float(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
LEAD, TAIL = opt('--lead', .35), opt('--tail', 2.6)
here = os.path.dirname(os.path.abspath(__file__))
CAST = json.load(open(os.path.join(here, 'cast.json'), encoding='utf-8')) if '=' not in take else {'take': dict(x.split('=') for x in take.split(','))}
script = json.load(open(os.path.join(root, 'src/videos', video, 'script.json'), encoding='utf-8'))
TEMPO, PATCH = CAST.get('tempo', {}), CAST.get('patch', {})   # patch: one line taken from another take of the same voice
GAP_MAX, GAP_KEEP = .26, .13
# seconds between the end of the line before and the start of this one; negative = cuts in. Longer where something happens on the screen.
GAP = {'default': .13, 'a2': .1, 'a3': .02, 'a4': .22, 'b1': 1.55, 'b2': .25, 'b3': .25, 'b4': .22, 'b5': .45, 'b6': .5, 'b7': .35, 'c1': .75, 'c2': .1, 'c3': .2, 'c4': .12, 'c5': .35, 'c6': .4, 'c7': .3, 'c8': .3,
       'd1': 1.15, 'd2': .75, 'd3': .25, 'd4': .15, 'd5': .1, 'd6': .15, 'd7': .2, 'd8': .1, 'd9': .95, 'd10': .9, 'd11': .2, 'd12': .35, 'd13': -.02, 'e1': .08, 'e2': 1.0, 'e3': .1, 'e4': .45, 'e5': .55, 'e6': .05, 'e7': -.05, 'e8': .02, 'e9': .55,
       'f1': 2.1, 'f2': .5, 'f3': .45, 'f4': .75, 'f5': .6, 'g1': 1.25, 'g2': .05, 'g3': .15, 'g4': .02, 'g5': .06, 'g6': .0, 'g7': .06, 'g8': .0, 'g9': .1, 'g10': .1, 'h1': 1.1, 'h2': 2.9, 'h3': .1, 'h4': .12, 'h5': .12, 'i1': .95, 'i2': .45, 'i3': .7, 'i4': 1.15, 'i5': .55}
GAP.update(CAST.get('gap', {}))
rng = np.random.default_rng(7)


def decode(path, tempo, pitch=0):
    """pitch in semitones moves the whole voice, body size included (a bigger or a smaller person); the speed stays."""
    r = 2 ** (pitch / 12); shift = f'aresample={SR},asetrate={round(SR * r)},aresample={SR},' if pitch else ''; tempo /= r
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-filter:a', f'{shift}atempo={tempo:.5f}', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def in_the_tank(x):
    """The lookout stands in a plastic tank: a few short reflections and a soft low tail."""
    n = int(.42 * SR); ir = np.zeros(n); ir[0] = 1
    for ms, a in ((4.1, .34), (7.3, .27), (11.9, .22), (17.2, .16), (24.5, .12)): ir[int(ms * SR / 1000)] += a
    t = np.arange(n) / SR; tail = rng.standard_normal(n) * np.exp(-t / .085) * .016; tail[:int(.012 * SR)] = 0; ir += sosfilt(butter(2, [250, 2800], 'band', fs=SR, output='sos'), tail)
    y = np.fft.irfft(np.fft.rfft(x, len(x) + n) * np.fft.rfft(ir, len(x) + n), len(x) + n)
    return y.astype(np.float32)


def level(x):
    loud = x[np.abs(x) > .02]; return float(np.sqrt(np.mean(loud ** 2))) if len(loud) else .1


clips = []
for sc in script['scenes']:
    who = sc['speaker']; tk = PATCH.get(sc['id'], CAST['take'][who]); vdir = os.path.join(root, 'public/voiceover', video, tk); tempo = CAST.get('tempo_line', {}).get(sc['id'], TEMPO.get(who, 1.0))
    a = decode(os.path.join(vdir, sc['id'] + '.mp3'), tempo, CAST.get('pitch', {}).get(who, 0)); meta = json.load(open(os.path.join(vdir, sc['id'] + '.json'), encoding='utf-8'))
    words = [[w['text'], w['startMs'] / 1000 / tempo, w['endMs'] / 1000 / tempo] for w in meta['words']]
    # shorten the silences inside the line, found in the sound itself (the recogniser's edges are too loose for short shouts)
    q = int(.01 * SR); en = np.sqrt(np.mean(a[:len(a) // q * q].reshape(-1, q) ** 2, axis=1)); thr = max(.004, en.max() * .02); on = np.where(en > thr)[0]
    a0, a1 = max(0, on[0] - 4), min(len(en), on[-1] + 9); keep = np.zeros(len(en), bool); keep[a0:a1] = True
    gap_max, gap_keep = (CAST.get('pause', {}).get(sc['id']) or (GAP_MAX, GAP_KEEP)); i = a0
    while i < a1:
        if en[i] <= thr:
            j = i
            while j < a1 and en[j] <= thr: j += 1
            if (j - i) * .01 > gap_max and i > on[0] and j <= on[-1]: h = int(gap_keep * 50); keep[i + h:j - h] = False
            i = j
        else: i += 1
    pos = np.concatenate([[0], np.cumsum(keep)]) * .01; at = lambda s: float(pos[int(np.clip(round(s * 100), 0, len(keep)))])
    out, i = [], 0
    while i < len(keep):
        if not keep[i]: i += 1; continue
        j = i
        while j < len(keep) and keep[j]: j += 1
        p = a[i * q:j * q].copy(); n = min(len(p) // 2, int(.004 * SR)); p[:n] *= np.linspace(0, 1, n); p[-n:] *= np.linspace(1, 0, n); out.append(p); i = j
    seg = np.concatenate(out); words = [[w, at(x), max(at(x) + .06, at(y))] for w, x, y in words]
    n = min(len(seg) // 2, int(.05 * SR)); seg[-n:] *= np.linspace(1, 0, n)
    clips.append(dict(id=sc['id'], who=who, seg=seg, words=words, text=sc['text'], lv=level(seg)))

# every character sits at the same level; inside a character a whisper stays softer than a shout, but always clear
med = {w: float(np.median([c['lv'] for c in clips if c['who'] == w])) for w in {c['who'] for c in clips}}
VOL = CAST.get('vol', {}); t, prev_end, scenes, tracks = LEAD, None, [], []
for c in clips:
    if prev_end is not None: t = prev_end + GAP.get(c['id'], GAP['default'])
    rel = float(np.clip(c['lv'] / med[c['who']], .35, 2.2)); gain = .12 / c['lv'] * rel ** .35 * VOL.get(c['who'], 1) * VOL.get(c['id'], 1)
    seg = c['seg'] * gain; d = len(seg) / SR; k = SR // FPS; e = [float(np.sqrt(np.mean(seg[j * k:(j + 1) * k] ** 2))) for j in range(len(seg) // k)]; top = np.percentile(e, 92) + 1e-6
    tracks.append((t, in_the_tank(seg) if c['who'] == 'eye' else seg))
    scenes.append({'id': c['id'], 'spk': c['who'], 't0': round(t, 3), 't1': round(t + d, 3), 'text': c['text'], 'words': [{'w': w, 't0': round(t + x, 3), 't1': round(t + min(y, d), 3)} for w, x, y in c['words']], 'env': [round(min(1, x / top), 2) for x in e]})
    prev_end = t + d
end = prev_end; voice = np.zeros(int((end + TAIL) * SR), np.float32)
for t0, x in tracks: i = int(t0 * SR); x = x[:len(voice) - i]; voice[i:i + len(x)] += x
pk = np.abs(voice).max(); voice *= min(1, .97 / pk)
sf.write(os.path.join(here, 'voice.wav'), voice, SR, subtype='PCM_24')
json.dump({'take': CAST['take'], 'dur': round(len(voice) / SR, 3), 'voiceEnd': round(end, 3), 'speakers': {k: {'name': v['name'], 'role': v['role']} for k, v in script['speakers'].items()}, 'scenes': scenes}, open(os.path.join(here, 'timing.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(f'voice {end:.2f}s, film {len(voice) / SR:.2f}s, {len(scenes)} lines, speech {sum(len(c["seg"]) for c in clips) / SR:.1f}s')
