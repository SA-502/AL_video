import React from "react";
import { random, useCurrentFrame } from "remotion";
import { getPanelFaceTexture, useCanvasTexture } from "./canvasTexture";
import { PAL } from "./objects";
import { Part, type V3 } from "./toon";

/**
 * Props for the rooftop episodes: a Saudi villa (parapet roof, stair room, water tank,
 * split AC units, boundary wall), tilted panels on racking, wall inverter, breaker
 * panel, two-way meter, street poles, the line-worker truck, batteries.
 *
 * World axes: +x = east, -z = north, +z = south (the street), y = up. Metres.
 */

export const ROOF_Y = 3.8;
export const TILT_RIYADH = (25 * Math.PI) / 180;
const s0 = (v: number) => Math.max(0.0001, v);

/* ------------------------------------------------------------------ panels */

export const PANEL_W = 1.0;
export const PANEL_L = 1.65;

export type PanelLook = {
  /** Rotation of the panel face towards the south, radians. */
  tilt: number;
  /** 0 … 1: brown dust spots on the glass. */
  dust?: number;
  /** 0 … 1: covered by a shadow. */
  shade?: number;
  /** Share of the width (from the west edge) that the shadow covers. */
  shadePart?: number;
  /** Highlight ring (red) to point at one panel. */
  flag?: number;
  /** Racking legs visible (0 … 1 grows them). */
  rails?: number;
  /** Lift above the roof while dropping in. */
  lift?: number;
  scale?: number;
  seed?: number;
};

/** Portrait solar panel; its pivot is the middle of the low (south) edge. */
export const Panel: React.FC<PanelLook & { position: V3 }> = ({
  position,
  tilt,
  dust = 0,
  shade = 0,
  shadePart = 1,
  flag = 0,
  rails = 0,
  lift = 0,
  scale = 1,
  seed = 0,
}) => {
  const face = getPanelFaceTexture();
  if (scale <= 0.001) return null;
  const legH = 0.12;
  const backH = Math.sin(tilt) * PANEL_L;
  const backZ = -Math.cos(tilt) * PANEL_L;
  const spots = Math.round(dust * 14);
  return (
    <group position={[position[0], position[1] + lift, position[2]]} scale={s0(scale)}>
      {/* racking: two side frames that grow with `rails` */}
      {rails > 0.01
        ? [-0.38, 0.38].map((x) => (
            <group key={x} position={[x, 0, 0]} scale={[1, s0(rails), 1]}>
              <Part shape="box" args={[0.05, legH, 0.05]} color={PAL.metal} position={[0, legH / 2, 0]} outline={0.012} />
              <Part shape="box" args={[0.05, legH + backH, 0.05]} color={PAL.metal} position={[0, (legH + backH) / 2, backZ + 0.05]} outline={0.012} />
              <Part shape="box" args={[0.05, 0.05, Math.abs(backZ) + 0.05]} color="#A3ABB8" position={[0, 0.025, backZ / 2]} outline={0.012} />
            </group>
          ))
        : null}
      <group position={[0, rails > 0.01 ? legH * rails : 0.06, 0]} rotation={[tilt, 0, 0]}>
        <group position={[0, 0, -PANEL_L / 2]}>
          {/* aluminium frame + glass */}
          <Part shape="box" args={[PANEL_W, 0.045, PANEL_L]} color="#C9D1DC" outline={0.018} />
          <Part
            shape="box"
            args={[PANEL_W - 0.05, 0.05, PANEL_L - 0.05]}
            color="#ffffff"
            map={face}
            outline={0}
            basic={false}
          />
          {/* junction box (the little black box) on the back */}
          <Part shape="box" args={[0.18, 0.05, 0.12]} color="#1d2129" position={[0, -0.045, -PANEL_L * 0.32]} outline={0.008} />
          {spots > 0
            ? new Array(spots).fill(0).map((_, i) => (
                <Part
                  key={i}
                  shape="cylinder"
                  args={[1, 1, 0.01, 14]}
                  color={i % 3 ? "#B88A55" : "#9C7445"}
                  opacity={Math.min(0.9, dust * 1.3)}
                  outline={0}
                  shadow={false}
                  position={[
                    (random(`dx${seed}-${i}`) - 0.5) * (PANEL_W - 0.15),
                    0.03,
                    (random(`dz${seed}-${i}`) - 0.5) * (PANEL_L - 0.2),
                  ]}
                  scale={[0.06 + random(`ds${seed}-${i}`) * 0.1, 1, 0.05 + random(`dt${seed}-${i}`) * 0.09]}
                />
              ))
            : null}
          {shade > 0.01 ? (
            <Part
              shape="box"
              args={[(PANEL_W + 0.02) * shadePart, 0.056, PANEL_L + 0.02]}
              basic
              color="#0b1530"
              opacity={0.8 * shade}
              outline={0}
              shadow={false}
              position={[(-(PANEL_W + 0.02) * (1 - shadePart)) / 2, 0.002, 0]}
            />
          ) : null}
          {flag > 0.01 ? (
            <Part shape="box" args={[PANEL_W + 0.12, 0.02, PANEL_L + 0.12]} basic color={PAL.danger} opacity={0.75 * flag} outline={0} shadow={false} position={[0, -0.01, 0]} />
          ) : null}
        </group>
      </group>
    </group>
  );
};

