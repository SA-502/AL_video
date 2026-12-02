import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, fontFamily } from "../../brand";
import { halalas, type Source } from "./story";

const ink = "#12161f";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const usePop = (at: number, damping = 11) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame < at ? 0 : spring({ frame: frame - at, fps, config: { damping, stiffness: 200 } });
};

const num = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(v < 10 && v * 100 !== Math.round(v * 100) ? 2 : 1).replace(/\.?0+$/, ""));
const hal = (cents: number) => {
  const h = halalas(cents);
  return h < 10 ? h.toFixed(1) : String(Math.round(h));
};
const LTR: React.CSSProperties = { direction: "ltr", unicodeBidi: "isolate" };

/** Counter of barrels burnt per day (the hook). */
export const BarrelCounter: React.FC<{ at: number; until: number; value: number }> = ({ at, until, value }) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 12);
  if (frame < at || frame > until) return null;
  const k = interpolate(frame - at, [0, 70], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });
  return (
    <div style={{ position: "absolute", top: 610, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div
        dir="rtl"
        style={{ backgroundColor: "rgba(15,23,42,0.88)", border: `7px solid ${ink}`, borderRadius: 34, padding: "10px 40px 20px", textAlign: "center", scale: String(p), color: "white" }}
      >
        <div style={{ fontSize: 120, fontWeight: 900, lineHeight: 1.1, color: "#FF7A59", ...LTR }}>{Math.round(value * k).toLocaleString("en-US")}</div>
        <div style={{ fontSize: 46, fontWeight: 900 }}>برميل نفط في اليوم</div>
        <div style={{ fontSize: 28, fontWeight: 500, color: "#9FB0C8" }}>حرق مباشر للخام في الكهرباء · صيف ٢٠٢٥ · JODI</div>
      </div>
    </div>
  );
};

/** Plain explanation card (non-solution): headline + optional sub line. */
export const InfoCard: React.FC<{ at: number; until: number; title: string; sub?: string; top?: number; color?: string }> = ({
  at,
  until,
  title,
  sub,
  top = 1120,
  color = C.navy,
}) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 10);
  if (frame < at || frame > until) return null;
  const out = interpolate(frame, [until - 8, until], [1, 0], clamp);
  return (
    <div style={{ position: "absolute", top, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div
        dir="rtl"
        style={{ backgroundColor: color, color: "white", border: `8px solid ${ink}`, borderRadius: 32, padding: "8px 44px 18px", boxShadow: `0 10px 0 ${ink}`, textAlign: "center", scale: String(p * out), maxWidth: 940 }}
      >
        <div style={{ fontSize: 62, fontWeight: 900, lineHeight: 1.3 }}>{title}</div>
        {sub ? <div style={{ fontSize: 36, fontWeight: 700, color: "#BAE6FD", lineHeight: 1.3 }}>{sub}</div> : null}
      </div>
    </div>
  );
};

/** The price tag of one source: name, range in cents and in halalas, where it comes from. */
export const PriceCard: React.FC<{ at: number; until: number; source: Source; top?: number; badge?: string; halalaAt?: number }> = ({
  at,
  until,
  source,
  top = 1090,
  badge,
  halalaAt,
}) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 10);
  const pH = usePop(halalaAt ?? at + 14, 9);
  if (frame < at || frame > until) return null;
  const out = interpolate(frame, [until - 8, until], [1, 0], clamp);
  const single = source.lo === source.hi;
  const cents = single ? num(source.lo) : `${num(source.lo)} – ${num(source.hi)}`;
  const hals = single ? hal(source.lo) : `${hal(source.lo)} – ${hal(source.hi)}`;
  return (
    <div style={{ position: "absolute", top, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div style={{ scale: String(p * out), display: "flex", flexDirection: "column", alignItems: "center" }}>
        {badge ? (
          <div dir="rtl" style={{ backgroundColor: "#16A34A", color: "white", border: `6px solid ${ink}`, borderRadius: 22, padding: "0 28px 6px", fontSize: 40, fontWeight: 900, marginBottom: -8, zIndex: 2, rotate: "-2deg" }}>
            {badge}
          </div>
        ) : null}
        <div
          dir="rtl"
          style={{ backgroundColor: "rgba(15,23,42,0.9)", border: `8px solid ${ink}`, borderRadius: 34, padding: "6px 44px 16px", textAlign: "center", color: "white", minWidth: 640 }}
        >
          <div style={{ display: "inline-block", backgroundColor: source.color, border: `5px solid ${ink}`, borderRadius: 18, padding: "0 26px 4px", fontSize: 44, fontWeight: 900, marginTop: 6 }}>{source.name}</div>
          <div style={{ fontSize: 112, fontWeight: 900, lineHeight: 1.12, ...LTR }}>
            {cents}
            <span style={{ fontSize: 46, fontWeight: 700, color: "#9BD7FF", marginLeft: 14 }}> سنت</span>
          </div>
          <div style={{ fontSize: 34, fontWeight: 700, color: "#9FB0C8" }}>لكل كيلوواط ساعة</div>
          <div style={{ fontSize: 46, fontWeight: 900, color: C.sun, scale: String(pH), ...LTR }}>≈ {hals} هللة</div>
          <div style={{ fontSize: 26, fontWeight: 500, color: "#7F90AA", marginTop: 2 }}>{source.note}</div>
        </div>
      </div>
    </div>
  );
};

/** Fuel meter: the needle keeps climbing for fuel plants, stays at zero for the sun. */
export const FuelMeter: React.FC<{ at: number; until: number; running: boolean; top?: number; label?: string }> = ({ at, until, running, top = 600, label = "عدّاد الوقود" }) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 11);
  if (frame < at || frame > until) return null;
  const out = interpolate(frame, [until - 8, until], [1, 0], clamp);
  const angle = running ? -80 + Math.min(160, (frame - at) * 1.5 + Math.sin(frame / 3) * 3) : -80;
  const r = 130;
  return (
    <div style={{ position: "absolute", top, left: 56, fontFamily, scale: String(p * out), transformOrigin: "left top" }}>
      <div dir="rtl" style={{ width: 300, backgroundColor: "rgba(15,23,42,0.9)", border: `7px solid ${ink}`, borderRadius: 30, padding: "8px 10px 12px", textAlign: "center", color: "white" }}>
        <svg width={280} height={170} viewBox="-140 -140 280 170">
          <path d={`M ${-r} 0 A ${r} ${r} 0 0 1 ${r} 0`} fill="none" stroke="#2B3A55" strokeWidth={26} strokeLinecap="round" />
          <path d={`M ${-r} 0 A ${r} ${r} 0 0 1 0 ${-r}`} fill="none" stroke="#3FBF7F" strokeWidth={26} strokeLinecap="round" opacity={0.55} />
          <path d={`M 0 ${-r} A ${r} ${r} 0 0 1 ${r} 0`} fill="none" stroke={C.danger} strokeWidth={26} strokeLinecap="round" opacity={0.85} />
          <g transform={`rotate(${angle})`}>
            <line x1={0} y1={0} x2={0} y2={-r + 14} stroke="white" strokeWidth={9} strokeLinecap="round" />
          </g>
          <circle cx={0} cy={0} r={14} fill="white" stroke={ink} strokeWidth={5} />
        </svg>
        <div style={{ fontSize: 36, fontWeight: 900, lineHeight: 1.1 }}>{label}</div>
        <div style={{ fontSize: 40, fontWeight: 900, color: running ? "#FF7A59" : "#3FD98A" }}>{running ? "يرتفع…" : "٠ ريال"}</div>
      </div>
    </div>
  );
};

