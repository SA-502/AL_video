# «معركة اليرموك: القصة الكاملة» — Treatment

Style: **3D Map Explainer** (Lemo-Opuscar `map-explainer`) + **3D Tactical War Engine**.
Format: **Horizontal 1920×1080**, 24 fps, ~4.5 min (tight, high-retention — NO dead air, NO 6-second blank cards).
Voice: Nasser AlJubaily (`eleven_v4`, **ONE uninterrupted take**, Saudi white dialect).
Audio: **NO MUSIC** (owner's strict rule 2026-12-04). Rich natural soundscape & foley only: desert wind, howling dust storm, river gorge rush, horse hooves, armor/shield clashes, bowstring volleys, crackling night campfire, subtle low-end natural air rumble on major turns.

## What fixes every complaint from `saudi-founding` (14:38)
| Previous complaint | Root cause | Fix in `yarmouk` |
|---|---|---|
| Too long / slow | 14:38 with 168.8 s dead silence & 7 blank chapter cards | ~4.5 min, zero blank cards, max pause ~0.34 s, ~36 kinetic shots |
| Audio cuts & clicks | `_full.mp3` chopped into 101 tiny mp3s then re-sliced with zero crossfade | Single continuous waveform (`_full.mp3` + `_alignment.json`); energy-aware silence tightening (`<-42 dBFS`) with zero-crossing snap + 25 ms raised-cosine crossfades |
| Flat/unengaging visuals | Black paper-cut silhouettes (`paper-lantern`), long static shots | Real 3D elevation (AWS Terrain Tiles) + Sentinel-2 cloudless 2016 satellite imagery + baked golden-hour shadows + animated 3D troop blocks + glowing cavalry ribbons + terrain cross-section cut + dust storm shader + day/night/storm lighting arc |

## Three structures considered
1. **Six static tactical slides** (one map per day): clear, but feels like a textbook presentation.
2. **Pure desert journey** (al-Hira → Damascus → Yarmouk): dramatic opening, but the terrain trap of the battle itself gets rushed.
3. **Cold-open trap → origin march → terrain cut → 6-day kinetic arc** (chosen): open at the cliff edge of the trap in the first 2 seconds, rewind 2 years to Khalid's impossible Samawah desert crossing, show the honor of returning the jizyah, slice open the real 3D earth to expose Wadi al-Ruqqad's 200 m gorge, then fight all 6 days with dynamic light shifts (dawn → afternoon → dusk → torchlit night bridge raid → amber dust storm → golden horizon).

## Native moves used
- **Cold dive over real 3D gorge**: plummet straight into the Yarmouk cliffs in the hook.
- **Cased glowing march ribbons**: Khalid's 5-day Samawah crossing across the Levant/Iraq regional relief mesh.
- **Cut the map open (signature shot)**: sweep away the southern half of the battlefield along Wadi al-Ruqqad to expose the steep basalt canyon profile and the single narrow stone bridge.
- **3D comparison pillars on open ground**: emerald (`24–40 ألف`) vs crimson (`100+ ألف`) with clear historical note.
- **Dynamic 3D troop regiments**: beveled emerald/gold vs crimson/silver formations with fluttering banners that maneuver, clash, crack, rally, and execute Khalid's mobile-guard counter-strikes and Day-6 pincer.
- **Day-5 torchlit night raid + Day-6 howling dust storm**: dramatic lighting & atmospheric transformation on the same real terrain.

## Visual & audio progression
| Chapter | Time feel | Light & Weather | Key Visual | Soundscape (no music) |
|---|---|---|---|---|
| Hook (`h01–h02`) | Fast, urgent | Fiery dusk over gorge | Low dive over Yarmouk ravine toward trapped formations | Deep gorge wind + distant rushing river + hoof rumble |
| March (`m01–m04`) | Sweeping epic | Blazing desert noon | Wide Levant+Iraq relief; glowing Samawah crossing ribbon; Ajnadayn → Damascus → Fahl → Homs pop | Hot desert wind + steady cavalry hooves + dry sand hiss |
| Retreat (`r01–r03`) | Heavy, tense | Ominous overcast amber | Byzantine columns converging south; Muslim pullback from Homs/Damascus to Yarmouk | Wind rising + muffled march steps |
| Trap (`t01–t04`) | Analytical awe | Crisp raking morning | Real **3D cross-section cut** through Wadi al-Ruqqad; bridge callout; 3D force pillars; 40 kura'dis + Mobile Guard glow | Canyon wind + rock/air tearing sweep on cut + river echo |
| Days 1–3 (`d01–d03`) | Rising tension | Golden afternoon | Day 1 duels & George's line switch; Day 2 dawn crash → camp defense → Khalid's flanking lightning bolt; Day 3 Amr's wing hold | Steel clashes + galloping surges + bowstrings |
| Days 4–5 (`d04–d05`) | Desperate → stealth | Fiery sunset → **deep moonlit night** | Day 4 arrow storm & Ikrimah's 400 hold; Day 5 truce pulse → **torchlit night raid** seizing Wadi al-Ruqqad bridge | Dense arrow hiss + armor impact → sudden quiet night crickets + hooves |
| Day 6 (`d06–d08`) | Explosive climax | Dawn → **amber dust storm** | Khalid's massive right-wing envelopment + storm wall blinding Byzantines + retreat slamming into Dirar's bridge block | Howling dust gale + pounding hooves + roaring canyon panic |
| After (`a01`) | Calm majesty | Clear golden horizon | Pull out across the whole Levant (Damascus, Jerusalem, Antioch) glowing warm emerald | Soft desert breeze fading to calm |

## Type & HUD
- Arabic fonts: **Cairo 700** (subtitles, HUD, labels), **Amiri 700** (chapter overlays & title).
- Subtitles: bottom-center-right RTL shelf, dark translucent gradient floor, gold vertical rule on the right, word-by-word highlight synced to `timing.json`, max ~7–9 words per line, never wrapped.
- Top-right tactical badge: chapter/day indicator + year + thin progress bar.
- Small corner source credit: `التضاريس: AWS Terrain · الصور: Sentinel-2 cloudless 2016 (CC BY 4.0) · المسارات تخطيطية`.
