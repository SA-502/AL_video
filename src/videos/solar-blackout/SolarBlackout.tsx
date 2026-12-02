import React, { useMemo } from "react";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import * as THREE from "three";
import { LookContext } from "../../three/toon";
import {
  AbsoluteFill,
  type CalculateMetadataFunction,
  interpolate,
  interpolateColors,
  Sequence,
  Series,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C } from "../../brand";
import { SpeedLines } from "../../components/BigCaption";
import { CtaCard } from "../../components/Overlays";
import { PhraseCaption } from "../../components/PhraseCaption";
import { loadTimings, type SceneTiming, type ScriptScene } from "../timing";
import { makeClock } from "./cues";
import { AngleCard, BillCard, Callout, NoGo, OutageBadge, PowerBars, TermSticker, TrafficCard, WhatIf, WireLabels } from "./Overlays2D";
import script from "./script.json";
import { eventsOf, PANEL_COUNT, worldAt } from "./story";
import { SKY_HORIZON, SKY_TOP, World } from "./World";

/**
 * Episode 2: «ليش الألواح الشمسية تطفى وقت انقطاع الكهرباء؟»
 * Builds a Riyadh rooftop system piece by piece (series → tilt → inverter → grid-tied →
 * two-way meter → bypass diodes → anti-islanding → hybrid), one problem → one fix at a time.
 *
 * Voices live in public/voiceover/solar-blackout/<voice>/ (voice-test task). Render one with
 *   npx remotion render SolarBlackout out/ep02.mp4 --props='{"voice":"charlie"}'
 */

const scenes = script.scenes as ScriptScene[];
const FPS = 30;

export type SolarBlackoutProps = { timings: SceneTiming[]; voice: string; speed?: number };

const TAIL = 0.12;
// Plays the narration faster (pitch is preserved) and squeezes the word timings to match.
const speedUp = (t: SceneTiming, speed: number): SceneTiming =>
  speed === 1
    ? t
    : {
        ...t,
        durationInFrames: Math.ceil(((t.durationInFrames / FPS - TAIL) / speed + TAIL) * FPS),
        words: t.words.map((w) => ({ ...w, startMs: w.startMs / speed, endMs: w.endMs / speed })),
      };

export const calculateSolarBlackoutMetadata: CalculateMetadataFunction<SolarBlackoutProps> = async ({ props }) => {
  // Short gap between lines keeps the pace up (the owner found episode 1 slow).
  const speed = props.speed ?? 1.12;
  const timings = (await loadTimings(`${script.id}/${props.voice}`, scenes, FPS, TAIL)).map((t) => speedUp(t, t.audio ? speed : 1));
  // Hold the end card a little longer than the last line.
  const last = timings[timings.length - 1];
  const withTail = [...timings.slice(0, -1), { ...last, durationInFrames: last.durationInFrames + FPS * 2 }];
  return {
    durationInFrames: withTail.reduce((sum, t) => sum + t.durationInFrames, 0),
    props: { ...props, timings: withTail },
  };
};

const sfx = (name: string) => staticFile(`sfx/${name}.wav`);

const Sfx: React.FC<{ at: number; name: string; volume?: number }> = ({ at, name, volume = 0.5 }) => (
  <Sequence name={`sfx ${name}`} from={Math.max(0, Math.round(at))} durationInFrames={60} layout="none">
    <Audio src={sfx(name)} volume={volume} />
  </Sequence>
);

const KEYWORDS =
  /^(الإنفيرتر|التوالي|الجنوب|هجين|الهجين|بطاريات|دايودات|ثنائي|المتصل|بالشبكة|مستمر|متردد|الفني|ويتكهرب|طاقات)$/;

