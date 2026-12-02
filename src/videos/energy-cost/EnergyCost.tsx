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
import { makeClock } from "../solar-blackout/cues";
import { Callout, TermSticker } from "../solar-blackout/Overlays2D";
import { TightAudio, tightenPauses, type TightTiming } from "../pauses";
import { loadTimings, type ScriptScene } from "../timing";
import { BarRace, BarrelCounter, DropChart, FuelMeter, InfoCard, PaybackCard, PriceCard } from "./Overlays";
import script from "./script.json";
import { eventsOf, kwhPerRiyal, SOURCES, worldAt } from "./story";
import { SKY_HORIZON, SKY_TOP, World } from "./World";

/**
 * Episode 3: «وش أرخص مصدر للكهرباء؟»
 * Oil → nuclear → coal → gas → solar, one price tag each, then a one-riyal comparison, the
 * honest caveats (night, rooftop vs power station) and the hybrid system. Numbers and sources:
 * docs/ep03-energy-facts.md.
 *
 *   npx remotion render EnergyCost out/ep03.mp4 --props='{"voice":"charlie"}'
 */

const scenes = script.scenes as ScriptScene[];
const FPS = 30;
const BARRELS_PER_DAY = 593_500; // JODI, Jun–Sep 2025 average

export type EnergyCostProps = { timings: TightTiming[]; voice: string; speed?: number };

const TAIL = 0.12;
const speedUp = (t: TightTiming, speed: number): TightTiming =>
  speed === 1
    ? t
    : {
        ...t,
        durationInFrames: Math.ceil(((t.durationInFrames / FPS - TAIL) / speed + TAIL) * FPS),
        words: t.words.map((w) => ({ ...w, startMs: w.startMs / speed, endMs: w.endMs / speed })),
      };

export const calculateEnergyCostMetadata: CalculateMetadataFunction<EnergyCostProps> = async ({ props }) => {
  const speed = props.speed ?? 1.12;
  const timings = (await loadTimings(`${script.id}/${props.voice}`, scenes, FPS, TAIL)).map((t) => (t.audio ? speedUp(tightenPauses(t, FPS, TAIL), speed) : t));
  const last = timings[timings.length - 1];
  const withTail = [...timings.slice(0, -1), { ...last, durationInFrames: last.durationInFrames + FPS * 2 }];
  return { durationInFrames: withTail.reduce((sum, t) => sum + t.durationInFrames, 0), props: { ...props, timings: withTail } };
};

const sfx = (name: string) => staticFile(`sfx/${name}.wav`);
const Sfx: React.FC<{ at: number; name: string; volume?: number }> = ({ at, name, volume = 0.5 }) => (
  <Sequence name={`sfx ${name}`} from={Math.max(0, Math.round(at))} durationInFrames={60} layout="none">
    <Audio src={sfx(name)} volume={volume} />
  </Sequence>
);

