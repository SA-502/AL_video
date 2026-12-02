import React, { useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { interpolate, interpolateColors, random } from "remotion";
import { BigSun, CoalPlant, GasPlant, NuclearPlant, OilPlant, SolarField, WindTurbine } from "../../three/plants";
import { AcOutdoor, BatteryStack, Dune, Ground, PalmTree, Panel, Villa, WaterTank } from "../../three/studio";
import { type V3 } from "../../three/toon";
import { ROOF_Y, TILT_RIYADH } from "../../three/villa";
import { ROOF_PANELS, X, type WorldState } from "./story";

export const SKY_TOP = ["#3E8FE0", "#D9707A", "#0B1A3A"];
export const SKY_HORIZON = ["#CDEBFF", "#FBC774", "#2A4A8A"];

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
const SUN_DIR: V3 = [0.45, 0.8, 0.55];

/** Reflections for metal / glass: a soft studio room baked once into an env map (same as episode 2). */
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

/** Episode 2's studio lighting: env map + sky/ground fill + a sun whose shadow box follows the shot. */
const Lights: React.FC<{ sky: number; focus: V3; reach: number }> = ({ sky, focus, reach }) => {
  const d = 60;
  const half = Math.min(30, Math.max(6, reach));
  return (
    <>
      <StudioEnvironment intensity={interpolate(sky, range, [0.4, 0.32, 0.1])} />
      <hemisphereLight
        args={[interpolateColors(sky, range, ["#CFE6FF", "#FFD2B0", "#5C74C8"]), interpolateColors(sky, range, ["#D8B98C", "#B98A66", "#1B2238"])]}
        intensity={interpolate(sky, range, [1.05, 0.9, 0.55])}
      />
      <directionalLight
        castShadow
        position={[focus[0] + SUN_DIR[0] * d, focus[1] + SUN_DIR[1] * d, focus[2] + SUN_DIR[2] * d]}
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
      <directionalLight position={[focus[0] - SUN_DIR[0] * d, focus[1] + 20, focus[2] - SUN_DIR[2] * d]} intensity={interpolate(sky, range, [0.35, 0.3, 0.15])} color="#BFD8FF">
        <object3D attach="target" position={focus} />
      </directionalLight>
      <fog attach="fog" args={["#CDEBFF", 70, 260]} color={interpolateColors(sky, range, SKY_HORIZON)} />
    </>
  );
};

const SkyBodies: React.FC<{ sky: number; at: V3 }> = ({ sky, at }) => {
  const night = interpolate(sky, [1.2, 2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const el = interpolate(sky, [0, 1, 1.6], [1, 0.25, -0.2], { extrapolateRight: "clamp" });
  return (
    <group position={[at[0], 0, at[2]]}>
      <mesh position={[SUN_DIR[0] * 170, Math.max(-20, 170 * SUN_DIR[1] * el), -60]}>
        <sphereGeometry args={[9, 32, 20]} />
        <meshBasicMaterial color={interpolateColors(sky, [0, 1], ["#FFE27A", "#FFB347"])} fog={false} toneMapped={false} />
      </mesh>
      {night > 0 ? (
        <>
          <mesh position={[-40, 50, -150]}>
            <sphereGeometry args={[5, 24, 16]} />
            <meshBasicMaterial color="#F2F5FF" transparent opacity={night} fog={false} toneMapped={false} />
          </mesh>
          {new Array(70).fill(0).map((_, i) => (
            <mesh key={i} position={[(random(`x${i}`) - 0.5) * 340, 30 + random(`y${i}`) * 100, -160 - random(`z${i}`) * 30]}>
              <sphereGeometry args={[0.28 + random(`r${i}`) * 0.4, 6, 4]} />
              <meshBasicMaterial color="white" transparent opacity={night} fog={false} toneMapped={false} />
            </mesh>
          ))}
        </>
      ) : null}
    </group>
  );
};

/** A villa with its rooftop: AC unit and water tank, optionally the solar row. */
const RoofVilla: React.FC<{ x: number; panels: boolean; lights: number; battery?: { charge: number } }> = ({ x, panels, lights, battery }) => (
  <group position={[x, 0, 0]}>
    <Villa lights={lights} />
    <WaterTank position={[-4.6, ROOF_Y, 1.4]} />
    <AcOutdoor position={[3.2, ROOF_Y, 3.3]} spin={1} scale={1.15} />
    <AcOutdoor position={[4.9, ROOF_Y, 3.3]} spin={1} scale={1.15} />
    {panels
      ? new Array(ROOF_PANELS).fill(0).map((_, i) => (
          <Panel key={i} position={[-3.2 + i * 1.05, ROOF_Y, 1.6]} tilt={TILT_RIYADH} rails={1} dust={0} />
        ))
      : null}
    {battery ? <BatteryStack position={[5.2, 0.05, 4.65]} count={3} charge={battery.charge} /> : null}
  </group>
);

const Scenery: React.FC = () => (
  <>
    {/* far dunes behind every station */}
    {[-40, 10, 60, 105, 150, 195].map((x, i) => (
      <Dune key={x} position={[x, -2.2, -55 - (i % 2) * 14]} scale={[34, 9 + (i % 3) * 2, 20]} />
    ))}
    {/* palms near the road side of each station */}
    {[
      [-14, 9],
      [14, 11],
      [40, 10],
      [66, 12],
      [95, 10],
      [126, 9],
      [152, 11],
      [185, 9],
    ].map(([x, z], i) => (
      <PalmTree key={i} position={[x, 0, z]} height={5.2 + (i % 3) * 0.7} lean={0.1} rotationY={i} />
    ))}
  </>
);

export const World: React.FC<{ w: WorldState }> = ({ w }) => {
  return (
    <>
      <CameraRig pos={w.cam.pos} target={w.cam.target} />
      <Lights sky={w.sky} focus={w.focus} reach={Math.hypot(w.cam.pos[0] - w.focus[0], w.cam.pos[1] - w.focus[1], w.cam.pos[2] - w.focus[2]) * 0.6} />
      <SkyBodies sky={w.sky} at={w.cam.pos} />

      <Ground />
      <Scenery />

      {/* the stations, left to right in the order of the script */}
      <RoofVilla x={X.home} panels={false} lights={1} />
      <group position={[X.oil, 0, 0]}>
        <OilPlant barrels={w.barrels} />
      </group>
      <group position={[X.nuc, 0, 0]}>
        <NuclearPlant />
      </group>
      <group position={[X.coal, 0, 0]}>
        <CoalPlant />
      </group>
      <group position={[X.gas, 0, 0]}>
        <GasPlant />
      </group>
      <group position={[X.solar, 0, 0]}>
        <SolarField />
        <BigSun position={[-4, 26, -28]} scale={1.8} />
      </group>
      <group position={[X.wind, 0, 0]}>
        <WindTurbine />
        <group position={[-9, 0, -7]} scale={0.8}>
          <WindTurbine speed={0.05} />
        </group>
      </group>
      <RoofVilla x={X.roof} panels lights={w.roofLights} battery={w.roofBattery ? { charge: w.roofCharge } : undefined} />
    </>
  );
};
