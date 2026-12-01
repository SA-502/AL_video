// Prints the length (in frames) of a composition, e.g. `node scripts/frame-count.mjs SolarBlackout`.
// Used by the parallel render workflow to split the video into chunks.
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { selectComposition } from "@remotion/renderer";

const id = process.argv[2];
const browserExecutable = process.env.REMOTION_BROWSER || null;
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const comp = await selectComposition({ serveUrl, id, browserExecutable, logLevel: "error" });
console.log(comp.durationInFrames);
