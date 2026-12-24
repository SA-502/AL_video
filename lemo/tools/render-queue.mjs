// Shared-queue renderer for "Render Lemo (parallel)": many machines, several browsers per machine, one list of small pieces.
//
// Why (measured 2026-12-24): GitHub's machines differ by a factor of two, so with a fixed share per machine the whole film waited
// for the slowest one (35 to 80 min in the same run). Several browsers per machine add little there (0 to 12%), a lot on a real 4-core one.
//   · every machine runs several browsers (--workers, default = cores)
//   · nobody owns work: a browser that is free claims the next piece; first the machine's own pieces, then anybody's
//   · a piece that takes much longer than usual is claimed a second time by a free browser; whoever finishes first wins
//   · a browser stuck on one frame is killed and started again; when every piece is delivered, all machines stop at once
//
// The list lives in the run's artifacts (tiny "claim-…" files and the finished "piece-…" files). An artifact name can be created
// only once per run, so two machines can never both win a claim. With --store <folder> the same thing works on one computer (tests).
//
//   LIB=<lemo-opuscar> node lemo/tools/render-queue.mjs work <film dir> --frames 6696 --piece 24 --machine 0 --machines 19 [--workers 4] [--size 1080x1920] [--fps 24] [--q ssaa=1.5]
//   node lemo/tools/render-queue.mjs wait --frames 6696 --piece 24          (the merge machine: returns when every piece is there)
//   node lemo/tools/render-queue.mjs join <parts dir> <list.txt> --frames 6696 --piece 24   (one file per piece, in order, for ffmpeg concat)
import fs from 'fs'; import os from 'os'; import path from 'path'; import { spawn } from 'child_process'; import { pathToFileURL } from 'url';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const TOTAL = +opt('--frames', 0), PIECE = +opt('--piece', 24), M = +opt('--machine', 0), N = +opt('--machines', 1);
const WORKERS = Math.max(1, +opt('--workers', 0) || os.cpus().length);
const SIZE = opt('--size', '1080x1920'), FPS = +opt('--fps', 24), Q = opt('--q', ''), OUT = opt('--out', 'out'), STORE = opt('--store', '');
const FRAME_LIMIT = +opt('--frame-limit', 300) * 1000;   // one frame longer than this = a stuck browser
const QUIET_LIMIT = +opt('--quiet-limit', 40) * 60000;   // wait: give up when nothing new arrives for this long
const POLL = +opt('--poll', 15) * 1000;
const DRILL = opt('--drill', '');                        // test only: this machine freezes on its first pieces and never delivers
const [cmd, a1, a2] = args;
if (!['work', 'wait', 'join'].includes(cmd) || !(TOTAL > 0) || !(PIECE > 0)) { console.error('usage: see the top of render-queue.mjs'); process.exit(2); }

// big pieces first (the first 70% of the film), then quarter-size ones: near the end there is always something small left to take,
// so the machines finish together instead of waiting for the last big piece
const SMALL = Math.max(2, Math.round(PIECE / 4)), BIGS = Math.floor(TOTAL * .7 / PIECE), CUT = BIGS * PIECE;
const K = BIGS + Math.ceil((TOTAL - CUT) / SMALL), pad = j => String(j).padStart(4, '0');
const from = j => j < BIGS ? j * PIECE : CUT + (j - BIGS) * SMALL, to = j => (j < BIGS ? from(j) + PIECE : Math.min(TOTAL, from(j) + SMALL)) - 1, len = j => to(j) - from(j) + 1;
const ATTEMPT = process.env.GITHUB_RUN_ATTEMPT || '1';   // a re-run keeps the finished pieces but starts with fresh claims
const sleep = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now(), log = s => console.log(`[${((Date.now() - T0) / 60000).toFixed(1)} min] ${s}`);
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

/* ---------- where the list lives: list() → [{name, at}], add(name, files) → false when the name is already taken ---------- */
async function actionsStore() {
  const { DefaultArtifactClient } = await import('@actions/artifact');
  const client = new DefaultArtifactClient();
  const again = async (what, f) => {   // the network of a CI machine fails now and then
    for (let i = 1; ; i++) try { return await f(); } catch (e) {
      if (/409|conflict|already exists/i.test(String(e))) return false;
      if (i === 4) throw e;
      log(`${what}: ${String(e).slice(0, 160)} (try ${i})`); await sleep(3000 * i);
    }
  };
  return {
    list: () => again('list', async () => (await client.listArtifacts()).artifacts.map(x => ({ name: x.name, at: x.createdAt ? +new Date(x.createdAt) : 0 }))),
    add: (name, file) => again(name, async () => { await client.uploadArtifact(name, [path.resolve(file)], path.dirname(path.resolve(file)), { retentionDays: 2, compressionLevel: 0 }); return true; }),
  };
}
function folderStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return {
    list: async () => fs.readdirSync(dir).filter(n => !n.startsWith('.')).map(name => ({ name, at: fs.statSync(path.join(dir, name)).mtimeMs })),
    add: async (name, file) => {
      const tmp = path.join(dir, `.${name}.${process.pid}`); fs.mkdirSync(tmp); fs.copyFileSync(file, path.join(tmp, path.basename(file)));
      if (fs.existsSync(path.join(dir, name))) { fs.rmSync(tmp, { recursive: true }); return false; }
      try { fs.renameSync(tmp, path.join(dir, name)); return true; } catch { fs.rmSync(tmp, { recursive: true }); return false; }
    },
  };
}

