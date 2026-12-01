import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, fontFamily } from "../brand";
import type { Word } from "../videos/timing";

/**
 * Phrase captions (2 short lines max) at the top of the frame: the phrase appears with the
 * first word, the word being spoken turns yellow, key terms get a coloured pill.
 * Bottom of the screen is left clear for the TikTok / Reels interface.
 */

const BREAK = /[،,.…:؟?!]$/;
const clean = (t: string) => t.replace(/[،,.…:]+$/, "");

export const toPhrases = (words: Word[], maxWords = 5) => {
  const phrases: Word[][] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    const longGap = next ? next.startMs - w.endMs > 350 : true;
    if (BREAK.test(w.text) || cur.length >= maxWords || longGap) {
      phrases.push(cur);
      cur = [];
    }
  });
  if (cur.length) phrases.push(cur);
  return phrases;
};

export const PhraseCaption: React.FC<{ words: Word[]; keywords?: RegExp; top?: number }> = ({ words, keywords, top = 250 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (words.length === 0) return null;
  const t = (frame / fps) * 1000;
  const phrases = toPhrases(words);
  let pi = -1;
  phrases.forEach((p, i) => {
    if (p[0].startMs <= t) pi = i;
  });
  if (pi < 0) return null;
  const phrase = phrases[pi];
  const last = phrase[phrase.length - 1];
  // hide a phrase that finished long ago (pauses between sentences)
  if (t > last.endMs + 900 && pi === phrases.length - 1) return null;
  const startF = Math.round((phrase[0].startMs / 1000) * fps);
  const inP = spring({ frame: frame - startF, fps, config: { damping: 14, stiffness: 240 } });
  return (
    <div style={{ position: "absolute", top, left: 50, right: 50, display: "flex", justifyContent: "center", fontFamily }}>
      <div
        dir="rtl"
        lang="ar"
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          columnGap: 18,
          rowGap: 4,
          maxWidth: 920,
          translate: `0 ${(1 - inP) * 30}px`,
          opacity: inP,
        }}
      >
        {phrase.map((w, i) => {
          const active = w.startMs <= t && (i === phrase.length - 1 || phrase[i + 1].startMs > t);
          const spoken = w.startMs <= t;
          const key = keywords ? keywords.test(clean(w.text)) : false;
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                fontSize: 76,
                fontWeight: 900,
                lineHeight: 1.35,
                color: key ? "#12161f" : active ? C.sun : "white",
                opacity: spoken ? 1 : 0.55,
                WebkitTextStroke: key ? "0px" : "14px #12161f",
                paintOrder: "stroke fill",
                backgroundColor: key ? C.sun : "transparent",
                border: key ? "6px solid #12161f" : "none",
                borderRadius: 22,
                padding: key ? "0 16px 6px" : 0,
                scale: active ? "1.08" : "1",
                textShadow: key ? "none" : "0 8px 0 rgba(0,0,0,0.22)",
              }}
            >
              {clean(w.text)}
            </span>
          );
        })}
      </div>
    </div>
  );
};