export const SolarBlackout: React.FC<SolarBlackoutProps> = ({ timings, speed = 1.12 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const clock = useMemo(() => makeClock(timings, fps), [timings, fps]);
  const E = useMemo(() => eventsOf(clock), [clock]);
  if (timings.length === 0) return null;
  const w = worldAt(frame, clock);
  const s = (sec: number) => sec * fps;
  const S = (id: string) => clock.start[id] ?? 0;
  const end = (id: string) => S(id) + (clock.dur[id] ?? 0);

  const range = [0, 1, 2];
  const lab = w.cam.target[0] > 500;
  // Speed streaks right after hard cuts.
  const cuts = [E.build, E.row, E.sunArc - s(0.3), E.side, E.dc, E.motor, S("inverter"), E.motorOn, E.grid, E.meterClose, S("shade"), E.box, E.outage, E.watch, E.swap, E.blackout];
  // Only AFTER a cut (before it, frame - c < 0 and a left clamp would return 1 = lines on all the time; owner found them too many).
  const streaks = Math.max(0, ...cuts.map((c) => (frame < c ? 0 : interpolate(frame - c, [0, s(0.5)], [1, 0], { extrapolateRight: "clamp" }))));
  const flash = interpolate(frame - E.build, [0, 4, 10], [0, 0.9, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B1A3A" }}>
      <AbsoluteFill
        style={{
          background: lab
            ? "radial-gradient(circle at 50% 40%, #2B4372 0%, #182844 70%)"
            : `linear-gradient(180deg, ${interpolateColors(w.sky, range, SKY_TOP)} 0%, ${interpolateColors(w.sky, range, SKY_HORIZON)} 70%)`,
        }}
      />
      <ThreeCanvas
        width={width}
        height={height}
        shadows={{ type: THREE.PCFShadowMap }}
        camera={{ fov: 50, near: 0.1, far: 700, position: [22, 19, 32] }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0 }}
      >
        <LookContext.Provider value="studio">
          <World w={w} />
        </LookContext.Provider>
      </ThreeCanvas>
      {w.haze > 0.01 ? <AbsoluteFill style={{ backgroundColor: "#C9A56E", opacity: w.haze * 0.28 }} /> : null}
      <SpeedLines intensity={streaks * 0.5} />
      {flash > 0 ? <AbsoluteFill style={{ backgroundColor: "white", opacity: flash }} /> : null}

      {/* 2D story helpers */}
      <OutageBadge at={E.hookCut} until={E.build} />
      <PowerBars at={E.ac} until={E.x10 + s(1.6)} supply={frame < E.x10 ? 0.12 : 1} need={0.95} label={frame < E.x10 ? "لوح" : "١٠ ألواح"} />
      <TermSticker at={E.term1} until={end("series")} text="التوصيل على التوالي" sub="SERIES" />
      <Callout at={E.sunArc + s(0.6)} until={E.tilt} text="جهة الجنوب" top={1240} color={C.danger} />
      <AngleCard at={E.side + 10} until={E.clean} />
      <TermSticker at={E.clean + s(0.2)} until={end("tilt")} text="هيكل مائل للجنوب" sub="RACKING" />
      <WireLabels dcAt={E.dc + s(0.3)} acAt={E.ac2} hzAt={E.ac2 + s(1.3)} until={E.motor} />
      <NoGo at={E.noSpin} until={S("inverter")} top={1180} label="ما يدور" />
      <TermSticker at={E.motorOn} until={end("inverter")} text="الإنفيرتر" sub="INVERTER" />
      <NoGo at={E.night + s(1.0)} until={end("night")} top={1180} label="صفر إنتاج" />
      <TermSticker at={end("grid") - s(2.4)} until={end("grid")} text="نظام متصل بالشبكة" sub="ON-GRID" />
      <Callout at={E.surplusOut + s(0.3)} until={E.meterClose} text="؟ بدون حساب" top={1200} color={C.danger} />
      <BillCard at={E.bill} dropAt={E.bill + s(0.9)} until={end("meter")} />
      <TrafficCard at={E.flagged + s(1.2)} until={E.box} />
      <TermSticker at={E.rowOk} until={end("bypass")} text="دايودات التجاوز" sub="BYPASS DIODES" />
      <WhatIf at={E.ifSend} until={E.watch} label="لو ما فصل…" />
      <TermSticker at={E.safe} until={end("anti-islanding")} text="حماية الفني" sub="ANTI-ISLANDING" />
      <NoGo at={E.dark + s(1.4)} until={E.swap} top={1180} label="البيت كله طافي" />
      <TermSticker at={E.finale} until={end("hybrid")} text="النظام الهجين" sub="HYBRID" />

      <Series>
        {timings.map((timing) => {
          const scene = scenes.find((sc) => sc.id === timing.id);
          if (!scene) return null;
          return (
            <Series.Sequence key={timing.id} name={timing.id} durationInFrames={timing.durationInFrames}>
              {scene.kind === "cta" ? (
                <CtaCard {...script.cta} backdrop="linear-gradient(180deg, rgba(11,26,58,0.25) 0%, rgba(11,61,145,0.85) 45%, rgba(11,26,58,0.96) 100%)" />
              ) : null}
              <PhraseCaption words={timing.words} keywords={KEYWORDS} top={scene.kind === "cta" ? 1500 : 250} />
              {timing.audio ? <Audio name="Voiceover" src={timing.audio} playbackRate={speed} /> : null}
            </Series.Sequence>
          );
        })}
      </Series>

      {/* sound design, locked to the story beats */}
      <Sfx at={E.hookCut} name="power-down" volume={0.55} />
      <Sfx at={E.build - s(0.2)} name="whoosh" volume={0.45} />
      <Sfx at={E.panel1 + s(0.2)} name="thunk" volume={0.5} />
      <Sfx at={E.bulb1} name="pop" volume={0.45} />
      <Sfx at={E.lit1} name="ding" volume={0.35} />
      {[0, 1, 2, 3].map((i) => (
        <Sfx key={`b${i}`} at={E.bulbsMore + i * s(0.12)} name="pop" volume={0.35} />
      ))}
      <Sfx at={E.ac} name="thunk" volume={0.45} />
      {new Array(PANEL_COUNT - 1).fill(0).map((_, i) => (
        <Sfx key={`p${i}`} at={E.row + i * s(0.12) + s(0.18)} name="thunk" volume={0.32} />
      ))}
      <Sfx at={E.plug + s(0.95)} name="snap" volume={0.7} />
      <Sfx at={E.x10} name="power-up" volume={0.4} />
      <Sfx at={E.sunArc - s(0.3)} name="whoosh" volume={0.35} />
      {new Array(PANEL_COUNT).fill(0).map((_, i) => (
        <Sfx key={`t${i}`} at={E.tilt + Math.abs(i - 4.5) * s(0.06) + s(0.3)} name="click" volume={0.25} />
      ))}
      <Sfx at={E.side} name="whoosh-short" volume={0.35} />
      <Sfx at={E.angle} name="tick" volume={0.5} />
      <Sfx at={E.dc} name="whoosh" volume={0.35} />
      <Sfx at={E.motor} name="zap" volume={0.4} />
      <Sfx at={E.noSpin} name="zap" volume={0.35} />
      <Sfx at={E.invDrop + s(0.25)} name="thunk" volume={0.55} />
      <Sfx at={E.invOn} name="switch" volume={0.6} />
      <Sfx at={E.motorOn} name="power-up" volume={0.45} />
      <Sfx at={E.night} name="power-down" volume={0.35} />
      <Sfx at={E.grid} name="thunk" volume={0.45} />
      <Sfx at={E.grid + s(0.6)} name="pop" volume={0.4} />
      <Sfx at={E.gridDay} name="whoosh-short" volume={0.3} />
      <Sfx at={E.gridNight} name="whoosh-short" volume={0.3} />
      <Sfx at={E.twoWay} name="pop" volume={0.45} />
      <Sfx at={E.bill} name="whoosh-short" volume={0.35} />
      <Sfx at={E.bill + s(0.9)} name="coins" volume={0.45} />
      <Sfx at={E.flagged} name="zap" volume={0.3} />
      <Sfx at={E.detour} name="power-up" volume={0.35} />
      <Sfx at={E.outage} name="power-down" volume={0.5} />
      <Sfx at={E.shock} name="zap" volume={0.6} />
      <Sfx at={E.trip} name="switch" volume={0.6} />
      <Sfx at={E.swap} name="whoosh" volume={0.4} />
      <Sfx at={E.swap + s(0.6)} name="thunk" volume={0.5} />
      {[0, 1, 2].map((i) => (
        <Sfx key={`bt${i}`} at={E.batt + i * s(0.3) + s(0.2)} name="thunk" volume={0.4} />
      ))}
      <Sfx at={E.blackout} name="power-down" volume={0.45} />
      <Sfx at={E.blackout + s(1.2)} name="ding" volume={0.35} />
      <Sfx at={S("cta")} name="whoosh" volume={0.35} />
    </AbsoluteFill>
  );
};
