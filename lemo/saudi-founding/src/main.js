// «قصة تأسيس المملكة العربية السعودية» — Paper-cut Lightbox (Lemo-Opuscar style) for AL_video.
// One timeline (timing.json from prep_voice.py) drives the picture, the subtitles (window.SUBS) and the sound events (window.EV).
// The page is a pure function of t: window.render(t). Query: ?ssaa=N (default 2), ?dof=N (taps, default 64), ?from=a&to=b, ?nosub=1
import * as THREE from 'three';
import { Pipe } from './post.js';
import { dispose } from './stage.js';
import { ss, seg, clamp } from './lib.js';
import { PLAN, soundEvents } from './plan.js';

const Q = new URLSearchParams(location.search), SSAA = +(Q.get('ssaa') || 2);
const W = innerWidth, H = innerHeight;
const TM = await (await fetch('timing.json')).json();
const SC = Object.fromEntries(TM.scenes.map(s => [s.id, s]));
const CH = Object.fromEntries(TM.chapters.map(c => [c.id, c]));
const FROM = Q.has('from') ? +Q.get('from') : 0, TO = Q.has('to') ? +Q.get('to') : TM.dur;
window.DUR = +(TO - FROM).toFixed(3);

// —— the shot plan: [builder, start ('scene id' | 'ch:<chapter>'), transition, extra] → absolute times ——
const startOf = k => k.startsWith('ch:') ? CH[k.slice(3)].t0 : k === '0' ? 0 : SC[k].t0 - .45;
const plan = PLAN.map(([build, key, tr, extra]) => ({ build, key, start: startOf(key), tr: tr || 'dissolve', extra: extra || {} }));
plan.sort((a, b) => a.start - b.start);
plan.forEach((p, i) => { p.end = i + 1 < plan.length ? plan[i + 1].start : TM.dur; p.in = p.tr === 'cut' ? 0 : p.tr === 'slow' ? 1.6 : 1.0; });

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(SSAA * W / 1920); renderer.setSize(1920, 1080, false);
canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const pipe = new Pipe(renderer, 1920, 1080, SSAA * W / 1920, +(Q.get('dof') || 64));
await Promise.all([document.fonts.load('700 40px Cairo', 'الدرعية'), document.fonts.load('700 40px Kufi', 'الدرعية'), document.fonts.load('700 40px Amiri', 'الدرعية'), document.fonts.load('700 40px Cairo', '1727')]);

const E0 = { SC, CH, TM };
const live = new Map();
function get(i) { if (!live.has(i)) { const p = plan[i]; live.set(i, p.build({ ...E0, T0: p.start, T1: p.end, dur: p.end - p.start, ...p.extra })); } return live.get(i); }
function gc(keep) { for (const [i, s] of live) if (!keep.includes(i)) { dispose(s.S.scene); live.delete(i); } }
function draw(i, t, target) { const s = get(i); s.update(t); pipe.shot(s.S.scene, s.S.cam, s.post(t), target); return s.grade ? s.grade(t) : {}; }

// —— subtitles: cues from the word timings, split at punctuation, ≤ 46 characters, never two lines ——
const SUBS = [];
for (const s of TM.scenes) {
  let cur = [], len = 0;
  const flush = () => { if (!cur.length) return; SUBS.push({ t0: cur[0].t0, t1: cur[cur.length - 1].t1, text: cur.map(w => w.w).join(' ') }); cur = []; len = 0; };
  s.words.forEach((w, k) => {
    const next = s.words[k + 1];
    if (len + w.w.length > 46) flush();
    cur.push(w); len += w.w.length + 1;
    if (/[.،؛:؟!…]$/.test(w.w) && len > 18 && next) flush();
  });
  flush();
}
// hold each cue a little, never into the next
SUBS.forEach((c, i) => { const nx = SUBS[i + 1]; c.t1 = Math.min(nx ? nx.t0 - .05 : c.t1 + .8, Math.max(c.t1 + .35, c.t0 + 1.5)); });
window.SUBS = SUBS.map(c => ({ t0: +(c.t0 - FROM).toFixed(3), t1: +(c.t1 - FROM).toFixed(3), text: c.text.replace(/[.،]$/, '') }));
window.EV = soundEvents({ SC, CH, TM, plan }).filter(e => e.t >= FROM && e.t <= TO).map(e => ({ ...e, t: +(e.t - FROM).toFixed(3) }));

const sub = document.getElementById('sub'), ar = sub.querySelector('.ar');
const sk = H / 1080; ar.style.fontSize = Math.round(40 * sk) + 'px'; sub.style.bottom = Math.round(58 * sk) + 'px';
function R(t) {
  let i = plan.findIndex(p => t >= p.start && t < p.end); if (i < 0) i = plan.length - 1;
  const p = plan[i], tl = t - p.start;
  let g, mixB = 0;
  if (i > 0 && p.in > 0 && tl < p.in) { draw(i - 1, t, pipe.rtA); g = draw(i, t, pipe.rtB); mixB = ss(tl / p.in); gc([i - 1, i]); }
  else { g = draw(i, t, pipe.rtA); gc([i]); }
  const fin = 1 - ss(seg(t, TM.dur - 1.6, TM.dur - .1));
  pipe.final({ ...g, mixB, fade: (g.fade ?? 1) * ss(clamp(t / 1.2)) * fin });
  let c = null, a = 0;
  for (const q of SUBS) if (t > q.t0 - .1 && t < q.t1) { c = q; a = Math.min(ss(seg(t, q.t0 - .1, q.t0 + .1)), 1 - ss(seg(t, q.t1 - .2, q.t1))); }
  ar.textContent = c ? c.text.replace(/[.،]$/, '') : ''; sub.style.opacity = Q.has('nosub') ? 0 : a;
}
window.render = t => R(FROM + t);
window.PLAN_TIMES = plan.map(p => [p.key, +p.start.toFixed(2), p.build.name]);
window.READY = true;
