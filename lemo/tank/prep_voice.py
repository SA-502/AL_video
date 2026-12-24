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
# breath between scenes (seconds); longer before a new problem or act, short before its answer
BREATH = {'default': .24, 'plan': .3, 'brain': .4, 'flow': .34, 'p6': .4, 'p7': .4, 'p9': .4, 'p10': .4, 'run': .5, 'close': .5, **{f'p{i}': .36 for i in (1, 2, 3, 4, 5, 8)}, **{f's{i}': .2 for i in (1, 2, 3, 4, 5, 7, 10)}}

root, video, take = sys.argv[1], sys.argv[2], sys.argv[3]
opt = lambda k, d: float(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
LEAD, TAIL = opt('--lead', .6), opt('--tail', 4.2)
here = os.path.dirname(os.path.abspath(__file__))
script = json.load(open(os.path.join(root, 'src/videos', video, 'script.json'), encoding='utf-8'))
vdir = os.path.join(root, 'public/voiceover', video, take)


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


out, scenes, t = [np.zeros(int(LEAD * SR), np.float32)], [], LEAD
for i, sc in enumerate(script['scenes']):
    if i:
        b = BREATH.get(sc['id'], BREATH['default'])
        out.append(np.zeros(int(b * SR), np.float32)); t += b
    a = decode(os.path.join(vdir, sc['id'] + '.mp3'))
    meta = json.load(open(os.path.join(vdir, sc['id'] + '.json'), encoding='utf-8'))
    words = [(w['text'], w['startMs'] / 1000, w['endMs'] / 1000) for w in meta['words']]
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
