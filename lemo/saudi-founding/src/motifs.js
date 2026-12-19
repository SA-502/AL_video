// Paper motifs of Najd and the peninsula, drawn in metre space (y up) on a sheet's canvas.
// Every function fills with the current fillStyle; holes are cut with cut(). Deterministic: seeds only, no Math.random.
import { mulberry, TAU, lerp, clamp } from './lib.js';

export const PAPER = '#9a9a9a';
export const cut = (x, fn) => { x.save(); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; x.strokeStyle = '#000'; fn(); x.restore(); };
export const poly = (x, pts, fill = true) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); if (fill) x.fill(); };

// —— ground lines ——
// a strip of ground from x0 to x1: top edge y = f(u), filled down to `bottom`
export function band(x, x0, x1, f, bottom = -.4, step = .002) { x.beginPath(); x.moveTo(x0, bottom); for (let u = x0; u <= x1 + 1e-6; u += step) x.lineTo(u, f(u)); x.lineTo(x1, bottom); x.closePath(); x.fill(); }
// smooth dune line: sum of soft humps [cx, h, w]
export const humps = (list, base = 0, ripple = 0, seed = 1) => u => { let y = base; for (const [cx, h, w] of list) { const d = (u - cx) / w; y += h * Math.exp(-d * d * 2.2) * (d < 0 ? 1 : 1 - .25 * Math.min(1, d)); } return y + ripple * Math.sin(u * 190 + seed) * Math.sin(u * 37 + seed * 2); };
// Najd escarpment (Tuwaiq): flat plateau tops at a few heights, steep faces with a talus slope under each
export function escarp(x, x0, x1, base, top, seed = 4, o = {}) {
  const R = mulberry(seed); x.beginPath(); x.moveTo(x0, base - .4);
  let u = x0, y = base + top * (.4 + R() * .6); x.lineTo(u, y);
  while (u < x1) {
    const run = .04 + R() * .12, end = Math.min(x1, u + run);
    for (let v = u; v < end; v += .004) x.lineTo(v, y + .0012 * Math.sin(v * 140 + seed) * R());
    u = end; if (u >= x1) break;
    const ny = base + top * (.2 + R() * .8), down = ny < y, face = .003 + R() * .004, tal = .012 + R() * .02;
    if (down) { x.lineTo(u + face, y - (y - ny) * .55); x.quadraticCurveTo(u + face + tal * .3, ny + .001, u + face + tal, ny); u += face + tal; }
    else { x.quadraticCurveTo(u + tal * .7, y + .001, u + tal, y + (ny - y) * .45); x.lineTo(u + tal + face, ny); u += tal + face; }
    y = ny;
  }
  x.lineTo(x1, y); x.lineTo(x1, base - .4); x.closePath(); x.fill();
}
// jagged granite mountains (Ha'il's Aja, Hijaz): rounded granite domes and broken shoulders, boulders on the slopes
export function crags(x, x0, x1, base, h, seed = 7, o = {}) {
  const R = mulberry(seed), pts = []; let u = x0;
  while (u <= x1) {
    const w = (o.w ?? .03) * (.7 + R() * .9), pk = h * (.3 + R() * .7), N = 14;
    for (let i = 0; i <= N; i++) { const f = i / N, dome = Math.pow(Math.sin(f * Math.PI), .7 + R() * .2); pts.push([u + f * w, base + pk * dome * (.86 + .14 * R()) + (f > .2 && f < .4 ? pk * .08 : 0)]); }
    u += w * (.75 + R() * .15);
  }
  x.beginPath(); x.moveTo(x0, base - .4); for (const [a1, b1] of pts) x.lineTo(a1, b1); x.lineTo(x1, base - .4); x.closePath(); x.fill();
  for (let i = 0; i < (x1 - x0) * 260; i++) { const bx = x0 + R() * (x1 - x0); x.beginPath(); x.ellipse(bx, base + R() * h * .2, .002 + R() * .004, .0015 + R() * .003, R(), 0, TAU); x.fill(); }
  cut(x, () => { x.lineWidth = .0006; for (let i = 0; i < (x1 - x0) * 30; i++) { const cx = x0 + R() * (x1 - x0), cy = base + R() * h * .7; x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo(cx + .004, cy - .006, cx + .002, cy - .014); x.stroke(); } });
}

