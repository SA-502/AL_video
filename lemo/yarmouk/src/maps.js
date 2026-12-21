// Animated war maps for «اليرموك»: ink-and-parchment, drawn on a Canvas 2D (pure function of p = progress through the scene).
// Two coordinate systems: REGION maps use [lon, lat]; LOCAL maps use schematic battlefield units (0..1000 × 0..560).
// Everything is schematic ("خريطة توضيحية"): the point is the movement, not survey accuracy.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ss = x => x * x * (3 - 2 * x);
const eo = x => 1 - Math.pow(1 - x, 3);
const hash = n => { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const WIN = { x: 0, y: 100, w: 1920, h: 880 };    // the picture window between the letterbox bars

// ───────── geography (lon, lat) ─────────
const MED = [[18, 31.5], [25, 31.6], [29.6, 31.1], [31, 31.5], [32.3, 31.2], [34.2, 31.3], [34.5, 31.5], [34.8, 32.0], [35.0, 32.9], [35.5, 33.4], [35.8, 34.3], [35.9, 35.5], [36.1, 36.6], [34.6, 36.7], [32.3, 36.1], [30.5, 36.3], [28.5, 36.6], [27.3, 37.0], [26.5, 38.5], [26.2, 40.0], [26.0, 40.7], [24.6, 40.1], [23.8, 38.4], [22.9, 36.7], [21.4, 37.0], [20, 36], [18, 34.5]];
const BLACK = [[28.5, 41.3], [31, 41.1], [33, 42.0], [35, 42.0], [36.5, 41.3], [38.5, 40.9], [41.5, 41.2], [42, 46], [28, 46]];
const CASPIAN = [[49.0, 37.5], [49.2, 39], [49.5, 40.5], [50.2, 41.5], [54, 44.5], [54, 37.5]];
const GULF = [[48.0, 29.4], [48.6, 30.1], [49.4, 30.3], [50.3, 29.9], [50.9, 28.8], [52.0, 27.7], [54, 26.5], [54, 22], [52.3, 24.1], [51.5, 25.0], [50.5, 26.0], [49.6, 26.9], [48.8, 28.0]];
const REDSEA = [[32.4, 29.9], [33.6, 27.8], [34.8, 26], [35.8, 22.5], [39, 22.5], [37.2, 24.2], [36.4, 25.6], [35.4, 27.2], [35.0, 28.2], [34.9, 29.6], [34.0, 28.4], [33.4, 29.4], [32.7, 30.0]];
const ROMAN = [[26.2, 40.0], [26.5, 38.5], [27.3, 37.0], [28.5, 36.6], [30.5, 36.3], [32.3, 36.1], [34.6, 36.7], [36.1, 36.6], [35.9, 35.5], [35.8, 34.3], [35.5, 33.4], [35.0, 32.9], [34.8, 32.0], [34.5, 31.5], [34.2, 31.3], [32.3, 31.2], [31, 31.5], [31.2, 29.5], [32.5, 29.9], [34.9, 29.6], [36.3, 31.5], [37.0, 32.8], [38, 34.5], [39.8, 36.6], [42, 38.2], [43, 40.6], [41.5, 41.2], [38.5, 40.9], [36.5, 41.3], [35, 42], [33, 42], [31, 41.1], [28.5, 41.3], [27.0, 41.6]];
const PERSIA = [[39.8, 36.6], [42, 38.2], [43.5, 39.8], [47, 39.5], [48.5, 38], [49, 36], [51, 34], [53, 33], [54, 31], [54, 26.5], [52, 27.7], [50.9, 28.8], [50.3, 29.9], [49.4, 30.3], [48.6, 30.1], [47.2, 29.1], [44.6, 29.9], [43.5, 31.3], [41.5, 32.7], [40.2, 34.2], [39.2, 35.5]];
const ARABIA_DESERT = [[36.8, 32.0], [38.0, 33.3], [39.5, 34.5], [41, 35.6], [43, 34.5], [44.4, 32.8], [44.4, 31.0], [47, 29.2], [47.9, 29.6], [48, 22], [38, 22], [36, 24], [35, 28], [34.9, 29.5]];
const LEVANT_GREEN = [[34.3, 31.3], [34.9, 32.0], [35.2, 32.9], [35.6, 33.5], [35.9, 34.6], [36.2, 35.6], [36.3, 36.2], [37.2, 36.0], [37.3, 34.4], [36.9, 33.0], [36.7, 32.2], [35.6, 31.3], [35.4, 29.8], [34.4, 30.2]];

const CITY = {
  medina: [39.61, 24.47, 'المدينة'], hira: [44.4, 31.9, 'الحيرة'], ctes: [44.58, 33.09, 'المدائن'], const: [28.98, 41.01, 'القسطنطينية'],
  damascus: [36.29, 33.51, 'دمشق'], bosra: [36.48, 32.52, 'بصرى'], jerus: [35.22, 31.77, 'القدس'], ajn: [34.95, 31.70, 'أجنادين'],
  homs: [36.72, 34.73, 'حمص'], antioch: [36.16, 36.20, 'أنطاكية'], fahl: [35.62, 32.45, 'فحل'], yarmouk: [35.95, 32.72, 'اليرموك'],
  jabiya: [35.97, 33.05, 'الجابية'], ramla: [34.87, 31.93, 'الرملة'], jibrin: [34.89, 31.60, 'بيت جبرين'], tadmur: [38.27, 34.55, 'تدمر'],
  tiberias: [35.53, 32.79, 'طبرية'], aleppo: [37.16, 36.2, 'حلب'], raqqa: [39.0, 35.95, 'الرقة'], beirut: [35.5, 33.9, 'بيروت'], armenia: [42.0, 40.0, 'أرمينية'], ghassan: [36.5, 32.2, 'غسّان'],
};

// ───────── drawing helpers ─────────
function viewFor(v, mode) {
  if (mode === 'local') { const k = 1.55; return { x: x => WIN.x + (WIN.w - 1000 * k) / 2 + x * k, y: y => WIN.y + 8 + y * k, k }; }
  const [l0, l1, a0, a1] = v, midLat = (a0 + a1) / 2, cx = Math.cos(midLat * Math.PI / 180);
  const k = Math.min((WIN.w - 140) / ((l1 - l0) * cx), (WIN.h - 40) / (a1 - a0));
  const ox = WIN.x + (WIN.w - (l1 - l0) * cx * k) / 2, oy = WIN.y + (WIN.h - (a1 - a0) * k) / 2;
  return { x: lon => ox + (lon - l0) * cx * k, y: lat => oy + (a1 - lat) * k, k, cx };
}
function path(ctx, V, pts, close, smooth = true) {
  const P = pts.map(([x, y]) => [V.x(x), V.y(y)]);
  ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]);
  if (!smooth || P.length < 3) { for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); }
  else { for (let i = 1; i < P.length - 1; i++) { const mx = (P[i][0] + P[i + 1][0]) / 2, my = (P[i][1] + P[i + 1][1]) / 2; ctx.quadraticCurveTo(P[i][0], P[i][1], mx, my); } ctx.lineTo(P[P.length - 1][0], P[P.length - 1][1]); }
  if (close) ctx.closePath();
}
function pathLen(P) { let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return L; }
function pointAt(P, f) {      // point and heading at fraction f along a polyline
  const L = pathLen(P); let d = f * L;
  for (let i = 1; i < P.length; i++) { const s = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d <= s || i === P.length - 1) { const u = s ? clamp(d / s) : 0; return { x: P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u, y: P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u, a: Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) }; } d -= s; }
  return { x: P[P.length - 1][0], y: P[P.length - 1][1], a: 0 };
}
function text(ctx, s, x, y, size, color, o = {}) {
  ctx.save(); ctx.font = `700 ${size}px ${o.font || 'Cairo'}`; ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.globalAlpha *= o.a === undefined ? 1 : o.a;
  if (o.rot) { ctx.translate(x, y); ctx.rotate(o.rot); x = 0; y = 0; }
  ctx.lineJoin = 'round'; ctx.lineWidth = size * .22; ctx.strokeStyle = o.halo || 'rgba(232,214,168,.9)'; ctx.strokeText(s, x, y);
  ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.restore();
}