/** Little outdoor bulb on a wooden block (the first "load" in the story). */
export const Bulb: React.FC<{ position: V3; lit: number; scale?: number }> = ({ position, lit, scale = 1 }) => {
  if (scale <= 0.001) return null;
  return (
    <group position={position} scale={s0(scale)}>
      <Part shape="box" args={[0.32, 0.1, 0.32]} color="#C8915A" position={[0, 0.05, 0]} outline={0.012} />
      <Part shape="cylinder" args={[0.05, 0.06, 0.12, 12]} color="#9AA3B2" position={[0, 0.16, 0]} outline={0.01} />
      <Part
        shape="sphere"
        args={[0.12, 16, 12]}
        color={lit > 0.5 ? "#FFF3C4" : "#E8EEF5"}
        emissive={lit > 0.5 ? "#FFD25A" : undefined}
        emissiveIntensity={1.2}
        position={[0, 0.32, 0]}
        outline={0.012}
      />
      {lit > 0.01 ? (
        <>
          <Part shape="sphere" args={[0.3, 16, 12]} basic color="#FFE9A0" opacity={0.28 * lit} shadow={false} position={[0, 0.32, 0]} />
          <Part shape="sphere" args={[0.55, 16, 12]} basic color="#FFE9A0" opacity={0.1 * lit} shadow={false} position={[0, 0.32, 0]} />
          <pointLight position={[0, 0.5, 0]} intensity={2.5 * lit} distance={2.5} color="#FFD27A" />
        </>
      ) : null}
    </group>
  );
};

/* ------------------------------------------------------------------ roof furniture */

export const WaterTank: React.FC<{ position: V3 }> = ({ position }) => (
  <group position={position}>
    {[-0.4, 0.4].flatMap((x) =>
      [-0.4, 0.4].map((z) => <Part key={`${x}${z}`} shape="box" args={[0.08, 0.55, 0.08]} color="#7F8897" position={[x, 0.27, z]} outline={0.01} />),
    )}
    <Part shape="box" args={[1.2, 0.08, 1.2]} color="#7F8897" position={[0, 0.56, 0]} outline={0.012} />
    <Part shape="cylinder" args={[0.62, 0.62, 1.5, 24]} color="#F2F4F7" position={[0, 1.35, 0]} outline={0.025} />
    {[0.85, 1.35, 1.85].map((y) => (
      <Part key={y} shape="cylinder" args={[0.635, 0.635, 0.06, 24]} color="#3E8FD8" position={[0, y, 0]} outline={0} />
    ))}
    <Part shape="cylinder" args={[0.5, 0.62, 0.22, 24]} color="#F2F4F7" position={[0, 2.21, 0]} outline={0.02} />
    <Part shape="cylinder" args={[0.2, 0.2, 0.1, 16]} color="#3E8FD8" position={[0, 2.36, 0]} outline={0.012} />
  </group>
);

