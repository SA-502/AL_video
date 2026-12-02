import React from "react";
import { Audio } from "@remotion/media";
import { Sequence } from "remotion";
import type { SceneTiming } from "./timing";

/**
 * Pause trimming for any voiceover (the "shorten word gaps" pass editors do in Descript or
 * auto-editor): every silence between two words that is longer than `maxGapMs` is cut down to
 * `keepMs`. The audio is played as segments of the original file, so nothing is re-encoded and it
 * works for every voice, episode and speed. Word timings move with the cuts, so captions and
 * every `cue(...)` stay in sync.
 *
 * The cut keeps keepMs/2 of silence after the last word and before the next one, so word endings
 * are never clipped (Descript's known failure).
 */

export type Segment = { fromMs: number; toMs: number; atMs: number };
export type TightTiming = SceneTiming & { segments?: Segment[] };

export const PAUSES = { maxGapMs: 320, keepMs: 160 };

export const tightenPauses = (
  t: SceneTiming,
  fps: number,
  tailSeconds: number,
  { maxGapMs, keepMs } = PAUSES,
): TightTiming => {
  if (!t.audio || t.words.length === 0) return t;
  const sourceMs = (t.durationInFrames / fps - tailSeconds) * 1000;
  const segments: Segment[] = [];
  const words = [];
  let segFrom = 0;
  let removed = 0;
  for (let i = 0; i < t.words.length; i++) {
    const w = t.words[i];
    words.push({ ...w, startMs: w.startMs - removed, endMs: w.endMs - removed });
    const next = t.words[i + 1];
    if (!next) break;
    const gap = next.startMs - w.endMs;
    if (gap > maxGapMs) {
      const cutFrom = w.endMs + keepMs / 2;
      const cutTo = next.startMs - keepMs / 2;
      segments.push({ fromMs: segFrom, toMs: cutFrom, atMs: segFrom - removed });
      removed += cutTo - cutFrom;
      segFrom = cutTo;
    }
  }
  segments.push({ fromMs: segFrom, toMs: sourceMs, atMs: segFrom - removed });
  const outMs = sourceMs - removed;
  return { ...t, words, segments, durationInFrames: Math.ceil((outMs / 1000 + tailSeconds) * fps) };
};

/** Plays a scene's voiceover with its pauses cut (falls back to one <Audio> when untouched). */
export const TightAudio: React.FC<{ timing: TightTiming; speed: number; fps: number }> = ({ timing, speed, fps }) => {
  if (!timing.audio) return null;
  const segs = timing.segments ?? [{ fromMs: 0, toMs: Number.POSITIVE_INFINITY, atMs: 0 }];
  const f = (ms: number) => Math.round((ms / 1000) * fps);
  return React.createElement(
    React.Fragment,
    null,
    segs.map((sg, i) => {
      const at = f(sg.atMs / speed);
      const len = Number.isFinite(sg.toMs) ? Math.max(1, f((sg.toMs - sg.fromMs) / speed)) : undefined;
      return React.createElement(
        Sequence,
        { key: i, from: at, durationInFrames: len, layout: "none", name: `voice ${i + 1}` },
        React.createElement(Audio, {
          src: timing.audio as string,
          playbackRate: speed,
          trimBefore: f(sg.fromMs),
          trimAfter: Number.isFinite(sg.toMs) ? f(sg.toMs) : undefined,
        }),
      );
    }),
  );
};
