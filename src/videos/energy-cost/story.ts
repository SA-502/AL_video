import { Easing, interpolate } from "remotion";
import type { V3 } from "../../three/toon";
import { cue, type Clock } from "../solar-blackout/cues";

/**
 * Episode 3 as a pure function of the frame: a row of power stations on one long stage
 * (oil → nuclear → coal → gas → solar → wind → a Riyadh villa) and a camera that visits them.
 * Every beat is tied to a spoken word through `cue`, so any voice / speed stays in sync.
 */

// ---------------------------------------------------------------- layout (x positions, metres)
export const X = { home: -32, oil: 0, nuc: 26, coal: 52, gas: 80, solar: 112, wind: 140, roof: 168 } as const;
export const ROOF_PANELS = 6;

// ---------------------------------------------------------------- numbers shown on screen
export const SAR_PER_USD = 3.75;
export type Source = { id: string; name: string; lo: number; hi: number; note: string; color: string };
// cents per kWh. Lazard LCOE+ June 2025 (US, unsubsidised); IRENA 2024 (global); Saudi tender 2021.
export const SOURCES = {
  nuclear: { id: "nuclear", name: "النووي", lo: 14.1, hi: 22.0, note: "لازارد ٢٠٢٥ · أمريكا", color: "#7C5CFF" },
  coal: { id: "coal", name: "الفحم", lo: 7.1, hi: 17.3, note: "لازارد ٢٠٢٥ · أمريكا", color: "#4B5563" },
  gas: { id: "gas", name: "الغاز", lo: 4.8, hi: 10.9, note: "لازارد ٢٠٢٥ · أمريكا", color: "#E67E22" },
  solarWorld: { id: "solarWorld", name: "الشمس عالمياً", lo: 4.3, hi: 4.3, note: "إيرينا ٢٠٢٤ · متوسط عالمي", color: "#F5A623" },
  solarSaudi: { id: "solarSaudi", name: "الشمس السعودية", lo: 1.04, hi: 1.04, note: "عرض الشعيبة ٢٠٢١", color: "#16A34A" },
  wind: { id: "wind", name: "الرياح", lo: 3.4, hi: 3.4, note: "إيرينا ٢٠٢٤ · متوسط عالمي", color: "#38B6FF" },
} satisfies Record<string, Source>;

export const mid = (s: Source) => (s.lo + s.hi) / 2;
export const halalas = (cents: number) => cents * SAR_PER_USD;
/** kWh one riyal buys at the mid price. */
export const kwhPerRiyal = (s: Source) => 100 / halalas(mid(s));

