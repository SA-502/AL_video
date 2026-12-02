import React, { useMemo } from "react";
import * as THREE from "three";
import { random, useCurrentFrame } from "remotion";
import { useCanvasTexture } from "./canvasTexture";
import {
  asphalt,
  brushed,
  dustFilm,
  fins,
  frond,
  panelFace,
  pavers,
  roofConcrete,
  sand,
  softBlob,
  softShadow,
  stucco,
  stuccoBump,
  trunkBark,
} from "./textures";
import { Cable, Part, type V3 } from "./toon";
import { PANEL_L, PANEL_W, ROOF_Y, TILT_RIYADH } from "./villa";

/**
 * Studio-quality props for the rooftop episodes (look = "studio").
 * Same names and props as ./villa.tsx, so a story can switch library without other changes.
 *
 * Rules these models follow (keep them when you add new ones):
 *  - real-world proportions in metres (a 400 W panel is 1.0 × 1.65 m, a split-AC outdoor unit 0.9 × 0.6 m …);
 *  - every visible part is a real component (frame, glass, junction box, cable glands, fins, brackets …);
 *  - bevelled edges, physically based materials (metal / plastic / glass / plaster), no ink outline;
 *  - nothing floats: every object stands on feet, brackets or a wall.
 *
 * World axes: +x = east, -z = north, +z = south (the street), y = up.
 */

export { PANEL_L, PANEL_W, ROOF_Y, TILT_RIYADH };
const s0 = (v: number) => Math.max(0.0001, v);

/* ------------------------------------------------------------------ helpers */

const geoCache = new Map<string, THREE.BufferGeometry>();
const G = (key: string, make: () => THREE.BufferGeometry) => {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
};

type StdProps = {
  geo: THREE.BufferGeometry;
  color?: string;
  rough?: number;
  metal?: number;
  coat?: number;
  map?: THREE.Texture | null;
  bump?: THREE.Texture | null;
  bumpScale?: number;
  emissive?: string;
  ei?: number;
  opacity?: number;
  alphaTest?: number;
  side?: THREE.Side;
  basic?: boolean;
  position?: V3;
  rotation?: V3;
  scale?: number | V3;
  cast?: boolean;
  receive?: boolean;
  depthWrite?: boolean;
};

/** A mesh with a physically based material (used where a primitive `Part` is not enough). */
const Std: React.FC<StdProps> = ({
  geo,
  color = "#ffffff",
  rough = 0.6,
  metal = 0,
  coat = 0,
  map = null,
  bump = null,
  bumpScale = 1,
  emissive = "#000000",
  ei = 1,
  opacity = 1,
  alphaTest = 0,
  side = THREE.FrontSide,
  basic = false,
  position,
  rotation,
  scale,
  cast = true,
  receive = true,
  depthWrite,
}) => {
  const transparent = opacity < 1 || (map !== null && alphaTest === 0 && basic);
  return (
    <mesh geometry={geo} position={position} rotation={rotation} scale={scale} castShadow={cast} receiveShadow={receive}>
      {basic ? (
        <meshBasicMaterial color={color} map={map} transparent={transparent} opacity={opacity} side={side} toneMapped={false} depthWrite={depthWrite ?? !transparent} alphaTest={alphaTest} />
      ) : coat > 0 ? (
        <meshPhysicalMaterial
          color={color}
          roughness={rough}
          metalness={metal}
          clearcoat={coat}
          clearcoatRoughness={0.06}
          map={map}
          bumpMap={bump}
          bumpScale={bumpScale}
          emissive={emissive}
          emissiveIntensity={ei}
          transparent={opacity < 1}
          opacity={opacity}
          side={side}
          alphaTest={alphaTest}
          depthWrite={depthWrite ?? opacity >= 1}
        />
      ) : (
        <meshStandardMaterial
          color={color}
          roughness={rough}
          metalness={metal}
          map={map}
          bumpMap={bump}
          bumpScale={bumpScale}
          emissive={emissive}
          emissiveIntensity={ei}
          transparent={opacity < 1}
          opacity={opacity}
          side={side}
          alphaTest={alphaTest}
          depthWrite={depthWrite ?? opacity >= 1}
        />
      )}
    </mesh>
  );
};

