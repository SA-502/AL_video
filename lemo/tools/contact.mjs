// Contact sheet of a Lemo film: one still per shot (or per given times), tiled into one JPEG for review.
//   LIB=<lemo-opuscar> node lemo/tools/contact.mjs <film> <out.jpg> [--size 640x360] [--q 'ssaa=1'] [--at .5] [--only i,j,k] [--cols 4]
// The page may expose window.PLAN_TIMES = [[key, start, name], ...]; each still is taken at start + at × (shot length).
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url'; import { execFileSync } from 'child_process';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const SIZE = opt('--size', '640x360'), Q = opt('--q', 'ssaa=1&dof=24'), AT = +opt('--at', '.55'), ONLY = opt('--only', ''), COLS = +opt('--cols', '4');
const [W, H] = SIZE.split('x').map(Number), [dir, out] = args;
const { openDemo, closeServer } = await import(pathToFileURL(path.join(process.env.LIB, 'core/render/page.mjs')).href);
const { browser, page } = await openDemo(path.resolve(dir), { w: W, h: H, q: Q });
page.setDefaultTimeout(0);
const plan = await page.evaluate(() => window.PLAN_TIMES || []), dur = await page.evaluate(() => window.DUR);
let shots = plan.map((p, i) => [i, p[2], p[1] + AT * (((plan[i + 1] || [0, dur])[1]) - p[1])]);
if (ONLY) { const set = ONLY.split(',').map(Number); shots = shots.filter(s => set.includes(s[0])); }
const tmp = fs.mkdtempSync('/tmp/contact-'); let k = 0;
for (const [i, name, t] of shots) {
  const t0 = Date.now(); await page.evaluate(t => window.render(t), t);
  await page.screenshot({ path: path.join(tmp, `s${String(k++).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 85 });
  console.log(`#${i} ${name} t=${t.toFixed(1)} ${Date.now() - t0}ms`);
}
await browser.close(); closeServer();
const rows = Math.ceil(k / COLS);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(tmp, 's%03d.jpg'), '-vf', `drawtext=text='%{n}':x=8:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.5,tile=${COLS}x${rows}:padding=4`, '-frames:v', '1', out]);
console.log('→', out);
