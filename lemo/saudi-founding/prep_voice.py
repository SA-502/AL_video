"""Build the narration track and the film's timing from an AL_video voice take (saudi-founding: a long documentary in chapters).

Reads public/voiceover/<video>/<take>/<scene>.mp3 + .json (ElevenLabs word timings, ONE request for the whole script),
shortens long silences between words (AL_video rule, looser for a long documentary: > 550 ms → 400 ms),
puts the scenes back to back with breaths, leaves a silent gap for every chapter card and a silent "hold" where
the script asks for one (a visual beat with sound effects only), and writes:
  voice.wav     48 kHz mono narration on the film's timeline
  timing.json   {dur, voiceEnd, chapters: [{id, title, sub, t0}], scenes: [{id, ch, t0, t1, text, words: [{w, t0, t1}]}]}

usage: python prep_voice.py <al_video root> <video> <take> [--lead 2.4] [--tail 7]
"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf

SR = 48000
GAP_MAX, GAP_KEEP = .55, .40
BREATH = .85          # between two scenes of the same chapter
CH_GAP = 6.0          # silence for a chapter card (the title shot), before the chapter's first line

root, video, take = sys.argv[1], sys.argv[2], sys.argv[3]
opt = lambda k, d: float(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
LEAD, TAIL = opt('--lead', 2.4), opt('--tail', 7.0)
here = os.path.dirname(os.path.abspath(__file__))
script = json.load(open(os.path.join(root, 'src/videos', video, 'script.json'), encoding='utf-8'))
chap = {c['id']: c for c in script['chapters']}
vdir = os.path.join(root, 'public/voiceover', video, take)


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


out, scenes, chapters, t = [np.zeros(int(LEAD * SR), np.float32)], [], [], LEAD
prev_ch, prev_hold = None, 0.0
for i, sc in enumerate(script['scenes']):
    ch = sc['ch']
    if ch != prev_ch:
        c = chap[ch]
        gap = (CH_GAP if c['title'] else 1.6) if i else 0.0
        gap += prev_hold
        if gap: out.append(np.zeros(int(gap * SR), np.float32))
        chapters.append({'id': ch, 'title': c['title'], 'sub': c['sub'], 't0': round(t + prev_hold if i else 0.0, 3)})
        t += gap
    elif i:
        b = BREATH + prev_hold
        out.append(np.zeros(int(b * SR), np.float32)); t += b
    prev_ch = ch
    a = decode(os.path.join(vdir, sc['id'] + '.mp3'))
    meta = json.load(open(os.path.join(vdir, sc['id'] + '.json'), encoding='utf-8'))
    words = [(w['text'], w['startMs'] / 1000, w['endMs'] / 1000) for w in meta['words']]
    s0 = max(0, words[0][1] - .04)
    pieces, ws, cur, pos = [], [], s0, 0.0
    for k, (w, ws_, we_) in enumerate(words):
        if k and ws_ - words[k - 1][2] > GAP_MAX:
            g0 = words[k - 1][2] + GAP_KEEP / 2; g1 = ws_ - GAP_KEEP / 2
            pieces.append(a[int(cur * SR):int(g0 * SR)]); pos += g0 - cur; cur = g1
        ws.append((w, t + pos + (ws_ - cur), t + pos + (we_ - cur)))
    end = min(len(a) / SR, words[-1][2] + .14)
    pieces.append(a[int(cur * SR):int(end * SR)]); pos += end - cur
    seg = np.concatenate(pieces)
    out.append(seg)
    scenes.append({'id': sc['id'], 'ch': ch, 't0': round(t, 3), 't1': round(t + len(seg) / SR, 3), 'text': sc['text'],
                   'words': [{'w': w, 't0': round(a0, 3), 't1': round(a1, 3)} for w, a0, a1 in ws]})
    t += len(seg) / SR
    prev_hold = float(sc.get('hold', 0))

voice = np.concatenate(out)
voice_end = len(voice) / SR
voice = np.concatenate([voice, np.zeros(int((TAIL + prev_hold) * SR), np.float32)])
sf.write(os.path.join(here, 'voice.wav'), voice, SR, subtype='PCM_24')
json.dump({'take': take, 'dur': round(len(voice) / SR, 3), 'voiceEnd': round(voice_end, 3), 'chapters': chapters, 'scenes': scenes},
          open(os.path.join(here, 'timing.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'voice {voice_end:.2f}s, film {len(voice) / SR:.2f}s ({len(voice) / SR / 60:.1f} min), {len(scenes)} scenes, {len(chapters)} chapters')
