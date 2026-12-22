// Render kit: draws a Lemo film's frames on THIS computer's graphics card. Same file for every computer; needs only Node 20+.
//   node kit.mjs test            speed test: a few full-quality frames of every shot → result-<computer>.txt + sample pictures
//   node kit.mjs render <role>   draws the frame ranges plan.json gives this role (laptop | office) → parts-<role>/part-XXXXXX.mp4
//   node kit.mjs watch <role>    stays open: renders the current plan, then waits for the next film Claude puts in this folder (only draws films; close the window to stop)
// First run downloads once into <home>/al-render: the pinned Lemo library, its npm packages, a headless browser, and ffmpeg.
import fs from 'fs'; import os from 'os'; import path from 'path'; import { spawnSync, spawn } from 'child_process'; import { fileURLToPath, pathToFileURL } from 'url'; import { Readable } from 'stream'; import { pipeline } from 'stream/promises';
const HERE = path.dirname(fileURLToPath(import.meta.url)), WIN = process.platform === 'win32';
const SHA = '439b98af08b04400f8fd8a8dd19cd773c0c96532';
const HOME = process.env.AL_RENDER_HOME || path.join(os.homedir(), 'al-render'), LIB = process.env.LIB || path.join(HOME, 'lib');
const PLAN = JSON.parse(fs.readFileSync(path.join(HERE, 'plan.json'), 'utf8')), [W, H] = PLAN.size.split('x').map(Number), FPS = PLAN.fps, Q = process.env.AL_Q ?? PLAN.q;
const [mode = 'test', role = '', worker] = process.argv.slice(2), say = s => console.log(s);
const run = (c, a, o = {}) => { const r = spawnSync(c, a, { stdio: 'inherit', ...o }); if (r.status !== 0) throw new Error(`failed: ${c} ${a.join(' ')}${r.error ? ' (' + r.error.message + ')' : ''}`); };
async function download(url, file) { const r = await fetch(url); if (!r.ok) throw new Error(`download failed (${r.status}): ${url}`); await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(file + '.part')); fs.renameSync(file + '.part', file); }
const TAR = WIN ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';   // Windows' own tar opens zip files

