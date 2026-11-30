import React from "react";
import { random, useCurrentFrame } from "remotion";
import { Part, type V3 } from "./toon";

/** Reusable cartoon props for the solar series. All sizes are in metres. */

export const PAL = {
  sand: "#EFD39F",
  sandDark: "#E2BC80",
  white: "#F4F6FA",
  metal: "#8A93A3",
  panelFrame: "#DDE3EC",
  panelBlue: "#1E63C9",
  cellLine: "#7CC3FF",
  navy: "#0B3D91",
  sky: "#38B6FF",
  sun: "#F5A623",
  orange: "#E67E22",
  trunk: "#9B6A3C",
  trunkDark: "#86592F",
  leaf: "#4FA845",
  leafDark: "#3E8C36",
  wall: "#EBD8B7",
  trim: "#C9A97E",
  window: "#2D4F86",
  door: "#8B5A2B",
  road: "#4A4F5A",
  roadLine: "#F5C542",
  danger: "#E5484D",
  ok: "#22C55E",
};

const popScale = (s: number) => Math.max(0.0001, s);

export const SolarPanel: React.FC<{
  position: V3;
  rotationY?: number;
  tilt?: number;
  legs?: number;
  size?: [number, number];
  scale?: number;
}> = ({ position, rotationY = 0, tilt = 0.5, legs = 1, size = [2, 1.2], scale = 1 }) => {
  const [w, d] = size;
  const cols = 6;
  const rows = 4;
  if (scale <= 0.001) return null;
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={popScale(scale)}>
      {legs > 0 ? (
        <>
          <Part shape="box" args={[0.08, legs, 0.08]} color={PAL.metal} position={[-w * 0.35, legs / 2, 0]} outline={0.015} />
          <Part shape="box" args={[0.08, legs, 0.08]} color={PAL.metal} position={[w * 0.35, legs / 2, 0]} outline={0.015} />
        </>
      ) : null}
      <group position={[0, legs + 0.05, 0]} rotation={[tilt, 0, 0]}>
        <Part shape="box" args={[w, 0.06, d]} color={PAL.panelFrame} outline={0.025} />
        <Part shape="box" args={[w - 0.1, 0.07, d - 0.1]} color={PAL.panelBlue} outline={0} />
        {new Array(cols - 1).fill(0).map((_, i) => (
          <Part
            key={`c${i}`}
            shape="box"
            args={[0.02, 0.075, d - 0.1]}
            color={PAL.cellLine}
            outline={0}
            shadow={false}
            position={[-w / 2 + 0.05 + ((i + 1) * (w - 0.1)) / cols, 0, 0]}
          />
        ))}
        {new Array(rows - 1).fill(0).map((_, j) => (
          <Part
            key={`r${j}`}
            shape="box"
            args={[w - 0.1, 0.075, 0.02]}
            color={PAL.cellLine}
            outline={0}
            shadow={false}
            position={[0, 0, -d / 2 + 0.05 + ((j + 1) * (d - 0.1)) / rows]}
          />
        ))}
        {/* glare */}
        <Part shape="box" args={[0.18, 0.076, d - 0.12]} color="#9AD2FF" outline={0} shadow={false} position={[-w * 0.18, 0, 0]} rotation={[0, 0.5, 0]} />
      </group>
    </group>
  );
};

export type LoadState = "off" | "on" | "broken";

