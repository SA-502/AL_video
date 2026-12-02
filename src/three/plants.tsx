import React from "react";
import { useCurrentFrame } from "remotion";
import { getPanelFaceTexture } from "./canvasTexture";
import { PAL } from "./objects";
import { Part, type V3 } from "./toon";

/**
 * Power stations for episode 3 (cartoon style, metres). Every station is built around its own
 * origin and faces +z (towards the camera). Motion is driven by the frame number only.
 */

/* ------------------------------------------------------------------ helpers */

/** Rising puffs of smoke / steam from `position`. */
export const Smoke: React.FC<{
  position: V3;
  color?: string;
  count?: number;
  rise?: number;
  size?: number;
  drift?: number;
  speed?: number;
  seed?: number;
}> = ({ position, color = "#5A5F6B", count = 7, rise = 7, size = 0.9, drift = 2.2, speed = 0.011, seed = 0 }) => {
  const frame = useCurrentFrame();
  return (
    <group position={position}>
      {new Array(count).fill(0).map((_, i) => {
        const t = (frame * speed + i / count + seed * 0.37) % 1;
        const sway = Math.sin(frame / 20 + i * 1.7) * 0.18 * t * rise * 0.25;
        return (
          <Part
            key={i}
            shape="sphere"
            args={[1, 14, 10]}
            color={color}
            opacity={Math.min(0.92, (1 - t) * 1.1)}
            outline={0}
            shadow={false}
            position={[drift * t + sway, t * rise, 0]}
            scale={size * (0.45 + t * 1.5)}
          />
        );
      })}
    </group>
  );
};

/** Chimney with red/white bands. */
const Chimney: React.FC<{ position: V3; height: number; r?: number }> = ({ position, height, r = 0.7 }) => {
  const bands = 5;
  const h = height / bands;
  return (
    <group position={position}>
      {new Array(bands).fill(0).map((_, i) => (
        <Part
          key={i}
          shape="cylinder"
          args={[r * (1 - (i + 1) * 0.07), r * (1 - i * 0.07), h * 1.01, 16]}
          color={i % 2 ? "#E8EBF0" : "#D8453A"}
          position={[0, h * (i + 0.5), 0]}
          outline={0.03}
        />
      ))}
      <Part shape="cylinder" args={[r * 0.66, r * 0.66, 0.1, 16]} color="#2A2F3A" position={[0, height + 0.02, 0]} outline={0.01} />
    </group>
  );
};

const Windows: React.FC<{ y: number; z: number; xs: number[]; w?: number; h?: number; glow?: boolean }> = ({ y, z, xs, w = 0.9, h = 0.9, glow }) => (
  <>
    {xs.map((x) => (
      <Part key={x} shape="box" args={[w, h, 0.1]} color={glow ? "#FFD27A" : "#3D5F93"} emissive={glow ? "#FF9F1C" : undefined} emissiveIntensity={0.8} position={[x, y, z]} outline={0.015} />
    ))}
  </>
);

/** Oil barrel. */
export const Barrel: React.FC<{ position: V3; rotation?: V3 }> = ({ position, rotation }) => (
  <group position={position} rotation={rotation}>
    <Part shape="cylinder" args={[0.34, 0.34, 0.9, 14]} color="#D9442B" outline={0.025} />
    <Part shape="cylinder" args={[0.355, 0.355, 0.07, 14]} color="#8E2A1B" position={[0, 0.22, 0]} outline={0} />
    <Part shape="cylinder" args={[0.355, 0.355, 0.07, 14]} color="#8E2A1B" position={[0, -0.22, 0]} outline={0} />
    <Part shape="cylinder" args={[0.2, 0.2, 0.02, 14]} color="#F3C13A" position={[0, 0.455, 0]} outline={0} />
  </group>
);

/* ------------------------------------------------------------------ oil */

