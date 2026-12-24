// The product's board, 68 × 100 mm: one layout drives the pads, the copper, the solder mask, the silkscreen and where every part stands.
import * as THREE from 'three';
import { V, G, M, mat, mesh, box, cyl, lathe, at, rot, canvasTex, txt, noiseTex } from './kit.js';
import * as Q from './parts.js';
import { clamp, lerp, mulberry } from '/core/lib.js';
export const BW = 68, BD = 100, BT = 1.6;
const X0 = -BW / 2, Z0 = -BD / 2;
// id: [x, z, rotation°, lift above the board]
export const POS = { J1: [-26, -44, 180, 0], F1: [-6, -43, 0, 0], J2: [22, -44, 180, 0], U1: [-14, -24, 0, 0], K1: [20.5, -20, 0, 0], C1: [-25, -4, 0, 0], U2: [-12, 0, 0, 0], U3: [4, 37, 0, 0], D2: [26.5, 43, 0, 0], R1: [26.5, 31, 90, 0], J3: [-28, 32, 90, 0], Q1: [15, 6, 0, 0], D1: [23, -4, 180, 0], USB: [-15, 46.4, 0, 0], SW1: [-15, 34, 0, 0], R2: [15.2, 13, 0, 0], C2: [-17, 8, 90, 0], C3: [-8.5, 20, 90, 0], R3: [17, 38, 90, 0], R4: [-22, 20, 0, 0], C4: [-3, -5, 0, 0] };
export const NAMES = { J1: 'دخل 230V', F1: 'فيوز', J2: 'خرج الدينمو', U1: 'محوّل الطاقة', K1: 'ريليه', C1: 'مكثّف', U2: 'منظّم الجهد', U3: 'الشريحة ESP32', D2: 'لمبة', R1: 'مقاومة', J3: 'الحسّاس', Q1: 'ترانزستور', D1: 'دايود' };
export const MAKE = { J1: () => Q.terminal(2), F1: () => Q.fuse(), J2: () => Q.terminal(2), U1: () => Q.acdc(), K1: () => Q.relay(), C1: () => Q.elcap(4, 11.5, '#1d3566', '470µF'), U2: () => Q.regulator(), U3: () => Q.esp32(), D2: () => Q.led('#35e06a'), R1: () => Q.resistor(), J3: () => Q.jst(4), Q1: () => Q.transistor(), D1: () => Q.diode(), USB: () => Q.usb(), SW1: () => Q.button(M.red), R2: () => Q.smdR('102'), C2: () => Q.smd(2, 1.25, .9, M.ceramic), C3: () => Q.smd(2, 1.25, .9, M.ceramic), R3: () => Q.smdR('103'), R4: () => Q.smdR('103'), C4: () => Q.smd(3.2, 1.6, 1.1, M.ceramic) };
const HOLES = [[-31, 14], [31, 14], [-31, 47], [31, 47], [31, -32.5], [-31.2, -35.6]];
// copper on top: [width, points]
export const NETS = [
  [2.6, [-28.5, -44], [-28.5, -47.6], [-16.5, -47.6], [-13.8, -45.6]], [2.6, [1.8, -40.4], [1.8, -37.2], [-24.5, -37.2], [-29, -32.5], [-29, -26.5]], [2.6, [1.8, -40.4], [6.5, -36], [10.2, -30], [10.2, -20], [13.3, -14]], [2.8, [27.7, -26], [27.7, -34], [24.5, -40], [24.5, -44]],
  [1.8, [1, -16.5], [1, -11], [-2, -9.5], [-20, -9.5], [-23, -6.5], [-23, -4]], [1.8, [-23, -4], [-20, 2.1], [-14.3, 2.1]], [1.6, [1, -11], [9, -11], [13.3, -8], [17.9, -4]], [1.6, [17.9, -4], [17.9, -9.5], [13.3, -14]],
  [1.2, [-12, -2.1], [-6.5, -2.1], [-4.6, 0], [-4.6, 18]], [1.2, [-4.6, 18], [-4.6, 27.3]], [1.2, [-4.6, 9], [-15, 9], [-17, 9]],
  [.4, [12.8, 30], [17.2, 26], [17.2, 15.5], [16, 13]], [.4, [14.2, 13], [13, 11.4], [13, 7.6], [15, 6.1]], [.9, [17, 6], [22, 2.5], [28.1, 0], [28.1, -4]], [.9, [28.1, -4], [30.8, -7], [30.8, -10], [27.7, -14]],
  [.4, [12.8, 33.8], [16, 33.8], [20.5, 27.5], [26.5, 25.9]], [.5, [26.5, 36.1], [25.2, 38], [25.2, 43]], [.4, [-4.8, 31.3], [-9.5, 28], [-20, 28], [-25, 28.3], [-28, 28.3]], [.4, [-4.8, 32.6], [-9, 30], [-19.5, 30], [-23.5, 33.2], [-28, 33.2]],
  [.4, [-4.8, 40.2], [-8, 40.2], [-13, 42.4]], [.4, [-4.8, 41.5], [-7.5, 41.5], [-12, 43.4]], [.35, [-4.8, 35], [-9, 35], [-12.8, 35]], [.35, [-28, 30.7], [-24, 24], [-22, 20]], [.35, [12.8, 37.6], [17, 37.6]],
];
export const WIDE = [0, 1, 2, 3], THIN = [11, 12, 15, 17, 18];
// through-hole pads [x, z, r] from the parts' own legs
export const PADS = [
  [-28.54, -44, 1.6], [-23.46, -44, 1.6], [19.46, -44, 1.6], [24.54, -44, 1.6], [-13.8, -40.4, 1.2], [-13.8, -45.6, 1.2], [1.8, -40.4, 1.2], [1.8, -45.6, 1.2], [-29, -26.5, 1.25], [-29, -21.5, 1.25], [1, -31.5, 1.25], [1, -16.5, 1.25],
  [13.3, -14, 1.3], [13.3, -26, 1.3], [27.7, -14, 1.3], [27.7, -26, 1.3], [20.5, -26.4, 1.3], [-27, -4, 1.05], [-23, -4, 1.05], [25.23, 43, .95], [27.77, 43, .95], [26.5, 25.92, .95], [26.5, 36.08, .95], [13, 6.1, .85], [15, 6.1, .85], [17, 6.1, .85], [17.92, -4, 1.05], [28.08, -4, 1.05], [-28, 28.25, .95], [-28, 30.75, .95], [-28, 33.25, .95], [-28, 35.75, .95],
];
const SMDP = [];   // [x, z, w, d]
for (let i = 0; i < 14; i++) for (const s of [-1, 1]) SMDP.push([4 + s * 9.1, 37 - 12.75 + 2.5 + i * 1.27, 1.7, .85]); for (let i = 0; i < 10; i++) SMDP.push([4 - 9 + 3.3 + i * 1.27, 24.2, .85, 1.7]);
for (const x of [-14.3, -12, -9.7]) SMDP.push([x, 3, 1.1, 1.9]); SMDP.push([-12, -3, 3.6, 1.9]);
for (const [id, w, d] of [['R2', 1, 1.4], ['C2', 1, 1.4], ['C3', 1, 1.4], ['R3', 1, 1.4], ['R4', 1, 1.4], ['C4', 1.2, 1.8]]) { const [x, z, r] = POS[id], o = id === 'C4' ? 1.4 : .9; for (const s of [-1, 1]) SMDP.push(r ? [x, z + s * o, d, w] : [x + s * o, z, w, d]); }
for (const s of [-1, 1]) for (const q of [-1, 1]) SMDP.push([-15 + s * 2.2, 34 + q * 3.6, 1.2, 1.9]); for (let i = 0; i < 8; i++) SMDP.push([-17.6 + i * .75, 42.6, .4, 1.4]);
export const PASTE = SMDP;
const outline = () => { const s = new THREE.Shape(), r = 3, a = BW / 2, b = BD / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); for (const [x, z] of HOLES) { const h = new THREE.Path(); h.absarc(x, -z, 1.6, 0, 7); s.holes.push(h); } return s; };
const stroke = (g, n, w) => { g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); n.slice(1).forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); };
const PX = 20;
function paint(kind) {   // kind: 'mask' finished top, 'bare' laminate, 'back' finished bottom. Returns {map, orm, bump}
  const mk = (f, srgb) => canvasTex(BW * PX, BD * PX, g => { g.scale(PX, PX); g.translate(-X0, -Z0); f(g); }, srgb);
  const R = mulberry(9), back = kind === 'back', cx = back ? -1 : 1;
  const pads = (g, ring, hole, smd) => { if (smd && !back) { g.fillStyle = smd; for (const [x, z, w, d] of SMDP) g.fillRect(x - w / 2, z - d / 2, w, d); } for (const [x, z, r] of PADS) { g.fillStyle = ring; g.beginPath(); g.arc(cx * x, z, r, 0, 7); g.fill(); g.fillStyle = hole; g.beginPath(); g.arc(cx * x, z, r * .48, 0, 7); g.fill(); } for (const [x, z] of HOLES) { g.strokeStyle = ring; g.lineWidth = .9; g.beginPath(); g.arc(cx * x, z, 2.4, 0, 7); g.stroke(); } };
  const vias = g => { const r = mulberry(4); for (let i = 0; i < 46; i++) { const x = -31 + r() * 62, z = 14 + r() * 33; g.beginPath(); g.arc(x, z, .3, 0, 7); g.fill(); } };
  if (kind === 'bare') { const map = mk(g => { g.fillStyle = '#6d6444'; g.fillRect(X0, Z0, BW, BD); for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${R() > .5 ? '255,240,190' : '70,55,20'},${R() * .07})`; g.fillRect(X0 + R() * BW, Z0 + R() * BD, .15, 1.2); g.fillRect(X0 + R() * BW, Z0 + R() * BD, 1.2, .15); } g.fillStyle = '#2b2410'; for (const [x, z, r] of PADS) { g.beginPath(); g.arc(x, z, r * .5, 0, 7); g.fill(); } }, true); return { map }; }
  const gnd = g => { g.fillRect(X0 + 1, 9.5, BW - 2, BD / 2 - 10.4); g.fillRect(X0 + 1, -7, 24, 17); };
  const map = mk(g => {
    g.fillStyle = '#0c5a34'; g.fillRect(X0, Z0, BW, BD); g.fillStyle = '#0f6a3e'; gnd(g);
    if (back) { g.strokeStyle = '#128049'; for (const n of [[2.6, [23.46, -44], [23.46, -39], [32, -31], [32, -21.5], [29, -21.5]], [2.6, [23.46, -44], [20, -48], [-15, -48], [-19.46, -44]], [1.4, [-1, -31.5], [6, -8], [12, 8]], [.5, [-26.5, 36], [-10, 24], [10, 20]], [1.2, [27, -4], [27, 6], [20, 12]]]) stroke(g, n, n[0]); }
    else { g.strokeStyle = '#0a4a2b'; NETS.forEach(n => stroke(g, n, n[0] + .7)); g.strokeStyle = '#15894f'; NETS.forEach(n => stroke(g, n, n[0])); }
    g.fillStyle = '#0a4a2b'; vias(g);
    if (!back) { g.fillStyle = '#093d24'; g.fillRect(-32, -8.6, 45, 1.0); }
    // silkscreen
    const W = '#eef2ea'; g.strokeStyle = W; g.lineWidth = .22; const rc = (x, z, w, d) => g.strokeRect(x - w / 2, z - d / 2, w, d);
    if (!back) {
      rc(-26, -44, 11, 8.8); rc(22, -44, 11, 8.8); rc(-14, -24, 35, 21); rc(20.5, -20, 20, 16.5); rc(-6, -43, 21.4, 6.6); g.beginPath(); g.arc(-25, -4, 4.5, 0, 7); g.stroke(); rc(26.5, 31, 3, 7.4); rc(23, -4, 6.4, 3.4); g.beginPath(); g.arc(26.5, 43, 3.3, 0, 7); g.stroke(); rc(-28, 32, 7, 13.4); g.beginPath(); g.arc(15, 5.4, 3, Math.PI * .85, Math.PI * 2.15); g.stroke();
      const L = (s, x, z, k = 1.9) => txt(g, s, x, z, k, W, 700); L('J1', -30, -38.4); L('F1', -6, -38.6); L('J2', 28.6, -38.4); L('U1', 1.8, -12.2); L('K1', 9, -10.4, 1.7); L('C1', -30.6, 1.4); L('U2', -7, 1.4, 1.6); L('ESP32', 4, 21, 2); L('D2', 21.6, 45); L('R1', 22.8, 31); L('Q1', 10.2, 4, 1.7); L('D1', 23, -.9, 1.6); L('SENSOR', -23.2, 24.2, 1.5); L('R2', 11.7, 14.6, 1.4); txt(g, '⚠ 230V ~', -15.5, -11.4, 2.6, '#f7d23c', 900); L('+', -20.2, -7.6, 2.4); L('TANK CONTROLLER v1', -2, 16.7, 1.7);
      g.setLineDash([1.2, .8]); g.strokeStyle = '#f7d23c'; g.lineWidth = .3; g.beginPath(); g.moveTo(-33, -7); g.lineTo(9, -7); g.stroke(); g.setLineDash([]);
    }
    pads(g, '#b4b9bb', '#15110a', '#aeb3b5');
  }, true);
  const orm = mk(g => { g.fillStyle = 'rgb(0,95,0)'; g.fillRect(X0, Z0, BW, BD); pads(g, 'rgb(0,80,235)', 'rgb(0,220,0)', 'rgb(0,85,235)'); }, false);
  const bump = mk(g => { g.fillStyle = '#606060'; g.fillRect(X0, Z0, BW, BD); g.fillStyle = '#808080'; gnd(g); g.strokeStyle = '#a8a8a8'; if (!back) NETS.forEach(n => stroke(g, n, n[0])); pads(g, '#c8c8c8', '#000', '#b8b8b8'); }, false);
  return { map, orm, bump };
}
const T = {}; const tex = k => T[k] ??= paint(k);
const uvFix = g => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) - X0) / BW, (p.getY(i) + BD / 2) / BD); return g; };
const face = (() => { let g; return () => g ??= uvFix(new THREE.ShapeGeometry(outline(), 20)); })();
const bodyG = (() => { let g; return () => g ??= new THREE.ExtrudeGeometry(outline(), { depth: BT, bevelEnabled: false, curveSegments: 20 }); })();
export const maskMat = (k, o = {}) => { const t = tex(k); return new THREE.MeshPhysicalMaterial({ map: t.map, roughnessMap: t.orm, metalnessMap: t.orm, roughness: 1, metalness: 1, bumpMap: t.bump, bumpScale: 1.1, clearcoat: .35, clearcoatRoughness: .3, ...o }); };
// board: y = 0 is the top surface. opts.bare adds laminate + copper ribbons that can grow, and a mask that wipes across.
export function board(o = {}) {
  const g = G(); const b = mesh(bodyG(), M.fr4); b.rotation.x = -Math.PI / 2; b.position.y = -BT; g.add(b);
  const plane = new THREE.Plane(V(0, 0, 1), 0); const top = mesh(face(), maskMat('mask', o.bare ? { clippingPlanes: [plane] } : {})); top.rotation.x = -Math.PI / 2; top.position.y = .02; g.add(top);
  const bk = mesh(face(), maskMat('back')); bk.rotation.x = Math.PI / 2; bk.rotation.z = 0; bk.position.y = -BT - .02; g.add(bk);
  if (o.bare) {
    const br = mesh(face(), new THREE.MeshStandardMaterial({ map: tex('bare').map, roughness: .7 })); br.rotation.x = -Math.PI / 2; br.position.y = .012; g.add(br);
    const cm = mat.S('#b0603a', .36, 1), rib = NETS.map((n, i) => { const len = []; let L = 0; const pts = n.slice(1); for (let k = 1; k < pts.length; k++) { L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); len.push(L); } const q = G(); const parts = []; const w = n[0]; for (let k = 1; k < pts.length; k++) { const [x0, z0] = pts[k - 1], [x1, z1] = pts[k], l = Math.hypot(x1 - x0, z1 - z0); const s = mesh(new THREE.BoxGeometry(1, .1, w), cm, 0, 0, 0); s.rotation.y = -Math.atan2(z1 - z0, x1 - x0); const e = cyl(w / 2, .1, cm, x1, 0, z1, w / 2, 20), e0 = k === 1 ? cyl(w / 2, .1, cm, x0, 0, z0, w / 2, 20) : null; q.add(s, e); if (e0) q.add(e0); parts.push({ s, e, x0, z0, x1, z1, l, a: k > 1 ? len[k - 2] : 0 }); } q.position.y = .02; g.add(q); return { q, parts, L }; });
    const pc = G(PADS.map(([x, z, r]) => at(mesh(new THREE.RingGeometry(r * .48, r, 24), cm), x, .1, z))); pc.children.forEach(c => { c.rotation.x = -Math.PI / 2; }); const sp = G(SMDP.map(([x, z, w, d]) => mesh(new THREE.BoxGeometry(w, .08, d), cm, x, .05, z))); g.add(pc, sp);
    // copper k(i) 0..1 per net; mask m 0..1 sweeps from the far edge (−z) to the near one
    g.grow = (kf, m) => { rib.forEach((r, i) => { const d = clamp(kf(i)) * r.L; r.q.visible = d > .01 && m < 1; for (const p of r.parts) { const l = clamp(d - p.a, 0, p.l); p.s.visible = l > .01; p.s.scale.x = Math.max(.01, l); p.s.position.set(lerp(p.x0, p.x1, l / p.l / 2), .05, lerp(p.z0, p.z1, l / p.l / 2)); p.e.visible = l >= p.l - .01; } }); const pk = clamp(kf(-1)); pc.visible = sp.visible = pk > .01 && m < 1; pc.scale.y = 1; top.visible = m > 0; g.userData.m = m; };
    g.sync = () => { g.updateWorldMatrix(true, false); const m = g.userData.m ?? 1; const p = V(0, 0, lerp(Z0 - 1, -Z0 + 1, m)).applyMatrix4(g.matrixWorld), n = V(0, 0, -1).transformDirection(g.matrixWorld); plane.setFromNormalAndCoplanarPoint(n, p); };
    g.grow(() => 1, 1);
  }
  return g;
}
// the assembled board; g.userData.parts[id]
export function assembled(skip = []) { const g = board(), parts = {}; for (const id in POS) { if (skip.includes(id)) continue; const p = MAKE[id](); place(p, id); g.add(p); parts[id] = p; } g.userData.parts = parts; return g; }
export function place(p, id) { const [x, z, r, y] = POS[id]; p.position.set(x, y, z); p.rotation.set(0, r * Math.PI / 180, 0); return p; }
// solder fillets under the board for every through-hole pad
export function fillets(k = 1) { const g = G(); g.userData.list = []; for (const [x, z, r] of PADS) { const f = lathe(Array.from({ length: 15 }, (_, i) => { const u = i / 14, q = r * .3 + .08; return [q + (r * .97 - q) * (1 - u) ** 2.3, -1.45 * (1 - (1 - u) ** 1.25)]; }).reverse(), M.solder, x, -BT, z, 40); f.scale.y = k; g.add(f); g.userData.list.push(f); } return g; }
