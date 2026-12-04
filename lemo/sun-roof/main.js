// «سطحك… محطة كهرباء» — Tilt-Shift Miniature (Lemo-Opuscar style) for Taqat Badila / AL_video.
// One Riyadh neighbourhood, dawn to the next dawn. The whole page is a function of t (window.render(t)), deterministic.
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

// —— The film's clock (seconds since midnight) as a smooth monotone curve; rate = time-lapse speed ——
const turn0 = shotStart('turn'), C_TURN = hm(14, 2);
const clockF = monotone([
  [0, hm(5, 38)], [shotStart('day'), hm(6, 25)], [shotStart('noon'), hm(11, 35)],
  [turn0 - .35, C_TURN - 60], [turn0 + .5, C_TURN], [shotStart('payoff') - .1, C_TURN + (shotStart('payoff') - .1 - turn0 - .5) * 1.4],
  [shotStart('night'), hm(17, 35)], [shotStart('cta'), hm(21, 10)], [END0, hm(30, 15)], [DUR + .5, hm(30, 40)],
]);
const rateAt = t => (clockF(t + .02) - clockF(t - .02)) / .04;
// visual time for vehicles: follows the clock but capped, so cars jitter like a time-lapse instead of teleporting
const VT = (() => { const dt = 1 / 240, n = Math.ceil((DUR + 1) / dt), a = new Float64Array(n + 1); for (let i = 1; i <= n; i++) a[i] = a[i - 1] + Math.min(rateAt(i * dt), 26) * dt; return t => { const x = clamp(t, 0, DUR + 1) / dt, i = Math.floor(x); return lerp(a[i], a[Math.min(i + 1, n)], x - i); }; })();
// time-lapse stutter: the world steps at 8 Hz above ×6 and 12 Hz above ×2; the camera stays smooth
const stepT = t => { if (QS.has('nostep')) return t; const r = rateAt(t), hz = r >= 6 ? 8 : r >= 2 ? 12 : 0; return hz ? Math.floor(t * hz + 1e-6) / hz : t; };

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
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HERO = V(HX, HH, HZ);

// —— Panels: the hero roof (built during «panels»), then the neighbours (during the CTA rise) ——
const pMat = panelMaterial();
const heroPanels = addPanels(scene, R0, pMat, { rows: 3, north: 5.6 });
const PANEL_T0 = SC.panels.t0 + .55, PANEL_T1 = SC.panels.t1 - 1.6;
heroPanels.forEach((g, i) => { g.userData.t = PANEL_T0 + (PANEL_T1 - PANEL_T0) * (i / Math.max(1, heroPanels.length - 1)); });
const others = hood.roofs.filter(r => !r.hero && !r.mosque).map(r => ({ r, d: Math.hypot((r.x0 + r.x1) / 2 - HX, ((r.z0 + r.z1) / 2 - HZ) * 1.3) }))
  .filter(o => o.d < 150).sort((a, b) => a.d - b.d).slice(0, 13);
const OT0 = SC.cta.t0 + .5, OT1 = END0 - .4;
const otherPanels = others.map((o, k) => {
  const L = addPanels(scene, o.r, pMat, { rows: 2, north: 6.5 }), t = OT0 + (OT1 - OT0) * (k / others.length);
  L.forEach((g, i) => { g.userData.t = t + i * .025; }); return L;
}).flat();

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
  hood.parked.forEach((p, i) => { _q.setFromAxisAngle(YA, 0); _m.compose(_p.set(p.x, CURB, p.z), _q, _s); cars.setMatrixAt(n, _m); cars.setColorAt(n, _c.set(CARCOL[Math.floor(hash(i * 5.1) * CARCOL.length)])); n++; });
  cars.count = n; cars.instanceMatrix.needsUpdate = true; if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
}