// —— Najdi architecture ——
// a row of triangular crenellations (sharafat) along the top edge [x0,x1] at height y
export function crenel(x, x0, x1, y, s = .0022) { const n = Math.max(1, Math.round((x1 - x0) / (s * 1.25))); const w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * w; poly(x, [[a + w * .1, y - .0002], [a + w * .5, y + s * 1.05], [a + w * .9, y - .0002]]); } }
// rows of small triangular vents (cut) on a wall face
export function vents(x, x0, x1, y, s = .0014, gap = 2.4) { cut(x, () => { for (let a = x0 + s; a < x1 - s; a += s * gap) poly(x, [[a - s * .45, y], [a, y + s * .9], [a + s * .45, y]]); }); }
// tapering mud tower (Diriyah / Masmak): batter on both sides, crenellations, vent rows; round: a slightly rounded top shoulder
export function tower(x, cx, base, w, h, o = {}) {
  const tw = w * (o.taper ?? .82);
  poly(x, [[cx - w / 2, base - .02], [cx - w / 2, base], [cx - tw / 2, base + h], [cx + tw / 2, base + h], [cx + w / 2, base], [cx + w / 2, base - .02]]);
  crenel(x, cx - tw / 2, cx + tw / 2, base + h, o.cs ?? w * .09);
  if (o.vents !== false) { vents(x, cx - tw * .38, cx + tw * .38, base + h * .86, w * .045); if (h > w * 1.6) vents(x, cx - tw * .36, cx + tw * .36, base + h * .55, w * .04); }
  if (o.band) cut(x, () => { x.fillRect(cx - tw / 2, base + h * .78, tw, h * .012); });
}
// a mud house block with a crenellated parapet; returns the window rectangles (for a glow map)
export function house(x, cx, base, w, h, o = {}) {
  x.fillRect(cx - w / 2, base - .02, w, h + .02);
  crenel(x, cx - w / 2, cx + w / 2, base + h, o.cs ?? Math.min(.0024, w * .08));
  const wins = [];
  const R = mulberry(o.seed ?? Math.round(cx * 1000));
  const rows = o.rows ?? (h > .03 ? 2 : 1), cols = o.cols ?? Math.max(1, Math.round(w / .012));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (R() < (o.skip ?? .35)) continue;
    const ww = Math.min(.0028, w / cols * .35), wh = ww * 1.5;
    const wx = cx - w / 2 + (c + .5) * w / cols - ww / 2, wy = base + h * (r + .55) / (rows + .4);
    wins.push([wx, wy, ww, wh]);
  }
  if (o.vents !== false) vents(x, cx - w * .42, cx + w * .42, base + h * .9, Math.min(.0012, w * .03));
  if (o.door) { const dw = Math.min(.005, w * .18); cut(x, () => { x.beginPath(); x.moveTo(cx - dw / 2, base); x.lineTo(cx - dw / 2, base + dw * 1.5); x.lineTo(cx, base + dw * 1.9); x.lineTo(cx + dw / 2, base + dw * 1.5); x.lineTo(cx + dw / 2, base); x.fill(); }); }
  return wins;
}
export function windowsHoles(x, wins) { cut(x, () => { for (const [a, b, w, h] of wins) x.fillRect(a, b, w, h); }); }
export function windowsGlow(x, wins, col = '#fff') { x.fillStyle = col; for (const [a, b, w, h] of wins) x.fillRect(a - w * .2, b - h * .15, w * 1.4, h * 1.3); }
// a whole mud town on a ridge: houses, towers, a wall; returns windows
export function town(x, x0, x1, base, o = {}) {
  const R = mulberry(o.seed ?? 3), wins = [];
  const s = o.scale ?? 1;
  if (o.wall !== false) { x.fillRect(x0, base - .02, x1 - x0, (o.wallH ?? .012) * s + .02); crenel(x, x0, x1, base + (o.wallH ?? .012) * s, .0016 * s); }
  let u = x0 + .004 * s;
  while (u < x1 - .006 * s) {
    const w = (.01 + R() * .016) * s, h = (.012 + R() * .022) * s * (o.tall ?? 1);
    if (R() < (o.towers ?? .22)) tower(x, u + w * .35, base, w * .6, h * 1.5, { cs: .0016 * s });
    else wins.push(...house(x, u + w / 2, base + (o.wall !== false ? .002 : 0), w, h, { seed: Math.round(u * 997 + (o.seed ?? 3)), cs: .0018 * s, skip: o.skip ?? .3 }));
    u += w * (.75 + R() * .25);
  }
  return wins;
}

