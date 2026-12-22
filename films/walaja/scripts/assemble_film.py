#!/usr/bin/env python3
"""
Parallel 1920x1080 @ 24fps Cinema Film Assembler for 'Battle of Walaja' (معركة الولجة).
- 58 tightly-paced cinematic shots (avg ~5.0s/shot) synced to timing.json beats
- Sub-pixel smooth cubic-eased camera motion (dolly, pan, crane, battle handheld shake)
- Auto letterbox-bar removal (e.g. w07_eyes)
- Procedural 24fps atmospheric overlays: drifting dust motes, rising fire embers,
  torch flicker, night mist, impact light flashes, anamorphic vignette & color grading
- Studio Arabic title card, 6 upper-right act slates, epilogue card, and clean RTL subtitles
- Muxed with -14 LUFS zero-music foley + narration master (mix_master_48k.wav)
"""
import json
import math
import os
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path
import numpy as np
from PIL import Image

W, H = 1920, 1080
FPS = 24
ROOT = Path(__file__).resolve().parents[1]
STILLS_DIR = ROOT / "stills"
OVERLAYS_DIR = ROOT / "overlays"
TIMING_PATH = ROOT / "timing.json"
AUDIO_MASTER = ROOT / "audio/mix_master_48k.wav"
ASS_PATH = ROOT / "subtitles.ass"
FONTS_DIR = ROOT / "fonts"
PARTS_DIR = ROOT / "tmp_parts"
OUT_MP4 = ROOT / "walaja-cinema-v1.mp4"
FFMPEG_BIN = "/home/antigravity/bin/ffmpeg" if os.path.exists("/home/antigravity/bin/ffmpeg") else "ffmpeg"
FFPROBE_BIN = "/home/antigravity/bin/ffprobe" if os.path.exists("/home/antigravity/bin/ffprobe") else "ffprobe"


