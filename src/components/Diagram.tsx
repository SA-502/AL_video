import React from "react";
import { random, useCurrentFrame } from "remotion";
import { C, fontFamily } from "../brand";

/**
 * One persistent "stage" for solar explainers. Every scene draws the same layout
 * and only changes the state, so cuts feel like the system is being built up
 * piece by piece. Energy flows right → left (sun → panel → inverter → load),
 * matching the Arabic reading direction.
 */

export type LoadState = "off" | "on" | "broken";

export type DiagramState = {
  night: number; // 0 = day, 1 = night
  // Entrance progress of each element (0 = hidden, 1 = in place; springs may overshoot).
  panelIn: number;
  fridgeIn: number;
  inverterIn: number;
  batteryIn: number;
  gridIn: number;
  directIn: number; // opacity of the direct panel → fridge wire
  directDraw: number; // 0..1, how much of the direct wire is drawn
  // Intensity (0..1) of the moving current dots on each wire.
  flowDirect: number;
  flowPanel: number;
  flowOut: number;
  flowBattIn: number;
  flowBattOut: number;
  flowGrid: number;
  fridge: LoadState;
  charge: number; // battery level 0..1
  sparks: number;
  badgeDC: number;
  badgeAC: number;
  badgeNeedAC: number;
};

export const baseState: DiagramState = {
  night: 0,
  panelIn: 1,
  fridgeIn: 1,
  inverterIn: 0,
  batteryIn: 0,
  gridIn: 0,
  directIn: 0,
  directDraw: 1,
  flowDirect: 0,
  flowPanel: 0,
  flowOut: 0,
  flowBattIn: 0,
  flowBattOut: 0,
  flowGrid: 0,
  fridge: "off",
  charge: 0.6,
  sparks: 0,
  badgeDC: 0,
  badgeAC: 0,
  badgeNeedAC: 0,
};

type Pt = readonly [number, number];
const ROUTES = {
  direct: [[740, 400], [740, 560], [300, 560]],
  panel: [[740, 400], [740, 560], [650, 560]],
  out: [[430, 560], [300, 560]],
  battIn: [[540, 650], [540, 720]],
  battOut: [[540, 720], [540, 650]],
  grid: [[260, 140], [540, 140], [540, 470]],
} satisfies Record<string, readonly Pt[]>;

const toPath = (p: readonly Pt[]) =>
  p.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
const pathLength = (p: readonly Pt[]) =>
  p.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - p[i][0], y - p[i][1]), 0);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const popAt = (s: number, cx: number, cy: number) =>
  `translate(${cx} ${cy}) scale(${Math.max(0, s)}) translate(${-cx} ${-cy})`;

const Wire: React.FC<{
  route: readonly Pt[];
  opacity: number;
  draw?: number;
  flow: number;
  color: string;
  showBase?: boolean;
}> = ({ route, opacity, draw = 1, flow, color, showBase = true }) => {
  const frame = useCurrentFrame();
  const d = toPath(route);
  const L = pathLength(route);
  if (opacity <= 0) return null;
  return (
    <g opacity={clamp01(opacity)}>
      {showBase ? (
        <path
          d={d}
          fill="none"
          stroke={C.wire}
          strokeWidth={12}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={L}
          strokeDashoffset={L * (1 - clamp01(draw))}
        />
      ) : null}
      {flow > 0 ? (
        <path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={16}
          strokeLinecap="round"
          strokeDasharray="1 38"
          strokeDashoffset={-frame * 5}
          opacity={clamp01(flow)}
          style={{ filter: `drop-shadow(0 0 6px ${color})` }}
        />
      ) : null}
    </g>
  );
};

