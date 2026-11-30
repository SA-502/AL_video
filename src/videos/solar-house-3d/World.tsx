import React, { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { interpolate, interpolateColors, random } from "remotion";
import {
  Battery,
  Cloud,
  Dune,
  Fridge,
  Ground,
  House,
  Inverter,
  NeighborHouse,
  PAL,
  PalmTree,
  Pylon,
  SolarPanel,
} from "../../three/objects";
import { Cable, Flow, type V3 } from "../../three/toon";
import { CABLES, NEIGHBORS, POS, ROOF_PANELS, type WorldState } from "./story";

export const SKY_TOP = ["#3E8FE0", "#D9707A", "#0B1A3A"];
export const SKY_HORIZON = ["#CDEBFF", "#FBC774", "#2A4A8A"];
const DC = PAL.sun;
const AC = PAL.sky;

const CameraRig: React.FC<{ pos: V3; target: V3 }> = ({ pos, target }) => {
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(pos[0], pos[1], pos[2]);
    camera.lookAt(target[0], target[1], target[2]);
    camera.updateProjectionMatrix();
  }, [camera, pos, target]);
  return null;
};

const Lights: React.FC<{ sky: number }> = ({ sky }) => {
  const r = [0, 1, 2];
  return (
    <>
      <ambientLight
        intensity={interpolate(sky, r, [1.35, 1.05, 0.7])}
        color={interpolateColors(sky, r, ["#ffffff", "#ffd9b8", "#7f9cff"])}
      />
      <directionalLight
        castShadow
        position={[14, 22, 16]}
        intensity={interpolate(sky, r, [2.3, 1.5, 0.45])}
        color={interpolateColors(sky, r, ["#ffffff", "#ffab66", "#a9c1ff"])}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-bias={-0.0006}
      />
      <fog attach="fog" args={["#CDEBFF", 55, 190]} color={interpolateColors(sky, r, SKY_HORIZON)} />
    </>
  );
};