const KEYWORDS = /^(النووي|الفحم|الغاز|الشمس|سنت|هللات|الشعيبة|مجاناً|تسعين|ريال|الرياح|الهجين|هجين|الكيلوواط|طاقات|نفط|الوقود|بطاريات)$/;
const clampO = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const EnergyCost: React.FC<EnergyCostProps> = ({ timings, speed = 1.12 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const clock = useMemo(() => makeClock(timings, fps), [timings, fps]);
  const E = useMemo(() => eventsOf(clock), [clock]);
  if (timings.length === 0) return null;
  const w = worldAt(frame, clock);
  const s = (sec: number) => sec * fps;
  const S = E.S;
  const end = E.end;
  const range = [0, 1, 2];

  // speed streaks right after each hard cut
  const cuts = [E.hookCut, S("unit"), S("nuclear"), S("coal"), S("gas"), S("fuel"), S("solar"), S("saudi"), S("whynot"), E.wnNight, S("drop"), S("wind"), S("roof"), S("hybrid")];
  const streaks = Math.max(0, ...cuts.map((c) => interpolate(frame - c, [0, s(0.5)], [1, 0], clampO)));

  const bars = [
    { label: "النووي", value: kwhPerRiyal(SOURCES.nuclear), color: SOURCES.nuclear.color, at: E.bar1 },
    { label: "الفحم", value: kwhPerRiyal(SOURCES.coal), color: "#6B7280", at: E.bar2 },
    { label: "الغاز", value: kwhPerRiyal(SOURCES.gas), color: SOURCES.gas.color, at: E.bar3 },
    { label: "الشمس عالمياً", value: kwhPerRiyal(SOURCES.solarWorld), color: SOURCES.solarWorld.color, at: E.bar4 },
    { label: "الشمس بالسعودية", value: kwhPerRiyal(SOURCES.solarSaudi), color: SOURCES.solarSaudi.color, at: E.bar5, big: true },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B1A3A" }}>
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${interpolateColors(w.sky, range, SKY_TOP)} 0%, ${interpolateColors(w.sky, range, SKY_HORIZON)} 70%)` }} />
      <ThreeCanvas
        width={width}
        height={height}
        shadows={{ type: THREE.PCFShadowMap }}
        camera={{ fov: 50, near: 0.1, far: 700, position: [0, 6, 20] }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0 }}
      >
        <LookContext.Provider value="studio">
          <World w={w} />
        </LookContext.Provider>
      </ThreeCanvas>
      <SpeedLines intensity={streaks * 0.5} />

      {/* ---- hook / unit */}
      <BarrelCounter at={E.hookCut + s(0.3)} until={E.hookQ + s(1.2)} value={BARRELS_PER_DAY} />
      <InfoCard at={E.unitKwh} until={E.unitLife - s(0.2)} title="١ كيلوواط ساعة" sub="= مكيف صغير يشتغل ساعة كاملة" />
      <InfoCard at={E.unitLife} until={end("unit")} title="(بناء + صيانة + وقود)" sub="÷ كل الكهرباء اللي طلّعتها المحطة" color="#334155" />

      {/* ---- the stations */}
      <PriceCard at={E.nucPrice} until={end("nuclear")} source={SOURCES.nuclear} />
      <FuelMeter at={S("nuclear") + s(0.4)} until={end("nuclear")} running />
      <PriceCard at={E.coalPrice} until={end("coal")} source={SOURCES.coal} />
      <FuelMeter at={S("coal") + s(0.4)} until={end("coal")} running />
      <PriceCard at={E.gasPrice} until={end("gas")} source={SOURCES.gas} />
      <FuelMeter at={S("gas") + s(0.4)} until={end("gas")} running />
      <FuelMeter at={S("fuel")} until={end("fuel")} running top={640} label="عدّاد الوقود" />
      <Callout at={E.fuelBill} until={end("fuel")} text="الفاتورة تكبر" top={1140} color={C.danger} size={72} />

      {/* ---- solar */}
      <FuelMeter at={S("solar") + s(0.3)} until={E.solarPrice - s(0.1)} running={false} />
      <InfoCard at={E.solarFree} until={E.solarPrice - s(0.1)} title="الوقود: مجاناً" sub="الشمس ما تصدر فاتورة" color="#15803D" />
      <PriceCard at={E.solarPrice} until={end("solar")} source={SOURCES.solarWorld} />
      <PriceCard at={E.saudiCard} until={end("saudi")} source={SOURCES.solarSaudi} badge="أرخص عرض في العالم وقتها" halalaAt={E.saudiHalala} />

      {/* ---- the one-riyal experiment */}
      <BarRace at={S("experiment") + s(0.5)} until={end("experiment")} bars={bars} max={28} />

      {/* ---- the honest caveats */}
      <Callout at={E.wnNight} until={E.wnHome - s(0.2)} text="الشمس تغيب بالليل" top={1160} color={C.navy} size={64} />
      <InfoCard at={E.wnHome} until={end("whynot")} title="بيتك يبي كهرباء ٢٤ ساعة" color="#334155" />
      <DropChart at={S("drop") + s(0.6)} popAt={E.dropNum} until={end("drop")} />
      <PriceCard at={E.windPrice} until={E.windSun - s(0.1)} source={SOURCES.wind} />
      <InfoCard at={E.windSun} until={end("wind")} title="شمس السعودية قوية" sub="طول السنة" color="#B45309" />
      <PaybackCard at={E.roofPay} until={end("roof")} />
      <TermSticker at={E.hybTerm} until={end("hybrid")} text="النظام الهجين" sub="HYBRID" />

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
              <TightAudio timing={timing} speed={speed} fps={fps} />
            </Series.Sequence>
          );
        })}
      </Series>

      {/* sound design, locked to the story beats */}
      <Sfx at={E.hookCut - s(0.2)} name="whoosh" volume={0.45} />
      {[0, 1, 2, 3].map((i) => (
        <Sfx key={`bc${i}`} at={E.hookCut + s(0.4) + i * s(0.5)} name="tick" volume={0.3} />
      ))}
      <Sfx at={E.unitKwh} name="pop" volume={0.45} />
      <Sfx at={E.unitLife} name="pop" volume={0.4} />
      <Sfx at={S("nuclear")} name="whoosh" volume={0.4} />
      <Sfx at={E.nucPrice} name="thunk" volume={0.5} />
      <Sfx at={S("coal")} name="whoosh" volume={0.4} />
      <Sfx at={E.coalPrice} name="thunk" volume={0.5} />
      <Sfx at={S("gas")} name="whoosh" volume={0.4} />
      <Sfx at={E.gasPrice} name="thunk" volume={0.5} />
      <Sfx at={S("fuel")} name="whoosh" volume={0.4} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Sfx key={`ft${i}`} at={S("fuel") + s(0.6) + i * s(0.7)} name="tick" volume={0.3} />
      ))}
      <Sfx at={E.fuelBill} name="coins" volume={0.45} />
      <Sfx at={S("solar")} name="power-up" volume={0.4} />
      <Sfx at={E.solarFree} name="ding" volume={0.4} />
      <Sfx at={E.solarPrice} name="thunk" volume={0.5} />
      <Sfx at={S("saudi")} name="whoosh" volume={0.4} />
      <Sfx at={E.saudiCard} name="ding" volume={0.5} />
      <Sfx at={E.saudiHalala} name="pop" volume={0.45} />
      {[E.bar1, E.bar2, E.bar3, E.bar4].map((b, i) => (
        <Sfx key={`b${i}`} at={b} name="thunk" volume={0.4} />
      ))}
      <Sfx at={E.bar5} name="power-up" volume={0.5} />
      <Sfx at={E.bar5 + s(0.4)} name="ding" volume={0.45} />
      <Sfx at={S("whynot")} name="whoosh" volume={0.35} />
      <Sfx at={E.wnNight} name="power-down" volume={0.4} />
      <Sfx at={S("drop")} name="whoosh" volume={0.4} />
      <Sfx at={E.dropNum + s(0.3)} name="zap" volume={0.45} />
      <Sfx at={S("wind")} name="whoosh" volume={0.35} />
      <Sfx at={E.windPrice} name="thunk" volume={0.45} />
      <Sfx at={S("roof")} name="whoosh" volume={0.4} />
      <Sfx at={E.roofPay} name="coins" volume={0.4} />
      <Sfx at={S("hybrid")} name="power-up" volume={0.4} />
      <Sfx at={E.hybTerm} name="switch" volume={0.5} />
      <Sfx at={S("cta")} name="whoosh" volume={0.35} />
    </AbsoluteFill>
  );
};
