// Render one or more frame ranges of a Lemo-Opuscar film page into separate MP4 pieces, with ONE browser.
// This is what each GitHub machine runs in "Render Lemo (parallel)": the pieces are dealt out like cards across machines,
// then joined in order. Uses the library's own page loader (same server, fonts, WebGL checks as core/render/video.mjs).
//
//   LIB=<lemo-opuscar clone> node lemo/tools/render-range.mjs <film dir> <out dir> <from-to>[,<from-to>...] [--fps 24] [--size 1080x1920] [--q 'k=v']
//   piece files: <out dir>/part-<from padded to 6>.mp4  (frames from..to inclusive)
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process'; import { pathToFileURL } from 'url';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const FPS = +opt('--fps', 24), SIZE = opt('--size', '1080x1920'), Q = opt('--q', '');
const [W, H] = SIZE.split('x').map(Number);
const [dir, outDir, spec] = args;
if (!dir || !outDir || !spec || !process.env.LIB) { console.error('usage: LIB=<lemo> node render-range.mjs <film> <outdir> <a-b,...>'); process.exit(2); }
const { openDemo, closeServer, glLost } = await import(pathToFileURL(path.join(process.env.LIB, 'core/render/page.mjs')).href);
fs.mkdirSync(outDir, { recursive: true });
const ranges = spec.split(',').map(s => s.split('-').map(Number));

const { browser, page } = await openDemo(path.resolve(dir), { w: W, h: H, q: Q });
page.setDefaultTimeout(0);   // software WebGL on CI can take > 30 s for one frame: never give up on a slow frame
for (const [a, b] of ranges) {
  const t0 = Date.now(), name = `part-${String(a).padStart(6, '0')}.mp4`;
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', String(FPS), name], { cwd: outDir, stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise(r => ff.on('close', r));
  for (let f = a; f <= b; f++) {
    await page.evaluate(t => window.render(t), f / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 95, timeout: 0 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); const code = await closed;
  const lost = await glLost(page);
  if (code !== 0 || lost) { console.error(`piece ${a}-${b} failed: ${lost ? 'WebGL context lost (' + lost + ')' : 'ffmpeg exit ' + code}`); await browser.close(); closeServer(); process.exit(1); }
  console.log(`piece frames ${a}-${b}: ${((Date.now() - t0) / 1000).toFixed(1)}s (${((Date.now() - t0) / 1000 / (b - a + 1)).toFixed(2)} s/frame)`);
}
await browser.close(); closeServer();
