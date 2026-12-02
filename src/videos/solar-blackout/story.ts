import { Easing, interpolate, spring } from "remotion";
import type { V3 } from "../../three/toon";
import { ROOF_Y, TILT_RIYADH, type ScreenMode } from "../../three/villa";
import { cue, type Clock } from "./cues";

/**
 * The whole episode as a pure function of the frame: one persistent world (a villa in a
 * Riyadh street) that gets built up scene by scene, plus a camera shot list.
 */

// ---------------------------------------------------------------- layout
export const PANEL_COUNT = 10;
export const FIRST_PANEL = 5;
export const panelX = (i: number) => -4.725 + i * 1.05;
export const PANEL_Z = 0.9; // south (low) edge of the row
export const SHADED = 0; // west-most panel, next to the water tank
export const TANK: V3 = [-5.1, ROOF_Y, 3.3];
export const AC_UNIT: V3 = [-4.2, ROOF_Y, 2.2];
export const BULBS: V3[] = [0, 1, 2, 3, 4].map((i) => [-0.2 - i * 0.75, ROOF_Y, 2.25]);
export const INVERTER: V3 = [4.4, 1.95, 4.5];
export const BREAKER: V3 = [3.1, 1.7, 4.5];
export const BATTERY: V3 = [5.3, 0.05, 4.5];
export const METER: V3 = [6.0, 1.45, 6.73];
export const POLE_X = 9.6;
export const POLE_Z = 7.7;
export const MOTOR: V3 = [1030, 0, 0];
export const WIRES: V3 = [1000, 0, 0];
export const NEIGHBORS: { pos: V3; rot: number; tint: string }[] = [
  { pos: [-18, 0, -0.5], rot: 0, tint: "#E7D9C2" },
  { pos: [18, 0, -0.5], rot: 0, tint: "#EAD3AE" },
  { pos: [-13, 0, 21], rot: Math.PI, tint: "#F0DDBD" },
  { pos: [0, 0, 21], rot: Math.PI, tint: "#E3CFAD" },
  { pos: [13, 0, 21], rot: Math.PI, tint: "#EAD7B5" },
  { pos: [-34, 0, -0.5], rot: 0, tint: "#EBD8B7" },
  { pos: [34, 0, -0.5], rot: 0, tint: "#E7DCC8" },
];

const R = ROOF_Y;
export const PATHS = {
  bulbs: [[0.45, R + 0.06, PANEL_Z + 0.05], [0.25, R + 0.04, 1.8], [-0.1, R + 0.04, 2.1], [-3.4, R + 0.04, 2.1]] as V3[],
  acDirect: [[-3.4, R + 0.04, 2.1], [-3.75, R + 0.04, 2.15], [-3.85, R + 0.25, 2.2]] as V3[],
  string: [
    [-5.2, R + 0.05, -0.85],
    [5.2, R + 0.05, -0.85],
    [5.55, R + 0.06, -0.8],
    [5.55, R + 0.06, 4.15],
    [5.78, R - 0.2, 4.6],
    [5.78, 2.4, 4.6],
    [5.5, 2.1, 4.6],
    [4.8, 2.05, 4.6],
  ] as V3[],
  acOut: [[4.0, 1.75, 4.6], [3.7, 1.72, 4.6], [3.4, 1.7, 4.6]] as V3[],
  drop: [[POLE_X, 7.2, POLE_Z - 0.1], [7.6, 4.4, 7.3], [METER[0], METER[1] + 0.3, METER[2] + 0.12]] as V3[],
  meterToBreaker: [[METER[0], METER[1] - 0.45, METER[2] - 0.1], [5.8, 0.06, 6.3], [3.3, 0.06, 5.0], [3.1, 1.3, 4.6]] as V3[],
  line: [-60, -30, 0, 30, 60].map((x) => [x, 7.36, POLE_Z] as V3),
  battery: [[5.3, 1.3, 4.62], [5.0, 1.65, 4.62], [4.6, 1.6, 4.62]] as V3[],
  toWorker: [[POLE_X, 7.48, POLE_Z], [5, 7.48, POLE_Z], [1.4, 7.48, POLE_Z]] as V3[],
  wireDC: [[WIRES[0] + 2.6, WIRES[1] + 0.6, 0], [WIRES[0] - 2.6, WIRES[1] + 0.6, 0]] as V3[],
  wireAC: [[WIRES[0] + 2.6, WIRES[1] - 1.4, 0], [WIRES[0] - 2.6, WIRES[1] - 1.4, 0]] as V3[],
};