// —— Cameras: every shot has a reason (TREATMENT.md) ——
const BAND = (y, w, amp = 28, mix = .55, tilt = 0) => ({ y, w, amp, mix, tilt, pow: 1.2 });
const rotY = (v, a) => V(v.x * Math.cos(a) + v.z * Math.sin(a), v.y, -v.x * Math.sin(a) + v.z * Math.cos(a));
const UPY = V(0, 1, 0);
const CAM = {
  hook: u => { const look = V(HX - 8, 0, HZ - 34).lerp(V(HX - 2, 0, HZ - 26), eio(u)); return { look, pos: look.clone().add(V(22, lerp(270, 235, eio(u)), lerp(205, 180, eio(u)))), fov: 31, band: BAND(.5, .07, 26, .5), aper: 6000, span: 230 }; },
  day: u => { const look = V(HX - 2, 0, HZ - 22).lerp(V(HX + 4, 2, HZ - 10), eio(u)); const pos = look.clone().add(V(lerp(-46, -34, u), lerp(175, 150, u), lerp(160, 140, u)));
    const f = V(HX + lerp(-30, 10, u), 6, lerp(HZ - 70, HZ - 2, ss(u))); return { look, pos, fov: 30, band: Object.assign(BAND(.5, .06, 28, .6), { follow: f }), aper: 7000, span: 200 }; },
  noon: u => { const look = V(HX + lerp(34, 20, eio(u)), HH, HZ + 1); return { look, pos: look.clone().add(V(-20, 98, 86)), fov: 29, band: Object.assign(BAND(.5, .045, 30, .6), { follow: look }), aper: 5000, span: 110 }; },
  turn: (u, t) => {   // rack + push from the neighbours' roofs onto the one house, as time drops to ×1
    const k = eio(seg(t, shotStart('turn'), shotStart('turn') + 1.4));
    const a = CAM.noon(1), look = a.look.clone().lerp(HERO, k), pos = a.pos.clone().sub(a.look).lerp(V(-5, 46, 42), k).add(look);
    return { look, pos, fov: lerp(29, 29, k), band: Object.assign(BAND(.5, lerp(.05, .03, k), 30, lerp(.6, .45, k)), { follow: look }), aper: lerp(4000, 1600, k), span: lerp(95, 60, k) };
  },
  panels: u => { const th = lerp(-14, 10, eio(u)) * Math.PI / 180, look = HERO.clone().add(V(0, 1.2, 1)); return { look, pos: look.clone().add(rotY(V(-5, 46, 42), th)), fov: 29, band: Object.assign(BAND(.5, .032, 30, .45), { follow: look }), aper: 1600, span: 60 }; },
  payoff: u => { const th = lerp(10, 26, u) * Math.PI / 180, look = HERO.clone().add(V(0, -1, 3)); const k = lerp(1, 1.35, eio(u));
    return { look, pos: look.clone().add(rotY(V(-5, 46, 42).multiplyScalar(k), th)), fov: 29, band: Object.assign(BAND(.5, .04, 30, .5), { follow: look }), aper: 2200, span: 80 }; },
  night: u => { const look = HERO.clone().add(V(0, -HH, -6)); const th = lerp(24, 14, u) * Math.PI / 180; return { look, pos: look.clone().add(rotY(V(-8, lerp(95, 120, eio(u)), lerp(92, 110, eio(u))), th)), fov: 30, band: Object.assign(BAND(.5, .05, 28, .55), { follow: HERO }), aper: 4000, span: 140 }; },
  cta: (u, t) => {   // vertical rise with logarithmic height until the neighbourhood is a pattern of roofs
    const a = CAM.night(1), k = seg(t, shotStart('cta'), END0 + 1.2), e = eio(k), eh = 1 - Math.pow(1 - k, 2.2);
    const lookB = V(HX - 6, 0, HZ - 30), look = a.look.clone().lerp(lookB, e);
    const h0 = a.pos.y, h1 = 470, h = Math.exp(lerp(Math.log(h0), Math.log(h1), eh));
    const off = a.pos.clone().sub(a.look); off.y = 0; off.multiplyScalar(1 - ss(seg(k, .15, .85)) * .995);
    const pos = look.clone().add(off); pos.y = h;
    const up = UPY.clone().lerp(V(0, 0, -1), ss(seg(k, .2, .75))).normalize();
    const tail = seg(t, END0, DUR);
    return { look, pos, up, fov: 31, band: BAND(.5, lerp(.05, .09, k), 26, .7), aper: 9000, span: clamp(h * .8, 120, 480), rot: tail * .06 };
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

// —— Events for the mix (window.EV): cuts, the drop to real time, every panel landing, the roofs lighting up ——
const EV = [];
for (const id of IDS.slice(1)) EV.push({ t: +shotStart(id).toFixed(3), type: 'cut', id });
EV.push({ t: +(turn0 - .35).toFixed(3), type: 'drop' });
heroPanels.forEach((g, i) => EV.push({ t: +(g.userData.t + .32).toFixed(3), type: 'panel', i }));
others.forEach((o, k) => EV.push({ t: +(OT0 + (OT1 - OT0) * (k / others.length) + .3).toFixed(3), type: 'roof', i: k }));
EV.push({ t: +END0.toFixed(3), type: 'end' });
EV.sort((a, b) => a.t - b.t);

// —— Render ——
function panelPose(g, t) {
  const u = seg(t, g.userData.t, g.userData.t + .42);
  g.visible = t >= g.userData.t;
  g.position.y = g.userData.base + (1 - eo(u)) * 7;
  const s = u < 1 ? .6 + .4 * back(u, 2.2) : 1; g.scale.set(s, s, s);
}
function render(t) {
  const tq = stepT(t), clock = clockF(tq);
  const c = camAt(t);
  const S = sky.apply(clock, c.look, c.span, { fog: .00045 * clamp(260 / c.pos.y, .25, 1) });
  const night = S.night;
  hood.headMat.color.setRGB(1, .66, .36).multiplyScalar(.2 + 5 * night); hood.poolMat.opacity = night * .13;
  placeCars(tq, clock, c.look);
  for (const g of heroPanels) panelPose(g, t);
  for (const g of otherPanels) panelPose(g, t);
  // energy: panels glow and the cable carries pulses while the sun works; at night the battery feeds the house
  const sunUp = clamp(S.e / 12), afterBuild = seg(t, PANEL_T1 + .2, PANEL_T1 + 1.2);
  pMat.userData.u.uPulse.value = afterBuild * sunUp * (t < shotStart('night') + 1 ? 1 : .4) + seg(t, OT0, OT1) * sunUp * .6;
  pMat.userData.u.uWave.value = tq * .55;
  const NF0 = SC.night.words[2].t0, nightFeed = seg(t, NF0, NF0 + .4) * (t < shotStart('cta') + 1.5 ? 1 : 0);
  cableMat.uniforms.uOn.value = Math.max(afterBuild * sunUp, nightFeed * .8); cableMat.uniforms.uT.value = tq * .9; cableMat.uniforms.uDir.value = nightFeed > .5 && sunUp < .2 ? -1 : 1;
  const charge = t < shotStart('night') ? 1 : lerp(1, .45, seg(t, shotStart('night'), shotStart('cta')));
  ledMat.color.setRGB(.15, 1.4, .5).multiplyScalar(afterBuild * (.4 + night * 1.6)); led.scale.y = charge; led.position.y = CURB + .85 - (1 - charge) * .6;
  const G = post.grade.uniforms;
  const heat = c.id === 'noon' ? 1 - seg(t, shotStart('turn'), shotStart('turn') + .8) : 0;
  G.expo.value = S.expo * 1.06; G.sat.value = 1.5 - .3 * night; G.contrast.value = .4; G.warm.value = .3 * (1 - night) + .35 * heat;
  G.fade.value = 1;
  post.composer.render();
  hud(t, tq, clock, c);
}

// —— HUD: time-lapse clock (top right), road-sign subtitles (bottom), title tag and end card ——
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
    for (const p of ph) out.push({ t0: p[0].t0 - .06, t1: p.at(-1).t1, text: p.map(w => w.w).join(' ') });
  }
  for (let i = 0; i < out.length; i++) out[i].t1 = Math.min(Math.max(out[i].t1 + .35, out[i].t0 + 1.1), out[i + 1] ? out[i + 1].t0 - .04 : 1e9);
  return out.map(s => ({ ...s, text: s.text.replace(/[،,.…:]+$/u, '') }));
})();
window.SUBS = SUBS;
const TITLE = { t0: .5, t1: SC.hook.t1 - .3, text: 'سطحك… محطة كهرباء نايمة' };
function signPanel(cx, cy, text, size, a = 1) {
  g.save(); g.globalAlpha = a; g.direction = 'rtl'; g.font = `700 ${size}px Cairo`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(text).width + size * 1.3, h = size * 1.75;
  g.fillStyle = SIGN; rr(cx - w / 2, cy - h / 2, w, h, size * .28); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, size * .07); rr(cx - w / 2 + size * .16, cy - h / 2 + size * .16, w - size * .32, h - size * .32, size * .18); g.stroke();
  g.fillStyle = '#fff'; g.fillText(text, cx, cy + size * .06); g.restore();
  return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
}
function hud(t, tq, clock, c) {
  g.clearRect(0, 0, W, H);
  if (QS.has('nohud')) return;
  const A = 1 - seg(t, END0 - .5, END0);
  if (t > .3 && A > 0) {   // clock: 24 h, rate label in Arabic
    const cl = ((clock % 86400) + 86400) % 86400, hh = Math.floor(cl / 3600), mm = Math.floor(cl / 60) % 60, r = rateAt(t);
    g.save(); g.globalAlpha = seg(t, .3, .8) * A;
    const bw = 300 * K, bh = 124 * K, x = W - 48 * K - bw, y = 70 * K;
    g.fillStyle = 'rgba(10,14,18,.58)'; rr(x, y, bw, bh, 16 * K); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; rr(x + 6 * K, y + 6 * K, bw - 12 * K, bh - 12 * K, 11 * K); g.stroke();
    g.fillStyle = '#fff'; g.font = `900 ${58 * K}px Cairo`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.direction = 'ltr';
    g.fillText(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, x + bw / 2, y + 70 * K);
    g.direction = 'rtl'; g.font = `700 ${25 * K}px Cairo`;
    const fast = r > 1.6; g.fillStyle = fast ? '#ffc233' : '#3dff8a';
    g.fillText(fast ? `تصوير متسارع ×${r > 100 ? Math.round(r / 60) * 60 : Math.round(r)}` : 'الوقت الحقيقي ×1', x + bw / 2, y + 106 * K);
    g.restore();
  }
  if (t > TITLE.t0 && t < TITLE.t1) signPanel(W / 2, 300 * K, TITLE.text, 50 * K, seg(t, TITLE.t0, TITLE.t0 + .25) * (1 - seg(t, TITLE.t1 - .25, TITLE.t1)));
  const sb = SUBS.find(s => t >= s.t0 && t < s.t1);
  if (sb && t < END0) signPanel(W / 2, H - 420 * K, sb.text, 52 * K, seg(t, sb.t0, sb.t0 + .12) * (1 - seg(t, sb.t1 - .12, sb.t1)));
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
  g.restore();
}
window.TEXTS = t => {
  const o = [{ id: 'clock', text: 'clock', x0: W - 348 * K, y0: 70 * K, x1: W - 48 * K, y1: 194 * K, pass: true }];
  if (t > TITLE.t0 + .25 && t < TITLE.t1 - .25) o.push({ id: 'title', text: TITLE.text, x0: 100, y0: 250 * K, x1: W - 100, y1: 350 * K });
  if (t >= END0 + .5) o.push({ id: 'end', text: 'راسل مهندس طاقات بديلة على الواتساب +966 57 949 9886', x0: 100 * K, y0: H * .3, x1: W - 100 * K, y1: H * .7 });
  return o;
};

window.DUR = DUR; window.EV = EV; window.render = render;
render(0); window.READY = true;