// —— palms ——
export function palm(x, cx, base, h, o = {}) {
  const R = mulberry(o.seed ?? Math.round(cx * 1e4 + 7)), lean = o.lean ?? (R() - .5) * .25, tw = h * .045;
  const top = [cx + Math.sin(lean) * h, base + Math.cos(lean) * h];
  // trunk: curved, with notched leaf-base scars cut along it
  x.beginPath(); const N = 24;
  for (let i = 0; i <= N; i++) { const t = i / N, bend = Math.sin(t * Math.PI) * h * .04 * Math.sign(lean || 1); const px = lerp(cx, top[0], t) + bend, py = lerp(base, top[1], t); const w = lerp(tw, tw * .7, t); i ? x.lineTo(px - w, py) : x.moveTo(px - w, py); }
  for (let i = N; i >= 0; i--) { const t = i / N, bend = Math.sin(t * Math.PI) * h * .04 * Math.sign(lean || 1); const px = lerp(cx, top[0], t) + bend, py = lerp(base, top[1], t); const w = lerp(tw, tw * .7, t); x.lineTo(px + w, py); }
  x.closePath(); x.fill();
  if (o.scars !== false && h > .03) cut(x, () => { x.lineWidth = tw * .35; for (let t = .1; t < .92; t += .07) { const px = lerp(cx, top[0], t) + Math.sin(t * Math.PI) * h * .04 * Math.sign(lean || 1), py = lerp(base, top[1], t); x.beginPath(); x.moveTo(px - tw * .8, py); x.lineTo(px, py + tw * .5); x.stroke(); } });
  // fronds: long arcs drooping, each a narrow leaf strip with cut pinnae notches
  const nf = o.fronds ?? 11;
  for (let k = 0; k < nf; k++) {
    const a = (k / (nf - 1)) * Math.PI * 1.15 - .08 + (R() - .5) * .18, L = h * (.42 + R() * .2), droop = .55 + R() * .35;
    const dir = [Math.cos(a), Math.sin(a)];
    x.beginPath(); const M = 18; const pts = [];
    for (let i = 0; i <= M; i++) { const t = i / M; const px = top[0] + dir[0] * L * t, py = top[1] + dir[1] * L * t * (1 - droop * t) - L * droop * .35 * t * t; pts.push([px, py, t]); }
    const wd = L * .06;
    pts.forEach(([px, py, t], i) => { const w = wd * Math.sin(Math.min(1, t * 1.6 + .05) * Math.PI) * (1 - t * .5); i ? x.lineTo(px, py + w) : x.moveTo(px, py + w); });
    for (let i = pts.length - 1; i >= 0; i--) { const [px, py, t] = pts[i]; const w = wd * Math.sin(Math.min(1, t * 1.6 + .05) * Math.PI) * (1 - t * .5); x.lineTo(px, py - w * .6); }
    x.closePath(); x.fill();
    if (h > .035) cut(x, () => { x.lineWidth = wd * .18; for (let i = 3; i < M; i += 2) { const [px, py] = pts[i]; x.beginPath(); x.moveTo(px, py - wd * .6); x.lineTo(px + dir[0] * wd * .5, py + wd * .2); x.stroke(); } });
  }
  // a date cluster or two
  if (o.dates) { x.beginPath(); x.arc(top[0] + h * .03, top[1] - h * .06, h * .025, 0, TAU); x.fill(); }
}
export function palms(x, x0, x1, base, h, o = {}) { const R = mulberry(o.seed ?? 9); for (let u = x0 + R() * (o.gap ?? .02); u < x1; u += (o.gap ?? .02) * (.5 + R())) palm(x, u, base + (o.jit ?? 0) * (R() - .5), h * (.65 + R() * .5), { seed: Math.round(u * 1e4) + (o.seed ?? 9), fronds: o.fronds }); }

