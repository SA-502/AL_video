import React from "react";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  type CalculateMetadataFunction,
  Sequence,
  Series,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Diagram } from "../../components/Diagram";
import { Background, Captions, ChainProgress, CtaCard, SceneTitle } from "../../components/Overlays";
import { loadTimings, type SceneTiming, type ScriptScene } from "../timing";
import script from "./script.json";
import { stateFor } from "./states";

const scenes = script.scenes as ScriptScene[];

export type SolarFridgeProps = {
  timings: SceneTiming[];
};

// Scene lengths come from the generated voiceover (or an estimate before it exists),
// so this part of the metadata is computed rather than written inline.
export const calculateSolarFridgeMetadata: CalculateMetadataFunction<SolarFridgeProps> = async ({ props }) => {
  const timings = await loadTimings(script.id, scenes, 30);
  return {
    durationInFrames: timings.reduce((sum, t) => sum + t.durationInFrames, 0),
    props: { ...props, timings },
  };
};

const SFX = {
  whoosh: "https://remotion.media/whoosh.wav",
  switchOn: "https://remotion.media/switch.wav",
  ding: "https://remotion.media/ding.wav",
};

const SceneView: React.FC<{ scene: ScriptScene; timing: SceneTiming; index: number }> = ({ scene, timing, index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const state = stateFor(scene.id, frame, fps, timing.durationInFrames);
  const isCta = scene.kind === "cta";

  return (
    <AbsoluteFill>
      {isCta ? (
        <CtaCard {...script.cta} />
      ) : (
        <>
          <Background night={state.night} />
          <div style={{ position: "absolute", top: 390, left: 0, width: 1080, height: 940 }}>
            <Diagram state={state} />
          </div>
          <ChainProgress scenes={scenes} currentIndex={index} />
          <SceneTitle kind={scene.kind} title={scene.title} />
        </>
      )}
      <Captions words={timing.words} dark={isCta} />

      {timing.audio ? <Audio name="Voiceover" src={timing.audio} /> : null}
      {index > 0 ? <Audio name="Whoosh" src={SFX.whoosh} volume={0.25} /> : null}
      {scene.kind === "solution" ? (
        <Sequence name="Switch SFX" from={Math.round(0.3 * fps)} layout="none">
          <Audio src={SFX.switchOn} volume={0.5} />
        </Sequence>
      ) : null}
      {scene.kind === "solution" ? (
        <Sequence name="Success SFX" from={Math.round(1.4 * fps)} layout="none">
          <Audio src={SFX.ding} volume={0.3} />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};

export const SolarFridge: React.FC<SolarFridgeProps> = ({ timings }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "white" }}>
      <Series>
        {timings.map((timing, i) => {
          const scene = scenes.find((s) => s.id === timing.id);
          if (!scene) return null;
          return (
            <Series.Sequence key={timing.id} name={timing.id} durationInFrames={timing.durationInFrames}>
              <SceneView scene={scene} timing={timing} index={i} />
            </Series.Sequence>
          );
        })}
      </Series>
    </AbsoluteFill>
  );
};