/** Split-AC outdoor unit. `spin` 0 … 1 = fan speed. */
export const AcOutdoor: React.FC<{ position: V3; rotationY?: number; spin: number; scale?: number }> = ({ position, rotationY = 0, spin, scale = 1 }) => {
  const frame = useCurrentFrame();
  if (scale <= 0.001) return null;
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={s0(scale)}>
      <Part shape="box" args={[0.9, 0.62, 0.34]} color="#E4E8EE" position={[0, 0.36, 0]} outline={0.018} />
      <Part shape="box" args={[0.95, 0.05, 0.4]} color="#C5CCD6" position={[0, 0.03, 0]} outline={0.01} />
      <Part shape="cylinder" args={[0.24, 0.24, 0.03, 24]} color="#47505F" position={[-0.14, 0.37, 0.175]} rotation={[Math.PI / 2, 0, 0]} outline={0.008} />
      <group position={[-0.14, 0.37, 0.19]} rotation={[0, 0, frame * 0.55 * spin]}>
        {[0, 1, 2].map((i) => (
          <Part key={i} shape="box" args={[0.08, 0.4, 0.012]} color="#B9C1CC" rotation={[0, 0, (i * Math.PI * 2) / 3]} outline={0} shadow={false} />
        ))}
      </group>
      {[0, 1, 2, 3, 4].map((i) => (
        <Part key={`g${i}`} shape="box" args={[0.52, 0.012, 0.01]} color="#7B8494" position={[-0.14, 0.17 + i * 0.1, 0.2]} outline={0} shadow={false} />
      ))}
      <Part shape="box" args={[0.2, 0.42, 0.01]} color="#C5CCD6" position={[0.3, 0.36, 0.175]} outline={0.006} />
    </group>
  );
};

/** Saudi villa with a parapet roof, stair room and boundary wall. */
export const Villa: React.FC<{ lights: number; rise?: number }> = ({ lights, rise = 1 }) => {
  if (rise <= 0.001) return null;
  const win = lights > 0.5 ? "#FFE7A3" : "#3D5F93";
  const glow = lights > 0.5 ? "#FFC94A" : undefined;
  const W = 12;
  const D = 9;
  const H = 3.6;
  const wall = "#EFDDBE";
  const trim = "#CBAA80";
  return (
    <group scale={[1, s0(rise), 1]}>
      <Part shape="box" args={[W, H, D]} color={wall} position={[0, H / 2, 0]} outline={0.04} />
      <Part shape="box" args={[W + 0.2, 0.3, D + 0.2]} color={trim} position={[0, 0.15, 0]} outline={0.02} />
      <Part shape="box" args={[W + 0.2, 0.22, D + 0.2]} color={trim} position={[0, H + 0.09, 0]} outline={0.02} />
      {/* roof slab (lighter, dusty concrete) */}
      <Part shape="box" args={[W - 0.4, 0.04, D - 0.4]} color="#D5D3CE" position={[0, ROOF_Y + 0.0, 0]} outline={0} />
      {/* parapet */}
      <Part shape="box" args={[W, 0.75, 0.22]} color={wall} position={[0, ROOF_Y + 0.37, D / 2 - 0.11]} outline={0.022} />
      <Part shape="box" args={[W, 0.75, 0.22]} color={wall} position={[0, ROOF_Y + 0.37, -D / 2 + 0.11]} outline={0.022} />
      <Part shape="box" args={[0.22, 0.75, D]} color={wall} position={[W / 2 - 0.11, ROOF_Y + 0.37, 0]} outline={0.022} />
      <Part shape="box" args={[0.22, 0.75, D]} color={wall} position={[-W / 2 + 0.11, ROOF_Y + 0.37, 0]} outline={0.022} />
      {/* parapet cap */}
      <Part shape="box" args={[W + 0.06, 0.1, 0.3]} color={trim} position={[0, ROOF_Y + 0.79, D / 2 - 0.11]} outline={0.012} />
      <Part shape="box" args={[W + 0.06, 0.1, 0.3]} color={trim} position={[0, ROOF_Y + 0.79, -D / 2 + 0.11]} outline={0.012} />
      <Part shape="box" args={[0.3, 0.1, D]} color={trim} position={[W / 2 - 0.11, ROOF_Y + 0.79, 0]} outline={0.012} />
      <Part shape="box" args={[0.3, 0.1, D]} color={trim} position={[-W / 2 + 0.11, ROOF_Y + 0.79, 0]} outline={0.012} />
      {/* stair room (north-west) */}
      <Part shape="box" args={[2.6, 2.4, 2.2]} color={wall} position={[-4.5, ROOF_Y + 1.2, -3.2]} outline={0.03} />
      <Part shape="box" args={[2.75, 0.18, 2.35]} color={trim} position={[-4.5, ROOF_Y + 2.45, -3.2]} outline={0.015} />
      <Part shape="box" args={[0.85, 1.7, 0.08]} color={PAL.door} position={[-4.2, ROOF_Y + 0.85, -2.08]} outline={0.015} />
      {/* south facade: door + windows (inverter / breaker sit on the east part) */}
      <Part shape="box" args={[1.5, 2.4, 0.12]} color="#7A4E2A" position={[-0.6, 1.2, D / 2 + 0.02]} outline={0.02} />
      <Part shape="box" args={[2.0, 0.16, 0.6]} color={trim} position={[-0.6, 2.55, D / 2 + 0.3]} outline={0.015} />
      {[-4, -2.5].map((x) => (
        <group key={x}>
          <Part shape="box" args={[1.0, 1.4, 0.12]} color={win} emissive={glow} emissiveIntensity={0.7} position={[x, 2.0, D / 2 + 0.02]} outline={0.018} />
          <Part shape="box" args={[1.2, 0.12, 0.2]} color={trim} position={[x, 1.25, D / 2 + 0.08]} outline={0.01} />
        </group>
      ))}
      {[1.4].map((x) => (
        <Part key={x} shape="box" args={[1.0, 1.4, 0.12]} color={win} emissive={glow} emissiveIntensity={0.7} position={[x, 2.0, D / 2 + 0.02]} outline={0.018} />
      ))}
      {[-2.5, 0.5, 3].map((z) => (
        <Part key={`e${z}`} shape="box" args={[0.12, 1.4, 1.0]} color={win} emissive={glow} emissiveIntensity={0.7} position={[W / 2 + 0.02, 2.0, z]} outline={0.018} />
      ))}
      {[-2.5, 1.5].map((z) => (
        <Part key={`w${z}`} shape="box" args={[0.12, 1.4, 1.0]} color={win} emissive={glow} emissiveIntensity={0.7} position={[-W / 2 - 0.02, 2.0, z]} outline={0.018} />
      ))}
    </group>
  );
};

