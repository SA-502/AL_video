import { loadFont } from "@remotion/google-fonts/Cairo";

// Arabic-first typeface for the whole series.
export const { fontFamily } = loadFont("normal", {
  weights: ["500", "700", "900"],
  subsets: ["arabic", "latin"],
});

// Brand palette (Taqat Badila). Swap these once the official logo colours are confirmed.
export const C = {
  sky: "#38B6FF", // panels, AC current, headings accent
  navy: "#0B3D91", // inverter, brand blocks
  sun: "#F5A623", // sun, DC current
  orange: "#E67E22", // highlights, current caption word
  bg: "#F4F7FA", // light engineering background
  gridLine: "#DCE4EE",
  night: "#0B1A3A",
  ink: "#0F172A",
  wire: "#334155",
  muted: "#94A3B8",
  danger: "#E5484D",
  ok: "#16A34A",
  whatsapp: "#25D366",
} as const;
