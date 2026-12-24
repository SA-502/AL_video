// «كم كيلو نظامك؟» — the 2026 Saudi self-consumption rules in 45 s, for Taqat Badila / AL_video (Tilt-Shift Miniature, Lemo-Opuscar).
// One street: a house gets 18 panels (10.8 kW, category 1), the building next door gets 83 (49.8 kW, category 2).
// Facts and sources: docs/solar-rules-2026-facts.md. The whole page is a function of t (window.render(t)), deterministic.
import * as THREE from 'three';
import { makePost } from './post.js';
import { clamp, seg, lerp, ss, eio, eo, back, hash, monotone, mulberry } from '/core/lib.js';
import { buildHood, addPanels, panelMaterial, AV, ST, RW, CURB, EXT } from './hood.js';
import { makeSky } from './sky.js';

const QS = new URLSearchParams(location.search);
const W = innerWidth, H = innerHeight, FPS = 24;
await document.fonts.load('900 60px Cairo'); await document.fonts.load('700 40px Cairo'); await document.fonts.load('900 60px Cairo', 'سطح'); await document.fonts.load('700 40px Cairo', 'سطح');

// —— Timing from the voice (prep_voice.py) ——
const TM = await (await fetch('timing.json')).json();
const DUR = TM.dur;
const SC = Object.fromEntries(TM.scenes.map(s => [s.id, s]));
const IDS = TM.scenes.map(s => s.id);
const shotStart = id => id === 'hook' ? 0 : SC[id].t0 - .12;   // cut a beat before the line
const shotEnd = id => { const i = IDS.indexOf(id); return i < IDS.length - 1 ? shotStart(IDS[i + 1]) : DUR; };
const END0 = TM.voiceEnd + .2;   // end card
const hm = (h, m = 0) => (h * 60 + m) * 60;

// word(scene, start of the word) → the moment it is spoken: every event hangs on a word, so any take stays in sync
const word = (id, w, n = 0) => { const L = SC[id].words.filter(x => x.w.replace(/[\u064B-\u0652]/g, '').startsWith(w)); if (!L[n]) throw new Error(`word not found: ${id} / ${w}`); return L[n].t0; };
// one calm morning: a low side sun gives long shadows and keeps the glare off the panels
const clockF = monotone([[0, hm(7, 40)], [shotStart('law'), hm(7, 55)], [shotStart('cat1'), hm(8, 10)], [shotStart('cat2'), hm(8, 40)], [shotStart('warn'), hm(9, 5)], [shotStart('cta'), hm(9, 20)], [DUR + .5, hm(9, 50)]]);
const VT = t => t * 1.0;

