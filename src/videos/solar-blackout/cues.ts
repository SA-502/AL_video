import type { SceneTiming } from "../timing";

/**
 * Story clock: every event in the episode is placed relative to a scene, either at a
 * fraction of the scene or at the moment a given word is spoken. That keeps the visuals
 * locked to the voice whatever voice/speed is generated.
 */
export type Clock = {
  fps: number;
  order: string[];
  start: Record<string, number>;
  dur: Record<string, number>;
  words: Record<string, SceneTiming["words"]>;
  total: number;
};

export const makeClock = (timings: SceneTiming[], fps: number): Clock => {
  const start: Record<string, number> = {};
  const dur: Record<string, number> = {};
  const words: Record<string, SceneTiming["words"]> = {};
  let cursor = 0;
  for (const t of timings) {
    start[t.id] = cursor;
    dur[t.id] = t.durationInFrames;
    words[t.id] = t.words;
    cursor += t.durationInFrames;
  }
  return { fps, order: timings.map((t) => t.id), start, dur, words, total: cursor };
};

const norm = (s: string) => s.replace(/[ً-ٰٟـ]/g, "").replace(/[،,.…:؟?!]/g, "");

/**
 * Frame of a cue inside scene `id`:
 *  - number in [0, 1]  → that fraction of the scene
 *  - string            → when the first word containing it starts (nth match with "word#2")
 * Falls back to `fallback` (a fraction) when the word is not found.
 */
export const cue = (c: Clock, id: string, at: number | string, fallback = 0.5): number => {
  const s = c.start[id] ?? 0;
  const d = c.dur[id] ?? 1;
  if (typeof at === "number") return s + d * at;
  const [needle, nth] = at.split("#");
  let seen = 0;
  for (const w of c.words[id] ?? []) {
    if (norm(w.text).includes(norm(needle))) {
      seen++;
      if (seen >= Number(nth ?? 1)) return s + (w.startMs / 1000) * c.fps;
    }
  }
  return s + d * fallback;
};

/** Index of the scene playing at `frame`. */
export const sceneAt = (c: Clock, frame: number) => {
  let idx = 0;
  c.order.forEach((id, i) => {
    if (frame >= c.start[id]) idx = i;
  });
  return idx;
};
