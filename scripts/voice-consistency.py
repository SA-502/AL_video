"""Measures how steady a narration is from scene to scene (same person, same tone?).

    python3 scripts/voice-consistency.py public/voiceover/solar-blackout > reports/voice-consistency.md

For every voice folder (one sub-folder per take) and every scene mp3 it measures:
  pitch   median f0 in semitones (re 100 Hz)      -> a jump = the voice "changed person/tone"
  range   f0 spread (p90 - p10) in semitones      -> expressiveness inside the scene
  bright  median spectral centroid (Hz)           -> timbre / accent colour
  loud    median RMS (dB)
  rate    letters per second (from the word timings)
Then the scene-to-scene spread (std) of each. Lower spread = steadier narration.
"""

import json
import pathlib
import sys

import librosa
import numpy as np

root = pathlib.Path(sys.argv[1])
script = json.loads(pathlib.Path("src/videos", root.name, "script.json").read_text())
scene_ids = [s["id"] for s in script["scenes"]]


def measure(mp3: pathlib.Path, meta: dict):
    y, sr = librosa.load(mp3, sr=22050, mono=True)
    f0, voiced, _ = librosa.pyin(y, fmin=60, fmax=400, sr=sr, frame_length=1024)
    f0 = f0[voiced & ~np.isnan(f0)]
    semis = 12 * np.log2(f0 / 100.0) if f0.size else np.array([np.nan])
    cent = librosa.feature.spectral_centroid(y=y, sr=sr)[0]
    rms = librosa.feature.rms(y=y)[0]
    rms = rms[rms > rms.max() * 0.05]
    letters = sum(len(w["text"]) for w in meta.get("words", []))
    return {
        "pitch": float(np.nanmedian(semis)),
        "range": float(np.nanpercentile(semis, 90) - np.nanpercentile(semis, 10)),
        "bright": float(np.median(cent)),
        "loud": float(20 * np.log10(np.median(rms) + 1e-9)),
        "rate": letters / max(meta.get("durationMs", 1) / 1000, 0.1),
    }


def timbre(mp3: pathlib.Path):
    y, sr = librosa.load(mp3, sr=16000, mono=True)
    y, _ = librosa.effects.trim(y, top_db=35)
    return librosa.feature.mfcc(y=y, sr=sr, n_mfcc=20)[1:].mean(1)


rows = []
timbres = {}
for take in sorted(p for p in root.iterdir() if p.is_dir()):
    per = {}
    mode = "?"
    for sid in scene_ids:
        mp3, js = take / f"{sid}.mp3", take / f"{sid}.json"
        if not mp3.exists() or not js.exists():
            continue
        meta = json.loads(js.read_text())
        mode = meta.get("mode", "per-scene")
        per[sid] = measure(mp3, meta)
        timbres.setdefault(take.name, []).append(timbre(mp3))
    if not per:
        continue
    keys = ["pitch", "range", "bright", "loud", "rate"]
    spread = {k: float(np.std([v[k] for v in per.values()])) for k in keys}
    jumps = np.abs(np.diff([v["pitch"] for v in per.values()]))
    rows.append((take.name, mode, per, spread, float(jumps.max()) if jumps.size else 0.0))

# Timbre drift: distance of each scene's MFCC average from the take's own average,
# in units of the spread over ALL takes. This is the "does it still sound like the same
# person / same accent" number. Lower = one person.
allv = np.concatenate([np.array(v) for v in timbres.values()])
unit = allv.std(0) + 1e-6
drift = {}
for name, v in timbres.items():
    z = np.array(v) / unit
    d = np.linalg.norm(z - z.mean(0), axis=1)
    drift[name] = (float(d.mean()), float(d.max()))

print(f"# Voice consistency: {root.name}\n")
print("**Timbre drift** (does every scene sound like the same person and accent?). Lower = steadier.\n")
print("| take | mode | mean drift | worst scene |")
print("|---|---|---|---|")
for name, mode, *_ in sorted(rows, key=lambda r: drift[r[0]][0]):
    print(f"| {name} | {mode} | {drift[name][0]:.2f} | {drift[name][1]:.2f} |")
print()
print("Spread between scenes (standard deviation). **Lower = steadier, sounds like one person in one mood.**\n")
print("| take | mode | pitch (st) | biggest pitch jump (st) | brightness (Hz) | loudness (dB) | rate (letters/s) |")
print("|---|---|---|---|---|---|---|")
for name, mode, _, s, jump in sorted(rows, key=lambda r: r[3]["pitch"]):
    print(f"| {name} | {mode} | {s['pitch']:.2f} | {jump:.2f} | {s['bright']:.0f} | {s['loud']:.2f} | {s['rate']:.2f} |")

for name, mode, per, _, _ in rows:
    print(f"\n## {name} ({mode})\n")
    print("| scene | pitch | range | brightness | loudness | rate |")
    print("|---|---|---|---|---|---|")
    for sid, v in per.items():
        print(f"| {sid} | {v['pitch']:.1f} | {v['range']:.1f} | {v['bright']:.0f} | {v['loud']:.1f} | {v['rate']:.1f} |")
