import React from "react";
import { random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, fontFamily } from "../brand";
import type { Word } from "../videos/timing";

const KEYWORDS = /(إنفيرتر|بطارية|الهجين|ألواح|لوح|الشمس|تخرب|لا!|الواتساب)/;

/** One big word at a time with a thick ink outline, synced to the voiceover. */
export const BigWordCaption: React.FC<{ words: Word[]; top?: number }> = ({ words, top = 1230 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (words.length === 0) return null;
  const t = (frame / fps) * 1000;
  let current = -1;
  words.forEach((w, i) => {
    if (w.startMs <= t) current = i;
  });
  if (current < 0) return null;
  const word = words[current];
  const startFrame = Math.round((word.startMs / 1000) * fps);
  const p = spring({ frame: frame - startFrame, fps, config: { damping: 12, stiffness: 220 } });
  const text = word.text.replace(/[،,.…:]+$/, "");
  const accent = KEYWORDS.test(text);
  return (
    <div
      style={{
        position: "absolute",
        top,
        left: 40,
        right: 40,
        display: "flex",
        justifyContent: "center",
        fontFamily,
      }}
    >
      <div
        dir="rtl"
        lang="ar"
        style={{
          fontSize: 118,
          fontWeight: 900,
          color: accent ? C.sun : "white",
          WebkitTextStroke: "16px #12161f",
          paintOrder: "stroke fill",
          textShadow: "0 10px 0 rgba(0,0,0,0.25)",
          scale: String(0.6 + 0.4 * p),
          rotate: `${(random(`r${current}`) - 0.5) * 6}deg`,
          lineHeight: 1.3,
        }}
      >
        {text}
      </div>
    </div>
  );
};

/** White "wind" streaks that sell speed during camera moves. */
export const SpeedLines: React.FC<{ intensity: number }> = ({ intensity }) => {
  const frame = useCurrentFrame();
  if (intensity <= 0.02) return null;
  return (
    <>
      {new Array(9).fill(0).map((_, i) => {
        const period = 26 + Math.floor(random(`p${i}`) * 20);
        const phase = ((frame + random(`o${i}`) * period) % period) / period;
        const y = 150 + random(`y${i}`) * 1500;
        const len = 140 + random(`l${i}`) * 200;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 1200 - phase * 1600,
              top: y,
              width: len,
              height: 7,
              borderRadius: 4,
              backgroundColor: "white",
              opacity: intensity * 0.75 * Math.sin(phase * Math.PI),
              rotate: "-8deg",
            }}
          />
        );
      })}
    </>
  );
};
