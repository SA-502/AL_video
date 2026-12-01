import { continueRender, delayRender, staticFile } from "remotion";

// Arabic-first typeface for the whole series: Cairo, bundled in public/fonts (OFL licence),
// so renders never depend on Google Fonts being reachable.
export const fontFamily = "Cairo";

const ARABIC =
  "U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC";
const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";

if (typeof document !== "undefined") {
  const handle = delayRender("Loading Cairo font");
  const faces = (["500", "700", "900"] as const).flatMap((weight) =>
    (
      [
        ["arabic", ARABIC],
        ["latin", LATIN],
      ] as const
    ).map(
      ([subset, unicodeRange]) =>
        new FontFace(fontFamily, `url(${staticFile(`fonts/cairo-${subset}-${weight}-normal.woff2`)}) format("woff2")`, {
          weight,
          unicodeRange,
          display: "block",
        }),
    ),
  );
  Promise.all(faces.map((f) => f.load()))
    .then((loaded) => loaded.forEach((f) => document.fonts.add(f)))
    .catch((err) => console.error("Cairo font failed to load", err))
    .finally(() => continueRender(handle));
}

// Brand palette (Taqat Badila). Logo colours: sky #5BC8F5 → royal #2244B8, orange #E8A040 → yellow #F5C518.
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
