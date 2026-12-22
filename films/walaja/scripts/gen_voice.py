#!/usr/bin/env python3
"""
Synthesizes the multi-speaker Arabic dramatic voice track for Battle of Walaja
using Gemini 3.8 Flash TTS (custom Voice Design ar-001 voices), performs
seamless raised-cosine pause tightening at 48 kHz, and runs Gemini Transcribe 1
word-level timestamp alignment + pronunciation verification.

Strictly reads GEMINI_API_KEY from environment without ever logging secrets.
"""

import base64
import difflib
import io
import json
import os
import re
import sys
import time
from pathlib import Path

import numpy as np
import scipy.signal
import soundfile as sf
from google import genai
from google.genai import errors

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)

ROOT = Path(__file__).resolve().parents[3]
SCRIPT_PATH = ROOT / "src" / "videos" / "walaja" / "script.json"
AUDIO_DIR = ROOT / "films" / "walaja" / "audio"
QA_DIR = ROOT / "films" / "walaja" / "qa"

TARGET_SR = 48000


def sanitize_err(e: Exception) -> str:
    s = str(e)
    key = os.environ.get("GEMINI_API_KEY", "")
    if key and len(key) >= 8:
        s = s.replace(key, "[REDACTED]")
    s = re.sub(r"AQ\.[0-9A-Za-z_\-]{20,}", "[REDACTED]", s)
    s = re.sub(r"AIza[0-9A-Za-z_\-]{30,}", "[REDACTED]", s)
    return s[:400]