let BASE = null;          // cached parchment texture
function parchment() {
  if (BASE) return BASE;
  const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const g = c.getContext('2d');
  g.fillStyle = '#cfb88a'; g.fillRect(0, 0, 1920, 1080);
  const n = document.createElement('canvas'); n.width = 160; n.height = 90; const q = n.getContext('2d'); const id = q.createImageData(160, 90);
  for (let i = 0; i < 160 * 90; i++) { const v = 150 + hash(i) * 60; id.data[i * 4] = v; id.data[i * 4 + 1] = v * .93; id.data[i * 4 + 2] = v * .75; id.data[i * 4 + 3] = 255; }
  q.putImageData(id, 0, 0); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .55; g.imageSmoothingEnabled = true; g.drawImage(n, 0, 0, 1920, 1080);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 26; i++) {       // soft stains
    const x = hash(i * 3) * 1920, y = hash(i * 3 + 1) * 1080, r = 90 + hash(i * 3 + 2) * 230; const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, 'rgba(120,80,30,.10)'); rg.addColorStop(1, 'rgba(120,80,30,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  BASE = c; return c;
}

function seaPoly(ctx, V, poly, reveal = 1) {
  path(ctx, V, poly, true); ctx.fillStyle = '#4e6b70'; ctx.fill();
  ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(210,225,220,.16)'; ctx.lineWidth = 1.4;
  for (let y = WIN.y; y < WIN.y + WIN.h; y += 14) { ctx.beginPath(); for (let x = 0; x <= 1920; x += 24) ctx.lineTo(x, y + Math.sin(x * .03 + y * .1) * 3); ctx.stroke(); }
  ctx.restore();
  path(ctx, V, poly, true); ctx.strokeStyle = '#3a2a16'; ctx.lineWidth = 3; ctx.stroke();
}
function stipple(ctx, V, poly, density = .5) {
  ctx.save(); path(ctx, V, poly, true, false); ctx.clip(); ctx.fillStyle = 'rgba(110,75,30,.45)';
  for (let i = 0; i < 2600 * density; i++) { const x = hash(i * 2) * 1920, y = WIN.y + hash(i * 2 + 1) * WIN.h; ctx.fillRect(x, y, 2, 2); }
  ctx.restore();
}
function mountains(ctx, V, pts) {
  ctx.strokeStyle = '#4a3416'; ctx.lineWidth = 2.2; ctx.fillStyle = 'rgba(120,90,50,.35)';
  pts.forEach(([lon, lat], i) => { const x = V.x(lon), y = V.y(lat), s = 13 + hash(i) * 8; ctx.beginPath(); ctx.moveTo(x - s, y + s * .7); ctx.lineTo(x, y - s * .7); ctx.lineTo(x + s, y + s * .7); ctx.closePath(); ctx.fill(); ctx.stroke(); });
}
function river(ctx, V, pts, w = 4, col = '#4e6b70') { path(ctx, V, pts, false); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(); }
function frame(ctx) {
  ctx.save(); ctx.strokeStyle = 'rgba(58,40,18,.85)'; ctx.lineWidth = 5; ctx.strokeRect(34, 134, 1852, 812); ctx.lineWidth = 1.6; ctx.strokeRect(46, 146, 1828, 788);
  ctx.restore();
  text(ctx, 'خريطة توضيحية', 1790, 920, 22, 'rgba(70,48,20,.8)', { halo: 'rgba(0,0,0,0)', a: .8 });
}
function compass(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#3a2a16'; ctx.fillStyle = '#3a2a16'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -r * 1.25); ctx.lineTo(r * .18, 0); ctx.lineTo(0, r * 1.05); ctx.lineTo(-r * .18, 0); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-r * 1.05, 0); ctx.lineTo(0, r * .18); ctx.lineTo(r * 1.05, 0); ctx.lineTo(0, -r * .18); ctx.closePath(); ctx.stroke();
  ctx.restore(); text(ctx, 'ش', x, y - r * 1.55, 22, '#3a2a16', { halo: 'rgba(0,0,0,0)' });
}

