"""Seamless, click-free narration processor for lemo/yarmouk.

Unlike the old pipeline (which chopped _full.mp3 into 100 tiny MP3s and spliced
them back with zero-fade cuts and 6-second dead silences), this script keeps
the SINGLE uninterrupted ElevenLabs waveform intact:
  1. Decodes _full.mp3 (or _full.wav) straight to 48 kHz mono float32.
  2. Maps scene & word timings directly from _alignment.json (never re-cuts per scene).
  3. Only trims genuine low-RMS silence valleys (> 0.60 s at RMS < -42 dBFS)
     down to 0.34 s, snapping to zero-crossings with a 25 ms raised-cosine crossfade.
  4. Keeps a short dramatic lead (1.2 s) and tail (3.5 s) so the cold open hits immediately.
  5. Writes voice.wav (48 kHz PCM_24) + timing.json and prints audio QA metrics.

usage: python lemo/yarmouk/prep_voice.py <al_video root> <video> <take> [--lead 1.2] [--tail 3.5]
"""
import json, os, re, subprocess, sys
import numpy as np
import soundfile as sf

SR = 48000
LEAD_DEF = 1.2
TAIL_DEF = 3.5
# Only tighten REAL silent valleys (energy below -42 dBFS) longer than 0.62 s
SILENCE_THRESH_DB = -42.0
GAP_MAX = 0.62
GAP_KEEP = 0.34
XFADE_SEC = 0.025  # 25 ms raised-cosine crossfade at every edit

