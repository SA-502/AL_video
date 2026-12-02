"""Pronunciation check: transcribe a narration take with Whisper and compare it word by word to the script.

    python3 scripts/asr-check.py solar-blackout brian-v2 charlie-v3 > reports/asr-check.md

A word the recogniser hears differently from the script is a word the voice probably said wrong
(wrong vowel, missing shadda that changes the word, swallowed letter, dialect switch).
Whisper writes Arabic without diacritics, so the comparison ignores them; a shadda error shows up
when it changes what the word sounds like (e.g. «كمّلت» heard as «كملت» is fine, heard as «كمالت» is not).
Runs on GitHub (needs the model download): Make video → task "asr-check".
"""

import difflib
import json
import pathlib
import re
import subprocess
import sys

import numpy as np

from faster_whisper import WhisperModel

video = sys.argv[1]
takes = sys.argv[2:]
script = json.loads(pathlib.Path("src/videos", video, "script.json").read_text())

DIAC = re.compile(r"[ً-ْٰـ]")
PUNCT = re.compile(r"[^\w\s]", re.UNICODE)


def norm(w: str) -> str:
    w = DIAC.sub("", w)
    w = PUNCT.sub("", w)
    w = re.sub("[إأآا]", "ا", w)
    w = w.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return w.strip()


# Cosmetic vs real (owner 2026-12-02: «نوصل لنسبة أخطاء صفرية»). A difference is COSMETIC only when the
# letters are the same once we drop spaces, alef and hamza, and spell numbers as words:
#   «راسل مهندس» = «راس المهندس», «هياكل مايلة» = «هياك المايلة», «جا» = «جاء», «خمس وعشرين» = «25».
# Anything that changes a consonant («العرض»/«العرف», «يثبت»/«يفبت», «كذا»/«كده») stays a REAL error.
NUMBERS = {"10": "عشره", "25": "خمسوعشرين", "60": "ستين", "1": "واحد", "2": "اثنين", "3": "ثلاثه"}


def skeleton(words: list[str]) -> str:
    joined = "".join(NUMBERS.get(w, w) for w in words)
    return re.sub("[اءأإآ]", "", joined)


ref_words = [norm(w) for s in script["scenes"] for w in s["text"].split()]
ref_words = [w for w in ref_words if w]

model = WhisperModel("large-v3", device="cpu", compute_type="int8")
print(f"# Pronunciation check (Whisper large-v3): {video}\n")
print("Each row is a place where the recogniser heard something different from the script.")
print("Diacritics and alef/ya/ta-marbuta spellings are ignored. **REAL** = a consonant changed (a word said wrong).")
print("cosmetic = same letters once spaces, alef, hamza and number spelling are ignored (not a pronunciation error).")
print("Whisper cannot hear a missing shadda: the owner's ear is the final check for shadda.\n")
for take in takes:
    audio = pathlib.Path("public/voiceover", video, take, "_full.mp3")
    if not audio.exists():
        print(f"## {take}\n\n(no _full.mp3)\n")
        continue
    # decode with ffmpeg (avoids PyAV version issues)
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(audio), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
    samples = np.frombuffer(pcm, dtype=np.float32)
    segments, _ = model.transcribe(samples, language="ar", beam_size=5, word_timestamps=True, vad_filter=False, condition_on_previous_text=False)
    hyp = []
    for seg in segments:
        for w in seg.words or []:
            n = norm(w.word)
            if n:
                hyp.append((n, w.start))
    hyp_words = [h[0] for h in hyp]
    sm = difflib.SequenceMatcher(a=ref_words, b=hyp_words, autojunk=False)
    rows = []
    errors = 0
    real = 0
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        if op == "equal":
            continue
        errors += max(a1 - a0, b1 - b0)
        t = hyp[b0][1] if b0 < len(hyp) else (hyp[-1][1] if hyp else 0)
        cosmetic = skeleton(ref_words[a0:a1]) == skeleton(hyp_words[b0:b1])
        if not cosmetic:
            real += max(a1 - a0, b1 - b0)
        rows.append((f"{int(t // 60)}:{t % 60:04.1f}", " ".join(ref_words[a0:a1]) or "—", " ".join(hyp_words[b0:b1]) or "—", "cosmetic" if cosmetic else "**REAL**"))
    wer = errors / max(1, len(ref_words))
    # Jeem check (owner 2026-12-02: «الجيم تصير g مثل المصري»): every script word with ج,
    # was it heard with ج? A hard Egyptian g is usually written ق / ك / غ by the recogniser.
    jeem_total = sum(1 for w in ref_words if "ج" in w)
    jeem_bad = []
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        if op == "equal":
            continue
        for k in range(a0, a1):
            if "ج" in ref_words[k]:
                heard = " ".join(hyp_words[b0:b1])
                if "ج" not in heard:
                    jeem_bad.append(f"{ref_words[k]} → {heard or '—'}")
    print(f"## {take}\n")
    print(f"**REAL errors: {real}** (target 0) · all differences: {errors} · word error rate: {wer:.1%} · script words: {len(ref_words)}\n")
    print(f"Jeem (ج) words heard with ج: **{jeem_total - len(jeem_bad)}/{jeem_total}**" + (f" · lost: {'، '.join(jeem_bad)}" if jeem_bad else "") + "\n")
    print("| time | script | heard | kind |")
    print("|---|---|---|---|")
    for r in sorted(rows, key=lambda r: r[3] != "**REAL**"):
        print(f"| {r[0]} | {r[1]} | {r[2]} | {r[3]} |")
    print()
