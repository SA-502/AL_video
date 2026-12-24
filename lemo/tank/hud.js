// The 2D layer: captions, the problem → solution badge, the chain of ten problems, leader labels, the scope and small notes. Pure function of t.
import * as THREE from 'three';
import { clamp, seg, lerp, eo, ss, back } from '/core/lib.js';
export const RED = '#ff5a4e', GRN = '#3fe08a', YEL = '#ffd23f', CY = '#6fdcff', INK = '#0e1217';
const RL = '\u200f';
export function makeHud(cv, W, H, TM, chain) {
  cv.width = W; cv.height = H; const c = cv.getContext('2d'), k = W / 1080; const F = (w, s) => `${w} ${s}px Cairo, sans-serif`;
  // captions: short phrases, never across a pause
  const subs = []; for (const s of TM.scenes) { let ph = []; const len = L => L.map(x => x.w).join(' ').length, push = L => subs.push({ w: L, t0: L[0].t0, t1: L.at(-1).t1 });
    // a phrase longer than one line is divided into lines of similar length, so no word is left alone
    const flush = () => { if (!ph.length) return; const n = Math.ceil(len(ph) / 29), goal = len(ph) / n; let cur = [], left = n; ph.forEach((w, i) => { cur.push(w); const rest = ph.slice(i + 1); if (left > 1 && rest.length && (len(cur) >= goal - 2 || len(cur) + rest[0].w.length > 30)) { push(cur); cur = []; left--; } }); if (cur.length) push(cur); ph = []; };
    s.words.forEach((w, i) => { ph.push(w); const nx = s.words[i + 1]; if (/[.؟!]$/.test(w.w) || (/[،:…]$/.test(w.w) && len(ph) > 9 && nx && !(s.words.length - i - 1 === 1 && len(ph) < 20))) flush(); }); flush(); }
  for (let i = 0; i < subs.length; i++) subs[i].end = Math.min(subs[i].t1 + .5, i + 1 < subs.length ? subs[i + 1].t0 - .02 : 1e9);
  const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const T = (s, x, y, size, col, w = 700, al = 'center') => { c.font = F(w, size); c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); };
  const wid = (s, size, w = 700) => { c.font = F(w, size); return c.measureText(s).width; };
  const prj = new THREE.Vector3();
  const hud = {
    subs, c, T, rr, wid, begin() { c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 1080, H / k); c.direction = 'rtl'; c.globalAlpha = 1; },
    caption(t) {
      const s = subs.find(s => t >= s.t0 - .04 && t < s.end); if (!s) return; const Y = 1510; let sz = 62; const words = s.w.map(w => w.w); c.font = F(900, sz); let sp = sz * .27, tot = words.reduce((a, w) => a + c.measureText(w).width, 0) + sp * (words.length - 1); if (tot > 940) { sz *= 940 / tot; sp = sz * .27; c.font = F(900, sz); tot = words.reduce((a, w) => a + c.measureText(w).width, 0) + sp * (words.length - 1); }
      const a = eo(seg(t, s.t0 - .04, s.t0 + .1)); c.globalAlpha = a * .62; c.fillStyle = '#0a0d11'; rr(540 - tot / 2 - 34, Y - 58, tot + 68, 116, 30); c.fill(); c.globalAlpha = a; let x = 540 + tot / 2;
      s.w.forEach((w, i) => { const wd = c.measureText(w.w).width, on = t >= w.t0 - .03 && (i === s.w.length - 1 ? true : t < s.w[i + 1].t0 - .03); c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = on ? YEL : '#fff'; c.fillText(w.w, x, Y + 2); x -= wd + sp; }); c.globalAlpha = 1;
    },
    // ten beads, right to left: red while a problem is open, green once it is solved
    chain(t, a = 1) {
      if (a <= 0) return; const n = chain.length, gap = 58, x0 = 540 + (n - 1) * gap / 2, y = 148; c.globalAlpha = a; c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 - (n - 1) * gap, y); c.stroke();
      chain.forEach((p, i) => { const x = x0 - i * gap, bad = t >= p.t0, ok = t >= p.t1, u = ok ? seg(t, p.t1, p.t1 + .35) : bad ? seg(t, p.t0, p.t0 + .35) : 1; const r = (bad && !ok ? 23 : 18) * (bad ? .7 + .3 * back(u, 2.4) : 1); c.fillStyle = ok ? GRN : bad ? RED : '#39414b'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = ok ? '#07301a' : '#fff'; if (ok) { c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x - 2, y + 7); c.lineTo(x + 9, y - 7); c.stroke(); } else if (bad) { c.beginPath(); c.moveTo(x - 7, y - 7); c.lineTo(x + 7, y + 7); c.moveTo(x + 7, y - 7); c.lineTo(x - 7, y + 7); c.stroke(); } }); c.globalAlpha = 1;
    },
    badge(t, b) {
      if (!b) return; const u = eo(seg(t, b.t0, b.t0 + .32)), v = 1 - seg(t, b.t1 - .16, b.t1), a = Math.min(u, v); if (a <= 0) return; const col = b.kind === 'bad' ? RED : b.kind === 'ok' ? GRN : CY, y = 248 - (1 - u) * 26; c.globalAlpha = a;
      const sz = 56, tag = b.tag, tw = wid(tag, 38, 900) + 48, mw = wid(b.title, sz, 900), w = tw + mw + 78, x1 = 540 + w / 2; c.fillStyle = 'rgba(10,13,17,.8)'; rr(540 - w / 2, y - 54, w, 108, 28); c.fill(); c.fillStyle = col; rr(x1 - tw - 14, y - 38, tw, 76, 20); c.fill(); T(tag, x1 - 14 - tw / 2, y + 2, 38, b.kind === 'bad' ? '#fff' : '#06210f', 900); T(b.title, x1 - tw - 38, y + 2, sz, '#fff', 900, 'right');
      if (b.sub) { const q = eo(seg(t, b.t0 + .2, b.t0 + .5)); c.globalAlpha = Math.min(q, v); const sw = wid(b.sub, 40, 700) + 56; c.fillStyle = 'rgba(10,13,17,.66)'; rr(540 - sw / 2, y + 68, sw, 66, 20); c.fill(); T(b.sub, 540, y + 102, 40, col, 700); } c.globalAlpha = 1;
    },
    // a label tied to a 3D point; dx, dy = offset of the pill in px
    tie(cam, p, s, t, t0, o = {}) {
      const a = Math.min(eo(seg(t, t0, t0 + .25)), o.t1 ? 1 - seg(t, o.t1 - .2, o.t1) : 1); if (a <= 0) return; prj.copy(p).project(cam); const x = (prj.x * .5 + .5) * 1080, y = (-prj.y * .5 + .5) * H / k, dx = o.dx ?? 0, dy = o.dy ?? -130, sz = o.size ?? 44, col = o.col ?? '#fff', w = Math.max(wid(s, sz, 900), o.sub ? wid(o.sub, sz * .68) : 0) + 44, h = o.sub ? sz * 2.5 : sz * 1.62;
      const X = clamp(x + dx * a, w / 2 + 24, 1056 - w / 2), Y = y + dy * a; c.globalAlpha = a; if (Math.hypot(dx, dy) > 1) { c.strokeStyle = col; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(clamp(x + dx * a * .9, X - w / 2 + 20, X + w / 2 - 20), Y + (dy < 0 ? h / 2 : dy > 0 ? -h / 2 : 0)); c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); }
      c.fillStyle = o.fill ?? 'rgba(10,13,17,.84)'; rr(X - w / 2, Y - h / 2, w, h, 18); c.fill(); if (o.ring) { c.strokeStyle = col; c.lineWidth = 4; rr(X - w / 2, Y - h / 2, w, h, 18); c.stroke(); } T(s, X, o.sub ? Y - sz * .42 : Y + 2, sz, o.ink ?? col, 900); if (o.sub) T(o.sub, X, Y + sz * .66, sz * .68, 'rgba(255,255,255,.86)'); c.globalAlpha = 1;
    },
    tag(s, x, y, size, col, t, t0, o = {}) { const a = Math.min(eo(seg(t, t0, t0 + .22)), o.t1 ? 1 - seg(t, o.t1 - .2, o.t1) : 1); if (a <= 0) return; c.globalAlpha = a; const z = size * (o.pop === false ? 1 : .8 + .2 * back(seg(t, t0, t0 + .35), 2)); const w = wid(s, z, 900) + z * .8; if (!o.bare) { c.fillStyle = o.fill ?? 'rgba(10,13,17,.8)'; rr(x - w / 2, y - z * .82, w, z * 1.64, z * .4); c.fill(); } else { c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 18; } T(s, x, y + 2, z, col, 900); c.shadowBlur = 0; c.globalAlpha = 1; },
    note(s, t, t0, t1) { const a = Math.min(seg(t, t0, t0 + .3), 1 - seg(t, t1 - .3, t1)); if (a <= 0) return; c.globalAlpha = a; const w = wid('⚠ ' + s, 36) + 50; c.fillStyle = 'rgba(255,210,63,.94)'; rr(540 - w / 2, 1608, w, 62, 18); c.fill(); T('⚠ ' + s, 540, 1641, 36, INK, 900); c.globalAlpha = 1; },
    // an oscilloscope window: lines = [{f(x) → −1..1, col, name}], x runs in seconds over the window
    scope(t, t0, t1, o) {
      const a = Math.min(eo(seg(t, t0, t0 + .3)), 1 - seg(t, t1 - .2, t1)); if (a <= 0) return; const w = 900, h = o.h ?? 270, x = 90, y = o.y ?? 1130; c.globalAlpha = a; c.fillStyle = 'rgba(8,14,16,.86)'; rr(x, y, w, h, 24); c.fill(); c.save(); rr(x, y, w, h, 24); c.clip(); c.strokeStyle = 'rgba(120,220,190,.13)'; c.lineWidth = 2; for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(x + i * w / 10, y); c.lineTo(x + i * w / 10, y + h); c.stroke(); } for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x, y + i * h / 4); c.lineTo(x + w, y + i * h / 4); c.stroke(); }
      for (const l of o.lines) { c.strokeStyle = l.col; c.lineWidth = 7; c.lineJoin = 'round'; c.shadowColor = l.col; c.shadowBlur = 14; if (l.dash) c.setLineDash([14, 14]); c.beginPath(); for (let i = 0; i <= 220; i++) { const u = i / 220, v = l.f(u); if (v == null) continue; const px = x + u * w, py = y + h * .56 - v * h * .34; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); c.setLineDash([]); c.shadowBlur = 0; }
      c.restore(); if (o.title) T(o.title, x + w - 26, y + 36, 38, '#dff5ee', 900, 'right'); (o.marks || []).forEach(m => T(m.s, x + m.x * w, y + m.y * h, m.size ?? 40, m.col, 900)); c.globalAlpha = 1;
    },
  };
  return hud;
}