def decode_wav_to_48k(b64_data: str) -> np.ndarray:
    raw_bytes = base64.b64decode(b64_data)
    samples, sr = sf.read(io.BytesIO(raw_bytes), dtype="float32")
    if samples.ndim > 1:
        samples = samples.mean(axis=1)
    if sr != TARGET_SR:
        g = int(np.gcd(sr, TARGET_SR))
        samples = scipy.signal.resample_poly(samples, TARGET_SR // g, sr // g).astype(np.float32)
    return samples


def snap_zero_crossing(audio: np.ndarray, idx: int, window: int = 240) -> int:
    lo = max(1, idx - window)
    hi = min(len(audio) - 1, idx + window)
    if hi <= lo:
        return idx
    seg = audio[lo:hi]
    zc = np.where(np.signbit(seg[:-1]) != np.signbit(seg[1:]))[0]
    if len(zc) == 0:
        return lo + int(np.argmin(np.abs(seg)))
    best = zc[np.argmin(np.abs((lo + zc) - idx))]
    return int(lo + best)


def crossfade_concat(a: np.ndarray, b: np.ndarray, fade_ms: float = 25.0) -> np.ndarray:
    fade_n = int(TARGET_SR * fade_ms / 1000.0)
    if len(a) < fade_n or len(b) < fade_n or fade_n <= 0:
        return np.concatenate([a, b])
    t = np.linspace(0.0, np.pi / 2.0, fade_n, dtype=np.float32)
    w_out = np.cos(t) ** 2
    w_in = np.sin(t) ** 2
    overlap = a[-fade_n:] * w_out + b[:fade_n] * w_in
    return np.concatenate([a[:-fade_n], overlap, b[fade_n:]])


def tighten_silences(
    audio: np.ndarray,
    thresh_db: float = -42.0,
    max_pause_s: float = 0.40,
    target_pause_s: float = 0.22,
    fade_ms: float = 25.0,
) -> tuple[np.ndarray, int, float]:
    """Trims only genuine dead-air valleys longer than max_pause_s down to target_pause_s with 25ms raised-cosine crossfades."""
    win = int(0.020 * TARGET_SR)  # 20ms RMS frames
    hop = int(0.010 * TARGET_SR)  # 10ms hop
    thresh = 10.0 ** (thresh_db / 20.0)

    n_frames = max(1, (len(audio) - win) // hop + 1)
    silent = np.zeros(n_frames, dtype=bool)
    for i in range(n_frames):
        chunk = audio[i * hop : i * hop + win]
        rms = float(np.sqrt(np.mean(chunk * chunk) + 1e-12))
        silent[i] = rms < thresh

    # Trim leading/trailing dead air gently (keep 120ms breath)
    non_silent_idx = np.where(~silent)[0]
    if len(non_silent_idx) == 0:
        return audio, 0, 0.0

    lead_sample = max(0, non_silent_idx[0] * hop - int(0.12 * TARGET_SR))
    tail_sample = min(len(audio), (non_silent_idx[-1] + 1) * hop + win + int(0.16 * TARGET_SR))
    audio = audio[lead_sample:tail_sample]

    # Recompute silence runs inside speech
    n_frames = max(1, (len(audio) - win) // hop + 1)
    silent = np.zeros(n_frames, dtype=bool)
    for i in range(n_frames):
        chunk = audio[i * hop : i * hop + win]
        rms = float(np.sqrt(np.mean(chunk * chunk) + 1e-12))
        silent[i] = rms < thresh

    min_frames = int(max_pause_s / 0.010)
    keep_half = int((target_pause_s * 0.5) * TARGET_SR)

    runs = []
    i = 0
    while i < n_frames:
        if silent[i]:
            j = i
            while j < n_frames and silent[j]:
                j += 1
            if (j - i) >= min_frames and i > 2 and j < n_frames - 2:
                s_idx = snap_zero_crossing(audio, i * hop + keep_half)
                e_idx = snap_zero_crossing(audio, j * hop - keep_half)
                if e_idx > s_idx + int(0.05 * TARGET_SR):
                    runs.append((s_idx, e_idx))
            i = j
        else:
            i += 1

    if not runs:
        return audio, 0, 0.0

    pieces = []
    cursor = 0
    removed_samples = 0
    for s_idx, e_idx in runs:
        seg = audio[cursor:s_idx]
        pieces.append(seg)
        removed_samples += e_idx - s_idx
        cursor = e_idx
    pieces.append(audio[cursor:])

    out = pieces[0]
    for p in pieces[1:]:
        out = crossfade_concat(out, p, fade_ms=fade_ms)

    return out, len(runs), removed_samples / TARGET_SR


def synth_block(client: genai.Client, beats: list[dict], voices_cfg: dict) -> np.ndarray:
    speakers_used = []
    for b in beats:
        sp = b["speaker"]
        if sp not in speakers_used:
            speakers_used.append(sp)

    content_items = []
    for b in beats:
        sp = b["speaker"]
        style = b.get("style") or voices_cfg[sp]["default_style"]
        text_to_speak = b.get("speak") or b["text"]
        meta = {"type": "speech_metadata", "style": style}
        if len(speakers_used) > 1:
            meta["speaker"] = sp
        content_items.append(
            {
                "type": "text",
                "text": text_to_speak,
                "annotations": [meta],
            }
        )

    if len(speakers_used) == 1:
        sp = speakers_used[0]
        speech_cfg = [{"voice": voices_cfg[sp]["voice_id"]}]
    else:
        speech_cfg = {
            "speakers": [
                {"speaker": sp, "voice": voices_cfg[sp]["voice_id"]}
                for sp in speakers_used
            ]
        }

    ix = client.interactions.create(
        model="gemini-3.8-flash-tts",
        input=[{"type": "user_input", "content": content_items}],
        response_format={"type": "audio"},
        generation_config={"speech_config": speech_cfg},
    )
    if not ix.output_audio or not ix.output_audio.data:
        raise RuntimeError("No output_audio returned by gemini-3.8-flash-tts")
    return decode_wav_to_48k(ix.output_audio.data)


def parse_offset_sec(val) -> float:
    if val is None:
        return 0.0
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).strip().lower()
    if s.endswith("s"):
        s = s[:-1]
    try:
        return float(s)
    except ValueError:
        return 0.0


def norm_ar(word: str) -> str:
    w = re.sub(r"[\u064B-\u065F\u0670\u0640]", "", word)
    w = re.sub(r"[^\w\u0600-\u06FF]", "", w)
    w = re.sub(r"[أإآٱ]", "ا", w)
    w = w.replace("ى", "ي").replace("ة", "ه")
    return w.strip()


def transcribe_and_align(client: genai.Client, wav_path: Path, beats: list[dict]) -> dict:
    from google.genai import types
    print(f"Uploading {wav_path.name} to Files API for Gemini Transcribe 1 word-level alignment...")
    f_obj = client.files.upload(
        file=str(wav_path),
        config=types.UploadFileConfig(mime_type="audio/wav", display_name=wav_path.name),
    )
    actual_mime = "audio/wav"
    while True:
        st = client.files.get(name=f_obj.name)
        st_name = st.state.name if hasattr(st.state, "name") else str(st.state)
        if getattr(st, "mime_type", None):
            actual_mime = st.mime_type
        if "ACTIVE" in st_name:
            break
        if "FAILED" in st_name:
            raise RuntimeError("Audio file processing failed on Files API")
        time.sleep(2)

    custom_vocab = [
        "الولجة",
        "الأندرزغر",
        "بهمن جاذويه",
        "خالد بن الوليد",
        "سويد بن مقرن",
        "بسر بن أبي رهم",
        "هزار مرد",
        "أردشير",
        "المدائن",
        "ذات السلاسل",
        "المذار",
        "أليس",
        "الحيرة",
        "كاناي",
        "الفرات",
    ]

    ix = client.interactions.create(
        model="gemini-transcribe-1",
        input=[{"type": "audio", "uri": f_obj.uri, "mime_type": actual_mime}],
        generation_config={
            "transcription_config": {
                "mode": {
                    "type": "verbatim",
                    "timestamp_granularities": ["word"],
                    "diarization_mode": "speaker",
                },
                "custom_vocabulary": custom_vocab,
                "language_codes": ["ar"],
            }
        },
    )

    words = []
    full_transcript_parts = []
    for step in ix.steps or []:
        if getattr(step, "type", "") != "model_output":
            continue
        for item in getattr(step, "content", []) or []:
            if getattr(item, "type", "") == "text":
                if getattr(item, "text", None):
                    full_transcript_parts.append(item.text)
                for ann in getattr(item, "annotations", []) or []:
                    ann_type = getattr(ann, "type", None) or (ann.get("type") if isinstance(ann, dict) else None)
                    if ann_type == "word_info":
                        w_txt = getattr(ann, "text", None) if not isinstance(ann, dict) else ann.get("text")
                        s_off = getattr(ann, "start_offset", None) if not isinstance(ann, dict) else ann.get("start_offset")
                        e_off = getattr(ann, "end_offset", None) if not isinstance(ann, dict) else ann.get("end_offset")
                        spk = getattr(ann, "speaker", None) if not isinstance(ann, dict) else ann.get("speaker")
                        if w_txt:
                            words.append(
                                {
                                    "word": w_txt,
                                    "norm": norm_ar(w_txt),
                                    "start": round(parse_offset_sec(s_off), 3),
                                    "end": round(parse_offset_sec(e_off), 3),
                                    "speaker": spk,
                                }
                            )

    transcript_text = " ".join(full_transcript_parts).strip()
    print(f"Transcribed {len(words)} timestamped words!")
    return {"transcript": transcript_text, "words": words}


def align_beats_to_words(beats: list[dict], asr_words: list[dict], total_dur: float) -> list[dict]:
    """Sequence-matches script beat words to ASR timestamped words to get exact beat & subtitle timings."""
    script_tokens = []
    beat_token_ranges = []
    for b in beats:
        raw_words = [w for w in re.split(r"\s+", b["text"].strip()) if norm_ar(w)]
        start_i = len(script_tokens)
        for rw in raw_words:
            script_tokens.append({"raw": rw, "norm": norm_ar(rw), "beat_id": b["id"]})
        end_i = len(script_tokens)
        beat_token_ranges.append((b, start_i, end_i))

    a_norms = [t["norm"] for t in script_tokens]
    b_norms = [w["norm"] for w in asr_words]

    matcher = difflib.SequenceMatcher(None, a_norms, b_norms, autojunk=False)
    token_to_asr = [None] * len(script_tokens)
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                token_to_asr[i1 + k] = j1 + k
        elif tag == "replace" and (i2 - i1) > 0 and (j2 - j1) > 0:
            for k in range(i2 - i1):
                mapped = j1 + min(j2 - j1 - 1, int(k * (j2 - j1) / max(1, i2 - i1)))
                token_to_asr[i1 + k] = mapped

    # Interpolate any unmapped token indices smoothly
    last_known = 0
    for idx in range(len(token_to_asr)):
        if token_to_asr[idx] is not None:
            last_known = token_to_asr[idx]
        else:
            token_to_asr[idx] = last_known

    aligned_beats = []
    mismatches = []
    for idx_b, (b, s_tok, e_tok) in enumerate(beat_token_ranges):
        if not asr_words or e_tok <= s_tok:
            t0 = total_dur * idx_b / len(beats)
            t1 = total_dur * (idx_b + 1) / len(beats)
            beat_words = []
        else:
            j_start = token_to_asr[s_tok]
            j_end = token_to_asr[e_tok - 1]
            j_end = max(j_start, min(len(asr_words) - 1, j_end))
            t0 = asr_words[j_start]["start"]
            t1 = max(t0 + 0.4, asr_words[j_end]["end"])
            beat_words = []
            for ti in range(s_tok, e_tok):
                ji = min(len(asr_words) - 1, max(0, token_to_asr[ti]))
                aw = asr_words[ji]
                sim = difflib.SequenceMatcher(None, script_tokens[ti]["norm"], aw["norm"]).ratio()
                if sim < 0.60:
                    mismatches.append(
                        {
                            "beat_id": b["id"],
                            "expected": script_tokens[ti]["raw"],
                            "heard": aw["word"],
                            "t": aw["start"],
                            "similarity": round(sim, 2),
                        }
                    )
                beat_words.append(
                    {
                        "word": script_tokens[ti]["raw"],
                        "start": aw["start"],
                        "end": max(aw["start"] + 0.08, aw["end"]),
                    }
                )

        aligned_beats.append(
            {
                **b,
                "start": round(float(t0), 3),
                "end": round(float(t1), 3),
                "duration": round(float(t1 - t0), 3),
                "words": beat_words,
            }
        )

    return aligned_beats, mismatches


def apply_atempo(wav_in: Path, wav_out: Path, speed: float = 1.09) -> np.ndarray:
    import subprocess
    ffmpeg_bin = "/home/antigravity/bin/ffmpeg" if os.path.exists("/home/antigravity/bin/ffmpeg") else "ffmpeg"
    subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-i",
            str(wav_in),
            "-af",
            f"atempo={speed:.3f}",
            "-ar",
            str(TARGET_SR),
            "-ac",
            "1",
            "-c:a",
            "pcm_s24le",
            str(wav_out),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    samples, _ = sf.read(str(wav_out), dtype="float32")
    return samples


def main():
    reuse_existing = "--reuse-existing" in sys.argv
    force_per_act = "--per-act" in sys.argv
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    QA_DIR.mkdir(parents=True, exist_ok=True)

    script = json.loads(SCRIPT_PATH.read_text(encoding="utf-8"))
    beats = script["beats"]
    voices_cfg = script["voices"]

    client = genai.Client(http_options={"api_version": "v1beta", "timeout": 600_000})
    master_wav = AUDIO_DIR / "voice_master_48k.wav"
    unpaced_wav = AUDIO_DIR / "voice_unpaced_48k.wav"

    mode_used = "continuous_act_blocks" if force_per_act else "single_take_4_speakers"
    total_cuts = 0
    total_removed_s = 0.0

    if reuse_existing and master_wav.exists() and master_wav.stat().st_size > 100_000:
        print(f"Reusing existing synthesized audio {master_wav.name} and applying 320ms->160ms tightening + 1.09x cinema tempo...")
        existing, sr = sf.read(str(master_wav), dtype="float32")
        if existing.ndim > 1:
            existing = existing.mean(axis=1)
        sf.write(str(unpaced_wav), existing, TARGET_SR, subtype="PCM_24")
        t_seg, total_cuts, total_removed_s = tighten_silences(existing, thresh_db=-42.0, max_pause_s=0.32, target_pause_s=0.16, fade_ms=25.0)
        lead_in = np.zeros(int(0.40 * TARGET_SR), dtype=np.float32)
        tail_out = np.zeros(int(1.10 * TARGET_SR), dtype=np.float32)
        combined = np.concatenate([lead_in, t_seg, tail_out])
        tmp_tight = AUDIO_DIR / "voice_tight_tmp.wav"
        sf.write(str(tmp_tight), combined, TARGET_SR, subtype="PCM_24")
        master = apply_atempo(tmp_tight, master_wav, speed=1.09)
        tmp_tight.unlink(missing_ok=True)
        peak = float(np.max(np.abs(master)) + 1e-9)
        master = (master * (0.85 / peak)).astype(np.float32)
        sf.write(str(master_wav), master, TARGET_SR, subtype="PCM_24")
        total_dur = len(master) / TARGET_SR
        print(f"Paced & tightened {master_wav.name}: {total_dur:.2f}s ({total_dur/60:.2f} min)")
    else:
        act_segments = []
        if not force_per_act:
            try:
                print("Attempting 1-take full multi-speaker synthesis (4 voices in one call)...")
                full_raw = synth_block(client, beats, voices_cfg)
                sf.write(str(unpaced_wav), full_raw, TARGET_SR, subtype="PCM_24")
                act_segments.append(("full", full_raw))
                print(f"1-take 4-speaker synthesis SUCCEEDED! Raw duration: {len(full_raw)/TARGET_SR:.2f}s")
            except Exception as e:
                print(f"4-speaker single call info: {sanitize_err(e)}")
                force_per_act = True

        if force_per_act:
            print("Synthesizing 6 continuous Act dialogue blocks (<= 2 speakers per Act, locked Voice Design IDs)...")
            mode_used = "continuous_act_blocks"
            acts = sorted({b["act"] for b in beats})
            for act_num in acts:
                act_beats = [b for b in beats if b["act"] == act_num]
                t0 = time.time()
                seg = synth_block(client, act_beats, voices_cfg)
                sf.write(str(AUDIO_DIR / f"act_{act_num:02d}_raw.wav"), seg, TARGET_SR, subtype="PCM_24")
                print(f"  Act {act_num} ({len(act_beats)} beats) -> {len(seg)/TARGET_SR:.2f}s in {time.time()-t0:.1f}s")
                act_segments.append((f"act_{act_num:02d}", seg))

        tight_blocks = []
        breath_pad = np.zeros(int(0.22 * TARGET_SR), dtype=np.float32)
        for idx, (name, seg) in enumerate(act_segments):
            t_seg, n_cuts, rem_s = tighten_silences(seg, thresh_db=-42.0, max_pause_s=0.32, target_pause_s=0.16, fade_ms=25.0)
            total_cuts += n_cuts
            total_removed_s += rem_s
            if idx > 0:
                t_seg = np.concatenate([breath_pad, t_seg])
            tight_blocks.append(t_seg)

        lead_in = np.zeros(int(0.40 * TARGET_SR), dtype=np.float32)
        tail_out = np.zeros(int(1.10 * TARGET_SR), dtype=np.float32)
        master = tight_blocks[0]
        for blk in tight_blocks[1:]:
            master = crossfade_concat(master, blk, fade_ms=25.0)
        master = np.concatenate([lead_in, master, tail_out])

        tmp_tight = AUDIO_DIR / "voice_tight_tmp.wav"
        sf.write(str(tmp_tight), master, TARGET_SR, subtype="PCM_24")
        master = apply_atempo(tmp_tight, master_wav, speed=1.09)
        tmp_tight.unlink(missing_ok=True)
        peak = float(np.max(np.abs(master)) + 1e-9)
        master = (master * (0.85 / peak)).astype(np.float32)
        sf.write(str(master_wav), master, TARGET_SR, subtype="PCM_24")
        total_dur = len(master) / TARGET_SR
        print(f"Saved {master_wav} ({total_dur:.2f}s, tightened {total_cuts} pauses removing {total_removed_s:.2f}s)")

    # 3. Transcribe with Gemini Transcribe 1 for word timestamps & pronunciation audit
    asr = transcribe_and_align(client, master_wav, beats)
    aligned_beats, mismatches = align_beats_to_words(beats, asr["words"], total_dur)

    timing_out = {
        "mode": mode_used,
        "sample_rate": TARGET_SR,
        "total_duration": round(total_dur, 3),
        "pauses_tightened": total_cuts,
        "seconds_removed": round(total_removed_s, 3),
        "transcript": asr["transcript"],
        "asr_word_count": len(asr["words"]),
        "mismatch_count": len(mismatches),
        "mismatches": mismatches,
        "beats": aligned_beats,
    }

    timing_path = ROOT / "films" / "walaja" / "timing.json"
    timing_path.write_text(json.dumps(timing_out, ensure_ascii=False, indent=2), encoding="utf-8")
    (QA_DIR / "asr_audit.json").write_text(
        json.dumps(
            {
                "mode": mode_used,
                "duration_sec": round(total_dur, 3),
                "transcript": asr["transcript"],
                "mismatch_count": len(mismatches),
                "mismatches": mismatches,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Wrote {timing_path} — ASR mismatches (<0.60 similarity): {len(mismatches)}")
    for m in mismatches[:15]:
        print(f"  [Check] {m['beat_id']} @ {m['t']}s: expected='{m['expected']}' vs heard='{m['heard']}' (sim={m['similarity']})")


if __name__ == "__main__":
    main()