/** Boundary wall (سور) with a gate; the meter box sits on its street face. */
export const BoundaryWall: React.FC = () => {
  const c = "#E9D3AE";
  const cap = "#C9A97E";
  const zF = 6.6;
  const xL = -8;
  const xR = 8;
  const zB = -6.5;
  const h = 2.2;
  const seg = (a: V3, size: V3, k: string) => (
    <group key={k}>
      <Part shape="box" args={size} color={c} position={a} outline={0.025} />
      <Part shape="box" args={[size[0] + 0.08, 0.14, size[2] + 0.08]} color={cap} position={[a[0], h + 0.07, a[2]]} outline={0.012} />
    </group>
  );
  return (
    <group>
      {seg([(xL + -1.8) / 2, h / 2, zF], [-1.8 - xL, h, 0.25], "fl")}
      {seg([(xR + 1.6) / 2, h / 2, zF], [xR - 1.6, h, 0.25], "fr")}
      {seg([xL, h / 2, (zF + zB) / 2], [0.25, h, zF - zB], "l")}
      {seg([xR, h / 2, (zF + zB) / 2], [0.25, h, zF - zB], "r")}
      {seg([0, h / 2, zB], [xR - xL, h, 0.25], "b")}
      {/* gate */}
      <Part shape="box" args={[3.3, 2.0, 0.1]} color="#4B5B73" position={[-0.1, 1.0, zF]} outline={0.02} />
      {new Array(8).fill(0).map((_, i) => (
        <Part key={i} shape="box" args={[0.04, 1.8, 0.12]} color="#C9A55A" position={[-1.5 + i * 0.4, 1.0, zF]} outline={0} />
      ))}
      {/* yard */}
      <Part shape="box" args={[xR - xL, 0.04, zF - zB]} color="#E7D6B8" position={[0, 0.02, (zF + zB) / 2]} outline={0} />
    </group>
  );
};

/* ------------------------------------------------------------------ electrical */

export type ScreenMode = "off" | "sine" | "alert" | "battery" | "watch";

