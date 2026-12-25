"""Cut a whole narration (the owner's recording converted to Nasser's voice) into scenes, with word timings.

    python3 scripts/align-recording.py <video> <take-folder>

Reads  public/voiceover/<video>/<take>/_full.mp3  (one continuous narration of the whole script)
Writes public/voiceover/<video>/<take>/<scene>.mp3 + <scene>.json  ({durationMs, words[]}, same format as
scripts/voiceover.mjs), so every composition plays it with synced captions.

How: Whisper (large-v3) gives word start/end times; the script words are matched to the heard words
in order (difflib), so a word said slightly differently still gets its time from its neighbours.
Caption text always comes from the script (the owner's words), never from the recogniser.
"""

import difflib
import json
import pathlib
import re
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel

video, take = sys.argv[1], sys.argv[2]
REFINE = "--refine" in sys.argv  # end each scene at real silence, not at Whisper's (often early) word end: lesson 34
folder = pathlib.Path("public/voiceover", video, take)
audio = folder / "_full.mp3"
script = json.loads(pathlib.Path("src/videos", video, "script.json").read_text())
if "--speaker" in sys.argv:  # a film with characters: this take holds one character's lines only
    who = sys.argv[sys.argv.index("--speaker") + 1]
    script["scenes"] = [s for s in script["scenes"] if s.get("speaker") == who]

DIAC = re.compile(r"[ً-ْٰـ]")
PUNCT = re.compile(r"[^\w\s]", re.UNICODE)


def norm(w: str) -> str:
    w = PUNCT.sub("", DIAC.sub("", w))
    w = re.sub("[إأآا]", "ا", w)
    return w.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي").strip()


scenes = [[w for w in s["text"].split() if norm(w)] for s in script["scenes"]]
ref = [norm(w) for sc in scenes for w in sc]

pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(audio), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
model = WhisperModel("large-v3", device="cpu", compute_type="int8")
pcm16 = np.frombuffer(pcm, dtype=np.float32)
segments, _ = model.transcribe(pcm16, language="ar", beam_size=5, word_timestamps=True, condition_on_previous_text=False)
hyp = [(norm(w.word), w.start, w.end) for seg in segments for w in (seg.words or []) if norm(w.word)]

# Map every script word to a heard word (or interpolate between known neighbours).
times: list[tuple[float, float] | None] = [None] * len(ref)
for op, a0, a1, b0, b1 in difflib.SequenceMatcher(a=ref, b=[h[0] for h in hyp], autojunk=False).get_opcodes():
    if op in ("equal", "replace") and b1 > b0:
        for k in range(a0, a1):
            j = min(b0 + (k - a0) * (b1 - b0) // max(1, a1 - a0), b1 - 1)
            times[k] = (hyp[j][1], hyp[j][2])
known = [i for i, t in enumerate(times) if t]
if not known:
    sys.exit("Whisper heard nothing usable")
for i, t in enumerate(times):
    if t is None:
        prev = max((k for k in known if k < i), default=None)
        nxt = min((k for k in known if k > i), default=None)
        s0 = times[prev][1] if prev is not None else times[nxt][0] - 0.3
        e0 = times[nxt][0] if nxt is not None else s0 + 0.4
        times[i] = (s0, max(s0 + 0.08, e0))

db = np.array([10 * np.log10(np.mean(np.square(pcm16[i:i + 160])) + 1e-12) for i in range(0, len(pcm16) - 160, 160)])  # 10 ms frames
def silence_after(t: float, limit: float) -> float:
    """First 80 ms of quiet after t (cut 60 ms into it), or the quietest moment before the next scene."""
    quiet, i0, i1 = db.max() - 42, int(t * 100), min(int(limit * 100), len(db))
    for i in range(i0, i1 - 8):
        if (db[i:i + 8] < quiet).all():
            return i / 100 + 0.06
    return (i0 + int(np.argmin(db[i0:i1]))) / 100 if i1 > i0 else limit


# Cut per scene: from just before its first word to just after its last word (never into the next scene).
k = 0
starts = []
for sc in scenes:
    starts.append((k, k + len(sc)))
    k += len(sc)
for n, (sc, (a, b)) in enumerate(zip(script["scenes"], starts)):
    first, last = times[a][0], times[b - 1][1]
    prev_end = times[starts[n - 1][1] - 1][1] if n else 0.0
    next_start = times[starts[n + 1][0]][0] if n + 1 < len(starts) else last + 0.3
    cut0 = max(prev_end, first - 0.07, 0.0)
    cut1 = min(next_start, last + 0.16)
    if REFINE:
        # Whisper's next word can start early too (it covered the end of «ريال»): look up to 0.45 s past it for the real pause
        cut1 = min(silence_after(last, min(next_start + 0.45, len(db) / 100) if n + 1 < len(starts) else len(db) / 100), len(db) / 100)
        last = max(last, cut1 - 0.1)
        times[b - 1] = (times[b - 1][0], cut1)   # the next scene starts after this cut
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(audio), "-ss", f"{cut0:.3f}", "-to", f"{cut1:.3f}",
                    "-af", "afade=t=in:d=0.02,areverse,afade=t=in:d=0.04,areverse", "-c:a", "libmp3lame", "-b:a", "192k",
                    str(folder / f"{sc['id']}.mp3")], check=True)
    words = [{"text": w, "startMs": max(0, round((times[a + i][0] - cut0) * 1000)), "endMs": max(60, round((min(times[a + i][1], last) - cut0) * 1000))}
             for i, w in enumerate(scenes[n])]
    (folder / f"{sc['id']}.json").write_text(json.dumps({"mode": "recording", "durationMs": round((last - cut0) * 1000 + 60), "words": words}, ensure_ascii=False, indent=2))
    print(f"✓ {sc['id']}: {(last - cut0):.1f}s, {len(words)} words")