export const Fridge: React.FC<{ position: V3; state: LoadState; scale?: number }> = ({ position, state, scale = 1 }) => {
  const frame = useCurrentFrame();
  const broken = state === "broken";
  const shake = broken ? (random(`fs${Math.floor(frame / 2)}`) - 0.5) * 0.08 : 0;
  const blink = Math.floor(frame / 5) % 2 === 0;
  const led = state === "on" ? PAL.ok : broken ? (blink ? PAL.danger : "#5b1414") : "#9AA3B2";
  if (scale <= 0.001) return null;
  return (
    <group position={[position[0] + shake, position[1], position[2]]} scale={popScale(scale)}>
      <Part shape="box" args={[0.9, 1.9, 0.8]} color={broken ? "#F3CFCF" : PAL.white} position={[0, 0.95, 0]} outline={0.025} />
      <Part shape="box" args={[0.92, 0.03, 0.82]} color="#AEB6C4" position={[0, 1.22, 0]} outline={0} />
      <Part shape="box" args={[0.06, 0.32, 0.06]} color="#9AA3B2" position={[0.3, 1.5, 0.42]} outline={0.012} />
      <Part shape="box" args={[0.06, 0.55, 0.06]} color="#9AA3B2" position={[0.3, 0.85, 0.42]} outline={0.012} />
      <Part shape="sphere" args={[0.055, 12, 10]} basic color={led} position={[-0.3, 1.75, 0.41]} outline={0.012} />
      {state === "on" ? (
        <Part shape="sphere" args={[0.12, 12, 10]} basic color={PAL.ok} opacity={0.35 + 0.15 * Math.sin(frame / 4)} position={[-0.3, 1.75, 0.41]} shadow={false} />
      ) : null}
      {/* Smoke */}
      {broken
        ? new Array(7).fill(0).map((_, i) => {
            const t = ((frame + i * 9) % 63) / 63;
            return (
              <Part
                key={`smoke${i}`}
                shape="sphere"
                args={[1, 14, 10]}
                color="#7A8494"
                opacity={(1 - t) * 0.85}
                shadow={false}
                position={[Math.sin(t * 5 + i) * 0.3, 2.0 + t * 2.4, -0.1]}
                scale={0.18 + t * 0.55}
              />
            );
          })
        : null}
      {/* Sparks at the cable entry */}
      {broken
        ? new Array(9).fill(0).map((_, i) => {
            const seed = `${Math.floor(frame / 3)}-${i}`;
            const a = random(`a${seed}`) * Math.PI * 2;
            const b = (random(`b${seed}`) - 0.5) * 1.4;
            const l = 0.15 + random(`l${seed}`) * 0.4;
            return (
              <Part
                key={`spark${i}`}
                shape="box"
                args={[0.05, 0.05, 0.05]}
                basic
                color={i % 2 ? "#FFE066" : "#FFB020"}
                outline={0}
                shadow={false}
                position={[0.5 + Math.cos(a) * l * 0.6, 0.4 + Math.sin(a) * l, b * 0.3]}
              />
            );
          })
        : null}
    </group>
  );
};

export const Inverter: React.FC<{ position: V3; on: boolean; scale?: number; post?: boolean }> = ({ position, on, scale = 1, post = true }) => {
  const frame = useCurrentFrame();
  if (scale <= 0.001) return null;
  return (
    <group position={position} scale={popScale(scale)}>
      {post ? <Part shape="box" args={[0.12, 0.6, 0.12]} color={PAL.metal} position={[0, 0.3, 0]} outline={0.015} /> : null}
      <Part shape="box" args={[0.72, 0.92, 0.32]} color={PAL.navy} position={[0, 1.06, 0]} outline={0.025} />
      <Part shape="box" args={[0.74, 0.06, 0.34]} color={PAL.orange} position={[0, 1.5, 0]} outline={0.012} />
      <Part shape="box" args={[0.44, 0.22, 0.02]} basic color={on ? PAL.sky : "#24324F"} position={[0, 1.24, 0.17]} outline={0.012} />
      {on
        ? [0, 1, 2].map((i) => (
            <Part
              key={i}
              shape="box"
              args={[0.06, 0.1, 0.022]}
              basic
              color="#E8F6FF"
              outline={0}
              shadow={false}
              position={[-0.12 + i * 0.12, 1.22 + Math.sin(frame / 4 + i * 2) * 0.04, 0.175]}
            />
          ))
        : null}
      {[0, 1, 2].map((i) => (
        <Part key={`v${i}`} shape="box" args={[0.46, 0.03, 0.02]} color="#082C69" outline={0} position={[0, 0.8 + i * 0.07, 0.17]} />
      ))}
    </group>
  );
};