/** Wall inverter. `hybrid` swaps the colours for the hybrid model. */
export const WallInverter: React.FC<{
  position: V3;
  rotationY?: number;
  mode: ScreenMode;
  hybrid?: boolean;
  scale?: number;
}> = ({ position, rotationY = 0, mode, hybrid = false, scale = 1 }) => {
  const frame = useCurrentFrame();
  const phase = mode === "sine" || mode === "battery" || mode === "watch" ? Math.floor(frame / 2) : 0;
  const tex = useCanvasTexture(256, 160, `${mode}-${phase}`, (ctx, w, h) => {
    ctx.fillStyle = mode === "alert" ? "#2a0d10" : "#0c1a2e";
    ctx.fillRect(0, 0, w, h);
    if (mode === "off") return;
    if (mode === "alert") {
      ctx.strokeStyle = "#ff5a5f";
      ctx.lineWidth = 16;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(w / 2 - 34, h / 2 - 34);
      ctx.lineTo(w / 2 + 34, h / 2 + 34);
      ctx.moveTo(w / 2 + 34, h / 2 - 34);
      ctx.lineTo(w / 2 - 34, h / 2 + 34);
      ctx.stroke();
      return;
    }
    ctx.strokeStyle = mode === "watch" ? "#ffd166" : "#5BE3A0";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let x = 16; x <= w - 16; x += 4) {
      const y = h / 2 + Math.sin((x / (w - 32)) * Math.PI * 4 - phase * 0.35) * (h * 0.28);
      if (x === 16) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    if (mode === "battery") {
      ctx.fillStyle = "#5BE3A0";
      ctx.fillRect(w - 46, 14, 30, 16);
    }
  });
  if (scale <= 0.001) return null;
  const body = hybrid ? "#273042" : "#F1F3F6";
  const band = hybrid ? "#2ED47A" : "#F5B700";
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={s0(scale)}>
      <Part shape="box" args={[0.75, 0.95, 0.2]} color={body} position={[0, 0, 0.1]} outline={0.018} />
      <Part shape="box" args={[0.77, 0.07, 0.22]} color={band} position={[0, -0.36, 0.1]} outline={0.008} />
      <Part shape="box" args={[0.36, 0.22, 0.02]} basic color="#ffffff" map={tex} position={[0, 0.17, 0.205]} outline={0.008} />
      {[-0.12, 0, 0.12].map((x) => (
        <Part key={x} shape="sphere" args={[0.025, 8, 6]} basic color={mode === "off" ? "#5b6270" : mode === "alert" ? "#ff5a5f" : "#38e08c"} position={[x, -0.12, 0.205]} outline={0} />
      ))}
    </group>
  );
};

/** Breaker panel (لوحة الكهرباء / الطبلون). */
export const BreakerPanel: React.FC<{ position: V3; open?: number }> = ({ position, open = 0 }) => (
  <group position={position}>
    <Part shape="box" args={[0.6, 0.8, 0.14]} color="#D2D7DF" position={[0, 0, 0.07]} outline={0.016} />
    {open > 0.01
      ? [0, 1].map((r) =>
          new Array(5).fill(0).map((_, i) => (
            <Part key={`${r}${i}`} shape="box" args={[0.06, 0.14, 0.04]} color={i === 4 ? "#F5B700" : "#2A303B"} position={[-0.16 + i * 0.08, 0.12 - r * 0.26, 0.15]} outline={0.004} />
          )),
        )
      : null}
    {open <= 0.01 ? <Part shape="box" args={[0.5, 0.7, 0.02]} color="#BFC6D0" position={[0, 0, 0.15]} outline={0.006} /> : null}
  </group>
);