/** Oil-fired plant with a conveyor of barrels running into the furnace. */
export const OilPlant: React.FC<{ barrels?: number }> = ({ barrels = 1 }) => {
  const frame = useCurrentFrame();
  const N = 9;
  const gap = 1.7;
  const len = N * gap;
  return (
    <group>
      <Part shape="box" args={[11, 5, 6]} color="#B9C0CC" position={[3, 2.5, 0]} outline={0.04} />
      <Part shape="box" args={[11.3, 0.4, 6.3]} color="#7F8897" position={[3, 5.1, 0]} outline={0.02} />
      <Windows y={3} z={3.03} xs={[1, 3.5, 6, 8.5]} glow />
      <Part shape="box" args={[2.4, 3, 0.1]} color="#4A515E" position={[-0.8, 1.5, 3.03]} outline={0.02} />
      <Chimney position={[1, 5.3, -1.2]} height={9} />
      <Chimney position={[5.2, 5.3, -1.2]} height={9} />
      <Smoke position={[1, 14.6, -1.2]} color="#3E434E" rise={9} size={1.1} drift={3.2} seed={0} />
      <Smoke position={[5.2, 14.6, -1.2]} color="#4A4F5B" rise={9} size={1.1} drift={3.2} seed={1} />
      {/* storage tanks */}
      {[0, 1].map((i) => (
        <group key={i} position={[10.5 + i * 3.6, 0, -2.2 + i * 0.8]}>
          <Part shape="cylinder" args={[1.5, 1.5, 3.2, 20]} color="#E8EBF0" position={[0, 1.6, 0]} outline={0.035} />
          <Part shape="cylinder" args={[1.55, 1.55, 0.2, 20]} color="#D8453A" position={[0, 2.4, 0]} outline={0} />
        </group>
      ))}
      {/* barrel conveyor */}
      <Part shape="box" args={[len + 1, 0.3, 1.2]} color="#3C424E" position={[-4 - len / 2 + 0.5, 0.15, 3.6]} outline={0.02} />
      {barrels > 0
        ? new Array(N).fill(0).map((_, i) => {
            const x = -4 - len + ((frame * 0.13 * 1 + i * gap) % len);
            return <Barrel key={i} position={[x, 0.75, 3.6]} />;
          })
        : null}
      {/* stack of spare barrels */}
      {[0, 1, 2].map((i) => (
        <Barrel key={`s${i}`} position={[-3 - i * 0.75, 0.45, 6.2]} rotation={[Math.PI / 2, 0, 0]} />
      ))}
    </group>
  );
};

/* ------------------------------------------------------------------ nuclear */

export const NuclearPlant: React.FC = () => {
  const tower = (x: number, z: number, seed: number) => (
    <group position={[x, 0, z]}>
      <Part shape="cylinder" args={[2.6, 3.7, 5.2, 28]} color="#D9DEE6" position={[0, 2.6, 0]} outline={0.04} />
      <Part shape="cylinder" args={[3.05, 2.6, 5.2, 28]} color="#E6EAF0" position={[0, 7.8, 0]} outline={0.04} />
      <Part shape="cylinder" args={[2.9, 2.9, 0.18, 28]} color="#8E97A8" position={[0, 10.45, 0]} outline={0.01} />
      <Smoke position={[0, 10.6, 0]} color="#FFFFFF" rise={7} size={1.8} drift={2} count={6} speed={0.007} seed={seed} />
    </group>
  );
  return (
    <group>
      {tower(-3, -6, 0)}
      {tower(4, -6.5, 1)}
      <Part shape="box" args={[12, 4, 6.5]} color="#C9CFDA" position={[1, 2, 2]} outline={0.04} />
      <Part shape="box" args={[12.3, 0.35, 6.8]} color="#8E97A8" position={[1, 4.1, 2]} outline={0.02} />
      <Windows y={2.4} z={5.28} xs={[-3, -0.5, 2, 4.5]} />
      {/* reactor dome */}
      <Part shape="cylinder" args={[2.7, 2.7, 3.2, 28]} color="#EEF1F5" position={[8.5, 1.6, 2.5]} outline={0.04} />
      <Part shape="sphere" args={[2.7, 28, 14]} color="#EEF1F5" position={[8.5, 3.2, 2.5]} scale={[1, 0.8, 1]} outline={0.04} />
      <Part shape="cylinder" args={[0.5, 0.5, 0.08, 20]} color="#F5C518" position={[8.5, 1.6, 5.22]} rotation={[Math.PI / 2, 0, 0]} outline={0.01} />
    </group>
  );
};