export const Battery: React.FC<{ position: V3; charge: number; scale?: number }> = ({ position, charge, scale = 1 }) => {
  const level = Math.max(0.001, Math.min(1, charge));
  const color = level > 0.35 ? PAL.ok : level > 0.12 ? PAL.sun : PAL.danger;
  if (scale <= 0.001) return null;
  return (
    <group position={position} scale={popScale(scale)}>
      <Part shape="box" args={[0.95, 0.62, 0.52]} color="#E9EDF3" position={[0, 0.31, 0]} outline={0.025} />
      <Part shape="box" args={[0.97, 0.08, 0.54]} color="#3B4456" position={[0, 0.62, 0]} outline={0.015} />
      <Part shape="cylinder" args={[0.06, 0.06, 0.1, 12]} color={PAL.danger} position={[0.28, 0.7, 0]} outline={0.012} />
      <Part shape="cylinder" args={[0.06, 0.06, 0.1, 12]} color="#20242c" position={[-0.28, 0.7, 0]} outline={0.012} />
      <Part shape="box" args={[0.74, 0.2, 0.02]} color="#1F2937" position={[0, 0.32, 0.265]} outline={0.01} />
      <group position={[-0.35 + 0.35 * level, 0.32, 0.28]} scale={[level, 1, 1]}>
        <Part shape="box" args={[0.7, 0.15, 0.02]} basic color={color} outline={0} shadow={false} />
      </group>
    </group>
  );
};

export const PalmTree: React.FC<{ position: V3; height?: number; lean?: number; rotationY?: number; scale?: number }> = ({
  position,
  height = 5,
  lean = 0.12,
  rotationY = 0,
  scale = 1,
}) => {
  const frame = useCurrentFrame();
  const segs = 6;
  const segH = height / segs;
  const sway = Math.sin(frame / 25 + position[0]) * 0.04;
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {new Array(segs).fill(0).map((_, i) => (
        <Part
          key={i}
          shape="cylinder"
          args={[0.17 - i * 0.008, 0.22 - i * 0.008, segH * 1.02, 10]}
          color={i % 2 ? PAL.trunk : PAL.trunkDark}
          position={[lean * i * i * 0.12, segH * (i + 0.5), 0]}
          outline={0.02}
        />
      ))}
      <group position={[lean * segs * segs * 0.12, height, 0]} rotation={[0, 0, sway]}>
        {new Array(8).fill(0).map((_, i) => (
          <group key={i} rotation={[0, (i / 8) * Math.PI * 2, 0]}>
            <group rotation={[0.55 + (i % 2) * 0.2, 0, 0]}>
              <Part shape="box" args={[0.42, 0.05, 2.1]} color={i % 2 ? PAL.leaf : PAL.leafDark} position={[0, 0, 1.0]} outline={0.02} />
            </group>
          </group>
        ))}
        {[0, 1, 2].map((i) => (
          <Part key={`n${i}`} shape="sphere" args={[0.14, 10, 8]} color="#7A4A22" position={[Math.cos(i * 2.1) * 0.2, -0.15, Math.sin(i * 2.1) * 0.2]} outline={0.015} />
        ))}
      </group>
    </group>
  );
};

export const Cloud: React.FC<{ position: V3; scale?: number }> = ({ position, scale = 1 }) => {
  const frame = useCurrentFrame();
  return (
    <group position={[position[0] + frame * 0.01, position[1], position[2]]} scale={scale}>
      <Part shape="sphere" args={[1.2, 16, 12]} color="#FFFFFF" outline={0.04} shadow={false} />
      <Part shape="sphere" args={[0.9, 16, 12]} color="#FFFFFF" position={[1.3, -0.2, 0]} outline={0.04} shadow={false} />
      <Part shape="sphere" args={[0.8, 16, 12]} color="#FFFFFF" position={[-1.2, -0.25, 0.1]} outline={0.04} shadow={false} />
      <Part shape="sphere" args={[0.7, 16, 12]} color="#FFFFFF" position={[0.4, 0.6, 0.1]} outline={0.04} shadow={false} />
    </group>
  );
};

