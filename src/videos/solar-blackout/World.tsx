import React, { useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { softBlob } from "../../three/textures";
import { interpolate, interpolateColors, random, useCurrentFrame } from "remotion";
import { Cable, Flow, Part, type V3 } from "../../three/toon";
import {
  AcOutdoor,
  Cloud,
  Dune,
  Ground,
  Mc4,
  PalmTree,
  BatteryStack,
  BoundaryWall,
  BreakerPanel,
  Bulb,
  BucketTruck,
  Meter,
  MotorCutaway,
  NeighborVilla,
  Panel,
  PANEL_L,
  PANEL_W,
  PowerPole,
  ROOF_Y,
  Street,
  Villa,
  WallInverter,
  WaterTank,
  Worker,
} from "../../three/studio";
import {
  AC_UNIT,
  BATTERY,
  BREAKER,
  BULBS,
  INVERTER,
  METER,
  MOTOR,
  NEIGHBORS,
  PANEL_COUNT,
  PANEL_Z,
  PATHS,
  POLE_X,
  POLE_Z,
  panelX,
  SHADED,
  TANK,
  WIRES,
  type WorldState,
} from "./story";

export const SKY_TOP = ["#3E8FE0", "#D9707A", "#0B1A3A"];
export const SKY_HORIZON = ["#CDEBFF", "#FBC774", "#2A4A8A"];
const DC = "#FFB020";
const AC = "#38B6FF";
const EXPORT = "#3EE08F";

const CameraRig: React.FC<{ pos: V3; target: V3 }> = ({ pos, target }) => {
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(pos[0], pos[1], pos[2]);
    camera.lookAt(target[0], target[1], target[2]);
    camera.updateProjectionMatrix();
  }, [camera, pos, target]);
  return null;
};

const range = [0, 1, 2];

/** Reflections for metal / glass: a soft studio room baked once into an env map (no network). */
const StudioEnvironment: React.FC<{ intensity: number }> = ({ intensity }) => {
  const gl = useThree((st) => st.gl);
  const scene = useThree((st) => st.scene);
  const tex = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const t = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    return t;
  }, [gl]);
  useLayoutEffect(() => {
    scene.environment = tex;
    scene.environmentIntensity = intensity;
  }, [scene, tex, intensity]);
  return null;
};

/**
 * Sun + sky light. The shadow box follows the shot (camera target) and shrinks with the camera
 * distance, so close-ups get crisp, accurate shadows instead of blurry, jagged ones.
 */
const Lights: React.FC<{ sky: number; sunDir: V3; haze: number; focus: V3; reach: number }> = ({ sky, sunDir, haze, focus, reach }) => {
  const d = 60;
  const fogColor = interpolateColors(haze, [0, 1], [interpolateColors(sky, range, SKY_HORIZON), "#D9B98A"]);
  const half = Math.min(30, Math.max(3.2, reach));
  return (
    <>
      <StudioEnvironment intensity={interpolate(sky, range, [0.4, 0.32, 0.1])} />
      <hemisphereLight
        args={[interpolateColors(sky, range, ["#CFE6FF", "#FFD2B0", "#5C74C8"]), interpolateColors(sky, range, ["#D8B98C", "#B98A66", "#1B2238"])]}
        intensity={interpolate(sky, range, [1.05, 0.9, 0.55])}
      />
      <directionalLight
        castShadow
        position={[focus[0] + sunDir[0] * d, focus[1] + sunDir[1] * d, focus[2] + sunDir[2] * d]}
        intensity={interpolate(sky, range, [2.5, 1.9, 0.45])}
        color={interpolateColors(sky, range, ["#FFF6E8", "#FFB070", "#A9C1FF"])}
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-half}
        shadow-camera-right={half}
        shadow-camera-top={half}
        shadow-camera-bottom={-half}
        shadow-camera-near={1}
        shadow-camera-far={d * 2.2}
        shadow-bias={-0.0002}
        shadow-normalBias={0.012 * (half / 6)}
        shadow-radius={2.5}
      >
        <object3D attach="target" position={focus} />
      </directionalLight>
      {/* soft fill from the opposite side so shadowed faces keep their shape */}
      <directionalLight position={[focus[0] - sunDir[0] * d, focus[1] + 20, focus[2] - sunDir[2] * d]} intensity={interpolate(sky, range, [0.35, 0.3, 0.15])} color="#BFD8FF">
        <object3D attach="target" position={focus} />
      </directionalLight>
      <fog attach="fog" args={["#CDEBFF", 60, 200]} color={fogColor} near={interpolate(haze, [0, 1], [70, 6])} far={interpolate(haze, [0, 1], [260, 60])} />
    </>
  );
};