const Label: React.FC<{ x: number; y: number; text: string; color?: string; bg?: string; size?: number }> = ({
  x,
  y,
  text,
  color = C.ink,
  bg = "white",
  size = 32,
}) => {
  const w = text.length * size * 0.55 + 44;
  const h = size + 22;
  return (
    <g>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={h / 2} fill={bg} />
      <text
        x={x}
        y={y + size * 0.36}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontWeight={800}
        fontSize={size}
        fill={color}
        style={{ direction: "rtl", unicodeBidi: "plaintext" }}
      >
        {text}
      </text>
    </g>
  );
};

const SkyBodies: React.FC<{ night: number }> = ({ night }) => {
  const frame = useCurrentFrame();
  const sunY = 90 + night * 240;
  return (
    <g>
      {/* Stars */}
      <g opacity={night}>
        {new Array(14).fill(0).map((_, i) => (
          <circle
            key={i}
            cx={random(`sx${i}`) * 1080}
            cy={random(`sy${i}`) * 320}
            r={2 + random(`sr${i}`) * 3}
            fill="white"
            opacity={0.5 + 0.5 * Math.sin(frame / 8 + i)}
          />
        ))}
      </g>
      {/* Sun */}
      <g opacity={1 - night} transform={`translate(930 ${sunY})`}>
        <g transform={`rotate(${frame * 0.6})`}>
          {new Array(12).fill(0).map((_, i) => (
            <line
              key={i}
              x1={0}
              y1={-72}
              x2={0}
              y2={-98}
              stroke={C.sun}
              strokeWidth={9}
              strokeLinecap="round"
              transform={`rotate(${i * 30})`}
            />
          ))}
        </g>
        <circle r={56} fill={C.sun} style={{ filter: `drop-shadow(0 0 24px ${C.sun})` }} />
      </g>
      {/* Moon */}
      <g opacity={night} transform="translate(930 90)">
        <mask id="moon-cut">
          <rect x={-60} y={-60} width={120} height={120} fill="white" />
          <circle cx={22} cy={-14} r={42} fill="black" />
        </mask>
        <circle r={48} fill="#E2E8F0" mask="url(#moon-cut)" />
      </g>
    </g>
  );
};

