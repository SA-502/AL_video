#!/usr/bin/env python3
"""
Generate synced Arabic SRT (.ar.srt) and clean cinema-grade RTL ASS (.ass) subtitles
from films/walaja/timing.json.
Uses single-run RTL lines (no mid-line ASS override tags that break FriBidi run ordering)
with clean Cairo Bold typography, subtle speaker attribution, and natural phrase pacing.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TIMING_PATH = ROOT / "timing.json"
OUT_SRT = ROOT / "walaja-cinema-v1.ar.srt"
OUT_ASS = ROOT / "subtitles.ass"

SPEAKER_LABELS = {
    "persian_gen": "الأندرزغر",
    "hazar_mard": "هَزار مَرد",
    "ambush_cmd": "قائد الكمين",
}


def fmt_srt_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    ms = int(round((sec - int(sec)) * 1000))
    if ms >= 1000:
        s += 1
        ms -= 1000
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def fmt_ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    cs = int(round((sec - int(sec)) * 100))
    if cs >= 100:
        s += 1
        cs -= 100
    return f"{h:d}:{m:02d}:{s:02d}.{cs:02d}"


def chunk_words(words: list[dict], max_words: int = 7, max_chars: int = 44) -> list[list[dict]]:
    """Split a beat's words into crisp, natural single-line Arabic subtitle phrases."""
    chunks = []
    cur = []
    cur_len = 0
    for w in words:
        txt = w["word"].strip()
        if not txt:
            continue
        add_len = len(txt) + (1 if cur else 0)
        gap = (w["start"] - cur[-1]["end"]) if cur else 0.0
        ends_punct = bool(cur and re.search(r"[،؟!.\u061f…:]$", cur[-1]["word"]))
        should_split = (
            cur
            and (
                len(cur) >= max_words
                or (cur_len + add_len > max_chars)
                or (ends_punct and len(cur) >= 3)
                or (gap > 0.35 and len(cur) >= 3)
            )
        )
        if should_split:
            chunks.append(cur)
            cur = []
            cur_len = 0
            add_len = len(txt)
        cur.append(w)
        cur_len += add_len
    if cur:
        if len(cur) == 1 and chunks and len(chunks[-1]) >= 4:
            moved = chunks[-1].pop()
            cur.insert(0, moved)
        chunks.append(cur)
    return chunks


def build():
    timing = json.load(open(TIMING_PATH, encoding="utf-8"))
    srt_entries = []
    ass_events = []

    idx = 1
    for beat in timing["beats"]:
        speaker = beat.get("speaker", "nar")
        words = beat.get("words") or []
        if not words:
            continue
        chunks = chunk_words(words)
        is_char = speaker != "nar"
        style_name = "Dialogue" if is_char else "Narrator"
        speaker_name = SPEAKER_LABELS.get(speaker, "")

        for ci, ch in enumerate(chunks):
            c_start = float(ch[0]["start"])
            c_end = float(ch[-1]["end"])
            if ci + 1 < len(chunks):
                nxt_start = float(chunks[ci + 1][0]["start"])
                if 0 < nxt_start - c_end < 0.25:
                    c_end = nxt_start - 0.02
            else:
                c_end = max(c_end, float(beat["end"]))

            plain_line = " ".join(w["word"].strip() for w in ch)
            if ci == 0 and speaker_name:
                display_line = f"{speaker_name}: {plain_line}"
            else:
                display_line = plain_line

            srt_entries.append((idx, c_start, c_end, display_line))
            idx += 1

            # Single-run RTL string with RLE (U+202B) + RLM (U+200F) so FriBidi keeps exact RTL punctuation & word order
            ass_line = f"\u202b\u200f{display_line}\u200f\u202c"
            ass_events.append((c_start, c_end, style_name, ass_line))

    with open(OUT_SRT, "w", encoding="utf-8") as f:
        for i, st, en, txt in srt_entries:
            f.write(f"{i}\n{fmt_srt_time(st)} --> {fmt_srt_time(en)}\n{txt}\n\n")

    # Note: ASS colours are &HAABBGGRR
    # Narrator: crisp warm ivory &H00F0F7FC, deep obsidian outline &H00080A0E, soft shadow
    # Dialogue: warm cinematic gold &H006FD2FF, deep obsidian outline
    ass_header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes
LayoutResX: 1920
LayoutResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Narrator,Cairo,52,&H00F2F7FC,&H0049C2F5,&H00090B10,&H8805070A,-1,0,0,0,100,100,0,0,1,3.2,2.2,2,120,120,58,1
Style: Dialogue,Cairo,54,&H0075D4FF,&H0038B8FF,&H00090B10,&H8805070A,-1,0,0,0,100,100,0,0,1,3.4,2.4,2,120,120,58,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    with open(OUT_ASS, "w", encoding="utf-8") as f:
        f.write(ass_header)
        for st, en, sty, txt in ass_events:
            f.write(f"Dialogue: 0,{fmt_ass_time(st)},{fmt_ass_time(en)},{sty},,0,0,0,,{{\\fad(90,90)}}{txt}\n")

    print(f"Wrote {OUT_SRT} ({len(srt_entries)} cues) and {OUT_ASS} ({len(ass_events)} events)")


if __name__ == "__main__":
    build()
