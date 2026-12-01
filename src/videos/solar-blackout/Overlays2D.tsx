import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, fontFamily } from "../../brand";

const ink = "#12161f";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const usePop = (at: number, damping = 11) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame < at ? 0 : spring({ frame: frame - at, fps, config: { damping, stiffness: 200 } });
};

/** Name of the concept just explained, stamped like a sticker. */
export const TermSticker: React.FC<{ at: number; until: number; text: string; sub?: string }> = ({ at, until, text, sub }) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 9);
  if (frame < at || frame > until) return null;
  const out = interpolate(frame, [until - 8, until], [1, 0], clamp);
  return (
    <div style={{ position: "absolute", top: 1235, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div
        dir="rtl"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          backgroundColor: C.navy,
          color: "white",
          border: `8px solid ${ink}`,
          borderRadius: 34,
          padding: "8px 46px 18px",
          boxShadow: `0 12px 0 ${ink}`,
          scale: String(p * out),
          rotate: "-3deg",
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 700, color: "#9BD7FF" }}>✓ الحل</div>
        <div style={{ fontSize: 66, fontWeight: 900, lineHeight: 1.25 }}>{text}</div>
        {sub ? (
          <div dir="ltr" style={{ fontSize: 30, fontWeight: 700, color: C.sun, unicodeBidi: "isolate" }}>
            {sub}
          </div>
        ) : null}
      </div>
    </div>
  );
};

/** "What the panel gives" vs "what the load needs" bars. */
export const PowerBars: React.FC<{ at: number; until: number; supply: number; need: number; label: string }> = ({ at, until, supply, need, label }) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 13);
  if (frame < at || frame > until) return null;
  const bar = (name: string, value: number, color: string, icon: string) => (
    <div dir="rtl" style={{ display: "flex", alignItems: "center", gap: 18 }}>
      <div style={{ width: 210, fontSize: 40, fontWeight: 900, color: "white", textAlign: "right" }}>
        {icon} {name}
      </div>
      <div style={{ width: 520, height: 46, borderRadius: 23, backgroundColor: "rgba(255,255,255,0.18)", border: `5px solid ${ink}`, overflow: "hidden", direction: "rtl" }}>
        <div style={{ width: `${Math.min(100, value * 100)}%`, height: "100%", backgroundColor: color, borderRadius: 18 }} />
      </div>
    </div>
  );
  return (
    <div style={{ position: "absolute", top: 1180, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 16,
          padding: "22px 34px",
          borderRadius: 32,
          backgroundColor: "rgba(15,23,42,0.82)",
          border: `6px solid ${ink}`,
          scale: String(p),
        }}
      >
        {bar(label, supply, C.sun, "☀")}
        {bar("المكيف", need, C.danger, "❄")}
      </div>
    </div>
  );
};