async function setup() {
  fs.mkdirSync(HOME, { recursive: true });
  if (!process.env.LIB && !fs.existsSync(path.join(LIB, '.ready'))) {
    say('1/3  downloading the drawing library...');
    const tgz = path.join(HOME, 'lib.tar.gz'); await download(`https://codeload.github.com/lemomo-ai/lemo-opuscar/tar.gz/${SHA}`, tgz);
    fs.rmSync(LIB, { recursive: true, force: true }); fs.mkdirSync(LIB); run(TAR, ['-xzf', 'lib.tar.gz', '--strip-components=1', '-C', 'lib'], { cwd: HOME }); fs.rmSync(tgz);
    say('2/3  installing its packages and the headless browser...');
    run('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: LIB, shell: WIN });
    run(process.execPath, ['node_modules/playwright-core/cli.js', 'install', 'chromium-headless-shell'], { cwd: LIB });
    fs.writeFileSync(path.join(LIB, '.ready'), SHA);
  }
  if (mode !== 'test' && spawnSync('ffmpeg', ['-version']).status !== 0) {
    const bin = path.join(HOME, 'ffmpeg', 'bin');
    if (!fs.existsSync(path.join(bin, WIN ? 'ffmpeg.exe' : 'ffmpeg'))) {
      if (!WIN) throw new Error('install ffmpeg first');
      say('3/3  downloading ffmpeg...'); await download('https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip', path.join(HOME, 'ff.zip'));
      fs.rmSync(path.join(HOME, 'ffmpeg'), { recursive: true, force: true }); fs.mkdirSync(path.join(HOME, 'ffmpeg')); run(TAR, ['-xf', 'ff.zip', '--strip-components=1', '-C', 'ffmpeg'], { cwd: HOME }); fs.rmSync(path.join(HOME, 'ff.zip'));
    }
    process.env.PATH = bin + path.delimiter + process.env.PATH;
  }
}
async function open() {
  const film = path.join(HOME, 'film-' + PLAN.film);   // a plain path: no Arabic letters, no OneDrive
  if (!worker) { fs.rmSync(film, { recursive: true, force: true }); fs.cpSync(path.join(HERE, 'film'), film, { recursive: true }); }
  const mod = p => import(pathToFileURL(path.join(LIB, p)).href);
  const { ARGS } = await mod('core/render/browser.mjs'); ARGS.push('--force_high_performance_gpu');   // laptops with two graphics chips: use the strong one
  const { openDemo, closeServer, glLost } = await mod('core/render/page.mjs');
  const { browser, page } = await openDemo(film, { w: W, h: H, q: Q }); page.setDefaultTimeout(0);
  const card = await page.evaluate(() => { const c = document.createElement('canvas'), g = c.getContext('webgl2', { powerPreference: 'high-performance' }), e = g && g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; g?.getExtension('WEBGL_lose_context')?.loseContext(); return n; });
  return { page, card, glLost, close: async () => { await browser.close(); closeServer(); } };
}
const shot = async (page, f) => { await page.evaluate(t => window.render(t), f / FPS); return page.screenshot({ type: 'jpeg', quality: 95, timeout: 0 }); };

async function test() {
  const { page, card, glLost, close } = await open(), name = os.hostname(), dir = path.join(HERE, `samples-${name}`); fs.mkdirSync(dir, { recursive: true });
  say(`graphics: ${card}\n`);
  const plan = await page.evaluate(() => window.PLAN_TIMES), dur = await page.evaluate(() => window.DUR), n = +(process.env.AL_N || 8), rows = []; let est = 0;
  for (let i = 0; i < plan.length; i++) {
    const [id, a] = plan[i], b = plan[i + 1]?.[1] ?? dur, f0 = Math.round((a + (b - a) * .6) * FPS); fs.writeFileSync(path.join(dir, `${i}-${id}.jpg`), await shot(page, f0));   // warm-up frame, kept as a sample
    const t0 = performance.now(); for (let k = 1; k <= n; k++) await shot(page, f0 + k);
    const s = (performance.now() - t0) / 1000 / n; est += s * (b - a) * FPS; rows.push(`${id.padEnd(6)} ${s.toFixed(3)} s/frame`); say(rows.at(-1));
  }
  const lost = await glLost(page); await close();
  const txt = [`computer: ${name}`, `graphics: ${card}`, `cpu: ${os.cpus()[0]?.model} x${os.cpus().length}, memory ${Math.round(os.totalmem() / 2 ** 30)} GB`, `film: ${PLAN.film} ${PLAN.size} q="${Q}"`, ...rows, `whole film alone (${Math.ceil(dur * FPS)} frames, one browser): ${(est / 60).toFixed(1)} min`, lost ? `PROBLEM: graphics context lost (${lost})` : 'ok'].join('\n');
  fs.writeFileSync(path.join(HERE, `result-${name}.txt`), txt + '\n'); say('\n' + txt + `\n\nDone. Send Claude the file result-${name}.txt`);
}
async function render() {
  const todo = PLAN.parts[role]; if (!todo) throw new Error(`plan.json has no frames for "${role}"`);
  const out = path.join(HERE, 'out', PLAN.job || PLAN.film), n = PLAN.workers?.[role] || 1; fs.mkdirSync(out, { recursive: true });
  if (worker === undefined && n > 1) {   // several browsers side by side; each takes every n-th piece
    fs.rmSync(path.join(HOME, 'film-' + PLAN.film), { recursive: true, force: true }); fs.cpSync(path.join(HERE, 'film'), path.join(HOME, 'film-' + PLAN.film), { recursive: true });
    const codes = await Promise.all([...Array(n)].map((_, w) => new Promise(r => spawn(process.execPath, [fileURLToPath(import.meta.url), 'render', role, String(w)], { stdio: 'inherit' }).on('close', r))));
    if (codes.some(c => c)) throw new Error('a browser stopped. Run the same file again: finished pieces are kept.');
  } else {
    const { page, card, glLost, close } = await open(); say(`graphics: ${card}`); fs.writeFileSync(path.join(HERE, `graphics-${role}.txt`), card);
    for (const [a, b] of todo.filter((_, i) => i % n === +(worker ?? 0))) {
      const file = path.join(out, `part-${String(a).padStart(6, '0')}.mp4`), tmp = file.replace('.mp4', '.tmp.mp4'); if (fs.existsSync(file)) continue;
      const t0 = Date.now(), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', String(FPS), path.basename(tmp)], { cwd: out, stdio: ['pipe', 'inherit', 'inherit'] });
      const end = new Promise(r => ff.on('close', r));
      for (let f = a; f <= b; f++) { const j = await shot(page, f); if (!ff.stdin.write(j)) await new Promise(r => ff.stdin.once('drain', r)); }
      ff.stdin.end(); if (await end !== 0 || await glLost(page)) throw new Error(`piece ${a}-${b} failed`);
      fs.renameSync(tmp, file); say(`frames ${a}-${b}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
    await close();
  }
  if (worker === undefined) say(`\nDone: ${todo.length} pieces in the folder out`);
}
async function watch() {
  const read = () => { try { return JSON.parse(fs.readFileSync(path.join(HERE, 'plan.json'), 'utf8')); } catch { return null; } };   // half-written file: try again next round
  const status = o => fs.writeFileSync(path.join(HERE, `status-${role}.json`), JSON.stringify({ computer: os.hostname(), at: new Date().toISOString(), ...o }));
  let done = null; say(`Ready. Keep this window open; close it to stop.`);
  for (;;) {
    const p = read();
    if (p && p.job !== done && p.parts?.[role]) {
      say(`\n== ${p.film} (${p.job}): ${p.parts[role].length} pieces`); status({ job: p.job, state: 'rendering' }); const t0 = Date.now();
      const code = await new Promise(r => spawn(process.execPath, [fileURLToPath(import.meta.url), 'render', role], { stdio: 'inherit' }).on('close', r));
      status({ job: p.job, state: code ? 'failed' : 'done', seconds: Math.round((Date.now() - t0) / 1000) }); done = p.job; say(code ? 'Failed. Waiting for the next job.' : 'Finished. Waiting for the next film.');
    } else if (p && p.job === done || !p?.parts?.[role]) status({ job: done, state: 'waiting' });
    await new Promise(r => setTimeout(r, 5000));
  }
}
try { await setup(); await (mode === 'watch' ? watch() : mode === 'render' ? render() : test()); process.exit(0); }
catch (e) { console.error('\nSTOPPED: ' + e.message); process.exit(1); }
