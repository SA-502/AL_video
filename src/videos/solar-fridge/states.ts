import { Easing, interpolate, spring } from "remotion";
import { baseState, type DiagramState } from "../../components/Diagram";

/**
 * What the diagram shows at frame `f` of each scene.
 * `dur` is the scene length in frames, so animations stretch with the voiceover.
 */
export const stateFor = (id: string, f: number, fps: number, dur: number): DiagramState => {
  const s = (sec: number) => sec * fps;
  const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
  const ramp = (a: number, b: number) =>
    interpolate(f, [a, b], [0, 1], { ...clamp, easing: Easing.bezier(0.33, 1, 0.68, 1) });
  const pop = (at: number) => spring({ frame: f - at, fps, config: { damping: 11, stiffness: 140 } });
  // Keeps proportional keyframes strictly increasing even for very short scenes.
  const at = (fraction: number, min: number) => Math.max(dur * fraction, min);

  const st: DiagramState = { ...baseState };

  switch (id) {
    case "hook": {
      st.panelIn = pop(0);
      st.fridgeIn = pop(s(0.25));
      st.directIn = 1;
      st.directDraw = ramp(s(0.9), s(2));
      return st;
    }
    case "problem1": {
      st.directIn = 1;
      st.flowDirect = ramp(0, s(0.4));
      const broken = f > s(0.7);
      st.fridge = broken ? "broken" : "off";
      st.sparks = broken ? 1 : 0;
      st.badgeDC = ramp(at(0.35, s(1)), at(0.35, s(1)) + s(0.4));
      st.badgeNeedAC = ramp(at(0.6, s(1.6)), at(0.6, s(1.6)) + s(0.4));
      return st;
    }
    case "solution1": {
      st.inverterIn = pop(s(0.3));
      st.directIn = 1 - Math.min(1, st.inverterIn);
      st.flowPanel = 1;
      st.flowOut = ramp(s(1.1), s(1.4));
      st.fridge = f > s(1.4) ? "on" : "off";
      st.badgeDC = 1;
      st.badgeAC = ramp(s(1.3), s(1.7));
      return st;
    }
    case "problem2": {
      st.inverterIn = 1;
      st.night = ramp(s(0.3), s(1.8));
      st.flowPanel = 1 - st.night;
      st.flowOut = 1 - st.night;
      st.fridge = st.night > 0.75 ? "off" : "on";
      st.badgeDC = 1 - st.night;
      st.badgeAC = 1 - st.night;
      return st;
    }
    case "solution2": {
      st.inverterIn = 1;
      st.batteryIn = pop(s(0.2));
      const dayEnd = at(0.5, s(2));
      const nightStart = dayEnd + s(0.6);
      const day = interpolate(f, [0, s(0.8), dayEnd, nightStart], [0, 1, 1, 0], clamp);
      st.night = 1 - day;
      st.flowPanel = day;
      st.flowBattIn = day * ramp(s(0.8), s(1.1));
      st.charge = interpolate(f, [s(0.8), dayEnd, nightStart, Math.max(dur, nightStart + 1)], [0.1, 1, 1, 0.75], clamp);
      st.flowBattOut = ramp(dayEnd + s(0.3), nightStart);
      st.flowOut = f > s(0.8) ? 1 : 0;
      st.fridge = f > s(0.8) ? "on" : "off";
      return st;
    }
    case "problem3": {
      st.inverterIn = 1;
      st.batteryIn = 1;
      st.night = 1;
      st.charge = interpolate(f, [0, at(0.65, s(1.5))], [0.75, 0], clamp);
      const alive = st.charge > 0.03;
      st.flowBattOut = alive ? 1 : 0;
      st.flowOut = alive ? 1 : 0;
      st.fridge = alive ? "on" : "off";
      return st;
    }
    case "solution3": {
      st.inverterIn = 1;
      st.batteryIn = 1;
      st.gridIn = pop(s(0.3));
      // Grid carries the load through the night, then the sun comes back and takes over.
      const sunrise = at(0.62, s(2.5));
      st.night = interpolate(f, [sunrise, sunrise + s(1)], [1, 0], clamp);
      st.flowGrid = ramp(s(1), s(1.3)) * st.night;
      st.flowOut = ramp(s(1.1), s(1.4));
      st.fridge = f > s(1.3) ? "on" : "off";
      st.flowPanel = 1 - st.night;
      st.flowBattIn = 1 - st.night;
      st.charge = interpolate(f, [sunrise, Math.max(dur, sunrise + s(1) + 1)], [0, 0.4], clamp);
      st.badgeAC = ramp(s(1.3), s(1.6));
      return st;
    }
    default:
      return st;
  }
};