const SkyBodies: React.FC<{ sky: number }> = ({ sky }) => {
  const el = (interpolate(sky, [0, 1, 2], [34, 2.5, -14]) * Math.PI) / 180;
  const night = interpolate(sky, [1.2, 2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <>
      <mesh position={[32, 110 * Math.sin(el), -105]}>
        <sphereGeometry args={[7, 32, 20]} />
        <meshBasicMaterial color={interpolateColors(sky, [0, 1], ["#FFE27A", "#FFB347"])} fog={false} toneMapped={false} />
      </mesh>
      {night > 0 ? (
        <>
          <mesh position={[-28, 34, -100]}>
            <sphereGeometry args={[4, 24, 16]} />
            <meshBasicMaterial color="#F2F5FF" transparent opacity={night} fog={false} toneMapped={false} />
          </mesh>
          {new Array(70).fill(0).map((_, i) => (
            <mesh key={i} position={[(random(`x${i}`) - 0.5) * 300, 15 + random(`y${i}`) * 90, -120 - random(`z${i}`) * 30]}>
              <sphereGeometry args={[0.25 + random(`r${i}`) * 0.35, 6, 4]} />
              <meshBasicMaterial color="white" transparent opacity={night} fog={false} toneMapped={false} />
            </mesh>
          ))}
        </>
      ) : null}
    </>
  );
};

export const World: React.FC<{ w: WorldState }> = ({ w }) => {
  return (
    <>
      <CameraRig pos={w.cam.pos} target={w.cam.target} />
      <Lights sky={w.sky} />
      <SkyBodies sky={w.sky} />

      {/* Landscape */}
      <Ground />
      <Dune position={[-60, -1, -115]} scale={[55, 11, 26]} />
      <Dune position={[25, -1, -125]} scale={[65, 15, 30]} />
      <Dune position={[90, -1, -95]} scale={[45, 9, 22]} />
      <Dune position={[-115, -1, -70]} scale={[45, 10, 30]} />
      <Cloud position={[-14, 15, -45]} scale={1.6} />
      <Cloud position={[12, 18, -55]} scale={2.1} />
      <Cloud position={[28, 13, -38]} scale={1.3} />
      <Cloud position={[-30, 20, -70]} scale={2.4} />
      <PalmTree position={[-6.2, 0, 2.2]} height={5.2} rotationY={0.4} />
      <PalmTree position={[6.8, 0, -1.4]} height={6} lean={-0.12} rotationY={2} />
      <PalmTree position={[-8.5, 0, -15]} height={6.5} rotationY={1.2} />
      <PalmTree position={[8.5, 0, -15.5]} height={5.6} lean={-0.1} />
      <PalmTree position={[12.5, 0, 3.5]} height={5} rotationY={3} />
      <PalmTree position={[-13, 0, 4.5]} height={6.2} rotationY={2.4} />

      {/* Act 1 – 3: the yard system */}
      <SolarPanel position={POS.panel} rotationY={-0.35} size={[1.7, 1.05]} scale={w.panelIn} />
      <Fridge position={POS.fridge} state={w.fridge} scale={w.fridgeIn} />
      {w.directOpacity > 0.5 ? (
        <>
          <Cable points={CABLES.direct} draw={w.directDraw} />
          <Flow points={CABLES.direct} amount={w.flowDirect} color={DC} />
        </>
      ) : null}
      {w.inverterY !== null ? (
        <Inverter position={[POS.inverter[0], POS.inverter[1] + w.inverterY, POS.inverter[2]]} on={w.inverterOn} />
      ) : null}
      <Cable points={CABLES.panel} draw={w.invCable} />
      <Cable points={CABLES.out} draw={w.invCable} />
      <Flow points={CABLES.panel} amount={w.flowPanel} color={DC} />
      <Flow points={CABLES.out} amount={w.flowOut} color={AC} />
      {w.batteryY !== null ? (
        <Battery position={[POS.battery[0], POS.battery[1] + w.batteryY, POS.battery[2]]} charge={w.charge} />
      ) : null}
      <Cable points={CABLES.battery} draw={w.battCable} />
      <Flow points={CABLES.battery} amount={w.flowBattIn} color={DC} count={4} />
      <Flow points={CABLES.battery} amount={w.flowBattOut} color={DC} count={4} reverse />

      {/* Act 4: the house and the hybrid system */}
      <House position={POS.house} rise={w.houseRise} lights={w.lights} acIn={w.acIn} acOn={w.acOn} />
      {ROOF_PANELS.map((p, i) => {
        const y = w.roofPanelY[i];
        if (y === null) return null;
        return (
          <SolarPanel
            key={i}
            position={[POS.house[0] + p[0], p[1] + y, POS.house[2] + p[2]]}
            legs={0.25}
            size={[1.7, 1.0]}
            tilt={0.32}
          />
        );
      })}
      {w.hybridIn > 0.001 ? <Inverter position={POS.hybrid} on={w.flowRoof > 0 || w.flowGrid > 0} post={false} scale={w.hybridIn * 1.1} /> : null}
      <Cable points={CABLES.roof} draw={w.roofCable} />
      <Flow points={CABLES.roof} amount={w.flowRoof} color={DC} />
      <Pylon position={POS.pylon} rise={w.pylonRise} />
      <Cable points={CABLES.grid} draw={w.gridDraw} radius={0.035} />
      {w.pylonRise > 0.5 ? <Cable points={CABLES.gridFar} draw={1} radius={0.035} /> : null}
      <Flow points={CABLES.grid} amount={w.flowGrid} color={AC} count={6} />

      {/* Finale */}
      {NEIGHBORS.map((n, i) => (
        <NeighborHouse key={i} position={n.pos} rotationY={n.rot} tint={n.tint} scale={w.neighbors[i]} />
      ))}
    </>
  );
};
