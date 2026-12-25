// The film's stages: every shot plays on one of them. Built on first use; each returns {g, look, ...handles}.
import * as THREE from 'three';
import { V, G, M, mat, mesh, box, cyl, lathe, tube, sphere, rot, at, curve, canvasTex, txt, smoke, glow, noiseTex, woodTex, wire } from './kit.js';
import * as Q from './parts.js';
import * as B from './board.js';
import * as L from './places.js';
import { makeTable } from './table.js';
import * as Y from './story.js';
import { clamp, lerp, hash, mulberry } from '/core/lib.js';
const { S, P } = mat, PI = Math.PI;
export const LIFT = { U1: 44, K1: 58, U3: 36, C1: 66, U2: 30, J1: 30, F1: 46, J2: 30, D2: 74, R1: 56, J3: 40, Q1: 50, D1: 38, USB: 24, SW1: 30, R2: 24, C2: 26, C3: 22, R3: 26, R4: 24, C4: 28 };
export const flipped = () => { const b = B.assembled(); b.rotation.x = PI; return b; };   // back of the board on top: (x, z) → (x, −z), copper at y = BT
const hotT = () => canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 63); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.45, 'rgba(255,255,255,.75)'); r.addColorStop(.7, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const hotRing = r => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: hotT(), color: '#ff6a1c', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.rotation.x = -PI / 2; return m; };
const braidTex = () => { const t = canvasTex(128, 1024, (c, W, H) => { c.fillStyle = '#8a4320'; c.fillRect(0, 0, W, H); for (let y = -W; y < H + W; y += 16) for (const s of [1, -1]) { c.strokeStyle = s > 0 ? '#e08a52' : '#c06a38'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y + s * 90); c.stroke(); } }); return t; };
export const SETS = {
  // `pump` hides the pump that stands beside the tank: in this film the pump lives in the yard, the tank on the roof
  roof() { const r = L.roof(); return { g: r, r, look: 'day', set: o => { r.set(o); const u = r.userData; u.pm.visible = !!o.pump; u.tank.visible = u.blocks.visible = u.low.visible = !o.pump; u.suck.visible = !!o.pump; const d = o.dev !== false; u.dg.visible = u.wires.visible = d; u.pc.visible = d && !!o.pump; u.pcUp.visible = d && !o.pump; } }; },
  table() { const T = makeTable(), cup = Y.coffee(); cup.position.set(70, 0, -8); cup.visible = false; T.g.add(cup); return { g: T.g, T, cup, look: 'studio' }; },
  shower: Y.shower, house: Y.house, cup: Y.cup, well: Y.well, ant: Y.ant, room: Y.room, charger: Y.charger, things: Y.things,
  // the device on the mat: box + board, exploded by k; also drops of water and dust for the exposed shot
  dev() {
    const e = L.enclosure(), b = B.assembled(), g = G(e, b), P0 = b.userData.parts; b.position.y = 12;
    const drops = Array.from({ length: 34 }, () => { const s = mesh(new THREE.SphereGeometry(1.15, 14, 10), new THREE.MeshPhysicalMaterial({ color: '#bfe6fa', roughness: .04, transparent: true, opacity: .75, clearcoat: 1 })); s.visible = false; g.add(s); return s; });
    const beads = Array.from({ length: 40 }, (_, i) => { const s = mesh(new THREE.SphereGeometry(1, 16, 10, 0, PI * 2, 0, PI / 2), new THREE.MeshPhysicalMaterial({ color: '#d4eefb', roughness: .03, transparent: true, opacity: .5, clearcoat: 1 })); s.scale.set(.7 + hash(i) * 1.3, .5 + hash(i + 3) * .5, .7 + hash(i + 1) * 1.3); s.visible = false; g.add(s); return s; });
    const dust = smoke(46, 31, '#c9ab7e'); dust.position.set(-60, 14, 30); g.add(dust); const zap = glow('#ffb45a', 22); zap.position.set(-26, 26, -44); g.add(zap);
    return { g, e, b, parts: P0, look: 'studio', drops, beads, dust, zap,
      explode(k, lid = k) { e.userData.lid.position.y = 25 + lid * 150; e.userData.lid.visible = true; b.position.y = 12 + k * 16; for (const id in P0) { P0[id].position.y = clamp(k * 1.25 - LIFT[id] * .003) * LIFT[id] * 1.05; } },
      wet(t, amt) { drops.forEach((d, i) => { const u = (t * 1.5 + hash(i) * 7) % 1.4; d.visible = amt > 0 && u < 1; d.position.set((hash(i + 40) - .5) * 84, 14 + 190 * (1 - u * u), (hash(i + 80) - .5) * 116); d.scale.set(.8, 1.5, .8); }); beads.forEach((d, i) => { d.visible = i / 40 < amt; d.position.set((hash(i + 40) - .5) * 60, 12.05, (hash(i + 180) - .5) * 92); }); },
      reset() { e.userData.base.visible = true; e.userData.lid.visible = true; this.explode(0); this.wet(0, 0); dust.update(0, 0); zap.set(0); P0.F1.blow(0, 0, 0); P0.D2.lit(0); e.show(.6, 0); e.userData.scr.forEach(s => { s.position.y = 13.9; s.rotation.y = 0; }); } };
  },
  // every part laid out on the mat
  knoll() {
    const at0 = { U3: [0, -14], U1: [-32, -46], K1: [16, -46], J1: [44, -44], J2: [44, -24], C1: [-42, -18], F1: [-26, 34], U2: [26, -14], Q1: [26, 6], D2: [42, 10], R1: [-40, 6], D1: [-40, 18], J3: [2, 24], USB: [26, 30], SW1: [44, 32], C2: [12, 8], C3: [12, 12], C4: [16, 8], R2: [16, 12], R3: [-22, -4], R4: [-22, 2] };
    const g = G(), parts = {}; for (const id in at0) { const p = B.MAKE[id](); p.position.set(at0[id][0], { U1: 3.6, K1: 3.6, C1: 3.4, R1: 3.4, D1: 3.4, D2: 3.4, Q1: 3.4, F1: 3.4, J1: 3.6, J2: 3.6 }[id] ? .4 : 0, at0[id][1]); parts[id] = p; g.add(p); }
    const b = B.board({ bare: true }); b.grow(() => 0, 0); b.position.set(0, BT0, 96); g.add(b); return { g, parts, bare: b, look: 'studio', sync: () => b.sync(), at0 };
  },
  laptop() {
    const l = L.laptop(), b = B.assembled(), g = G(l, b); b.rotation.y = PI; b.position.set(38, BT0, 188); const ux = 38 + 15, uz = 188 - 46.4;   // its USB faces the laptop
    const pts = [[156, 5.5, -10], [176, 5, -10], [204, 3, 40], [196, 2.6, 110], [120, 2.6, 132], [ux + 6, 2.6, 118], [ux, 3.4, 128], [ux, 3.6, 136]], c = curve(pts, .5); const cable = tube(c, 2.1, P('#e9e9e6', .5, 0, .2), 160); g.add(cable, box(12, 5, 14, M.white, ux, 1, uz - 13, 1.5), box(8, 2.4, 6, M.steel, ux, 2.4, uz - 4, .5), box(12, 5, 16, M.white, 163, 3, -10, 1.5));
    const T = ['0', '1'].map(s => canvasTex(64, 64, x => { x.font = '700 58px JBM'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(s, 32, 34); })); const bits = Array.from({ length: 64 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T[hash(i * 3 + 1) > .5 ? 1 : 0], color: new THREE.Color('#6fe3ff').multiplyScalar(1.6), transparent: true, depthWrite: false })); s.visible = false; g.add(s); return s; });
    const core = glow('#6fe3ff', 34); core.position.set(34, 9, 155); g.add(core);
    return { g, l, b, look: 'studio', c, core, esp: b.userData.parts.U3, tex: l.userData.tex, board0: b.position.clone(), flow(t, k) { bits.forEach((s, i) => { const u = (i / 64 + t * .16) % 1; s.visible = k > .01; const p = c.getPointAt(u); s.position.copy(p); s.position.y += 7 + 3 * Math.sin(i * 1.7 + t * 2); s.scale.setScalar(8.5); s.material.opacity = k * clamp(u * 12) * clamp((1 - u) * 12); }); }, reset() { this.flow(0, 0); core.set(0); const u = b.userData.parts.U3.userData; u.can.position.set(0, 0, 0); u.can.rotation.x = 0; u.can.visible = true; b.userData.parts.D2.lit(0); } };
  },
  bread() { const b = L.breadboard(); return { g: b, b, u: b.userData, look: 'bench' }; },
  pcb() { const b = B.board({ bare: true }), g = G(b); b.position.y = BT0; return { g, b, look: 'studio', sync: () => b.sync() }; },
  loose() { const b = B.assembled(), g = G(b); b.position.y = BT0; return { g, b, parts: b.userData.parts, look: 'bench', tilt(k, t) { b.rotation.z = -k * .5; b.position.y = BT0 + Math.sin(k * .5) * 34; let i = 0; for (const id in b.userData.parts) { const p = b.userData.parts[id], [x, z] = B.POS[id]; const h = hash(i++ * 7 + 2), s = clamp(k * 1.7 - .5 - h * .4); p.position.set(x + s * s * (10 + h * 26), Math.sin(PI * clamp(s * 1.2)) * 5 + s * 1.2, z + s * (hash(i) - .5) * 10); p.rotation.z = s * (h - .4) * .8; p.rotation.x = s * (hash(i + 4) - .5) * .8; } } }; },
  // soldering bench: the board upside down, legs up
  sold() {
    const b = flipped(), F = B.fillets(1); b.add(F); const g = G(b), list = F.userData.list, pad = i => { const [x, z, r] = B.PADS[i]; return { x, z: -z, r, f: list[i] }; };
    const ir = Q.iron(); g.add(ir); const wireS = tube([[0, 0, 0], [10, 7, 3], [26, 17, 9], [60, 34, 22]], .42, M.solder, 40, 10); g.add(wireS);
    const sm = smoke(30, 12, '#dfe3e8'); g.add(sm); const hot = hotRing(2.4); g.add(hot); const hot2 = glow('#ff9a4a', 12); g.add(hot2);
    const drop = sphere(1.35, M.solder); g.add(drop); const ox = mesh(new THREE.CircleGeometry(1.35, 32), S('#4a2f1c', .95)); ox.rotation.x = -PI / 2; const ox2 = ox.clone(); ox2.material = ox.material.clone(); g.add(ox, ox2);
    const fx = mesh(new THREE.SphereGeometry(1, 28, 14, 0, PI * 2, 0, PI / 2), new THREE.MeshPhysicalMaterial({ color: '#e09a2e', roughness: .08, transparent: true, opacity: .55, clearcoat: 1, depthWrite: false })); g.add(fx); const fxN = G(lathe([[.35, 0], [.35, 14], [2.4, 19], [2.4, 24]], M.steel), lathe([[4.4, 23], [4.6, 25], [4.6, 80], [0, 80]], P('#e8b04a', .3, 0, .5, { transparent: true, opacity: .8 }))); g.add(fxN);
    const bridge = mesh(new THREE.SphereGeometry(1, 28, 18), M.solder); g.add(bridge); const bt = braidTex(), brd = G(mesh(new THREE.BoxGeometry(2.6, .45, 46), S('#fff', .55, .6, { map: bt }), 0, 0, 23)); const tin = mesh(new THREE.BoxGeometry(2.62, .47, 1), S('#d5d9dc', .3, 1), 0, 0, 0); brd.add(tin); g.add(brd);
    const all = [ir, wireS, hot, hot2, drop, ox, ox2, fx, fxN, bridge, brd];
    return { g, b, look: 'bench', floor: -17, pad, ir, wireS, sm, hot, hot2, drop, ox, ox2, fx, fxN, bridge, brd, tin, list, reset() { all.forEach(o => { o.visible = false; }); hot2.set(0); sm.update(0, 0); list.forEach(f => { f.visible = true; f.scale.set(1, 1, 1); }); } };
  },
  // tweezers next to grains of rice
  rice() {
    const b = B.assembled(['C2', 'C3']), g = G(b); b.position.y = BT0; const tw = Q.tweezers(), c = Q.smd(2, 1.25, .9, M.ceramic); g.add(tw, c); const rm = P('#f3ead6', .4, 0, .3, { transparent: false }); const R = mulberry(77); for (const [x, z, a] of [[-18.5, 13.4, .3], [-11, 13.2, -.5], [-17.5, 17.6, -.25], [-9.6, 17.4, .7], [-21.5, 20.5, 1.1], [-14.2, 21.3, .1], [-7, 21.8, -.4]]) { const r = G(rot(lathe([[0, -3.25], [.42, -3.1], [.78, -2.5], [.98, -1.2], [1, .4], [.86, 1.9], [.55, 2.8], [0, 3.15]], rm), 0, 0, PI / 2)); r.children[0].scale.set(.92, 1, 1.05); r.position.set(x, BT0 + .9, z); r.rotation.y = a + R() * .1; g.add(r); } return { g, b, tw, c, look: 'bench' };
  },
  meter() {
    const g = G(), b = B.assembled(), f = Q.fan(), m = Q.multimeter(), pr = Q.probe(M.red), pb = Q.probe(M.black), ir = Q.iron(); b.position.set(0, BT0, 0); m.position.set(0, 0, -148); f.position.set(-96, 0, -20); f.rotation.y = PI / 2 - .25; g.add(b, m, f, pr, pb, ir); const sm = smoke(40, 41, '#e4e8ec'); sm.position.set(4, 24, 6); g.add(sm); return { g, b, f, m, pr, pb, ir, sm, look: 'bench' };
  },
  sold2() {
    const b = B.board(), g = G(b), parts = {}; b.position.y = BT0; for (const id of ['U3', 'R2', 'R3', 'C3', 'USB', 'SW1', 'R4', 'C2', 'U2']) { const p = B.place(B.MAKE[id](), id); b.add(p); parts[id] = p; }
    const pm = S('#80868d', .75, .25), n = B.PASTE.length, geo = new THREE.SphereGeometry(.5, 14, 8, 0, PI * 2, 0, PI / 2), im = new THREE.InstancedMesh(geo, pm, n), o = new THREE.Object3D(); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; b.add(im); const heat = new THREE.PointLight('#ff7a30', 0, 200, 1.2); heat.position.set(10, 46, 30); g.add(heat);
    return { g, b, look: 'studio', melt(k) { B.PASTE.forEach(([x, z, w, d], i) => { const q = clamp(k * 1.5 - hash(i) * .5); o.position.set(x, .03, z); o.scale.set(w * lerp(.95, 1.18, q), lerp(.42, .7, q), d * lerp(.95, 1.18, q)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.instanceMatrix.needsUpdate = true; pm.roughness = lerp(.75, .16, k); pm.metalness = lerp(.25, 1, k); pm.color.set('#80868d').lerp(new THREE.Color('#e2e6e9'), k); heat.intensity = 900; } };
  },
  one() { const b = B.assembled(), f = L.field(), g = G(b, f); return { g, b, f, look: 'fac' }; },
  stencil() { const s = L.stencilStation(); return { g: s, s, look: 'fac', floor: -160 }; },
  pnp() { const s = L.pnpStation(); return { g: s, s, look: 'fac', floor: -160 }; },
  oven() { const s = L.ovenStation(); return { g: s, s, look: 'fac', floor: -160 }; },
  test() { const s = L.testStation(); return { g: s, s, look: 'fac', floor: -160 }; },
};
const BT0 = B.BT;