// ---------------------------------------------------------------- state
export type Pose = { pos: V3; target: V3 };

export type WorldState = {
  cam: Pose;
  sky: number; // 0 day · 0.55 afternoon · 1 sunset · 2 night
  sunDir: V3; // direction the light comes from
  haze: number; // dust storm 0 … 1
  // roof build
  panels: { lift: number | null; tilt: number; rails: number; dust: number; shade: number; flag: number }[];
  bulbs: { scale: number; lit: number }[];
  bulbCable: number;
  acScale: number;
  acSpin: number;
  plug: number; // 0 … 1 connector close-up
  stringCable: number;
  // flows (0 = none)
  flowBulbs: number;
  flowString: number;
  stringSpeed: number;
  flowAcOut: number;
  flowDrop: number; // + into the house, − out to the street
  flowLine: number;
  flowToWorker: number;
  flowBattery: number; // + charging, − discharging
  surplusColor: boolean;
  // equipment
  inverterY: number | null;
  inverterMode: ScreenMode;
  hybridY: number | null;
  hybridMode: ScreenMode;
  breaker: number;
  gridRise: number;
  dropCable: number;
  meterIn: number;
  meterMode: "old" | "two-way" | "net";
  meterImp: number;
  meterExp: number;
  batteries: number;
  charge: number;
  lights: number;
  neighborLights: number;
  // street drama
  truck: number; // 0 hidden … 1 parked
  boom: number;
  shock: number;
  wave: number;
  // inserts
  wireAC: number;
  wireDC: number;
  motorSpin: number;
  motorCoils: number;
  motorJitter: number;
  // sun diagram
  sunArc: number; // −1 hidden, else 0 … 1 position along the arc
  rays: number; // 0 none · 1 slanted (flat panels) · 2 head-on (tilted)
  compass: number;
  angleMark: number;
  // panel face close-up
  bypass: number;
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Every story beat, as a frame number. Shared by the 3D world, overlays and sound effects. */
export const eventsOf = (c: Clock) => {
  const S = (id: string) => c.start[id] ?? 0;
  const at = (id: string, w: number | string, fb = 0.5) => cue(c, id, w, fb);
  return {
    hookCut: at("hook", "أول", 0.3),
    build: at("hook", "خلنا", 0.62),
    panel1: at("one-panel", "بلوح", 0.1),
    bulb1: at("one-panel", "بلمبة", 0.4),
    lit1: at("one-panel", "ومبروك", 0.6),
    bulbsMore: at("more-power", "كم", 0.25),
    ac: at("more-power", "والمكيف", 0.6),
    row: at("series", "عشرة", 0.05),
    plug: at("series", "وتشبك", 0.25),
    x10: at("series", "عشرة#2", 0.5),
    term1: at("series", "التوصيل", 0.8),
    dust: S("flat"),
    sunArc: at("flat", "والشمس", 0.5),
    tilt: at("tilt", "فتركّبها", 0.05),
    side: at("tilt", "بزاوية", 0.3),
    angle: at("tilt", "خمس", 0.5),
    clean: at("tilt", "والغبار", 0.8),
    dc: S("dc-ac"),
    ac2: at("dc-ac", "وبيتك", 0.35),
    motor: at("dc-ac", "وعلى", 0.72),
    noSpin: at("dc-ac", "يدور", 0.88),
    invDrop: at("inverter", "جهاز", 0.15),
    invOn: at("inverter", "يقلب", 0.35),
    motorOn: at("inverter", "وهذا", 0.7),
    night: S("night"),
    grid: at("grid", "موصول", 0.08),
    gridDay: at("grid", "بالنهار", 0.5),
    gridNight: at("grid", "وبالليل", 0.68),
    noon: S("surplus"),
    surplusOut: at("surplus", "والزايد", 0.55),
    meterClose: S("meter"),
    twoWay: at("meter", "عداد", 0.15),
    imp: at("meter", "تسحبه", 0.35),
    exp: at("meter", "تصدّره", 0.55),
    bill: at("meter", "والفايض", 0.72),
    shade: at("shade", "ظل", 0.15),
    flagged: at("shade", "هاللوح", 0.45),
    slow: at("shade", "يبطّئ", 0.55),
    box: at("bypass", "الصندوق", 0.12),
    detour: at("bypass", "طريق", 0.45),
    rowOk: at("bypass", "فالظل", 0.75),
    outage: S("lineworker"),
    truck: at("lineworker", "فني", 0.45),
    ifSend: at("lineworker", "لو", 0.4),
    shock: at("lineworker", "ويتكهرب", 0.9),
    watch: S("anti-islanding"),
    trip: at("anti-islanding", "انقطعت", 0.3),
    safe: at("anti-islanding", "يعني", 0.6),
    dark: S("batteries"),
    swap: at("hybrid", "فتبدّل", 0.05),
    batt: at("hybrid", "بطاريات", 0.2),
    blackout: at("hybrid", "انقطعت", 0.45),
    wave: at("hybrid", "فالفني", 0.65),
    finale: at("hybrid", "وهذا", 0.85),
    cta: S("cta"),
  };

};
export type Events = ReturnType<typeof eventsOf>;

type Shot = { at: number; from: Pose; to: Pose; dur: number };

export const worldAt = (frame: number, c: Clock): WorldState => {
  const fps = c.fps;
  const s = (sec: number) => sec * fps;
  const S = (id: string) => c.start[id] ?? 0;
  const after = (f: number) => frame >= f;
  const ramp = (a: number, len = s(0.6)) => interpolate(frame, [a, a + Math.max(1, len)], [0, 1], { ...clamp, easing: Easing.bezier(0.33, 1, 0.68, 1) });
  const pop = (a: number) => (frame < a ? 0 : spring({ frame: frame - a, fps, config: { damping: 11, stiffness: 170 } }));
  const drop = (a: number, h = 5) => (frame < a ? null : Math.max(0, h * (1 - spring({ frame: frame - a, fps, config: { damping: 10, stiffness: 160 } }))));
  const between = (a: number, b: number) => frame >= a && frame < b;

  const E = eventsOf(c);
  const teaser = frame < E.build;

  // ------------------------------------------------ sky / light
  const skyKeys: [number, number][] = [
    [0, 0],
    [E.night - 1, 0],
    [E.night + s(1.2), 2],
    [E.grid, 2],
    [E.gridDay - s(0.2), 2],
    [E.gridDay + s(0.8), 0],
    [E.gridNight - s(0.1), 0],
    [E.gridNight + s(1.0), 2],
    [E.noon, 2],
    [E.noon + s(0.9), 0],
    [S("shade"), 0],
    [S("shade") + s(1), 0.55],
    [S("lineworker") - s(0.6), 0.55],
    [S("lineworker"), 0],
    [E.dark, 0],
    [E.dark + s(1.4), 1.35],
    [E.swap, 1.35],
    [E.swap + s(0.8), 0],
    [E.blackout, 0],
    [E.blackout + s(1.6), 1.7],
    [E.cta + s(1.5), 2],
  ];
  const sky = interpolate(frame, skyKeys.map((k) => k[0]), skyKeys.map((k) => k[1]), clamp);
  const daylight = Math.max(0, 1 - sky / 1.2);
  const afternoon = interpolate(frame, [S("shade"), S("shade") + s(1), S("lineworker") - s(0.6), S("lineworker")], [0, 1, 1, 0], clamp);
  const sunDir = lerp3([0.25, 0.85, 0.47], [-0.15, 0.33, 0.93], afternoon);
  const haze = interpolate(frame, [E.dust, E.dust + s(0.8), E.sunArc - s(0.2), E.sunArc + s(0.4)], [0, 1, 1, 0], clamp);

  // ------------------------------------------------ roof build
  const built = !teaser;
  const rowAt = (i: number) => {
    if (i === FIRST_PANEL) return E.panel1;
    const order = [4, 6, 3, 7, 2, 8, 1, 9, 0].indexOf(i);
    return E.row + order * s(0.12);
  };
  const tiltAt = (i: number) => E.tilt + Math.abs(i - 4.5) * s(0.06);
  const tiltK = (i: number) => (teaser ? 1 : ramp(tiltAt(i), s(0.9)));
  const dustK = teaser ? 0 : interpolate(frame, [E.dust + s(0.3), E.dust + s(2.5), E.clean, E.clean + s(1.2)], [0, 1, 1, 0], clamp);
  const shadeK = interpolate(frame, [E.shade, E.shade + s(0.8), S("lineworker") - s(0.6), S("lineworker")], [0, 1, 1, 0], clamp);
  const flagK = interpolate(frame, [E.flagged, E.flagged + s(0.3), E.rowOk, E.rowOk + s(0.5)], [0, 1, 1, 0], clamp);
  const panels = new Array(PANEL_COUNT).fill(0).map((_, i) => {
    const t = tiltK(i);
    return {
      lift: teaser ? 0 : built ? drop(rowAt(i), 5) : null,
      tilt: TILT_RIYADH * t,
      rails: t,
      dust: dustK,
      shade: i === SHADED ? shadeK : 0,
      flag: i === SHADED ? flagK : 0,
    };
  });

  const bulbs = BULBS.map((_, i) => {
    const a = i === 0 ? E.bulb1 : E.bulbsMore + (i - 1) * s(0.12);
    const gone = interpolate(frame, [E.dust - s(0.1), E.dust + s(0.3)], [1, 0], clamp);
    return {
      scale: built ? pop(a) * gone : 0,
      lit: (i === 0 ? after(E.lit1) : after(E.bulbsMore + s(0.7))) && frame < E.dust ? 1 : 0,
    };
  });
  const bulbCable = built && frame < E.dust ? ramp(E.bulb1 + s(0.1), s(0.5)) : 0;

  // ------------------------------------------------ the electrical system
  const inverterGone = frame >= E.swap + s(0.15);
  const inverterIn = teaser || (after(E.invDrop) && !inverterGone);
  const inverterLift = teaser ? 0 : after(E.swap) ? -ramp(E.swap, s(0.4)) * 6 : drop(E.invDrop, 4);
  const hybrid = after(E.swap + s(0.35));
  const gridUp = teaser || after(E.grid);
  const gridRise = teaser ? 1 : pop(E.grid);
  const dropCable = teaser ? 1 : ramp(E.grid + s(0.4), s(0.7));
  const meterIn = teaser ? 1 : pop(E.grid + s(0.6));
  const streetDead =
    (teaser && after(E.hookCut)) || between(E.outage, E.dark) || (between(E.dark, E.swap) || after(E.blackout));
  const gridAlive = gridUp && !streetDead;
  const inverterOn = (teaser && !after(E.hookCut)) || (after(E.invOn) && !teaser);
  const tripped = (teaser && after(E.hookCut)) || (after(E.trip) && frame < E.swap) || (between(E.outage, E.trip) && false);

  // Inverter screen
  let inverterMode: ScreenMode = "off";
  if (inverterOn) inverterMode = "sine";
  if (between(E.watch, E.trip)) inverterMode = "watch";
  if (tripped) inverterMode = "alert";
  if (between(E.night + s(0.6), E.grid) || (sky > 1.4 && !gridAlive && !hybrid)) inverterMode = tripped ? "alert" : "off";
  if (between(E.outage, E.watch)) inverterMode = "sine"; // the "what if it kept sending" story
  const hybridMode: ScreenMode = hybrid ? (after(E.blackout) ? "battery" : "sine") : "off";

  // Power at the panels
  const sunPower = daylight * (teaser ? (after(E.hookCut) ? 0 : 1) : 1);
  const systemDC = !teaser && after(E.invOn) ? 1 : 0;
  const producing = (teaser ? !after(E.hookCut) : systemDC > 0) && daylight > 0.3 && !(tripped && !hybrid);
  const flowString = producing || (!teaser && between(E.x10, E.dc) && daylight > 0.3) ? Math.min(1, sunPower * 1.2) : 0;
  const stringSpeed = between(E.slow, E.rowOk) ? 0.12 : 0.5;
  const flowAcOut = producing || (hybrid && after(E.batt)) ? 1 : 0;
  const flowBulbs = between(E.lit1 - s(0.1), E.dust) ? 1 : 0;

  // Grid flow: + into the house, − out to the street
  let flowDrop = 0;
  if (gridAlive && between(E.grid + s(1.0), E.gridDay)) flowDrop = 1;
  if (gridAlive && after(E.gridNight) && frame < E.noon + s(0.6)) flowDrop = 1;
  if (between(E.surplusOut, E.meterClose)) flowDrop = -1;
  if (between(E.imp, E.exp) && frame < E.bill) flowDrop = 1;
  if (between(E.exp, E.shade)) flowDrop = -1;
  if (between(E.ifSend, E.watch)) flowDrop = -1;
  if (teaser && !after(E.hookCut)) flowDrop = -1;
  const surplusColor = flowDrop < 0;
  const flowLine = gridAlive ? 1 : 0;

  // Meter
  const meterMode: WorldState["meterMode"] = after(E.twoWay) || teaser ? "two-way" : "old";
  const meterImp = 412 + interpolate(frame, [E.imp, E.exp], [0, 118], clamp);
  const meterExp = interpolate(frame, [E.exp, E.bill], [0, 395], clamp);

  // Batteries
  const batteries = interpolate(frame, [E.batt, E.batt + s(0.9)], [0, 3], clamp);
  const charge = interpolate(frame, [E.batt + s(0.6), E.blackout, E.cta + s(4)], [0.2, 1, 0.82], clamp);
  const flowBattery = !hybrid || batteries < 2.5 ? 0 : frame < E.blackout ? 1 : -1;

  // Lights
  const housePowered = (gridAlive || producing || (hybrid && after(E.batt))) && !(teaser && after(E.hookCut));
  const lights = sky > 0.9 && housePowered ? 1 : 0;
  const neighborLights = sky > 0.9 && gridAlive ? 1 : 0;

  // AC load
  const acScale = teaser ? 1 : pop(E.ac);
  const acSpin = (housePowered && (after(E.motorOn) || teaser)) || (hybrid && after(E.batt)) ? 1 : 0;

  // Street drama
  const truckIn = between(E.truck - s(0.2), E.dark) ? 1 : 0;
  const boom = ramp(E.truck, s(1.2));
  const shock = between(E.shock, E.watch) ? 1 : 0;
  const wave = between(E.safe + s(0.6), E.dark) || after(E.wave) ? 1 : 0;
  const truckFinale = after(E.blackout) ? 1 : 0;

  // Inserts
  const wireDC = ramp(E.dc, s(0.5));
  const wireAC = ramp(E.ac2, s(0.5));
  const motorCoils = between(E.motor, E.invDrop) || after(E.motorOn) ? 1 : 0;
  const motorJitter = between(E.motor, E.invDrop) ? 1 : 0;
  const motorSpin = after(E.motorOn) ? interpolate(frame, [E.motorOn, E.motorOn + s(0.8)], [0, 1], clamp) : 0;

  // Sun diagram
  const sunArc = between(E.sunArc, E.side + s(0.1)) ? interpolate(frame, [E.sunArc, E.sunArc + s(2.4)], [0, 0.5], clamp) : -1;
  const rays = between(E.sunArc + s(1.2), E.tilt + s(0.5)) ? 1 : between(E.tilt + s(0.5), S("dc-ac")) ? 2 : 0;
  const compass = between(E.sunArc - s(0.3), E.tilt) ? pop(E.sunArc - s(0.3)) : 0;
  const angleMark = between(E.angle - s(0.2), S("dc-ac")) ? pop(E.angle - s(0.2)) : 0;
  const bypass = between(E.detour, E.rowOk + s(0.2)) ? ramp(E.detour, s(0.5)) : 0;

  // ------------------------------------------------ camera
  const P = (pos: V3, target: V3): Pose => ({ pos, target });
  const rowWide = P([8.2, 9.2, 9.6], [0, 3.9, 0.3]);
  const front = P([9.5, 6.8, 18], [0.5, 2.8, 2.5]);
  const facade = P([6.6, 2.5, 6.3], [3.9, 1.8, 4.5]);
  const street = P([14.5, 6.2, 25], [0.5, 4, 8]);
  const shots: Shot[] = [
    { at: 0, from: P([22, 19, 32], [0, 2.5, 2]), to: P([14, 12.5, 22.5], [0, 3, 2.5]), dur: E.hookCut - 0 + s(0.3) },
    { at: E.hookCut + s(0.25), from: P([6.6, 2.6, 6.45], [4.1, 1.9, 4.5]), to: P([6.1, 2.4, 6.3], [4.1, 1.9, 4.5]), dur: s(1.0) },
    { at: E.build, from: P([0.6, 24, 12], [0.2, 3.9, 1.0]), to: P([2.6, 5.9, 5.0], [0.2, 4.1, 1.0]), dur: s(1.3) },
    { at: E.bulb1 + s(0.2), from: P([2.6, 5.9, 5.0], [0.2, 4.1, 1.0]), to: P([2.0, 5.5, 4.6], [0.0, 4.05, 1.3]), dur: s(3) },
    { at: E.bulbsMore, from: P([0.4, 7.2, 9.2], [-1.6, 4.0, 1.6]), to: P([-0.4, 7.6, 10.2], [-1.9, 4.0, 1.7]), dur: s(2.5) },
    { at: E.ac - s(0.1), from: P([-0.2, 7.8, 10.8], [-1.9, 4.0, 1.8]), to: P([-0.6, 8.2, 11.4], [-2.0, 4.0, 1.8]), dur: s(2) },
    { at: E.row, from: P([9.5, 10, 10], [-0.8, 3.8, 0.4]), to: rowWide, dur: s(1.4) },
    { at: E.plug, from: P([1.75, R + 1.15, -2.5], [1.05, R + 0.1, -1.05]), to: P([1.55, R + 0.95, -2.15], [1.05, R + 0.1, -1.05]), dur: s(1.6) },
    { at: E.x10, from: P([8.6, 9.2, 9.6], [-1.0, 3.8, 0.4]), to: rowWide, dur: s(2.2) },
    { at: S("flat"), from: P([4.6, 7.6, 6.2], [0.4, 3.9, 0.1]), to: P([3.8, 6.9, 5.4], [0.2, 3.9, 0.1]), dur: s(2.5) },
    { at: E.sunArc - s(0.3), from: P([0.8, 25, -3.5], [0.3, 4.2, 3.0]), to: P([0.7, 23, -2.8], [0.3, 4.2, 3.0]), dur: s(3) },
    { at: E.tilt, from: P([7.8, 8.2, 8.6], [0, 4.0, 0.2]), to: P([7.0, 7.4, 7.8], [0, 4.0, 0.2]), dur: s(1.6) },
    { at: E.side, from: P([9.4, 6.5, 1.2], [3.8, 4.45, 0.3]), to: P([8.6, 6.2, 1.0], [3.8, 4.45, 0.3]), dur: s(3) },
    { at: E.clean, from: P([5.0, 7.0, 6.0], [0.6, 4.2, 0.0]), to: P([4.2, 6.6, 5.2], [0.6, 4.2, 0.0]), dur: s(2.5) },
    { at: E.dc, from: P([WIRES[0], -0.2, 8.2], [WIRES[0], -0.2, 0]), to: P([WIRES[0], -0.2, 7.4], [WIRES[0], -0.2, 0]), dur: s(3) },
    { at: E.motor, from: P([MOTOR[0] + 0.6, 0.4, 7.6], MOTOR), to: P([MOTOR[0] + 0.2, 0.2, 6.3], MOTOR), dur: s(2.5) },
    { at: S("inverter"), from: P([7.4, 3.2, 6.5], [4.2, 2.0, 4.5]), to: facade, dur: s(1.0) },
    { at: E.motorOn, from: P([MOTOR[0] - 0.5, 0.3, 7.0], MOTOR), to: P([MOTOR[0] - 0.2, 0.1, 6.0], MOTOR), dur: s(2) },
    { at: E.night, from: P([10.5, 7.2, 19], [0.5, 2.8, 2.5]), to: front, dur: s(2.2) },
    { at: E.grid, from: P([17, 8, 25], [4.5, 3.6, 5.5]), to: P([14, 7, 21.5], [4.5, 3.6, 6]), dur: s(3) },
    { at: E.noon, from: P([11, 6.5, 16], [3, 2.6, 6]), to: P([9.4, 5.2, 14], [3, 2.6, 6]), dur: s(2.5) },
    { at: E.meterClose, from: P([METER[0] + 0.5, 1.6, 9.4], METER), to: P([METER[0] + 0.1, 1.5, 8.0], METER), dur: s(1.4) },
    { at: S("shade"), from: P([-0.6, 8.6, 6.8], [-4.5, 4.3, 1.3]), to: P([-1.4, 7.9, 6.0], [-4.6, 4.3, 1.3]), dur: s(3) },
    { at: E.slow, from: P([7.8, 7.6, 6.4], [-1.5, 3.9, -0.2]), to: P([7.0, 7.0, 5.6], [-1.8, 3.9, -0.2]), dur: s(3) },
    // behind the panel (north of the row), clear of the stair room (z < -2.1 is inside it)
    { at: E.box, from: P([-5.2, R + 0.5, -1.75], [panelX(SHADED), R + 0.62, -0.36]), to: P([-5.0, R + 0.45, -1.45], [panelX(SHADED), R + 0.62, -0.36]), dur: s(1.4) },
    { at: E.detour - s(0.4), from: P([panelX(SHADED) + 0.15, R + 2.3, 2.7], [panelX(SHADED), R + 0.4, 0.15]), to: P([panelX(SHADED) + 0.1, R + 2.15, 2.4], [panelX(SHADED), R + 0.4, 0.15]), dur: s(2.5) },
    { at: E.rowOk, from: P([4.6, 8.8, 7.4], [-2.0, 4.0, 0.3]), to: P([3.8, 8.2, 6.6], [-2.0, 4.0, 0.3]), dur: s(2.5) },
    { at: E.outage, from: P([18, 7, 29], [0.5, 4, 8]), to: street, dur: s(2.2) },
    { at: E.ifSend, from: P([9.5, 6.4, 16.5], [3.6, 5.2, 8.2]), to: P([8.6, 6.8, 15.2], [3.6, 5.4, 8.2]), dur: s(3) },
    { at: E.truck - s(0.3), from: P([8.6, 8.4, 19.5], [2.4, 6.6, 9.0]), to: P([7.4, 8.2, 17.6], [2.2, 6.9, 9.0]), dur: s(3) },
    { at: E.watch, from: P([6.2, 2.4, 6.4], INVERTER), to: P([5.5, 2.2, 6.1], INVERTER), dur: s(1.6) },
    { at: E.safe, from: P([15, 7.5, 26], [0.5, 3.6, 7]), to: P([13, 7, 23], [0.5, 3.6, 7]), dur: s(3) },
    { at: E.dark, from: P([20, 14, 30], [0, 2.5, 6]), to: P([16, 11, 25], [0, 2.5, 6]), dur: s(3) },
    { at: E.swap, from: P([7.6, 2.6, 6.5], [4.7, 1.3, 4.5]), to: P([7.3, 2.4, 6.45], [4.75, 1.25, 4.5]), dur: s(2) },
    { at: E.blackout, from: P([16, 8, 26], [0.5, 3.2, 7]), to: P([13, 7.2, 22], [0.5, 3.2, 7]), dur: s(3) },
    { at: E.finale, from: P([13, 7.2, 22], [0.5, 3.2, 7]), to: P([24, 21, 34], [0, 2, 4]), dur: s(5) },
  ];
  let shot = shots[0];
  for (const sh of shots) if (frame >= sh.at) shot = sh;
  const t = interpolate(frame, [shot.at, shot.at + Math.max(1, shot.dur)], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  let cam: Pose = { pos: lerp3(shot.from.pos, shot.to.pos, t), target: lerp3(shot.from.target, shot.to.target, t) };
  // gentle hand-held drift so no frame is ever frozen
  const drift = Math.sin(frame / 47) * 0.05;
  cam = { pos: [cam.pos[0] + drift, cam.pos[1] + Math.cos(frame / 53) * 0.04, cam.pos[2]], target: cam.target };
  if (shock) {
    const k = 0.07;
    cam = { pos: [cam.pos[0] + Math.sin(frame * 2.1) * k, cam.pos[1] + Math.cos(frame * 2.7) * k, cam.pos[2]], target: cam.target };
  }

  return {
    cam,
    sky,
    sunDir,
    haze,
    panels,
    bulbs,
    bulbCable,
    acScale,
    acSpin,
    plug: ramp(E.plug + s(0.5), s(0.5)),
    stringCable: teaser ? 1 : ramp(E.row + s(1.3), s(0.8)),
    flowBulbs,
    flowString,
    stringSpeed,
    flowAcOut,
    flowDrop,
    flowLine,
    flowToWorker: between(E.ifSend + s(0.6), E.watch) ? 1 : 0,
    flowBattery,
    surplusColor,
    inverterY: inverterIn ? inverterLift : null,
    inverterMode,
    hybridY: hybrid ? drop(E.swap + s(0.35), 4) : null,
    hybridMode,
    breaker: teaser ? 1 : pop(E.invDrop + s(0.2)),
    gridRise,
    dropCable,
    meterIn,
    meterMode,
    meterImp,
    meterExp,
    batteries,
    charge,
    lights,
    neighborLights,
    truck: Math.max(truckIn, truckFinale),
    boom: truckFinale ? 1 : boom,
    shock,
    wave,
    wireAC,
    wireDC,
    motorSpin,
    motorCoils,
    motorJitter,
    sunArc,
    rays,
    compass,
    angleMark,
    bypass,
  };
};