export const Ground: React.FC = () => (
  <>
    <Part shape="box" args={[600, 0.1, 600]} color={PAL.sand} position={[0, -0.05, 0]} outline={0} />
    {/* Road between the yard and the house */}
    <Part shape="box" args={[600, 0.04, 3]} color={PAL.road} position={[0, 0.02, -3.6]} outline={0} />
    {new Array(60).fill(0).map((_, i) => (
      <Part key={i} shape="box" args={[1.2, 0.05, 0.14]} color={PAL.roadLine} outline={0} shadow={false} position={[-90 + i * 3, 0.03, -3.6]} />
    ))}
  </>
);

export const Dune: React.FC<{ position: V3; scale: V3 }> = ({ position, scale }) => (
  <Part shape="sphere" args={[1, 28, 16]} color={PAL.sandDark} position={position} scale={scale} outline={0} />
);

/** Saudi-style villa that "builds up" from the ground (rise 0 → 1). */
export const House: React.FC<{
  position: V3;
  rise: number;
  lights: number;
  acIn: [number, number, number];
  acOn: boolean;
}> = ({ position, rise, lights, acIn, acOn }) => {
  const frame = useCurrentFrame();
  if (rise <= 0.001) return null;
  const windowColor = lights > 0.5 ? "#FFE7A3" : PAL.window;
  const ac = (i: number, pos: V3, rotY: number) =>
    acIn[i] > 0.001 ? (
      <group key={`ac${i}`} position={pos} rotation={[0, rotY, 0]} scale={popScale(acIn[i])}>
        <Part shape="box" args={[1.1, 0.7, 0.4]} color="#DADFE6" outline={0.02} />
        <Part shape="cylinder" args={[0.24, 0.24, 0.04, 18]} color="#5E6778" position={[0.2, 0, 0.21]} rotation={[Math.PI / 2, 0, 0]} outline={0.01} />
        <group position={[0.2, 0, 0.235]} rotation={[0, 0, acOn ? frame * 0.5 : 0]}>
          <Part shape="box" args={[0.42, 0.06, 0.01]} color="#C7CDD6" outline={0} shadow={false} />
          <Part shape="box" args={[0.06, 0.42, 0.01]} color="#C7CDD6" outline={0} shadow={false} />
        </group>
        <Part shape="box" args={[0.3, 0.45, 0.02]} color="#BFC6D0" position={[-0.32, 0, 0.21]} outline={0} />
      </group>
    ) : null;
  return (
    <group position={position} scale={[1, popScale(rise), 1]}>
      <Part shape="box" args={[9, 3.8, 7]} color={PAL.wall} position={[0, 1.9, 0]} outline={0.04} />
      <Part shape="box" args={[9.12, 0.35, 7.12]} color={PAL.trim} position={[0, 0.175, 0]} outline={0.02} />
      <Part shape="box" args={[9.12, 0.18, 7.12]} color={PAL.trim} position={[0, 3.72, 0]} outline={0.02} />
      {/* Parapet */}
      <Part shape="box" args={[9, 0.55, 0.22]} color={PAL.wall} position={[0, 4.07, 3.39]} outline={0.025} />
      <Part shape="box" args={[9, 0.55, 0.22]} color={PAL.wall} position={[0, 4.07, -3.39]} outline={0.025} />
      <Part shape="box" args={[0.22, 0.55, 7]} color={PAL.wall} position={[4.39, 4.07, 0]} outline={0.025} />
      <Part shape="box" args={[0.22, 0.55, 7]} color={PAL.wall} position={[-4.39, 4.07, 0]} outline={0.025} />
      {/* Roof stair room */}
      <Part shape="box" args={[2.4, 2.2, 2.4]} color={PAL.wall} position={[-2.9, 4.9, -1.9]} outline={0.03} />
      <Part shape="box" args={[0.8, 1.5, 0.08]} color={PAL.door} position={[-2.9, 4.55, -0.68]} outline={0.015} />
      {/* Front door + windows */}
      <Part shape="box" args={[1.4, 2.3, 0.12]} color={PAL.door} position={[0, 1.15, 3.52]} outline={0.02} />
      <Part shape="box" args={[1.8, 0.14, 0.5]} color={PAL.trim} position={[0, 2.45, 3.7]} outline={0.015} />
      {[-3, 3].map((x) => (
        <group key={x}>
          <Part shape="box" args={[1.5, 1.2, 0.12]} color={windowColor} emissive={lights > 0.5 ? "#FFC94A" : undefined} emissiveIntensity={0.6} position={[x, 2.0, 3.52]} outline={0.02} />
          <Part shape="box" args={[0.06, 1.2, 0.14]} color={PAL.white} position={[x, 2.0, 3.54]} outline={0} />
        </group>
      ))}
      {[-1.8, 1.8].map((z) => (
        <Part key={z} shape="box" args={[0.12, 1.2, 1.4]} color={windowColor} emissive={lights > 0.5 ? "#FFC94A" : undefined} emissiveIntensity={0.6} position={[4.52, 2.0, z]} outline={0.02} />
      ))}
      {ac(0, [-3, 3.15, 3.75], 0)}
      {ac(1, [3, 3.15, 3.75], 0)}
      {ac(2, [4.72, 3.0, 0], Math.PI / 2)}
    </group>
  );
};