// ---------------------------------------------------------------- state
export type Pose = { pos: V3; target: V3 };
export type WorldState = {
  cam: Pose;
  /** 0 day · 1 dusk · 2 night */
  sky: number;
  focus: V3;
  hookAc: number;
  barrels: number;
  roofLights: number;
  roofBattery: number;
  roofCharge: number;
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const P = (pos: V3, target: V3): Pose => ({ pos, target });
type Shot = { at: number; from: Pose; to: Pose; dur: number };

export const eventsOf = (c: Clock) => {
  const q = (id: string, w: number | string, fb = 0.5) => cue(c, id, w, fb);
  const S = (id: string) => c.start[id] ?? 0;
  const end = (id: string) => S(id) + (c.dur[id] ?? 0);
  return {
    S,
    end,
    // hook
    hookCut: q("hook", "تحرق", 0.3),
    hookQ: q("hook", "طيب", 0.7),
    // unit
    unitKwh: q("unit", "الكيلوواط", 0.15),
    unitAc: q("unit", "مكيف", 0.35),
    unitLife: q("unit", "ونحسبها", 0.55),
    unitSum: q("unit", "مقسوم", 0.85),
    // stations
    nucPrice: q("nuclear", "أربعة", 0.3),
    nucWhy: q("nuclear", "لأن", 0.6),
    coalPrice: q("coal", "سبعة", 0.3),
    gasPrice: q("gas", "خمسة", 0.3),
    // fuel
    fuelAll: q("fuel", "عدّاد", 0.3),
    fuelBill: q("fuel", "والفاتورة", 0.7),
    // solar
    solarFree: q("solar", "مجاناً", 0.45),
    solarPrice: q("solar", "أربعة", 0.8),
    // saudi
    saudiCard: q("saudi", "سنت", 0.35),
    saudiHalala: q("saudi", "حوالي", 0.82),
    // experiment
    bar1: q("experiment", "النووي", 0.3),
    bar2: q("experiment", "الفحم", 0.45),
    bar3: q("experiment", "الغاز", 0.55),
    bar4: q("experiment", "عالمياً", 0.7),
    bar5: q("experiment", "السعودية", 0.85),
    // whynot
    wnOil: q("whynot", "نفط", 0.25),
    wnNight: q("whynot", "تغيب", 0.55),
    wnHome: q("whynot", "وبيتك", 0.8),
    // drop
    dropNum: q("drop", "تسعين", 0.4),
    // wind
    windPrice: q("wind", "ثلاث", 0.3),
    windSun: q("wind", "بس", 0.55),
    // roof
    roofPay: q("roof", "سبع", 0.6),
    // hybrid
    hybTerm: q("hybrid", "ألواح", 0.3),
    hybLate: q("hybrid", "فتستفيد", 0.75),
    cta: S("cta"),
  };
};
export type Events = ReturnType<typeof eventsOf>;

export const worldAt = (frame: number, c: Clock): WorldState => {
  const E = eventsOf(c);
  const fps = c.fps;
  const s = (sec: number) => sec * fps;
  const S = E.S;

  // ---- sky: day, then the sun sets while we talk about the night, and the night stays until "drop"
  const nightA = interpolate(frame, [E.wnNight, E.wnNight + s(2.2)], [0, 2], clamp);
  const sky = frame >= S("hybrid") && frame < S("cta") ? 2 : frame >= S("whynot") && frame < S("drop") ? nightA : 0;

  const shots: Shot[] = [
    // hook: the AC on a villa roof, then the oil plant swallowing barrels
    { at: 0, from: P([X.home + 2, 8.6, 11.5], [X.home + 3.6, 4.2, 3.3]), to: P([X.home + 3.6, 7.4, 9], [X.home + 4, 4.3, 3.3]), dur: E.hookCut },
    { at: E.hookCut, from: P([X.oil - 15, 4.5, 17], [X.oil - 7, 1.6, 3.6]), to: P([X.oil - 7, 4, 12], [X.oil - 2, 2.2, 3.4]), dur: s(3.4) },
    { at: E.hookQ, from: P([X.oil + 22, 14, 30], [X.oil + 4, 6, 0]), to: P([X.oil + 16, 11, 24], [X.oil + 4, 7, 0]), dur: s(3.2) },
    // unit: back to the AC, big
    { at: S("unit"), from: P([X.home + 6.5, 7.8, 10], [X.home + 4, 4.3, 3.3]), to: P([X.home + 5, 6.8, 8], [X.home + 4, 4.3, 3.3]), dur: s(3.5) },
    { at: E.unitLife, from: P([X.home + 12, 9, 17], [X.home, 5, 0]), to: P([X.home + 8, 8, 14], [X.home, 5, 0]), dur: s(4) },
    // stations
    { at: S("nuclear"), from: P([X.nuc + 14, 6, 20], [X.nuc + 2, 5, 0]), to: P([X.nuc + 8, 9, 17], [X.nuc + 2, 6, 0]), dur: s(7) },
    { at: S("coal"), from: P([X.coal - 6, 5, 21], [X.coal + 1, 6, 0]), to: P([X.coal + 5, 8, 18], [X.coal + 2, 7, 0]), dur: s(6) },
    { at: S("gas"), from: P([X.gas + 14, 6, 19], [X.gas + 2, 5, 0]), to: P([X.gas + 8, 8, 16], [X.gas + 2, 6, 0]), dur: s(6) },
    // fuel: one long sideways run past oil → nuclear → coal → gas
    { at: S("fuel"), from: P([X.oil + 4, 8, 28], [X.oil + 6, 5, 0]), to: P([X.gas + 4, 8, 28], [X.gas + 6, 5, 0]), dur: c.dur.fuel ?? s(6) },
    // solar
    { at: S("solar"), from: P([X.solar - 4, 2.2, 15], [X.solar, 1.2, -4]), to: P([X.solar + 6, 6, 17], [X.solar, 1.4, -6]), dur: s(7) },
    { at: S("saudi"), from: P([X.solar + 22, 22, 24], [X.solar, 0, -8]), to: P([X.solar + 12, 15, 17], [X.solar, 0, -8]), dur: s(9) },
    { at: S("experiment"), from: P([X.solar - 18, 12, 24], [X.solar, 1, -6]), to: P([X.solar + 18, 15, 22], [X.solar, 1, -6]), dur: c.dur.experiment ?? s(10) },
    // whynot: oil smoke → sunset on the field → the villa at night
    { at: S("whynot"), from: P([X.oil + 14, 7, 21], [X.oil + 3, 6, 0]), to: P([X.oil + 8, 8, 17], [X.oil + 3, 7, 0]), dur: E.wnNight - S("whynot") },
    { at: E.wnNight - s(0.4), from: P([X.solar - 10, 3, 17], [X.solar, 1.6, -6]), to: P([X.solar - 6, 4, 15], [X.solar, 1.8, -6]), dur: s(3) },
    { at: E.wnHome, from: P([X.roof + 15, 8, 23], [X.roof, 3.4, 3]), to: P([X.roof + 11, 7, 18], [X.roof, 3.6, 3]), dur: s(3) },
    // drop
    { at: S("drop"), from: P([X.solar - 2, 1.6, 17], [X.solar, 1.2, -5]), to: P([X.solar + 5, 3, 15], [X.solar, 1.2, -7]), dur: c.dur.drop ?? s(8) },
    // wind
    { at: S("wind"), from: P([X.wind - 9, 4, 17], [X.wind + 0.6, 11, 0]), to: P([X.wind - 5, 7, 15], [X.wind + 0.6, 12, 0]), dur: s(6) },
    // roof
    { at: S("roof"), from: P([X.roof + 12, 9.5, 22], [X.roof, 4.6, 2]), to: P([X.roof + 6.5, 8.6, 15.5], [X.roof - 0.5, 4.8, 1]), dur: c.dur.roof ?? s(8) },
    // hybrid (night, lights on)
    { at: S("hybrid"), from: P([X.roof + 14, 6.5, 23], [X.roof + 1, 3.2, 3]), to: P([X.roof + 8, 5.4, 17.5], [X.roof + 1.5, 3.2, 3]), dur: c.dur.hybrid ?? s(8) },
    // cta
    { at: S("cta"), from: P([X.solar + 16, 14, 26], [X.solar, 1, -6]), to: P([X.solar + 8, 9, 20], [X.solar, 1, -6]), dur: c.dur.cta ?? s(8) },
  ];
  let shot = shots[0];
  for (const sh of shots) if (frame >= sh.at) shot = sh;
  const t = interpolate(frame, [shot.at, shot.at + Math.max(1, shot.dur)], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const cam: Pose = { pos: lerp3(shot.from.pos, shot.to.pos, t), target: lerp3(shot.from.target, shot.to.target, t) };
  // gentle hand-held drift so no frame is ever frozen
  cam.pos = [cam.pos[0] + Math.sin(frame / 47) * 0.12, cam.pos[1] + Math.cos(frame / 53) * 0.08, cam.pos[2]];

  return {
    cam,
    sky,
    focus: cam.target,
    hookAc: 1,
    barrels: 1,
    roofLights: sky > 1.2 ? 1 : 0,
    roofBattery: frame >= S("hybrid") ? 1 : 0,
    roofCharge: interpolate(frame, [S("hybrid"), E.end("hybrid")], [0.9, 0.55], clamp),
  };
};

