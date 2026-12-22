#!/usr/bin/env python3
"""
Cinematic Foley & Narration Mixer for 'Battle of Walaja' (معركة الولجة)
STRICT OWNER RULE (2026-12-04): ZERO MUSIC, ZERO MUSICAL INSTRUMENTS OR MELODIES.
Pure natural ambience, historical foley, and voiceover mastered to -14 LUFS / -1 dBTP.
"""
import json
import os
import subprocess
import sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

SR = 48000
ROOT = Path(__file__).resolve().parents[1]
SCRIPT_PATH = ROOT.parents[1] / "src/videos/walaja/script.json"
TIMING_PATH = ROOT / "timing.json"
VOICE_PATH = ROOT / "audio/voice_master_48k.wav"
OUT_RAW = ROOT / "audio/mix_raw_48k.wav"
OUT_MASTER = ROOT / "audio/mix_master_48k.wav"
FFMPEG_BIN = "/home/antigravity/bin/ffmpeg" if os.path.exists("/home/antigravity/bin/ffmpeg") else "ffmpeg"

rng = np.random.default_rng(633)


def bp(x, lo, hi, o=2):
    lo = max(20.0, min(lo, SR * 0.45))
    hi = max(lo + 20.0, min(hi, SR * 0.48))
    return sosfilt(butter(o, [lo, hi], "band", fs=SR, output="sos"), x).astype(np.float32)


def lp(x, f, o=2):
    f = max(20.0, min(f, SR * 0.48))
    return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x).astype(np.float32)


def hp(x, f, o=2):
    f = max(20.0, min(f, SR * 0.48))
    return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x).astype(np.float32)


def noise(n):
    return rng.standard_normal(n).astype(np.float32)


def brown(n):
    w = np.cumsum(noise(n))
    w -= np.linspace(w[0], w[-1], len(w), dtype=np.float32)
    w = hp(w, 22)
    m = float(np.abs(w).max())
    return (w / m).astype(np.float32) if m > 0 else w


def smooth_env(x, w_sec):
    k = max(1, int(w_sec * SR))
    c = np.cumsum(np.concatenate([[0.0], x.astype(np.float64)]))
    y = (c[k:] - c[:-k]) / k
    if len(y) < len(x):
        y = np.concatenate([y, np.full(len(x) - len(y), y[-1] if len(y) else 0.0)])
    return y.astype(np.float32)


