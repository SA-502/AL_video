import { Easing, interpolate, spring } from "remotion";
import type { LoadState } from "../../three/objects";
import type { V3 } from "../../three/toon";
import type { SceneTiming } from "../timing";

/**
 * The whole 3D story as a function of the global frame.
 * Every scene adds to one persistent world, the way a "build it" video does.
 */

export type Timeline = { start: Record<string, number>; dur: Record<string, number>; order: string[] };

export const makeTimeline = (timings: SceneTiming[]): Timeline => {
  const start: Record<string, number> = {};
  const dur: Record<string, number> = {};
  let cursor = 0;
  for (const t of timings) {
    start[t.id] = cursor;
    dur[t.id] = t.durationInFrames;
    cursor += t.durationInFrames;
  }
  return { start, dur, order: timings.map((t) => t.id) };
};

export const POS = {
  fridge: [-1.6, 0, 0] as V3,
  panel: [1.7, 0, 0] as V3,
  inverter: [0, 0, 0.3] as V3,
  battery: [0, 0, 1.5] as V3,
  house: [0, 0, -11] as V3,
  hybrid: [1.6, 0.2, -7.32] as V3,
  pylon: [-13, 0, -9] as V3,
};

export const CABLES = {
  direct: [[1.45, 0.6, 0], [1.0, 0.05, 0.55], [-0.2, 0.05, 0.65], [-0.9, 0.05, 0.45], [-1.15, 0.4, 0.15]] as V3[],
  panel: [[1.45, 0.6, 0], [1.0, 0.05, 0.55], [0.62, 0.05, 0.55], [0.37, 0.9, 0.3]] as V3[],
  out: [[-0.37, 0.9, 0.3], [-0.62, 0.05, 0.55], [-0.9, 0.05, 0.45], [-1.15, 0.4, 0.15]] as V3[],
  battery: [[0.05, 0.62, 0.46], [0.1, 0.05, 0.95], [0.28, 0.75, 1.5]] as V3[],
  roof: [[2.4, 4.0, -10], [2.7, 4.45, -7.6], [2.3, 3.0, -7.4], [1.97, 1.45, -7.35]] as V3[],
  grid: [[-11.3, 7.5, -9], [-8, 5.0, -8.4], [-4.6, 3.6, -7.6]] as V3[],
  gridFar: [[-14.7, 7.5, -9], [-25, 5.5, -9], [-40, 7.5, -9]] as V3[],
};

export const ROOF_PANELS: V3[] = [-0.2, 1.8, 3.7].flatMap((x) =>
  [-2.5, -1.1, 0.3, 1.7].map((z) => [x, 3.8, z] as V3),
);

export const NEIGHBORS: { pos: V3; rot: number; tint: string }[] = [
  { pos: [15, 0, -12], rot: -0.3, tint: "#EAD3AE" },
  { pos: [-25, 0, -15], rot: 0.35, tint: "#E7DCC8" },
  { pos: [-12, 0, -27], rot: 0.1, tint: "#F0DDBD" },
  { pos: [1, 0, -29], rot: 0, tint: "#E3CFAD" },
  { pos: [13, 0, -27], rot: -0.12, tint: "#EAD7B5" },
  { pos: [27, 0, -25], rot: -0.3, tint: "#E7DCC8" },
  { pos: [-27, 0, -36], rot: 0.25, tint: "#EBD8B7" },
  { pos: [-9, 0, -43], rot: 0.05, tint: "#E3CFAD" },
  { pos: [8, 0, -44], rot: -0.05, tint: "#F0DDBD" },
  { pos: [25, 0, -41], rot: -0.25, tint: "#EAD3AE" },
];

