#!/usr/bin/env python3
"""
Parallel batch & single video generator for Battle of Walaja using Gemini Omni 1.2 Flash
(gemini-omni-1.2-flash) via official google-genai SDK Interactions API + Files API.
Supports reference images (--image / ref_images), starting frames (first_frame),
two-frame transitions (first_frame + last_frame), configurable resolution (720p/1080p),
automatic retry with sanitized error logging, and strict audio-stripping option.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import mimetypes
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import urllib.parse
from google import genai
from google.genai import types, errors

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)

FFMPEG_BIN = "/home/antigravity/bin/ffmpeg" if os.path.exists("/home/antigravity/bin/ffmpeg") else "ffmpeg"


def sanitize_error(err) -> str:
    s = str(err)
    key = os.environ.get("GEMINI_API_KEY", "")
    if key and len(key) >= 8:
        s = s.replace(key, "[REDACTED_KEY]")
    s = re.sub(r"AQ\.[0-9A-Za-z_\-]{20,}", "[REDACTED_KEY]", s)
    s = re.sub(r"AIza[0-9A-Za-z_\-]{30,}", "[REDACTED_KEY]", s)
    s = re.sub(r"([?&](?:key|api_key|access_token)=)[^&\s\"'<>()]+", r"\1[REDACTED]", s)
    return re.sub(r"\s+", " ", s).strip()[:450]


def strip_query_params(url: str) -> str:
    if not url:
        return ""
    p = urllib.parse.urlparse(url)
    return urllib.parse.urlunparse(p._replace(query=""))


def normalize_file_uri(uri: str) -> str:
    m = re.search(r"files/([a-zA-Z0-9]+)", uri or "")
    if m:
        return f"https://generativelanguage.googleapis.com/files/{m.group(1)}"
    return strip_query_params(uri)


_UPLOAD_CACHE: dict[str, tuple[str, str]] = {}


def upload_and_wait(path_str: str) -> tuple[str, str]:
    abs_p = str(Path(path_str).resolve())
    if abs_p in _UPLOAD_CACHE:
        return _UPLOAD_CACHE[abs_p]

    ext = Path(abs_p).suffix.lower()
    mime = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".mp4": "video/mp4"}.get(
        ext, mimetypes.guess_type(abs_p)[0] or "application/octet-stream"
    )
    client = genai.Client(http_options=types.HttpOptions(timeout=300_000))
    f_obj = client.files.upload(file=abs_p, config=types.UploadFileConfig(display_name=Path(abs_p).name, mime_type=mime))
    t0 = time.time()
    while time.time() - t0 < 300:
        cur = client.files.get(name=f_obj.name)
        st = cur.state.name if hasattr(cur.state, "name") else str(cur.state)
        if "ACTIVE" in st:
            res = (normalize_file_uri(cur.uri), cur.mime_type or mime)
            _UPLOAD_CACHE[abs_p] = res
            return res
        if "FAILED" in st:
            raise RuntimeError(f"Upload FAILED for {Path(abs_p).name}")
        time.sleep(2.5)
    raise TimeoutError(f"Timed out waiting for uploaded file {Path(abs_p).name}")


def generate_one(job: dict, default_res: str = "1080p", timeout_s: int = 720, strip_out_audio: bool = True) -> dict:
    shot_id = job["id"]
    out_path = Path(job["output"])
    if out_path.exists() and out_path.stat().st_size > 50_000 and not job.get("overwrite", False):
        print(f"[SKIP] {shot_id} already exists ({out_path.stat().st_size // 1024} KB)")
        return {"id": shot_id, "status": "SKIPPED", "output": str(out_path)}

    input_parts = []
    first_frame = job.get("first_frame")
    last_frame = job.get("last_frame")
    ref_images = job.get("ref_images") or []

    if first_frame:
        u1, m1 = upload_and_wait(first_frame)
        input_parts.append({"type": "image", "uri": u1, "mime_type": m1})
    if last_frame:
        if not first_frame:
            raise ValueError(f"{shot_id}: last_frame requires first_frame")
        u2, m2 = upload_and_wait(last_frame)
        input_parts.append({"type": "image", "uri": u2, "mime_type": m2})
    for r_img in ref_images:
        ur, mr = upload_and_wait(r_img)
        input_parts.append({"type": "image", "uri": ur, "mime_type": mr})

    prompt_text = job["prompt"].strip()
    if first_frame and last_frame and "starting frame" not in prompt_text.lower():
        prompt_text += " Use the first image as the starting frame and the second image as the final frame."
    elif first_frame and "starting frame" not in prompt_text.lower():
        ref_word = "the first image" if ref_images else "this image"
        prompt_text += f" Use {ref_word} as the starting frame."

    input_parts.append({"type": "text", "text": prompt_text})

    dur = job.get("duration", 8)
    dur_str = f"{int(dur)}s"
    res = job.get("resolution", default_res)

    video_cfg = {
        "type": "video",
        "aspect_ratio": "16:9",
        "duration": dur_str,
        "resolution": res,
        "delivery": "uri",
    }

    last_err = None
    for attempt in range(1, 3):
        t0 = time.time()
        try:
            print(f"[START] {shot_id} ({res}, {dur_str}, attempt {attempt})...")
            client = genai.Client(http_options=types.HttpOptions(timeout=timeout_s * 1000))
            ix = client.interactions.create(
                model="gemini-omni-1.2-flash",
                input=input_parts,
                response_format=video_cfg,
            )
            ov = ix.output_video
            if not ov or not ov.uri:
                raise RuntimeError("No output_video URI in response")
            video_bytes = client.files.download(file=ov.uri)
            out_path.parent.mkdir(parents=True, exist_ok=True)

            if strip_out_audio:
                raw_tmp = out_path.with_suffix(".raw_with_audio.mp4")
                raw_tmp.write_bytes(video_bytes)
                subprocess.run(
                    [FFMPEG_BIN, "-y", "-i", str(raw_tmp), "-c:v", "copy", "-an", str(out_path)],
                    check=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                raw_tmp.unlink(missing_ok=True)
            else:
                out_path.write_bytes(video_bytes)

            dt = time.time() - t0
            print(f"[DONE]  {shot_id} -> {out_path.name} ({out_path.stat().st_size // 1024} KB) in {dt:.1f}s")
            return {"id": shot_id, "status": "SUCCESS", "output": str(out_path), "seconds": round(dt, 1), "interaction_id": ix.id}
        except Exception as e:
            last_err = sanitize_error(e)
            print(f"[WARN]  {shot_id} attempt {attempt} failed after {time.time()-t0:.1f}s: {last_err}", file=sys.stderr)
            if attempt == 1 and res == "1080p" and "timeout" in last_err.lower():
                print(f"[RETRY] {shot_id} retrying once with fresh connection...", file=sys.stderr)
            time.sleep(3)

    return {"id": shot_id, "status": "FAILED", "error": last_err}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--batch", required=True, help="JSON array of shot jobs")
    ap.add_argument("--concurrency", type=int, default=5)
    ap.add_argument("--resolution", default="1080p")
    ap.add_argument("--timeout", type=int, default=720)
    ap.add_argument("--only", help="Comma-separated shot IDs to run")
    args = ap.parse_args()

    jobs = json.loads(Path(args.batch).read_text(encoding="utf-8"))
    if args.only:
        wanted = {s.strip() for s in args.only.split(",") if s.strip()}
        jobs = [j for j in jobs if j["id"] in wanted]

    # Pre-upload unique reference/frame images sequentially first so threads share cached File API URIs!
    unique_imgs = []
    for j in jobs:
        for k in ("first_frame", "last_frame"):
            if j.get(k) and j[k] not in unique_imgs:
                unique_imgs.append(j[k])
        for r in j.get("ref_images") or []:
            if r not in unique_imgs:
                unique_imgs.append(r)

    print(f"Pre-uploading {len(unique_imgs)} reference/keyframe images to Files API...")
    for img_p in unique_imgs:
        upload_and_wait(img_p)

    print(f"Dispatching {len(jobs)} Omni 1.2 Flash video jobs with concurrency={args.concurrency}...")
    results = []
    with ThreadPoolExecutor(max_workers=args.concurrency) as pool:
        futs = {pool.submit(generate_one, j, args.resolution, args.timeout, True): j for j in jobs}
        for fut in as_completed(futs):
            results.append(fut.result())

    ok = sum(1 for r in results if r["status"] in ("SUCCESS", "SKIPPED"))
    fail = sum(1 for r in results if r["status"] == "FAILED")
    print(f"\nBatch summary: {ok}/{len(results)} ready, {fail} failed.")
    if fail > 0:
        for r in results:
            if r["status"] == "FAILED":
                print(f"  FAILED {r['id']}: {r.get('error')}")
        sys.exit(1)


if __name__ == "__main__":
    main()