root, video, take = sys.argv[1], sys.argv[2], sys.argv[3]
opt = lambda k, d: float(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
LEAD, TAIL = opt('--lead', LEAD_DEF), opt('--tail', TAIL_DEF)

here = os.path.dirname(os.path.abspath(__file__))
script = json.load(open(os.path.join(root, 'src/videos', video, 'script.json'), encoding='utf-8'))
chap = {c['id']: c for c in script['chapters']}
vdir = os.path.join(root, 'public/voiceover', video, take)

src_audio = os.path.join(vdir, '_full.wav')
if not os.path.exists(src_audio):
    src_audio = os.path.join(vdir, '_full.mp3')
align_path = os.path.join(vdir, '_alignment.json')
if not os.path.exists(src_audio) or not os.path.exists(align_path):
    raise FileNotFoundError(f'Missing {src_audio} or {align_path}')

raw = subprocess.run(
    ['ffmpeg', '-v', 'error', '-i', src_audio, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
    capture_output=True, check=True
).stdout
audio = np.frombuffer(raw, dtype=np.float32).copy()
align = json.load(open(align_path, encoding='utf-8'))

chars = align['characters']
c_st = align['character_start_times_seconds']
c_en = align['character_end_times_seconds']
spoken_list = [sc.get('speak', sc['text']) for sc in script['scenes']]
full_text = '\n\n'.join(spoken_list)

# Map each index of full_text to alignment index (robust to minor whitespace normalization)
if ''.join(chars) == full_text:
    imap = list(range(len(full_text)))
else:
    imap = [None] * len(full_text)
    j = 0
    for i, ch in enumerate(full_text):
        if ch.isspace():
            continue
        while j < len(chars) and chars[j].isspace():
            j += 1
        if j < len(chars) and chars[j] == ch:
            imap[i] = j
            j += 1
        else:
            found = None
            for k in range(j, min(len(chars), j + 6)):
                if chars[k] == ch:
                    found = k
                    break
            if found is not None:
                imap[i] = found
                j = found + 1

DIAC = re.compile(r'[\u064B-\u0652\u0670\u0640]')
PUNCT_ONLY = re.compile(r'^[\s.,،؛:؟?!…«»"()\-–—]+$')

def strip_d(s):
    return DIAC.sub('', s)

# Extract per-scene words with continuous original timestamps
scenes_raw = []
offset = 0
for sc, spk in zip(script['scenes'], spoken_list):
    words = []
    for m in re.finditer(r'\S+', spk):
        a = offset + m.start()
        b = offset + m.end()
        t0 = t1 = None
        for idx in range(a, b):
            k = imap[idx]
            if k is None:
                continue
            ch = full_text[idx]
            if not PUNCT_ONLY.match(ch) and not DIAC.match(ch):
                if t0 is None:
                    t0 = float(c_st[k])
                t1 = float(c_en[k])
        words.append({'raw': m.group(0), 't0': t0, 't1': t1})
    # Fill any missing timestamps by smooth interpolation inside the scene
    for i, w in enumerate(words):
        if w['t0'] is None or w['t1'] is None:
            prev_t = next((words[q]['t1'] for q in range(i - 1, -1, -1) if words[q]['t1'] is not None), 0.0)
            next_t = next((words[q]['t0'] for q in range(i + 1, len(words)) if words[q]['t0'] is not None), prev_t + 0.25)
            w['t0'] = prev_t
            w['t1'] = max(prev_t + 0.08, next_t)
        elif w['t1'] <= w['t0']:
            w['t1'] = w['t0'] + 0.08
    cap_words = [x for x in sc['text'].split() if x]
    same = len(cap_words) == len(words)
    for k, w in enumerate(words):
        w['w'] = cap_words[k] if same else strip_d(w['raw'])
    scenes_raw.append({
        'id': sc['id'], 'ch': sc['ch'], 'text': sc['text'],
        'words': words, 't0': words[0]['t0'], 't1': words[-1]['t1']
    })
    offset += len(spk) + 2

# Trim leading/trailing silence outside first/last speech gently (keep breathing room)
win_s = max(1, int(0.02 * SR))
hop_s = max(1, int(0.01 * SR))
rms_thresh = 10 ** (SILENCE_THRESH_DB / 20.0)

def rms_at(i0, i1):
    i0 = max(0, i0); i1 = min(len(audio), i1)
    if i1 <= i0:
        return 0.0
    seg = audio[i0:i1]
    return float(np.sqrt(np.mean(seg * seg)))

def snap_zero(idx, search=240):
    a = max(1, idx - search); b = min(len(audio) - 1, idx + search)
    seg = audio[a:b]
    if len(seg) < 2:
        return idx
    zc = np.where(np.diff(np.signbit(seg)))[0]
    if len(zc) == 0:
        return a + int(np.argmin(np.abs(seg)))
    best = zc[np.argmin(np.abs((a + zc) - idx))]
    return int(a + best)

# Build list of long, truly silent intervals to tighten (NEVER cutting speech energy!)
cuts = []
all_rms_blocks = []
for s in range(0, len(audio) - win_s, hop_s):
    r = rms_at(s, s + win_s)
    all_rms_blocks.append((s, r))

in_sil = False
sil_start = 0
sil_ranges = []
for s, r in all_rms_blocks:
    if r < rms_thresh:
        if not in_sil:
            in_sil = True
            sil_start = s
    else:
        if in_sil:
            in_sil = False
            sil_ranges.append((sil_start, s))
if in_sil:
    sil_ranges.append((sil_start, len(audio)))

first_speech_idx = max(0, int((scenes_raw[0]['t0'] - 0.12) * SR))
last_speech_idx = min(len(audio), int((scenes_raw[-1]['t1'] + 0.25) * SR))
first_speech_idx = snap_zero(first_speech_idx)
last_speech_idx = snap_zero(last_speech_idx)

for a, b in sil_ranges:
    if b <= first_speech_idx or a >= last_speech_idx:
        continue
    a = max(a, first_speech_idx)
    b = min(b, last_speech_idx)
    dur_s = (b - a) / SR
    if dur_s > GAP_MAX:
        keep_half = int((GAP_KEEP / 2) * SR)
        c0 = snap_zero(a + keep_half)
        c1 = snap_zero(b - keep_half)
        if c1 > c0 + int(0.08 * SR):
            cuts.append((c0, c1))

# Assemble seamless output with raised-cosine crossfades (zero clicks!)
xf = int(XFADE_SEC * SR)
segments = []
time_map_cuts = []  # (orig_start_sample, orig_end_sample) removed relative to first_speech_idx
pos = first_speech_idx
for c0, c1 in cuts:
    segments.append(audio[pos:c0])
    time_map_cuts.append([c0, c1, 0])
    pos = c1
segments.append(audio[pos:last_speech_idx])

out_buf = segments[0].copy()
for i_seg, seg in enumerate(segments[1:]):
    n = min(xf, len(out_buf) // 4, len(seg) // 4)
    time_map_cuts[i_seg][2] = n
    if n > 0:
        t_x = np.linspace(0, np.pi, n, dtype=np.float32)
        fade_out = 0.5 * (1.0 + np.cos(t_x))
        fade_in = 0.5 * (1.0 - np.cos(t_x))
        blended = out_buf[-n:] * fade_out + seg[:n] * fade_in
        out_buf = np.concatenate([out_buf[:-n], blended, seg[n:]])
    else:
        out_buf = np.concatenate([out_buf, seg])

# Gentle edge fades so lead/tail transition is velvet smooth
fi = min(int(0.03 * SR), len(out_buf) // 8)
fo = min(int(0.08 * SR), len(out_buf) // 8)
if fi:
    out_buf[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)
if fo:
    out_buf[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)

def map_time(orig_t):
    s = orig_t * SR
    if s < first_speech_idx:
        return LEAD
    removed = 0.0
    for c0, c1, n_ov in time_map_cuts:
        if s >= c1:
            removed += (c1 - c0) + n_ov
        elif s > c0:
            removed += (s - c0)
    return LEAD + max(0.0, (s - first_speech_idx - removed) / SR)

lead_pad = np.zeros(int(LEAD * SR), dtype=np.float32)
tail_pad = np.zeros(int(TAIL * SR), dtype=np.float32)
voice_end = LEAD + len(out_buf) / SR
voice = np.concatenate([lead_pad, out_buf, tail_pad])

# Remap scene & word timings cleanly
scenes_out = []
chapters_out = []
prev_ch = None
for sc in scenes_raw:
    ws = [{'w': w['w'], 't0': round(map_time(w['t0']), 3), 't1': round(map_time(w['t1']), 3)} for w in sc['words']]
    t0 = ws[0]['t0']
    t1 = ws[-1]['t1']
    if sc['ch'] != prev_ch:
        c = chap[sc['ch']]
        chapters_out.append({'id': sc['ch'], 'title': c['title'], 'sub': c['sub'], 't0': round(max(0.0, t0 - 0.35), 3)})
        prev_ch = sc['ch']
    scenes_out.append({'id': sc['id'], 'ch': sc['ch'], 't0': round(t0, 3), 't1': round(t1, 3), 'text': sc['text'], 'words': ws})

out_wav = os.path.join(here, 'voice.wav')
sf.write(out_wav, voice, SR, subtype='PCM_24')
dur = len(voice) / SR
timing = {
    'take': take,
    'dur': round(dur, 3),
    'voiceEnd': round(voice_end, 3),
    'chapters': chapters_out,
    'scenes': scenes_out,
}
json.dump(timing, open(os.path.join(here, 'timing.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# Automated audio QA
trimmed_s = sum((c1 - c0 + n_ov) for c0, c1, n_ov in time_map_cuts) / SR
peak = float(np.max(np.abs(out_buf)))
rms = float(np.sqrt(np.mean(out_buf * out_buf)))
gaps = [(scenes_out[i]['id'], scenes_out[i + 1]['id'], round(scenes_out[i + 1]['t0'] - scenes_out[i]['t1'], 2))
        for i in range(len(scenes_out) - 1)]
max_gap = max(gaps, key=lambda x: x[2]) if gaps else ('-', '-', 0)
zero_words = sum(1 for sc in scenes_out for w in sc['words'] if w['t1'] - w['t0'] < 0.02)
print(f'SEAMLESS VOICE READY: voice={voice_end:.2f}s film={dur:.2f}s ({dur/60:.2f} min)')
print(f'  edits={len(cuts)} (trimmed {trimmed_s:.2f}s dead air with 25ms crossfades)')
print(f'  peak={20*np.log10(peak+1e-9):.1f} dBFS  rms={20*np.log10(rms+1e-9):.1f} dBFS  max_scene_gap={max_gap}  zero_dur_words={zero_words}')