type Pose = { pos: V3; target: V3 };
const START_POSE: Pose = { pos: [0, 12, 24], target: [0, 1, 0] };
// Camera pose reached at the END of each scene; each scene glides from the previous pose.
const POSES: Record<string, Pose> = {
  hook: { pos: [0.3, 3.0, 9.2], target: [0.1, 0.9, 0] },
  problem1: { pos: [-0.6, 2.4, 5.6], target: [-1.3, 1.3, 0] },
  solution1: { pos: [0.8, 3.0, 8.0], target: [0, 0.9, 0.2] },
  problem2: { pos: [-2.5, 2.4, 7.8], target: [0.3, 1.5, -2] },
  solution2: { pos: [1.6, 2.8, 7.2], target: [0, 0.8, 0.8] },
  problem3: { pos: [7.5, 6.5, 17], target: [0, 2.2, -7] },
  solution3: { pos: [-6.5, 11, 4.5], target: [0.8, 3.4, -10] },
  payoff: { pos: [15, 25, 27], target: [0, 0, -19] },
  cta: { pos: [18, 28, 32], target: [0, 0, -20] },
};

export type WorldState = {
  sky: number; // 0 day, 1 sunset, 2 night
  panelIn: number;
  fridgeIn: number;
  fridge: LoadState;
  directDraw: number;
  directOpacity: number;
  flowDirect: number;
  inverterY: number | null;
  inverterOn: boolean;
  invCable: number;
  flowPanel: number;
  flowOut: number;
  batteryY: number | null;
  battCable: number;
  charge: number;
  flowBattIn: number;
  flowBattOut: number;
  houseRise: number;
  acIn: [number, number, number];
  acOn: boolean;
  lights: number;
  roofPanelY: (number | null)[];
  hybridIn: number;
  roofCable: number;
  flowRoof: number;
  pylonRise: number;
  gridDraw: number;
  flowGrid: number;
  neighbors: number[];
  cam: Pose;
};