// tokens (armies) and arrows
const COL = { m: ['#1f5f43', '#d9c27a'], b: ['#6a1f45', '#e0b84a'], g: ['#8a5a1a', '#e8d9a0'], a: ['#2c4a86', '#e0d8b0'], p: ['#8f6a12', '#f0e0a0'] };
function token(ctx, x, y, kind, label, size = 1, a = 1, o = {}) {
  if (a <= 0) return;
  const [c1, c2] = COL[kind] || COL.m, w = 74 * size, h = 40 * size;
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); if (o.pop) { const s = 1 + (1 - ss(clamp(o.pop))) * .6; ctx.scale(s, s); }
  ctx.shadowColor = 'rgba(30,18,6,.55)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.fillStyle = c1; ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 4); ctx.fill(); ctx.stroke();
  ctx.shadowColor = 'transparent'; ctx.fillStyle = c2; ctx.globalAlpha *= .75;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { ctx.beginPath(); ctx.arc(-w * .33 + i * w * .22, -h * .22 + j * h * .44, h * .14, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1 * a; ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-w / 2 + 6, -h / 2); ctx.lineTo(-w / 2 + 6, -h / 2 - 34 * size); ctx.stroke();
  ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(-w / 2 + 6, -h / 2 - 34 * size); ctx.lineTo(-w / 2 + 6 + 30 * size, -h / 2 - 28 * size + Math.sin((o.t || 0) * 5 + x) * 3); ctx.lineTo(-w / 2 + 6, -h / 2 - 20 * size); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  if (label) text(ctx, label, x, y + h / 2 + 20 * size, 24 * Math.max(.9, size), '#2a1a0a', { a });
}
function arrow(ctx, P, f, col, w = 9, o = {}) {      // polyline arrow drawn up to fraction f
  if (f <= 0) return;
  const L = pathLen(P), n = Math.max(2, Math.ceil(f * 30)); const pts = []; for (let i = 0; i <= n; i++) { const q = pointAt(P, f * i / n); pts.push([q.x, q.y]); }
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = w + 5; if (o.dash) ctx.setLineDash(o.dash);
  ctx.globalAlpha *= o.a === undefined ? 1 : o.a;
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.setLineDash([]);
  const e = pointAt(P, f), hs = w * 2.3;
  if (!o.nohead) { ctx.translate(e.x, e.y); ctx.rotate(e.a); ctx.fillStyle = col; ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hs, 0); ctx.lineTo(-hs * .5, -hs * .8); ctx.lineTo(-hs * .2, 0); ctx.lineTo(-hs * .5, hs * .8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function city(ctx, x, y, name, a = 1, o = {}) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha *= a; const r = o.big ? 10 : 7;
  ctx.fillStyle = o.col || '#3a2a16'; ctx.strokeStyle = '#e8d6a8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
  text(ctx, name, x + (o.dx || 0), y - (o.dy === undefined ? 22 : o.dy), o.size || 26, o.tcol || '#2a1a0a', { a });
}
function pulse(ctx, x, y, p, col = 'rgba(180,40,30,', r = 70) { for (let i = 0; i < 2; i++) { const u = (p * 2 + i * .5) % 1; ctx.strokeStyle = col + (.8 * (1 - u)) + ')'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 12 + u * r, 0, 7); ctx.stroke(); } }
function cross(ctx, x, y, s, a = 1) { ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = '#7a1414'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s); ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s); ctx.stroke(); ctx.restore(); }

