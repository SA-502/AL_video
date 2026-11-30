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

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Taqat-Badila">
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
      <Folder name="Practice">
        <MyComposition />
      </Folder>
    </>
  );
};
