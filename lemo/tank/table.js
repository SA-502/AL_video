// The working table: the circuit is built here one part at a time, with real wires whose current can be seen.
import * as THREE from 'three';
import { V, G, M, mat, mesh, box, cyl, tube, rot, at, wire, smoke, glow, noiseTex, sphere } from './kit.js';
import * as Q from './parts.js';
import { clamp, seg, lerp, eo, ss, hash } from '/core/lib.js';
const PY = 4;   // plinth height
// id: [x, z, plinth w, plinth d, rotation°]
export const TP = { U1: [-14, -62, 42, 28, 0], U2: [24, -46, 14, 14, 0], U3: [2, 6, 26, 34, 180], C1: [-26, -10, 14, 14, 0], R1: [28, 22, 10, 18, 90], D2: [28, 42, 12, 12, 0], J3: [-32, 20, 11, 17, 90], Q1: [2, 47, 13, 13, 0], K1: [-22, 66, 28, 24, 0], D1: [8, 70, 19, 11, 180] };
const mk = { U1: () => Q.acdc(), U2: () => Q.regulator(), U3: () => Q.esp32(), C1: () => Q.elcap(4, 11.5, '#1d3566', '470µF'), R1: () => Q.resistor(), D2: () => Q.led('#35e06a'), J3: () => Q.jst(4), Q1: () => Q.transistor(), K1: () => Q.relay(), D1: () => Q.diode() };
export function makeTable() {
  const g = G(); const n = noiseTex(1024, '#2a3038', .09, 26000, 3, { min: 1, max: 2.4, rep: 9 }); const top = mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshStandardMaterial({ map: n, bumpMap: n, bumpScale: .5, roughness: .78 })); top.rotation.x = -Math.PI / 2; g.add(top);
  const pm = mat.P('#454c56', .5, .2, .25), P = {};
  for (const id in TP) { const [x, z, w, d, r] = TP[id]; const q = G(box(w, PY, d, pm, 0, 0, 0, 1.1)); const p = mk[id](); p.position.y = PY; p.rotation.y = r * Math.PI / 180; q.add(p); q.position.set(x, 0, z); q.userData.p = p; g.add(q); P[id] = q; }
  // mains corner: a piece of wall with the socket, the plug and its cable
  const wall = G(box(900, 320, 14, new THREE.MeshStandardMaterial({ color: '#d8cdb8', roughness: .92 }), -10, 0, -132, 1)); const so = Q.wallSocket(); so.position.set(-20, 74, -121.4); const pl = Q.plug(); pl.scale.setScalar(.82); pl.position.set(-20, 69, -118); wall.add(so, pl); g.add(wall);
  const Y = 1.2, w = (pts, c, gl, r = .9, o = {}) => { const q = wire(pts.map(([x, z]) => V(x, Y, z)), r, c, { glow: gl, period: 11, ...o }); g.add(q); return q; };
  const AC = '#ff9a3c', DC = '#62d2ff', SG = '#ffe45c';
  const W = {
    cable: (() => { const q = tube([[-20, 40, -98.5], [-20, 26, -96], [-24, 6, -93], [-30, 2.2, -88], [-34, 2, -84]], 2.6, mat.P('#e8e6df', .5, 0, .2), 60); g.add(q); return q; })(),
    L: w([[-33, -85], [-41, -80], [-41, -66], [-35, -66]], '#7a4524', AC), N: w([[-35, -84.5], [-38, -78], [-38, -58], [-35, -58]], '#2458b8', AC),
    bad: w([[-34, -85], [-44, -76], [-44, -30], [-6, -24], [-6, -11]], '#7a4524', AC), bad2: w([[-33, -86], [-47, -78], [-47, -27], [-2, -21], [-2, -11]], '#2458b8', AC),
    v5: w([[7, -58], [24, -58], [24, -53]], '#c8261e', DC), v33: w([[24, -39], [24, -27], [-15, -27], [-15, -2], [-11, -2]], '#e0631f', DC), gnd: w([[15, 0], [42, 0], [42, -34]], '#17191d', DC), gnd2: w([[42, -34], [42, -70], [7, -70]], '#17191d', DC),
    cp: w([[-13, -27.1], [-26, -27.1], [-26, -17]], '#e0631f', DC), cg: w([[-26, -3], [-26, 3], [-11, 3]], '#17191d', DC),
    led0: w([[15, 10], [28, 10], [28, 13]], '#2f9a55', SG), led1: w([[28, 31], [28, 36]], '#2f9a55', SG), led2: w([[34, 42], [42, 42], [42, 0]], '#17191d', SG), ledBad: w([[15, 10], [28, 10], [28, 36]], '#2f9a55', SG),
    sen: w([[-26.5, 14], [-11, 14]], '#e9b51f', SG), sen2: w([[-26.5, 18], [-11, 18]], '#dfe2e4', SG),
    sig: w([[2, 23], [2, 40.5]], '#e9b51f', SG), col: w([[-4.5, 46], [-15, 46], [-15, 54]], '#8a4fc0', DC), emi: w([[8.5, 48], [16, 48], [16, 56], [42, 56], [42, 42]], '#17191d', DC), v5b: w([[-10, -48], [-10, -38], [-47, -38], [-47, 44], [-29, 44], [-29, 54]], '#c8261e', DC),
    dk: w([[-8, 60], [4, 60], [4, 64.5]], '#c8261e', '#ff6a5a'), da: w([[-8, 74], [-1.5, 74]], '#8a4fc0', '#ff6a5a'),
    hot: w([[-30, 78], [-30, 190]], '#7a4524', AC, 1.6, { period: 16 }), hot2: w([[-14, 78], [-14, 190]], '#7a4524', AC, 1.6, { period: 16 }),
  };
  const sm = smoke(26, 4); sm.position.set(2, 9, 2); g.add(sm); const sm2 = smoke(18, 9); sm2.position.set(28, 12, 42); g.add(sm2);
  const sp = glow('#ffd08a', 60); sp.position.set(0, 12, -6); g.add(sp); const sparks = Array.from({ length: 26 }, (_, i) => { const s = mesh(new THREE.SphereGeometry(.28, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, .8) })); s.castShadow = false; s.visible = false; g.add(s); return s; });
  const waves = Array.from({ length: 5 }, () => { const r = new THREE.Mesh(new THREE.TorusGeometry(1, .02, 8, 72, Math.PI), new THREE.MeshBasicMaterial({ color: '#7fd8ff', transparent: true, opacity: 0, depthWrite: false })); r.position.set(2, PY + 2, -4); r.rotation.x = -.95; g.add(r); return r; });
  const canM = P.U3.userData.p.userData.can.children[0].material = P.U3.userData.p.userData.can.children[0].material.clone(); const can0 = canM.color.clone();
  { const u = P.U3.userData.p.userData; u.can.children[1].rotation.z = u.chip.children[1].rotation.z = Math.PI; }
  const T = { g, P, W, PY, wall };
  // drop a part in: falls, settles
  T.drop = (id, t, t0) => { const q = P[id], u = seg(t, t0, t0 + .55); q.visible = t >= t0; const e = 1 - Math.pow(1 - u, 3); q.position.y = (1 - e) * 60; q.rotation.y = (1 - e) * .9; q.rotation.z = (1 - e) * .25; };
  T.show = (id, v = true) => { const q = P[id]; q.visible = v; q.position.y = 0; q.rotation.set(0, 0, 0); };
  T.grow = (k, v) => { const m = W[k]; const n = m.geometry.index.count; m.visible = v > .001; m.geometry.setDrawRange(0, Math.floor(n * clamp(v) / 60) * 60); };
  T.reset = () => { for (const id in P) { T.show(id, false); } for (const k in W) { W[k].visible = false; if (W[k].flow) { W[k].flow(0, 0); const u = W[k].userData.u; u.uCut.value = 1; (u.c0 ??= u.uC.value.clone()); u.uC.value.copy(u.c0); T.grow(k, 0); } } sm.update(0, 0); sm2.update(0, 0); sp.set(0); sparks.forEach(s => { s.visible = false; }); waves.forEach(w => { w.visible = false; }); canM.color.copy(can0); wall.visible = true; P.C1.userData.p.xray(0); P.K1.userData.p.xray(0); P.K1.userData.p.pull(0); P.U1.userData.p.xray(0); P.D2.userData.p.lit(0); P.D2.userData.p.burn(0); const u3 = P.U3.userData.p.userData; u3.can.position.set(0, 0, 0); u3.can.rotation.set(0, 0, 0); u3.can.visible = true; };
  T.burn = (t, t0) => { const d = t - t0; if (d < 0) return; canM.color.copy(can0).lerp(new THREE.Color('#1b1714'), clamp(d * 2.5)); sm.update(t, clamp(d * 3), 15, 52); sp.set(Math.exp(-d * 5) * (1 + .3 * Math.sin(d * 90)), 90); sparks.forEach((s, i) => { const a = hash(i) * 6.28, v = 40 + hash(i + 9) * 70, q = d * 1.1; s.visible = d < .8; s.position.set(Math.cos(a) * v * q * .5, 8 + v * q - 150 * q * q, 2 + Math.sin(a) * v * q * .5); if (s.position.y < .5) s.visible = false; }); };
  T.burnLed = (t, t0) => { const d = t - t0; if (d < 0) return; P.D2.userData.p.burn(clamp(d * 4)); P.D2.userData.p.lit(Math.max(0, 1 - d * 9)); sm2.update(t, clamp(d * 3), 8, 34); };
  T.wifi = (t, k) => waves.forEach((w, i) => { const u = (t * .9 + i / 5) % 1; w.visible = k > .01; w.scale.setScalar(5 + u * 34); w.material.opacity = k * .8 * (1 - u) * clamp(u * 6); });
  T.lid = k => { const c = P.U3.userData.p.userData.can; c.position.set(0, k * 20, -k * 16); c.rotation.x = k * .75; };
  return T;
}