/* ---------- join: one file per piece, in order; stops if anything is missing ---------- */
if (cmd === 'join') {
  const files = fs.readdirSync(a1).filter(f => /^part-\d+\..*mp4$/.test(f)).sort(), pick = new Map();
  for (const f of files) { const j = +f.slice(5, 9); if (!pick.has(j)) pick.set(j, f); }
  const missing = []; for (let j = 0; j < K; j++) if (!pick.has(j)) missing.push(j);
  if (missing.length) { console.error(`missing pieces: ${missing.join(' ')}`); process.exit(1); }
  fs.writeFileSync(a2, [...Array(K).keys()].map(j => `file '${path.resolve(a1, pick.get(j))}'`).join('\n') + '\n');
  console.log(`${K} pieces in order (${files.length - K} finished twice)`); process.exit(0);
}

const store = STORE ? folderStore(STORE) : await actionsStore();
const done = new Map(), claims = new Map();   // piece → time delivered;  "piece/try" → time claimed
async function refresh() {
  for (const { name, at } of await store.list() || []) {
    let m;
    if ((m = /^piece-(\d+)-/.exec(name))) { const j = +m[1]; if (!done.has(j)) done.set(j, at || Date.now()); }
    else if ((m = /^claim-(\d+)-(\d+)-(\d+)$/.exec(name)) && m[1] === ATTEMPT) { const k = `${+m[2]}/${m[3]}`; if (!claims.has(k)) claims.set(k, at || Date.now()); }
  }
}
const finished = () => done.size >= K;

/* ---------- wait: the merge machine ---------- */
if (cmd === 'wait') {
  let last = -1, since = Date.now();
  for (;;) {
    await refresh();
    if (done.size !== last) { last = done.size; since = Date.now(); log(`${done.size} of ${K} pieces (${Math.round(done.size / K * 100)}%)`); }
    if (finished()) process.exit(0);
    if (Date.now() - since > QUIET_LIMIT) { console.error(`nothing new for ${QUIET_LIMIT / 60000} min; missing: ${[...Array(K).keys()].filter(j => !done.has(j)).join(' ')}`); process.exit(1); }
    await sleep(POLL);
  }
}

/* ---------- work ---------- */
const { openDemo, closeServer, glLost } = await import(pathToFileURL(path.join(process.env.LIB, 'core/render/page.mjs')).href);
const [W, H] = SIZE.split('x').map(Number), film = path.resolve(a1);
fs.mkdirSync(OUT, { recursive: true });
const note = path.join(OUT, 'claim.txt'); fs.writeFileSync(note, `machine ${M}\n`);
// own pieces are spread over the whole film (0, N, 2N… shifted), so heavy and light shots mix
const own = [...Array(K).keys()].filter(j => j % N === M), isBig = j => j < BIGS, busy = new Set();

async function claim(j, n) {
  const k = `${j}/${n}`; if (claims.has(k)) return false;
  claims.set(k, Date.now());                                   // whoever wins, this name is taken from now on
  return await store.add(`claim-${ATTEMPT}-${pad(j)}-${n}`, note);
}
async function next() {   // → piece number, or null when the film is complete
  for (;;) {
    if (finished()) return null;
    for (const size of [isBig, j => !isBig(j)]) {   // own big ones, anybody's big ones, own small ones, anybody's small ones
      for (let i; (i = own.findIndex(size)) >= 0;) { const [j] = own.splice(i, 1); if (!done.has(j) && await claim(j, 0)) return j; }
      if (finished()) return null;
      for (let first = true; ; first = false) {
        if (first) await refresh();
        const free = [...Array(K).keys()].filter(j => size(j) && !done.has(j) && !claims.has(`${j}/0`)); if (!free.length) break;
        const j = free[Math.floor(Math.random() * free.length)]; if (await claim(j, 0)) return j;
      }
    }
    if (finished()) return null;
    // everything is claimed: help the piece that has been waiting longest, once it is clearly slower than usual
    const usual = median([...done].map(([j, t]) => (t - Math.max(...[...claims].filter(([k]) => +k.split('/')[0] === j).map(([, c]) => c))) / len(j)).filter(x => x > 0));   // per frame
    let best = null;
    for (let j = 0; j < K; j++) if (!done.has(j) && !busy.has(j)) {
      let n = 0; while (claims.has(`${j}/${n + 1}`)) n++;
      const age = Date.now() - claims.get(`${j}/${n}`);
      if (age > Math.max(15000, usual * len(j) * 1.1) && (!best || age > best.age)) best = { j, n: n + 1, age };
    }
    if (best && usual) { if (await claim(best.j, best.n)) { log(`piece ${best.j} is late (${(best.age / 60000).toFixed(1)} min, usual ${(usual * len(best.j) / 60000).toFixed(1)}): rendering it here too`); return best.j; } continue; }
    await sleep(POLL);
  }
}