// —— people and animals (silhouettes, no faces) ——
// a camel, facing +x (flip: facing -x). pose 0/1 = the two walking steps
export function camel(x, cx, base, s, o = {}) {
  x.save(); x.translate(cx, base); x.scale((o.flip ? -1 : 1) * s, s);
  const p = o.pose ?? 0, L = (a, b, c, d) => { x.beginPath(); x.moveTo(a, .55); x.lineTo(b, 0); x.lineTo(b + .04, 0); x.lineTo(c, .55); x.closePath(); x.fill(); };
  // legs (body frame: length ~1.1, hump top at ~1.2)
  const sw = p ? .07 : -.07;
  L(-.38, -.42 + sw, -.28, 0); L(-.22, -.26 - sw, -.14, 0); L(.2, .18 + sw, .3, 0); L(.34, .36 - sw, .42, 0);
  // body + hump + neck + head
  x.beginPath(); x.moveTo(-.48, .62); x.quadraticCurveTo(-.5, .85, -.3, .9); x.quadraticCurveTo(-.08, 1.22, .14, .92); x.quadraticCurveTo(.3, .86, .4, .78);
  x.quadraticCurveTo(.55, .78, .6, .95); x.quadraticCurveTo(.66, 1.15, .74, 1.2); x.lineTo(.86, 1.17); x.lineTo(.9, 1.1); x.lineTo(.78, 1.08); x.quadraticCurveTo(.7, .9, .66, .76);
  x.quadraticCurveTo(.58, .56, .42, .52); x.lineTo(-.4, .52); x.quadraticCurveTo(-.52, .52, -.48, .62); x.fill();
  x.beginPath(); x.moveTo(-.48, .75); x.quadraticCurveTo(-.58, .7, -.56, .5); x.lineTo(-.54, .5); x.quadraticCurveTo(-.55, .66, -.47, .7); x.fill();   // tail
  if (o.load) { x.fillRect(-.36, .9, .5, .14); x.beginPath(); x.arc(-.11, 1.05, .1, Math.PI, 0); x.fill(); }
  if (o.rider) rider(x, -.06, 1.05, .9, { spear: o.spear, flag: o.flag, sitting: true });
  x.restore();
}
// a horse, facing +x; pose 0/1
export function horse(x, cx, base, s, o = {}) {
  x.save(); x.translate(cx, base); x.scale((o.flip ? -1 : 1) * s, s);
  const p = o.pose ?? 0, sw = p ? .09 : -.09;
  const leg = (a, b) => { x.beginPath(); x.moveTo(a - .03, .5); x.lineTo(b - .02, 0); x.lineTo(b + .03, 0); x.lineTo(a + .03, .5); x.closePath(); x.fill(); };
  leg(-.3, -.36 + sw); leg(-.2, -.16 - sw); leg(.26, .3 + sw); leg(.36, .34 - sw);
  x.beginPath(); x.moveTo(-.4, .55); x.quadraticCurveTo(-.42, .8, -.25, .82); x.lineTo(.28, .84); x.quadraticCurveTo(.4, .9, .48, 1.08); x.lineTo(.58, 1.18); x.lineTo(.6, 1.12); x.lineTo(.72, 1.0); x.lineTo(.68, .95); x.lineTo(.56, 1.0);
  x.quadraticCurveTo(.48, .78, .4, .6); x.quadraticCurveTo(.34, .48, .2, .48); x.lineTo(-.3, .48); x.closePath(); x.fill();
  x.beginPath(); x.moveTo(-.4, .78); x.quadraticCurveTo(-.58, .7, -.56, .36); x.lineTo(-.5, .36); x.quadraticCurveTo(-.5, .62, -.38, .66); x.fill();   // tail
  if (o.rider) rider(x, 0, .84, .82, { spear: o.spear, flag: o.flag, sitting: true });
  x.restore();
}
// a robed figure (thobe, shemagh, bisht outline). Local units: height 1. sitting = on a mount
export function rider(x, cx, base, s, o = {}) {
  x.save(); x.translate(cx, base); x.scale(s, s);
  if (o.sitting) { poly(x, [[-.16, 0], [-.2, .2], [-.12, .52], [.12, .52], [.2, .2], [.18, 0]]); x.beginPath(); x.moveTo(.05, .1); x.lineTo(.12, -.28); x.lineTo(.18, -.28); x.lineTo(.14, .1); x.fill(); }
  else { poly(x, [[-.2, 0], [-.16, .5], [-.14, .78], [.14, .78], [.16, .5], [.2, 0]]); }
  const y0 = o.sitting ? .52 : .78;
  x.beginPath(); x.arc(0, y0 + .12, .1, 0, TAU); x.fill();                                         // head
  poly(x, [[-.12, y0 + .14], [-.15, y0 - .06], [-.1, y0 - .1], [.0, y0 + .2], [.1, y0 - .1], [.15, y0 - .06], [.12, y0 + .14], [0, y0 + .25]]);   // shemagh falling on the shoulders
  x.fillRect(-.11, y0 + .19, .22, .03);                                                         // iqal
  if (o.spear) { x.save(); x.lineWidth = .025; x.strokeStyle = x.fillStyle; x.beginPath(); x.moveTo(.2, y0 - .4); x.lineTo(.36, y0 + .8); x.stroke(); poly(x, [[.34, y0 + .78], [.38, y0 + .95], [.4, y0 + .77]]); x.restore(); }
  if (o.flag) { x.save(); x.lineWidth = .02; x.strokeStyle = x.fillStyle; x.beginPath(); x.moveTo(-.2, y0 - .3); x.lineTo(-.2, y0 + 1.0); x.stroke(); poly(x, [[-.2, y0 + 1.0], [-.62, y0 + .93], [-.58, y0 + .8], [-.2, y0 + .75]]); x.restore(); }
  x.restore();
}
export function seated(x, cx, base, s, o = {}) {   // a man seated cross-legged on the floor, facing ±x
  x.save(); x.translate(cx, base); x.scale((o.flip ? -1 : 1) * s, s);
  x.beginPath(); x.ellipse(0, .06, .32, .08, 0, 0, TAU); x.fill();
  poly(x, [[-.18, .06], [-.15, .45], [-.1, .55], [.1, .55], [.15, .4], [.2, .06]]);
  x.beginPath(); x.arc(.02, .66, .1, 0, TAU); x.fill();
  poly(x, [[-.1, .68], [-.13, .5], [-.06, .48], [.03, .76], [.12, .52], [.14, .6], [.11, .7], [.02, .79]]);
  x.fillRect(-.08, .74, .2, .025);
  x.restore();
}
// coffee pot (dallah)
export function dallah(x, cx, base, s) {
  x.save(); x.translate(cx, base); x.scale(s, s);
  x.beginPath(); x.moveTo(-.25, 0); x.quadraticCurveTo(-.32, .3, -.18, .42); x.lineTo(-.1, .62); x.quadraticCurveTo(-.14, .7, -.06, .74); x.lineTo(0, .9); x.lineTo(.06, .74);
  x.quadraticCurveTo(.14, .7, .1, .62); x.lineTo(.18, .42); x.quadraticCurveTo(.32, .3, .25, 0); x.closePath(); x.fill();
  x.beginPath(); x.moveTo(.16, .38); x.quadraticCurveTo(.4, .5, .5, .78); x.lineTo(.46, .8); x.quadraticCurveTo(.34, .56, .18, .46); x.fill();   // spout
  x.lineWidth = .05; x.strokeStyle = x.fillStyle; x.beginPath(); x.moveTo(-.2, .36); x.quadraticCurveTo(-.48, .4, -.36, .1); x.stroke();          // handle
  x.restore();
}
// a cannon on its carriage, facing +x
export function cannon(x, cx, base, s, o = {}) {
  x.save(); x.translate(cx, base); x.scale((o.flip ? -1 : 1) * s, s);
  x.beginPath(); x.arc(-.1, .18, .18, 0, TAU); x.fill(); cut(x, () => { x.beginPath(); x.arc(-.1, .18, .12, 0, TAU); x.fill(); }); x.beginPath(); x.arc(-.1, .18, .04, 0, TAU); x.fill();
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; x.save(); x.translate(-.1, .18); x.rotate(a); x.fillRect(-.012, 0, .024, .14); x.restore(); }
  poly(x, [[-.45, .02], [-.4, .1], [.1, .3], [.12, .24], [-.35, 0]]);
  x.save(); x.translate(-.05, .28); x.rotate(.18); poly(x, [[-.25, -.07], [.6, -.045], [.62, -.06], [.66, -.06], [.66, .06], [.62, .06], [.6, .045], [-.25, .08], [-.3, .04], [-.3, -.04]]); x.restore();
  x.restore();
}
// a column of marching soldiers (tiny silhouettes with muskets), facing +x
export function column(x, x0, x1, base, s, o = {}) {
  const R = mulberry(o.seed ?? 5);
  for (let u = x0, i = 0; u < x1; u += s * (.6 + R() * .3), i++) {
    x.save(); x.translate(u, base + (R() - .5) * s * .05); x.scale(s, s);
    poly(x, [[-.1, 0], [-.07, .55], [.07, .55], [.1, 0]]); x.beginPath(); x.arc(0, .65, .08, 0, TAU); x.fill(); poly(x, [[-.09, .7], [-.06, .82], [.06, .82], [.09, .7]]);
    x.save(); x.lineWidth = .025; x.strokeStyle = x.fillStyle; x.beginPath(); x.moveTo(.06, .25); x.lineTo(.1, .85); x.stroke();
    if (i % 7 === 3) { x.lineWidth = .02; x.beginPath(); x.moveTo(-.08, .2); x.lineTo(-.08, 1.4); x.stroke(); poly(x, [[-.08, 1.4], [-.45, 1.32], [-.42, 1.18], [-.08, 1.12]]); }
    x.restore();
    x.restore();
  }
}
// a dhow (boom) with a lateen sail, facing +x
export function dhow(x, cx, base, s, o = {}) {
  x.save(); x.translate(cx, base); x.scale((o.flip ? -1 : 1) * s, s);
  x.beginPath(); x.moveTo(-.55, .14); x.quadraticCurveTo(-.5, -.04, -.1, -.06); x.lineTo(.45, -.04); x.quadraticCurveTo(.62, .02, .72, .22); x.lineTo(.6, .16); x.lineTo(-.4, .16); x.lineTo(-.6, .26); x.closePath(); x.fill();
  x.fillRect(-.02, .14, .025, .9);
  x.beginPath(); x.moveTo(-.4, .3); x.lineTo(.55, 1.05); x.quadraticCurveTo(.3, .6, .02, .22); x.closePath(); x.fill();
  if (o.sail2) { x.fillRect(-.36, .14, .02, .5); x.beginPath(); x.moveTo(-.5, .3); x.lineTo(-.12, .66); x.quadraticCurveTo(-.2, .4, -.34, .22); x.closePath(); x.fill(); }
  x.restore();
}
// tents (bayt al-sha'r): low black tents with poles
export function tent(x, cx, base, w, h) {   // a long low black tent: sloping sides, a sagging roof between three poles, guy ropes
  x.beginPath(); x.moveTo(cx - w * .62, base); x.lineTo(cx - w * .42, base + h * .75); for (const [a, b] of [[-.25, .62], [-.08, 1], [.08, .7], [.25, 1], [.42, .75]]) x.quadraticCurveTo(cx + (a - .08) * w, base + h * (b - .15), cx + a * w, base + h * b); x.lineTo(cx + w * .62, base); x.closePath(); x.fill();
  x.save(); x.lineWidth = h * .04; x.strokeStyle = x.fillStyle; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * w * .42, base + h * .75); x.lineTo(cx + s * w * .8, base); x.stroke(); } x.restore();
  cut(x, () => x.fillRect(cx - w * .3, base, w * .5, h * .42)); }