// —— Renderer ——
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
document.getElementById('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, W / H, 1, 9000);
const SSAA = +(QS.get('ssaa') ?? 2);
const post = makePost(renderer, scene, camera, W, H, { ssaa: SSAA, ao: !QS.has('noao'), aoRadius: 2, aoThickness: 2.5, aoScale: 1.3, aoAmt: .7 });
post.bloom.strength = .26; post.bloom.threshold = 1.05; post.bloom.radius = .5;

const hood = buildHood(scene);
const sky = makeSky(scene, renderer);
const R0 = hood.hero, HX = (R0.x0 + R0.x1) / 2, HZ = (R0.z0 + R0.z1) / 2, HH = R0.h;
const B0 = hood.big, BX = (B0.x0 + B0.x1) / 2, BZ = (B0.z0 + B0.z1) / 2, BH = B0.h;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HERO = V(HX, HH, HZ), BIG = V(BX, BH, BZ);

// —— Panels: 600 W each. The house: 2 rows × 9 = 18 → 10.8 kW. The building: 83 → 49.8 kW. Neighbours light up in the last rise ——
const KW = .6, pMat = panelMaterial(); pMat.roughness = .34; pMat.envMapIntensity = .75;
const pick = (L, n, keep) => { const K = []; for (const g of L) { if (K.length < n && keep(g.userData)) K.push(g); else scene.remove(g); } return K; };
const allHero = addPanels(scene, R0, pMat, { rows: 2, north: 5.6 }), cMax = Math.max(...allHero.map(g => g.userData.c)), c0 = Math.floor((cMax + 1 - 9) / 2);
const heroPanels = pick(allHero, 18, d => d.c >= c0 && d.c < c0 + 9);
const bigPanels = pick(addPanels(scene, B0, pMat, { rows: 3, north: 4.4 }), 83, () => true);
if (heroPanels.length !== 18 || bigPanels.length !== 83) console.error(`panel count: house ${heroPanels.length}, building ${bigPanels.length}`);
const H0 = shotStart('cat1') + .25, H1 = Math.min(word('cat1', 'مؤهل') + .5, H0 + 3.2);
heroPanels.forEach((p, i) => { p.userData.t = H0 + (H1 - H0) * i / 17; });
const G0 = shotStart('cat2') + .35, G1 = Math.min(word('cat2', 'المؤهل') + .2, G0 + 4);
bigPanels.forEach((p, i) => { p.userData.t = G0 + (G1 - G0) * i / 82; });
const OT0 = shotStart('cta') + 1.2, OT1 = TM.voiceEnd + .4;
const others = hood.roofs.filter(r => !r.hero && !r.mosque && !r.big).map(r => ({ r, d: Math.hypot((r.x0 + r.x1) / 2 - HX, ((r.z0 + r.z1) / 2 - HZ) * 1.3) })).filter(o => o.d > 18 && o.d < 150).sort((a, b) => a.d - b.d).filter((o, k) => k % 2 === 0).slice(0, 14);
const otherPanels = others.flatMap((o, k) => { const L = addPanels(scene, o.r, pMat, { rows: 2, north: 6.5 }), t = OT0 + (OT1 - OT0) * (k / others.length); L.forEach((p, i) => { p.userData.t = t + i * .012; }); return L; });
const landed = (L, t) => L.reduce((n, p) => n + (t >= p.userData.t + .3 ? 1 : 0), 0);
function panelPose(p, t) { const u = seg(t, p.userData.t, p.userData.t + .42); p.visible = t >= p.userData.t; p.position.y = p.userData.base + (1 - eo(u)) * 7; const s = u < 1 ? .6 + .4 * back(u, 2.2) : 1; p.scale.set(s, s, s); }

// —— The crew: two installers in hi-vis vests and white helmets ——
function installer(x, y, z, yaw, vest) {
  const w = new THREE.Group(), M = (c, r = .7) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const add = (geo, m, px, py, pz, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.rotation.set(rx, 0, rz); o.castShadow = true; w.add(o); return o; };
  const blue = M('#27405f'), hi = M(vest), skin = M('#a87452'), white = M('#f7f7f4', .35), refl = M('#eef2f4', .25);
  for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(.1, .62, 4, 10), blue, s * .13, .42, 0); add(new THREE.BoxGeometry(.16, .1, .3), M('#2b2622'), s * .13, .05, .05); }
  add(new THREE.CapsuleGeometry(.24, .42, 6, 14), hi, 0, 1.12, 0).scale.z = .72;
  add(new THREE.CylinderGeometry(.247, .247, .06, 18), refl, 0, 1.02, 0).scale.z = .74; add(new THREE.CylinderGeometry(.247, .247, .06, 18), refl, 0, 1.2, 0).scale.z = .74;
  const armR = add(new THREE.CapsuleGeometry(.075, .5, 4, 8), hi, .33, 1.12, .12, -.7, .15), armL = add(new THREE.CapsuleGeometry(.075, .5, 4, 8), hi, -.33, 1.12, .12, -.7, -.15);
  add(new THREE.SphereGeometry(.145, 18, 14), skin, 0, 1.62, 0);
  add(new THREE.SphereGeometry(.175, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, 1.66, 0); add(new THREE.CylinderGeometry(.215, .215, .025, 20), white, 0, 1.665, .03);
  add(new THREE.BoxGeometry(.42, .02, .3), M('#dfe6ea', .4), 0, 1.05, .42, .5);   // the drawing / tablet in his hands
  w.position.set(x, y, z); w.rotation.y = yaw; w.userData = { yaw, armR, armL }; scene.add(w); return w;
}
const AISLE = R0.z1 - .9 - 1.1 - 1.7;
const crew = [installer(HX - 1.1, HH, AISLE, .35, '#ff7a1a'), installer(HX + .5, HH, AISLE + .1, -.5, '#d8f23a')];

