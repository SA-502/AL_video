"""Build the narration track and the film's timing from an AL_video voice take.

Reads public/voiceover/<video>/<take>/<scene>.mp3 + .json (ElevenLabs word timings, one request for the whole script),
shortens long silences between words (same rule as AL_video's src/videos/pauses.ts: > 320 ms → 160 ms),
puts the scenes back to back with short breaths, and writes:
  voice.wav     48 kHz mono narration on the film's timeline
  timing.json   {dur, voiceEnd, scenes: [{id, t0, t1, text, words: [{w, t0, t1}]}]}  (seconds, film time)

usage: python prep_voice.py <al_video root> <video> <take> [--lead 0.6] [--tail 4.2]
"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf

SR = 48000
GAP_MAX, GAP_KEEP = .32, .16
TEMPO = 1.08   # the take is a little slow for the series (the owner's note on pace); pitch is kept
# breath between scenes (seconds); longer before a new problem or act, short before its answer
BREATH = {'default': .26, 'why': .75, 'promise': .4, 'scary': .4, 'three': .45, 'brain': .7, 'plug': .3, 'volt': 1.0, 'adapter': .35, 'reg': .3, 'loop': .8, 'gulp': .55, 'cap': .4, 'led': .4, 'res': .45, 'blind': .6, 'echo': .35, 'weak': .5, 'press': .4, 'relay': 1.25, 'gate': .4, 'kick': .35, 'ready': .6, 'nobody': .8, 'code': .4, 'magic': .5, 'mess': 1.1, 'pcb': .55, 'solder': .35, 'many': .55, 'paste': .4, 'danger': .55, 'again': .6, 'read': .9, 'bye': .5}

root, video, take = sys.argv[1], sys.argv[2], sys.argv[3]
opt = lambda k, d: float(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
LEAD, TAIL = opt('--lead', .6), opt('--tail', 4.2)
here = os.path.dirname(os.path.abspath(__file__))
script = json.load(open(os.path.join(root, 'src/videos', video, 'script.json'), encoding='utf-8'))
vdir = os.path.join(root, 'public/voiceover', video, take)


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-filter:a', f'atempo={TEMPO}', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


out, scenes, t = [np.zeros(int(LEAD * SR), np.float32)], [], LEAD
for i, sc in enumerate(script['scenes']):
    if i:
        b = BREATH.get(sc['id'], BREATH['default'])
        out.append(np.zeros(int(b * SR), np.float32)); t += b
    a = decode(os.path.join(vdir, sc['id'] + '.mp3'))
    meta = json.load(open(os.path.join(vdir, sc['id'] + '.json'), encoding='utf-8'))
    words = [(w['text'], w['startMs'] / 1000 / TEMPO, w['endMs'] / 1000 / TEMPO) for w in meta['words']]
    # cut points: keep audio from the first word's start (minus 40 ms) to the last word's end (+ 120 ms), shorten inner gaps
    s0 = max(0, words[0][1] - .04)
    pieces, ws, cur, pos = [], [], s0, 0.0
    for k, (w, ws_, we_) in enumerate(words):
        if k and ws_ - words[k - 1][2] > GAP_MAX:
            g0 = words[k - 1][2] + GAP_KEEP / 2; g1 = ws_ - GAP_KEEP / 2
            pieces.append(a[int(cur * SR):int(g0 * SR)]); pos += g0 - cur; cur = g1
        ws.append((w, t + pos + (ws_ - cur), t + pos + (we_ - cur)))
    end = min(len(a) / SR, words[-1][2] + .3)   # the scene file already ends at real silence: keep the last word's tail
    pieces.append(a[int(cur * SR):int(end * SR)]); pos += end - cur
    seg = np.concatenate(pieces)
    # the recogniser squeezes spoken numbers ("230" for three words) into a blink: share the time out by word length
    i = 0
    while i < len(ws):
        L = lambda k: len(ws[k][0].strip('.،؟:!…')) + 1
        nxt = lambda k: ws[k + 1][1] if k + 1 < len(ws) else ws[k][2]
        if L(i) / max(.01, nxt(i) - ws[i][1]) > 30:
            k = i + 1
            while k < len(ws) - 1 and sum(L(j) for j in range(i, k + 1)) / max(.01, nxt(k) - ws[i][1]) > 13: k += 1
            k = min(k, len(ws) - 1); a_, b_ = ws[i][1], nxt(k); tot = sum(L(j) for j in range(i, k + 1)); c = a_
            for j in range(i, k + 1): d_ = (b_ - a_) * L(j) / tot; ws[j] = (ws[j][0], c, c + d_); c += d_
            i = k + 1
        else: i += 1
    # a long take gets quieter towards its end: bring every scene to the same speech level (gentle, max 7 dB)
    loud = seg[np.abs(seg) > .02]; lv = float(np.sqrt(np.mean(loud ** 2))) if len(loud) else .12
    seg = seg * float(np.clip(.12 / lv, .5, 2.2))
    # trim the silence around the scene to where the sound really starts and ends; the breath between scenes is ours
    q = int(.01 * SR); en = np.sqrt(np.mean(seg[:len(seg) // q * q].reshape(-1, q) ** 2, axis=1)); on = np.where(en > .0045)[0]
    a0, a1 = max(0, on[0] * q - int(.05 * SR)), min(len(seg), (on[-1] + 1) * q + int(.1 * SR)); seg = seg[a0:a1].copy()
    ws = [(w, max(t, x - a0 / SR), min(t + len(seg) / SR, y - a0 / SR)) for w, x, y in ws]
    n = int(.05 * SR); tail_db = 20 * np.log10(np.sqrt(np.mean(seg[-n:] ** 2)) + 1e-9); seg[-n:] *= np.linspace(1, 0, n)
    if tail_db > -42: print(f'  loud tail in {sc["id"]}: {tail_db:.0f} dB')
    # 4 ms fades at every splice are enough at word gaps (silence there)
    out.append(seg)
    scenes.append({'id': sc['id'], 't0': round(t, 3), 't1': round(t + len(seg) / SR, 3), 'text': sc['text'],
                   'words': [{'w': w, 't0': round(a0, 3), 't1': round(a1, 3)} for w, a0, a1 in ws]})
    t += len(seg) / SR

voice = np.concatenate(out)
voice_end = len(voice) / SR
voice = np.concatenate([voice, np.zeros(int(TAIL * SR), np.float32)])
sf.write(os.path.join(here, 'voice.wav'), voice, SR, subtype='PCM_24')
json.dump({'take': take, 'dur': round(len(voice) / SR, 3), 'voiceEnd': round(voice_end, 3), 'scenes': scenes},
          open(os.path.join(here, 'timing.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'voice {voice_end:.2f}s, film {len(voice) / SR:.2f}s, {len(scenes)} scenes')