const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export const worldAt = (frame: number, fps: number, T: Timeline): WorldState => {
  const s = (sec: number) => sec * fps;
  const S = (id: string) => T.start[id] ?? 0;
  const D = (id: string) => T.dur[id] ?? 1;
  const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
  const ramp = (a: number, len: number) =>
    interpolate(frame, [a, a + Math.max(1, len)], [0, 1], { ...clamp, easing: Easing.bezier(0.33, 1, 0.68, 1) });
  const pop = (at: number) => (frame < at ? 0 : spring({ frame: frame - at, fps, config: { damping: 11, stiffness: 150 } }));
  // Drops an object from `h` metres and bounces it on landing; null = not in the world yet.
  const drop = (at: number, h = 7) =>
    frame < at ? null : Math.max(0, h * (1 - spring({ frame: frame - at, fps, config: { damping: 9, stiffness: 120 } })));

  // --- Sky: day → sunset → night → day (time-lapse) → … → sunset finale
  const p2 = S("problem2");
  const s2 = S("solution2");
  const s2mid = s2 + D("solution2") * 0.5;
  const p3 = S("problem3");
  const pay = S("payoff");
  let sky = 0;
  if (frame >= p2 && frame < s2) sky = interpolate(frame, [p2 + s(0.4), p2 + s(1.6), p2 + s(2.8)], [0, 1, 2], clamp);
  else if (frame >= s2 && frame < p3)
    sky = interpolate(frame, [s2, s2 + s(1.2), s2mid, s2mid + s(0.7), s2mid + s(1.4)], [2, 0, 0, 1, 2], clamp);
  else if (frame >= p3 && frame < pay) sky = interpolate(frame, [p3, p3 + s(1.2)], [2, 0], clamp);
  else if (frame >= pay) sky = interpolate(frame, [pay + s(0.5), pay + D("payoff")], [0, 1], clamp);
  const daylight = Math.max(0, 1 - sky);
  const isNight = sky > 1.4;

  // --- Act 1: panel + fridge, the wrong direct connection
  const panelIn = pop(S("hook") + s(0.3));
  const fridgeIn = pop(S("hook") + s(0.7));
  const p1 = S("problem1");
  const s1 = S("solution1");
  const directDraw = ramp(p1 + s(0.2), s(1.0));
  const invLand = s1 + s(0.25);
  const directOpacity = frame < s1 ? 1 : 1 - ramp(invLand + s(0.35), s(0.2));
  const flowDirect = frame >= p1 + s(1.2) && frame < s1 ? 1 : 0;
  const broken = frame >= p1 + s(1.4) && frame < invLand + s(0.6);

  // --- Act 2: inverter
  const inverterY = drop(invLand);
  const invCable = ramp(invLand + s(0.7), s(0.6));
  const powered = frame >= invLand + s(1.4);

  // --- Act 3: battery
  const battLand = s2 + s(0.3);
  const batteryY = drop(battLand, 6);
  const battCable = ramp(battLand + s(0.6), s(0.4));
  const hasBattery = frame >= battLand + s(1.0);
  let charge = 0;
  if (hasBattery) {
    if (frame < p3) {
      charge = interpolate(frame, [s2 + s(1.3), s2mid, s2mid + s(1.4), p3], [0.15, 1, 1, 0.7], clamp);
    } else {
      charge = interpolate(frame, [p3, p3 + s(3)], [0.7, 1], clamp);
    }
  }
  const charging = hasBattery && daylight > 0.3 && charge < 0.999;
  const discharging = hasBattery && daylight <= 0.3;

  const fridgeOn = powered && (daylight > 0.25 || hasBattery);
  const fridge: LoadState = broken ? "broken" : fridgeOn ? "on" : "off";
  const flowPanel = powered ? Math.min(1, daylight * 1.3) : 0;
  const flowOut = fridgeOn ? 1 : 0;

  // --- Act 4: the house (escalation) and the hybrid system
  const houseRise = pop(p3 + s(0.9));
  const acIn: [number, number, number] = [pop(p3 + s(2.0)), pop(p3 + s(2.4)), pop(p3 + s(2.8))];
  const s3 = S("solution3");
  const roofPanelY = ROOF_PANELS.map((_, i) => drop(s3 + s(0.3) + i * s(0.16), 6));
  const panelsDone = s3 + s(0.3) + ROOF_PANELS.length * s(0.16) + s(0.5);
  const hybridIn = pop(panelsDone);
  const roofCable = ramp(panelsDone + s(0.3), s(0.6));
  const pylonRise = pop(panelsDone + s(0.9));
  const gridDraw = ramp(panelsDone + s(1.3), s(0.8));
  const systemOn = frame >= panelsDone + s(2.1);
  const flowRoof = systemOn ? Math.min(1, daylight * 1.3) : 0;
  const flowGrid = systemOn ? 0.6 + 0.4 * (1 - daylight) : 0;
  const lights = frame >= pay + D("payoff") * 0.45 ? 1 : 0;

  // --- Finale: the whole neighbourhood goes solar
  const neighbors = NEIGHBORS.map((_, i) => pop(pay + s(0.4) + i * s(0.22)));

  // --- Camera
  const idx = Math.max(0, T.order.findIndex((id, i) => frame >= S(id) && (i === T.order.length - 1 || frame < S(T.order[i + 1]))));
  const id = T.order[idx] ?? "hook";
  const from = idx === 0 ? START_POSE : POSES[T.order[idx - 1]] ?? START_POSE;
  const to = POSES[id] ?? from;
  const t = interpolate(frame, [S(id), S(id) + D(id)], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const cam = { pos: lerp3(from.pos, to.pos, t), target: lerp3(from.target, to.target, t) };

  return {
    sky,
    panelIn,
    fridgeIn,
    fridge,
    directDraw,
    directOpacity,
    flowDirect,
    inverterY,
    inverterOn: powered,
    invCable,
    flowPanel,
    flowOut,
    batteryY,
    battCable,
    charge,
    flowBattIn: charging ? 1 : 0,
    flowBattOut: discharging ? 1 : 0,
    houseRise,
    acIn,
    acOn: systemOn,
    lights: isNight ? 1 : lights,
    roofPanelY,
    hybridIn,
    roofCable,
    flowRoof,
    pylonRise,
    gridDraw,
    flowGrid,
    neighbors,
    cam,
  };
};