/** Lattice electricity pylon (height ≈ 9 m) that rises from the ground. */
export const Pylon: React.FC<{ position: V3; rise: number }> = ({ position, rise }) => {
  if (rise <= 0.001) return null;
  const H = 9;
  const lean = Math.atan(0.7 / H);
  const leg = (x: number, z: number) => (
    <Part
      key={`${x}${z}`}
      shape="box"
      args={[0.12, H * 1.005, 0.12]}
      color="#3B4456"
      position={[x * 0.55, H / 2, z * 0.55]}
      rotation={[-z * lean, 0, x * lean]}
      outline={0.015}
    />
  );
  return (
    <group position={position} scale={[1, popScale(rise), 1]}>
      {leg(1, 1)}
      {leg(-1, 1)}
      {leg(1, -1)}
      {leg(-1, -1)}
      {[2.5, 5, 7.2].map((y) => (
        <Part key={y} shape="box" args={[1.4 - y * 0.12, 0.08, 1.4 - y * 0.12]} color="#3B4456" position={[0, y, 0]} outline={0.01} />
      ))}
      <Part shape="box" args={[3.6, 0.14, 0.14]} color="#3B4456" position={[0, 7.8, 0]} outline={0.015} />
      <Part shape="box" args={[2.6, 0.14, 0.14]} color="#3B4456" position={[0, 8.7, 0]} outline={0.015} />
      {[-1.7, 1.7].map((x) => (
        <Part key={x} shape="cylinder" args={[0.08, 0.08, 0.35, 10]} color={PAL.sky} position={[x, 7.6, 0]} outline={0.01} />
      ))}
    </group>
  );
};

/** Smaller neighbour villa with its own rooftop array, for the finale. */
export const NeighborHouse: React.FC<{ position: V3; scale: number; rotationY?: number; tint?: string }> = ({
  position,
  scale,
  rotationY = 0,
  tint = PAL.wall,
}) => {
  if (scale <= 0.001) return null;
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={popScale(scale)}>
      <Part shape="box" args={[7, 3.4, 6]} color={tint} position={[0, 1.7, 0]} outline={0.04} />
      <Part shape="box" args={[7.1, 0.4, 6.1]} color={PAL.trim} position={[0, 3.6, 0]} outline={0.02} />
      <Part shape="box" args={[1.2, 2.1, 0.1]} color={PAL.door} position={[0, 1.05, 3.02]} outline={0.02} />
      {[-2.3, 2.3].map((x) => (
        <Part key={x} shape="box" args={[1.3, 1.1, 0.1]} color={PAL.window} position={[x, 1.9, 3.02]} outline={0.02} />
      ))}
      {[-2, 0, 2].flatMap((x) =>
        [-1.4, 0.6].map((z) => (
          <SolarPanel key={`${x}${z}`} position={[x, 3.8, z]} legs={0.2} size={[1.7, 1]} tilt={0.3} />
        )),
      )}
    </group>
  );
};