def fade_env(n, fi=0.6, fo=0.6):
    e = np.ones(n, dtype=np.float32)
    a = min(n // 2, int(fi * SR))
    b = min(n // 2, int(fo * SR))
    if a > 0:
        e[:a] *= np.linspace(0, 1, a, dtype=np.float32)
    if b > 0:
        e[-b:] *= np.linspace(1, 0, b, dtype=np.float32)
    return e


def norm(x, peak=1.0):
    m = float(np.abs(x).max())
    return (x * (peak / m)).astype(np.float32) if m > 1e-9 else x.astype(np.float32)


def limit_1d(x, ceil=0.92, look=0.005):
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    n = max(1, int(look * SR))
    m = maximum_filter1d(np.abs(x), size=2 * n + 1)
    g = np.minimum(1.0, ceil / np.maximum(m, 1e-9))
    g = uniform_filter1d(g, size=n)
    return (x * g).astype(np.float32)


# ---------- Natural Non-Musical Foley Primitives ----------

def sfx_thud(dur=0.32, fc=65.0):
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    sub = np.sin(2 * np.pi * fc * t * (1.0 - 0.35 * t / dur)) * np.exp(-t / 0.065)
    dirt = lp(noise(n), 320) * np.exp(-t / 0.025) * 0.7
    return norm(sub + dirt)


def sfx_hoof(muddy=False, hard=False):
    n = int(0.08 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    body = lp(noise(n), 550 if muddy else 950) * np.exp(-t / 0.016)
    clop = bp(noise(n), 900, 2800) * np.exp(-t / 0.008) * (1.1 if hard else 0.55)
    if muddy:
        splash = bp(noise(n), 1400, 4800) * np.exp(-t / 0.028) * 0.65
        return norm(body + clop * 0.5 + splash)
    return norm(body + clop)


def sfx_sword_draw(dur=0.65):
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    nv = noise(n)
    # Metallic friction sweep (inharmonic, pure steel scrape)
    out = np.zeros(n, dtype=np.float32)
    block = 480
    for i in range(0, n, block):
        hi = min(n, i + block)
        frac = i / max(1, n)
        f1 = 1800 + 3400 * frac
        seg = bp(nv[max(0, i - 1600):hi], f1 * 0.78, f1 * 1.22)[-(hi - i):]
        out[i:hi] = seg
    # High-frequency steel sheen shimmer (non-musical inharmonic partials)
    sheen = sum(
        np.sin(2 * np.pi * f * t + rng.random() * 6.28) * np.exp(-t / tau) * a
        for f, a, tau in [(3412, 0.25, 0.22), (5187, 0.18, 0.16), (6841, 0.12, 0.10)]
    )
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.8
    return norm(out * env * 1.3 + sheen * 0.35)


def sfx_steel_clash(intensity=1.0):
    dur = 0.28 + rng.random() * 0.15
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    impact = bp(noise(n), 1500, 6800) * np.exp(-t / 0.018)
    # Inharmonic metallic ring (steel clank, not musical note)
    f0 = 1950 + rng.random() * 900
    ring = (
        np.sin(2 * np.pi * f0 * t) * np.exp(-t / 0.09) * 0.45
        + np.sin(2 * np.pi * f0 * 1.47 * t) * np.exp(-t / 0.06) * 0.35
        + np.sin(2 * np.pi * f0 * 2.31 * t) * np.exp(-t / 0.04) * 0.25
    )
    body = lp(noise(n), 450) * np.exp(-t / 0.025) * 0.4
    return norm(impact + ring + body) * intensity


def sfx_shield_thud():
    n = int(0.18 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    wood = bp(noise(n), 180, 780) * np.exp(-t / 0.032)
    rim = bp(noise(n), 1600, 3800) * np.exp(-t / 0.015) * 0.55
    low = np.sin(2 * np.pi * (82 + rng.random() * 25) * t) * np.exp(-t / 0.04) * 0.6
    return norm(wood + rim + low)


def sfx_whoosh(dur=0.9, f_lo=350, f_hi=1900):
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    nv = noise(n)
    out = np.zeros(n, dtype=np.float32)
    for i in range(0, n, 480):
        hi = min(n, i + 480)
        f = f_lo + (f_hi - f_lo) * np.sin(np.pi * i / max(1, n))
        seg = bp(nv[max(0, i - 1800):hi], f * 0.65, f * 1.35)[-(hi - i):]
        out[i:hi] = seg
    return norm(out * (np.sin(np.pi * t / dur) ** 1.6))


def sfx_fire_bed(dur):
    n = int(dur * SR)
    if n <= 0:
        return np.zeros(1, dtype=np.float32)
    rumble = lp(noise(n), 280) * (0.65 + 0.35 * smooth_env(np.abs(noise(n)), 0.18) * 2.2)
    pops = hp(noise(n), 2600) * (rng.random(n) > 0.9985).astype(np.float32) * 14.0
    pops = lp(pops, 7500)
    hiss = bp(noise(n), 900, 2800) * 0.12
    return norm(rumble * 0.75 + pops * 0.45 + hiss) * fade_env(n, 0.8, 0.8)


def sfx_water_bed(dur):
    n = int(dur * SR)
    if n <= 0:
        return np.zeros(1, dtype=np.float32)
    nv = noise(n)
    flow = lp(nv, 780) * 0.62 + bp(nv, 850, 2900) * 0.38
    swell = 0.75 + 0.25 * smooth_env(np.abs(noise(n)), 1.4) * 2.0
    return norm(flow * swell) * fade_env(n, 1.2, 1.2)


def sfx_banner_flap(dur):
    n = int(dur * SR)
    if n <= 0:
        return np.zeros(1, dtype=np.float32)
    nv = noise(n)
    mod = smooth_env((rng.random(n) > 0.9992).astype(np.float32) * 80.0, 0.08)
    cloth = bp(nv, 120, 620) * (0.25 + np.clip(mod, 0, 1.5))
    return norm(cloth) * fade_env(n, 0.7, 0.7)


def sfx_armor_clink():
    n = int(0.11 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f = 2400 + rng.random() * 1400
    x = bp(noise(n), 2200, 6200) * np.exp(-t / 0.012) + np.sin(2 * np.pi * f * t) * np.exp(-t / 0.025) * 0.25
    return norm(x)


def sfx_wood_piece():
    n = int(0.09 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    x = bp(noise(n), 600, 2400) * np.exp(-t / 0.012) + np.sin(2 * np.pi * 420 * t) * np.exp(-t / 0.02) * 0.5
    return norm(x)


def main():
    script = json.load(open(SCRIPT_PATH, encoding="utf-8"))
    timing = json.load(open(TIMING_PATH, encoding="utf-8"))
    s_by_id = {b["id"]: b for b in script["beats"]}

    voice, vsr = sf.read(str(VOICE_PATH), dtype="float32")
    assert vsr == SR, f"Expected {SR}Hz voice, got {vsr}Hz"
    if voice.ndim > 1:
        voice = voice.mean(axis=1)

    tail_pad = 3.6  # dignified sunset fade tail
    total_dur = len(voice) / SR + tail_pad
    N = int(round(total_dur * SR))
    bed = np.zeros((N, 2), dtype=np.float32)

    def put(sig, at, gain=1.0, pan=0.0):
        i = int(round(at * SR))
        if i >= N or i + len(sig) <= 0:
            return
        a = max(0, i)
        b = min(N, i + len(sig))
        seg = sig[a - i:b - i]
        if seg.ndim == 1:
            l_g = np.sqrt(max(0.0, 1.0 - pan))
            r_g = np.sqrt(max(0.0, 1.0 + pan))
            seg = np.stack([seg * l_g, seg * r_g], axis=1)
        bed[a:b] += (seg * gain).astype(np.float32)

    def put_stereo_bed(mono_sig, t0, gain=0.05, delay_s=0.22):
        d = int(delay_s * SR)
        st = np.stack([mono_sig, np.roll(mono_sig, d)], axis=1)
        put(st, t0, gain)

    def add_hoof_stream(t0, t1, rate=3.0, level=0.14, pan_from=-0.4, pan_to=0.4, muddy=False, hard=False, riders=1):
        for r in range(riders):
            t = t0 + rng.random() * 0.25
            while t < t1 - 0.15:
                frac = (t - t0) / max(0.01, t1 - t0)
                p = pan_from + (pan_to - pan_from) * frac + (rng.random() - 0.5) * 0.35
                p = float(np.clip(p, -0.85, 0.85))
                for j, dt in enumerate((0.0, 0.085, 0.17, 0.27)):
                    if rng.random() < 0.22:
                        continue
                    put(sfx_hoof(muddy=muddy, hard=hard), t + dt, level * (0.9 if j == 0 else 0.58) / np.sqrt(riders), pan=p)
                t += (1.0 / rate) * (0.85 + rng.random() * 0.30)

    def add_march(t0, t1, rate=1.7, level=0.12, armor=True):
        t = t0 + 0.15
        while t < t1 - 0.2:
            put(sfx_thud(0.16, 58 + rng.random() * 14), t, level * (0.7 + 0.4 * rng.random()), pan=float((rng.random() - 0.5) * 0.7))
            if armor and rng.random() < 0.75:
                put(sfx_armor_clink(), t + 0.03, level * 0.42, pan=float((rng.random() - 0.5) * 0.8))
            t += (1.0 / rate) * (0.92 + rng.random() * 0.16)

    def add_clashes(t0, t1, density=1.4, level=0.10):
        t = t0 + 0.2
        while t < t1 - 0.25:
            p = float((rng.random() - 0.5) * 1.1)
            if rng.random() < 0.65:
                put(sfx_steel_clash(0.75 + 0.4 * rng.random()), t, level, pan=np.clip(p, -0.85, 0.85))
            else:
                put(sfx_shield_thud(), t, level * 1.15, pan=np.clip(p, -0.85, 0.85))
            t += (0.45 + rng.random() * 0.95) / max(0.25, density)

    def add_distant_crowd_roar(t0, t1, level=0.065):
        n = int((t1 - t0) * SR)
        if n <= 0:
            return
        nv = noise(n)
        # Non-musical chaotic crowd/battle roar texture via formant-like bandpass
        r1 = bp(nv, 220, 680) * 0.65 + bp(nv, 750, 1850) * 0.35
        swell = 0.65 + 0.35 * smooth_env(np.abs(noise(n)), 0.9) * 2.2
        put_stereo_bed(norm(r1 * swell) * fade_env(n, 1.0, 1.0), t0, level, 0.19)

    # 1. Continuous velvet desert wind floor (ENTIRE FILM — zero silent dropouts!)
    n_full = noise(N)
    gust = 0.62 + 0.38 * smooth_env(np.abs(noise(N)), 2.4) * 2.1
    wind_l = (lp(n_full, 340) * 0.84 + bp(n_full, 420, 1250) * 0.16) * gust
    wind_r = np.roll(wind_l, int(0.37 * SR))
    bed += np.stack([wind_l, wind_r], axis=1) * 0.030

    # 2. Map every beat's sfx_profile to grounded cinematic foley
    for b in timing["beats"]:
        bid = b["id"]
        t0, t1 = float(b["start"]), float(b["end"])
        dur = max(0.5, t1 - t0)
        prof = s_by_id.get(bid, {}).get("sfx_profile", "")

        if prof == "wind_low_embers":
            put(lp(sfx_whoosh(1.8, 220, 1100), 1200), 0.15, 0.22)
            put(sfx_thud(0.9, 46), 0.55, 0.26)
            put_stereo_bed(sfx_fire_bed(dur), t0, 0.025)

        elif prof == "torch_hall_armor":
            put_stereo_bed(sfx_fire_bed(dur), t0, 0.042)
            add_march(t0 + 1.5, t1 - 1.0, rate=1.1, level=0.065, armor=True)

        elif prof == "camp_banners_horses":
            put_stereo_bed(sfx_fire_bed(dur), t0, 0.036)
            put_stereo_bed(sfx_banner_flap(dur), t0, 0.055)
            add_hoof_stream(t0 + 1.0, t1, rate=1.8, level=0.075, pan_from=-0.3, pan_to=0.3, riders=2)

        elif prof == "tent_fire_gauntlet":
            put_stereo_bed(sfx_fire_bed(dur), t0, 0.040)
            put_stereo_bed(sfx_banner_flap(dur), t0, 0.030)
            put(sfx_shield_thud(), t0 + dur * 0.45, 0.18, pan=0.1)
            put(sfx_armor_clink(), t0 + dur * 0.46, 0.10, pan=0.1)

        elif prof == "fast_cavalry_marsh":
            put(sfx_whoosh(1.0, 300, 1400), t0, 0.16)
            put_stereo_bed(sfx_water_bed(dur), t0, 0.032)
            add_hoof_stream(t0 + 0.4, t1, rate=3.6, level=0.15, pan_from=0.55, pan_to=-0.55, muddy=True, riders=3)

        elif prof == "leather_map_bronze":
            put_stereo_bed(sfx_fire_bed(dur), t0, 0.038)
            put(sfx_whoosh(0.5, 400, 1200), t0 + 0.8, 0.09)
            # Bronze cavalry pieces placed on wooden war table
            for frac in (0.32, 0.54, 0.72):
                put(sfx_wood_piece(), t0 + dur * frac, 0.18, pan=-0.2 + frac * 0.4)
                put(sfx_armor_clink(), t0 + dur * frac + 0.02, 0.07, pan=-0.2 + frac * 0.4)

        elif prof == "night_wind_bridles":
            # Subtle night breeze + distant crickets + muted bridle clinks
            n = int(dur * SR)
            tt = np.arange(n, dtype=np.float32) / SR
            cr = np.sin(2 * np.pi * 4250 * tt) * np.clip(np.sin(2 * np.pi * 15 * tt) - 0.55, 0, 1) * np.clip(np.sin(2 * np.pi * 0.31 * tt) + 0.1, 0, 1)
            put_stereo_bed(norm(cr) * fade_env(n, 1.5, 1.5), t0, 0.008, 0.02)
            for k in range(5):
                put(sfx_armor_clink(), t0 + 1.5 + k * 2.1, 0.055, pan=float((rng.random() - 0.5) * 0.7))

        elif prof == "stealth_hooves_cloth":
            add_hoof_stream(t0 + 0.4, t1, rate=1.7, level=0.068, pan_from=-0.45, pan_to=0.45, riders=2)
            put_stereo_bed(sfx_banner_flap(dur), t0, 0.026)

        elif prof == "dawn_wind_armor_march":
            put(sfx_whoosh(1.4, 260, 1200), t0, 0.16)
            put_stereo_bed(sfx_banner_flap(dur), t0, 0.048)
            add_march(t0 + 0.8, t1, rate=1.9, level=0.11, armor=True)

        elif prof == "heavy_footsteps_chain":
            # Heavy giant footsteps + chain clank
            t = t0 + 0.8
            while t < t1 - 0.5:
                put(sfx_thud(0.28, 48), t, 0.20, pan=0.05)
                put(sfx_armor_clink(), t + 0.06, 0.12, pan=0.05)
                t += 1.05

        elif prof == "sword_unsheathe_wind":
            put(sfx_sword_draw(0.75), t0 + 0.6, 0.24, pan=0.15)
            put(sfx_shield_thud(), t0 + dur * 0.65, 0.14, pan=0.1)

        elif prof == "single_gallop_draw":
            add_hoof_stream(t0 + 1.2, t1 - 0.8, rate=2.8, level=0.13, pan_from=-0.5, pan_to=0.15, hard=True, riders=1)
            put(sfx_sword_draw(0.68), t0 + dur * 0.55, 0.24, pan=-0.1)

        elif prof == "duel_clashes_fall":
            # Intense crisp duel clashes + decisive fall thud!
            for frac, pan in [(0.10, -0.15), (0.24, 0.15), (0.38, -0.05), (0.50, 0.10), (0.64, 0.0)]:
                put(sfx_steel_clash(1.0), t0 + dur * frac, 0.24, pan=pan)
            put(sfx_whoosh(0.45, 500, 2200), t0 + dur * 0.60, 0.18)
            put(sfx_thud(0.48, 45), t0 + dur * 0.74, 0.32, pan=0.12)
            put(sfx_armor_clink(), t0 + dur * 0.77, 0.18, pan=0.12)
            put(sfx_shield_thud(), t0 + dur * 0.80, 0.22, pan=0.15)

        elif prof == "battle_clash_heavy":
            put(sfx_thud(0.6, 50), t0 + 0.2, 0.28)
            add_distant_crowd_roar(t0, t1, level=0.058)
            add_clashes(t0 + 0.4, t1, density=2.2, level=0.12)
            add_hoof_stream(t0 + 0.5, t1, rate=3.2, level=0.11, pan_from=-0.6, pan_to=0.6, riders=3)

        elif prof == "shields_grinding_step":
            add_distant_crowd_roar(t0, t1, level=0.045)
            add_clashes(t0 + 0.5, t1, density=1.2, level=0.085)
            add_march(t0 + 0.6, t1, rate=1.5, level=0.13, armor=True)

        elif prof == "persian_surge_armor":
            add_distant_crowd_roar(t0, t1, level=0.062)
            add_march(t0 + 0.2, t1, rate=2.4, level=0.14, armor=True)
            add_clashes(t0 + 0.6, t1, density=1.4, level=0.09)

        elif prof == "marching_mass_dust":
            add_distant_crowd_roar(t0, t1, level=0.052)
            add_march(t0 + 0.3, t1, rate=2.2, level=0.13, armor=True)
            put_stereo_bed(sfx_banner_flap(dur), t0, 0.045)

        elif prof == "silence_drop_sword_ring":
            # Dramatic breath drop right before Khalid raises the sword!
            s0, s1 = int(t0 * SR), int(min(total_dur, t0 + 2.8) * SR)
            bed[s0:s1] *= 0.35
            put(sfx_sword_draw(0.85), t0 + dur * 0.48, 0.28, pan=0.0)
            put(sfx_whoosh(1.1, 320, 1800), t0 + dur * 0.50, 0.18)

        elif prof == "cavalry_eruption_thunder":
            put(sfx_thud(0.85, 44), t0 + 0.1, 0.34)
            add_hoof_stream(t0, t1 + 1.0, rate=4.6, level=0.22, pan_from=-0.85, pan_to=-0.1, hard=True, riders=4)
            add_hoof_stream(t0, t1 + 1.0, rate=4.6, level=0.22, pan_from=0.85, pan_to=0.1, hard=True, riders=4)
            add_distant_crowd_roar(t0, t1, level=0.072)

        elif prof == "full_gallop_impact":
            add_hoof_stream(t0, t1, rate=4.4, level=0.20, pan_from=-0.8, pan_to=0.0, hard=True, riders=4)
            add_hoof_stream(t0, t1, rate=4.4, level=0.20, pan_from=0.8, pan_to=0.0, hard=True, riders=4)
            put(sfx_thud(0.7, 46), t0 + dur * 0.45, 0.32)
            add_clashes(t0 + dur * 0.35, t1, density=2.6, level=0.13)
            add_distant_crowd_roar(t0, t1, level=0.068)

        elif prof == "encirclement_steel_roar":
            add_distant_crowd_roar(t0, t1, level=0.065)
            add_clashes(t0 + 0.2, t1, density=2.8, level=0.13)
            add_hoof_stream(t0, t1, rate=3.8, level=0.15, pan_from=0.6, pan_to=-0.6, riders=3)

        elif prof == "desert_wind_desolate":
            # Desolate howling desert wind + single fleeing horse fading into distance
            n = int(dur * SR)
            nv = noise(n)
            gale = (lp(nv, 480) * 0.72 + bp(nv, 560, 2100) * 0.28) * (0.65 + 0.35 * smooth_env(np.abs(noise(n)), 0.8) * 2.1)
            put_stereo_bed(norm(gale) * fade_env(n, 0.8, 1.2), t0, 0.068, 0.31)
            # Single horse fading out
            t = t0 + 0.6
            while t < t1 - 0.5:
                frac = (t - t0) / dur
                vol = 0.14 * max(0.15, 1.0 - frac * 0.85)
                pan = -0.35 + 0.9 * frac
                for j, dt in enumerate((0.0, 0.08, 0.17)):
                    put(sfx_hoof(hard=True), t + dt, vol * (0.9 if j == 0 else 0.55), pan=float(np.clip(pan, -0.8, 0.8)))
                t += 0.34 + 0.06 * frac

        elif prof == "euphrates_water_breeze":
            put_stereo_bed(sfx_water_bed(dur + 2.0), t0, 0.042)
            put_stereo_bed(sfx_banner_flap(dur), t0, 0.032)

        elif prof == "sunset_wind_fade":
            put_stereo_bed(sfx_water_bed(dur + tail_pad), t0, 0.036)
            put(lp(sfx_whoosh(2.2, 220, 950), 1000), t0 + 0.4, 0.11)

    # Smooth tail fade-out over the last 3.2s
    fade_n = int(3.2 * SR)
    bed[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32)[:, None]

    # 3. Clean voice track + smooth sidechain ducking
    vo = np.zeros(N, dtype=np.float32)
    vo[:len(voice)] = hp(voice, 75.0)
    # Gentle presence shelf around 3kHz so Arabic consonants stay razor-clear
    vo = vo + bp(vo, 2200, 5200) * 0.12

    v_env = smooth_env(np.abs(vo), 0.10)
    v_env /= (float(v_env.max()) + 1e-9)
    duck = smooth_env(1.0 - 0.58 * np.clip(v_env * 4.0, 0.0, 1.0), 0.16)

    mix = bed * (duck[:, None] ** 0.65) + (vo * 0.95)[:, None]
    for ch in range(2):
        mix[:, ch] = limit_1d(mix[:, ch], ceil=0.92)

    sf.write(str(OUT_RAW), mix, SR, subtype="PCM_24")
    print(f"Wrote raw mix: {OUT_RAW} ({total_dur:.2f}s)")

    # 4. Two-pass EBU R128 loudnorm mastering to -14 LUFS / -1.0 dBTP
    p1 = subprocess.run(
        [
            FFMPEG_BIN, "-hide_banner", "-i", str(OUT_RAW),
            "-af", "loudnorm=I=-14:TP=-1.0:LRA=9:print_format=json",
            "-f", "null", "-",
        ],
        capture_output=True, text=True, check=True,
    )
    js_start = p1.stderr.rfind("{")
    js_end = p1.stderr.rfind("}") + 1
    stats = json.loads(p1.stderr[js_start:js_end])
    print("Pass 1 loudness:", {k: stats[k] for k in ("input_i", "input_tp", "input_lra", "input_thresh")})

    af = (
        f"loudnorm=I=-14:TP=-1.0:LRA=9:linear=true:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}"
    )
    subprocess.run(
        [
            FFMPEG_BIN, "-y", "-hide_banner", "-loglevel", "warning",
            "-i", str(OUT_RAW), "-af", af,
            "-ar", "48000", "-ac", "2", "-c:a", "pcm_s24le", str(OUT_MASTER),
        ],
        check=True,
    )
    # Verify final loudness & silence
    p2 = subprocess.run(
        [
            FFMPEG_BIN, "-hide_banner", "-i", str(OUT_MASTER),
            "-af", "ebur128=peak=true,silencedetect=noise=-48dB:d=1.2",
            "-f", "null", "-",
        ],
        capture_output=True, text=True, check=True,
    )
    for line in p2.stderr.splitlines():
        if any(k in line for k in ("I:", "LRA:", "Peak:", "silence_")):
            print("  QA:", line.strip())
    print(f"MASTER READY: {OUT_MASTER}")


if __name__ == "__main__":
    main()
