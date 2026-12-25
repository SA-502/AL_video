// The 2D layer: captions in each speaker's colour with a name tag, the countdown and water level, cards, leader labels. Pure function of t.
import * as THREE from 'three';
import { clamp, seg, lerp, eo, ss, back } from '/core/lib.js';
export const RED = '#ff5a4e', GRN = '#3fe08a', YEL = '#ffd23f', CY = '#6fdcff', INK = '#0e1217', ORG = ['#6fdcff', '#ff9ec4', '#ffb35c'];
// icons drawn in a −1..1 square
const ICON = [
  (c, col, t) => { const bl = (t % 3.7) < .13 ? .12 : 1; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-1.12, 0); c.quadraticCurveTo(0, -1.12 * bl, 1.12, 0); c.quadraticCurveTo(0, 1.12 * bl, -1.12, 0); c.fill(); c.save(); c.clip(); c.fillStyle = col; c.beginPath(); c.arc(0, 0, .5, 0, 7); c.fill(); c.fillStyle = '#0e1217'; c.beginPath(); c.arc(0, 0, .25, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(.15, -.17, .11, 0, 7); c.fill(); c.restore(); },
  (c, col) => { c.fillStyle = col; for (const [x, y, r] of [[-.55, -.38, .4], [-.12, -.62, .4], [.38, -.55, .4], [.68, -.12, .38], [.5, .34, .38], [.05, .46, .4], [-.45, .38, .4], [-.74, .02, .36], [0, 0, .6]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.strokeStyle = 'rgba(60,10,35,.62)'; c.lineWidth = .1; c.lineCap = 'round'; for (const p of [[0, -.95, .12, -.5, -.12, 0, .02, .8], [-.8, -.12, -.5, -.3, -.55, .1, -.25, .02], [-.6, .5, -.4, .2, -.3, .5, -.16, .32], [-.55, -.6, -.35, -.35, -.3, -.6, -.14, -.42], [.85, -.2, .5, -.35, .6, .08, .26, -.02], [.62, .5, .45, .22, .35, .52, .18, .34], [.55, -.72, .4, -.4, .3, -.62, .14, -.45]]) { c.beginPath(); c.moveTo(p[0], p[1]); c.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); c.stroke(); } },
  (c, col, t, hit) => { c.save(); c.translate(0, .16 * hit); c.fillStyle = col; const r = (x, y, w, h, q) => { c.beginPath(); c.roundRect(x, y, w, h, q); c.fill(); }; r(-.62, -.95, 1.16, .84, .26); r(-.5, -.45, .34, 1.32, .17); r(-.1, -.4, .3, .56, .15); r(.2, -.42, .28, .5, .14); r(.46, -.5, .24, .44, .12); c.save(); c.translate(-.62, -.42); c.rotate(.6); r(-.12, -.12, .3, .66, .15); c.restore(); c.strokeStyle = 'rgba(70,30,0,.5)'; c.lineWidth = .07; c.lineCap = 'round'; for (const x of [-.13, .19, .46]) { c.beginPath(); c.moveTo(x, -.32); c.lineTo(x, -.02); c.stroke(); } c.restore(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-.72, .98, .8, .12, .06); c.fill(); },
];
const RL = '\u200f';
export function makeHud(cv, W, H, TM) {
  cv.width = W; cv.height = H; const c = cv.getContext('2d'), k = W / 1080; const F = (w, s) => `${w} ${s}px Cairo, sans-serif`;
  // captions: short phrases, never across a pause
  const subs = []; for (const s of TM.scenes) { let ph = []; const len = L => L.map(x => x.w).join(' ').length, push = L => subs.push({ spk: s.spk, w: L, t0: L[0].t0, t1: L.at(-1).t1 });
    // a phrase longer than one line is divided into lines of similar length, so no word is left alone
    const flush = () => { if (!ph.length) return; const n = Math.ceil(len(ph) / 29), goal = len(ph) / n; let cur = [], left = n; ph.forEach((w, i) => { cur.push(w); const rest = ph.slice(i + 1); if (left > 1 && rest.length && (len(cur) >= goal - 2 || len(cur) + rest[0].w.length > 30)) { push(cur); cur = []; left--; } }); if (cur.length) push(cur); ph = []; };
    s.words.forEach((w, i) => { ph.push(w); const nx = s.words[i + 1]; if (/[.؟!]$/.test(w.w) || (/[،:…]$/.test(w.w) && len(ph) > 9 && nx && !(s.words.length - i - 1 === 1 && len(ph) < 20))) flush(); }); flush(); }
  for (let i = 0; i < subs.length; i++) subs[i].end = Math.min(subs[i].t1 + .45, i + 1 < subs.length ? Math.max(subs[i + 1].t0 - .04, subs[i].t0 + .3) : 1e9);
  const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const T = (s, x, y, size, col, w = 700, al = 'center') => { c.font = F(w, size); c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); };
  const wid = (s, size, w = 700) => { c.font = F(w, size); return c.measureText(s).width; };
  const prj = new THREE.Vector3();
  const hud = {
    subs, c, T, rr, wid, begin() { c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 1080, H / k); c.direction = 'rtl'; c.globalAlpha = 1; },
    caption(t, col, name) {
      const s = subs.find(s => t >= s.t0 - .04 && t < s.end); if (!s) return; const Y = 1510, cl = col[s.spk]; let sz = 62; const words = s.w.map(w => w.w); c.font = F(900, sz); let sp = sz * .27, tot = words.reduce((a, w) => a + c.measureText(w).width, 0) + sp * (words.length - 1); if (tot > 940) { sz *= 940 / tot; sp = sz * .27; c.font = F(900, sz); tot = words.reduce((a, w) => a + c.measureText(w).width, 0) + sp * (words.length - 1); }
      const a = eo(seg(t, s.t0 - .04, s.t0 + .1)); c.globalAlpha = a * .68; c.fillStyle = '#0a0d11'; rr(540 - tot / 2 - 34, Y - 58, tot + 68, 116, 30); c.fill(); c.globalAlpha = a; let x = 540 + tot / 2;
      s.w.forEach((w, i) => { const wd = c.measureText(w.w).width, on = t >= w.t0 - .03; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = on ? cl : '#fff'; c.fillText(w.w, x, Y + 2); x -= wd + sp; });
      // who is talking: a name tag in the character's colour, sitting on the caption's right shoulder
      const n = name[s.spk], w1 = wid(n, 42, 900) + 48, X = clamp(540 + tot / 2 + 34 - w1 / 2 - 18, w1 / 2 + 40, 1040 - w1 / 2); c.fillStyle = cl; rr(X - w1 / 2, Y - 108, w1, 66, 22); c.fill(); T(n, X, Y - 74, 42, INK, 900); c.globalAlpha = 1;
    },
    // the countdown and the water: always in view while the mission runs. left = seconds, lv = percent
    clock(t, a, left, lv, o = {}) {
      if (a <= 0) return; const L = Math.max(0, Math.ceil(left - 1e-6)), hot = left < 31, s = `${Math.floor(L / 60)}:${String(L % 60).padStart(2, '0')}`, beat = hot && !o.done ? 1 + .06 * Math.exp(-((1 - (left % 1)) % 1) * 7) : 1, col = o.done ? GRN : hot ? RED : '#fff';
      c.globalAlpha = a; c.fillStyle = 'rgba(10,13,17,.78)'; rr(286, 92, 508, 128, 40); c.fill(); c.direction = 'ltr'; c.font = `700 ${88 * beat}px JBM, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, 420, 160); c.direction = 'rtl';
      c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(546, 118, 3, 76); const lc = lv < 8 ? RED : CY; c.save(); c.translate(602, 158); c.fillStyle = lc; c.beginPath(); c.moveTo(0, -32); c.bezierCurveTo(8, -14, 22, 0, 22, 12); c.arc(0, 12, 22, 0, Math.PI); c.bezierCurveTo(-22, 0, -8, -14, 0, -32); c.fill(); c.restore(); c.direction = 'ltr'; c.font = '700 62px JBM, monospace'; c.fillStyle = lc; c.fillText(Math.floor(lv) + '%', 700, 160); c.direction = 'rtl'; c.globalAlpha = 1;
    },
    // the viewer's turn: a hand that presses
    hand(t, t0, t1, s = 'دورك!') { const a = Math.min(eo(seg(t, t0, t0 + .2)), 1 - seg(t, t1 - .2, t1)); if (a <= 0) return; const z = back(seg(t, t0, t0 + .4), 2.4), q = .5 + .5 * Math.sin((t - t0) * 9); c.globalAlpha = a; c.save(); c.translate(540, 1240); c.scale(z, z); c.shadowColor = YEL; c.shadowBlur = 40; c.fillStyle = YEL; const w = wid(s, 104, 900) + 210; rr(-w / 2, -88, w, 176, 56); c.fill(); c.shadowBlur = 0; T(s, 62, 6, 104, INK, 900); c.translate(-w / 2 + 92, 4 + q * 10); c.scale(50, 50); ICON[2](c, INK, t, 0); c.restore(); c.globalAlpha = 1; },
    title(t, t0, t1, a1, a2) { const a = Math.min(eo(seg(t, t0, t0 + .25)), 1 - seg(t, t1 - .25, t1)); if (a <= 0) return; c.globalAlpha = a; c.shadowColor = 'rgba(0,0,0,.85)'; c.shadowBlur = 34; const z = .86 + .14 * eo(seg(t, t0, t0 + .5)); T(a1, 540, 560, 168 * z, '#ffd23f', 900); T(a2, 540, 730, 104 * z, '#fff', 900); c.shadowBlur = 0; c.globalAlpha = 1; },
    // name card: what it is called = what it really is, in one plain phrase
    card(t, b) {
      if (!b) return; const u = eo(seg(t, b.t0, b.t0 + .32)), a = Math.min(u, 1 - seg(t, b.t1 - .16, b.t1)); if (a <= 0) return; const y = 330 - (1 - u) * 24, q = eo(seg(t, b.t0 + .22, b.t0 + .5)); const w1 = wid(b.title, 60, 900), w2 = b.sub ? wid(b.sub, 44, 700) : 0, w = Math.max(w1, w2) + 84, h = b.sub ? 156 : 104; c.globalAlpha = a; c.fillStyle = 'rgba(10,13,17,.84)'; rr(540 - w / 2, y - 52, w, h, 30); c.fill(); c.fillStyle = b.col; rr(540 + w / 2 - 14, y - 28, 8, h - 48, 4); c.fill(); T(b.title, 540, y + 2, 60, b.col, 900); if (b.sub) { c.globalAlpha = Math.min(a, q); T(b.sub, 540, y + 64, 44, '#fff', 700); } c.globalAlpha = 1;
    },
    // a label tied to a 3D point; dx, dy = offset of the pill in px
    tie(cam, p, s, t, t0, o = {}) {
      const a = Math.min(eo(seg(t, t0, t0 + .25)), o.t1 ? 1 - seg(t, o.t1 - .2, o.t1) : 1); if (a <= 0) return; prj.copy(p).project(cam); const x = (prj.x * .5 + .5) * 1080, y = (-prj.y * .5 + .5) * H / k, dx = o.dx ?? 0, dy = o.dy ?? -130, sz = o.size ?? 44, col = o.col ?? '#fff', w = Math.max(wid(s, sz, 900), o.sub ? wid(o.sub, sz * .68) : 0) + 44, h = o.sub ? sz * 2.5 : sz * 1.62;
      const X = clamp(x + dx * a, w / 2 + 24, 1056 - w / 2), Y = y + dy * a; c.globalAlpha = a; if (Math.hypot(dx, dy) > 1) { c.strokeStyle = col; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(clamp(x + dx * a * .9, X - w / 2 + 20, X + w / 2 - 20), Y + (dy < 0 ? h / 2 : dy > 0 ? -h / 2 : 0)); c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); }
      c.fillStyle = o.fill ?? 'rgba(10,13,17,.84)'; rr(X - w / 2, Y - h / 2, w, h, 18); c.fill(); if (o.ring) { c.strokeStyle = col; c.lineWidth = 4; rr(X - w / 2, Y - h / 2, w, h, 18); c.stroke(); } T(s, X, o.sub ? Y - sz * .42 : Y + 2, sz, o.ink ?? col, 900); if (o.sub) T(o.sub, X, Y + sz * .66, sz * .68, 'rgba(255,255,255,.86)'); c.globalAlpha = 1;
    },
    tag(s, x, y, size, col, t, t0, o = {}) { const a = Math.min(eo(seg(t, t0, t0 + .22)), o.t1 ? 1 - seg(t, o.t1 - .2, o.t1) : 1); if (a <= 0) return; c.globalAlpha = a; const z = size * (o.pop === false ? 1 : .8 + .2 * back(seg(t, t0, t0 + .35), 2)); const w = wid(s, z, 900) + z * .8; if (!o.bare) { c.fillStyle = o.fill ?? 'rgba(10,13,17,.8)'; rr(x - w / 2, y - z * .82, w, z * 1.64, z * .4); c.fill(); } else { c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 18; } T(s, x, y + 2, z, col, 900); c.shadowBlur = 0; c.globalAlpha = 1; },
    note(s, t, t0, t1) { const a = Math.min(seg(t, t0, t0 + .3), 1 - seg(t, t1 - .3, t1)); if (a <= 0) return; c.globalAlpha = a; const w = wid('⚠ ' + s, 36) + 50; c.fillStyle = 'rgba(255,210,63,.94)'; rr(540 - w / 2, 1618, w, 62, 18); c.fill(); T('⚠ ' + s, 540, 1651, 36, INK, 900); c.globalAlpha = 1; },
    // an oscilloscope window: lines = [{f(x) → −1..1, col, name}], x runs in seconds over the window
    scope(t, t0, t1, o) {
      const a = Math.min(eo(seg(t, t0, t0 + .3)), 1 - seg(t, t1 - .2, t1)); if (a <= 0) return; const w = 900, h = o.h ?? 270, x = 90, y = o.y ?? 1130; c.globalAlpha = a; c.fillStyle = 'rgba(8,14,16,.86)'; rr(x, y, w, h, 24); c.fill(); c.save(); rr(x, y, w, h, 24); c.clip(); c.strokeStyle = 'rgba(120,220,190,.13)'; c.lineWidth = 2; for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(x + i * w / 10, y); c.lineTo(x + i * w / 10, y + h); c.stroke(); } for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x, y + i * h / 4); c.lineTo(x + w, y + i * h / 4); c.stroke(); }
      for (const l of o.lines) { c.strokeStyle = l.col; c.lineWidth = 7; c.lineJoin = 'round'; c.shadowColor = l.col; c.shadowBlur = 14; if (l.dash) c.setLineDash([14, 14]); c.beginPath(); for (let i = 0; i <= 220; i++) { const u = i / 220, v = l.f(u); if (v == null) continue; const px = x + u * w, py = y + h * .56 - v * h * .34; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); c.setLineDash([]); c.shadowBlur = 0; }
      c.restore(); if (o.title) T(o.title, x + w - 26, y + 36, 38, '#dff5ee', 900, 'right'); (o.marks || []).forEach(m => T(m.s, x + m.x * w, y + m.y * h, m.size ?? 40, m.col, 900)); c.globalAlpha = 1;
    },
  };
  return hud;
}
