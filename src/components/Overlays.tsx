import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, fontFamily } from "../brand";
import type { ScriptScene, Word } from "../videos/timing";

/** Light engineering-grid background that darkens for night scenes. */
export const Background: React.FC<{ night: number }> = ({ night }) => (
  <AbsoluteFill
    style={{
      backgroundColor: C.bg,
      backgroundImage: `linear-gradient(${C.gridLine} 2px, transparent 2px), linear-gradient(90deg, ${C.gridLine} 2px, transparent 2px)`,
      backgroundSize: "60px 60px",
    }}
  >
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${C.night} 0%, #13285A 100%)`,
        opacity: night * 0.94,
      }}
    />
  </AbsoluteFill>
);

const LABELS = {
  problem: { text: "المشكلة", color: C.danger },
  solution: { text: "الحل", color: C.ok },
} as const;

/** Scene headline: a coloured problem/solution tag plus words that pop in one by one. */
export const SceneTitle: React.FC<{ kind: ScriptScene["kind"]; title: string }> = ({ kind, title }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const label = kind === "problem" || kind === "solution" ? LABELS[kind] : null;
  const words = title.split(/\s+/).filter(Boolean);
  const tagIn = spring({ frame, fps, config: { damping: 12 } });
  return (
    <div
      style={{
        position: "absolute",
        top: 150,
        left: 60,
        right: 60,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 18,
        fontFamily,
      }}
    >
      {label ? (
        <div
          style={{
            backgroundColor: label.color,
            color: "white",
            fontSize: 44,
            fontWeight: 900,
            padding: "6px 34px 12px",
            borderRadius: 999,
            scale: String(tagIn),
          }}
        >
          {label.text}
        </div>
      ) : null}
      <div
        dir="rtl"
        lang="ar"
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          columnGap: 22,
          backgroundColor: "white",
          borderRadius: 36,
          padding: "14px 40px 24px",
          boxShadow: "0 12px 30px rgba(15,23,42,0.12)",
          // Long titles shrink so they stay on one line and clear the sun.
          fontSize: title.length > 15 ? 68 : 84,
          fontWeight: 900,
          lineHeight: 1.35,
          color: C.ink,
        }}
      >
        {words.map((w, i) => {
          const p = spring({ frame: frame - 4 - i * 3, fps, config: { damping: 13 } });
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                opacity: Math.min(1, p * 1.5),
                translate: `0px ${(1 - p) * 40}px`,
                color: /^(DC|AC)$/.test(w) ? C.orange : C.ink,
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const PAGE_BREAK = /[،,.؟?!…:]$/;
const MAX_WORDS_PER_PAGE = 4;

const toPages = (words: Word[]) => {
  const pages: number[][] = [];
  let current: number[] = [];
  words.forEach((w, i) => {
    current.push(i);
    if (current.length >= MAX_WORDS_PER_PAGE || PAGE_BREAK.test(w.text)) {
      pages.push(current);
      current = [];
    }
  });
  if (current.length) pages.push(current);
  return pages;
};

/** Word-by-word captions synced to the voiceover; the spoken word is highlighted. */
export const Captions: React.FC<{ words: Word[]; dark?: boolean }> = ({ words, dark = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (words.length === 0) return null;
  const t = (frame / fps) * 1000;
  let current = 0;
  words.forEach((w, i) => {
    if (w.startMs <= t) current = i;
  });
  const pages = toPages(words);
  const page = pages.find((p) => p.includes(current)) ?? pages[0];
  const pageStart = Math.round((words[page[0]].startMs / 1000) * fps);
  const pageIn = spring({ frame: frame - pageStart, fps, config: { damping: 14 } });
  return (
    <div
      style={{
        position: "absolute",
        top: 1345,
        left: 60,
        right: 60,
        display: "flex",
        justifyContent: "center",
        fontFamily,
      }}
    >
      <div
        dir="rtl"
        lang="ar"
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          columnGap: 18,
          padding: "12px 36px 22px",
          borderRadius: 32,
          backgroundColor: dark ? "rgba(255,255,255,0.1)" : C.ink,
          fontSize: 62,
          fontWeight: 800,
          lineHeight: 1.4,
          scale: String(0.9 + 0.1 * pageIn),
          opacity: pageIn,
        }}
      >
        {page.map((i) => (
          <span
            key={i}
            style={{
              display: "inline-block",
              color: i === current ? C.sun : "white",
              scale: i === current ? "1.08" : "1",
            }}
          >
            {words[i].text}
          </span>
        ))}
      </div>
    </div>
  );
};

/** Row of ✕/✓ steps showing how far along the problem → solution chain we are. */
export const ChainProgress: React.FC<{ scenes: ScriptScene[]; currentIndex: number }> = ({ scenes, currentIndex }) => {
  const steps = scenes
    .map((s, i) => ({ kind: s.kind, index: i }))
    .filter((s) => s.kind === "problem" || s.kind === "solution");
  return (
    <div
      dir="rtl"
      style={{
        position: "absolute",
        top: 64,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: 14,
      }}
    >
      {steps.map((s, n) => {
        const reached = s.index <= currentIndex;
        const color = s.kind === "problem" ? C.danger : C.ok;
        return (
          <React.Fragment key={s.index}>
            {n > 0 ? <div style={{ width: 34, height: 6, borderRadius: 3, backgroundColor: reached ? color : "#CBD5E1" }} /> : null}
            <svg width={52} height={52} viewBox="0 0 52 52" style={{ scale: s.index === currentIndex ? "1.2" : "1" }}>
              <circle cx={26} cy={26} r={24} fill={reached ? color : "#CBD5E1"} />
              {s.kind === "problem" ? (
                <path d="M18 18 L34 34 M34 18 L18 34" stroke="white" strokeWidth={6} strokeLinecap="round" />
              ) : (
                <path d="M15 27 L23 35 L37 18" stroke="white" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              )}
            </svg>
          </React.Fragment>
        );
      })}
    </div>
  );
};

/** Closing brand card with the WhatsApp call to action. */
export const CtaCard: React.FC<{ brand: string; tagline: string; button: string; phone: string; backdrop?: string }> = ({
  brand,
  tagline,
  button,
  phone,
  backdrop,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = (delay: number) => spring({ frame: frame - delay, fps, config: { damping: 12 } });
  const pulse = 1 + 0.04 * Math.sin(frame / 5);
  return (
    <AbsoluteFill
      style={{
        background: backdrop ?? `radial-gradient(circle at 50% 30%, #1C5BC4 0%, ${C.navy} 45%, ${C.night} 100%)`,
        alignItems: "center",
        fontFamily,
        color: "white",
      }}
    >
      <div style={{ marginTop: 260, scale: String(p(0)) }}>
        {/* Placeholder mark until the official logo is added to public/brand/ */}
        <svg width={300} height={300} viewBox="0 0 300 300">
          <circle cx={150} cy={150} r={146} fill="white" />
          <circle cx={150} cy={110} r={44} fill={C.sun} />
          <polygon points="70,250 230,250 210,170 90,170" fill={C.sky} stroke={C.navy} strokeWidth={8} strokeLinejoin="round" />
          <line x1={150} y1={170} x2={150} y2={250} stroke={C.navy} strokeWidth={6} />
          <line x1={80} y1={210} x2={220} y2={210} stroke={C.navy} strokeWidth={6} />
        </svg>
      </div>
      <div dir="rtl" style={{ marginTop: 40, fontSize: 120, fontWeight: 900, opacity: p(6), translate: `0px ${(1 - p(6)) * 40}px` }}>
        {brand}
      </div>
      <div dir="rtl" style={{ marginTop: 6, fontSize: 50, fontWeight: 700, color: "#BAE6FD", opacity: p(10) }}>
        {tagline}
      </div>
      <div
        dir="rtl"
        style={{
          marginTop: 80,
          display: "flex",
          alignItems: "center",
          gap: 22,
          backgroundColor: C.whatsapp,
          borderRadius: 999,
          padding: "22px 52px 30px",
          fontSize: 54,
          fontWeight: 900,
          scale: String(p(16) * pulse),
          boxShadow: "0 16px 40px rgba(37,211,102,0.45)",
        }}
      >
        <svg width={64} height={64} viewBox="0 0 64 64">
          <circle cx={32} cy={32} r={28} fill="none" stroke="white" strokeWidth={6} />
          <path d="M10 56 L16 42" stroke="white" strokeWidth={6} strokeLinecap="round" />
          <path d="M23 22 q2 -4 6 -2 l3 6 q1 2 -1 4 l-2 2 q3 6 9 9 l2 -2 q2 -2 4 -1 l6 3 q2 4 -2 6 q-12 4 -25 -25z" fill="white" />
        </svg>
        {button}
      </div>
      <div dir="ltr" style={{ unicodeBidi: "isolate", marginTop: 34, fontSize: 60, fontWeight: 800, letterSpacing: 2, opacity: p(22) }}>
        {phone}
      </div>
    </AbsoluteFill>
  );
};
