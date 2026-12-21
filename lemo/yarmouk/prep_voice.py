"""Build the multi-voice track and the film's timing for «اليرموك» (lemo/yarmouk).

Every line of lemo/yarmouk/story.json has a speaker (`who`): the narrator (Nasser) or a character (Heraclius, the elder, Vahan,
George, the envoy). Each voice is ONE ElevenLabs request for its whole script (same voice, same seed → one steady performance),
cut into scenes at real silences (scripts/voice-split.mjs refineCuts). Folders:
   narrator   public/voiceover/yarmouk/<take>/<id>.mp3 + .json
   character  public/voiceover/yarmouk-<who>/<who>-v4/<id>.mp3 + .json
A line whose audio does not exist yet (the voice was not generated) stays as a SILENT beat with its subtitle (`missing: true` in timing.json),
so the film still builds and the line can be added later without touching anything else.

Output (next to this file):  voice.wav (48 kHz mono, the whole film)  and  timing.json
   {take, dur, voiceEnd, chapters: [{id, title, sub, t0, tEnd}], scenes: [{id, ch, who, t0, t1, text, missing, words: [{w, t0, t1}]}]}

usage: python prep_voice.py <al_video root> <video> <take> [--lead 2.4] [--tail 8]
"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf

SR = 48000
GAP_MAX, GAP_KEEP = .45, .30    # a pause between words longer than 450 ms → 300 ms (tighter than the founding film: the owner found it slow)
BREATH = .55                    # between two scenes of the same chapter
CH_GAP = 4.6                    # silence for a chapter / day card
CH_GAP_OVR = {'c1': 9.4}        # the first chapter also carries the film's main title card
FADE = .012                     # 12 ms fade on both cut edges: no clicks even if a cut lands on speech
TARGET_RMS = .085               # speech loudness (active samples); every voice is levelled to it (±6 dB)
MISSING_PER_WORD = .40

root, video, take = sys.argv[1], sys.argv[2], sys.argv[3]
opt = lambda k, d: float(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
LEAD, TAIL = opt('--lead', 2.4), opt('--tail', 8.0)
here = os.path.dirname(os.path.abspath(__file__))
story = json.load(open(os.path.join(here, 'story.json'), encoding='utf-8'))
chap = {c['id']: c for c in story['chapters']}


def vdir(who):
    return os.path.join(root, 'public/voiceover', video if who == 'nar' else f'{video}-{who}', take if who == 'nar' else f'{who}-v4')


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def level(seg):
    act = seg[np.abs(seg) > .02]
    if len(act) < 2000: return seg
    g = float(np.clip(TARGET_RMS / (np.sqrt(np.mean(act ** 2)) + 1e-9), .5, 2.0))
    return seg * g


zeros = lambda s: np.zeros(int(s * SR), np.float32)
out, scenes, chapters, t = [zeros(LEAD)], [], [], LEAD
prev_ch, prev_hold = None, 0.0
for i, ln in enumerate(story['lines']):
    ch, who = ln['ch'], ln['who']
    if ch != prev_ch:
        c = chap[ch]
        gap = (CH_GAP_OVR.get(ch, CH_GAP) if c['title'] else 1.6) if i else 0.0
        gap += prev_hold
        if gap: out.append(zeros(gap))
        chapters.append({'id': ch, 'title': c['title'], 'sub': c['sub'], 't0': round(t + prev_hold if i else 0.0, 3), 'tEnd': round(t + gap, 3)})
        t += gap
    elif i:
        b = BREATH + prev_hold
        out.append(zeros(b)); t += b
    prev_ch = ch
    mp3, js = os.path.join(vdir(who), ln['id'] + '.mp3'), os.path.join(vdir(who), ln['id'] + '.json')
    if os.path.exists(mp3) and os.path.exists(js):
        a = decode(mp3)
        meta = json.load(open(js, encoding='utf-8'))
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
        seg = level(np.concatenate(pieces))
        f = min(int(FADE * SR), len(seg) // 4)
        seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
        missing = False
    else:
        toks = ln['text'].split()
        d = max(1.6, len(toks) * MISSING_PER_WORD)
        seg = zeros(d)
        ws = [(w, t + k * d / len(toks), t + (k + 1) * d / len(toks)) for k, w in enumerate(toks)]
        missing = True
    out.append(seg)
    scenes.append({'id': ln['id'], 'ch': ch, 'who': who, 't0': round(t, 3), 't1': round(t + len(seg) / SR, 3), 'text': ln['text'], 'missing': missing,
                   'words': [{'w': w, 't0': round(a0, 3), 't1': round(a1, 3)} for w, a0, a1 in ws]})
    t += len(seg) / SR
    prev_hold = float(ln.get('hold', 0))

voice = np.concatenate(out)
voice_end = len(voice) / SR
voice = np.concatenate([voice, zeros(TAIL + prev_hold)])
sf.write(os.path.join(here, 'voice.wav'), voice, SR, subtype='PCM_24')
json.dump({'take': take, 'dur': round(len(voice) / SR, 3), 'voiceEnd': round(voice_end, 3), 'chapters': chapters, 'scenes': scenes},
          open(os.path.join(here, 'timing.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
miss = [s['id'] for s in scenes if s['missing']]
print(f'voice {voice_end:.2f}s, film {len(voice) / SR:.2f}s ({len(voice) / SR / 60:.1f} min), {len(scenes)} scenes, {len(chapters)} chapters; silent (voice not generated yet): {miss}')