// —— the Masmak fort (Riyadh): a broad block, four round tapering corner towers, a tall square watch tower, the gate ——
export function masmak(x, cx, base, s, o = {}) {
  x.save(); x.translate(cx, base); x.scale(s, s);
  const W = 1.0, H = .34;
  x.fillRect(-W / 2, -.05, W, H + .05); crenel(x, -W / 2, W / 2, H, .025);
  for (const [tx, th, tw] of [[-W / 2, .5, .14], [W / 2, .5, .14], [-W / 2 + .3, .44, .12], [W / 2 - .22, .46, .12]]) tower(x, tx, 0, tw, th, { taper: .78, cs: .022 });
  tower(x, .06, 0, .16, .72, { taper: .9, cs: .022 });   // the tall square watch tower
  vents(x, -W / 2 + .05, W / 2 - .05, H * .8, .018);
  const wins = [[-.3, .2, .016, .03], [-.18, .22, .016, .03], [.2, .22, .016, .03], [.32, .2, .016, .03], [.03, .56, .02, .035], [.1, .56, .02, .035]];
  // the gate: a tall wooden door in an arched frame, with the small wicket opening (khokha)
  const gw = .09, gh = .17;
  if (o.gate !== false) cut(x, () => { x.beginPath(); x.moveTo(-.16 - gw / 2, 0); x.lineTo(-.16 - gw / 2, gh); x.lineTo(-.16, gh + .03); x.lineTo(-.16 + gw / 2, gh); x.lineTo(-.16 + gw / 2, 0); x.fill(); });
  x.restore();
  return { wins: wins.map(([a, b, w, h]) => [cx + a * s, base + b * s, w * s, h * s]), gate: [cx - .16 * s, base, gw * s, gh * s] };
}