// ───────── region base ─────────
function regionBase(ctx, V, view, o = {}) {
  ctx.drawImage(parchment(), 0, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(WIN.x, WIN.y, WIN.w, WIN.h); ctx.clip();
  stipple(ctx, V, ARABIA_DESERT, o.dots === undefined ? .55 : o.dots);
  [MED, BLACK, CASPIAN, GULF, REDSEA].forEach(p => seaPoly(ctx, V, p));
  river(ctx, V, [[38.2, 36.9], [39.0, 35.9], [40.2, 34.4], [42, 33.5], [44, 31.8], [47.2, 30.7]], 5);      // Euphrates
  river(ctx, V, [[40.6, 38.4], [42, 36.5], [43.6, 34.4], [44.6, 33.1], [46.4, 31.9], [47.5, 30.8]], 5);    // Tigris
  river(ctx, V, [[35.6, 33.2], [35.55, 32.8], [35.55, 32.3], [35.5, 31.8], [35.5, 31.5]], 4);              // Jordan
  river(ctx, V, [[36.5, 33.0], [36.1, 32.8], [35.7, 32.6]], 3);                                              // Yarmouk
  mountains(ctx, V, [[35.9, 34.3], [36.1, 34.0], [36.3, 33.7], [36.0, 33.5], [34.4, 37.2], [35.5, 37.3], [36.8, 37.5], [38, 37.6], [33.2, 36.9], [45.5, 36.6], [46.8, 35.4]]);
  ctx.restore(); frame(ctx); compass(ctx, 1810, 215, 34);
}

// ───────── local (battlefield) base ─────────
function localBase(ctx, V, p) {
  ctx.drawImage(parchment(), 0, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(WIN.x, WIN.y, WIN.w, WIN.h); ctx.clip();
  const X = V.x, Y = V.y;
  // plateau tone
  ctx.fillStyle = 'rgba(178,140,80,.22)'; ctx.beginPath(); ctx.roundRect(X(170), Y(30), X(985) - X(170), Y(470) - Y(30), 40); ctx.fill();
  // Wadi al-Raqqad (west): a deep ravine
  const rag = [[150, -10], [165, 80], [140, 170], [175, 260], [150, 350], [170, 450], [140, 580]];
  ctx.save(); path(ctx, V, rag, false); ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 56; ctx.lineCap = 'round'; ctx.globalAlpha = .9; ctx.stroke();
  ctx.strokeStyle = '#2f1d0c'; ctx.lineWidth = 26; ctx.stroke(); ctx.restore();
  for (let i = 0; i < 44; i++) { const y = -10 + i * 14; const f = pointAt(rag.map(([x, yy]) => [X(x), Y(yy)]), clamp((y + 10) / 590)); ctx.strokeStyle = 'rgba(60,36,14,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(f.x - 44, f.y); ctx.lineTo(f.x - 30, f.y + 6); ctx.moveTo(f.x + 44, f.y); ctx.lineTo(f.x + 30, f.y + 6); ctx.stroke(); }
  // Yarmouk river (south)
  const yr = [[100, 560], [260, 505], [420, 520], [560, 488], [700, 505], [850, 470], [1010, 485]];
  ctx.save(); path(ctx, V, yr, false); ctx.strokeStyle = '#5c7a7e'; ctx.lineWidth = 44; ctx.lineCap = 'round'; ctx.stroke(); ctx.strokeStyle = '#6f9094'; ctx.lineWidth = 24; ctx.stroke(); ctx.restore();
  text(ctx, 'وادي الرقاد', X(150), Y(300), 34, '#e8d6a8', { rot: -Math.PI / 2 + .04, halo: 'rgba(40,24,8,.9)' });
  text(ctx, 'نهر اليرموك', X(660), Y(520), 34, '#f1e6c4', { halo: 'rgba(40,24,8,.9)', rot: -.04 });
  text(ctx, 'هضبة اليرموك', X(540), Y(45), 36, 'rgba(60,40,16,.85)', { halo: 'rgba(0,0,0,0)' });
  // bridge (Ain al-Dhakar) at the north-west end of the ravine
  city(ctx, X(150), Y(58), 'الجسر · عين الذكر', 1, { size: 24, dy: -26, dx: 92 });
  ctx.restore(); frame(ctx); compass(ctx, 1810, 215, 34);
}

// ───────── map specs ─────────
// op: {t, a, b (window in p), ...}
const R = (view, ops, o) => ({ mode: 'region', view, ops, o });
const L = ops => ({ mode: 'local', ops });
const C = k => CITY[k];

export const MAPS = {
  empires: R([22, 54, 22.5, 44.5], [
    { t: 'region', poly: ROMAN, col: 'rgba(122,31,69,.42)', a: .04, b: .24 }, { t: 'text', at: [32.3, 37.9], s: 'الروم', size: 64, col: '#5a1230', a: .10, b: .26 },
    { t: 'city', k: 'const', a: .12, b: .26, big: 1 },
    { t: 'region', poly: PERSIA, col: 'rgba(196,148,30,.40)', a: .30, b: .52 }, { t: 'text', at: [49.5, 32.2], s: 'الفرس', size: 64, col: '#6a4a08', a: .34, b: .52 },
    { t: 'city', k: 'ctes', a: .38, b: .52, big: 1 },
    { t: 'text', at: [41.5, 26.2], s: 'الجزيرة العربية', size: 50, col: '#2a1a0a', a: .62, b: .78 },
    { t: 'city', k: 'medina', a: .68, b: .8, big: 1 }, { t: 'pulse', k: 'medina', a: .72, b: 1 },
    { t: 'text', at: [36.2, 29.2], s: 'الشام', size: 40, col: '#3a2a16', a: .55, b: .72 },
  ]),
  four_armies: R([34, 43, 23.5, 35.5], [
    { t: 'city', k: 'medina', a: .02, b: .15, big: 1 }, { t: 'token', at: [39.61, 24.47], kind: 'm', label: '', a: .05, b: .16, size: .9 },
    { t: 'arrow', pts: [[39.61, 24.47], [38.4, 27.6], [36.2, 30.2], [34.9, 31.7]], col: '#1f5f43', a: .2, b: .38 }, { t: 'city', k: 'ajn', a: .3, b: .4 }, { t: 'text', at: [37.4, 30.6], s: 'عمرو بن العاص · فلسطين', size: 24, col: '#1f3d2c', a: .36, b: .55 },
    { t: 'arrow', pts: [[39.61, 24.47], [38.6, 28.8], [37.6, 31.6], [36.29, 33.51]], col: '#1f5f43', a: .42, b: .6 }, { t: 'city', k: 'damascus', a: .5, b: .6 },
    { t: 'arrow', pts: [[39.61, 24.47], [38.2, 28.4], [36.8, 31.2], [35.7, 32.5]], col: '#1f5f43', a: .6, b: .76 }, { t: 'text', at: [38.9, 32.4], s: 'شرحبيل · الأردن', size: 24, col: '#1f3d2c', a: .7, b: .9 },
    { t: 'arrow', pts: [[39.61, 24.47], [39.0, 29], [38.2, 33.0], [36.72, 34.73]], col: '#1f5f43', a: .74, b: .9 }, { t: 'city', k: 'homs', a: .82, b: .92 },
    { t: 'text', at: [41.6, 34.2], s: 'أبو عبيدة · حمص', size: 24, col: '#1f3d2c', a: .8, b: 1 },
    { t: 'text', at: [39.6, 33.2], s: 'يزيد · دمشق', size: 24, col: '#1f3d2c', a: .5, b: 1 },
  ]),
  routes: R([33.5, 46.5, 29.5, 37.6], [
    { t: 'city', k: 'hira', a: .02, b: .12 }, { t: 'city', k: 'damascus', a: .02, b: .12 },
    { t: 'arrow', pts: [[44.4, 31.9], [43.2, 33.2], [41.6, 34.2], [40.1, 35.2], [39.0, 35.95], [37.6, 36.3], [36.9, 35.8], [36.5, 34.8], [36.29, 33.51]], col: '#8a8a7a', a: .12, b: .5, dash: [16, 12], w: 7 },
    { t: 'text', at: [41.4, 36.2], s: 'الطريق المعروف مع الفرات', size: 26, col: '#3a2a16', a: .26, b: .62 },
    { t: 'forts', pts: [[43.2, 33.2], [41.6, 34.2], [40.1, 35.2], [39.0, 35.95], [37.6, 36.3]], a: .3, b: .5 },
    { t: 'text', at: [40.4, 32.1], s: 'صحراء السماوة', size: 40, col: '#6a4a18', a: .55, b: .8 },
    { t: 'arrow', pts: [[44.4, 31.9], [42.6, 32.4], [40.4, 33.0], [38.6, 33.4], [37.4, 33.6], [36.29, 33.51]], col: '#a31616', a: .55, b: .95, w: 11 },
    { t: 'text', at: [39.2, 30.6], s: 'طريق خالد · ما سلكه أحد بجيش', size: 28, col: '#7a1010', a: .72, b: 1 },
  ]),
  ajnadayn: R([33.6, 37.0, 30.4, 33.8], [
    { t: 'city', k: 'ramla', a: .02, b: .12 }, { t: 'city', k: 'jibrin', a: .02, b: .12, dy: -24 }, { t: 'city', k: 'ajn', a: .08, b: .18, big: 1 },
    { t: 'city', k: 'jerus', a: .1, b: .2 }, { t: 'city', k: 'damascus', a: .1, b: .2 },
    { t: 'token', at: [35.8, 31.2], kind: 'm', label: 'المسلمون', a: .22, b: .36, from: [36.6, 30.6] },
    { t: 'token', at: [34.4, 32.2], kind: 'b', label: 'جيش هرقل', a: .3, b: .46, from: [33.9, 32.9], size: 1.2 },
    { t: 'arrow', pts: [[35.8, 31.2], [35.2, 31.5]], col: '#1f5f43', a: .5, b: .65 }, { t: 'arrow', pts: [[34.4, 32.2], [34.9, 31.8]], col: '#6a1f45', a: .5, b: .65 },
    { t: 'pulse', k: 'ajn', a: .66, b: 1 },
  ]),
  byz_muster: R([27, 43, 31, 42], [
    { t: 'city', k: 'antioch', a: .02, b: .14, big: 1 },
    { t: 'token', at: [30.2, 38.6], kind: 'b', label: 'الروم', a: .14, b: .28, size: 1.1 }, { t: 'arrow', pts: [[30.2, 38.6], [33, 37.6], [36.1, 36.2]], col: '#6a1f45', a: .26, b: .46 },
    { t: 'token', at: [41, 39.2], kind: 'a', label: 'الأرمن · باهان', a: .34, b: .48 }, { t: 'arrow', pts: [[41, 39.2], [39, 37.8], [36.1, 36.2]], col: '#2c4a86', a: .46, b: .66 },
    { t: 'token', at: [36.8, 32.8], kind: 'g', label: 'غسّان · جبلة', a: .54, b: .68 }, { t: 'arrow', pts: [[36.8, 32.8], [36.7, 34.6], [36.3, 36.2]], col: '#8a5a1a', a: .66, b: .86 },
    { t: 'pulse', k: 'antioch', a: .8, b: 1 },
  ]),
  byz_plan: R([33.8, 39.5, 31, 37.4], [
    { t: 'city', k: 'antioch', a: .02, b: .1 }, { t: 'city', k: 'homs', a: .04, b: .12 }, { t: 'city', k: 'damascus', a: .04, b: .12 }, { t: 'city', k: 'tiberias', a: .04, b: .12 }, { t: 'city', k: 'ajn', a: .04, b: .12 },
    { t: 'token', at: [36.72, 34.5], kind: 'm', label: '', a: .12, b: .22, size: .7 }, { t: 'token', at: [36.0, 33.2], kind: 'm', label: '', a: .12, b: .22, size: .7 }, { t: 'token', at: [35.4, 32.2], kind: 'm', label: '', a: .12, b: .22, size: .7 }, { t: 'token', at: [35.0, 31.5], kind: 'm', label: '', a: .12, b: .22, size: .7 },
    { t: 'arrow', pts: [[36.16, 36.2], [36.6, 35.4], [36.72, 34.73]], col: '#6a1f45', a: .26, b: .42 },
    { t: 'arrow', pts: [[36.16, 36.2], [35.7, 35.2], [35.4, 34.0], [35.3, 32.8]], col: '#6a1f45', a: .38, b: .58 },
    { t: 'arrow', pts: [[36.16, 36.2], [37.2, 35.0], [37.0, 33.6], [36.29, 33.51]], col: '#6a1f45', a: .5, b: .7 },
    { t: 'arrow', pts: [[33.8, 36.6], [34.0, 34.0], [34.4, 32.4], [34.8, 31.7]], col: '#6a1f45', a: .6, b: .8 },
    { t: 'cross', at: [36.0, 33.8], a: .78, b: .86 }, { t: 'cross', at: [35.2, 33.0], a: .82, b: .9 }, { t: 'cross', at: [35.2, 32.0], a: .86, b: .94 },
  ]),
  withdrawal: R([34.2, 38.4, 31.5, 35.4], [
    { t: 'city', k: 'homs', a: .02, b: .1 }, { t: 'city', k: 'damascus', a: .02, b: .1 }, { t: 'city', k: 'tiberias', a: .02, b: .1, dy: -24 }, { t: 'city', k: 'jabiya', a: .2, b: .3 }, { t: 'city', k: 'yarmouk', a: .5, b: .6, big: 1 },
    { t: 'arrow', pts: [[36.72, 34.73], [36.4, 34.0], [36.2, 33.4], [35.97, 33.05]], col: '#1f5f43', a: .1, b: .42 },
    { t: 'arrow', pts: [[36.29, 33.51], [36.1, 33.3], [35.97, 33.05]], col: '#1f5f43', a: .14, b: .4 },
    { t: 'arrow', pts: [[35.53, 32.79], [35.6, 32.95], [35.97, 33.05]], col: '#1f5f43', a: .14, b: .4 },
    { t: 'arrow', pts: [[35.97, 33.05], [35.98, 32.9], [35.95, 32.72]], col: '#1f5f43', a: .5, b: .75, w: 12 },
    { t: 'arrow', pts: [[36.5, 35.4], [36.4, 34.2], [36.2, 33.4], [36.0, 33.1]], col: '#6a1f45', a: .45, b: .85, dash: [14, 10] },
    { t: 'token', at: [35.95, 32.72], kind: 'm', label: '', a: .78, b: .9, size: .9 },
  ]),
  after: R([33.2, 39.5, 28.8, 37.4], [
    { t: 'region', poly: LEVANT_GREEN, col: 'rgba(31,95,67,.40)', a: .3, b: .7 },
    { t: 'city', k: 'yarmouk', a: .02, b: .1, big: 1 },
    { t: 'arrow', pts: [[35.95, 32.72], [36.1, 33.1], [36.29, 33.51]], col: '#1f5f43', a: .1, b: .26 }, { t: 'city', k: 'damascus', a: .2, b: .3 },
    { t: 'arrow', pts: [[36.29, 33.51], [36.6, 34.2], [36.72, 34.73]], col: '#1f5f43', a: .26, b: .42 }, { t: 'city', k: 'homs', a: .36, b: .46 },
    { t: 'arrow', pts: [[36.72, 34.73], [36.5, 35.5], [36.16, 36.2]], col: '#1f5f43', a: .42, b: .58 }, { t: 'city', k: 'antioch', a: .52, b: .6 },
    { t: 'arrow', pts: [[35.95, 32.72], [35.6, 32.2], [35.22, 31.77]], col: '#1f5f43', a: .5, b: .68 }, { t: 'city', k: 'jerus', a: .62, b: .72, big: 1 },
    { t: 'text', at: [36.9, 31.2], s: 'الشام', size: 62, col: '#143a28', a: .7, b: 1 },
  ]),

  // ── local battlefield ──
  battlefield: L([
    { t: 'fadein', a: 0, b: .1 },
    { t: 'camp', at: [330, 270], kind: 'b', label: 'معسكر الروم', a: .35, b: .55 }, { t: 'camp', at: [850, 280], kind: 'm', label: 'معسكر المسلمين', a: .5, b: .7 },
    { t: 'text', at: [590, 270], s: 'السهل', size: 34, col: 'rgba(60,40,16,.7)', a: .6, b: .8 },
    { t: 'pulse', at: [150, 58], a: .78, b: 1 },
  ]),
  kardus: L([
    { t: 'grid', at: [860, 100], rows: 5, cols: 4, kind: 'm', a: .08, b: .38 },   // many small blocks = the kardus
    { t: 'label', at: [650, 40], s: 'ميمنة · عمرو وشرحبيل', a: .42, b: .6, col: '#1f3d2c' },
    { t: 'label', at: [650, 505], s: 'ميسرة · يزيد', a: .5, b: .66, col: '#1f3d2c' },
    { t: 'label', at: [780, 245], s: 'القلب · أبو عبيدة', a: .58, b: .74, col: '#1f3d2c' },
    { t: 'token', at: [930, 300], kind: 'p', label: 'خالد · الاحتياط', a: .72, b: .9, size: 1.1 },
    { t: 'bytz', at: [470, 280], a: .05, b: .3 },
  ]),
  day1: L([
    { t: 'line', who: 'b', a: 0, b: .12 }, { t: 'line', who: 'm', a: 0, b: .12 },
    { t: 'arrow', pts: [[560, 290], [660, 300]], col: '#6a1f45', a: .18, b: .5 }, { t: 'arrow', pts: [[660, 300], [570, 292]], col: '#8a8a7a', a: .55, b: .85, dash: [12, 9] },
    { t: 'label', at: [590, 400], s: 'جسّ نبض… ثم عودة', a: .55, b: .9, col: '#3a2a16' },
  ]),
  day2: L([
    { t: 'line', who: 'b', a: 0, b: .08 }, { t: 'line', who: 'm', a: 0, b: .08 },
    { t: 'arrow', pts: [[560, 130], [680, 150], [790, 210]], col: '#6a1f45', a: .15, b: .45, w: 12 }, { t: 'arrow', pts: [[560, 420], [680, 400], [790, 340]], col: '#6a1f45', a: .2, b: .5, w: 12 },
    { t: 'label', at: [640, 60], s: 'الميمنة', a: .4, b: 1, col: '#1f3d2c' }, { t: 'label', at: [640, 470], s: 'الميسرة', a: .45, b: 1, col: '#1f3d2c' },
    { t: 'arrow', pts: [[790, 210], [880, 245]], col: '#1f5f43', a: .5, b: .7 }, { t: 'cross', at: [790, 210], a: .55, b: 1 }, { t: 'cross', at: [790, 340], a: .6, b: 1 },
    { t: 'arrow', pts: [[880, 300], [740, 260], [640, 230]], col: '#1f5f43', a: .72, b: .95, w: 11 },
  ]),
  day3: L([
    { t: 'line', who: 'b', a: 0, b: .08 }, { t: 'line', who: 'm', a: 0, b: .08 },
    { t: 'arrow', pts: [[560, 130], [690, 170], [780, 230]], col: '#6a1f45', a: .12, b: .4, w: 15 }, { t: 'arrow', pts: [[560, 200], [700, 215], [790, 245]], col: '#6a1f45', a: .2, b: .46, w: 13 },
    { t: 'pulse', at: [740, 235], a: .46, b: 1 }, { t: 'label', at: [700, 330], s: 'الثغرة بين الميمنة والقلب', a: .5, b: 1, col: '#7a1010' },
    { t: 'arrow', pts: [[900, 330], [800, 275], [740, 235]], col: '#1f5f43', a: .6, b: .88, w: 12 }, { t: 'arrow', pts: [[900, 120], [780, 200], [730, 230]], col: '#1f5f43', a: .66, b: .9, w: 11 },
    { t: 'label', at: [900, 70], s: 'خالد يغطّي الثغرة', a: .7, b: 1, col: '#1f3d2c' },
  ]),
  day4: L([
    { t: 'line', who: 'b', a: 0, b: .06 }, { t: 'line', who: 'm', a: 0, b: .06 },
    { t: 'token', at: [520, 120], kind: 'a', label: 'الأرمن', a: .06, b: .2, size: 1.15 }, { t: 'token', at: [520, 205], kind: 'g', label: 'غسّان', a: .1, b: .24, size: 1.15 },
    { t: 'arrow', pts: [[560, 120], [700, 165], [790, 215]], col: '#2c4a86', a: .22, b: .5, w: 16 }, { t: 'arrow', pts: [[560, 205], [700, 235], [800, 270]], col: '#8a5a1a', a: .26, b: .54, w: 16 },
    { t: 'cross', at: [760, 190], a: .55, b: 1 }, { t: 'cross', at: [775, 255], a: .6, b: 1 },
    { t: 'token', at: [920, 330], kind: 'p', label: '٤٠٠ فارس', a: .66, b: .8, size: .95 }, { t: 'arrow', pts: [[920, 330], [840, 290], [770, 250]], col: '#8f6a12', a: .78, b: .96, w: 12 },
  ]),
  cavalry_mass: L([
    { t: 'tokens', pts: [[930, 140], [940, 220], [920, 300], [945, 380], [930, 450]], kind: 'p', a: .05, b: .3, size: .7 },
    { t: 'merge', from: [[930, 140], [940, 220], [920, 300], [945, 380], [930, 450]], to: [820, 300], a: .3, b: .62 },
    { t: 'token', at: [820, 300], kind: 'p', label: 'نحو ٨٠٠٠ فارس · كتلة واحدة', a: .6, b: .75, size: 1.7 },
    { t: 'pulse', at: [820, 300], a: .72, b: 1 },
  ]),
  bridge_night: L([
    { t: 'night', a: 0, b: .2 },
    { t: 'token', at: [880, 330], kind: 'p', label: 'ضرار · ٥٠٠ فارس', a: .08, b: .22, size: .95 },
    { t: 'arrow', pts: [[880, 330], [760, 120], [560, 36], [330, 38], [165, 58]], col: '#8f6a12', a: .22, b: .88, w: 11 },
    { t: 'pulse', at: [150, 58], a: .85, b: 1 },
  ]),
  day6a: L([
    { t: 'line', who: 'b', a: 0, b: .06, cav: 1 }, { t: 'line', who: 'm', a: 0, b: .06 },
    { t: 'token', at: [820, 300], kind: 'p', label: '٨٠٠٠ فارس', a: .06, b: .16, size: 1.5 },
    { t: 'arrow', pts: [[820, 300], [700, 200], [575, 110]], col: '#8f6a12', a: .18, b: .52, w: 17 },
    { t: 'arrow', pts: [[570, 120], [470, 80], [330, 36]], col: '#6a1f45', a: .55, b: .9, w: 11, dash: [12, 9] },
    { t: 'label', at: [430, 150], s: 'فرسان الروم ينفصلون وينسحبون', a: .6, b: 1, col: '#6a1f45' },
  ]),
  day6b: L([
    { t: 'line', who: 'b', a: 0, b: .06 }, { t: 'closing', a: .1, b: .6 },
    { t: 'arrow', pts: [[880, 300], [720, 300], [585, 300]], col: '#1f5f43', a: .12, b: .5, w: 14 }, { t: 'arrow', pts: [[700, 440], [610, 400], [580, 360]], col: '#1f5f43', a: .22, b: .56, w: 13 },
    { t: 'cross', at: [165, 58], a: .5, b: 1 }, { t: 'label', at: [330, 470], s: 'محصورون: الوادي خلفهم', a: .6, b: 1, col: '#6a1f45' },
  ]),
};
// small pictures: fort icon
function fort(ctx, x, y, a) { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = '#7a3b3b'; ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.rect(x - 11, y - 9, 22, 18); ctx.fill(); ctx.stroke(); for (let i = -1; i <= 1; i++) { ctx.fillRect(x + i * 8 - 3, y - 15, 6, 6); } ctx.restore(); }

// ───────── renderer ─────────
export function drawMap(ctx, name, p, t) {
  const m = MAPS[name]; if (!m) return;
  const V = viewFor(m.view, m.mode);
  const loc = m.mode === 'local';
  if (loc) localBase(ctx, V, p); else regionBase(ctx, V, m.view);
  const X = loc ? V.x : V.x, Y = loc ? V.y : V.y;
  const P = pts => pts.map(([x, y]) => [X(x), Y(y)]);
  const sideLine = (who, f, cav) => {
    const xs = who === 'b' ? 560 : 650, kind = who === 'b' ? 'b' : 'm';
    [[110, 'm'], [190, 'm'], [270, 'm'], [350, 'm'], [430, 'm']].forEach(([y], i) => { const a = ss(clamp(f * 5 - i * .6)); token(ctx, X(xs), Y(y), kind, '', .82, a, { pop: f * 4 - i * .4, t }); });
  };
  for (const op of m.ops) {
    const f = seg(p, op.a, op.b), fe = ss(f);
    if (op.t === 'region') { if (f > 0) { ctx.save(); ctx.globalAlpha = fe; path(ctx, V, op.poly, true); ctx.fillStyle = op.col; ctx.fill(); ctx.strokeStyle = op.col.replace(/[\d.]+\)$/, '.9)'); ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); } }
    else if (op.t === 'text') text(ctx, op.s, X(op.at[0]), Y(op.at[1]), op.size, op.col, { a: fe, halo: 'rgba(232,214,168,.8)' });
    else if (op.t === 'label') text(ctx, op.s, X(op.at[0]), Y(op.at[1]), 30, op.col, { a: fe });
    else if (op.t === 'city') { const c = C(op.k); if (c) city(ctx, X(c[0]), Y(c[1]), c[2], fe, { big: op.big, dy: op.dy }); }
    else if (op.t === 'pulse') { if (f > 0 && p < 1) { const c = op.k ? C(op.k) : null; const x = c ? X(c[0]) : X(op.at[0]), y = c ? Y(c[1]) : Y(op.at[1]); pulse(ctx, x, y, (p - op.a) * 1.4); } }
    else if (op.t === 'arrow') arrow(ctx, P(op.pts), eo(f), op.col, op.w || 9, { dash: op.dash, a: op.dash ? .85 : 1 });
    else if (op.t === 'forts') { op.pts.forEach(([lon, lat], i) => fort(ctx, X(lon), Y(lat), ss(clamp(f * op.pts.length - i)))); }
    else if (op.t === 'token') {
      if (f > 0) { let x = X(op.at[0]), y = Y(op.at[1]); if (op.from) { const u = ss(clamp(f * 1.6)); x = X(op.from[0]) + (x - X(op.from[0])) * u; y = Y(op.from[1]) + (y - Y(op.from[1])) * u; } token(ctx, x, y, op.kind, op.label, op.size || 1, 1, { pop: f * 2.2, t }); }
    }
    else if (op.t === 'tokens') op.pts.forEach(([x, y], i) => token(ctx, X(x), Y(y), op.kind, '', op.size || 1, ss(clamp(f * op.pts.length - i)), { t }));
    else if (op.t === 'merge') { if (f > 0 && f < 1) op.from.forEach(([x, y]) => token(ctx, X(x + (op.to[0] - x) * eo(f)), Y(y + (op.to[1] - y) * eo(f)), 'p', '', .7, 1 - ss(clamp((f - .75) * 4)), { t })); }
    else if (op.t === 'cross') cross(ctx, X(op.at[0]), Y(op.at[1]), 18, fe);
    else if (op.t === 'camp') {
      if (f > 0) { const x = X(op.at[0]), y = Y(op.at[1]); ctx.save(); ctx.globalAlpha = fe; for (let i = 0; i < 9; i++) { const tx = x + (i % 3 - 1) * 54, ty = y + (Math.floor(i / 3) - 1) * 44; ctx.fillStyle = op.kind === 'b' ? '#8a4a5a' : '#2b6b4f'; ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(tx - 20, ty + 14); ctx.lineTo(tx, ty - 18); ctx.lineTo(tx + 20, ty + 14); ctx.closePath(); ctx.fill(); ctx.stroke(); } ctx.restore(); text(ctx, op.label, x, y + 92, 30, '#2a1a0a', { a: fe }); }
    }
    else if (op.t === 'grid') { for (let r = 0; r < op.rows; r++) for (let c = 0; c < op.cols; c++) { const i = r * op.cols + c, a = ss(clamp(f * op.rows * op.cols - i)); token(ctx, X(op.at[0] + 0 - c * 78 + 30), Y(op.at[1] + r * 70 + 20), op.kind, '', .55, a, { t }); } }
    else if (op.t === 'bytz') { if (f > 0) { for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) token(ctx, X(op.at[0] - c * 70 + 40), Y(op.at[1] - 160 + r * 70), 'b', '', .55, ss(clamp(f * 15 - (r * 3 + c))), { t }); } }
    else if (op.t === 'line') { if (f > 0) sideLine(op.who, f, op.cav); }
    else if (op.t === 'closing') { if (f > 0) { ctx.save(); ctx.globalAlpha = ss(f) * .9; ctx.strokeStyle = '#1f5f43'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.setLineDash([22, 14]); ctx.beginPath(); ctx.moveTo(X(640), Y(40)); ctx.lineTo(X(640), Y(470)); ctx.stroke(); ctx.beginPath(); ctx.moveTo(X(260), Y(480)); ctx.lineTo(X(900), Y(480)); ctx.stroke(); ctx.restore(); } }
    else if (op.t === 'night') { /* handled below */ }
    else if (op.t === 'fadein') { /* nothing */ }
  }
  if (m.ops.some(o => o.t === 'night')) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(70,90,150,${.55 * ss(clamp(p * 5))})`; ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h); ctx.restore(); }
}
