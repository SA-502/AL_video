// Electronic parts at their real package sizes (mm). Origin: centre of the footprint, y = 0 at the board surface; leads go below y = 0.
import * as THREE from 'three';
import { V, G, M, mat, mesh, box, cyl, lathe, tube, sphere, rot, at, decal, txt, canvasTex, glow, curve } from './kit.js';
import { mulberry, clamp, lerp } from '/core/lib.js';
const { S, P } = mat, PI = Math.PI;
const lead = (x, z, y0, y1, r = .3, m = M.tin) => cyl(r, y1 - y0, m, x, y0, z, r, 12);

// ESP32 module, 18 × 25.5 × 3.1. The shield lifts to show the processor, the flash memory and the antenna.
export function esp32() {
  const g = G(), pcb = box(18, .8, 25.5, S('#15181c', .55), 0, 0, 0, .1); g.add(pcb);
  const ant = decal(18, 6.6, 40, (c) => { c.strokeStyle = '#d9a55c'; c.lineWidth = .55; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(1.2, 6.4); let x = 1.2; for (let i = 0; i < 7; i++) { c.lineTo(x, .9); c.lineTo(x + 1.1, .9); c.lineTo(x + 1.1, 4.6); c.lineTo(x + 2.2, 4.6); x += 2.2; } c.stroke(); }, { metal: .7, rough: .35 });
  ant.position.set(0, .82, 9.4); g.add(ant);
  const pads = decal(18, 25.5, 24, (c) => { c.fillStyle = '#d9b065'; for (let i = 0; i < 14; i++) for (const x of [0, 16.8]) c.fillRect(x, 2.1 + i * 1.27, 1.2, .8); for (let i = 0; i < 10; i++) c.fillRect(2.9 + i * 1.27, 0, .8, 1.2); }, { metal: .9, rough: .3 });
  pads.position.y = .815; g.add(pads);
  // inside
  const chip = G(box(6, .95, 6, M.epoxy, 0, .8, 0, .08)); const die = decal(6, 6, 40, c => { c.fillStyle = 'rgba(200,205,212,.85)'; c.beginPath(); c.arc(.8, .8, .28, 0, 7); c.fill(); txt(c, 'ESP32', 3, 3.1, 1.5, 'rgba(225,228,232,.92)', 900); }); die.position.y = 1.77; chip.add(die); chip.position.set(-1.6, 0, -3.4);
  const flash = G(box(5.2, 1.5, 5.2, M.epoxy, 0, .8, 0, .1), [-1, 1].flatMap(s => [0, 1, 2, 3].map(i => box(1.3, .2, .42, M.tin, s * 3, .85, -1.9 + i * 1.27, 0)))); flash.position.set(3.9, 0, 2.9);
  const xtal = G(box(3.2, .9, 2.5, M.steel, 0, .8, 0, .2)); xtal.position.set(-4.6, 0, 3.4);
  const R = mulberry(5); const bits = G(Array.from({ length: 15 }, (_, i) => { const x = -6.4 + (i % 5) * 1.35, z = 5.6 - Math.floor(i / 5) * 1.05; const q = G(box(1, .45, .5, R() > .5 ? M.ceramic : M.black, 0, .8, 0, .04), box(.22, .47, .52, M.tin, -.42, .8, 0, 0), box(.22, .47, .52, M.tin, .42, .8, 0, 0)); q.position.set(i < 5 ? 3 + (i % 3) * 1.7 - 1.6 : x, 0, i < 5 ? -8 + Math.floor(i / 3) * 1.1 : z + .7); return q; }));
  g.add(chip, flash, xtal, bits);
  const can = G(box(15.8, 2.3, 17.6, M.steel, 0, .8, -2.6, .35)); const mark = decal(15.8, 17.6, 26, c => { txt(c, 'ESP32', 7.9, 6.6, 3.7, 'rgba(38,42,48,.92)', 900); txt(c, 'Wi-Fi + Bluetooth', 7.9, 10.2, 1.35, 'rgba(38,42,48,.85)', 700); c.strokeStyle = 'rgba(38,42,48,.5)'; c.lineWidth = .12; c.strokeRect(1.2, 1.2, 13.4, 15.2); }, { rough: .5, metal: .4 }); mark.position.set(0, 3.115, -2.6); can.add(mark); g.add(can);
  g.userData = { can, chip, flash, ant, pcb, hot: chip.children[0] }; return g;
}
// AC → DC module, 34 × 20 × 15 with a see-through mode: transformer, bridge, capacitors
export function acdc() {
  const g = G(), shellM = P('#25282d', .42, 0, .25, { transparent: true }); const shell = box(34, 15, 20, shellM, 0, .4, 0, .8); g.add(shell);
  const lab = decal(34, 20, 26, c => { txt(c, 'AC → DC', 17, 5.2, 3.6, '#f1f1ec', 900); txt(c, 'IN  100–240V ~  50/60Hz', 17, 10.2, 1.9, '#e8e8e2'); txt(c, 'OUT  5V ⎓  600mA', 17, 14, 2.1, '#ffd34d'); c.strokeStyle = 'rgba(240,240,235,.5)'; c.lineWidth = .18; c.strokeRect(1.3, 1.3, 31.4, 17.4); }); lab.position.y = 15.42; g.add(lab);
  const inn = G(); const ferr = S('#3a3d42', .7), tape = P('#e9c13b', .4, 0, .3);
  inn.add(box(11, 1, 17, M.fr4, 0, 0, 0, 0)); inn.children[0].scale.set(3, 1, 1);
  const tr = G(box(12, 2.2, 11, ferr, 0, 1.4, 0, .2), box(12, 2.2, 11, ferr, 0, 10, 0, .2), box(2, 9, 11, ferr, -5.6, 1.6, 0, .2), box(2, 9, 11, ferr, 5.6, 1.6, 0, .2));
  const prim = G(), sec = G(); for (let i = 0; i < 9; i++) prim.add(at(rot(mesh(new THREE.TorusGeometry(3.3, .26, 8, 40), M.copper), PI / 2), 0, 3.6 + i * .42, 0)); for (let i = 0; i < 4; i++) sec.add(at(rot(mesh(new THREE.TorusGeometry(3.5, .42, 8, 40), tape), PI / 2), 0, 8 + i * .52, 0)); tr.add(prim, sec); inn.add(tr);
  const c1 = elcap(3.1, 9.5, '#1a2d52'); c1.position.set(-11.6, 1, 4.4); const c2 = elcap(2.6, 8.5, '#16181c'); c2.position.set(11.8, 1, -4.6); const br = box(5, 2.4, 6, M.epoxy, -11.8, 1, -4.6, .2); const ic = box(4.4, 1.7, 5, M.epoxy, 11.6, 1, 4.6, .2); inn.add(c1, c2, br, ic); inn.visible = false; g.add(inn);
  for (const [x, z] of [[-15, -2.5], [-15, 2.5], [15, -7.5], [15, 7.5]]) g.add(lead(x, z, -3.6, .6, .4));
  g.xray = k => { shellM.opacity = 1 - .88 * k; shellM.depthWrite = k < .02; lab.material.opacity = 1 - .8 * k; inn.visible = k > .01; shell.castShadow = k < .5; };
  g.userData = { prim, sec, inn }; g.xray(0); return g;
}
// 3.3 V regulator, SOT-223
export function regulator() {
  const g = G(box(6.5, 1.6, 3.5, M.epoxy, 0, .1, 0, .12)); const t = decal(6.5, 3.5, 60, c => { txt(c, '3.3V', 3.25, 1.3, 1.35, 'rgba(228,230,234,.9)', 900); txt(c, 'LDO 1A', 3.25, 2.6, .75, 'rgba(228,230,234,.7)'); }); t.position.y = 1.72; g.add(t);
  const l = (x, z, w, s) => { g.add(box(w, .28, 1.1, M.tin, x, .62, z, .05), box(w, .28, 1.1, M.tin, x, 0, z + s * .75, .05), box(w, .75, .28, M.tin, x, .1, z + s * .42, .05)); };
  l(-2.3, 2.1, .72, 1); l(0, 2.1, .72, 1); l(2.3, 2.1, .72, 1); l(0, -2.1, 3, -1); return g;
}
// aluminium electrolytic capacitor with a crimp groove, printed sleeve, scored top; r radius, h height
export function elcap(r = 4, h = 11.5, color = '#1d3566', label = '') {
  const g = G(), sl = P(color, .38, 0, .5, { transparent: true }); const b = lathe([[0, .3], [r * .82, .3], [r, .9], [r, 1.9], [r * .9, 2.3], [r, 2.7], [r, h - .5], [r * .9, h], [r * .84, h + .02]], sl); g.add(b);
  const top = mesh(new THREE.CircleGeometry(r * .86, 40), M.alu); top.rotation.x = -PI / 2; top.position.y = h + .01; g.add(top);
  const sc = decal(r * 1.7, r * 1.7, 40, (c, w) => { c.strokeStyle = 'rgba(40,44,50,.75)'; c.lineWidth = .16; c.beginPath(); c.moveTo(w * .15, w / 2); c.lineTo(w * .85, w / 2); c.moveTo(w / 2, w * .15); c.lineTo(w / 2, w * .85); c.stroke(); }); sc.position.y = h + .03; g.add(sc);
  const strip = canvasTex(512, 256, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(232,236,242,.92)'; c.fillRect(W * .42, 0, W * .16, H); c.fillStyle = color; for (let i = 0; i < 4; i++) c.fillRect(W * .47, 24 + i * 60, W * .06, 13); if (label) { c.save(); c.translate(W * .8, H * .5); c.rotate(-PI / 2); txt(c, label, 0, 0, 46, 'rgba(236,240,246,.95)', 900); c.restore(); c.save(); c.translate(W * .2, H * .5); c.rotate(-PI / 2); txt(c, label, 0, 0, 46, 'rgba(236,240,246,.95)', 900); c.restore(); } });
  const pr = mesh(new THREE.CylinderGeometry(r + .02, r + .02, h - 3.6, 48, 1, true), S('#fff', .45, 0, { map: strip, transparent: true })); pr.position.y = 2.9 + (h - 3.6) / 2; g.add(pr);
  for (const s of [-1, 1]) g.add(lead(s * r * .5, 0, -3.4, .4, .28));
  const fill = mesh(new THREE.CylinderGeometry(r * .8, r * .8, 1, 40), new THREE.MeshBasicMaterial({ color: '#54c8ff', map: canvasTex(512, 256, (c, W, H) => { const q = c.createLinearGradient(0, 0, W, 0); for (let i = 0; i <= 24; i++) { const v = Math.round(255 * (.2 + .8 * Math.max(0, Math.cos(i / 24 * Math.PI * 2 - .35)) ** 1.3)); q.addColorStop(i / 24, `rgb(${v},${v},${v})`); } c.fillStyle = q; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(0,10,40,.34)'; for (let i = 1; i < 9; i++) c.fillRect(0, i * H / 9 - 3, W, 6); }) })); fill.castShadow = false; fill.visible = false; g.add(fill);
  // x-ray: the sleeve turns to glass and the stored charge shows as a level
  g.xray = (k, lvl = 1) => { sl.opacity = 1 - .72 * k; sl.depthWrite = k < .02; pr.material.opacity = 1 - .75 * k; fill.visible = k > .02; const H = Math.max(.02, (h - 2.4) * lvl); fill.scale.y = H; fill.position.y = 1.2 + H / 2; fill.material.color.setRGB(.18 + .1 * lvl, .75, 1.25).multiplyScalar(.75 * k); };
  g.userData = { h, r }; return g;
}
// through-hole resistor: dog-bone body + colour bands, lying along x, pitch 10.16
export function resistor(bands = ['#c8261e', '#c8261e', '#5e3317', '#caa23a'], pitch = 10.16, flat = true) {
  const g = G(), y = flat ? 1.3 : 0, body = rot(lathe([[0, -3.15], [.75, -3.1], [1.15, -2.7], [1.2, -2.1], [.98, -1.6], [.95, 0], [.98, 1.6], [1.2, 2.1], [1.15, 2.7], [.75, 3.1], [0, 3.15]], M.resistor), 0, 0, PI / 2); body.position.y = y; g.add(body);
  const xs = [-2.4, -.95, 0, 2.35]; bands.forEach((c, i) => { const r = Math.abs(xs[i]) > 2 ? 1.215 : .985; const b = rot(mesh(new THREE.CylinderGeometry(r, r, .55, 36, 1, true), P(c, .4, i === 3 ? .7 : 0, .2)), 0, 0, PI / 2); b.position.set(xs[i], y, 0); g.add(b); });
  const p = pitch / 2; for (const s of [-1, 1]) g.add(tube([[s * 3, y, 0], [s * (p - .9), y, 0], [s * (p - .15), y - .25, 0], [s * p, y - 1.1, 0], [s * p, -3.4, 0]], .28, M.tin, 30, 8, .3)); g.userData = { body }; return g;
}
export function led(color = '#ff3b2f', r = 2.5) {
  const g = G(), m = new THREE.MeshPhysicalMaterial({ color, roughness: .16, transparent: true, opacity: .8, clearcoat: 1, emissive: color, emissiveIntensity: 0 });
  const p = [[0, 1], [r * 1.16, 1], [r * 1.16, 2], [r, 2], [r, 5.2]]; for (let i = 1; i <= 12; i++) { const a = i / 12 * PI / 2; p.push([r * Math.cos(a), 5.2 + r * Math.sin(a)]); } const b = lathe(p, m); g.add(b);
  g.add(box(1.5, 2.6, .5, M.tin, -.75, 1.5, 0, .05), box(.6, 3, .5, M.tin, .85, 1.5, 0, .05)); for (const s of [-1, 1]) g.add(lead(s * 1.27, 0, -3.4, 1.4, .25));
  const core = sphere(.5, new THREE.MeshBasicMaterial({ color })); core.castShadow = false; core.position.y = 4.8; const h = glow(color, 26); h.position.y = 5.4; g.add(core, h);
  g.lit = k => { m.emissiveIntensity = k * 1.7; core.visible = k > .02; core.material.color.set(color).multiplyScalar(1 + 3 * k); h.set(Math.min(.8, k * .5), 9 + 7 * Math.min(k, 2)); }; g.burn = k => { m.color.set(color).lerp(new THREE.Color('#191512'), k); m.opacity = lerp(.8, .97, k); }; g.lit(0); g.userData = { m }; return g;
}
// TO-92 transistor: a cylinder with a flat face, three legs
export function transistor() {
  const s = new THREE.Shape(); s.absarc(0, 0, 2.35, -PI * .22, PI * 1.22, false); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: 4.5, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2, curveSegments: 40 }); e.rotateX(-PI / 2);
  const g = G(mesh(e, M.epoxy, 0, 5, 0)); const c = canvasTex(256, 256, (x) => { txt(x, 'NPN', 128, 128, 84, 'rgba(230,232,236,.95)', 900); }); const f = mesh(new THREE.PlaneGeometry(3.6, 3.6), S('#fff', .6, 0, { map: c, transparent: true })); f.castShadow = false; f.position.set(0, 7.3, 1.66); g.add(f);
  [-1, 0, 1].forEach(i => g.add(tube([[i * .9, 5.2, .1], [i * .95, 4, .1], [i * 1.9, 2.4, .1], [i * 2.0, 1, .1], [i * 2.0, -3.4, .1]], .26, M.tin, 24, 8))); return g;
}
export function diode(pitch = 10.16) {
  const g = G(), y = 1.5; g.add(at(rot(lathe([[0, -2.6], [1.2, -2.6], [1.35, -2.4], [1.35, 2.4], [1.2, 2.6], [0, 2.6]], M.epoxy), 0, 0, PI / 2), 0, y, 0), at(rot(mesh(new THREE.CylinderGeometry(1.37, 1.37, .75, 36, 1, true), S('#d9dde2', .35, .7)), 0, 0, PI / 2), 1.7, y, 0));
  const p = pitch / 2; for (const s of [-1, 1]) g.add(tube([[s * 2.5, y, 0], [s * (p - .9), y, 0], [s * (p - .15), y - .25, 0], [s * p, y - 1.1, 0], [s * p, -3.4, 0]], .38, M.tin, 30, 8, .3)); return g;
}
// relay 19 × 15.5 × 15.4: blue case (x-ray) over the real mechanism: coil, yoke, armature, contacts
export function relay() {
  const g = G(), sm = P('#1d5fc0', .34, 0, .5, { transparent: true }); const shell = box(19, 15.2, 15.5, sm, 0, .3, 0, .6); g.add(shell);
  const lab = decal(19, 15.5, 34, c => { txt(c, 'RELAY', 9.5, 3.9, 2.9, '#f2f5fa', 900); txt(c, 'COIL 5V ⎓', 9.5, 7.8, 1.75, '#f2f5fa'); txt(c, '10A 250V ~', 9.5, 11, 1.9, '#ffe08a', 900); }); lab.position.y = 15.53; g.add(lab);
  const q = G(); q.add(box(18, 1, 14.4, M.black, 0, .3, 0, .1));
  const coil = G(); for (let i = 0; i < 15; i++) coil.add(at(rot(mesh(new THREE.TorusGeometry(3.05, .31, 8, 40), M.copper), PI / 2), 0, 2.7 + i * .53, 0)); coil.add(cyl(2.8, 8.4, S('#7d1f1a', .6), 0, 2.2, 0), cyl(4, .55, M.offwhite, 0, 1.7, 0), cyl(4, .55, M.offwhite, 0, 10.3, 0), cyl(1.5, .75, M.steel, 0, 10.7, 0)); coil.position.set(-2.6, 0, 0); q.add(coil);
  q.add(box(1, 11.2, 7, M.darkSteel, -8, 1.2, 0, .1), box(6, .8, 7, M.darkSteel, -5.2, 1.0, 0, .1));   // yoke
  const arm = G(box(11.4, .7, 6.4, M.darkSteel, 5.4, -.35, 0, .1), box(6.4, .32, 2.6, M.copper, 12.2, .3, 0, .05), cyl(.75, .7, M.tin, 14.5, -.35, 0, .75, 24)); arm.position.set(-8, 12.9, 0); q.add(arm);
  const fix = G(box(.45, 9.6, 2.6, M.copper, 7.7, 1.2, 0, .05), box(2.2, .4, 2.6, M.copper, 6.8, 10.5, 0, .05), cyl(.75, .7, M.tin, 6.5, 10.85, 0, .75, 24)); q.add(fix);
  const spark = glow('#ffd9a0', 9); spark.position.set(6.5, 12, 1); q.add(spark); q.visible = false; g.add(q);
  for (const [x, z] of [[-7.2, 6], [-7.2, -6], [7.2, 6], [7.2, -6], [0, -6.4]]) g.add(lead(x, z, -3.6, .5, .42));
  // k: 0 open, 1 closed (armature pulled down onto the core)
  g.pull = (k, sp = 0) => { arm.rotation.z = lerp(.075, -.018, k); spark.set(sp); }; g.xray = k => { sm.opacity = 1 - .9 * k; sm.depthWrite = k < .02; lab.material.opacity = 1 - .85 * k; q.visible = k > .01; shell.castShadow = k < .5; };
  g.pull(0); g.xray(0); g.userData = { coil, arm, fix, q }; return g;
}
export function terminal(n = 2, m = M.termGreen) {
  const p = 5.08, w = n * p, g = G(); const s = new THREE.Shape(); s.moveTo(-4, 0); s.lineTo(4, 0); s.lineTo(4, 6.6); s.lineTo(2.6, 10); s.lineTo(-2.6, 10); s.lineTo(-4, 6.6); s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: w - .3, bevelEnabled: true, bevelSize: .15, bevelThickness: .15, bevelSegments: 2 }); e.rotateY(PI / 2); e.translate(-w / 2 + .15, .1, 0); g.add(mesh(e, m));
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * p; g.add(cyl(1.75, .3, S('#1a4d2c', .7), x, 9.98, 0), cyl(1.55, .6, M.steel, x, 9.75, 0), box(2.6, .3, .45, M.darkSteel, x, 10.3, 0, 0)); const h = box(3.2, 3.6, .3, S('#101214', .9), x, 1.6, -4.12, .1); g.add(h, box(2.6, .5, .4, M.tin, x, 2.1, -4.2, 0), lead(x, 0, -3.6, .3, .5)); } return g;
}
// glass fuse 5 × 20 in two clips; blow(k) melts the wire
export function fuse() {
  const g = G(), y = 4; const gl = rot(mesh(new THREE.CylinderGeometry(2.45, 2.45, 13, 40, 1, true), M.glass), 0, 0, PI / 2); gl.position.y = y; gl.castShadow = false; g.add(gl);
  for (const s of [-1, 1]) { g.add(at(rot(mesh(new THREE.CylinderGeometry(2.6, 2.6, 4.6, 40), M.steel), 0, 0, PI / 2), s * 7.8, y, 0), box(3.4, 3.6, .5, M.brass, s * 7.8, .2, 2.75, .1), box(3.4, 3.6, .5, M.brass, s * 7.8, .2, -2.75, .1), box(3.4, .5, 6, M.brass, s * 7.8, .1, 0, .1), lead(s * 7.8, 2.6, -3.4, .3, .45), lead(s * 7.8, -2.6, -3.4, .3, .45)); }
  const wm = S('#cfd3d8', .3, 1, { emissive: '#ff7a20', emissiveIntensity: 0 }); const L = [-1, 1].map(s => { const w = tube([[s * 6, y, 0], [s * 3, y + .35, 0], [0, y + .1, 0]], .16, wm, 20, 8); g.add(w); return w; }); const fl = glow('#ffc27a', 20); fl.position.set(0, y, 1); g.add(fl);
  const soot = rot(mesh(new THREE.CylinderGeometry(2.38, 2.38, 7, 40, 1, true), new THREE.MeshStandardMaterial({ color: '#2c2522', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })), 0, 0, PI / 2); soot.position.y = y; soot.castShadow = false; g.add(soot);
  g.blow = (heat, cut, flash) => { wm.emissiveIntensity = heat * 3.5; L.forEach((w, i) => { w.scale.x = lerp(1, .42, cut); w.position.x = lerp(0, (i ? 1 : -1) * 3.5, cut); }); fl.set(flash, 12 + 26 * flash); soot.material.opacity = cut * .55; }; g.blow(0, 0, 0); return g;
}
export function usb() { const s = new THREE.Shape(), w = 4.47, h = 1.6; s.moveTo(-w + h, -h); s.lineTo(w - h, -h); s.absarc(w - h, 0, h, -PI / 2, PI / 2); s.lineTo(-w + h, h); s.absarc(-w + h, 0, h, PI / 2, PI * 1.5); const i = new THREE.Path(), hh = 1.25, ww = 4.1; i.moveTo(-ww + hh, -hh); i.absarc(-ww + hh, 0, hh, PI * 1.5, PI / 2, true); i.lineTo(ww - hh, hh); i.absarc(ww - hh, 0, hh, PI / 2, -PI / 2, true); i.closePath(); s.holes.push(i); const e = new THREE.ExtrudeGeometry(s, { depth: 7.3, bevelEnabled: false, curveSegments: 16 }); return G(mesh(e, M.steel, 0, 1.65, -3.6), box(6.6, .7, 5.6, M.black, 0, 1.3, -.4, .1), box(8, 2.4, .5, M.black, 0, .45, -3.2, .1)); }
export function button(cap = M.black) { return G(box(6, 3.2, 6, M.black, 0, .2, 0, .2), box(5.8, .3, 5.8, M.steel, 0, 3.3, 0, .1), cyl(1.7, 1.6, cap, 0, 3.4, 0), [-1, 1].flatMap(s => [-1, 1].map(q => box(.7, .3, 1.4, M.tin, s * 2.2, 0, q * 3.5, .05)))); }
export function jst(n = 4) { const w = n * 2.5 + 2.4; return G(box(w, 1, 5.8, M.white, 0, .1, 0, .1), box(w, 6, .8, M.white, 0, .1, 2.5, .1), box(w, 6, .8, M.white, 0, .1, -2.5, .1), box(.8, 6, 5.8, M.white, w / 2 - .4, .1, 0, .1), box(.8, 6, 5.8, M.white, -w / 2 + .4, .1, 0, .1), Array.from({ length: n }, (_, i) => box(.6, 5, .6, M.tin, (i - (n - 1) / 2) * 2.5, .8, 0, .05))); }
export function smd(w, d, h, m) { return G(box(w, h, d, m, 0, .05, 0, .06), box(w * .2, h * 1.06, d * 1.04, M.tin, -w * .4, .03, 0, .05), box(w * .2, h * 1.06, d * 1.04, M.tin, w * .4, .03, 0, .05)); }
export function smdR(code = '102') { const g = smd(2, 1.25, .55, M.black); const t = decal(1.2, .9, 90, c => txt(c, code, .6, .47, .6, '#eee', 900)); t.position.y = .62; g.add(t); return g; }

// ---- mains side and tools ----
export function wallSocket() {   // 86 × 86 plate, 3-pin (type G) with a switch, standing (front = +z)
  const g = G(box(86, 86, 8, M.white, 0, -43, 0, 3)); const d = S('#16181b', .95); g.add(box(8.6, 4.8, 1, d, 0, 12.4, 4, .3)); g.children.at(-1).rotation.z = PI / 2; g.children.at(-1).position.set(0, 15, 4);
  for (const s of [-1, 1]) g.add(box(7, 4.6, 1, d, s * 11.2, -9.5, 4, .3)); const sw = box(15, 21, 4, M.white, 26, 8, 3.5, 1.2); sw.rotation.x = .1; g.add(sw, box(2.6, 5, .4, M.red, 26, 22, 5.2, .1)); for (const s of [-1, 1]) g.add(rot(cyl(2.6, 1, M.steel, s * 30.2, 0, 4), PI / 2)); return g;
}
export function plug() {   // type G plug seen from the back, cable leaves downwards
  return G(box(48, 48, 26, M.white, 0, -24, 20, 7), box(30, 26, 6, M.white, 0, -13, 33, 3), cyl(4.6, 12, M.lightGrey, 0, -34, 20, 4)); }
export function iron() {   // soldering iron, tip at the origin, pointing down along −y
  const g = G(); g.add(lathe([[0, 0], [.35, .25], [1.1, 4.5], [2.6, 11], [2.75, 16], [2.75, 20]], M.solder), lathe([[2.9, 19], [3.6, 20], [3.6, 34], [3.2, 35]], M.steel), lathe([[3.4, 34], [2.7, 36], [2.7, 62], [4.2, 64]], M.steel));
  g.add(lathe([[4.2, 63], [9.5, 66], [10.2, 70], [8.4, 77], [8, 90], [9.2, 120], [9.4, 150], [8.4, 182], [6, 190], [3.6, 193], [0, 193]], P('#24466f', .6, 0, .15)), lathe([[8.6, 84], [9.05, 86], [9.25, 100], [9.6, 118], [9.3, 120]], M.rubber)); for (let i = 0; i < 7; i++) g.add(at(rot(mesh(new THREE.TorusGeometry(8.95 + i * .07, .55, 8, 40), M.rubber), PI / 2), 0, 88 + i * 4, 0));
  g.add(tube([[0, 192, 0], [0, 215, 0], [8, 250, 20], [40, 300, 60]], 2.6, M.rubber)); return g;
}
export function tweezers() { const g = G(); const m = S('#2b2e33', .5, .4), tip = M.steel; for (const s of [-1, 1]) { const c = curve([[0, 118, 0], [s * 4.2, 85, 0], [s * 5.4, 50, 0], [s * 2.9, 18, 0], [s * .55, 0, 0]]); const sh = new THREE.Shape(); sh.moveTo(-.45, -4); sh.lineTo(.45, -4); sh.lineTo(.45, 4); sh.lineTo(-.45, 4); sh.closePath(); const N = 40, pos = [], idx = []; for (let i = 0; i <= N; i++) { const u = i / N, p = c.getPoint(u), wd = lerp(4.6, .55, u ** 2.2), th = lerp(.8, .4, u); [[-th, -wd], [th, -wd], [th, wd], [-th, wd]].forEach(q => pos.push(p.x + q[0], p.y, q[1])); if (i < N) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); const ng = q.toNonIndexed(); ng.computeVertexNormals(); const mm = mesh(ng, tip.clone()); mm.material.side = THREE.DoubleSide; g.add(mm); } g.add(box(3, 12, 9.4, m, 0, 108, 0, .8)); return g; }
export function spool(wireM = M.solder, r = 22, w = 24) { const g = G(); for (const s of [-1, 1]) g.add(at(rot(lathe([[8, 0], [r, 0], [r + .6, .8], [r, 1.8], [8, 1.8], [8, 0]], P('#2f6fc4', .4, 0, .3)), 0, 0, PI / 2), s * w / 2 + .9, r, 0)); for (let i = 0; i < 17; i++) g.add(at(rot(mesh(new THREE.TorusGeometry(r * .74, .75, 8, 56), wireM), 0, PI / 2), -w / 2 + 1 + i * (w - 2) / 16, r, 0)); g.add(at(rot(mesh(new THREE.CylinderGeometry(r * .72, r * .72, w, 40), M.grey), 0, 0, PI / 2), 0, r, 0)); return g; }
export function multimeter() {
  const g = G(box(82, 30, 165, P('#f0b21e', .5, 0, .25), 0, 0, 0, 12), box(70, 31.5, 150, M.black, 0, 0, 0, 8)); const lcd = canvasTex(512, 256, () => {}); const sc = mesh(new THREE.PlaneGeometry(54, 27), S('#fff', .3, 0, { map: lcd, emissive: '#fff', emissiveMap: lcd, emissiveIntensity: .35 })); sc.rotation.x = -PI / 2; sc.position.set(0, 31.8, -48); g.add(box(60, 1.2, 33, M.blackGloss, 0, 31, -48, 1), sc); sc.position.y = 32.4;
  const kn = G(cyl(19, 6, M.grey, 0, 31, 12, 17.5), box(5, 3, 30, M.lightGrey, 0, 36.5, 12, 1)); g.add(kn); const face = decal(66, 62, 12, c => { ['V~', 'V⎓', 'Ω', '•))', 'A', 'OFF'].forEach((s, i) => { const a = -PI / 2 + i * PI / 3; txt(c, s, 33 + Math.cos(a) * 26, 31 + Math.sin(a) * 26, 6, '#f2f2ee', 900); }); }); face.position.set(0, 31.9, 12); g.add(face); for (const [x, m] of [[-16, M.black], [0, M.red], [16, M.black]]) g.add(cyl(5, 2.4, m, x, 31, 62), cyl(3, 2.6, M.steel, x, 31.2, 62));
  g.show = (s, sub = '') => { const c = lcd.userData.g; c.fillStyle = '#b9c7a8'; c.fillRect(0, 0, 512, 256); txt(c, s, 256, 120, 150, '#171d14', 900); if (sub) txt(c, sub, 256, 218, 48, '#171d14', 700); lcd.needsUpdate = true; }; g.show('OL'); return g;
}
export function probe(m) { const g = G(lathe([[0, 0], [.5, .8], [.9, 3], [.9, 16]], M.steel), lathe([[2.6, 15], [4.6, 17], [4.6, 19], [3.4, 21], [3.8, 60], [3.4, 86], [2, 90], [0, 90]], m)); g.add(tube([[0, 88, 0], [2, 110, 4], [16, 150, 26], [50, 190, 70]], 1.7, m)); return g; }
export function fan() { const g = G(), n = 9, bl = G(); const m = M.black; g.add(box(120, 6, 90, m, 0, 0, 0, 2)); const fr = new THREE.Shape(); fr.moveTo(-60, 0); fr.lineTo(60, 0); fr.lineTo(60, 120); fr.lineTo(-60, 120); fr.closePath(); const h = new THREE.Path(); h.absarc(0, 60, 54, 0, PI * 2); fr.holes.push(h); g.add(mesh(new THREE.ExtrudeGeometry(fr, { depth: 34, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, curveSegments: 48 }), m, 0, 6, -17));
  for (let i = 0; i < n; i++) { const b = box(17, 47, 1.4, M.grey, 0, 6, 0, .5); b.rotation.set(0, .6, 0); const q = G(b); q.rotation.z = i / n * PI * 2; bl.add(q); } bl.add(rot(cyl(16, 14, M.blackGloss, 0, 0, -7), PI / 2)); bl.children.at(-1).position.set(0, 0, -7); bl.position.set(0, 66, 0); g.add(bl); for (const r of [14, 26, 38, 50]) g.add(at(mesh(new THREE.TorusGeometry(r, .8, 8, 60), M.steel), 0, 66, 19)); for (let i = 0; i < 4; i++) { const b = box(1.4, 106, 1.4, M.steel, 0, -53, 0, 0); const q = G(b); q.rotation.z = i * PI / 4; q.position.set(0, 66, 19); g.add(q); } g.userData = { bl }; return g; }