// —— sky things ——
export function stars(x, w, h, n, seed = 5, minY = -1) { const R = mulberry(seed); for (let i = 0; i < n; i++) { const px = (R() - .5) * w, py = (R() - .5) * h, r = .0002 + R() * R() * .0007; if (py < minY) continue; x.fillStyle = `rgba(255,246,220,${.3 + R() * .6})`; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); } }
export function crescent(x, cx, cy, r, phase = .62, rot = -.5) { x.save(); x.translate(cx, cy); x.rotate(rot); x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); cut(x, () => { x.beginPath(); x.arc(r * phase, r * .05, r * .92, 0, TAU); x.fill(); }); x.restore(); }

// —— the map of the peninsula (lon/lat → metres around a centre) ——
// coarse outlines, good enough for a paper map; KSA is the land of the story, its neighbours are the rest of the peninsula
export const KSA = [[34.95, 29.36], [36.07, 29.19], [36.5, 29.5], [37.5, 30.0], [38.0, 30.5], [37.0, 31.5], [38.0, 31.9], [39.0, 32.15], [40.4, 31.95], [42.1, 31.1], [44.7, 29.2], [46.55, 29.1], [47.45, 28.95], [47.7, 28.55], [48.42, 28.52], [48.9, 27.6], [49.6, 26.95], [50.1, 26.45], [50.2, 26.0], [50.55, 25.2], [50.8, 24.75], [51.05, 24.55], [51.6, 24.25], [52.0, 23.0], [55.2, 22.7], [55.65, 22.0], [55.0, 20.0], [52.0, 19.0], [49.1, 18.6], [48.2, 18.2], [47.4, 17.1], [46.4, 17.25], [45.2, 17.45], [44.1, 17.4], [43.4, 17.5], [43.2, 17.0], [42.8, 16.4], [42.55, 16.9], [42.25, 17.5], [41.8, 17.9], [41.2, 18.7], [40.75, 19.5], [40.0, 20.4], [39.4, 21.0], [39.17, 21.5], [38.95, 22.2], [38.75, 23.0], [38.3, 23.7], [38.06, 24.09], [37.6, 24.6], [37.25, 25.1], [36.85, 25.7], [36.45, 26.23], [36.0, 26.85], [35.65, 27.4], [35.25, 28.0], [34.8, 28.6], [34.95, 29.36]];
export const PENINSULA_REST = [   // Yemen, Oman, UAE, Qatar, Kuwait as one coastline continuing from KSA's southern and eastern borders
  [[42.8, 16.4], [42.9, 15.4], [43.3, 13.8], [43.45, 12.65], [44.6, 12.75], [45.6, 13.3], [47.5, 13.7], [48.7, 14.0], [49.6, 14.7], [51.2, 15.2], [52.25, 15.6], [53.3, 16.4], [54.4, 17.0], [55.5, 17.6], [56.4, 17.95], [56.8, 18.8], [57.8, 19.2], [58.5, 20.4], [59.4, 21.4], [59.8, 22.5], [59.0, 23.4], [58.6, 23.6], [57.6, 23.8], [56.6, 24.6], [56.35, 25.6], [56.4, 26.3], [56.0, 26.0], [55.6, 25.6], [55.1, 25.1], [54.4, 24.4], [53.4, 24.1], [52.0, 23.95], [51.6, 24.25], [52.0, 23.0], [55.2, 22.7], [55.65, 22.0], [55.0, 20.0], [52.0, 19.0], [49.1, 18.6], [48.2, 18.2], [47.4, 17.1], [46.4, 17.25], [45.2, 17.45], [44.1, 17.4], [43.4, 17.5], [43.2, 17.0]],
  [[51.05, 24.55], [51.25, 24.65], [51.6, 25.3], [51.55, 25.9], [51.25, 26.15], [50.95, 25.8], [50.8, 25.0]],                                    // Qatar
  [[47.7, 28.55], [48.42, 28.52], [48.1, 29.0], [48.0, 29.4], [48.2, 29.9], [47.7, 30.1], [47.0, 29.6], [46.55, 29.1], [47.45, 28.95]],           // Kuwait
];
// regions of the story: [id, lon, lat, label]
export const REGIONS = [['najd', 46.6, 24.5, 'نجد'], ['qassim', 43.8, 26.4, 'القصيم'], ['hail', 41.6, 27.6, 'حائل'], ['ahsa', 49.4, 25.0, 'الأحساء'], ['east', 48.4, 27.3, ''], ['hijaz', 39.6, 23.2, 'الحجاز'], ['makkah', 40.4, 21.1, ''], ['asir', 42.6, 18.6, 'عسير'], ['jazan', 42.9, 17.1, ''], ['najran', 45.0, 17.9, ''], ['north', 40.2, 29.9, ''], ['tabuk', 36.9, 28.0, ''], ['empty', 49.5, 20.6, ''], ['sudair', 45.4, 26.4, '']];
export const proj = (lon, lat, k = .0125) => [(lon - 45.2) * k * Math.cos(24 * Math.PI / 180), (lat - 24.3) * k];
export function path(x, pts, k) { x.beginPath(); pts.forEach(([lo, la], i) => { const [a, b] = proj(lo, la, k); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); }
// the Voronoi cell of one region, clipped to KSA, filled
export function regionCell(x, id, k, inset = 0) {
  const me = REGIONS.find(r => r[0] === id), [mx, my] = proj(me[1], me[2], k);
  x.save(); path(x, KSA, k); x.clip();
  for (const r of REGIONS) { if (r[0] === id) continue; const [ox, oy] = proj(r[1], r[2], k);
    const nx = ox - mx, ny = oy - my, L = Math.hypot(nx, ny), ux = nx / L, uy = ny / L, mxp = (mx + ox) / 2 - ux * inset, myp = (my + oy) / 2 - uy * inset;
    // keep the half-plane on my side of the bisector
    const BIG = 2; x.beginPath(); x.moveTo(mxp + -uy * BIG, myp + ux * BIG); x.lineTo(mxp - -uy * BIG, myp - ux * BIG); x.lineTo(mxp - -uy * BIG - ux * BIG, myp - ux * BIG - uy * BIG); x.lineTo(mxp + -uy * BIG - ux * BIG, myp + ux * BIG - uy * BIG); x.closePath(); x.clip(); }
  x.fillRect(-1, -1, 2, 2); x.restore();
}