const withLimit = (p, ms, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(what)), ms); })]).finally(() => clearTimeout(t)); };
async function drop(b) { if (b) await withLimit(b.browser.close(), 10000, 'close').catch(() => {}); }

// how busy the machine's cores really are, measured by the system itself
const ticks = () => os.cpus().reduce((a, c) => { const t = c.times, all = t.user + t.nice + t.sys + t.idle + t.irq; return [a[0] + all - t.idle, a[1] + all]; }, [0, 0]);
const C0 = ticks(), busyCores = () => { const c = ticks(); return Math.round((c[0] - C0[0]) / Math.max(1, c[1] - C0[1]) * 100); };
let frames = 0, delivered = 0, working = 0;
async function renderPiece(b, j, file) {
  const tmp = path.join(OUT, file);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', String(FPS), tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  ff.stdin.on('error', () => {}); const closed = new Promise(r => ff.on('close', r));
  try {
    for (let f = from(j); f <= to(j); f++) {
      const buf = await withLimit((async () => { await b.page.evaluate(t => window.render(t), f / FPS); return b.page.screenshot({ type: 'jpeg', quality: 95, timeout: 0 }); })(),
        FRAME_LIMIT, `frame ${f} took more than ${FRAME_LIMIT / 1000} s`);
      if (!ff.stdin.write(buf)) await withLimit(new Promise(r => ff.stdin.once('drain', r)), FRAME_LIMIT, 'ffmpeg does not take frames');
      frames++;
    }
    const lost = await withLimit(glLost(b.page), FRAME_LIMIT, 'no answer'); if (lost) throw new Error(`WebGL context lost (${lost})`);
    ff.stdin.end(); if (await closed !== 0) throw new Error('ffmpeg failed');
    return tmp;
  } catch (e) { ff.kill('SIGKILL'); throw e; }
}
async function worker(w) {
  let b = null, bad = 0;
  for (let j; (j = await next()) !== null;) {
    busy.add(j);
    if (DRILL !== '' && +DRILL === M) { log(`drill: browser ${w} freezes on piece ${j}`); await new Promise(() => {}); }
    for (;;) try {
      if (!b) { b = await withLimit(openDemo(film, { w: W, h: H, q: Q }), FRAME_LIMIT, 'the page did not open'); b.page.setDefaultTimeout(0); }
      const t = Date.now(), file = await renderPiece(b, j, `part-${pad(j)}.m${M}.mp4`), s = (Date.now() - t) / 1000;
      await store.add(`piece-${pad(j)}-m${M}`, file); done.set(j, Date.now()); delivered++; working += s; fs.rmSync(file);
      log(`browser ${w}: piece ${j} (frames ${from(j)}-${to(j)}) ${(s / len(j)).toFixed(2)} s/frame`); break;
    } catch (e) {
      log(`browser ${w}: piece ${j} failed: ${String(e.message || e).slice(0, 300)}`); await drop(b); b = null;
      if (++bad >= 4) { log(`browser ${w} gives up`); return false; }
      await refresh(); if (done.has(j)) break;
    }
    busy.delete(j);
  }
  return true;
}

log(`machine ${M} of ${N}: ${os.cpus()[0].model} × ${os.cpus().length}, ${WORKERS} browsers, ${BIGS} pieces of ${PIECE} frames + ${K - BIGS} of ${SMALL}`);
await refresh();   // a re-run finds the pieces that are already there
const end = code => { log(`${delivered} pieces, ${frames} frames, ${((Date.now() - T0) / 1000 / Math.max(1, frames)).toFixed(2)} s per frame for the whole machine, cores ${busyCores()}% busy, browsers at work ${Math.round(working / WORKERS / ((Date.now() - T0) / 1000) * 100)}% of the time`); closeServer(); process.exit(code); };
// the film can be complete while a browser here is still busy (a late piece finished elsewhere): stop at once
let quiet = 0; setInterval(async () => { if (quiet++ % 4 && done.size < K * .8) return; try { await refresh(); if (finished()) end(0); } catch {} }, POLL);
const ok = await Promise.all([...Array(WORKERS).keys()].map(async w => { await sleep(w * 400); return worker(w); }));
await refresh(); end(finished() ? 0 : ok.some(x => x) ? 0 : 1);
