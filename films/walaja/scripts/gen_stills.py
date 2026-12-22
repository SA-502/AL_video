#!/usr/bin/env python3
"""Parallel cinematic still generator (gemini-nano-banana-3). batch: [{id,prompt,refs:[...]}] -> stills/<id>.png"""
import json, sys, os, time, argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from google import genai
from google.genai import types
ap=argparse.ArgumentParser(); ap.add_argument("--batch"); ap.add_argument("--out",default="films/walaja/stills"); ap.add_argument("--c",type=int,default=4); a=ap.parse_args()
Path(a.out).mkdir(parents=True,exist_ok=True)
cl=genai.Client(http_options=types.HttpOptions(timeout=240_000))
def one(j):
    o=Path(a.out)/f"{j['id']}.png"
    if o.exists(): return j['id'],"skip"
    parts=[types.Part.from_bytes(data=Path(r).read_bytes(),mime_type="image/jpeg") for r in j.get("refs",[])]
    parts.append(types.Part.from_text(text=j["prompt"]+" Cinematic 16:9 film still, photorealistic, anamorphic, no text, no watermark."))
    for t in range(3):
        try:
            r=cl.models.generate_content(model="gemini-nano-banana-3",contents=parts,config=types.GenerateContentConfig(response_modalities=["IMAGE"],image_config=types.ImageConfig(aspect_ratio="16:9")))
            for p in r.candidates[0].content.parts:
                if p.inline_data: o.write_bytes(p.inline_data.data); return j['id'],"ok"
        except Exception as e: err=str(e)[:150]; time.sleep(3)
    return j['id'],"FAIL "+err
with ThreadPoolExecutor(a.c) as ex:
    for r in ex.map(one,json.load(open(a.batch))): print(*r,flush=True)
