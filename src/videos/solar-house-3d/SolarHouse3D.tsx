import React, { useMemo } from "react";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import {
  AbsoluteFill,
  type CalculateMetadataFunction,
  interpolate,
  interpolateColors,
  Sequence,
  Series,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C, fontFamily } from "../../brand";
import { BigWordCaption, SpeedLines } from "../../components/BigCaption";
import { ChainProgress, CtaCard } from "../../components/Overlays";
import { loadTimings, type SceneTiming, type ScriptScene } from "../timing";
import script from "./script.json";
import { makeTimeline, ROOF_PANELS, worldAt } from "./story";
import { SKY_HORIZON, SKY_TOP, World } from "./World";

const scenes = script.scenes as ScriptScene[];
const FPS = 30;

export type SolarHouse3DProps = { timings: SceneTiming[] };

// Scene lengths follow the generated voiceover (or an estimate until it exists).
export const calculateSolarHouse3DMetadata: CalculateMetadataFunction<SolarHouse3DProps> = async ({ props }) => {
  const timings = await loadTimings(script.id, scenes, FPS);
  return {
    durationInFrames: timings.reduce((sum, t) => sum + t.durationInFrames, 0),
    props: { ...props, timings },
  };
};

const SFX = {
  whoosh: "https://remotion.media/whoosh.wav",
  whip: "https://remotion.media/whip.wav",
  click: "https://remotion.media/mouse-click.wav",
  switchOn: "https://remotion.media/switch.wav",
  ding: "https://remotion.media/ding.wav",
};

const Sfx: React.FC<{ at: number; src: string; volume: number; name: string }> = ({ at, src, volume, name }) => (
  <Sequence name={name} from={Math.max(0, Math.round(at))} durationInFrames={60} layout="none">
    <Audio src={src} volume={volume} />
  </Sequence>
);

const TAGS = {
  problem: { text: "المشكلة", color: C.danger },
  solution: { text: "الحل", color: C.ok },
} as const;

const SceneTag: React.FC<{ kind: ScriptScene["kind"] }> = ({ kind }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (kind !== "problem" && kind !== "solution") return null;
  const tag = TAGS[kind];
  const p = spring({ frame, fps, config: { damping: 11 } });
  return (
    <div style={{ position: "absolute", top: 150, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          fontFamily,
          fontSize: 54,
          fontWeight: 900,
          color: "white",
          backgroundColor: tag.color,
          padding: "6px 40px 14px",
          borderRadius: 999,
          border: "6px solid #12161f",
          scale: String(p),
          rotate: kind === "problem" ? "-3deg" : "3deg",
        }}
      >
        {tag.text}
      </div>
    </div>
  );
};

export const SolarHouse3D: React.FC<SolarHouse3DProps> = ({ timings }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const T = useMemo(() => makeTimeline(timings), [timings]);
  if (timings.length === 0) return null;
  const w = worldAt(frame, fps, T);
  const s = (sec: number) => sec * fps;

  // Streaks are strongest right after each cut, while the camera is travelling.
  const speed = Math.max(
    0.25,
    ...T.order.map((id) => interpolate(frame - T.start[id], [0, s(1.2)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })),
  );

  const range = [0, 1, 2];
  const solution1 = T.start.solution1;
  const solution2 = T.start.solution2;
  const solution3 = T.start.solution3;

  return (
    <AbsoluteFill>
      {/* Sky gradient behind the transparent WebGL canvas */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, ${interpolateColors(w.sky, range, SKY_TOP)} 0%, ${interpolateColors(w.sky, range, SKY_HORIZON)} 70%)`,
        }}
      />
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        flat
        camera={{ fov: 50, near: 0.1, far: 600, position: [0, 12, 24] }}
        gl={{ antialias: true, alpha: true }}
      >
        <World w={w} />
      </ThreeCanvas>
      <SpeedLines intensity={speed} />

      <Series>
        {timings.map((timing, i) => {
          const scene = scenes.find((sc) => sc.id === timing.id);
          if (!scene) return null;
          return (
            <Series.Sequence key={timing.id} name={timing.id} durationInFrames={timing.durationInFrames}>
              {scene.kind === "cta" ? (
                <CtaCard {...script.cta} backdrop="linear-gradient(180deg, rgba(11,26,58,0.35) 0%, rgba(11,61,145,0.85) 45%, rgba(11,26,58,0.95) 100%)" />
              ) : (
                <>
                  <ChainProgress scenes={scenes} currentIndex={i} />
                  <SceneTag kind={scene.kind} />
                </>
              )}
              <BigWordCaption words={timing.words} top={scene.kind === "cta" ? 1480 : 1230} />
              {timing.audio ? <Audio name="Voiceover" src={timing.audio} /> : null}
              {i > 0 ? <Audio name="Whoosh" src={SFX.whoosh} volume={0.22} /> : null}
            </Series.Sequence>
          );
        })}
      </Series>

      {/* Sound effects locked to the story beats */}
      <Sfx name="Inverter drop" at={solution1 + s(0.25)} src={SFX.whip} volume={0.45} />
      <Sfx name="Inverter on" at={solution1 + s(1.65)} src={SFX.switchOn} volume={0.5} />
      <Sfx name="Fridge on" at={solution1 + s(1.75)} src={SFX.ding} volume={0.3} />
      <Sfx name="Battery drop" at={solution2 + s(0.3)} src={SFX.whip} volume={0.45} />
      <Sfx name="Battery on" at={solution2 + s(1.0)} src={SFX.switchOn} volume={0.45} />
      {ROOF_PANELS.map((_, i) => (
        <Sfx key={i} name={`Panel ${i + 1}`} at={solution3 + s(0.75) + i * s(0.16)} src={SFX.click} volume={0.35} />
      ))}
      <Sfx name="System on" at={solution3 + s(0.3) + ROOF_PANELS.length * s(0.16) + s(2.1)} src={SFX.ding} volume={0.35} />
    </AbsoluteFill>
  );
};
