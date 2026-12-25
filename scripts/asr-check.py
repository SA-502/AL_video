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


all_scenes = script["scenes"]

model = WhisperModel("large-v3", device="cpu", compute_type="int8")
print(f"# Pronunciation check (Whisper large-v3): {video}\n")
print("Each row is a place where the recogniser heard something different from the script.")
print("Diacritics and alef/ya/ta-marbuta spellings are ignored. **REAL** = a consonant changed (a word said wrong).")
print("cosmetic = same letters once spaces, alef, hamza and number spelling are ignored (not a pronunciation error).")
print("Whisper cannot hear a missing shadda: the owner's ear is the final check for shadda.\n")
for take in takes:
    # "take:speaker" = this take holds one character's lines only (a film with several voices)
    take, _, who = take.partition(":")
    raw_tokens = [w for s in all_scenes if not who or s.get("speaker") == who for w in s["text"].split() if norm(w)]
    ref_words = [norm(w) for w in raw_tokens]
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
    # Target words (voice-bench): what was heard for each, plus a clip of every target in a row
    # (targets.mp3), so the owner can judge shadda / vowels by ear in under a minute.
    targets = [norm(t["word"]) for t in script.get("targets", [])]
    if targets:
        ref2hyp = {}
        for op, a0, a1, b0, b1 in sm.get_opcodes():
            for k in range(a0, a1):
                ref2hyp[k] = min(b0 + (k - a0), max(b0, b1 - 1)) if b1 > b0 else None
        clips = []
        print("| target | heard | expected reading (judge by ear) |")
        print("|---|---|---|")
        # match each target by its WRITTEN form (with shadda), so «ركّب» and «ركب» stay two targets
        written = [PUNCT.sub("", t) for t in raw_tokens]
        used = set()
        for t in script["targets"]:
            k = next((i for i, w in enumerate(written) if w == PUNCT.sub("", t["word"]) and i not in used), None)
            if k is None:
                print(f"| {t['word']} | (not in script) | {t['expect']} |")
                continue
            used.add(k)
            h = ref2hyp.get(k)
            heard = hyp_words[h] if h is not None and h < len(hyp_words) else "—"
            print(f"| {t['word']} | {heard} | {t['expect']} |")
            if h is not None and h < len(hyp):
                clips.append(max(0.0, hyp[h][1] - 0.45))
        print()
        if clips:
            out = audio.parent / "targets.mp3"
            parts = []
            for i, t0 in enumerate(clips):
                part = audio.parent / f"_t{i:02d}.wav"
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t0:.2f}", "-t", "1.9", "-i", str(audio),
                                "-af", "afade=t=in:d=0.05,afade=t=out:st=1.75:d=0.15,apad=pad_dur=0.5", "-ar", "44100", "-ac", "1", str(part)], check=True)
                parts.append(part)
            lst = audio.parent / "_t.txt"
            lst.write_text("".join(f"file '{p.resolve()}'\n" for p in parts))
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst), "-c:a", "libmp3lame", "-b:a", "128k", str(out)], check=True)
            for p in parts + [lst]:
                p.unlink()
    print("| time | script | heard | kind |")
    print("|---|---|---|---|")
    for r in sorted(rows, key=lambda r: r[3] != "**REAL**"):
        print(f"| {r[0]} | {r[1]} | {r[2]} | {r[3]} |")
    print()