const plane = (w: number, h: number) => G(`plane:${w}:${h}`, () => new THREE.PlaneGeometry(w, h));
const lathe = (key: string, pts: [number, number][], seg = 48) => G(`lathe:${key}`, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg));
const torus = (r: number, t: number, arc = Math.PI * 2) => G(`torus:${r}:${t}:${arc}`, () => new THREE.TorusGeometry(r, t, 12, 64, arc));
const capsule = (r: number, l: number) => G(`capsule:${r}:${l}`, () => new THREE.CapsuleGeometry(r, l, 8, 20));
const cyl = (rt: number, rb: number, h: number, seg = 32, open = false) => G(`cyl:${rt}:${rb}:${h}:${seg}:${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));

/** A box between two points (struts, braces). */
const Strut: React.FC<{ a: V3; b: V3; size?: number; color?: string; metal?: number; rough?: number }> = ({ a, b, size = 0.04, color = "#AEB6C1", metal = 0.7, rough = 0.4 }) => {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  return <Part shape="box" args={[size, len, size]} color={color} metal={metal} rough={rough} position={[mid.x, mid.y, mid.z]} rotation={[e.x, e.y, e.z]} bevel={size * 0.15} />;
};

/** Soft contact shadow under an object (fakes ambient occlusion where it matters most). */
export const ContactShadow: React.FC<{ position: V3; size: [number, number]; opacity?: number }> = ({ position, size, opacity = 0.35 }) => (
  <Std geo={plane(size[0], size[1])} basic color="#1a1208" map={softBlob()} opacity={opacity} rotation={[-Math.PI / 2, 0, 0]} position={position} cast={false} receive={false} depthWrite={false} />
);

const ALU = "#C9CED6";
const GALV = "#B4BBC3";

/* ------------------------------------------------------------------ solar panel */

export type PanelLook = {
  tilt: number;
  dust?: number;
  shade?: number;
  shadePart?: number;
  flag?: number;
  rails?: number;
  lift?: number;
  scale?: number;
  seed?: number;
};

/**
 * 400 W mono panel (1.0 × 1.65 m, 35 mm anodised frame) on a ballasted tilt frame.
 * Pivot: middle of the low (south) edge, face towards +y/+z.
 */
export const Panel: React.FC<PanelLook & { position: V3 }> = ({ position, tilt, dust = 0, shade = 0, shadePart = 1, flag = 0, rails = 0, lift = 0, scale = 1 }) => {
  if (scale <= 0.001) return null;
  const legH = 0.12;
  const L = PANEL_L;
  const W = PANEL_W;
  const reach = L * 0.82; // rear leg sits under 82 % of the length
  const rearZ = -Math.cos(tilt) * reach;
  const rearH = legH + Math.sin(tilt) * reach;
  const y0 = rails > 0.01 ? legH * rails : 0.06;
  return (
    <group position={[position[0], position[1] + lift, position[2]]} scale={s0(scale)}>
      {/* ballasted racking: two triangular aluminium frames on concrete blocks */}
      {rails > 0.01
        ? [-0.36, 0.36].map((x) => (
            <group key={x} position={[x, 0, 0]} scale={[1, s0(rails), 1]}>
              <Part shape="box" args={[0.16, 0.09, 0.32]} color="#B9B4AA" rough={0.95} position={[0, 0.045, 0.02]} bevel={0.012} />
              <Part shape="box" args={[0.16, 0.09, 0.32]} color="#B9B4AA" rough={0.95} position={[0, 0.045, rearZ]} bevel={0.012} />
              <Part shape="box" args={[0.04, 0.035, Math.abs(rearZ) + 0.3]} color={ALU} metal={0.8} rough={0.35} position={[0, 0.105, rearZ / 2 + 0.02]} bevel={0.006} />
              <Strut a={[0, 0.1, 0]} b={[0, legH + 0.01, 0]} size={0.035} color={ALU} />
              <Strut a={[0, 0.1, rearZ]} b={[0, rearH, rearZ]} size={0.035} color={ALU} />
              <Strut a={[0, 0.12, 0.0]} b={[0, rearH * 0.62, rearZ * 0.75]} size={0.025} color={GALV} />
            </group>
          ))
        : null}
      <group position={[0, y0, 0]} rotation={[tilt, 0, 0]}>
        <group position={[0, 0, -L / 2]}>
          {/* frame */}
          {[-1, 1].map((sx) => (
            <Part key={`l${sx}`} shape="box" args={[0.035, 0.04, L]} color={ALU} metal={0.85} rough={0.3} position={[sx * (W / 2 - 0.0175), 0, 0]} bevel={0.006} />
          ))}
          {[-1, 1].map((sz) => (
            <Part key={`s${sz}`} shape="box" args={[W - 0.07, 0.04, 0.035]} color={ALU} metal={0.85} rough={0.3} position={[0, 0, sz * (L / 2 - 0.0175)]} bevel={0.006} />
          ))}
          {/* glass over the cells */}
          <Part shape="box" args={[W - 0.066, 0.01, L - 0.066]} color="#ffffff" map={panelFace()} rough={0.22} coat={0.45} position={[0, 0.011, 0]} bevel={0.002} />
          {/* backsheet + junction box with its two leads and MC4 plugs */}
          <Part shape="box" args={[W - 0.066, 0.004, L - 0.066]} color="#EEF0F3" rough={0.8} position={[0, -0.012, 0]} bevel={0.001} />
          <group position={[0, -0.03, -L / 2 + 0.28]}>
            <Part shape="box" args={[0.16, 0.03, 0.11]} color="#1E2229" rough={0.55} bevel={0.008} />
            <Part shape="box" args={[0.13, 0.008, 0.08]} color="#2A2F38" rough={0.5} position={[0, -0.017, 0]} bevel={0.003} />
            {[-1, 1].map((sx) => (
              <group key={sx}>
                <Cable points={[[sx * 0.08, 0, 0], [sx * 0.2, -0.01, 0.02], [sx * 0.33, -0.02, 0.1]]} radius={0.0065} color="#15181d" />
                <Part shape="cylinder" args={[0.011, 0.011, 0.06, 16]} color="#15181d" rough={0.5} position={[sx * 0.34, -0.02, 0.12]} rotation={[Math.PI / 2, 0, 0]} />
              </group>
            ))}
          </group>
          {/* dust film */}
          {dust > 0.01 ? (
            <Std geo={plane(W - 0.07, L - 0.07)} map={dustFilm()} color="#ffffff" rough={0.95} opacity={Math.min(0.62, dust * 0.62)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0175, 0]} cast={false} />
          ) : null}
          {/* shadow falling on part of the panel (soft edge on the lit side) */}
          {shade > 0.01 ? (
            <Std
              geo={plane((W - 0.02) * shadePart, L - 0.02)}
              basic
              map={softShadow()}
              color="#0a1226"
              opacity={0.7 * shade}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[-(W - 0.02) / 2 + ((W - 0.02) * shadePart) / 2, 0.019, 0]}
              cast={false}
              receive={false}
            />
          ) : null}
          {/* highlight frame */}
          {flag > 0.01
            ? [
                [W + 0.06, 0.03, 0, -L / 2 - 0.03],
                [W + 0.06, 0.03, 0, L / 2 + 0.03],
                [0.03, L + 0.06, -W / 2 - 0.03, 0],
                [0.03, L + 0.06, W / 2 + 0.03, 0],
              ].map(([w, l, x, z], i) => (
                <Part key={i} shape="box" args={[w, 0.03, l]} basic color="#FF4D52" opacity={flag} position={[x, 0.03, z]} shadow={false} />
              ))
            : null}
        </group>
      </group>
    </group>
  );
};

/* ------------------------------------------------------------------ bulb */

/** Outdoor bulb in a weatherproof socket box. */
export const Bulb: React.FC<{ position: V3; lit: number; scale?: number }> = ({ position, lit, scale = 1 }) => {
  if (scale <= 0.001) return null;
  const glass = lathe(
    "a60",
    [
      [0.0, 0.0],
      [0.034, 0.0],
      [0.04, 0.03],
      [0.07, 0.075],
      [0.098, 0.13],
      [0.108, 0.18],
      [0.1, 0.225],
      [0.075, 0.26],
      [0.04, 0.278],
      [0.0, 0.283],
    ],
  );
  const on = lit > 0.5;
  return (
    <group position={position} scale={s0(scale)}>
      <Part shape="box" args={[0.26, 0.08, 0.26]} color="#B9B4AA" rough={0.95} position={[0, 0.04, 0]} bevel={0.01} />
      <Part shape="box" args={[0.13, 0.07, 0.13]} color="#E9ECEF" rough={0.45} position={[0, 0.115, 0]} bevel={0.012} />
      <Part shape="cylinder" args={[0.038, 0.044, 0.06, 24]} color="#E9ECEF" rough={0.4} position={[0, 0.18, 0]} />
      {/* E27 screw base */}
      {[0, 1, 2].map((i) => (
        <Std key={i} geo={torus(0.034, 0.006)} color="#C8CDD3" metal={0.9} rough={0.3} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.215 + i * 0.013, 0]} />
      ))}
      <Part shape="cylinder" args={[0.034, 0.034, 0.045, 24]} color="#BFC5CC" metal={0.9} rough={0.35} position={[0, 0.228, 0]} />
      <Std
        geo={glass}
        position={[0, 0.245, 0]}
        color={on ? "#FFF6D8" : "#EEF2F6"}
        rough={0.08}
        coat={1}
        emissive={on ? "#FFC85A" : "#000000"}
        ei={on ? 2.4 * lit : 0}
        opacity={on ? 1 : 0.92}
      />
      {lit > 0.01 ? (
        <>
          <sprite position={[0, 0.39, 0]} scale={[0.9 * lit, 0.9 * lit, 1]}>
            <spriteMaterial map={softBlob()} color="#FFD27A" transparent opacity={0.55 * lit} depthWrite={false} toneMapped={false} />
          </sprite>
          <pointLight position={[0, 0.45, 0.05]} intensity={1.6 * lit} distance={2.2} decay={1.6} color="#FFD27A" />
        </>
      ) : null}
    </group>
  );
};

/* ------------------------------------------------------------------ water tank */

/** Ribbed polyethylene water tank (the usual Saudi roof tank) on a galvanised stand. */
export const WaterTank: React.FC<{ position: V3 }> = ({ position }) => {
  const body = useMemo(() => {
    const pts: [number, number][] = [[0, 0], [0.56, 0], [0.6, 0.04]];
    for (let i = 0; i < 6; i++) {
      const y = 0.06 + i * 0.24;
      pts.push([0.6, y + 0.02], [0.625, y + 0.06], [0.625, y + 0.16], [0.6, y + 0.2]);
    }
    pts.push([0.6, 1.5], [0.56, 1.58], [0.44, 1.66], [0.26, 1.7], [0.2, 1.71], [0, 1.71]);
    return lathe("tank", pts, 64);
  }, []);
  return (
    <group position={position}>
      <ContactShadow position={[0, 0.012, 0]} size={[1.8, 1.8]} opacity={0.4} />
      {/* stand */}
      {[-0.42, 0.42].flatMap((x) => [-0.42, 0.42].map((z) => <Part key={`${x}${z}`} shape="box" args={[0.05, 0.55, 0.05]} color={GALV} metal={0.7} rough={0.45} position={[x, 0.275, z]} bevel={0.006} />))}
      {[-0.42, 0.42].map((z) => (
        <Part key={`bx${z}`} shape="box" args={[0.9, 0.04, 0.04]} color={GALV} metal={0.7} rough={0.45} position={[0, 0.2, z]} bevel={0.005} />
      ))}
      {[-0.42, 0.42].map((x) => (
        <Part key={`bz${x}`} shape="box" args={[0.04, 0.04, 0.9]} color={GALV} metal={0.7} rough={0.45} position={[x, 0.2, 0]} bevel={0.005} />
      ))}
      <Part shape="box" args={[1.0, 0.04, 1.0]} color="#A9B0B9" metal={0.6} rough={0.5} position={[0, 0.57, 0]} bevel={0.008} />
      {/* tank */}
      <Std geo={body} position={[0, 0.59, 0]} color="#F1EFEA" rough={0.55} coat={0.15} />
      <Part shape="cylinder" args={[0.2, 0.21, 0.08, 40]} color="#2E7FCF" rough={0.4} position={[0, 2.34, 0]} />
      <Part shape="cylinder" args={[0.06, 0.06, 0.03, 20]} color="#2E7FCF" rough={0.4} position={[0, 2.395, 0]} />
      {/* outlet + pipe to the roof */}
      <Part shape="cylinder" args={[0.03, 0.03, 0.2, 16]} color="#8E969F" rough={0.5} position={[0.6, 0.72, 0]} rotation={[0, 0, Math.PI / 2]} />
      <Cable points={[[0.7, 0.72, 0], [0.82, 0.6, 0], [0.84, 0.2, 0.05], [0.84, 0.03, 0.25]]} radius={0.028} color="#DADDE1" rough={0.6} />
    </group>
  );
};

/* ------------------------------------------------------------------ split AC */

/** Split-AC outdoor unit (0.9 × 0.6 × 0.32 m): fan grille, condenser fins, service panel, insulated pipes. */
export const AcOutdoor: React.FC<{ position: V3; rotationY?: number; spin: number; scale?: number }> = ({ position, rotationY = 0, spin, scale = 1 }) => {
  const frame = useCurrentFrame();
  if (scale <= 0.001) return null;
  const cx = -0.13;
  const cy = 0.38;
  const zf = 0.165;
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={s0(scale)}>
      <ContactShadow position={[0, 0.01, 0]} size={[1.3, 0.75]} opacity={0.45} />
      {/* feet on rubber pads */}
      {[-0.32, 0.32].map((x) => (
        <group key={x}>
          <Part shape="box" args={[0.08, 0.04, 0.36]} color="#2A2D33" rough={0.9} position={[x, 0.02, 0]} bevel={0.01} />
          <Part shape="box" args={[0.06, 0.05, 0.34]} color={GALV} metal={0.6} rough={0.45} position={[x, 0.065, 0]} bevel={0.006} />
        </group>
      ))}
      {/* cabinet */}
      <Part shape="box" args={[0.9, 0.6, 0.32]} color="#ECEDEB" rough={0.42} coat={0.25} position={[0, 0.39, 0]} bevel={0.025} />
      {/* fin coil on the back and left side */}
      <Std geo={plane(0.84, 0.54)} map={fins([6, 1])} color="#ffffff" rough={0.5} metal={0.4} position={[0, 0.39, -0.1615]} rotation={[0, Math.PI, 0]} />
      <Std geo={plane(0.28, 0.54)} map={fins([2, 1])} color="#ffffff" rough={0.5} metal={0.4} position={[-0.4515, 0.39, 0]} rotation={[0, -Math.PI / 2, 0]} />
      {/* fan opening: dark cavity, blades, grille */}
      <Part shape="cylinder" args={[0.235, 0.235, 0.02, 48]} color="#1B1E23" rough={0.9} position={[cx, cy, zf - 0.005]} rotation={[Math.PI / 2, 0, 0]} />
      <group position={[cx, cy, zf - 0.03]} rotation={[0, 0, frame * 0.6 * spin]}>
        <Part shape="cylinder" args={[0.045, 0.06, 0.05, 24]} color="#3A3F47" rough={0.5} rotation={[Math.PI / 2, 0, 0]} />
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation={[0, 0, (i * Math.PI) / 2]}>
            <Part shape="box" args={[0.1, 0.18, 0.008]} color="#5B626C" rough={0.45} position={[0, 0.12, 0.0]} rotation={[0, 0.5, 0]} bevel={0.003} />
          </group>
        ))}
      </group>
      {[0.07, 0.115, 0.16, 0.205, 0.24].map((r) => (
        <Std key={r} geo={torus(r, 0.0035)} color="#2C3037" rough={0.5} metal={0.3} position={[cx, cy, zf + 0.004]} />
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Part key={`sp${i}`} shape="box" args={[0.006, 0.48, 0.006]} color="#2C3037" rough={0.5} position={[cx, cy, zf + 0.004]} rotation={[0, 0, (i * Math.PI) / 6]} bevel={0.001} />
      ))}
      {/* service panel with vent slits */}
      <Part shape="box" args={[0.24, 0.52, 0.012]} color="#E2E4E1" rough={0.45} position={[0.3, 0.39, zf + 0.004]} bevel={0.004} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Part key={`v${i}`} shape="box" args={[0.15, 0.008, 0.006]} color="#9097A1" rough={0.6} position={[0.3, 0.2 + i * 0.03, zf + 0.011]} bevel={0.001} />
      ))}
      <Part shape="box" args={[0.08, 0.025, 0.004]} color="#4D7FC4" rough={0.4} position={[0.3, 0.58, zf + 0.012]} bevel={0.001} />
      {/* insulated refrigerant pipes + power cable leaving the right side */}
      <Part shape="box" args={[0.012, 0.16, 0.12]} color="#D7D9D6" rough={0.5} position={[0.456, 0.22, 0.02]} bevel={0.003} />
      <Cable points={[[0.46, 0.2, 0.04], [0.56, 0.18, 0.04], [0.62, 0.06, -0.04], [0.66, 0.03, -0.4]]} radius={0.022} color="#F2F2EF" rough={0.7} />
      <Cable points={[[0.46, 0.25, -0.02], [0.58, 0.22, -0.02], [0.64, 0.08, -0.1], [0.7, 0.03, -0.42]]} radius={0.016} color="#F2F2EF" rough={0.7} />
    </group>
  );
};

/* ------------------------------------------------------------------ villa */

/** Najdi-style triangular crenellations (شرفات) along a parapet edge. */
const Crenels: React.FC<{ from: V3; dir: "x" | "z"; length: number; color: string }> = ({ from, dir, length, color }) => {
  const n = Math.floor(length / 0.75);
  const geo = G("crenel", () => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.13, 0);
    sh.lineTo(0.13, 0);
    sh.lineTo(0.13, 0.06);
    sh.lineTo(0.05, 0.06);
    sh.lineTo(0.05, 0.12);
    sh.lineTo(0, 0.18);
    sh.lineTo(-0.05, 0.12);
    sh.lineTo(-0.05, 0.06);
    sh.lineTo(-0.13, 0.06);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 });
    g.translate(0, 0, -0.07);
    return g;
  });
  return (
    <group>
      {new Array(n).fill(0).map((_, i) => {
        const t = (i + 0.5) * (length / n) - length / 2;
        const p: V3 = dir === "x" ? [from[0] + t, from[1], from[2]] : [from[0], from[1], from[2] + t];
        return <Std key={i} geo={geo} color={color} rough={0.85} map={stucco()} position={p} rotation={[0, dir === "x" ? 0 : Math.PI / 2, 0]} />;
      })}
    </group>
  );
};

/** Aluminium window with a mullion, sill and reflective glass (warm glow at night). */
const Window: React.FC<{ position: V3; size: [number, number]; facing: "z" | "x" | "-x"; lit: boolean }> = ({ position, size, facing, lit }) => {
  const [w, h] = size;
  const rot: V3 = facing === "z" ? [0, 0, 0] : facing === "x" ? [0, Math.PI / 2, 0] : [0, -Math.PI / 2, 0];
  const frame = "#5E5A55";
  return (
    <group position={position} rotation={rot}>
      <Part shape="box" args={[w + 0.24, h + 0.24, 0.06]} color="#D8C3A0" rough={0.85} position={[0, 0, 0.01]} bevel={0.01} />
      <Part shape="box" args={[w, h, 0.05]} color={frame} rough={0.4} metal={0.5} position={[0, 0, 0.03]} bevel={0.008} />
      <Part
        shape="box"
        args={[w - 0.1, h - 0.1, 0.02]}
        color={lit ? "#FFE3A0" : "#5A7FA8"}
        rough={0.05}
        coat={lit ? 0 : 1}
        metal={lit ? 0 : 0.2}
        emissive={lit ? "#FFC25A" : undefined}
        emissiveIntensity={lit ? 1.1 : 0}
        position={[0, 0, 0.05]}
        bevel={0.002}
      />
      <Part shape="box" args={[0.04, h - 0.08, 0.03]} color={frame} rough={0.4} metal={0.5} position={[0, 0, 0.065]} bevel={0.004} />
      <Part shape="box" args={[w + 0.3, 0.06, 0.16]} color="#CDB590" rough={0.8} position={[0, -h / 2 - 0.14, 0.07]} bevel={0.01} />
    </group>
  );
};

/** Saudi villa with a parapet roof, Najdi crenellations, stair room and boundary wall. */
export const Villa: React.FC<{ lights: number; rise?: number }> = ({ lights, rise = 1 }) => {
  if (rise <= 0.001) return null;
  const lit = lights > 0.5;
  const W = 12;
  const D = 9;
  const H = 3.6;
  const wall = "#EBD9BA";
  const trim = "#C8A87E";
  const tex = stucco([3, 1]);
  const bmp = stuccoBump([6, 2]);
  return (
    <group scale={[1, s0(rise), 1]}>
      <Part shape="box" args={[W, H, D]} color={wall} map={tex} bump={bmp} bumpScale={0.6} rough={0.9} position={[0, H / 2, 0]} bevel={0.02} />
      {/* stone plinth and cornice bands */}
      <Part shape="box" args={[W + 0.12, 0.42, D + 0.12]} color="#B99B76" rough={0.95} position={[0, 0.21, 0]} bevel={0.02} />
      <Part shape="box" args={[W + 0.18, 0.16, D + 0.18]} color={trim} rough={0.85} position={[0, H + 0.08, 0]} bevel={0.02} />
      <Part shape="box" args={[W + 0.1, 0.07, D + 0.1]} color="#B5946C" rough={0.85} position={[0, H - 0.05, 0]} bevel={0.01} />
      {/* roof slab */}
      <Part shape="box" args={[W - 0.44, 0.05, D - 0.44]} color="#C4BEB3" map={roofConcrete([3, 2.25])} rough={0.95} position={[0, ROOF_Y, 0]} bevel={0.005} />
      {/* parapet with cap and crenellations */}
      {[
        [[0, ROOF_Y + 0.37, D / 2 - 0.11], [W, 0.75, 0.22]],
        [[0, ROOF_Y + 0.37, -D / 2 + 0.11], [W, 0.75, 0.22]],
        [[W / 2 - 0.11, ROOF_Y + 0.37, 0], [0.22, 0.75, D]],
        [[-W / 2 + 0.11, ROOF_Y + 0.37, 0], [0.22, 0.75, D]],
      ].map(([p, a], i) => (
        <Part key={i} shape="box" args={a as V3} color={wall} map={tex} rough={0.9} position={p as V3} bevel={0.015} />
      ))}
      {[
        [[0, ROOF_Y + 0.78, D / 2 - 0.11], [W + 0.06, 0.08, 0.3]],
        [[0, ROOF_Y + 0.78, -D / 2 + 0.11], [W + 0.06, 0.08, 0.3]],
        [[W / 2 - 0.11, ROOF_Y + 0.78, 0], [0.3, 0.08, D]],
        [[-W / 2 + 0.11, ROOF_Y + 0.78, 0], [0.3, 0.08, D]],
      ].map(([p, a], i) => (
        <Part key={`c${i}`} shape="box" args={a as V3} color={trim} rough={0.85} position={p as V3} bevel={0.012} />
      ))}
      <Crenels from={[0, ROOF_Y + 0.82, D / 2 - 0.11]} dir="x" length={W - 0.4} color={wall} />
      <Crenels from={[0, ROOF_Y + 0.82, -D / 2 + 0.11]} dir="x" length={W - 0.4} color={wall} />
      <Crenels from={[W / 2 - 0.11, ROOF_Y + 0.82, 0]} dir="z" length={D - 0.4} color={wall} />
      <Crenels from={[-W / 2 + 0.11, ROOF_Y + 0.82, 0]} dir="z" length={D - 0.4} color={wall} />
      {/* rain spouts (مزاريب) */}
      {[-4.5, 4.5].map((x) => (
        <Part key={`sp${x}`} shape="box" args={[0.1, 0.08, 0.4]} color={trim} rough={0.8} position={[x, ROOF_Y + 0.08, D / 2 + 0.18]} bevel={0.012} />
      ))}
      {/* stair room (north-west) */}
      <group position={[-4.5, ROOF_Y, -3.2]}>
        <Part shape="box" args={[2.6, 2.4, 2.2]} color={wall} map={stucco([1, 1])} rough={0.9} position={[0, 1.2, 0]} bevel={0.02} />
        <Part shape="box" args={[2.78, 0.16, 2.38]} color={trim} rough={0.85} position={[0, 2.44, 0]} bevel={0.015} />
        <Crenels from={[0, 2.52, 1.08]} dir="x" length={2.4} color={wall} />
        <Part shape="box" args={[0.95, 1.85, 0.08]} color="#E4DBCB" rough={0.85} position={[0.3, 0.95, 1.1]} bevel={0.01} />
        <Part shape="box" args={[0.82, 1.75, 0.06]} color="#6B4A2C" rough={0.6} position={[0.3, 0.9, 1.13]} bevel={0.01} />
        <Part shape="sphere" args={[0.03, 16, 12]} color="#C9A55A" metal={0.9} rough={0.3} position={[0.6, 0.95, 1.18]} />
      </group>
      {/* south facade: entrance */}
      <group position={[-0.6, 0, D / 2]}>
        <Part shape="box" args={[2.0, 2.9, 0.12]} color="#D9C29C" rough={0.85} position={[0, 1.45, 0.04]} bevel={0.02} />
        {[-0.37, 0.37].map((x) => (
          <group key={x}>
            <Part shape="box" args={[0.72, 2.4, 0.08]} color="#6E4526" rough={0.55} coat={0.3} position={[x, 1.2 + 0.0, 0.12]} bevel={0.01} />
            {[0.7, 1.55].map((y) => (
              <Part key={y} shape="box" args={[0.5, 0.62, 0.03]} color="#5E3A1F" rough={0.55} position={[x, y, 0.17]} bevel={0.008} />
            ))}
            <Part shape="box" args={[0.03, 0.35, 0.04]} color="#C9A55A" metal={0.9} rough={0.3} position={[x - Math.sign(x) * 0.28, 1.25, 0.19]} bevel={0.005} />
          </group>
        ))}
        <Part shape="box" args={[2.4, 0.14, 0.75]} color={trim} rough={0.8} position={[0, 2.95, 0.38]} bevel={0.02} />
        <Part shape="box" args={[2.1, 0.18, 1.0]} color="#C9BFAE" rough={0.95} position={[0, 0.09, 0.5]} bevel={0.02} />
      </group>
      {[-4, -2.5, 1.4].map((x) => (
        <Window key={x} position={[x, 2.0, D / 2]} size={[1.0, 1.4]} facing="z" lit={lit} />
      ))}
      {[-2.5, 0.5, 3].map((z) => (
        <Window key={`e${z}`} position={[W / 2, 2.0, z]} size={[1.0, 1.4]} facing="x" lit={lit} />
      ))}
      {[-2.5, 1.5].map((z) => (
        <Window key={`w${z}`} position={[-W / 2, 2.0, z]} size={[1.0, 1.4]} facing="-x" lit={lit} />
      ))}
    </group>
  );
};

/** Boundary wall (سور) with piers, a steel gate and a paved yard. */
export const BoundaryWall: React.FC = () => {
  const c = "#E6D1AC";
  const cap = "#C6A67C";
  const zF = 6.6;
  const xL = -8;
  const xR = 8;
  const zB = -6.5;
  const h = 2.2;
  const seg = (a: V3, size: V3, k: string) => (
    <group key={k}>
      <Part shape="box" args={size} color={c} map={stucco([Math.max(1, Math.max(size[0], size[2]) / 4), 0.6])} rough={0.9} position={a} bevel={0.015} />
      <Part shape="box" args={[size[0] + 0.08, 0.12, size[2] + 0.08]} color={cap} rough={0.85} position={[a[0], h + 0.06, a[2]]} bevel={0.012} />
    </group>
  );
  const piers: V3[] = [
    [xL, 0, zF],
    [xR, 0, zF],
    [-1.8, 0, zF],
    [1.6, 0, zF],
    [-4.9, 0, zF],
    [4.8, 0, zF],
    [xL, 0, zB],
    [xR, 0, zB],
    [xL, 0, 0],
    [xR, 0, 0],
  ];
  return (
    <group>
      {seg([(xL + -1.8) / 2, h / 2, zF], [-1.8 - xL, h, 0.25], "fl")}
      {seg([(xR + 1.6) / 2, h / 2, zF], [xR - 1.6, h, 0.25], "fr")}
      {seg([xL, h / 2, (zF + zB) / 2], [0.25, h, zF - zB], "l")}
      {seg([xR, h / 2, (zF + zB) / 2], [0.25, h, zF - zB], "r")}
      {seg([0, h / 2, zB], [xR - xL, h, 0.25], "b")}
      {piers.map((p, i) => (
        <group key={i} position={p}>
          <Part shape="box" args={[0.45, h + 0.35, 0.45]} color={c} map={stucco([0.3, 0.6])} rough={0.9} position={[0, (h + 0.35) / 2, 0]} bevel={0.02} />
          <Part shape="box" args={[0.55, 0.1, 0.55]} color={cap} rough={0.85} position={[0, h + 0.4, 0]} bevel={0.015} />
          <Part shape="box" args={[0.3, 0.12, 0.3]} color={cap} rough={0.85} position={[0, h + 0.51, 0]} bevel={0.015} />
        </group>
      ))}
      {/* steel gate: frame, bars, solid lower panel */}
      <group position={[-0.1, 0, zF]}>
        <Part shape="box" args={[3.3, 0.08, 0.08]} color="#3E4A5C" metal={0.6} rough={0.4} position={[0, 2.0, 0]} bevel={0.01} />
        <Part shape="box" args={[3.3, 0.9, 0.06]} color="#465469" metal={0.5} rough={0.4} position={[0, 0.55, 0]} bevel={0.01} />
        {[-1.62, 0, 1.62].map((x) => (
          <Part key={x} shape="box" args={[0.08, 2.0, 0.08]} color="#3E4A5C" metal={0.6} rough={0.4} position={[x, 1.0, 0]} bevel={0.01} />
        ))}
        {new Array(15).fill(0).map((_, i) => (
          <Part key={`b${i}`} shape="cylinder" args={[0.016, 0.016, 1.0, 12]} color="#3E4A5C" metal={0.6} rough={0.4} position={[-1.5 + i * 0.215, 1.5, 0]} />
        ))}
        <Part shape="box" args={[3.3, 0.05, 0.07]} color="#C9A55A" metal={0.9} rough={0.3} position={[0, 1.02, 0]} bevel={0.006} />
      </group>
      {/* paved yard */}
      <Part shape="box" args={[xR - xL, 0.04, zF - zB]} color="#E5D7BE" map={pavers([8, 6.5])} rough={0.9} position={[0, 0.02, (zF + zB) / 2]} bevel={0.002} />
    </group>
  );
};

/* ------------------------------------------------------------------ electrical */

export type ScreenMode = "off" | "sine" | "alert" | "battery" | "watch";

/** Wall-mounted string inverter: rounded housing, glossy front with LCD, side heatsink fins, cable glands, DC isolator. */
export const WallInverter: React.FC<{ position: V3; rotationY?: number; mode: ScreenMode; hybrid?: boolean; scale?: number }> = ({
  position,
  rotationY = 0,
  mode,
  hybrid = false,
  scale = 1,
}) => {
  const frame = useCurrentFrame();
  const phase = mode === "sine" || mode === "battery" || mode === "watch" ? Math.floor(frame / 2) : 0;
  const tex = useCanvasTexture(512, 300, `${mode}-${phase}-${hybrid}`, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, mode === "alert" ? "#3a1014" : "#0e2038");
    bg.addColorStop(1, mode === "alert" ? "#220a0c" : "#081424");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    if (mode === "off") return;
    // status bar
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(0, 0, w, 44);
    ctx.fillStyle = "#9FB6D0";
    ctx.font = "700 26px Cairo";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(hybrid ? "HYBRID" : "ON-GRID", 18, 23);
    if (mode === "alert") {
      ctx.strokeStyle = "#ff5a5f";
      ctx.lineWidth = 22;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(w / 2 - 56, h / 2 - 34);
      ctx.lineTo(w / 2 + 56, h / 2 + 78);
      ctx.moveTo(w / 2 + 56, h / 2 - 34);
      ctx.lineTo(w / 2 - 56, h / 2 + 78);
      ctx.stroke();
      return;
    }
    ctx.strokeStyle = mode === "watch" ? "#ffd166" : "#5BE3A0";
    ctx.lineWidth = 12;
    ctx.lineCap = "round";
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    for (let x = 24; x <= w - 24; x += 4) {
      const y = 44 + (h - 44) / 2 + Math.sin((x / (w - 48)) * Math.PI * 4 - phase * 0.35) * ((h - 44) * 0.3);
      if (x === 24) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (mode === "battery") {
      ctx.strokeStyle = "#5BE3A0";
      ctx.lineWidth = 4;
      ctx.strokeRect(w - 86, 10, 56, 24);
      ctx.fillStyle = "#5BE3A0";
      ctx.fillRect(w - 82, 14, 40, 16);
      ctx.fillRect(w - 28, 17, 5, 10);
    }
  });
  if (scale <= 0.001) return null;
  const body = hybrid ? "#2A3342" : "#F2F3F5";
  const accent = hybrid ? "#2ED47A" : "#F5B700";
  const led = mode === "off" ? "#4b515c" : mode === "alert" ? "#ff4d52" : "#34e08a";
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={s0(scale)}>
      {/* wall bracket */}
      <Part shape="box" args={[0.5, 0.62, 0.02]} color="#4A515C" metal={0.6} rough={0.5} position={[0, 0, 0.01]} bevel={0.004} />
      {/* housing */}
      <Part shape="box" args={[0.66, 0.88, 0.19]} color={body} rough={0.32} coat={0.6} position={[0, 0, 0.12]} bevel={0.045} />
      {/* side heatsink fins */}
      {[-1, 1].flatMap((sx) =>
        [0, 1, 2, 3, 4, 5].map((i) => (
          <Part key={`${sx}${i}`} shape="box" args={[0.026, 0.76, 0.01]} color="#B7BEC8" metal={0.75} rough={0.35} position={[sx * 0.341, 0, 0.045 + i * 0.026]} bevel={0.002} />
        )),
      )}
      {/* glossy black front with the screen */}
      <Part shape="box" args={[0.54, 0.4, 0.012]} color="#0F141B" rough={0.08} coat={1} position={[0, 0.17, 0.215]} bevel={0.01} />
      <Std geo={plane(0.42, 0.25)} basic map={tex} color="#ffffff" position={[0, 0.19, 0.2215]} cast={false} receive={false} />
      {[-0.06, 0, 0.06].map((x) => (
        <Part key={x} shape="sphere" args={[0.011, 16, 12]} color={led} emissive={led} emissiveIntensity={mode === "off" ? 0 : 2.2} position={[x, 0.01, 0.222]} />
      ))}
      {/* accent line + model badge */}
      <Part shape="box" args={[0.56, 0.018, 0.004]} color={accent} emissive={accent} emissiveIntensity={0.25} rough={0.3} position={[0, -0.07, 0.215]} bevel={0.002} />
      <Part shape="box" args={[0.16, 0.03, 0.003]} color={hybrid ? "#9AA6B8" : "#8E96A1"} rough={0.4} position={[0, -0.32, 0.214]} bevel={0.001} />
      {/* cable glands underneath + short leads into conduits */}
      {[-0.2, -0.1, 0.04, 0.14].map((x, i) => (
        <group key={x} position={[x, -0.45, 0.12]}>
          <Part shape="cylinder" args={[0.017, 0.02, 0.035, 20]} color="#2B2F36" rough={0.5} />
          <Cable points={[[0, -0.01, 0], [0, -0.12, 0], [0, -0.22, -0.06 + i * 0.0]]} radius={0.009} color={i < 2 ? "#1A1D22" : "#2D3440"} />
        </group>
      ))}
      {/* DC isolator switch */}
      <group position={[0.22, -0.46, 0.12]}>
        <Part shape="box" args={[0.1, 0.05, 0.1]} color="#3A3F47" rough={0.55} bevel={0.01} />
        <Part shape="box" args={[0.08, 0.025, 0.025]} color="#E2423A" rough={0.45} position={[0, -0.035, 0]} bevel={0.006} />
      </group>
    </group>
  );
};

/** Distribution board (الطبلون). `open` swings the door open to show the breakers. */
export const BreakerPanel: React.FC<{ position: V3; open?: number }> = ({ position, open = 0 }) => (
  <group position={position}>
    <Part shape="box" args={[0.6, 0.8, 0.14]} color="#DCE0E5" metal={0.25} rough={0.4} position={[0, 0, 0.07]} bevel={0.015} />
    <Part shape="box" args={[0.52, 0.72, 0.01]} color="#C7CDD4" rough={0.6} position={[0, 0, 0.141]} bevel={0.003} />
    {[0, 1].map((r) => (
      <group key={r}>
        <Part shape="box" args={[0.48, 0.03, 0.02]} color="#8E96A1" metal={0.7} rough={0.4} position={[0, 0.12 - r * 0.28, 0.15]} bevel={0.003} />
        {new Array(6).fill(0).map((_, i) => (
          <group key={i} position={[-0.19 + i * 0.075, 0.12 - r * 0.28, 0.175]}>
            <Part shape="box" args={[0.065, 0.15, 0.06]} color={r === 0 && i === 5 ? "#F5B700" : "#F3F4F6"} rough={0.45} bevel={0.006} />
            <Part shape="box" args={[0.02, 0.035, 0.03]} color="#2A2F38" rough={0.5} position={[0, 0.012, 0.035]} bevel={0.004} />
          </group>
        ))}
      </group>
    ))}
    <group position={[-0.3, 0, 0.145]} rotation={[0, -open * 1.9, 0]}>
      <Part shape="box" args={[0.6, 0.8, 0.025]} color="#E6E9ED" metal={0.25} rough={0.4} position={[0.3, 0, 0.0125]} bevel={0.01} />
      {[0, 1, 2, 3].map((i) => (
        <Part key={i} shape="box" args={[0.34, 0.012, 0.006]} color="#AEB5BE" rough={0.5} position={[0.3, 0.27 - i * 0.03, 0.027]} bevel={0.002} />
      ))}
      <Part shape="box" args={[0.03, 0.12, 0.03]} color="#3A3F47" rough={0.5} position={[0.55, 0, 0.04]} bevel={0.006} />
    </group>
  </group>
);

/** Utility smart meter in a grey polycarbonate enclosure with a clear window. */
export const Meter: React.FC<{ position: V3; rotationY?: number; imp: number; exp: number; mode: "old" | "two-way" | "net"; net?: number }> = ({
  position,
  rotationY = 0,
  imp,
  exp,
  mode,
  net = 0,
}) => {
  const pad = (n: number) => String(Math.max(0, Math.round(n))).padStart(5, "0");
  const tex = useCanvasTexture(400, 250, `${mode}-${Math.round(imp)}-${Math.round(exp)}-${Math.round(net)}`, (ctx, w, h) => {
    ctx.fillStyle = "#9FB59A";
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(255,255,255,0.18)");
    g.addColorStop(1, "rgba(0,0,0,0.12)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = "middle";
    const ink = "#16220f";
    if (mode === "old") {
      ctx.fillStyle = ink;
      ctx.font = "900 86px Cairo";
      ctx.textAlign = "center";
      ctx.fillText(pad(imp), w / 2, h / 2 + 4);
      ctx.font = "700 26px Cairo";
      ctx.textAlign = "right";
      ctx.fillText("kWh", w - 16, h - 24);
      return;
    }
    if (mode === "net") {
      ctx.fillStyle = ink;
      ctx.font = "900 90px Cairo";
      ctx.textAlign = "center";
      ctx.fillText(pad(net), w / 2, h / 2 + 14);
      ctx.font = "800 34px Cairo";
      ctx.fillText("الصافي", w / 2, 34);
      return;
    }
    ctx.textAlign = "left";
    ctx.font = "900 76px Cairo";
    ctx.fillStyle = "#7a3b00";
    ctx.fillText(pad(imp), 22, 72);
    ctx.fillStyle = "#0c5a2a";
    ctx.fillText(pad(exp), 22, 182);
    ctx.textAlign = "right";
    ctx.font = "800 38px Cairo";
    ctx.fillStyle = "#7a3b00";
    ctx.fillText("▼ سحب", w - 16, 72);
    ctx.fillStyle = "#0c5a2a";
    ctx.fillText("▲ تصدير", w - 16, 182);
  });
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Part shape="box" args={[0.7, 0.88, 0.2]} color="#B8C1CB" rough={0.5} position={[0, 0, 0.1]} bevel={0.03} />
      {/* meter body inside */}
      <Part shape="box" args={[0.46, 0.62, 0.08]} color="#F3F4F2" rough={0.45} position={[0, 0.04, 0.2]} bevel={0.02} />
      <Part shape="box" args={[0.4, 0.26, 0.012]} color="#20262E" rough={0.3} position={[0, 0.14, 0.243]} bevel={0.006} />
      <Std geo={plane(0.37, 0.23)} basic map={tex} color="#ffffff" position={[0, 0.14, 0.2505]} cast={false} receive={false} />
      <Part shape="sphere" args={[0.013, 16, 12]} color="#ff4d4f" emissive="#ff4d4f" emissiveIntensity={1.8} position={[0.16, -0.06, 0.245]} />
      <Part shape="cylinder" args={[0.02, 0.02, 0.01, 20]} color="#2A2F38" rough={0.3} position={[-0.16, -0.06, 0.245]} rotation={[Math.PI / 2, 0, 0]} />
      <Part shape="box" args={[0.46, 0.14, 0.05]} color="#9AA3AD" rough={0.5} position={[0, -0.22, 0.225]} bevel={0.01} />
      {/* clear window in the door */}
      <Part shape="box" args={[0.56, 0.7, 0.012]} color="#DDEBF5" rough={0.03} coat={1} opacity={0.22} position={[0, 0.02, 0.265]} bevel={0.006} />
      <Part shape="box" args={[0.03, 0.12, 0.03]} color="#59616C" rough={0.5} position={[0.3, 0.0, 0.27]} bevel={0.006} />
      <Cable points={[[-0.12, -0.44, 0.1], [-0.12, -0.7, 0.1], [-0.1, -1.4, 0.05]]} radius={0.02} color="#1E2229" />
    </group>
  );
};

/** Lithium battery modules that stack in one by one (`count` 0 … 3, fractional = dropping). */
export const BatteryStack: React.FC<{ position: V3; count: number; charge: number }> = ({ position, count, charge }) => {
  const level = Math.max(0, Math.min(1, charge));
  return (
    <group position={position}>
      {count > 0.01 ? <Part shape="box" args={[0.84, 0.06, 0.28]} color="#3B414B" rough={0.6} position={[0, 0.03, 0.14]} bevel={0.01} /> : null}
      {[0, 1, 2].map((i) => {
        const k = Math.min(1, Math.max(0, count - i));
        if (k <= 0.001) return null;
        const y = 0.06 + i * 0.4 + (1 - k) * 2.5;
        return (
          <group key={i} position={[0, y, 0]}>
            <Part shape="box" args={[0.8, 0.38, 0.24]} color="#F4F5F7" rough={0.3} coat={0.6} position={[0, 0.19, 0.12]} bevel={0.035} />
            <Part shape="box" args={[0.8, 0.07, 0.245]} color="#2E3440" rough={0.35} coat={0.4} position={[0, 0.33, 0.12]} bevel={0.02} />
            {[0, 1, 2, 3, 4].map((s) => {
              const on = level > s / 5 + 0.02;
              return (
                <Part
                  key={s}
                  shape="box"
                  args={[0.05, 0.016, 0.006]}
                  color={on ? "#2ED47A" : "#5A616C"}
                  emissive={on ? "#2ED47A" : undefined}
                  emissiveIntensity={on ? 1.8 : 0}
                  position={[-0.13 + s * 0.065, 0.19, 0.243]}
                  bevel={0.002}
                />
              );
            })}
            <Part shape="box" args={[0.12, 0.02, 0.004]} color="#9AA3AD" rough={0.4} position={[0.27, 0.19, 0.242]} bevel={0.001} />
          </group>
        );
      })}
    </group>
  );
};

/* ------------------------------------------------------------------ street */

/** Distribution pole: concrete pole, galvanised cross-arm, porcelain insulators, pole transformer. */
export const PowerPole: React.FC<{ position: V3 }> = ({ position }) => {
  const insulator = lathe("insulator", [
    [0, 0],
    [0.03, 0],
    [0.03, 0.04],
    [0.085, 0.06],
    [0.035, 0.08],
    [0.075, 0.11],
    [0.035, 0.13],
    [0.06, 0.16],
    [0.03, 0.18],
    [0.03, 0.22],
    [0, 0.22],
  ]);
  return (
    <group position={position}>
      <ContactShadow position={[0, 0.02, 0]} size={[1.2, 1.2]} opacity={0.35} />
      <Part shape="cylinder" args={[0.12, 0.2, 8.2, 24]} color="#BDB8AE" map={stucco([1, 6])} rough={0.95} position={[0, 4.1, 0]} />
      <Part shape="box" args={[0.11, 0.13, 2.3]} color={GALV} metal={0.7} rough={0.4} position={[0, 7.35, 0]} bevel={0.01} />
      <Strut a={[0, 6.7, 0]} b={[0, 7.3, 0.75]} size={0.04} color={GALV} />
      <Strut a={[0, 6.7, 0]} b={[0, 7.3, -0.75]} size={0.04} color={GALV} />
      {[-0.9, 0, 0.9].map((z) => (
        <Std key={z} geo={insulator} color="#7A5A48" rough={0.15} coat={1} position={[0, 7.42, z]} />
      ))}
      {/* pole-mounted transformer */}
      <group position={[0, 5.9, -0.42]}>
        <Part shape="box" args={[0.3, 0.12, 0.2]} color={GALV} metal={0.7} rough={0.4} position={[0, 0.0, 0.2]} bevel={0.01} />
        <Part shape="cylinder" args={[0.3, 0.3, 0.85, 40]} color="#97A2AE" metal={0.35} rough={0.45} position={[0, 0.1, -0.05]} />
        <Part shape="cylinder" args={[0.32, 0.32, 0.06, 40]} color="#87929E" metal={0.35} rough={0.45} position={[0, 0.55, -0.05]} />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i / 8) * Math.PI * 2;
          return <Part key={i} shape="box" args={[0.02, 0.7, 0.1]} color="#8C97A3" metal={0.35} rough={0.45} position={[Math.cos(a) * 0.33, 0.1, -0.05 + Math.sin(a) * 0.33]} rotation={[0, -a, 0]} bevel={0.004} />;
        })}
        {[-0.12, 0.12].map((x) => (
          <Std key={x} geo={insulator} color="#7A5A48" rough={0.15} coat={1} position={[x, 0.58, -0.05]} scale={0.8} />
        ))}
      </group>
    </group>
  );
};

/** Line worker: hard hat, hi-vis vest with reflective stripes, gloves. */
export const Worker: React.FC<{ position: V3; rotationY?: number; shock?: number; wave?: number }> = ({ position, rotationY = 0, shock = 0, wave = 0 }) => {
  const frame = useCurrentFrame();
  const j = shock > 0.01 ? (random(`wk${frame}`) - 0.5) * 0.08 * shock : 0;
  const arm = -0.5 - wave * 1.9 + Math.sin(frame / 4) * 0.25 * wave;
  const vest = "#FF7A1A";
  const shirt = "#2F4F7F";
  const skin = "#B9805A";
  return (
    <group position={[position[0] + j, position[1], position[2]]} rotation={[0, rotationY, 0]}>
      {/* legs */}
      {[-0.09, 0.09].map((x) => (
        <group key={x}>
          <Std geo={capsule(0.075, 0.55)} color="#263445" rough={0.85} position={[x, 0.42, 0]} />
          <Part shape="box" args={[0.13, 0.09, 0.24]} color="#2B2117" rough={0.7} position={[x, 0.05, 0.04]} bevel={0.03} />
        </group>
      ))}
      {/* torso: shirt + vest + reflective bands */}
      <Std geo={capsule(0.17, 0.42)} color={shirt} rough={0.85} position={[0, 1.02, 0]} scale={[1, 1, 0.72]} />
      <Std geo={capsule(0.178, 0.36)} color={vest} rough={0.6} position={[0, 1.0, 0]} scale={[1, 1, 0.74]} />
      {[0.9, 1.06].map((y) => (
        <Std key={y} geo={cyl(0.181, 0.181, 0.035, 32, true)} color="#E8EDF2" metal={0.5} rough={0.25} position={[0, y, 0]} scale={[1, 1, 0.75]} />
      ))}
      {/* head, hard hat */}
      <Std geo={capsule(0.035, 0.05)} color={skin} rough={0.7} position={[0, 1.38, 0]} />
      <Part shape="sphere" args={[0.115, 32, 24]} color={skin} rough={0.65} position={[0, 1.5, 0.01]} scale={[0.9, 1.05, 0.95]} />
      <Std geo={G("hat", () => new THREE.SphereGeometry(0.13, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2))} color="#F7F7F2" rough={0.3} coat={0.6} position={[0, 1.56, 0]} />
      <Part shape="cylinder" args={[0.15, 0.155, 0.015, 40]} color="#F0F0EA" rough={0.3} position={[0, 1.565, 0.02]} />
      <Part shape="box" args={[0.03, 0.03, 0.26]} color="#E8E8E0" rough={0.3} position={[0, 1.68, 0]} bevel={0.01} />
      {/* arms */}
      <group position={[0.2, 1.24, 0]} rotation={[0, 0, arm]}>
        <Std geo={capsule(0.055, 0.42)} color={shirt} rough={0.85} position={[0, -0.24, 0]} />
        <Part shape="sphere" args={[0.06, 20, 16]} color="#E8C04A" rough={0.6} position={[0, -0.5, 0]} />
      </group>
      <group position={[-0.2, 1.24, 0]} rotation={[0, 0, 0.25]}>
        <Std geo={capsule(0.055, 0.42)} color={shirt} rough={0.85} position={[0, -0.24, 0]} />
        <Part shape="sphere" args={[0.06, 20, 16]} color="#E8C04A" rough={0.6} position={[0, -0.5, 0]} />
      </group>
      {shock > 0.01
        ? new Array(9).fill(0).map((_, i) => {
            const a = random(`sh${Math.floor(frame / 2)}-${i}`) * Math.PI * 2;
            const r = 0.35 + random(`sr${Math.floor(frame / 2)}-${i}`) * 0.3;
            return (
              <Part key={i} shape="box" args={[0.03, 0.26, 0.03]} basic color={i % 2 ? "#FFF27A" : "#7FD8FF"} shadow={false} position={[Math.cos(a) * r, 1.1 + Math.sin(a) * r, 0.1]} rotation={[0, 0, a]} />
            );
          })
        : null}
    </group>
  );
};

/** Utility truck with an insulated boom; `boom` 0 … 1 raises the bucket to the line. */
export const BucketTruck: React.FC<{ position: V3; boom: number; rotationY?: number; children?: React.ReactNode }> = ({ position, boom, rotationY = 0, children }) => {
  const a = 0.25 + boom * 0.57;
  const L = 6.2;
  const white = "#F2F4F6";
  const wheel = (x: number, z: number) => (
    <group key={`${x}${z}`} position={[x, 0.45, z]} rotation={[Math.PI / 2, 0, 0]}>
      <Part shape="cylinder" args={[0.45, 0.45, 0.32, 40]} color="#1D1F23" rough={0.92} />
      <Part shape="cylinder" args={[0.27, 0.27, 0.33, 32]} color="#C4CAD1" metal={0.85} rough={0.3} />
      <Part shape="cylinder" args={[0.09, 0.09, 0.345, 20]} color="#7E8792" metal={0.85} rough={0.35} />
    </group>
  );
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <ContactShadow position={[0.2, 0.02, 0]} size={[7.2, 3.0]} opacity={0.5} />
      {/* chassis + utility body with compartments */}
      <Part shape="box" args={[5.6, 0.22, 1.2]} color="#2A2D33" metal={0.4} rough={0.6} position={[0.2, 0.68, 0]} bevel={0.02} />
      <Part shape="box" args={[3.9, 1.05, 2.1]} color={white} rough={0.35} coat={0.4} position={[-0.75, 1.32, 0]} bevel={0.05} />
      {[-2.1, -1.1, -0.1].map((x) => (
        <group key={x}>
          {[-1, 1].map((sz) => (
            <group key={sz}>
              <Part shape="box" args={[0.9, 0.85, 0.01]} color="#E5E8EB" rough={0.4} position={[x + 0.2, 1.32, sz * 1.052]} bevel={0.004} />
              <Part shape="box" args={[0.16, 0.035, 0.03]} color="#8D96A0" metal={0.8} rough={0.3} position={[x + 0.2, 1.42, sz * 1.065]} bevel={0.006} />
            </group>
          ))}
        </group>
      ))}
      <Part shape="box" args={[3.92, 0.12, 2.12]} color="#F5A623" rough={0.4} position={[-0.75, 0.92, 0]} bevel={0.02} />
      {/* cab */}
      <group position={[2.15, 0, 0]}>
        <Part shape="box" args={[1.6, 1.55, 2.05]} color={white} rough={0.3} coat={0.6} position={[0, 1.55, 0]} bevel={0.12} />
        <Part shape="box" args={[0.6, 0.8, 2.05]} color={white} rough={0.3} coat={0.6} position={[0.95, 1.12, 0]} bevel={0.1} />
        <Part shape="box" args={[0.04, 0.72, 1.85]} color="#1C2A3B" rough={0.05} coat={1} metal={0.3} position={[0.81, 1.95, 0]} rotation={[0, 0, 0.18]} bevel={0.02} />
        {[-1, 1].map((sz) => (
          <Part key={sz} shape="box" args={[0.95, 0.55, 0.02]} color="#1C2A3B" rough={0.05} coat={1} metal={0.3} position={[0.05, 1.95, sz * 1.026]} bevel={0.02} />
        ))}
        <Part shape="box" args={[0.05, 0.36, 1.5]} color="#3B4048" metal={0.5} rough={0.4} position={[1.26, 1.05, 0]} bevel={0.02} />
        {[-0.78, 0.78].map((z) => (
          <Part key={z} shape="box" args={[0.04, 0.16, 0.28]} color="#FFF4D6" emissive="#FFE6A0" emissiveIntensity={0.4} rough={0.1} position={[1.27, 1.12, z]} bevel={0.02} />
        ))}
        <Part shape="box" args={[0.18, 0.22, 2.15]} color="#3A3F47" rough={0.6} position={[1.25, 0.72, 0]} bevel={0.04} />
        <Part shape="box" args={[0.35, 0.1, 1.1]} color="#F5A623" emissive="#F5A623" emissiveIntensity={0.5} rough={0.3} position={[0, 2.38, 0]} bevel={0.03} />
      </group>
      {[-1.9, -1.0, 2.3].flatMap((x) => [-1.0, 1.0].map((z) => wheel(x, z)))}
      {/* turret + insulated boom + bucket */}
      <Part shape="cylinder" args={[0.4, 0.45, 0.35, 32]} color="#A3ACB9" metal={0.6} rough={0.4} position={[-1.6, 2.0, 0]} />
      <group position={[-1.6, 2.2, 0]} rotation={[0, 0, a]}>
        <Part shape="box" args={[L * 0.55, 0.26, 0.26]} color="#E9EDF2" rough={0.35} coat={0.4} position={[L * 0.275, 0, 0]} bevel={0.04} />
        <Part shape="box" args={[L * 0.5, 0.2, 0.2]} color="#F5C518" rough={0.35} coat={0.4} position={[L * 0.74, 0, 0]} bevel={0.035} />
        <Part shape="cylinder" args={[0.06, 0.06, 1.6, 20]} color="#C9CFD6" metal={0.9} rough={0.2} position={[0.9, -0.22, 0]} rotation={[0, 0, Math.PI / 2 + 0.12]} />
        <group position={[L, 0, 0]} rotation={[0, 0, -a]}>
          <Part shape="box" args={[0.85, 1.0, 0.85]} color="#F5C518" rough={0.35} coat={0.5} position={[0.1, 0.3, 0]} bevel={0.08} />
          <Part shape="box" args={[0.92, 0.06, 0.92]} color="#E0AF10" rough={0.4} position={[0.1, 0.8, 0]} bevel={0.025} />
          {children}
        </group>
      </group>
    </group>
  );
};

/** Neighbour villa, same architecture as the hero villa (simplified). */
export const NeighborVilla: React.FC<{ position: V3; rotationY?: number; lights: number; tint?: string; solar?: boolean }> = ({
  position,
  rotationY = 0,
  lights,
  tint = "#EAD7B5",
  solar = false,
}) => {
  const lit = lights > 0.5;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Part shape="box" args={[10, 3.4, 8]} color={tint} map={stucco([2.5, 1])} rough={0.9} position={[0, 1.7, 0]} bevel={0.02} />
      <Part shape="box" args={[10.12, 0.38, 8.12]} color="#B99B76" rough={0.95} position={[0, 0.19, 0]} bevel={0.02} />
      <Part shape="box" args={[10.15, 0.62, 8.15]} color={tint} map={stucco([2.5, 0.3])} rough={0.9} position={[0, 3.71, 0]} bevel={0.02} />
      <Part shape="box" args={[10.25, 0.1, 8.25]} color="#C6A67C" rough={0.85} position={[0, 4.07, 0]} bevel={0.012} />
      <Crenels from={[0, 4.12, 4.0]} dir="x" length={9.6} color={tint} />
      <Part shape="box" args={[1.3, 2.2, 0.1]} color="#6E4526" rough={0.55} coat={0.3} position={[0, 1.1, 4.03]} bevel={0.01} />
      {[-3, 3].map((x) => (
        <Window key={x} position={[x, 2.0, 4.0]} size={[1.2, 1.3]} facing="z" lit={lit} />
      ))}
      {solar ? [-2, -1, 0, 1, 2].map((i) => <Panel key={i} position={[i * 1.1, 3.4, 1]} tilt={TILT_RIYADH} rails={1} scale={1} />) : null}
    </group>
  );
};

/** Street: asphalt, kerbs, paved sidewalks and lane marks. */
export const Street: React.FC = () => (
  <group>
    <Part shape="box" args={[400, 0.05, 6]} color="#5A5F68" map={asphalt([100, 1.5])} rough={0.95} position={[0, 0.025, 10.5]} bevel={0.001} />
    {[7.1, 13.9].map((z) => (
      <group key={z}>
        <Part shape="box" args={[400, 0.14, 1.4]} color="#DAD3C4" map={pavers([200, 0.7])} rough={0.9} position={[0, 0.07, z]} bevel={0.002} />
        <Part shape="box" args={[400, 0.18, 0.16]} color="#C9C4BA" rough={0.9} position={[0, 0.09, z + (z < 10 ? 0.7 : -0.7)]} bevel={0.02} />
      </group>
    ))}
    {new Array(50).fill(0).map((_, i) => (
      <Part key={i} shape="box" args={[1.6, 0.06, 0.12]} color="#F3F1EA" rough={0.6} shadow={false} position={[-100 + i * 4, 0.05, 10.5]} bevel={0.005} />
    ))}
  </group>
);

/** Ground plane (sand) and soft dunes on the horizon. */
export const Ground: React.FC = () => <Part shape="box" args={[700, 0.1, 700]} color="#E9CC98" map={sand([60, 60])} rough={1} position={[0, -0.05, 0]} bevel={0.001} />;

/* ------------------------------------------------------------------ nature */

/** Date palm: curved scarred trunk, drooping fronds (alpha leaves), date clusters. */
export const PalmTree: React.FC<{ position: V3; height?: number; lean?: number; rotationY?: number; scale?: number }> = ({
  position,
  height = 5,
  lean = 0.12,
  rotationY = 0,
  scale = 1,
}) => {
  const frame = useCurrentFrame();
  const segs = 8;
  const segH = height / segs;
  const sway = Math.sin(frame / 25 + position[0]) * 0.04;
  const off = (i: number) => lean * i * i * 0.07;
  const frondGeo = G("frond", () => {
    const g = new THREE.PlaneGeometry(0.9, 2.6, 1, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + 1.3; // 0 … 2.6 along the frond
      const t = y / 2.6;
      p.setZ(i, -t * t * 1.1); // droop
      p.setX(i, p.getX(i) * (1 - Math.abs(p.getX(i)) * 0.3));
    }
    g.translate(0, 1.3, 0);
    g.computeVertexNormals();
    return g;
  });
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <ContactShadow position={[0, 0.02, 0]} size={[2.4, 2.4]} opacity={0.3} />
      {new Array(segs).fill(0).map((_, i) => (
        <Part
          key={i}
          shape="cylinder"
          args={[0.17 - i * 0.006, 0.2 - i * 0.006, segH * 1.04, 20]}
          color="#A98458"
          map={trunkBark([2, 1])}
          rough={0.95}
          position={[off(i), segH * (i + 0.5), 0]}
          rotation={[0, 0, -lean * i * 0.05]}
        />
      ))}
      <group position={[off(segs), height, 0]} rotation={[0, 0, sway]}>
        {new Array(14).fill(0).map((_, i) => (
          <group key={i} rotation={[0, (i / 14) * Math.PI * 2 + (i % 2) * 0.2, 0]}>
            <group rotation={[-(0.35 + (i % 3) * 0.28), 0, 0]}>
              <Std geo={frondGeo} map={frond()} color="#ffffff" rough={0.8} alphaTest={0.45} side={THREE.DoubleSide} rotation={[-Math.PI / 2 + 0.25, 0, 0]} />
            </group>
          </group>
        ))}
        <Part shape="sphere" args={[0.22, 20, 16]} color="#7D6A3C" rough={0.9} position={[0, -0.05, 0]} />
        {[0, 1, 2].map((i) => (
          <group key={`d${i}`} position={[Math.cos(i * 2.1) * 0.24, -0.28, Math.sin(i * 2.1) * 0.24]}>
            {[0, 1, 2, 3, 4].map((k) => (
              <Part key={k} shape="sphere" args={[0.05, 12, 10]} color={k % 2 ? "#A8541F" : "#C46A24"} rough={0.4} coat={0.4} position={[Math.cos(k) * 0.05, -k * 0.045, Math.sin(k) * 0.05]} scale={[1, 1.4, 1]} />
            ))}
          </group>
        ))}
      </group>
    </group>
  );
};

/** Soft cumulus cloud. */
export const Cloud: React.FC<{ position: V3; scale?: number }> = ({ position, scale = 1 }) => {
  const frame = useCurrentFrame();
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 1.25],
    [1.3, -0.25, 0.1, 0.95],
    [-1.25, -0.3, 0.1, 0.85],
    [0.45, 0.6, 0.05, 0.8],
    [-0.5, 0.45, -0.1, 0.75],
    [2.1, -0.45, 0, 0.6],
    [-2.0, -0.5, 0, 0.55],
  ];
  return (
    <group position={[position[0] + frame * 0.01, position[1], position[2]]} scale={scale}>
      {puffs.map(([x, y, z, r], i) => (
        <Part key={i} shape="sphere" args={[r, 32, 24]} color="#FFFFFF" emissive="#FFFFFF" emissiveIntensity={0.25} rough={1} position={[x, y, z]} shadow={false} />
      ))}
    </group>
  );
};

export const Dune: React.FC<{ position: V3; scale: V3 }> = ({ position, scale }) => (
  <Part shape="sphere" args={[1, 48, 24]} color="#E2BC80" map={sand([8, 4])} rough={1} position={position} scale={scale} />
);

/* ------------------------------------------------------------------ MC4 connector */

/** One MC4 connector half: ribbed grip, nut, sealing collar (male has the pin). */
export const Mc4: React.FC<{ male: boolean; position: V3; rotation?: V3; scale?: number }> = ({ male, position, rotation, scale = 1 }) => (
  <group position={position} rotation={rotation} scale={scale}>
    <Part shape="cylinder" args={[0.05, 0.05, 0.12, 32]} color="#17191D" rough={0.45} position={[0, -0.02, 0]} />
    {[0, 1, 2, 3].map((i) => (
      <Std key={i} geo={torus(0.05, 0.007)} color="#202328" rough={0.5} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.06 + i * 0.022, 0]} />
    ))}
    <Part shape="cylinder" args={[0.042, 0.05, 0.05, 6]} color="#22252B" rough={0.45} position={[0, -0.1, 0]} />
    <Part shape="cylinder" args={[0.052, 0.052, 0.012, 32]} color={male ? "#D8433C" : "#2F6FE4"} rough={0.4} position={[0, 0.05, 0]} />
    {male ? (
      <>
        <Part shape="cylinder" args={[0.032, 0.034, 0.08, 24]} color="#17191D" rough={0.45} position={[0, 0.09, 0]} />
        <Part shape="cylinder" args={[0.01, 0.01, 0.06, 16]} color="#D8DDE3" metal={0.95} rough={0.2} position={[0, 0.13, 0]} />
      </>
    ) : (
      <Part shape="cylinder" args={[0.058, 0.058, 0.06, 32]} color="#17191D" rough={0.45} position={[0, 0.08, 0]} />
    )}
  </group>
);

/* ------------------------------------------------------------------ motor cut-away */

/** Cut-away of the compressor motor: laminated stator with teeth, copper windings, rotor, shaft. */
export const MotorCutaway: React.FC<{ position: V3; spin: number; coils: number; jitter: number }> = ({ position, spin, coils, jitter }) => {
  const frame = useCurrentFrame();
  const j = jitter > 0.01 ? Math.sin(frame * 2.7) * 0.04 * jitter : 0;
  const n = 12;
  const stator = G("stator", () => {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 1.9, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 1.58, 0, Math.PI * 2, true);
    sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 96 });
    g.translate(0, 0, -0.45);
    return g;
  });
  const lam = G("lamination", () => {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 1.912, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 1.6, 0, Math.PI * 2, true);
    sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false, curveSegments: 96 });
    g.translate(0, 0, -0.006);
    return g;
  });
  return (
    <group position={position}>
      <Std geo={stator} color="#6E7783" metal={0.75} rough={0.35} map={brushed([4, 1])} />
      {new Array(9).fill(0).map((_, i) => (
        <Std key={i} geo={lam} color="#4D5560" metal={0.7} rough={0.4} position={[0, 0, -0.4 + i * 0.1]} />
      ))}
      {new Array(n).fill(0).map((_, i) => {
        const a = (i / n) * Math.PI * 2;
        const strong = i % 2 === 0;
        return (
          <group key={i} position={[Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0]} rotation={[0, 0, a]}>
            {/* tooth */}
            <Part shape="box" args={[0.6, 0.18, 0.9]} color="#5D6672" metal={0.75} rough={0.35} position={[0.05, 0, 0]} bevel={0.02} />
            {/* copper winding around the tooth */}
            <Std
              geo={torus(0.2, 0.07)}
              color="#C8743A"
              metal={0.85}
              rough={0.3}
              emissive={coils > 0.01 ? "#FF6A1F" : "#000000"}
              ei={coils > 0.01 ? (strong ? 0.9 : 0.5) * coils : 0}
              rotation={[0, Math.PI / 2, 0]}
              scale={[1, 0.85, 2.3]}
            />
          </group>
        );
      })}
      <group rotation={[0, 0, frame * 0.3 * spin + j]}>
        <Part shape="cylinder" args={[0.86, 0.86, 1.0, 64]} color="#AEB6C2" metal={0.85} rough={0.28} rotation={[Math.PI / 2, 0, 0]} />
        {new Array(16).fill(0).map((_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return <Part key={i} shape="box" args={[0.08, 0.06, 1.04]} color="#C98B4C" metal={0.85} rough={0.3} position={[Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0]} rotation={[0, 0, a]} bevel={0.01} />;
        })}
        {[-0.53, 0.53].map((z) => (
          <Std key={z} geo={torus(0.8, 0.05)} color="#C98B4C" metal={0.85} rough={0.3} position={[0, 0, z]} />
        ))}
        <Part shape="cylinder" args={[0.17, 0.17, 1.8, 32]} color="#E3E7ED" metal={0.95} rough={0.18} rotation={[Math.PI / 2, 0, 0]} />
        <Part shape="box" args={[0.06, 0.04, 0.5]} color="#9AA3AD" metal={0.9} rough={0.3} position={[0, 0.17, 0.6]} bevel={0.01} />
      </group>
    </group>
  );
};