// —— Inverter, battery and the cable from the panels (south facade of the hero house) ——
const ivx = R0.x1 - 3.0, fz = R0.z1;
const wallBox = (w, h, d, x, y, z, col) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: col, roughness: .5 })); m.position.set(x, y, z); m.castShadow = true; scene.add(m); return m; };
wallBox(.75, .95, .25, ivx, CURB + 2.3, fz + .13, '#eef0f2');
const bat = wallBox(.7, 1.7, .32, ivx + 1.25, CURB + .85, fz + .17, '#f4f4f1');
const ledMat = new THREE.MeshBasicMaterial({ color: '#000' });
const led = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.2, .02), ledMat); led.position.set(ivx + 1.25, CURB + .85, fz + .34); scene.add(led);
const cablePts = [V(ivx + .3, HH + .7, fz - 1.4), V(ivx + .3, HH + 1.25, fz - .1), V(ivx + .3, HH + .9, fz + .2), V(ivx + .3, CURB + 3.2, fz + .2), V(ivx, CURB + 2.8, fz + .2)];
const cableMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uOn: { value: 0 }, uDir: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vUv; uniform float uT, uOn, uDir; void main(){ float d = fract(vUv.x * 6. - uT * uDir); float b = smoothstep(.0, .2, d) * (1. - smoothstep(.35, .6, d));
    vec3 base = vec3(.08); vec3 glow = vec3(.35, .85, 1.3) * (.35 + 1.6 * b); gl_FragColor = vec4(mix(base, glow, uOn), 1.); }`,
});
const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePts, false, 'catmullrom', .1), 60, .07, 6), cableMat); scene.add(cable);

// —— Cars: moving on the streets near the camera + parked ——
const carGeo = (() => {
  const b = new THREE.BoxGeometry(4.4, 1.0, 1.85); b.translate(0, .62, 0);
  const c = new THREE.BoxGeometry(2.3, .62, 1.62); c.translate(-.25, 1.42, 0);
  const col = (g, v) => { const n = g.attributes.position.count, a = new Float32Array(n * 3).fill(v); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); };
  col(b, 1); col(c, .12);
  const m = new THREE.BufferGeometry(), pa = [], na = [], ca = [];
  for (const g of [b, c]) { const gi = g.toNonIndexed(); pa.push(...gi.attributes.position.array); na.push(...gi.attributes.normal.array); ca.push(...gi.attributes.color.array); }
  m.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(na, 3)); m.setAttribute('color', new THREE.Float32BufferAttribute(ca, 3));
  return m;
})();
const CARCOL = ['#f4f4f0', '#f4f4f0', '#e9e9e6', '#c9ccd0', '#2a2d33', '#8a8f96', '#b8272c', '#1f4e9c', '#d9c8a6', '#3b4a3f'];
const lanes = [];
for (const z of ST) for (const d of [-1, 1]) lanes.push({ ax: 'x', c: z + d * 2.6, dir: d, len: EXT.x1 - EXT.x0, o: EXT.x0 });
for (const x of AV) for (const d of [-1, 1]) lanes.push({ ax: 'z', c: x - d * 2.6, dir: d, len: EXT.z1 - EXT.z0, o: EXT.z0 });
const movers = [];
lanes.forEach((L, li) => { for (let k = 0; k < 7; k++) movers.push({ L, ph: hash(li * 7.3 + k * 1.7) * L.len, v: 9 + hash(li + k * 3.1) * 5, col: CARCOL[Math.floor(hash(li * 3 + k) * CARCOL.length)], id: li * 10 + k }); });
const carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .25 });
const cars = new THREE.InstancedMesh(carGeo, carMat, movers.length + hood.parked.length); cars.castShadow = true; cars.receiveShadow = true;
cars.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(cars);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _c = new THREE.Color(), _s = V(1, 1, 1), _p = V(0, 0, 0), YA = V(0, 1, 0);
const density = c => { const h = (c / 3600) % 24; return h < 5.5 ? .08 : h < 7 ? lerp(.1, .55, (h - 5.5) / 1.5) : h < 11.5 ? .55 : h < 15.5 ? .3 : h < 21 ? .7 : .35; };
function placeCars(tq, clock, look) {
  let n = 0; const vt = VT(tq), dens = density(clock);
  for (const m of movers) {
    if (hash(m.id * 1.37 + Math.floor((vt + m.ph) / 90) * 7.7) > dens) continue;
    const s = ((m.ph + m.dir * 0 + m.L.dir * m.v * vt) % m.L.len + m.L.len) % m.L.len + m.L.o;
    const x = m.L.ax === 'x' ? s : m.L.c, z = m.L.ax === 'x' ? m.L.c : s;
    if (Math.abs(x - look.x) > 260 || Math.abs(z - look.z) > 300) continue;
    const yaw = m.L.ax === 'x' ? (m.L.dir > 0 ? 0 : Math.PI) : (m.L.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
    _q.setFromAxisAngle(YA, yaw); _m.compose(_p.set(x, 0, z), _q, _s); cars.setMatrixAt(n, _m); cars.setColorAt(n, _c.set(m.col)); n++;
  }
  hood.parked.forEach((p, i) => { _q.setFromAxisAngle(YA, p.yaw || 0); _m.compose(_p.set(p.x, CURB, p.z), _q, _s); cars.setMatrixAt(n, _m); cars.setColorAt(n, _c.set(CARCOL[Math.floor(hash(i * 5.1) * CARCOL.length)])); n++; });
  cars.count = n; cars.instanceMatrix.needsUpdate = true; if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
}

// —— Cameras. The card sits in the upper third, so every look point is pushed north (–z): the roof lands in the lower middle ——
const BAND = (y, w, amp = 28, mix = .55, tilt = 0) => ({ y, w, amp, mix, tilt, pow: 1.2 });
const rotY = (v, a) => V(v.x * Math.cos(a) + v.z * Math.sin(a), v.y, -v.x * Math.sin(a) + v.z * Math.cos(a));
const UPY = V(0, 1, 0), D = Math.PI / 180;
const orbit = (target, off, k, deg, north, o) => { const look = target.clone().add(V(0, 0, -north)); return { look, pos: look.clone().add(rotY(off.clone().multiplyScalar(k), deg * D)), fov: 29, band: Object.assign(BAND(.5, o.w ?? .035, 30, .45), { follow: target }), aper: o.aper, span: o.span }; };
const CAM = {
  hook: u => orbit(HERO, V(-5, 46, 42), lerp(1.75, 1.0, eio(u)), lerp(-30, -14, eio(u)), 1, { aper: 1900, span: 90, w: .04 }),
  law: u => orbit(V(HX + 14, 0, HZ), V(-8, 150, 118), lerp(.95, 1.12, eio(u)), lerp(-8, 2, u), 12, { aper: 5200, span: 200, w: .06 }),
  cat1: u => orbit(HERO, V(-5, 46, 42), lerp(1.12, .98, eio(seg(u, 0, .75))), lerp(-16, 12, eio(u)), 1.5, { aper: 1700, span: 70 }),
  cat2: u => orbit(BIG, V(-6, 78, 66), lerp(1.55, 1.42, eio(u)), lerp(-14, 6, eio(u)), 11, { aper: 3200, span: 110, w: .05 }),
  warn: u => orbit(V(HX - .3, HH + 1, AISLE), V(-2, 12.5, 15), lerp(1.12, .92, eio(u)), lerp(-24, -8, eio(u)), 1.6, { aper: 620, span: 34, w: .04 }),
  cta: (u, t) => {   // straight up until the neighbourhood is a pattern of roofs, and the neighbours' roofs fill with panels
    const a = orbit(HERO, V(-5, 46, 42), .9, 14, 4, { aper: 1700, span: 70 }), k = seg(t, shotStart('cta'), END0 + 1.2), e = eio(k), eh = 1 - Math.pow(1 - k, 2.0);
    const look = a.look.clone().lerp(V(HX + 6, 0, HZ - 24), e), h = Math.exp(lerp(Math.log(a.pos.y), Math.log(430), eh));
    const off = a.pos.clone().sub(a.look); off.y = 0; off.multiplyScalar(1 - ss(seg(k, .15, .85)) * .995);
    const pos = look.clone().add(off); pos.y = h;
    return { look, pos, up: UPY.clone().lerp(V(0, 0, -1), ss(seg(k, .2, .75))).normalize(), fov: 31, band: BAND(.5, lerp(.05, .09, k), 26, .7), aper: 9000, span: clamp(h * .8, 90, 460), rot: seg(t, END0, DUR) * .05 };
  },
};
function camAt(t) {
  const id = IDS.findLast(i => t >= shotStart(i)) ?? 'hook';
  const u = seg(t, shotStart(id), shotEnd(id));
  const c = CAM[id](u, t); c.id = id; c.up = c.up || UPY;
  if (QS.get('cam')) { const a = QS.get('cam').split(',').map(Number); c.pos = V(a[0], a[1], a[2]); c.look = V(a[3], a[4], a[5]); }
  camera.position.copy(c.pos); camera.up.copy(c.up); camera.fov = c.fov; camera.near = Math.max(.5, (c.pos.y - 40) * .3); camera.far = 9000;
  camera.updateProjectionMatrix(); camera.lookAt(c.look); if (c.rot) camera.rotateZ(c.rot); camera.updateMatrixWorld();
  let focus = c.pos.distanceTo(c.look);
  const b = c.band; if (b.follow) { const p = b.follow.clone().project(camera); b.y = clamp((p.y + 1) / 2, .25, .75); focus = c.pos.distanceTo(b.follow); }
  const d = post.dof; d.focus = focus; d.aper = +(QS.get('aper') ?? c.aper); d.maxCoc = QS.has('nodof') ? 0 : 30;
  Object.assign(d.band, b);
  return c;
}

// —— Events for the mix ——
const EV = [];
for (const id of IDS.slice(1)) EV.push({ t: +shotStart(id).toFixed(3), type: 'cut', id });
heroPanels.forEach((p, i) => EV.push({ t: +(p.userData.t + .32).toFixed(3), type: 'panel', i }));
bigPanels.forEach((p, i) => { if (i % 4 === 0) EV.push({ t: +(p.userData.t + .32).toFixed(3), type: 'panel', i }); });

// —— Render ——
function render(t) {
  const clock = clockF(t), c = camAt(t);
  const S = sky.apply(clock, c.look, c.span, { fog: .00045 * clamp(260 / c.pos.y, .25, 1) });
  hood.headMat.color.setRGB(.2, .13, .07); hood.poolMat.opacity = 0;
  placeCars(t, clock, c.look);
  for (const p of heroPanels) panelPose(p, t); for (const p of bigPanels) panelPose(p, t); for (const p of otherPanels) panelPose(p, t);
  const on = seg(t, H1 + .4, H1 + 1.4); pMat.userData.u.uPulse.value = .42 * on; pMat.userData.u.uWave.value = t * .5;
  cableMat.uniforms.uOn.value = on; cableMat.uniforms.uT.value = t * .9; ledMat.color.setRGB(.15, 1.4, .5).multiplyScalar(.4 * on);
  crew.forEach((w, k) => { w.visible = t >= shotStart('warn') - .02; w.rotation.y = w.userData.yaw + Math.sin(t * .9 + k * 2) * .12; w.userData.armR.rotation.x = -.7 + Math.sin(t * 2.1 + k) * .1; });
  const G = post.grade.uniforms; G.expo.value = S.expo * .9; G.sat.value = 1.45; G.contrast.value = .4; G.warm.value = .3; G.fade.value = 1;
  post.composer.render();
  hud(t);
}

// —— HUD: road-sign subtitles, the category cards, the kW counter, the approval stamp, end card ——
const ov = document.getElementById('ov'); ov.width = W; ov.height = H; const g = ov.getContext('2d');
const logo = await new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = 'logo.png'; });
const SIGN = '#0d6b47', K = W / 1080;
const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
// subtitles: phrases split at punctuation, timed by the words
const SUBS = (() => {
  const out = [];
  for (const s of TM.scenes) {
    // phrases at punctuation; a long phrase is cut into even parts of ≤ 6 words; a phrase under 3 words joins a neighbour (≤ 8 words)
    let ph = [], cur = [];
    s.words.forEach(w => { cur.push(w); if (/[،,.…؟?!:]$/.test(w.w)) { ph.push(cur); cur = []; } });
    if (cur.length) ph.push(cur);
    ph = ph.flatMap(p => { const k = Math.ceil(p.length / 6), n = Math.ceil(p.length / k); return [...Array(k)].map((_, i) => p.slice(i * n, (i + 1) * n)).filter(x => x.length); });
    for (let k = 0; k < ph.length; k++) {
      if (ph[k].length >= 3 || ph.length < 2) continue;
      if (k > 0 && ph[k - 1].length + ph[k].length <= 6) { ph[k - 1] = ph[k - 1].concat(ph[k]); ph.splice(k, 1); k--; }
      else if (k < ph.length - 1 && ph[k + 1].length + ph[k].length <= 6) { ph[k + 1] = ph[k].concat(ph[k + 1]); ph.splice(k, 1); k--; }
    }
    const dur = p => p.at(-1).t1 - p[0].t0;   // a phrase spoken in under 1.3 s joins the next one (≤ 7 words)
    for (let k = 0; k < ph.length - 1; k++) if (dur(ph[k]) < 1.3 && ph[k].length + ph[k + 1].length <= 7) { ph[k] = ph[k].concat(ph[k + 1]); ph.splice(k + 1, 1); k--; }
    for (const p of ph) out.push({ t0: p[0].t0 - .06, t1: p.at(-1).t1, text: p.map(w => w.w).join(' ').replace(/إحدعش/g, '11').replace(/خمسين/g, '50').replace(/سبعمية/g, '700') });
  }
  for (let i = 0; i < out.length; i++) out[i].t1 = Math.min(Math.max(out[i].t1 + .35, out[i].t0 + 1.1), out[i + 1] ? out[i + 1].t0 - .04 : 1e9);
  return out.map(s => ({ ...s, text: s.text.replace(/[،,.…:]+$/u, '') }));
})();
window.SUBS = SUBS;
function signPanel(cx, cy, text, size, a = 1) {
  g.save(); g.globalAlpha = a; g.direction = 'rtl'; g.font = `700 ${size}px Cairo`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = Math.min(1, W * .9 / (g.measureText(text).width + size * 1.3)); if (fit < 1) { size *= fit; g.font = `700 ${size}px Cairo`; }   // a long line shrinks to stay inside the safe area
  const w = g.measureText(text).width + size * 1.3, h = size * 1.75;
  g.fillStyle = SIGN; rr(cx - w / 2, cy - h / 2, w, h, size * .28); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, size * .07); rr(cx - w / 2 + size * .16, cy - h / 2 + size * .16, w - size * .32, h - size * .32, size * .18); g.stroke();
  g.fillStyle = '#fff'; g.fillText(text, cx, cy + size * .06); g.restore();
  return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
}
const DARK = 'rgba(9,16,24,.86)', GOLD = '#ffd34d', OK = '#3ddc84', NO = '#ff6b57';
const T = (s, x, y, size, col = '#fff', w = 700, al = 'center') => { g.direction = 'rtl'; g.textAlign = al; g.textBaseline = 'middle'; g.font = `${w} ${size * K}px Cairo`; g.fillStyle = col; g.fillText(s, x * K, y * K); };
function mark(x, y, kind, a) {   // ✓ / ✕ / • drawn, not typed
  g.save(); g.translate(x * K, y * K); g.scale(K * (.6 + .4 * back(a, 2)), K * (.6 + .4 * back(a, 2))); g.lineCap = g.lineJoin = 'round';
  g.fillStyle = kind === 'yes' ? OK : kind === 'no' ? NO : GOLD; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fill(); g.strokeStyle = '#0b141d'; g.lineWidth = 7; g.beginPath();
  if (kind === 'yes') { g.moveTo(-12, 1); g.lineTo(-3, 11); g.lineTo(13, -9); } else if (kind === 'no') { g.moveTo(-9, -9); g.lineTo(9, 9); g.moveTo(9, -9); g.lineTo(-9, 9); } else { g.moveTo(0, -11); g.lineTo(0, 3); g.moveTo(0, 12); g.lineTo(0, 12.1); }
  g.stroke(); g.restore();
}
// a category card: heading, big kW counter that follows the panels on the roof, then one row per spoken fact
function card(t, id, o) {
  const a = seg(t, shotStart(id) + .1, shotStart(id) + .5), z = 1 - seg(t, shotEnd(id) - .2, shotEnd(id)); if (a <= 0 || z <= 0) return;
  const x = 90, w = 900, y = 130 - (1 - eo(a)) * 60, h = 262 + o.rows.length * 82;
  g.save(); g.globalAlpha = a * z; g.fillStyle = DARK; rr(x * K, y * K, w * K, h * K, 34 * K); g.fill(); g.fillStyle = o.col; rr((x + w - 14) * K, (y + 34) * K, 14 * K, (h - 68) * K, 7 * K); g.fill();
  T(o.title, x + w - 54, y + 62, 50, o.col, 900, 'right'); T(o.range, x + w - 54, y + 128, 39, '#fff', 700, 'right');
  const kw = Math.min(o.panels.length, landed(o.panels, t)) * KW;
  g.direction = 'ltr'; g.textAlign = 'left'; g.font = `900 ${92 * K}px Cairo`; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(kw.toFixed(1), (x + 48) * K, (y + 84) * K); T('كيلوواط', x + 48, y + 150, 32, 'rgba(255,255,255,.75)', 700, 'left');
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect((x + 44) * K, (y + 194) * K, (w - 96) * K, 2 * K);
  o.rows.forEach((r, i) => { const b = seg(t, r.t - .08, r.t + .22); if (b <= 0) return; const ry = y + 246 + i * 82; g.globalAlpha = a * z * b; mark(x + w - 82, ry, r.k, b); T(r.s, x + w - 132 + (1 - eo(b)) * 40, ry + 2, 42, '#fff', 700, 'right'); if (r.v) T(r.v, x + 48, ry + 2, 50, GOLD, 900, 'left'); });
  g.restore();
}
const CARD1 = { title: 'الفئة الأولى', range: 'من 1 إلى 11 كيلوواط', col: '#5BC8F5', panels: heroPanels, rows: [
  { t: word('cat1', 'مقاول'), k: 'yes', s: 'يكفي مقاول مؤهل' }, { t: word('cat1', 'استشاري'), k: 'yes', s: 'بدون استشاري' },
  { t: word('cat1', 'موافقة'), k: 'yes', s: 'بدون موافقة مسبقة' }, { t: word('cat1', 'تسجل'), k: 'yes', s: 'تسجيل الطلب' }, { t: word('cat1', 'ورسوم'), k: 'yes', s: 'رسوم الطلب والربط', v: '0 ريال' }] };
const CARD2 = { title: 'الفئة الثانية', range: 'فوق 11 إلى 50 كيلوواط', col: '#F5B52E', panels: bigPanels, rows: [
  { t: word('cat2', 'المقاول'), k: 'yes', s: 'يكفي مقاول مؤهل' }, { t: word('cat2', 'التصميم'), k: 'note', s: 'مراجعة التصميم' },
  { t: word('cat2', 'الربط'), k: 'note', s: 'موافقة على الربط' }, { t: word('cat2', 'والرسوم'), k: 'note', s: 'رسوم الطلب والربط', v: '700 ريال' }] };
function lawCard(t) {   // the question + the scale of the first two categories
  const a = seg(t, shotStart('law') + .1, shotStart('law') + .5), z = 1 - seg(t, shotEnd('law') - .2, shotEnd('law')); if (a <= 0 || z <= 0) return;
  const q = seg(t, word('law', 'كم') - .1, word('law', 'كم') + .3), y = 150;
  g.save(); g.globalAlpha = a * z; g.fillStyle = DARK; rr(90 * K, y * K, 900 * K, 520 * K, 34 * K); g.fill();
  T('لائحة الطاقة المتجددة للاستهلاك الذاتي', 540, y + 66, 41, '#fff', 700); T('الهيئة السعودية لتنظيم الكهرباء · 2026', 540, y + 124, 33, 'rgba(255,255,255,.72)', 700);
  g.globalAlpha = a * z * q; T('كم كيلو نظامك؟', 540, y + 230 + (1 - eo(q)) * 24, 84, GOLD, 900);
  const bar = (x0, x1, col, s, d) => { const b = eo(seg(q, d, 1)); g.fillStyle = col; const w = (x1 - x0) * b; rr((x1 - w) * K, (y + 338) * K, w * K, 74 * K, 16 * K); g.fill(); if (b > .8) T(s, (x0 + x1) / 2, y + 377, 40, '#0b141d', 900); };
  bar(640, 940, '#5BC8F5', '1 – 11', 0); bar(140, 624, '#F5B52E', '11 – 50', .3); T('كيلوواط', 540, y + 458, 34, 'rgba(255,255,255,.8)', 700);
  g.restore();
}
function stamp(t) {   // «معتمد»: lands on the word
  const s0 = word('warn', 'معتمد'), a = seg(t, s0 - .05, s0 + .16), z = 1 - seg(t, shotEnd('warn') - .2, shotEnd('warn')); if (a <= 0 || z <= 0) return;
  g.save(); g.globalAlpha = Math.min(1, a * 2) * z; g.translate(540 * K, 400 * K); g.rotate(-.045); const s = lerp(1.7, 1, eo(a)); g.scale(s, s); g.translate(-540 * K, -400 * K);
  g.fillStyle = 'rgba(255,255,255,.95)'; rr(130 * K, 230 * K, 820 * K, 340 * K, 30 * K); g.fill(); g.strokeStyle = SIGN; g.lineWidth = 9 * K; rr(150 * K, 250 * K, 780 * K, 300 * K, 20 * K); g.stroke();
  T('مقاول مؤهل', 540, 338, 82, SIGN, 900); T('معتمد من لجنة التأهيل · وزارة الطاقة', 540, 462, 41, '#1d2a33', 700); g.restore();
}
const TITLE = { t0: .35, t1: shotEnd('hook') - .1, text: 'تركب ألواح شمسية؟ النظام تغيّر' };
function hud(t) {
  g.clearRect(0, 0, W, H); if (QS.has('nohud')) return;
  if (t > TITLE.t0 && t < TITLE.t1) signPanel(W / 2, 300 * K, TITLE.text, 56 * K, seg(t, TITLE.t0, TITLE.t0 + .25) * (1 - seg(t, TITLE.t1 - .25, TITLE.t1)));
  lawCard(t); card(t, 'cat1', CARD1); card(t, 'cat2', CARD2); stamp(t);
  const sb = SUBS.find(s => t >= s.t0 && t < s.t1);
  if (sb && t < END0) signPanel(W / 2, H - 400 * K, sb.text, 52 * K, seg(t, sb.t0, sb.t0 + .12) * (1 - seg(t, sb.t1 - .12, sb.t1)));
  if (t >= END0) endCard(t);
}
function endCard(t) {
  const a = seg(t, END0, END0 + .5);
  g.save(); g.globalAlpha = a; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const bw = 880 * K, bh = 760 * K, x = (W - bw) / 2, y = H * .5 - bh / 2 + (1 - eo(a)) * 40 * K;
  g.fillStyle = SIGN; rr(x, y, bw, bh, 30 * K); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5 * K; rr(x + 16 * K, y + 16 * K, bw - 32 * K, bh - 32 * K, 20 * K); g.stroke();
  if (logo) { const lh = 300 * K, lw = lh * logo.width / logo.height; g.drawImage(logo, W / 2 - lw / 2, y + 50 * K, lw, lh); }
  g.fillStyle = '#fff'; g.font = `900 ${54 * K}px Cairo`; g.fillText('راسل مهندس طاقات بديلة', W / 2, y + 430 * K);
  g.font = `700 ${40 * K}px Cairo`; g.fillStyle = 'rgba(255,255,255,.9)'; g.fillText('على الواتساب', W / 2, y + 500 * K);
  g.direction = 'ltr'; g.font = `900 ${56 * K}px Cairo`; g.fillStyle = '#ffd34d'; g.fillText('+966 57 949 9886', W / 2, y + 600 * K);
  g.direction = 'rtl'; g.font = `900 ${38 * K}px Cairo`; g.fillStyle = '#fff'; g.fillText('✓ مقاول مؤهل', W / 2, y + 686 * K);
  g.restore();
}
EV.push({ t: +word('warn', 'معتمد').toFixed(3), type: 'stamp' }, { t: +END0.toFixed(3), type: 'end' });
EV.sort((a, b) => a.t - b.t);
window.PLAN_TIMES = IDS.map(id => [id, shotStart(id), id]);
window.DUR = DUR; window.EV = EV; window.render = render;
render(0); window.READY = true;