/** Two-way meter on the boundary wall, with live import / export counters. */
export const Meter: React.FC<{ position: V3; rotationY?: number; imp: number; exp: number; mode: "old" | "two-way" | "net"; net?: number }> = ({
  position,
  rotationY = 0,
  imp,
  exp,
  mode,
  net = 0,
}) => {
  const pad = (n: number) => String(Math.max(0, Math.round(n))).padStart(5, "0");
  const tex = useCanvasTexture(320, 200, `${mode}-${Math.round(imp)}-${Math.round(exp)}-${Math.round(net)}`, (ctx, w, h) => {
    ctx.fillStyle = "#121a22";
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = "middle";
    if (mode === "old") {
      ctx.fillStyle = "#e6edf3";
      ctx.font = "900 64px Cairo";
      ctx.textAlign = "center";
      ctx.fillText(pad(imp), w / 2, h / 2);
      return;
    }
    if (mode === "net") {
      ctx.fillStyle = "#7CF0B0";
      ctx.font = "900 70px Cairo";
      ctx.textAlign = "center";
      ctx.fillText(pad(net), w / 2, h / 2 + 6);
      ctx.font = "700 30px Cairo";
      ctx.fillStyle = "#9fb3c8";
      ctx.fillText("الصافي", w / 2, 28);
      return;
    }
    ctx.textAlign = "left";
    ctx.font = "900 60px Cairo";
    ctx.fillStyle = "#FFB14A";
    ctx.fillText(pad(imp), 26, 60);
    ctx.fillStyle = "#7CF0B0";
    ctx.fillText(pad(exp), 26, 146);
    ctx.textAlign = "right";
    ctx.font = "700 34px Cairo";
    ctx.fillStyle = "#FFB14A";
    ctx.fillText("▼ سحب", w - 18, 60);
    ctx.fillStyle = "#7CF0B0";
    ctx.fillText("▲ تصدير", w - 18, 146);
  });
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Part shape="box" args={[0.75, 0.9, 0.22]} color="#9AA7B6" position={[0, 0, 0.11]} outline={0.018} />
      <Part shape="cylinder" args={[0.3, 0.3, 0.08, 32]} color="#F4F6F9" position={[0, 0.02, 0.25]} rotation={[Math.PI / 2, 0, 0]} outline={0.012} />
      <Part shape="box" args={[0.4, 0.25, 0.02]} basic color="#ffffff" map={tex} position={[0, 0.06, 0.3]} outline={0.006} />
      <Part shape="sphere" args={[0.025, 8, 6]} basic color="#ff4d4f" position={[0.18, -0.16, 0.29]} outline={0} />
    </group>
  );
};

/** Wall battery modules that stack in one by one (`count` 0 … 3, fractional = dropping). */
export const BatteryStack: React.FC<{ position: V3; count: number; charge: number }> = ({ position, count, charge }) => {
  return (
    <group position={position}>
      {[0, 1, 2].map((i) => {
        const k = Math.min(1, Math.max(0, count - i));
        if (k <= 0.001) return null;
        const y = i * 0.42 + (1 - k) * 2.5;
        const level = Math.max(0, Math.min(1, charge));
        return (
          <group key={i} position={[0, y, 0]}>
            <Part shape="box" args={[0.8, 0.38, 0.24]} color="#F1F3F6" position={[0, 0.19, 0.12]} outline={0.016} />
            <Part shape="box" args={[0.5, 0.06, 0.02]} color="#2C3442" position={[0, 0.2, 0.245]} outline={0.004} />
            <group position={[-0.25 + 0.25 * level, 0.2, 0.258]} scale={[s0(level), 1, 1]}>
              <Part shape="box" args={[0.5, 0.06, 0.01]} basic color="#2ED47A" outline={0} shadow={false} />
            </group>
          </group>
        );
      })}
    </group>
  );
};

/* ------------------------------------------------------------------ street */

/** Concrete power pole with a cross-arm; the line runs along x at y≈7. */
export const PowerPole: React.FC<{ position: V3 }> = ({ position }) => (
  <group position={position}>
    <Part shape="cylinder" args={[0.13, 0.2, 8, 12]} color="#B9B4AA" position={[0, 4, 0]} outline={0.02} />
    <Part shape="box" args={[0.16, 0.16, 2.2]} color="#6E7581" position={[0, 7.3, 0]} rotation={[0, Math.PI / 2, 0]} outline={0.012} />
    {[-0.9, 0, 0.9].map((z) => (
      <Part key={z} shape="cylinder" args={[0.06, 0.08, 0.22, 10]} color="#8FD3FF" position={[0, 7.48, z]} outline={0.008} />
    ))}
    <Part shape="cylinder" args={[0.28, 0.28, 0.7, 14]} color="#8E99A8" position={[0, 6.3, -0.32]} outline={0.015} />
  </group>
);