def get_audio_duration(path: Path) -> float:
    out = subprocess.check_output(
        [FFPROBE_BIN, "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        text=True,
    ).strip()
    return float(out)


def build_shot_plan(timing: dict, total_dur: float) -> list[dict]:
    """
    Build a 58-shot cinematic storyboard aligned to timing.json beats.
    Each shot specifies:
      img: filename in stills/
      t0, t1: exact timeline seconds
      z0, z1: zoom scale (>=1.0, where 1.0 fits full frame; >1.0 zooms in)
      x0, x1: normalized crop focus X (0.0=left, 0.5=center, 1.0=right)
      y0, y1: normalized crop focus Y (0.0=top, 0.5=center, 1.0=bottom)
      fx: 'dust' | 'embers' | 'mist' | 'battle' | 'heat' | 'sunset' | 'calm'
      grade: 'dawn' | 'torch' | 'dusk' | 'night' | 'battle' | 'harsh' | 'sunset' | 'neutral'
      shake: float (0.0 = locked/smooth, 1.0..2.5 = handheld combat tremor)
      trans: 'cut' | 'dissolve' | 'flash' (transition INTO this shot)
    """
    b = {x["id"]: x for x in timing["beats"]}

    def split_beat(bid, specs, end_override=None):
        """Split beat duration proportionally among shot specs with weights."""
        st = float(b[bid]["start"])
        en = float(end_override) if end_override is not None else float(b[bid]["end"])
        tot_w = sum(s.get("w", 1.0) for s in specs)
        out = []
        cur = st
        for i, s in enumerate(specs):
            d = (en - st) * (s.get("w", 1.0) / tot_w)
            nxt = en if i == len(specs) - 1 else cur + d
            item = dict(s)
            item["t0"] = cur
            item["t1"] = nxt
            item["beat"] = bid
            out.append(item)
            cur = nxt
        return out

    # Chain beats contiguously from 0.0 to total_dur (closing tiny inter-beat gaps cleanly)
    beats_list = timing["beats"]
    beat_bounds = {}
    for i, bt in enumerate(beats_list):
        t0 = 0.0 if i == 0 else float(beats_list[i - 1]["end"])
        t1 = total_dur if i == len(beats_list) - 1 else float(bt["end"])
        beat_bounds[bt["id"]] = (t0, t1)

    def make(bid, specs):
        st, en = beat_bounds[bid]
        tot_w = sum(s.get("w", 1.0) for s in specs)
        out = []
        cur = st
        for i, s in enumerate(specs):
            d = (en - st) * (s.get("w", 1.0) / tot_w)
            nxt = en if i == len(specs) - 1 else cur + d
            item = {
                "img": s["img"],
                "t0": cur,
                "t1": nxt,
                "z0": s.get("z0", 1.04),
                "z1": s.get("z1", 1.16),
                "x0": s.get("x0", 0.5),
                "x1": s.get("x1", 0.5),
                "y0": s.get("y0", 0.5),
                "y1": s.get("y1", 0.5),
                "fx": s.get("fx", "dust"),
                "grade": s.get("grade", "dawn"),
                "shake": s.get("shake", 0.0),
                "trans": s.get("trans", "cut"),
                "beat": bid,
            }
            out.append(item)
            cur = nxt
        return out

    shots = []
    # ACT 1: الفخ الإمبراطوري
    shots += make("b01_hook", [
        {"w": 1.15, "img": "w01_army_wide.jpg", "z0": 1.02, "z1": 1.14, "x0": 0.42, "x1": 0.58, "y0": 0.48, "y1": 0.46, "fx": "dust", "grade": "dawn", "trans": "dissolve"},
        {"w": 0.85, "img": "ref_00_style.jpg", "z0": 1.08, "z1": 1.22, "x0": 0.48, "x1": 0.54, "y0": 0.45, "y1": 0.42, "fx": "dust", "grade": "dawn", "trans": "cut"},
    ])
    shots += make("b02_ctesiphon", [
        {"w": 1.0, "img": "w02_throne.jpg", "z0": 1.02, "z1": 1.16, "x0": 0.50, "x1": 0.50, "y0": 0.52, "y1": 0.48, "fx": "embers", "grade": "torch", "trans": "dissolve"},
        {"w": 1.0, "img": "w02_throne.jpg", "z0": 1.32, "z1": 1.50, "x0": 0.50, "x1": 0.50, "y0": 0.54, "y1": 0.50, "fx": "embers", "grade": "torch", "trans": "cut"},
    ])
    shots += make("b03_two_armies", [
        {"w": 1.0, "img": "w03_camp.jpg", "z0": 1.04, "z1": 1.15, "x0": 0.35, "x1": 0.65, "y0": 0.52, "y1": 0.48, "fx": "embers", "grade": "dusk", "trans": "dissolve"},
        {"w": 1.0, "img": "w04_bahman_reinforcements.jpg", "z0": 1.04, "z1": 1.18, "x0": 0.45, "x1": 0.58, "y0": 0.48, "y1": 0.45, "fx": "dust", "grade": "dusk", "trans": "cut"},
    ])
    shots += make("b04_andarzaghar_boast", [
        {"w": 1.1, "img": "ref_02_andarzaghar.jpg", "z0": 1.05, "z1": 1.22, "x0": 0.50, "x1": 0.50, "y0": 0.38, "y1": 0.32, "fx": "embers", "grade": "torch", "trans": "cut"},
        {"w": 0.9, "img": "w03_camp.jpg", "z0": 1.24, "z1": 1.12, "x0": 0.72, "x1": 0.52, "y0": 0.55, "y1": 0.48, "fx": "embers", "grade": "dusk", "trans": "cut"},
    ])

    # ACT 2: سباق الزمن وسرّ الليل
    shots += make("b05_khalid_march", [
        {"w": 1.05, "img": "w05_night_march.jpg", "z0": 1.03, "z1": 1.16, "x0": 0.58, "x1": 0.42, "y0": 0.54, "y1": 0.48, "fx": "mist", "grade": "night", "trans": "dissolve"},
        {"w": 0.95, "img": "w05_night_march.jpg", "z0": 1.28, "z1": 1.44, "x0": 0.48, "x1": 0.36, "y0": 0.58, "y1": 0.52, "fx": "mist", "grade": "night", "shake": 0.5, "trans": "cut"},
    ])
    shots += make("b06_war_map_ridges", [
        {"w": 0.95, "img": "ref_04_wartable.jpg", "z0": 1.04, "z1": 1.18, "x0": 0.45, "x1": 0.55, "y0": 0.52, "y1": 0.48, "fx": "embers", "grade": "torch", "trans": "dissolve"},
        {"w": 1.15, "img": "w06_war_map_hands.jpg", "z0": 1.04, "z1": 1.22, "x0": 0.56, "x1": 0.48, "y0": 0.46, "y1": 0.50, "fx": "embers", "grade": "torch", "trans": "cut"},
        {"w": 0.85, "img": "ref_05_ridges.jpg", "z0": 1.05, "z1": 1.18, "x0": 0.38, "x1": 0.62, "y0": 0.48, "y1": 0.48, "fx": "mist", "grade": "dusk", "trans": "dissolve"},
    ])
    shots += make("b07_night_plan", [
        {"w": 1.0, "img": "w07_eyes.jpg", "z0": 1.06, "z1": 1.24, "x0": 0.50, "x1": 0.50, "y0": 0.50, "y1": 0.48, "fx": "mist", "grade": "night", "trans": "cut"},
        {"w": 1.0, "img": "w08_ambush.jpg", "z0": 1.04, "z1": 1.16, "x0": 0.25, "x1": 0.58, "y0": 0.58, "y1": 0.52, "fx": "mist", "grade": "night", "trans": "cut"},
    ])
    shots += make("b08_ambush_whisper", [
        {"w": 1.0, "img": "w08_ambush.jpg", "z0": 1.22, "z1": 1.38, "x0": 0.28, "x1": 0.45, "y0": 0.66, "y1": 0.56, "fx": "mist", "grade": "night", "trans": "cut"},
        {"w": 0.9, "img": "w07_eyes.jpg", "z0": 1.20, "z1": 1.34, "x0": 0.50, "x1": 0.50, "y0": 0.48, "y1": 0.48, "fx": "mist", "grade": "night", "trans": "cut"},
    ])

    # ACT 3: مبارزة الرجل بألف رجل
    shots += make("b09_dawn_array", [
        {"w": 1.0, "img": "w09_persian_array.jpg", "z0": 1.03, "z1": 1.15, "x0": 0.32, "x1": 0.68, "y0": 0.55, "y1": 0.48, "fx": "dust", "grade": "dawn", "trans": "dissolve"},
        {"w": 1.0, "img": "w01_army_wide.jpg", "z0": 1.18, "z1": 1.32, "x0": 0.68, "x1": 0.48, "y0": 0.54, "y1": 0.46, "fx": "dust", "grade": "dawn", "trans": "cut"},
        {"w": 0.9, "img": "w09_persian_array.jpg", "z0": 1.28, "z1": 1.44, "x0": 0.50, "x1": 0.50, "y0": 0.72, "y1": 0.64, "fx": "dust", "grade": "dawn", "trans": "cut"},
    ])
    shots += make("b10_hazar_steps_out", [
        {"w": 1.0, "img": "ref_03_hazar.jpg", "z0": 1.04, "z1": 1.18, "x0": 0.50, "x1": 0.50, "y0": 0.62, "y1": 0.36, "fx": "dust", "grade": "dawn", "trans": "cut"},
        {"w": 1.0, "img": "ref_03_hazar.jpg", "z0": 1.24, "z1": 1.40, "x0": 0.50, "x1": 0.50, "y0": 0.38, "y1": 0.32, "fx": "dust", "grade": "battle", "trans": "cut"},
    ])
    shots += make("b11_hazar_challenge", [
        {"w": 1.1, "img": "ref_03_hazar.jpg", "z0": 1.35, "z1": 1.54, "x0": 0.50, "x1": 0.50, "y0": 0.34, "y1": 0.28, "fx": "dust", "grade": "battle", "shake": 0.7, "trans": "cut"},
        {"w": 0.8, "img": "w09_persian_array.jpg", "z0": 1.12, "z1": 1.24, "x0": 0.50, "x1": 0.50, "y0": 0.45, "y1": 0.40, "fx": "dust", "grade": "dawn", "trans": "cut"},
    ])
    shots += make("b12_khalid_rides_out", [
        {"w": 0.95, "img": "ref_01_khalid.jpg", "z0": 1.05, "z1": 1.20, "x0": 0.50, "x1": 0.50, "y0": 0.44, "y1": 0.38, "fx": "dust", "grade": "dawn", "trans": "dissolve"},
        {"w": 1.15, "img": "w11_khalid_rides_out.jpg", "z0": 1.03, "z1": 1.18, "x0": 0.62, "x1": 0.44, "y0": 0.50, "y1": 0.46, "fx": "dust", "grade": "dawn", "trans": "cut"},
    ])
    shots += make("b13_duel_strike", [
        {"w": 0.9, "img": "w13_duel.jpg", "z0": 1.04, "z1": 1.24, "x0": 0.50, "x1": 0.50, "y0": 0.48, "y1": 0.44, "fx": "battle", "grade": "battle", "shake": 1.6, "trans": "flash"},
        {"w": 0.75, "img": "w13_duel.jpg", "z0": 1.36, "z1": 1.54, "x0": 0.50, "x1": 0.52, "y0": 0.42, "y1": 0.40, "fx": "battle", "grade": "battle", "shake": 2.2, "trans": "flash"},
        {"w": 1.05, "img": "w12_duel_victory.jpg", "z0": 1.04, "z1": 1.18, "x0": 0.44, "x1": 0.56, "y0": 0.52, "y1": 0.48, "fx": "dust", "grade": "battle", "trans": "cut"},
    ])

    # ACT 4: السندان والتراجع الخادع
    shots += make("b14_general_clash", [
        {"w": 1.0, "img": "w14_melee.jpg", "z0": 1.03, "z1": 1.18, "x0": 0.38, "x1": 0.62, "y0": 0.52, "y1": 0.48, "fx": "battle", "grade": "battle", "shake": 1.8, "trans": "cut"},
        {"w": 1.0, "img": "w14_melee.jpg", "z0": 1.32, "z1": 1.48, "x0": 0.54, "x1": 0.42, "y0": 0.52, "y1": 0.48, "fx": "battle", "grade": "battle", "shake": 2.2, "trans": "cut"},
        {"w": 1.0, "img": "ref_00_style.jpg", "z0": 1.18, "z1": 1.05, "x0": 0.55, "x1": 0.45, "y0": 0.46, "y1": 0.50, "fx": "battle", "grade": "battle", "shake": 1.5, "trans": "cut"},
    ])
    shots += make("b15_feigned_retreat", [
        {"w": 1.0, "img": "w15_retreat.jpg", "z0": 1.03, "z1": 1.16, "x0": 0.32, "x1": 0.68, "y0": 0.54, "y1": 0.50, "fx": "dust", "grade": "battle", "shake": 0.9, "trans": "cut"},
        {"w": 1.0, "img": "w15_retreat.jpg", "z0": 1.28, "z1": 1.42, "x0": 0.62, "x1": 0.78, "y0": 0.66, "y1": 0.60, "fx": "dust", "grade": "battle", "shake": 1.1, "trans": "cut"},
        {"w": 0.9, "img": "ref_05_ridges.jpg", "z0": 1.06, "z1": 1.22, "x0": 0.50, "x1": 0.50, "y0": 0.50, "y1": 0.44, "fx": "dust", "grade": "dawn", "trans": "cut"},
    ])
    shots += make("b16_andarzaghar_trap", [
        {"w": 1.0, "img": "ref_02_andarzaghar.jpg", "z0": 1.14, "z1": 1.34, "x0": 0.50, "x1": 0.50, "y0": 0.36, "y1": 0.30, "fx": "dust", "grade": "battle", "shake": 0.8, "trans": "cut"},
        {"w": 0.8, "img": "w04_bahman_reinforcements.jpg", "z0": 1.16, "z1": 1.30, "x0": 0.68, "x1": 0.55, "y0": 0.56, "y1": 0.50, "fx": "battle", "grade": "battle", "shake": 1.0, "trans": "cut"},
    ])
    shots += make("b17_crescent_pocket", [
        {"w": 1.0, "img": "w15_retreat.jpg", "z0": 1.24, "z1": 1.06, "x0": 0.36, "x1": 0.50, "y0": 0.46, "y1": 0.48, "fx": "dust", "grade": "battle", "trans": "cut"},
        {"w": 1.0, "img": "w08_ambush.jpg", "z0": 1.05, "z1": 1.22, "x0": 0.45, "x1": 0.55, "y0": 0.52, "y1": 0.44, "fx": "dust", "grade": "dawn", "trans": "cut"},
    ])

    # ACT 5: إطباق الكماشة المزدوجة
    shots += make("b18_sword_signal", [
        {"w": 0.70, "img": "w07_eyes.jpg", "z0": 1.14, "z1": 1.34, "x0": 0.50, "x1": 0.50, "y0": 0.50, "y1": 0.48, "fx": "dust", "grade": "dawn", "trans": "cut"},
        {"w": 1.30, "img": "w17_sword_raised.jpg", "z0": 1.03, "z1": 1.24, "x0": 0.50, "x1": 0.52, "y0": 0.56, "y1": 0.36, "fx": "battle", "grade": "dawn", "trans": "flash"},
    ])
    shots += make("b19_ambush_charge_cry", [
        {"w": 1.0, "img": "w18_erupt.jpg", "z0": 1.06, "z1": 1.28, "x0": 0.45, "x1": 0.55, "y0": 0.56, "y1": 0.48, "fx": "battle", "grade": "battle", "shake": 2.2, "trans": "flash"},
    ])
    shots += make("b20_double_pincer", [
        {"w": 0.95, "img": "w18_erupt.jpg", "z0": 1.26, "z1": 1.42, "x0": 0.24, "x1": 0.44, "y0": 0.62, "y1": 0.56, "fx": "battle", "grade": "battle", "shake": 2.4, "trans": "cut"},
        {"w": 0.95, "img": "w18_erupt.jpg", "z0": 1.26, "z1": 1.42, "x0": 0.80, "x1": 0.58, "y0": 0.56, "y1": 0.50, "fx": "battle", "grade": "battle", "shake": 2.4, "trans": "cut"},
        {"w": 1.15, "img": "w20_encircle.jpg", "z0": 1.04, "z1": 1.22, "x0": 0.50, "x1": 0.50, "y0": 0.54, "y1": 0.48, "fx": "battle", "grade": "battle", "shake": 1.4, "trans": "cut"},
    ])
    shots += make("b21_total_encirclement", [
        {"w": 1.0, "img": "w20_encircle.jpg", "z0": 1.32, "z1": 1.04, "x0": 0.50, "x1": 0.50, "y0": 0.56, "y1": 0.48, "fx": "battle", "grade": "battle", "shake": 1.0, "trans": "cut"},
        {"w": 1.1, "img": "w21_panic.jpg", "z0": 1.04, "z1": 1.24, "x0": 0.48, "x1": 0.52, "y0": 0.50, "y1": 0.44, "fx": "battle", "grade": "battle", "shake": 2.0, "trans": "cut"},
        {"w": 0.9, "img": "w21_panic.jpg", "z0": 1.32, "z1": 1.46, "x0": 0.50, "x1": 0.50, "y0": 0.42, "y1": 0.36, "fx": "battle", "grade": "battle", "shake": 1.8, "trans": "cut"},
    ])
    shots += make("b22_andarzaghar_flight", [
        {"w": 1.05, "img": "w22_flee.jpg", "z0": 1.04, "z1": 1.18, "x0": 0.36, "x1": 0.62, "y0": 0.46, "y1": 0.44, "fx": "heat", "grade": "harsh", "shake": 0.9, "trans": "dissolve"},
        {"w": 0.95, "img": "w22_flee.jpg", "z0": 1.26, "z1": 1.08, "x0": 0.56, "x1": 0.46, "y0": 0.38, "y1": 0.48, "fx": "heat", "grade": "harsh", "trans": "cut"},
    ])

    # ACT 6: الإرث العسكري الخالد
    shots += make("b23_road_to_hira", [
        {"w": 1.1, "img": "w23_sunset.jpg", "z0": 1.03, "z1": 1.16, "x0": 0.36, "x1": 0.58, "y0": 0.48, "y1": 0.44, "fx": "sunset", "grade": "sunset", "trans": "dissolve"},
        {"w": 0.9, "img": "ref_01_khalid.jpg", "z0": 1.10, "z1": 1.22, "x0": 0.50, "x1": 0.50, "y0": 0.44, "y1": 0.38, "fx": "sunset", "grade": "sunset", "trans": "dissolve"},
    ])
    shots += make("b24_epilogue_cannae", [
        {"w": 1.0, "img": "ref_04_wartable.jpg", "z0": 1.18, "z1": 1.04, "x0": 0.54, "x1": 0.46, "y0": 0.50, "y1": 0.48, "fx": "embers", "grade": "torch", "trans": "dissolve"},
        {"w": 1.0, "img": "w20_encircle.jpg", "z0": 1.12, "z1": 1.02, "x0": 0.50, "x1": 0.50, "y0": 0.50, "y1": 0.46, "fx": "sunset", "grade": "sunset", "trans": "dissolve"},
        {"w": 1.35, "img": "w23_sunset.jpg", "z0": 1.14, "z1": 1.02, "x0": 0.50, "x1": 0.50, "y0": 0.46, "y1": 0.42, "fx": "sunset", "grade": "sunset", "trans": "dissolve"},
    ])

    return shots


def build_overlay_schedule(timing: dict, total_dur: float) -> list[dict]:
    """Return list of {path, t0, t1, fi, fo} for transparent 1920x1080 PNG overlays."""
    ov = [
        {"path": str(OVERLAYS_DIR / "title_card.png"), "t0": 0.60, "t1": 6.40, "fi": 0.70, "fo": 0.85},
    ]
    seen = set()
    for b in timing["beats"]:
        act_num = int(b["act"])
        if b.get("act_title") and act_num not in seen:
            seen.add(act_num)
            # Delay Act 1 slate until after the opening title card clears (start of b02)
            st = 11.45 if act_num == 1 else float(b["start"])
            ov.append({
                "path": str(OVERLAYS_DIR / f"act_{act_num:02d}.png"),
                "t0": st,
                "t1": st + 5.20,
                "fi": 0.55,
                "fo": 0.65,
            })
    # Closing Epilogue Card
    ov.append({
        "path": str(OVERLAYS_DIR / "end_card.png"),
        "t0": max(0.0, total_dur - 5.20),
        "t1": total_dur,
        "fi": 0.90,
        "fo": 0.75,
    })
    return ov


# ---------- Image loading, auto-crop, grading & procedural FX ----------

def load_and_clean_still(path: Path) -> Image.Image:
    im = Image.open(path).convert("RGB")
    arr = np.asarray(im)
    # Detect black letterbox bars top/bottom (mean luminance < 8)
    row_means = arr.mean(axis=(1, 2))
    valid = np.where(row_means > 10.0)[0]
    if len(valid) > 100:
        top, bot = int(valid[0]), int(valid[-1]) + 1
        if top > 12 or bot < arr.shape[0] - 12:
            # Crop vertical bars and trim sides proportionally to keep exact 16:9!
            h_new = bot - top
            w_new = min(arr.shape[1], int(round(h_new * 16.0 / 9.0)))
            left = (arr.shape[1] - w_new) // 2
            im = im.crop((left, top, left + w_new, bot))
    # Upscale source once to 2304x1296 (1.2x 1080p) so zooms up to 1.5x stay razor crisp
    if im.size != (2304, 1296):
        im = im.resize((2304, 1296), Image.Resampling.LANCZOS)
    return im


def apply_grade(arr: np.ndarray, grade: str) -> np.ndarray:
    """Fast vectorized cinematic color grade (float32 0..255 in-place style)."""
    x = arr.astype(np.float32)
    if grade == "night":
        # Cool moonlit indigo shadow cast + slight contrast boost
        x[:, :, 0] *= 0.76
        x[:, :, 1] *= 0.85
        x[:, :, 2] *= 1.08
        x = (x - 115.0) * 1.08 + 104.0
    elif grade == "torch":
        # Warm chiaroscuro firelight amber
        x[:, :, 0] *= 1.07
        x[:, :, 1] *= 0.99
        x[:, :, 2] *= 0.88
        x = (x - 120.0) * 1.07 + 116.0
    elif grade == "dusk":
        x[:, :, 0] *= 1.04
        x[:, :, 1] *= 0.97
        x[:, :, 2] *= 0.93
        x = (x - 122.0) * 1.05 + 118.0
    elif grade == "battle":
        # Punchy Ridley-Scott desert gold & gritty shadow contrast
        x[:, :, 0] *= 1.05
        x[:, :, 1] *= 1.01
        x[:, :, 2] *= 0.90
        x = (x - 124.0) * 1.09 + 122.0
    elif grade == "harsh":
        # Sun-bleached scorching desert contrast
        x[:, :, 0] *= 1.06
        x[:, :, 1] *= 1.03
        x[:, :, 2] *= 0.92
        x = (x - 128.0) * 1.06 + 131.0
    elif grade == "sunset":
        x[:, :, 0] *= 1.08
        x[:, :, 1] *= 0.98
        x[:, :, 2] *= 0.86
        x = (x - 122.0) * 1.05 + 119.0
    else:  # dawn / neutral
        x[:, :, 0] *= 1.03
        x[:, :, 1] *= 1.01
        x[:, :, 2] *= 0.96
        x = (x - 124.0) * 1.04 + 123.0
    return np.clip(x, 0.0, 255.0)


def make_vignette_and_bottom_scrim() -> np.ndarray:
    """Precomputed (H, W, 1) float32 multiplier combining cinema vignette + gentle subtitle readability scrim."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx = (xx / W - 0.5) * 2.0
    ny = (yy / H - 0.5) * 2.0
    r2 = nx * nx * 0.72 + ny * ny * 0.88
    vig = 1.0 - 0.30 * np.clip((r2 - 0.32) / 1.15, 0.0, 1.0) ** 1.4
    # Subtle bottom gradient in lowest 175px so Arabic captions read cleanly over sand or snow
    bot_t = np.clip((yy - (H - 185.0)) / 185.0, 0.0, 1.0)
    scrim = 1.0 - 0.36 * (bot_t ** 1.5)
    return (vig * scrim)[:, :, None].astype(np.float32)


def build_particle_bank():
    """Precompute deterministic floating motes / embers parameters for silky 24fps procedural motion."""
    rng = np.random.default_rng(120633)
    n = 72
    return {
        "x0": rng.uniform(0, W, n).astype(np.float32),
        "y0": rng.uniform(0, H, n).astype(np.float32),
        "vx": rng.uniform(28.0, 115.0, n).astype(np.float32),
        "vy": rng.uniform(-75.0, -18.0, n).astype(np.float32),
        "rad": rng.choice([2, 3, 4, 5], n, p=[0.35, 0.35, 0.2, 0.1]),
        "alpha": rng.uniform(0.22, 0.68, n).astype(np.float32),
        "phase": rng.uniform(0, 6.28, n).astype(np.float32),
    }


def composite_particles(frame_f: np.ndarray, t: float, fx: str, bank: dict):
    """Add fast procedural drifting dust motes, glowing embers, or night mist directly onto float32 RGB frame."""
    if fx == "calm":
        return frame_f
    if fx == "embers":
        # Subtle warm torch flicker (2.5% gentle breathing)
        flick = 1.0 + 0.025 * math.sin(t * 7.3) + 0.015 * math.sin(t * 13.1)
        frame_f[:, :, 0] *= flick
        frame_f[:, :, 1] *= (0.995 + 0.015 * math.sin(t * 7.3))
        color = np.array([255.0, 155.0, 52.0], dtype=np.float32)
        speed_y, speed_x, count = 1.15, 0.45, 48
    elif fx == "mist":
        color = np.array([170.0, 196.0, 225.0], dtype=np.float32)
        speed_y, speed_x, count = 0.15, 0.55, 36
    elif fx in ("battle", "heat"):
        color = np.array([245.0, 206.0, 138.0], dtype=np.float32)
        speed_y, speed_x, count = 0.35, 1.55, 65
    elif fx == "sunset":
        color = np.array([255.0, 202.0, 122.0], dtype=np.float32)
        speed_y, speed_x, count = 0.22, 0.42, 42
    else:  # dust
        color = np.array([242.0, 214.0, 158.0], dtype=np.float32)
        speed_y, speed_x, count = 0.25, 0.85, 50

    for i in range(count):
        px = int((bank["x0"][i] + bank["vx"][i] * speed_x * t + 18.0 * math.sin(t * 1.1 + bank["phase"][i])) % W)
        py = int((bank["y0"][i] + bank["vy"][i] * speed_y * t + 10.0 * math.cos(t * 0.9 + bank["phase"][i])) % H)
        r = int(bank["rad"][i])
        a = float(bank["alpha"][i]) * (0.65 + 0.35 * math.sin(t * 3.1 + bank["phase"][i]))
        if fx == "mist":
            r = r * 5
            a *= 0.14
        elif fx in ("dust", "battle", "heat", "sunset"):
            a *= 0.42
        x1, x2 = max(0, px - r), min(W, px + r + 1)
        y1, y2 = max(0, py - r), min(H, py + r + 1)
        if x2 > x1 and y2 > y1:
            # Soft additive glow (clipped cleanly)
            patch = frame_f[y1:y2, x1:x2]
            patch += (color - patch * 0.25) * a
    return np.clip(frame_f, 0.0, 255.0)


def smoothstep(u: float) -> float:
    u = max(0.0, min(1.0, u))
    # Blend 60% linear + 40% smoothstep so motion never feels sluggish at shot ends
    ss = u * u * (3.0 - 2.0 * u)
    return 0.60 * u + 0.40 * ss


def sample_shot_frame(im: Image.Image, shot: dict, t: float) -> np.ndarray:
    """Render one sub-pixel smooth 1920x1080 camera frame from high-res source image."""
    dur = max(0.05, shot["t1"] - shot["t0"])
    u = smoothstep((t - shot["t0"]) / dur)
    z = shot["z0"] + (shot["z1"] - shot["z0"]) * u
    fx = shot["x0"] + (shot["x1"] - shot["x0"]) * u
    fy = shot["y0"] + (shot["y1"] - shot["y0"]) * u

    iw, ih = im.size
    crop_w = iw / z
    crop_h = ih / z
    max_x = iw - crop_w
    max_y = ih - crop_h
    cx = max_x * fx
    cy = max_y * fy

    # Organic handheld micro-tremor for battle/charge intensity
    sh = shot.get("shake", 0.0)
    if sh > 0.0:
        jx = sh * 4.5 * (math.sin(t * 17.3) * 0.6 + math.sin(t * 29.7 + 1.1) * 0.4)
        jy = sh * 4.5 * (math.cos(t * 19.1 + 0.5) * 0.6 + math.sin(t * 33.4 + 2.3) * 0.4)
        cx = max(0.0, min(max_x, cx + jx))
        cy = max(0.0, min(max_y, cy + jy))

    # Sub-pixel affine transform (source coords -> output 1920x1080)
    sx = crop_w / W
    sy = crop_h / H
    out_im = im.transform(
        (W, H),
        Image.Transform.AFFINE,
        (sx, 0.0, cx, 0.0, sy, cy),
        resample=Image.Resampling.BILINEAR,
    )
    return np.asarray(out_im, dtype=np.float32)


def render_chunk(args):
    chunk_idx, f_start, f_end, shots, overlays, total_frames, out_path = args
    vig = make_vignette_and_bottom_scrim()
    bank = build_particle_bank()
    raw_cache: dict[str, Image.Image] = {}
    graded_cache: dict[tuple[str, str], Image.Image] = {}
    ov_cache: dict[str, tuple[np.ndarray, np.ndarray]] = {}

    def get_still(name: str, grade: str) -> Image.Image:
        key = (name, grade)
        if key not in graded_cache:
            if name not in raw_cache:
                raw_cache[name] = load_and_clean_still(STILLS_DIR / name)
            arr = apply_grade(np.asarray(raw_cache[name]), grade).astype(np.uint8)
            graded_cache[key] = Image.fromarray(arr, mode="RGB")
        return graded_cache[key]

    def get_overlay(path_str: str):
        if path_str not in ov_cache:
            im = Image.open(path_str).convert("RGBA")
            if im.size != (W, H):
                im = im.resize((W, H), Image.Resampling.LANCZOS)
            arr = np.asarray(im, dtype=np.float32)
            ov_cache[path_str] = (arr[:, :, :3], arr[:, :, 3:4] / 255.0)
        return ov_cache[path_str]

    cmd = [
        FFMPEG_BIN, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
        "-i", "pipe:0",
        "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p",
        str(out_path),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    n_shots = len(shots)
    s_idx = 0
    dissolve_s = 0.55
    flash_s = 0.28

    try:
        for f in range(f_start, f_end):
            t = f / FPS
            while s_idx + 1 < n_shots and t >= shots[s_idx]["t1"]:
                s_idx += 1
            cur = shots[s_idx]
            frame = sample_shot_frame(get_still(cur["img"], cur["grade"]), cur, t)

            # Transitions INTO current shot
            dt_in = t - cur["t0"]
            if s_idx > 0 and cur["trans"] == "dissolve" and dt_in < dissolve_s:
                prev = shots[s_idx - 1]
                prev_f = sample_shot_frame(get_still(prev["img"], prev["grade"]), prev, t)
                alpha = dt_in / dissolve_s
                alpha = alpha * alpha * (3.0 - 2.0 * alpha)
                frame = prev_f * (1.0 - alpha) + frame * alpha
            elif s_idx > 0 and cur["trans"] == "flash" and dt_in < flash_s:
                # Crisp golden steel-impact flash peak at cut point
                flash_a = (1.0 - dt_in / flash_s) ** 2.2 * 0.72
                frame += np.array([255.0, 232.0, 178.0], dtype=np.float32) * flash_a
                np.clip(frame, 0.0, 255.0, out=frame)

            # Atmospheric dust / embers / mist
            frame = composite_particles(frame, t, cur["fx"], bank)

            # Cinema vignette + subtle subtitle bottom scrim
            frame *= vig

            # Transparent studio Arabic graphic overlays (title, act slates, end card)
            for ov in overlays:
                if ov["t0"] <= t <= ov["t1"]:
                    a = 1.0
                    if t - ov["t0"] < ov["fi"]:
                        a = (t - ov["t0"]) / max(0.01, ov["fi"])
                    elif ov["t1"] - t < ov["fo"]:
                        a = (ov["t1"] - t) / max(0.01, ov["fo"])
                    a = max(0.0, min(1.0, a))
                    rgb, alpha = get_overlay(ov["path"])
                    eff_a = alpha * a
                    frame = frame * (1.0 - eff_a) + rgb * eff_a

            # Clean fade-in from black (0.7s) and fade-out to black (1.1s)
            if t < 0.70:
                frame *= max(0.0, t / 0.70)
            rem = (total_frames - 1 - f) / FPS
            if rem < 1.10:
                frame *= max(0.0, rem / 1.10)

            np.clip(frame, 0.0, 255.0, out=frame)
            proc.stdin.write(frame.astype(np.uint8).tobytes())
    finally:
        if proc.stdin:
            proc.stdin.close()
        ret = proc.wait()
        if ret != 0:
            raise RuntimeError(f"Chunk {chunk_idx} ffmpeg exited with {ret}")
    return chunk_idx, str(out_path)


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--chunks", default="", help="Comma-separated chunk indices to render (default: all)")
    ap.add_argument("--no-mux", action="store_true", help="Skip final concat + subtitle burn + audio mux")
    ap.add_argument("--mux-only", action="store_true", help="Skip chunk rendering and run final concat + mux only")
    args = ap.parse_args()

    t_start = time.time()
    timing = json.load(open(TIMING_PATH, encoding="utf-8"))
    total_dur = get_audio_duration(AUDIO_MASTER)
    total_frames = int(round(total_dur * FPS))
    shots = build_shot_plan(timing, total_dur)
    overlays = build_overlay_schedule(timing, total_dur)

    print(f"Film duration: {total_dur:.2f}s ({total_frames} frames @ {FPS}fps)")
    print(f"Shots planned: {len(shots)} (avg {total_dur/len(shots):.2f}s/shot)")
    print(f"Overlays scheduled: {len(overlays)}")

    # Save storyboard manifest for transparency & docs
    with open(ROOT / "storyboard.json", "w", encoding="utf-8") as f:
        json.dump({"duration": total_dur, "fps": FPS, "shots": shots, "overlays": overlays}, f, ensure_ascii=False, indent=2)

    PARTS_DIR.mkdir(parents=True, exist_ok=True)
    workers = max(1, min(4, os.cpu_count() or 4))
    n_chunks = workers * 2  # 8 balanced chunks across 4 cores
    chunk_size = math.ceil(total_frames / n_chunks)
    all_tasks = []
    for i in range(n_chunks):
        fs = i * chunk_size
        fe = min(total_frames, (i + 1) * chunk_size)
        if fs >= fe:
            continue
        all_tasks.append((i, fs, fe, shots, overlays, total_frames, PARTS_DIR / f"part_{i:02d}.mp4"))

    if not args.mux_only:
        only_set = {int(x.strip()) for x in args.chunks.split(",") if x.strip()} if args.chunks else None
        tasks = [t for t in all_tasks if (only_set is None or t[0] in only_set)]
        print(f"Rendering {len(tasks)} video chunks in parallel across {workers} CPU cores...", flush=True)
        with ProcessPoolExecutor(max_workers=workers) as ex:
            futs = {ex.submit(render_chunk, t): t[0] for t in tasks}
            for fut in as_completed(futs):
                idx, path = fut.result()
                print(f"  [DONE] chunk {idx + 1}/{len(all_tasks)} ({time.time() - t_start:.1f}s elapsed)", flush=True)

    if args.no_mux:
        print(f"Chunks stage complete in {time.time() - t_start:.1f}s (--no-mux).")
        return

    concat_txt = PARTS_DIR / "concat.txt"
    with open(concat_txt, "w", encoding="utf-8") as f:
        for t in all_tasks:
            p = Path(t[6]).resolve()
            if not p.exists():
                raise FileNotFoundError(f"Missing chunk {p}")
            f.write(f"file '{p}'\n")

    # Final pass: lossless concat -> burn crisp RTL Arabic ASS subtitles -> mux -14 LUFS master audio
    print("Burning Arabic RTL subtitles and muxing mastered audio...", flush=True)
    ass_escaped = str(ASS_PATH.resolve()).replace(":", "\\:")
    fonts_escaped = str(FONTS_DIR.resolve()).replace(":", "\\:")
    subprocess.run(
        [
            FFMPEG_BIN, "-y", "-hide_banner", "-loglevel", "warning",
            "-f", "concat", "-safe", "0", "-i", str(concat_txt),
            "-i", str(AUDIO_MASTER),
            "-vf", f"ass={ass_escaped}:fontsdir={fonts_escaped}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2",
            "-movflags", "+faststart",
            "-shortest",
            str(OUT_MP4),
        ],
        check=True,
    )
    elapsed = time.time() - t_start
    mb = OUT_MP4.stat().st_size / (1024 * 1024)
    print(f"FINAL FILM READY: {OUT_MP4} ({mb:.1f} MB, finished in {elapsed:.1f}s)")


if __name__ == "__main__":
    main()
