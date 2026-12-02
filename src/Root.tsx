import { Composition, Folder } from "remotion";
import { MyComposition } from "./Composition";
import {
  calculateSolarFridgeMetadata,
  SolarFridge,
} from "./videos/solar-fridge/SolarFridge";
import {
  calculateSolarHouse3DMetadata,
  SolarHouse3D,
} from "./videos/solar-house-3d/SolarHouse3D";
import { calculateFastTestMetadata, FastTest } from "./videos/test-10s/FastTest";
import {
  calculateSolarBlackoutMetadata,
  SolarBlackout,
} from "./videos/solar-blackout/SolarBlackout";

import { calculateEnergyCostMetadata, EnergyCost } from "./videos/energy-cost/EnergyCost";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Taqat-Badila">
        <Composition
          id="EnergyCost"
          component={EnergyCost}
          durationInFrames={5400}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ timings: [], voice: "charlie", speed: 1.12 }}
          calculateMetadata={calculateEnergyCostMetadata}
        />
        <Composition
          id="EnergyCost-Brian"
          component={EnergyCost}
          durationInFrames={5400}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ timings: [], voice: "brian", speed: 1.12 }}
          calculateMetadata={calculateEnergyCostMetadata}
        />
        <Composition
          id="SolarBlackout"
          component={SolarBlackout}
          durationInFrames={4500}
          fps={30}
          width={1080}
          height={1920}
          // Owner's pick 2026-12-02: Nasser AlJubaily (Saudi white dialect) on eleven_v3.
          defaultProps={{ timings: [], voice: "nasser-v3", speed: 1.12 }}
          calculateMetadata={calculateSolarBlackoutMetadata}
        />
        <Composition
          id="SolarBlackout-Charlie"
          component={SolarBlackout}
          durationInFrames={4500}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ timings: [], voice: "charlie-v3", speed: 1.12 }}
          calculateMetadata={calculateSolarBlackoutMetadata}
        />
        <Composition
          id="SolarBlackout-Brian"
          component={SolarBlackout}
          durationInFrames={4500}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ timings: [], voice: "brian-v2", speed: 1.0 }}
          calculateMetadata={calculateSolarBlackoutMetadata}
        />
        <Composition
          id="SolarBlackout-Recording"
          component={SolarBlackout}
          durationInFrames={4500}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ timings: [], voice: "nasser-rec", speed: 1.0 }}
          calculateMetadata={calculateSolarBlackoutMetadata}
        />
        <Composition
          id="SolarHouse3D"
          component={SolarHouse3D}
          durationInFrames={1800}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ timings: [] }}
          calculateMetadata={calculateSolarHouse3DMetadata}
        />
        <Composition
          id="SolarFridge"
          component={SolarFridge}
          durationInFrames={1500}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ timings: [] }}
          calculateMetadata={calculateSolarFridgeMetadata}
        />
      </Folder>
      <Folder name="Tests">
        <Composition
          id="FastTest"
          component={FastTest}
          durationInFrames={300}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ timings: [], voice: "nawaf" }}
          calculateMetadata={calculateFastTestMetadata}
        />
      </Folder>
      <Folder name="Practice">
        <MyComposition />
      </Folder>
    </>
  );
};