/** Man in hard hat + hi-vis vest (the line worker). */
export const Worker: React.FC<{ position: V3; rotationY?: number; shock?: number; wave?: number }> = ({ position, rotationY = 0, shock = 0, wave = 0 }) => {
  const frame = useCurrentFrame();
  const j = shock > 0.01 ? (random(`wk${frame}`) - 0.5) * 0.08 * shock : 0;
  const arm = -0.6 - wave * 1.6 + Math.sin(frame / 4) * 0.25 * wave;
  return (
    <group position={[position[0] + j, position[1], position[2]]} rotation={[0, rotationY, 0]}>
      <Part shape="cylinder" args={[0.17, 0.2, 0.62, 14]} color="#FF8A1E" position={[0, 0.95, 0]} outline={0.015} />
      {[-0.07, 0.07].map((y) => (
        <Part key={y} shape="cylinder" args={[0.205, 0.205, 0.04, 14]} color="#E9F35A" position={[0, 0.95 + y, 0]} outline={0} />
      ))}
      <Part shape="sphere" args={[0.15, 16, 12]} color="#C68B5E" position={[0, 1.42, 0]} outline={0.012} />
      <Part shape="sphere" args={[0.165, 16, 12]} color="#FFFFFF" position={[0, 1.5, 0]} scale={[1, 0.62, 1]} outline={0.012} />
      <Part shape="box" args={[0.36, 0.03, 0.36]} color="#FFFFFF" position={[0, 1.47, 0.04]} outline={0.008} />
      <group position={[0.2, 1.18, 0]} rotation={[0, 0, arm]}>
        <Part shape="cylinder" args={[0.05, 0.05, 0.5, 8]} color="#FF8A1E" position={[0, -0.22, 0]} outline={0.01} />
        <Part shape="sphere" args={[0.06, 8, 6]} color="#3A3F4A" position={[0, -0.48, 0]} outline={0.008} />
      </group>
      <group position={[-0.2, 1.18, 0]} rotation={[0, 0, 0.3]}>
        <Part shape="cylinder" args={[0.05, 0.05, 0.5, 8]} color="#FF8A1E" position={[0, -0.22, 0]} outline={0.01} />
      </group>
      {shock > 0.01
        ? new Array(8).fill(0).map((_, i) => {
            const a = random(`sh${Math.floor(frame / 2)}-${i}`) * Math.PI * 2;
            const r = 0.35 + random(`sr${Math.floor(frame / 2)}-${i}`) * 0.25;
            return (
              <Part key={i} shape="box" args={[0.05, 0.22, 0.05]} basic color={i % 2 ? "#FFF27A" : "#7FD8FF"} outline={0} shadow={false} position={[Math.cos(a) * r, 1.1 + Math.sin(a) * r, 0.1]} rotation={[0, 0, a]} />
            );
          })
        : null}
    </group>
  );
};

/** Utility truck with a boom; `boom` 0 … 1 raises the bucket to the line. */
export const BucketTruck: React.FC<{ position: V3; boom: number; rotationY?: number; children?: React.ReactNode }> = ({ position, boom, rotationY = 0, children }) => {
  const a = 0.25 + boom * 0.57;
  const L = 6.2;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Part shape="box" args={[4.2, 1.0, 2.0]} color="#F3F5F8" position={[-0.4, 1.0, 0]} outline={0.025} />
      <Part shape="box" args={[1.4, 1.5, 2.0]} color="#F3F5F8" position={[2.3, 1.25, 0]} outline={0.025} />
      <Part shape="box" args={[0.05, 0.7, 1.7]} color="#3B5378" position={[3.0, 1.55, 0]} outline={0.008} />
      <Part shape="box" args={[4.25, 0.18, 2.05]} color="#F5A623" position={[-0.4, 1.0, 0]} outline={0.008} />
      {[-1.6, 0.9, 2.3].flatMap((x) =>
        [-1.0, 1.0].map((z) => <Part key={`${x}${z}`} shape="cylinder" args={[0.42, 0.42, 0.3, 18]} color="#262A33" position={[x, 0.42, z]} rotation={[Math.PI / 2, 0, 0]} outline={0.012} />),
      )}
      <Part shape="cylinder" args={[0.35, 0.35, 0.4, 16]} color="#A3ACB9" position={[-1.6, 1.7, 0]} outline={0.012} />
      <group position={[-1.6, 1.9, 0]} rotation={[0, 0, a]}>
        <Part shape="box" args={[L, 0.22, 0.22]} color="#E9EDF2" position={[L / 2, 0, 0]} outline={0.015} />
        <group position={[L, 0, 0]} rotation={[0, 0, -a]}>
          <Part shape="box" args={[0.9, 1.0, 0.9]} color="#F5C518" position={[0.1, 0.3, 0]} outline={0.02} />
          {children}
        </group>
      </group>
    </group>
  );
};