/** Labels for the DC / AC lab shot (camera is static there, so screen positions are fixed). */
export const WireLabels: React.FC<{ dcAt: number; acAt: number; hzAt: number; until: number }> = ({ dcAt, acAt, hzAt, until }) => {
  const frame = useCurrentFrame();
  const pDC = usePop(dcAt);
  const pAC = usePop(acAt);
  const pHz = usePop(hzAt);
  if (frame < dcAt || frame > until) return null;
  const tag = (text: string, color: string, top: number, p: number, sub: string) => (
    <div dir="rtl" style={{ position: "absolute", top, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div style={{ backgroundColor: color, color: ink, border: `7px solid ${ink}`, borderRadius: 26, padding: "4px 34px 12px", fontSize: 58, fontWeight: 900, scale: String(p), textAlign: "center" }}>
        {text}
        <div style={{ fontSize: 32, fontWeight: 700 }}>{sub}</div>
      </div>
    </div>
  );
  return (
    <>
      {tag("تيار مستمر DC", C.sun, 540, pDC, "← باتجاه واحد")}
      {frame >= acAt ? tag("تيار متردد AC", C.sky, 1350, pAC, "رايح ⇄ جاي") : null}
      {frame >= hzAt ? (
        <div style={{ position: "absolute", top: 1560, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
          <div dir="rtl" style={{ fontSize: 50, fontWeight: 900, color: "white", WebkitTextStroke: `12px ${ink}`, paintOrder: "stroke fill", scale: String(pHz) }}>
            ٦٠ مرة في الثانية
          </div>
        </div>
      ) : null}
    </>
  );
};

/** Big red ✕ (motor won't spin / system off). */
export const NoGo: React.FC<{ at: number; until: number; top?: number; label?: string }> = ({ at, until, top = 1150, label }) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 8);
  if (frame < at || frame > until) return null;
  return (
    <div style={{ position: "absolute", top, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", fontFamily }}>
      <div style={{ width: 170, height: 170, borderRadius: 85, backgroundColor: C.danger, border: `9px solid ${ink}`, display: "flex", alignItems: "center", justifyContent: "center", scale: String(p), color: "white", fontSize: 120, fontWeight: 900, lineHeight: 1 }}>
        ✕
      </div>
      {label ? (
        <div dir="rtl" style={{ marginTop: 16, fontSize: 52, fontWeight: 900, color: "white", WebkitTextStroke: `12px ${ink}`, paintOrder: "stroke fill", opacity: p }}>
          {label}
        </div>
      ) : null}
    </div>
  );
};

/** Electricity bill that drops once net metering is on. */
export const BillCard: React.FC<{ at: number; dropAt: number; until: number }> = ({ at, dropAt, until }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = usePop(at, 12);
  if (frame < at || frame > until) return null;
  const k = interpolate(frame, [dropAt, dropAt + fps * 1.2], [0, 1], clamp);
  const bars = [0.95, 0.8, 0.9, 0.85];
  return (
    <div style={{ position: "absolute", top: 1080, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div
        dir="rtl"
        style={{
          width: 560,
          backgroundColor: "#FFFDF7",
          border: `7px solid ${ink}`,
          borderRadius: 26,
          padding: "20px 34px 28px",
          rotate: "3deg",
          translate: `0 ${(1 - p) * 500}px`,
          boxShadow: `0 14px 0 ${ink}`,
        }}
      >
        <div style={{ fontSize: 44, fontWeight: 900, color: ink }}>فاتورة الكهرباء</div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 18, height: 170, marginTop: 14 }}>
          {bars.map((b, i) => {
            const last = i === bars.length - 1;
            const h = last ? b * (1 - 0.65 * k) : b;
            return (
              <div key={i} style={{ flex: 1, height: `${h * 100}%`, borderRadius: 12, backgroundColor: last ? (k > 0.5 ? C.ok : C.danger) : "#C8D1DD", border: `4px solid ${ink}` }} />
            );
          })}
          <div style={{ fontSize: 90, fontWeight: 900, color: C.ok, opacity: k, lineHeight: 1 }}>↓</div>
        </div>
      </div>
    </div>
  );
};

/** Traffic analogy: one stopped car blocks the lane. */
export const TrafficCard: React.FC<{ at: number; until: number }> = ({ at, until }) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 12);
  if (frame < at || frame > until) return null;
  const blink = Math.floor(frame / 6) % 2 === 0;
  const car = (x: number, color: string, stopped = false) => (
    <div key={x} style={{ position: "absolute", left: x, top: 46, width: 104, height: 54, borderRadius: 16, backgroundColor: color, border: `5px solid ${ink}` }}>
      <div style={{ position: "absolute", left: 20, top: -22, width: 58, height: 28, borderRadius: "12px 12px 0 0", backgroundColor: color, border: `5px solid ${ink}`, borderBottom: "none" }} />
      {stopped ? <div style={{ position: "absolute", right: -10, top: 8, width: 18, height: 18, borderRadius: 9, backgroundColor: blink ? "#FFB020" : "#7a5a10", border: `3px solid ${ink}` }} /> : null}
    </div>
  );
  return (
    <div style={{ position: "absolute", top: 1170, left: 0, right: 0, display: "flex", justifyContent: "center", scale: String(p) }}>
      <div style={{ position: "relative", width: 820, height: 150, borderRadius: 30, backgroundColor: "#4A4F5A", border: `7px solid ${ink}`, overflow: "hidden" }}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} style={{ position: "absolute", top: 130, left: 20 + i * 140, width: 70, height: 8, backgroundColor: "#F5C542" }} />
        ))}
        {car(90, C.danger, true)}
        {car(250, "#E8EEF5")}
        {car(390, C.sky)}
        {car(530, "#F5C518")}
        {car(670, "#E8EEF5")}
      </div>
    </div>
  );
};

