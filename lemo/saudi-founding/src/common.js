// Shared helpers for the shots: a stage with a colour ladder, paper layers, glow switches, movers (riders, camels), titles.
import * as THREE from 'three';
import { sheet, skyPanel, moon, setMoon, text as ptext, burst } from './paper.js';
import { stage, aim } from './stage.js';
import { clamp, lerp, seg, ss, eio, eo, track, mulberry, vnoise } from './lib.js';
import { PAPER } from './motifs.js';

export const BASE = new THREE.Color(PAPER).r;
export const tint = (m, hex, k = 1) => { m.material.color.set(hex).multiplyScalar(k / BASE); return m; };
export const glowOn = (m, k) => { m.material.userData.u.uGlowLit.value = k; };
export const transK = (m, k) => { m.material.userData.u.uTrans.value = k; };

// timing helpers bound to the film timeline: E.T = {sc: id → {t0,t1,words}}
export function cues(E) {
  const SC = E.SC;
  const at = id => SC[id] ? SC[id].t0 : 0;
  const end = id => SC[id] ? SC[id].t1 : 0;
  // time the word containing `w` is spoken in scene id (first match; n = which match), or the scene start
  const word = (id, w, n = 0) => { const s = SC[id]; if (!s) return 0; const m = s.words.filter(q => q.w.replace(/[^\u0600-\u06FF0-9]/g, '').includes(w)); return (m[n] || m[0] || { t0: s.t0 }).t0; };
  return { at, end, word };
}

// a stage with a ladder: { sky: [[0,'#top'],[1,'#bottom']] or stops, stars, light, lightR, lightCol, key, amb, floor, ambCol }
export function mk(o = {}) {
  const S = stage({ light: o.light || [0, .02, -.12], lightR: o.lightR ?? .16, lightCol: o.lightCol || '#ffd9a0', key: o.key ?? 1.4, keyCol: o.keyCol, amb: o.amb ?? .35, ambCol: o.ambCol, floor: o.floor ?? .25, keyPos: o.keyPos, keyTarget: o.keyTarget, bg: o.bg });
  if (o.sky) S.sky = S.add(skyPanel({ w: o.skyW ?? 1.1, h: o.skyH ?? .6, z: o.skyZ ?? -.15, y: o.skyY ?? .05, stops: o.sky, stars: o.stars || 0, seed: o.seed || 5, starMinY: o.starMinY ?? -.05, gain: o.skyGain ?? 1, extra: o.skyExtra }));
  return S;
}
// one paper layer, tinted. o: sheet options + col, k (tint gain)
export function L(S, o) { const m = S.add(sheet({ U: S.U, ...o })); tint(m, o.col || '#888', o.k ?? 1); if (o.glowDraw && o.lit === false) glowOn(m, 0); return m; }

// windows that glow by themselves: opaque little panes (dark when off) on their own sheet, so they can switch on alone
export function glowSheet(S, wins, o) {
  const pad = x => windowsGlowRects(x, wins);
  return L(S, { w: o.w, h: o.h, z: o.z, x: o.x || 0, y: o.y || 0, col: o.off || '#140c06', trans: 0, shadow: false, recv: false, glow: o.glow ?? 2.4, glowCol: o.glowCol || '#ffc46a', ppm: o.ppm ?? 3000, glowRes: 1, draw: x => { x.fillStyle = PAPER; pad(x); }, glowDraw: x => { x.fillStyle = '#fff'; pad(x); } });
}
function windowsGlowRects(x, wins) { for (const [a, b, w, h] of wins) x.fillRect(a, b, w, h); }
// a mover: a set of pose sheets (step 0/1) that slide along a path; only the current pose is visible
export function mover(S, o) {
  const poses = [0, 1].map(p => L(S, { ...o, draw: x => { x.fillStyle = PAPER; o.draw(x, p); }, ax: o.ax ?? 0, ay: o.ay ?? 0 }));
  return {
    poses,
    set(px, py, t, rate = 2.2, vis = 1) { const p = Math.floor(t * rate) % 2; poses.forEach((m, i) => { m.visible = vis > .02 && i === p; m.position.x = px; m.position.y = py + (p ? .0004 : 0); }); },
    hide() { poses.forEach(m => { m.visible = false; }); },
  };
}

// camera keys: [[t, [px,py,pz, tx,ty,tz]], ...] with monotone interpolation
export function camTrack(keys) { const f = track(keys); return (S, t, o) => aim(S.cam, f(t), t, o); }

// a soft additive glow disc (a lamp, a fire, a window halo)
export function glowDisc(S, r, col = '#ffc070') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(col) }));
  m.renderOrder = 5; m.userData.col = new THREE.Color(col); m.userData.set = k => m.material.color.copy(m.userData.col).multiplyScalar(k); S.scene.add(m); return m;
}

// paper text strip: a cream card with dark ink, revealed from its right edge (Arabic reads right to left)
export function plaque(S, o) {
  const w = o.w, h = o.h;
  const m = L(S, { w, h, z: o.z ?? -.02, x: o.x ?? 0, y: o.y ?? 0, ax: w / 2, ay: 0, trans: o.trans ?? .35, col: o.col || '#e9dcc0', shadow: o.shadow ?? true, recv: false, ppm: o.ppm ?? 6000,
    draw: x => {
      x.fillStyle = PAPER; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, h * .08); x.fill();
      x.save(); x.globalCompositeOperation = 'destination-out';
      if (o.border !== false) { x.lineWidth = h * .025; x.strokeStyle = '#000'; x.beginPath(); x.roundRect(-w / 2 + h * .08, -h / 2 + h * .08, w - h * .16, h - h * .16, h * .05); x.stroke(); }
      x.restore();
      // ink (darker paper laid on top): drawn as a darker fill so it reads as printed card
      x.direction = 'rtl'; for (const ln of o.lines) ptext(x, ln.s, ln.x ?? 0, ln.y ?? 0, ln.size, ln.font || 'Kufi', { weight: 700, fill: ln.ink || '#2a2018' });
    } });
  m.scale.x = 0;
  return { m, set(k) { m.scale.x = Math.max(.0001, k); m.visible = k > .001; } };
}

// standard lens / grade for the film
export const POST = (focus, aper = 7, maxCoc = 8, bloom = .32) => ({ focus, aper, maxCoc, bloom: { strength: bloom, radius: .5, threshold: 1.1 } });
export { clamp, lerp, seg, ss, eio, eo, mulberry, vnoise, aim, moon, setMoon, burst };