/* ------------------------------------------------------------------ coal */

export const CoalPlant: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <group>
      <Part shape="box" args={[10, 5.5, 6]} color="#A8AFBB" position={[3, 2.75, 0]} outline={0.04} />
      <Part shape="box" args={[10.3, 0.4, 6.3]} color="#6F7787" position={[3, 5.6, 0]} outline={0.02} />
      <Windows y={3.2} z={3.03} xs={[1.5, 4, 6.5]} glow />
      <Chimney position={[0, 5.8, -1.5]} height={10.5} r={0.8} />
      <Chimney position={[5.5, 5.8, -1.5]} height={10.5} r={0.8} />
      <Smoke position={[0, 16.4, -1.5]} color="#262932" rise={10} size={1.3} drift={3.6} seed={0} />
      <Smoke position={[5.5, 16.4, -1.5]} color="#2D303A" rise={10} size={1.3} drift={3.6} seed={1} />
      {/* coal pile + belt */}
      {[
        [-10, 0, 2.6, 1.8],
        [-8.2, 0, 3.4, 1.4],
        [-11.4, 0, 3.2, 1.2],
      ].map(([x, , z, r], i) => (
        <Part key={i} shape="cone" args={[r as number, (r as number) * 1.4, 10]} color="#2A2D36" position={[x as number, (r as number) * 0.7, z as number]} outline={0.03} />
      ))}
      <Part shape="box" args={[8.5, 0.3, 0.9]} color="#3C424E" position={[-3.2, 2.1, 3.4]} rotation={[0, 0, 0.32]} outline={0.02} />
      {new Array(6).fill(0).map((_, i) => {
        const t = ((frame * 0.014 + i / 6) % 1) * 8;
        return <Part key={i} shape="sphere" args={[0.28, 8, 6]} color="#15171D" position={[-7.2 + t * 0.95, 0.72 + t * 0.285 + 0.45, 3.4]} outline={0.01} />;
      })}
    </group>
  );
};

/* ------------------------------------------------------------------ gas */

export const GasPlant: React.FC = () => {
  const frame = useCurrentFrame();
  const flick = 1 + Math.sin(frame * 0.9) * 0.12 + Math.sin(frame * 1.7) * 0.08;
  return (
    <group>
      <Part shape="box" args={[9, 4, 5]} color="#B6C6DA" position={[3, 2, 0]} outline={0.04} />
      <Part shape="box" args={[9.3, 0.35, 5.3]} color="#6F7F96" position={[3, 4.1, 0]} outline={0.02} />
      <Windows y={2.4} z={2.53} xs={[0.5, 2.5, 4.5, 6.5]} />
      {/* turbine hall pipe + stack */}
      <Part shape="cylinder" args={[0.55, 0.55, 8, 16]} color="#8E97A8" position={[3, 5.1, -0.5]} rotation={[0, 0, Math.PI / 2]} outline={0.03} />
      <Part shape="cylinder" args={[0.55, 0.75, 9, 16]} color="#D3D8E0" position={[7.8, 8.5, -1]} outline={0.035} />
      <Smoke position={[7.8, 13.2, -1]} color="#9AA3B2" rise={6} size={0.8} drift={2.2} count={5} seed={2} />
      {/* spherical gas tank on legs */}
      <group position={[-7.5, 0, 1]}>
        {[0, 1, 2].map((i) => (
          <Part key={i} shape="cylinder" args={[0.14, 0.14, 2.4, 8]} color="#6F7787" position={[Math.cos((i * Math.PI * 2) / 3) * 1.5, 1.2, Math.sin((i * Math.PI * 2) / 3) * 1.5]} outline={0.015} />
        ))}
        <Part shape="sphere" args={[2.5, 24, 16]} color="#F0F3F8" position={[0, 3.6, 0]} outline={0.04} />
        <Part shape="cylinder" args={[2.52, 2.52, 0.28, 24]} color="#38B6FF" position={[0, 3.6, 0]} outline={0} />
      </group>
      <Part shape="cylinder" args={[0.22, 0.22, 4.4, 10]} color="#7F8897" position={[-3.6, 1.1, 1]} rotation={[0, 0, Math.PI / 2]} outline={0.02} />
      {/* flare */}
      <Part shape="cylinder" args={[0.1, 0.18, 6, 8]} color="#6F7787" position={[-12.5, 3, -1]} outline={0.02} />
      <group position={[-12.5, 6.2, -1]} scale={[flick, flick, flick]}>
        <Part shape="cone" args={[0.5, 1.7, 10]} color="#FF7A1A" emissive="#FF9F1C" emissiveIntensity={1.4} position={[0, 0.8, 0]} outline={0.02} basic />
        <Part shape="cone" args={[0.28, 1.0, 10]} color="#FFD84A" position={[0, 0.6, 0]} outline={0} basic />
      </group>
    </group>
  );
};