/** Neighbour villa (simple), lights on or off. */
export const NeighborVilla: React.FC<{ position: V3; rotationY?: number; lights: number; tint?: string; solar?: boolean }> = ({
  position,
  rotationY = 0,
  lights,
  tint = "#EAD7B5",
  solar = false,
}) => {
  const win = lights > 0.5 ? "#FFE7A3" : "#3D5F93";
  const glow = lights > 0.5 ? "#FFC94A" : undefined;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Part shape="box" args={[10, 3.4, 8]} color={tint} position={[0, 1.7, 0]} outline={0.04} />
      <Part shape="box" args={[10.15, 0.7, 8.15]} color={tint} position={[0, 3.75, 0]} outline={0.025} />
      <Part shape="box" args={[10.2, 0.16, 8.2]} color="#C9A97E" position={[0, 4.15, 0]} outline={0.012} />
      <Part shape="box" args={[1.3, 2.2, 0.1]} color="#7A4E2A" position={[0, 1.1, 4.02]} outline={0.02} />
      {[-3, 3].map((x) => (
        <Part key={x} shape="box" args={[1.2, 1.3, 0.1]} color={win} emissive={glow} emissiveIntensity={0.7} position={[x, 2.0, 4.02]} outline={0.02} />
      ))}
      {solar
        ? [-2, -1, 0, 1, 2].map((i) => (
            <Panel key={i} position={[i * 1.1, 3.4, 1]} tilt={TILT_RIYADH} rails={1} scale={1} />
          ))
        : null}
    </group>
  );
};

/** Street: asphalt, kerbs, lane marks and a sidewalk on both sides. */
export const Street: React.FC = () => (
  <group>
    <Part shape="box" args={[400, 0.05, 6]} color="#4A4F5A" position={[0, 0.025, 10.5]} outline={0} />
    <Part shape="box" args={[400, 0.14, 1.4]} color="#D9D2C3" position={[0, 0.07, 7.1]} outline={0} />
    <Part shape="box" args={[400, 0.14, 1.4]} color="#D9D2C3" position={[0, 0.07, 13.9]} outline={0} />
    {new Array(50).fill(0).map((_, i) => (
      <Part key={i} shape="box" args={[1.4, 0.06, 0.14]} color="#F5C542" outline={0} shadow={false} position={[-100 + i * 4, 0.05, 10.5]} />
    ))}
  </group>
);

/* ------------------------------------------------------------------ motor cut-away */

/** Big cut-away of the AC compressor motor: copper stator coils + rotor. */
export const MotorCutaway: React.FC<{ position: V3; spin: number; coils: number; jitter: number }> = ({ position, spin, coils, jitter }) => {
  const frame = useCurrentFrame();
  const j = jitter > 0.01 ? Math.sin(frame * 2.7) * 0.04 * jitter : 0;
  const n = 12;
  return (
    <group position={position}>
      <Part shape="cylinder" args={[1.9, 1.9, 0.9, 40]} color="#5D6675" rotation={[Math.PI / 2, 0, 0]} outline={0.03} />
      <Part shape="cylinder" args={[1.55, 1.55, 0.95, 40]} color="#2F3540" rotation={[Math.PI / 2, 0, 0]} outline={0} />
      {new Array(n).fill(0).map((_, i) => {
        const a = (i / n) * Math.PI * 2;
        const lit = coils > 0.01 && (i % 2 === 0 ? 1 : 0.6);
        return (
          <Part
            key={i}
            shape="box"
            args={[0.34, 0.42, 1.0]}
            color={lit ? "#FF8A3D" : "#C77A3A"}
            emissive={lit ? "#FF5A1F" : undefined}
            emissiveIntensity={0.6 * coils}
            position={[Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0.02]}
            rotation={[0, 0, a]}
            outline={0.012}
          />
        );
      })}
      <group rotation={[0, 0, frame * 0.3 * spin + j]}>
        <Part shape="cylinder" args={[0.85, 0.85, 1.05, 32]} color="#B8C0CC" rotation={[Math.PI / 2, 0, 0]} outline={0.02} />
        {new Array(6).fill(0).map((_, i) => (
          <Part key={i} shape="box" args={[0.12, 1.5, 1.07]} color="#8A93A3" rotation={[0, 0, (i / 6) * Math.PI]} outline={0} />
        ))}
        <Part shape="cylinder" args={[0.18, 0.18, 1.5, 16]} color="#E3E7ED" rotation={[Math.PI / 2, 0, 0]} outline={0.012} />
      </group>
    </group>
  );
};