const Panel: React.FC<{ inn: number; night: number }> = ({ inn, night }) => {
  const corners = { tl: [735, 220], tr: [1010, 220], br: [990, 400], bl: [715, 400] } as const;
  const lerp = (a: readonly number[], b: readonly number[], t: number) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  const cols = [1, 2, 3, 4, 5].map((i) => i / 6);
  const rows = [1, 2].map((i) => i / 3);
  return (
    <g opacity={clamp01(inn * 1.4)} transform={popAt(inn, 865, 330)}>
      <defs>
        <linearGradient id="panel-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C.sky} />
          <stop offset="1" stopColor={C.navy} />
        </linearGradient>
      </defs>
      <rect x={855} y={400} width={20} height={70} fill="#64748B" />
      <rect x={810} y={466} width={110} height={14} rx={7} fill="#64748B" />
      <polygon
        points={`${corners.tl} ${corners.tr} ${corners.br} ${corners.bl}`}
        fill="url(#panel-g)"
        stroke="#E2E8F0"
        strokeWidth={8}
        strokeLinejoin="round"
      />
      {cols.map((t) => {
        const a = lerp(corners.tl, corners.tr, t);
        const b = lerp(corners.bl, corners.br, t);
        return <line key={`c${t}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#BFE6FF" strokeOpacity={0.55} strokeWidth={3} />;
      })}
      {rows.map((t) => {
        const a = lerp(corners.tl, corners.bl, t);
        const b = lerp(corners.tr, corners.br, t);
        return <line key={`r${t}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#BFE6FF" strokeOpacity={0.55} strokeWidth={3} />;
      })}
      {/* Sun glare */}
      <polygon points="820,220 880,220 820,400 760,400" fill="white" opacity={0.22 * (1 - night)} />
      <Label x={880} y={530} text="لوح شمسي" />
    </g>
  );
};

const Fridge: React.FC<{ inn: number; state: LoadState; sparks: number }> = ({ inn, state, sparks }) => {
  const frame = useCurrentFrame();
  const shake = state === "broken" ? (random(`shake${Math.floor(frame / 2)}`) - 0.5) * 12 * sparks : 0;
  const blink = Math.floor(frame / 6) % 2 === 0;
  const led = state === "on" ? C.ok : state === "broken" ? (blink ? C.danger : "#7F1D1D") : C.muted;
  return (
    <g opacity={clamp01(inn * 1.4)} transform={popAt(inn, 185, 590)}>
      <g transform={`translate(${shake} 0)`}>
        <rect x={70} y={360} width={230} height={460} rx={28} fill="white" stroke="#CBD5E1" strokeWidth={6} />
        {state === "on" ? (
          <rect
            x={82}
            y={372}
            width={206}
            height={436}
            rx={22}
            fill={C.sky}
            opacity={0.12 + 0.05 * Math.sin(frame / 6)}
          />
        ) : null}
        {state === "broken" ? (
          <rect x={70} y={360} width={230} height={460} rx={28} fill={C.danger} opacity={0.14} />
        ) : null}
        <line x1={70} y1={520} x2={300} y2={520} stroke="#CBD5E1" strokeWidth={6} />
        <rect x={96} y={400} width={14} height={80} rx={7} fill={C.muted} />
        <rect x={96} y={550} width={14} height={110} rx={7} fill={C.muted} />
        <circle cx={268} cy={392} r={11} fill={led} style={{ filter: state === "off" ? undefined : `drop-shadow(0 0 8px ${led})` }} />
        {/* Snowflake when running */}
        <g opacity={state === "on" ? 1 : 0} transform={`translate(200 690) rotate(${frame * 1.2})`}>
          {[0, 60, 120].map((r) => (
            <line key={r} x1={0} y1={-42} x2={0} y2={42} stroke={C.sky} strokeWidth={8} strokeLinecap="round" transform={`rotate(${r})`} />
          ))}
        </g>
      </g>
      {/* Smoke */}
      {state === "broken"
        ? new Array(6).fill(0).map((_, i) => {
            const t = ((frame + i * 10) % 60) / 60;
            return (
              <circle
                key={i}
                cx={185 + Math.sin(t * 6 + i) * 28}
                cy={350 - t * 230}
                r={18 + t * 42}
                fill="#64748B"
                opacity={(1 - t) * 0.45 * sparks}
              />
            );
          })
        : null}
      {/* Sparks at the plug */}
      {state === "broken" && sparks > 0
        ? new Array(8).fill(0).map((_, i) => {
            const seed = `${Math.floor(frame / 3)}-${i}`;
            const a = random(`a${seed}`) * Math.PI * 2;
            const l = 20 + random(`l${seed}`) * 50;
            return (
              <line
                key={i}
                x1={300}
                y1={560}
                x2={300 + Math.cos(a) * l}
                y2={560 + Math.sin(a) * l}
                stroke={i % 2 ? "#FDE047" : C.sun}
                strokeWidth={6}
                strokeLinecap="round"
                style={{ filter: "drop-shadow(0 0 6px #FDE047)" }}
              />
            );
          })
        : null}
      <Label x={185} y={862} text="ثلاجة" />
    </g>
  );
};

const Inverter: React.FC<{ inn: number }> = ({ inn }) => (
  <g opacity={clamp01(inn * 1.5)} transform={popAt(inn, 540, 560)}>
    <rect x={430} y={470} width={220} height={180} rx={26} fill={C.navy} style={{ filter: "drop-shadow(0 10px 18px rgba(11,61,145,0.35))" }} />
    <path d="M 465 548 q 25 -48 50 0 t 50 0 t 50 0" fill="none" stroke={C.sky} strokeWidth={9} strokeLinecap="round" />
    <text x={540} y={622} textAnchor="middle" fontFamily={fontFamily} fontWeight={800} fontSize={34} fill="white">
      إنفيرتر
    </text>
  </g>
);

const Battery: React.FC<{ inn: number; charge: number }> = ({ inn, charge }) => {
  const level = clamp01(charge);
  const color = level > 0.35 ? C.ok : level > 0.12 ? C.sun : C.danger;
  return (
    <g opacity={clamp01(inn * 1.5)} transform={popAt(inn, 540, 790)}>
      <rect x={515} y={706} width={50} height={18} rx={5} fill={C.ink} />
      <rect x={455} y={720} width={170} height={140} rx={20} fill="white" stroke={C.ink} strokeWidth={7} />
      <rect x={470} y={735 + 110 * (1 - level)} width={140} height={110 * level} rx={10} fill={color} />
      <text x={540} y={806} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={36} fill={C.ink}>
        {Math.round(level * 100)}%
      </text>
      <Label x={540} y={904} text="بطارية" />
    </g>
  );
};

const Pylon: React.FC<{ inn: number }> = ({ inn }) => (
  <g opacity={clamp01(inn * 1.5)} transform={popAt(inn, 185, 160)}>
    <g stroke={C.ink} strokeWidth={7} strokeLinecap="round" fill="none">
      <polyline points="140,265 185,40 230,265" />
      <line x1={110} y1={95} x2={260} y2={95} />
      <line x1={110} y1={140} x2={260} y2={140} />
      <line x1={163} y1={150} x2={213} y2={215} />
      <line x1={207} y1={150} x2={157} y2={215} />
    </g>
    {[110, 260].map((x) => (
      <circle key={x} cx={x} cy={140} r={9} fill={C.sky} />
    ))}
    <Label x={185} y={305} text="شبكة الكهرباء" />
  </g>
);

const Badge: React.FC<{ x: number; y: number; text: string; color: string; opacity: number }> = ({ x, y, text, color, opacity }) =>
  opacity > 0 ? (
    <g opacity={clamp01(opacity)} transform={popAt(0.85 + 0.15 * clamp01(opacity), x, y)}>
      <Label x={x} y={y} text={text} color="white" bg={color} size={34} />
    </g>
  ) : null;

export const Diagram: React.FC<{ state: DiagramState }> = ({ state: s }) => {
  const inv = clamp01(s.inverterIn);
  return (
    <svg viewBox="0 0 1080 940" width={1080} height={940} style={{ overflow: "visible" }}>
      <SkyBodies night={s.night} />
      <Wire route={ROUTES.grid} opacity={s.gridIn} flow={s.flowGrid} color={C.sky} />
      <Wire route={ROUTES.direct} opacity={s.directIn} draw={s.directDraw} flow={s.flowDirect} color={C.sun} />
      <Wire route={ROUTES.panel} opacity={inv} flow={s.flowPanel} color={C.sun} />
      <Wire route={ROUTES.out} opacity={inv} flow={s.flowOut} color={C.sky} />
      <Wire route={ROUTES.battIn} opacity={clamp01(s.batteryIn)} flow={s.flowBattIn} color={C.sun} />
      <Wire route={ROUTES.battOut} opacity={clamp01(s.batteryIn)} flow={s.flowBattOut} color={C.sun} showBase={false} />
      <Pylon inn={s.gridIn} />
      <Panel inn={s.panelIn} night={s.night} />
      <Battery inn={s.batteryIn} charge={s.charge} />
      <Inverter inn={s.inverterIn} />
      <Fridge inn={s.fridgeIn} state={s.fridge} sparks={s.sparks} />
      <Badge x={885} y={615} text="DC تيار مستمر" color={C.sun} opacity={s.badgeDC} />
      <Badge x={365} y={620} text="AC" color={C.sky} opacity={s.badgeAC} />
      <Badge x={185} y={300} text="تحتاج AC" color={C.danger} opacity={s.badgeNeedAC} />
    </svg>
  );
};