const SkyBodies: React.FC<{ sky: number; sunDir: V3 }> = ({ sky, sunDir }) => {
  const night = interpolate(sky, [1.2, 2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const el = interpolate(sky, [0, 1, 1.6], [1, 0.25, -0.2], { extrapolateRight: "clamp" });
  return (
    <>
      <mesh position={[sunDir[0] * 150, Math.max(-20, 150 * sunDir[1] * el), sunDir[2] * 150]}>
        <sphereGeometry args={[8, 32, 20]} />
        <meshBasicMaterial color={interpolateColors(sky, [0, 1], ["#FFE27A", "#FFB347"])} fog={false} toneMapped={false} />
      </mesh>
      {night > 0 ? (
        <>
          <mesh position={[-40, 45, -120]}>
            <sphereGeometry args={[4.5, 24, 16]} />
            <meshBasicMaterial color="#F2F5FF" transparent opacity={night} fog={false} toneMapped={false} />
          </mesh>
          {new Array(70).fill(0).map((_, i) => (
            <mesh key={i} position={[(random(`x${i}`) - 0.5) * 320, 25 + random(`y${i}`) * 90, -130 - random(`z${i}`) * 30]}>
              <sphereGeometry args={[0.25 + random(`r${i}`) * 0.35, 6, 4]} />
              <meshBasicMaterial color="white" transparent opacity={night} fog={false} toneMapped={false} />
            </mesh>
          ))}
        </>
      ) : null}
    </>
  );
};

/** Point on the face of a row panel: u across (−0.5 … 0.5 of the width), v up the slope (0 … 1). */
const faceToWorld = (i: number, tilt: number, rails: number, u: number, v: number, lift = 0.04): V3 => {
  const y0 = rails > 0.01 ? 0.12 * rails : 0.06;
  const ly = 0.03 + lift;
  const lz = -v * PANEL_L;
  return [panelX(i) + u * (PANEL_W - 0.06), ROOF_Y + y0 + ly * Math.cos(tilt) - lz * Math.sin(tilt), PANEL_Z + ly * Math.sin(tilt) + lz * Math.cos(tilt)];
};

/** Current through the cells of one panel (3 sub-strings) and the bypass detour. */
const CellCurrent: React.FC<{ tilt: number; rails: number; bypass: number }> = ({ tilt, rails, bypass }) => {
  if (bypass <= 0.01) return null;
  const col = (c: number) => -0.5 + (c + 0.5) / 6;
  const sub = (k: number): V3[] => [
    faceToWorld(SHADED, tilt, rails, col(2 * k), 0.06),
    faceToWorld(SHADED, tilt, rails, col(2 * k), 0.94),
    faceToWorld(SHADED, tilt, rails, col(2 * k + 1), 0.94),
    faceToWorld(SHADED, tilt, rails, col(2 * k + 1), 0.06),
  ];
  const detour: V3[] = [
    faceToWorld(SHADED, tilt, rails, col(0), 0.05, 0.05),
    faceToWorld(SHADED, tilt, rails, (col(0) + col(1)) / 2, -0.06, 0.3),
    faceToWorld(SHADED, tilt, rails, col(1) + 0.08, 0.05, 0.05),
  ];
  return (
    <group>
      <Cable points={detour} draw={bypass} radius={0.03} color="#FFE14D" />
      <Flow points={detour} amount={bypass} color="#FFFBE0" count={5} speed={0.9} size={0.05} />
      {[1, 2].map((k) => (
        <Flow key={k} points={sub(k)} amount={1} color={DC} count={9} speed={0.35} size={0.03} />
      ))}
    </group>
  );
};

/** MC4 connector pair at the gap between panel g and g+1 (`plug` 0 apart … 1 clicked). */
const Connector: React.FC<{ g: number; plug: number; visible: number }> = ({ g, plug, visible }) => {
  if (visible <= 0.01) return null;
  const x = panelX(g) + 0.525;
  const off = (1 - plug) * 0.3;
  const y = ROOF_Y + 0.09;
  const z = -1.0;
  const glow = plug > 0.98 ? 1 : 0;
  return (
    <group scale={Math.max(0.001, visible)}>
      {/* lead from each panel's junction box */}
      <Cable points={[[x - 0.5, ROOF_Y + 0.05, -0.7], [x - 0.35, y, z], [x - 0.2 - off, y, z]]} radius={0.022} />
      <Cable points={[[x + 0.5, ROOF_Y + 0.05, -0.7], [x + 0.35, y, z], [x + 0.2, y, z]]} radius={0.022} />
      {/* male (+, red) and female (−, blue) MC4 halves */}
      <Mc4 male position={[x - 0.1 - off, y, z]} rotation={[0, 0, -Math.PI / 2]} scale={1.15} />
      <Mc4 male={false} position={[x + 0.12, y, z]} rotation={[0, 0, Math.PI / 2]} scale={1.15} />
      {glow ? (
        <sprite position={[x, y, z]} scale={[0.5, 0.5, 1]}>
          <spriteMaterial map={softBlob()} color="#FFE14D" transparent opacity={0.6} depthWrite={false} toneMapped={false} />
        </sprite>
      ) : null}
    </group>
  );
};

/** The sun's daily path across the southern sky, drawn as a dotted arc. */
const SunArc: React.FC<{ k: number }> = ({ k }) => {
  if (k < 0) return null;
  const center: V3 = [0, ROOF_Y, 0.5];
  const P = (th: number): V3 => [center[0] + 11 * Math.cos(th), center[1] + 6.5 * Math.sin(th), center[2] + 8.5 * Math.sin(th)];
  const sun = P(Math.PI * (0.05 + k * 0.9));
  return (
    <group>
      {new Array(26).fill(0).map((_, i) => {
        const p = P(Math.PI * (0.04 + (i / 25) * 0.92));
        return <Part key={i} shape="sphere" args={[0.09, 8, 6]} basic color="#FFE38A" position={p} outline={0} shadow={false} />;
      })}
      <Part shape="sphere" args={[0.95, 24, 16]} basic color="#FFD447" position={sun} outline={0.05} shadow={false} />
      <Part shape="sphere" args={[1.5, 24, 16]} basic color="#FFE58A" opacity={0.35} position={sun} shadow={false} />
    </group>
  );
};

/** Sun rays hitting the east end panel: slanted (flat panels) or head-on (tilted). */
const Rays: React.FC<{ mode: number; tilt: number; rails: number }> = ({ mode, tilt, rails }) => {
  const frame = useCurrentFrame();
  if (mode === 0) return null;
  const i = PANEL_COUNT - 1;
  const head = mode === 2;
  // direction the light travels (towards the panel)
  const nrm: V3 = head ? [0, -Math.cos(tilt), -Math.sin(tilt)] : [0, -0.42, -0.91];
  return (
    <group>
      {[0.2, 0.5, 0.8].map((v, j) => {
        const end = faceToWorld(i, tilt, rails, 0.25 - j * 0.25, v, 0.02);
        const len = 4.2;
        const start: V3 = [end[0] - nrm[0] * len, end[1] - nrm[1] * len, end[2] - nrm[2] * len];
        const pulse = ((frame / 30 + j * 0.33) % 1) * 0.9;
        const dot: V3 = [start[0] + (end[0] - start[0]) * pulse, start[1] + (end[1] - start[1]) * pulse, start[2] + (end[2] - start[2]) * pulse];
        return (
          <group key={j}>
            <Cable points={[start, end]} radius={0.035} color="#FFD447" />
            <Part shape="sphere" args={[0.09, 10, 8]} basic color="#FFF6C2" position={dot} outline={0} shadow={false} />
          </group>
        );
      })}
    </group>
  );
};

/** "جنوب" arrow painted on the roof, pointing to the street (south). */
const Compass: React.FC<{ k: number }> = ({ k }) => {
  if (k <= 0.01) return null;
  return (
    <group position={[2.6, ROOF_Y + 0.03, 2.8]} scale={Math.max(0.001, k)}>
      <Part shape="box" args={[0.32, 0.02, 1.3]} basic color="#E5484D" position={[0, 0, -0.2]} outline={0} shadow={false} />
      <Part shape="cone" args={[0.42, 0.7, 3]} basic color="#E5484D" position={[0, 0, 0.75]} rotation={[Math.PI / 2, 0, 0]} outline={0} shadow={false} />
    </group>
  );
};

/** 25° arc next to the east-end panel. */
const AngleMark: React.FC<{ k: number; tilt: number }> = ({ k, tilt }) => {
  if (k <= 0.01) return null;
  const x = panelX(PANEL_COUNT - 1) + PANEL_W / 2 + 0.06;
  const y0 = ROOF_Y + 0.12;
  return (
    <group scale={[1, 1, 1]}>
      {new Array(10).fill(0).map((_, i) => {
        const a = (i / 9) * tilt * Math.min(1, k);
        return <Part key={i} shape="sphere" args={[0.028, 8, 6]} basic color="#E5484D" position={[x, y0 + Math.sin(a) * 0.75, PANEL_Z - Math.cos(a) * 0.75]} outline={0} shadow={false} />;
      })}
      <Part shape="box" args={[0.02, 0.02, 1.0]} basic color="#E5484D" position={[x, y0, PANEL_Z - 0.5]} outline={0} shadow={false} />
    </group>
  );
};

/** Backdrop for the close-up "lab" shots (DC/AC wires, motor). */
/**
 * A real cable, cut open in the middle: coloured jacket on both ends, twisted copper strands
 * in the window, current flowing inside the copper.
 */
const CutCable: React.FC<{ y: number; draw: number; jacket: string; flow: string; mode: "dc" | "ac"; on: boolean }> = ({ y, draw, jacket, flow, mode, on }) => {
  const x0 = WIRES[0];
  const L = 2.6;
  const win = 1.45; // half width of the stripped window
  const core: V3[] = [[x0 + L, y, 0], [x0 - L, y, 0]];
  const strands = useMemo(
    () =>
      new Array(7).fill(0).map((_, k) => {
        const pts: V3[] = [];
        for (let i = 0; i <= 60; i++) {
          const t = i / 60;
          const x = x0 + win - t * win * 2;
          const a = (k / 7) * Math.PI * 2 + t * Math.PI * 6;
          pts.push([x, y + Math.cos(a) * 0.075, Math.sin(a) * 0.075]);
        }
        return pts;
      }),
    [x0, y],
  );
  if (draw <= 0.01) return null;
  const grow = Math.min(1, draw * 1.2);
  return (
    <group>
      {/* inner insulation + copper core (grows in) */}
      <Cable points={core} draw={grow} radius={0.06} color="#C8783E" rough={0.28} metal={0.9} />
      {draw > 0.5
        ? strands.map((pts, k) => <Cable key={k} points={pts} draw={Math.min(1, (draw - 0.5) * 2)} radius={0.034} color="#D98B4B" rough={0.25} metal={0.95} />)
        : null}
      {/* jacket on both ends, with a lighter cut face */}
      {[
        [x0 + L, x0 + win],
        [x0 - win, x0 - L],
      ].map(([a, b], i) =>
        draw > (i === 0 ? 0.05 : 0.85) ? (
          <group key={i}>
            <Cable points={[[a, y, 0], [b, y, 0]]} radius={0.16} color={jacket} rough={0.5} />
            <Part shape="cylinder" args={[0.163, 0.163, 0.02, 48]} color="#E9E4D8" rough={0.7} position={[i === 0 ? b : a, y, 0]} rotation={[0, 0, Math.PI / 2]} />
          </group>
        ) : null,
      )}
      {/* current: glowing charges on the copper face (towards the camera) */}
      <Flow points={core.map((p) => [p[0], p[1], 0.12] as V3)} amount={on ? 1 : 0} color={flow} count={11} speed={0.4} mode={mode} size={0.075} />
    </group>
  );
};

/** Backdrop for the close-up "lab" shots (DC/AC wires, motor): soft studio sweep, no hard box. */
const Lab: React.FC<{ w: WorldState }> = ({ w }) => (
  <group>
    <mesh position={[1015, 0, -7]}>
      <planeGeometry args={[90, 60]} />
      <meshBasicMaterial color="#1B2A47" toneMapped={false} />
    </mesh>
    <sprite position={[1004, 0.5, -6.5]} scale={[22, 22, 1]}>
      <spriteMaterial map={softBlob()} color="#3B5C99" transparent opacity={0.75} depthWrite={false} toneMapped={false} />
    </sprite>
    <sprite position={[1030, 0.5, -6.5]} scale={[16, 16, 1]}>
      <spriteMaterial map={softBlob()} color="#3B5C99" transparent opacity={0.6} depthWrite={false} toneMapped={false} />
    </sprite>
    <CutCable y={WIRES[1] + 0.6} draw={w.wireDC} jacket="#B3262A" flow={DC} mode="dc" on={w.wireDC > 0.9} />
    <CutCable y={WIRES[1] - 1.4} draw={w.wireAC} jacket="#2D3540" flow={AC} mode="ac" on={w.wireAC > 0.9} />
    <MotorCutaway position={MOTOR} spin={w.motorSpin} coils={w.motorCoils} jitter={w.motorJitter} />
  </group>
);

export const World: React.FC<{ w: WorldState }> = ({ w }) => {
  const focus: V3 = w.cam.target;
  const reach = Math.hypot(w.cam.pos[0] - focus[0], w.cam.pos[1] - focus[1], w.cam.pos[2] - focus[2]) * 0.85;
  const tilt9 = w.panels[PANEL_COUNT - 1];
  const sh = w.panels[SHADED];
  const rowIn = w.panels.filter((p) => p.lift !== null && p.lift < 0.05).length;
  return (
    <>
      <CameraRig pos={w.cam.pos} target={w.cam.target} />
      <Lights sky={w.sky} sunDir={w.sunDir} haze={w.haze} focus={focus} reach={reach} />
      <SkyBodies sky={w.sky} sunDir={w.sunDir} />

      {/* landscape */}
      <Ground />
      <Dune position={[-60, -1, -115]} scale={[55, 11, 26]} />
      <Dune position={[25, -1, -125]} scale={[65, 15, 30]} />
      <Dune position={[90, -1, -95]} scale={[45, 9, 22]} />
      <Cloud position={[-14, 17, -45]} scale={1.6} />
      <Cloud position={[16, 20, -60]} scale={2.1} />
      <Cloud position={[-34, 22, -70]} scale={2.4} />
      <PalmTree position={[6.9, 0, -5.4]} height={6.2} lean={-0.12} rotationY={2} />
      <PalmTree position={[-6.9, 0, -5.2]} height={5.2} rotationY={1.2} />
      <Street />
      {NEIGHBORS.map((n, i) => (
        <NeighborVilla key={i} position={n.pos} rotationY={n.rot} tint={n.tint} lights={w.neighborLights} />
      ))}

      {/* the house */}
      <BoundaryWall />
      <Villa lights={w.lights} />
      <WaterTank position={TANK} />
      <AcOutdoor position={[0.6, ROOF_Y, -3.7]} spin={w.acSpin} />
      <AcOutdoor position={[2.0, ROOF_Y, -3.7]} spin={w.acSpin} />
      <AcOutdoor position={AC_UNIT} rotationY={0.25} spin={w.acSpin} scale={w.acScale} />

      {/* panels, bulbs, cables */}
      {w.panels.map((p, i) =>
        p.lift === null ? null : (
          <Panel
            key={i}
            position={[panelX(i), ROOF_Y, PANEL_Z]}
            tilt={p.tilt}
            rails={p.rails}
            lift={p.lift}
            dust={p.dust}
            shade={p.shade}
            shadePart={0.6}
            flag={p.flag}
            seed={i}
          />
        ),
      )}
      {new Array(PANEL_COUNT - 1).fill(0).map((_, g) => {
        const both = w.panels[g].lift !== null && w.panels[g + 1].lift !== null;
        return <Connector key={g} g={g} plug={g === 5 ? w.plug : 1} visible={both ? 1 : 0} />;
      })}
      {BULBS.map((b, i) => (
        <Bulb key={i} position={b} lit={w.bulbs[i].lit} scale={w.bulbs[i].scale} />
      ))}
      <Cable points={PATHS.bulbs} draw={w.bulbCable} radius={0.03} />
      <Flow points={PATHS.bulbs} amount={w.flowBulbs} color={DC} count={8} size={0.05} />
      <Cable points={PATHS.string} draw={rowIn >= PANEL_COUNT ? w.stringCable : 0} radius={0.035} />
      <Flow points={PATHS.string} amount={w.flowString} color={DC} count={22} speed={w.stringSpeed * 0.6} size={0.065} />
      <CellCurrent tilt={sh.tilt} rails={sh.rails} bypass={w.bypass} />
      <SunArc k={w.sunArc} />
      <Rays mode={w.rays} tilt={tilt9.tilt} rails={tilt9.rails} />
      <Compass k={w.compass} />
      <AngleMark k={w.angleMark} tilt={tilt9.tilt} />

      {/* equipment on the south façade */}
      {w.inverterY !== null ? <WallInverter position={[INVERTER[0], INVERTER[1] + w.inverterY, INVERTER[2]]} mode={w.inverterMode} /> : null}
      {w.hybridY !== null ? <WallInverter position={[INVERTER[0], INVERTER[1] + w.hybridY, INVERTER[2]]} mode={w.hybridMode} hybrid /> : null}
      {w.breaker > 0.01 ? (
        <group scale={Math.max(0.001, w.breaker)} position={BREAKER}>
          <BreakerPanel position={[0, 0, 0]} />
        </group>
      ) : null}
      <Flow points={PATHS.acOut} amount={w.flowAcOut} color={AC} count={4} mode="ac" size={0.05} />
      <BatteryStack position={BATTERY} count={w.batteries} charge={w.charge} />
      <Flow points={PATHS.battery} amount={Math.abs(w.flowBattery)} reverse={w.flowBattery < 0} color={EXPORT} count={4} size={0.05} />

      {/* the grid */}
      {[POLE_X - 26, POLE_X, POLE_X + 26].map((x) => (
        <group key={x} scale={[1, Math.max(0.001, w.gridRise), 1]}>
          <PowerPole position={[x, 0, POLE_Z]} />
        </group>
      ))}
      {w.gridRise > 0.5
        ? [-0.9, 0, 0.9].map((dz) => (
            <Cable key={dz} points={PATHS.line.map((p) => [p[0], p[1] + 0.12, p[2] + dz] as V3)} radius={0.025} color={w.flowLine ? "#2F3440" : "#6B7280"} />
          ))
        : null}
      <Flow points={PATHS.line.map((p) => [p[0], p[1] + 0.12, p[2]] as V3)} amount={w.flowLine} color={AC} count={36} mode="ac" size={0.07} />
      <Flow points={PATHS.toWorker} amount={w.flowToWorker} color={EXPORT} count={10} size={0.09} />
      <Cable points={PATHS.drop} draw={w.dropCable} radius={0.03} />
      <Cable points={PATHS.meterToBreaker} draw={w.dropCable} radius={0.03} />
      <Flow points={PATHS.drop} amount={Math.abs(w.flowDrop)} reverse={w.flowDrop < 0} color={w.surplusColor ? EXPORT : AC} count={6} size={0.06} />
      <Flow points={PATHS.meterToBreaker} amount={Math.abs(w.flowDrop)} reverse={w.flowDrop < 0} color={w.surplusColor ? EXPORT : AC} count={7} size={0.05} />
      {w.meterIn > 0.01 ? (
        <group position={METER} scale={Math.max(0.001, w.meterIn)}>
          <Meter position={[0, 0, 0]} imp={w.meterImp} exp={w.meterExp} mode={w.meterMode} />
        </group>
      ) : null}

      {/* the line worker */}
      {w.truck > 0.01 ? (
        <BucketTruck position={[-0.6, 0, 9.4]} boom={w.boom}>
          <Worker position={[0.05, 0.3, 0]} rotationY={-Math.PI / 2} shock={w.shock} wave={w.wave} />
        </BucketTruck>
      ) : null}

      {/* close-up lab */}
      <Lab w={w} />
    </>
  );
};

export { WIRES };