export type BarItem = { label: string; value: number; color: string; at: number; big?: boolean };

/** «Kilowatt-hours one riyal buys»: bars that pop in as each source is named. */
export const BarRace: React.FC<{ at: number; until: number; bars: BarItem[]; max: number }> = ({ at, until, bars, max }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = usePop(at, 12);
  if (frame < at || frame > until) return null;
  const out = interpolate(frame, [until - 8, until], [1, 0], clamp);
  return (
    <div style={{ position: "absolute", top: 930, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div
        dir="rtl"
        style={{ width: 960, backgroundColor: "rgba(15,23,42,0.9)", border: `8px solid ${ink}`, borderRadius: 36, padding: "6px 30px 16px", color: "white", scale: String(p * out) }}
      >
        <div style={{ textAlign: "center", fontSize: 50, fontWeight: 900, lineHeight: 1.4 }}>
          ريال واحد = كم <span style={{ color: C.sun }}>كيلوواط ساعة</span>؟
        </div>
        {bars.map((b) => {
          const g = frame < b.at ? 0 : spring({ frame: frame - b.at, fps, config: { damping: 14, stiffness: 120 } });
          return (
            <div key={b.label} style={{ display: "flex", alignItems: "center", gap: 16, height: b.big ? 96 : 76, opacity: frame < b.at ? 0.18 : 1 }}>
              <div style={{ width: 330, fontSize: b.big ? 42 : 38, fontWeight: 900, textAlign: "right", lineHeight: 1.1 }}>{b.label}</div>
              <div style={{ flex: 1, height: b.big ? 62 : 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.12)", border: `5px solid ${ink}`, overflow: "hidden" }}>
                <div style={{ width: `${Math.max(2, (b.value / max) * 100 * g)}%`, height: "100%", backgroundColor: b.color, borderRadius: 18 }} />
              </div>
              <div style={{ width: 120, fontSize: b.big ? 62 : 46, fontWeight: 900, textAlign: "left", color: b.big ? "#3FD98A" : "white", ...LTR }}>{(b.value * g).toFixed(1)}</div>
            </div>
          );
        })}
        <div style={{ textAlign: "center", fontSize: 25, fontWeight: 500, color: "#7F90AA", marginTop: 4 }}>
          حسبة على متوسط سعر الإنتاج بالجملة، مو سعر الفاتورة · أرقام أمريكا من لازارد، والعالمي من إيرينا، والسعودية من عرض الشعيبة
        </div>
      </div>
    </div>
  );
};

/** Solar cost 2010 → 2024 (IRENA): the bar collapses by ~90 %. */
export const DropChart: React.FC<{ at: number; popAt: number; until: number }> = ({ at, popAt, until }) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 12);
  const badge = usePop(popAt + 12, 8);
  if (frame < at || frame > until) return null;
  const out = interpolate(frame, [until - 8, until], [1, 0], clamp);
  const shrink = interpolate(frame, [popAt, popAt + 22], [1, 4.3 / 41.7], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });
  const H = 360;
  const bar = (label: string, value: string, h: number, color: string) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: H + 120, width: 230 }}>
      <div style={{ fontSize: 54, fontWeight: 900, color: "white", ...LTR }}>{value}</div>
      <div style={{ width: 190, height: Math.max(10, h), backgroundColor: color, border: `7px solid ${ink}`, borderRadius: "22px 22px 8px 8px" }} />
      <div style={{ fontSize: 44, fontWeight: 900, color: "#9BD7FF", marginTop: 6 }}>{label}</div>
    </div>
  );
  return (
    <div style={{ position: "absolute", top: 760, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div dir="rtl" style={{ backgroundColor: "rgba(15,23,42,0.9)", border: `8px solid ${ink}`, borderRadius: 36, padding: "8px 40px 14px", textAlign: "center", scale: String(p * out), position: "relative" }}>
        <div style={{ fontSize: 44, fontWeight: 900, color: "white" }}>تكلفة كهرباء الشمس (سنت / كيلوواط ساعة)</div>
        <div style={{ display: "flex", gap: 80, justifyContent: "center", alignItems: "flex-end" }}>
          {bar("٢٠١٠", "41.7", H, C.danger)}
          {bar("٢٠٢٤", frame < popAt ? "41.7" : "4.3", H * shrink, "#16A34A")}
        </div>
        <div style={{ position: "absolute", top: 150, left: 30, backgroundColor: C.sun, border: `7px solid ${ink}`, borderRadius: 24, padding: "0 26px 6px", fontSize: 88, fontWeight: 900, color: ink, rotate: "-6deg", scale: String(badge), ...LTR }}>
          −٩٠٪
        </div>
        <div style={{ fontSize: 26, fontWeight: 500, color: "#7F90AA" }}>إيرينا · متوسط عالمي لمحطات الشمس الكبيرة</div>
      </div>
    </div>
  );
};

/** Payback of a Riyadh rooftop system (one study). */
export const PaybackCard: React.FC<{ at: number; until: number }> = ({ at, until }) => {
  const frame = useCurrentFrame();
  const p = usePop(at, 10);
  if (frame < at || frame > until) return null;
  const out = interpolate(frame, [until - 8, until], [1, 0], clamp);
  return (
    <div style={{ position: "absolute", top: 1110, left: 0, right: 0, display: "flex", justifyContent: "center", fontFamily }}>
      <div dir="rtl" style={{ backgroundColor: "rgba(15,23,42,0.9)", border: `8px solid ${ink}`, borderRadius: 34, padding: "6px 50px 16px", textAlign: "center", color: "white", scale: String(p * out), minWidth: 640 }}>
        <div style={{ fontSize: 40, fontWeight: 900, color: "#9BD7FF" }}>استرداد تكلفة نظام على سطح بالرياض</div>
        <div style={{ fontSize: 118, fontWeight: 900, lineHeight: 1.1, color: C.sun, ...LTR }}>
          7 – 11<span style={{ fontSize: 48, color: "white", marginLeft: 14 }}> سنة</span>
        </div>
        <div style={{ fontSize: 26, fontWeight: 500, color: "#7F90AA" }}>دراسة على الرياض · تقدير يختلف حسب بيتك وفاتورتك</div>
      </div>
    </div>
  );
};