/* ------------------------------------------------------------------ solar */

const FieldPanel: React.FC<{ position: V3; tilt: number }> = ({ position, tilt }) => {
  const face = getPanelFaceTexture();
  return (
    <group position={position}>
      <Part shape="box" args={[0.06, 0.5, 0.06]} color="#8A93A3" position={[0, 0.25, 0]} outline={0.01} />
      <group position={[0, 0.62, 0]} rotation={[tilt, 0, 0]}>
        <Part shape="box" args={[1.0, 0.05, 1.65]} color="#C9D1DC" outline={0.018} />
        <Part shape="box" args={[0.94, 0.06, 1.59]} color="#ffffff" map={face} outline={0} />
      </group>
    </group>
  );
};

/** Utility-scale PV field, rows facing south (+z). */
export const SolarField: React.FC<{ rows?: number; cols?: number; tilt?: number }> = ({ rows = 5, cols = 10, tilt = (25 * Math.PI) / 180 }) => (
  <group>
    {new Array(rows).fill(0).flatMap((_, r) =>
      new Array(cols).fill(0).map((__, c) => (
        <FieldPanel key={`${r}-${c}`} position={[(c - (cols - 1) / 2) * 1.12, 0, -r * 3.6]} tilt={tilt} />
      )),
    )}
    {/* control building */}
    <Part shape="box" args={[3.4, 2.4, 2.4]} color="#E6EAF0" position={[-8.2, 1.2, -4.5]} outline={0.035} />
    <Part shape="box" args={[3.6, 0.2, 2.6]} color="#38B6FF" position={[-8.2, 2.5, -4.5]} outline={0.02} />
  </group>
);

/* ------------------------------------------------------------------ wind */

export const WindTurbine: React.FC<{ speed?: number }> = ({ speed = 0.07 }) => {
  const frame = useCurrentFrame();
  return (
    <group>
      <Part shape="cylinder" args={[0.22, 0.46, 13, 16]} color="#F4F6FA" position={[0, 6.5, 0]} outline={0.035} />
      <Part shape="box" args={[0.8, 0.8, 2.2]} color="#E1E6EE" position={[0, 13.2, 0.1]} outline={0.03} />
      <group position={[0, 13.2, 1.4]} rotation={[0, 0, frame * speed]}>
        <Part shape="sphere" args={[0.5, 14, 10]} color="#F4F6FA" outline={0.03} />
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]}>
            <Part shape="box" args={[0.45, 5.6, 0.12]} color="#F4F6FA" position={[0, 3.1, 0]} outline={0.03} />
          </group>
        ))}
      </group>
    </group>
  );
};

/** Sun that "pays for itself": big toon sun with simple rays. */
export const BigSun: React.FC<{ position: V3; scale?: number }> = ({ position, scale = 1 }) => {
  const frame = useCurrentFrame();
  return (
    <group position={position} scale={scale} rotation={[0, 0, frame * 0.004]}>
      <Part shape="sphere" args={[3, 24, 16]} color="#FFD84A" outline={0.07} basic fog={false} shadow={false} />
      {new Array(12).fill(0).map((_, i) => (
        <group key={i} rotation={[0, 0, (i / 12) * Math.PI * 2]}>
          <Part shape="box" args={[0.45, 1.8, 0.2]} color={PAL.sun} position={[0, 5.2, 0]} outline={0.04} basic fog={false} shadow={false} />
        </group>
      ))}
    </group>
  );
};
