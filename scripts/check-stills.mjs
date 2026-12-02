// Quality gate: renders key frames of a composition and tiles them into one contact sheet.
// Look at EVERY tile before a full render (shadows, clipping, scale, things covering the shot).
//
//   node scripts/check-stills.mjs SolarBlackout out/check            every 5 s, half size
//   node scripts/check-stills.mjs SolarBlackout out/check --every 90 --scale 1
//   node scripts/check-stills.mjs SolarBlackout out/check --frames 120,900,2400
//   ... --props '{"voice":"charlie"}'
//
// Works in the cloud (software WebGL) and on the laptop (GPU, add --gl angle).

import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const [compId = "SolarBlackout", outDir = "out/check"] = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const scale = Number(opt("--scale", 0.5));
const every = Number(opt("--every", 150));
const gl = opt("--gl", "swangle");
const inputProps = JSON.parse(opt("--props", "{}"));
const cols = Number(opt("--cols", 6));
const browserExecutable = fs.existsSync("/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell")
  ? "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell"
  : undefined;

fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const comp = await selectComposition({ serveUrl, id: compId, inputProps, browserExecutable, chromiumOptions: { gl } });
const frames = opt("--frames")
  ? opt("--frames").split(",").map(Number)
  : Array.from({ length: Math.floor((comp.durationInFrames - 1) / every) + 1 }, (_, i) => Math.min(comp.durationInFrames - 1, 15 + i * every));

const files = [];
for (const frame of frames) {
  const file = path.join(outDir, `f${String(frame).padStart(5, "0")}.jpg`);
  const t = Date.now();
  await renderStill({ serveUrl, composition: comp, frame, output: file, imageFormat: "jpeg", jpegQuality: 88, scale, inputProps, browserExecutable, chromiumOptions: { gl } });
  console.log(`frame ${frame} (${(frame / comp.fps).toFixed(1)}s) ${((Date.now() - t) / 1000).toFixed(1)}s`);
  files.push(file);
}

// Contact sheet (ffmpeg tile), frame time burnt in for reference.
const rows = Math.ceil(files.length / cols);
const list = path.join(outDir, "list.txt");
fs.writeFileSync(list, files.map((f) => `file '${path.resolve(f)}'`).join("\n"));
const w = Math.round(270);
try {
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-vf", `scale=${w}:-1,tile=${cols}x${rows}:padding=4:color=white`, "-frames:v", "1", path.join(outDir, "sheet.jpg")]);
  console.log(`sheet: ${path.join(outDir, "sheet.jpg")}`);
} catch (e) {
  console.warn("No contact sheet (ffmpeg missing?)", e.message);
}