/** Red "what if" frame around the shot while the hypothetical plays. */
export const WhatIf: React.FC<{ at: number; until: number; label: string }> = ({ at, until, label }) => {
  const frame = useCurrentFrame();
  if (frame < at || frame > until) return null;
  const o = interpolate(frame, [at, at + 6, until - 6, until], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ opacity: o, pointerEvents: "none" }}>
      <AbsoluteFill style={{ boxShadow: `inset 0 0 0 18px ${C.danger}, inset 0 0 160px rgba(229,72,77,0.55)` }} />
      <div style={{ position: "absolute", top: 1180, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
        <div dir="rtl" style={{ backgroundColor: C.danger, color: "white", border: `7px solid ${ink}`, borderRadius: 999, padding: "4px 40px 14px", fontSize: 54, fontWeight: 900 }}>
          {label}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Hook badge: "power cut" lightning crossed out. */
export const OutageBadge: React.FC<{ at: number; until: number }> = ({ at, until }) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 8);
  if (frame < at || frame > until) return null;
  return (
    <div style={{ position: "absolute", top: 1180, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div dir="rtl" style={{ display: "flex", alignItems: "center", gap: 16, backgroundColor: ink, color: "white", borderRadius: 999, padding: "10px 40px 18px", border: `6px solid ${C.danger}`, scale: String(p) }}>
        <span style={{ fontSize: 64 }}>⚡</span>
        <span style={{ fontSize: 56, fontWeight: 900 }}>انقطعت الكهرباء</span>
      </div>
    </div>
  );
};

/** Big label pinned to a spot in a static shot. */
export const Callout: React.FC<{ at: number; until: number; text: string; top: number; left?: number; color?: string; size?: number }> = ({
  at,
  until,
  text,
  top,
  left,
  color = C.danger,
  size = 64,
}) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 9);
  if (frame < at || frame > until) return null;
  return (
    <div style={{ position: "absolute", top, left: left ?? 0, right: left === undefined ? 0 : undefined, display: "flex", justifyContent: "center", fontFamily }}>
      <div dir="rtl" style={{ backgroundColor: color, color: "white", border: `7px solid ${ink}`, borderRadius: 26, padding: "2px 30px 12px", fontSize: size, fontWeight: 900, scale: String(p) }}>
        {text}
      </div>
    </div>
  );
};

/** Side-profile diagram: panel tilted 25° towards the south, sun rays hitting it head-on. */
export const AngleCard: React.FC<{ at: number; until: number }> = ({ at, until }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = usePop(at, 12);
  if (frame < at || frame > until) return null;
  const k = interpolate(frame, [at + 4, at + fps * 0.8], [0, 1], clamp);
  const deg = 25 * k;
  const rad = (deg * Math.PI) / 180;
  // pivot at the low (south) edge, on the left of the card: south is drawn on the left
  const px = 170;
  const py = 300;
  const L = 300;
  const ex = px + L * Math.cos(rad);
  const ey = py - L * Math.sin(rad);
  const mx = (px + ex) / 2;
  const my = (py + ey) / 2;
  const nx = -Math.sin(rad);
  const ny = -Math.cos(rad);
  const dash = ((frame / fps) * 120) % 40;
  return (
    <div style={{ position: "absolute", top: 1060, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div style={{ backgroundColor: "#FFFDF7", border: `7px solid ${ink}`, borderRadius: 30, boxShadow: `0 12px 0 ${ink}`, scale: String(p), padding: 6 }}>
        <svg width={600} height={370} viewBox="0 0 600 370">
          <rect x={0} y={300} width={600} height={70} fill="#D5D3CE" />
          <line x1={0} y1={300} x2={600} y2={300} stroke={ink} strokeWidth={6} />
          {/* sun up-left (south) and rays perpendicular to the panel */}
          <circle cx={mx + nx * 175} cy={my + ny * 175} r={36} fill="#FFD447" stroke={ink} strokeWidth={6} />
          {[-70, 0, 70].map((o) => {
            const sx = mx + nx * 130 + Math.cos(rad) * o;
            const sy = my + ny * 130 - Math.sin(rad) * o;
            const tx = mx + nx * 18 + Math.cos(rad) * o;
            const ty = my + ny * 18 - Math.sin(rad) * o;
            return <line key={o} x1={sx} y1={sy} x2={tx} y2={ty} stroke="#F5A623" strokeWidth={8} strokeDasharray="22 18" strokeDashoffset={-dash} strokeLinecap="round" />;
          })}
          {/* rack + panel */}
          <line x1={ex} y1={ey} x2={ex} y2={py} stroke="#8A93A3" strokeWidth={8} />
          <line x1={px} y1={py} x2={ex} y2={ey} stroke={ink} strokeWidth={22} strokeLinecap="round" />
          <line x1={px} y1={py} x2={ex} y2={ey} stroke="#1E63C9" strokeWidth={12} strokeLinecap="round" />
          {/* angle arc */}
          <path d={`M ${px + 110} ${py} A 110 110 0 0 0 ${px + 110 * Math.cos(rad)} ${py - 110 * Math.sin(rad)}`} fill="none" stroke={C.danger} strokeWidth={6} />
          <text x={px + 128} y={py - 18} fontSize={46} fontWeight={900} fill={C.danger} fontFamily={fontFamily}>
            {`${Math.round(deg)}°`}
          </text>
          <path d="M 24 345 L 60 328 L 60 362 Z" fill={C.danger} />
          <line x1={58} y1={345} x2={110} y2={345} stroke={C.danger} strokeWidth={10} />
          <text x={122} y={358} fontSize={36} fontWeight={900} fill={ink} fontFamily={fontFamily}>
            الجنوب
          </text>
        </svg>
      </div>
    </div>
  );
};
