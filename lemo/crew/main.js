// «القبطان وفريقه» — the parts of one small device as a crew with three minutes to bring the water before the guests knock.
// The whole page is a function of t. Every event hangs on a spoken word (timing.json), so any cast of voices stays in sync.
import * as THREE from 'three';
import { makePost } from './post.js';
import { V, studioEnv, bgTex, canvasTex } from './kit.js';
import { deck, tank, door, tray, COL, AT, HEAD } from './stage.js';
import * as Y from './story.js';
import { makeHud, RED, GRN, YEL, CY } from './hud.js';
import { clamp, seg, lerp, ss, eo, back, hash } from '/core/lib.js';
const QS = new URLSearchParams(location.search), W = innerWidth, H = innerHeight, PI = Math.PI;
for (const f of ['900 60px Cairo', '700 40px Cairo']) for (const s of ['سطح', 'ESP32 0']) await document.fonts.load(f, s); await document.fonts.load('700 40px JBM', '0:%');
const TM = await (await fetch('timing.json')).json(), DUR = TM.dur, SC = Object.fromEntries(TM.scenes.map(s => [s.id, s])), IDS = TM.scenes.map(s => s.id);
const bare = s => s.replace(/[\u064B-\u0652]/g, '').replace(/^[«"(]+/, '');
const w = (id, p, n = 0) => { const L = SC[id].words.filter(x => bare(x.w).startsWith(p)); if (!L[n]) throw new Error(`word not found: ${id} / ${p} #${n}`); return L[n].t0; };
const a_ = id => SC[id].t0, z_ = id => SC[id].t1;   // a line's first and last sound
const st = id => id === IDS[0] ? 0 : a_(id) - .1;    // where its shot starts

// ---------- renderer and looks ----------
const R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.setSize(W, H); R.toneMapping = THREE.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.localClippingEnabled = true; document.getElementById('stage').appendChild(R.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, W / H, 5, 6000), ssaa = +(QS.get('ssaa') ?? 1.5);
const post = makePost(R, scene, cam, W, H, { ssaa, ao: !QS.has('noao'), aoRadius: 3, aoAmt: .8 }); post.bloom.strength = .34; post.bloom.threshold = 1.05; post.bloom.radius = .55; post.dof.band.mix = 0; const GU = post.grade.uniforms; GU.contrast.value = .22;
const key = new THREE.DirectionalLight('#fff', 2); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 4; key.shadow.bias = -.0002; const fill = new THREE.DirectionalLight('#cfe0ff', .5), hemi = new THREE.HemisphereLight('#dfeaff', '#7a6a55', 0); scene.add(key, key.target, fill, fill.target, hemi);
const once = f => { let v; return () => v ??= f(); };
const duskT = once(() => canvasTex(64, 1024, (g, a, b) => { const r = g.createLinearGradient(0, 0, 0, b); r.addColorStop(0, '#1b2a4e'); r.addColorStop(.42, '#4a5686'); r.addColorStop(.66, '#c07a72'); r.addColorStop(.84, '#f0a765'); r.addColorStop(1, '#f6c98c'); g.fillStyle = r; g.fillRect(0, 0, a, b); }));
const LOOK = {
  deck: { env: once(() => studioEnv(R, { room: '#1a212c', top: 3.4, side: 5, front: 1.1, floor: '#14110e' })), ei: .5, bg: once(() => bgTex('#232a36', '#161b24', '#0b0e13')), key: ['#ffdcb0', 1.9, -70, 150, 70], fill: ['#86aaff', .55, 90, 50, -40], hemi: 0, expo: 1.14, sat: 1.18, warm: .08, amt: .36 },
  dusk: { env: once(() => studioEnv(R, { room: '#5d668f', roomK: .9, top: 2.4, side: 3, front: 1.2, floor: '#6a5548' })), ei: .5, bg: duskT, key: ['#ffb27a', 2.1, 90, 80, 110], fill: ['#8fa6e8', .55, -90, 70, 80], hemi: .22, expo: 1.0, sat: 1.18, warm: .1, amt: .26 },
  hall: { env: once(() => studioEnv(R, { room: '#4a3d30', roomK: .8, top: 3, side: 3, front: 1.6, floor: '#3a2c20' })), ei: .5, bg: once(() => bgTex('#5a4433', '#33261c', '#17110c')), key: ['#ffd7a2', 2.1, -70, 130, 110], fill: ['#ffcf9a', .35, 90, 60, 60], hemi: .1, expo: 1.0, sat: 1.15, warm: .16, amt: .32 },
  bench: { env: once(() => studioEnv(R, { room: '#2b2520', floor: '#3a2a1c', front: 2.2 })), ei: .66, bg: once(() => bgTex('#6a5442', '#33271f', '#15100c')), key: ['#ffe9cf', 2.6, -70, 150, 60], fill: ['#cfe0ff', .55, 90, 70, 50], hemi: 0, expo: 1.1, sat: 1.14, warm: .18, amt: .3 },
};
const SETS = { deck, tank, door, tray, house: () => ({ ...Y.house(), look: 'dusk' }), cup: Y.cup };
const floor = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: .7 })); floor.rotation.x = -PI / 2; floor.receiveShadow = true; scene.add(floor);
let cur = null, curN = ''; const built = {}; const cRed = new THREE.Color('#ff2a1a'), cKey = new THREE.Color(), cFill = new THREE.Color();
function use(n) { if (curN === n) return cur; if (cur) scene.remove(cur.g); cur = built[n] ??= SETS[n](); curN = n; scene.add(cur.g); const L = LOOK[cur.look]; scene.environment = L.env(); scene.background = L.bg(); hemi.intensity = L.hemi; floor.visible = n === 'cup'; return cur; }

// ---------- camera ----------
const SH = [], EV = []; const E = (type, t, o = {}) => EV.push({ type, t, ...o });
// camera state: [x, y, z, visible width, azimuth°, elevation°]; the target sits a little above the middle of the frame
const S = (t0, set, a, b, on, o = {}) => SH.push({ t0, set, a, b: b || a, on, ...o });
const mixA = (a, b, u) => a.map((x, i) => i === 3 ? Math.exp(lerp(Math.log(x), Math.log(b[i]), u)) : lerp(x, b[i], u));
function setCam(q, o, t, m) {
  const [x, y, z, wd, az, el] = q, fov = o.fov ?? 28, d = wd / (2 * Math.tan(fov * PI / 360) * W / H), a = az * PI / 180, e = el * PI / 180, h = .0022 * wd, sh = (o.shake ? o.shake(t) : 0) * wd * .012; const c = V(x + Math.sin(t * .9) * h + Math.sin(t * 71) * sh, y + Math.sin(t * .63 + 1) * h + Math.sin(t * 83 + 2) * sh, z);
  cam.fov = fov; cam.position.set(c.x + d * Math.sin(a) * Math.cos(e), c.y + d * Math.sin(e), c.z + d * Math.cos(a) * Math.cos(e)); cam.near = Math.max(.5, d * .08); cam.far = d * 12 + 1500; cam.up.set(Math.sin((o.roll ?? 0) * PI / 180), Math.cos((o.roll ?? 0) * PI / 180), 0); cam.lookAt(c); cam.setViewOffset(W, H, 0, H * (o.off ?? .045), W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const L = LOOK[cur.look], sp = (o.sp ?? 1) * wd * 1.05 + (o.spa ?? 8), dir = V(...L.key.slice(2)).normalize(); key.target.position.copy(c); key.target.updateMatrixWorld(); key.position.copy(c).addScaledVector(dir, sp * 3 + 60); const k = key.shadow.camera; Object.assign(k, { left: -sp, right: sp, top: sp * 1.35, bottom: -sp * 1.35, near: 1, far: sp * 7 + 200 }); k.updateProjectionMatrix(); key.shadow.normalBias = sp * .0005;
  key.color.copy(cKey.set(L.key[0])).lerp(cRed, m.red * .8); fill.color.copy(cFill.set(L.fill[0])).lerp(cRed, m.red); key.intensity = L.key[1] * m.dim; fill.intensity = (L.fill[1] + m.red * 1.6) * Math.max(.35, m.dim); fill.position.copy(c).add(V(...L.fill.slice(2))); fill.target.position.copy(c); fill.target.updateMatrixWorld(); scene.environmentIntensity = L.ei * (.18 + .82 * m.dim);
  const f = d + (o.focus ?? 0); post.dof.focus = f; const Bp = (o.blur ?? clamp(1700 / wd, 7, 46)) * W / 1080; post.dof.aper = QS.has('nodof') ? 0 : Bp * f; post.dof.maxCoc = QS.has('nodof') ? 0 : 20 * W / 1080; if (post.dof.ao) post.dof.ao.gtaoMaterial.uniforms.radius.value = clamp(wd * .035, .5, 40);
  GU.expo.value = L.expo; GU.sat.value = L.sat; GU.warm.value = L.warm; GU.amt.value = L.amt;
}
const hud = makeHud(document.getElementById('ov'), W, H, TM), P3 = (x, y, z) => V(x, y, z), tie = (p, s, t, t0, o) => hud.tie(cam, p, s, t, t0, o);

// ---------- the voices drive the bodies ----------
const LN = {}; TM.scenes.forEach(s => (LN[s.spk] ??= []).push(s));
const amp = (id, t) => { let m = 0; for (const s of LN[id]) { if (t < s.t0 || t > s.t1 + .05) continue; const x = (t - s.t0) * 30, i = Math.floor(x), f = x - i; m = Math.max(m, lerp(s.env[i] ?? 0, s.env[i + 1] ?? 0, f)); } return m; };
const talk = (id, t) => { let m = 0; for (const s of LN[id]) m = Math.max(m, Math.min(seg(t, s.t0 - .12, s.t0 + .05), 1 - seg(t, s.t1 + .05, s.t1 + .35))); return m; };

// ---------- the story as switches in time ----------
const A = {
  lamps: w('a4', 'كل') + .1,
  pull1: w('c8', 'خذوها') + .12, sag: w('d1', 'تهبط') - .1, faint: z_('d1') + .05,
  land: z_('d8') + .5, join: z_('d8') + .62, wake: z_('d9') + .3,
  pull2: w('e1', 'شدة') + .2, leak: w('e2', 'ثمانية'), short: a_('e5') - .42,
  blow: z_('e9') + .32, brkOff: w('f5', 'افصل') + .35, dry: w('f5', 'نشف'), swapA: w('f5', 'وحط') - .1, swapB: z_('f5') + .1, on2: z_('f5') + .55,
  pull3: z_('g10') + .06, knock: a_('h2') - .82,
};
const PW = [[A.lamps, A.blow], [A.on2, 1e9]], power = t => t < A.lamps ? 0 : t < A.blow ? 1 : t < A.on2 ? 0 : eo(seg(t, A.on2, A.on2 + .25)); void PW;
// the captain: 1 awake … 0 fainted
const awake = t => t < A.lamps ? .8 * (1 - .0) : t < A.sag ? 1 : t < A.faint ? lerp(1, .12, seg(t, A.sag, A.faint)) * (.75 + .25 * Math.sin(t * 40)) : t < A.wake ? 0 + .5 * seg(t, a_('d9') + .3, A.wake) : t < A.blow ? 1 : t < A.on2 ? .22 : 1;
const PULL = [[A.pull1, A.faint + .12], [A.pull2, A.blow + .02], [A.pull3, 1e9]], pull = t => { for (const [a, b] of PULL) { if (t >= a && t < b) return seg(t, a, a + .07); if (t >= b && t < b + .1) return 1 - seg(t, b, b + .1); } return 0; };
const OPEN = [[w('c7', 'تفضل') + .05, A.faint + .05], [a_('d13'), a_('e6') - .05], [a_('g8') + .05, 1e9]], open = t => { let m = 0; for (const [a, b] of OPEN) m = Math.max(m, Math.min(back(seg(t, a, a + .28), 1.4), 1 - ss(seg(t, b, b + .2)))); return m; };
const pumpK = t => t < A.pull1 ? 0 : t < PULL[0][1] ? eo(seg(t, A.pull1, A.pull1 + .5)) : t < A.pull2 ? 1 - ss(seg(t, PULL[0][1], PULL[0][1] + .9)) : t < A.blow ? eo(seg(t, A.pull2, A.pull2 + .5)) * (t > A.short ? .7 + .3 * Math.sin(t * 60) : 1) : t < A.pull3 ? 1 - ss(seg(t, A.blow, A.blow + .9)) : eo(seg(t, A.pull3, A.pull3 + .5));
const LV = [[0, 5.2], [A.pull1, 5.2], [A.faint, 5.6], [A.pull2, 5.6], [w('e2', 'سبعة') - .1, 7], [w('e2', 'ثمانية') - .05, 8], [A.short, 8.6], [a_('g10'), 8.6], [w('h1', 'تسعة') - .1, 9], [w('h1', 'عشرة') - .05, 10], [A.knock, 12.4], [DUR, 16]];
const curve1 = (K, t) => { for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return lerp(K[i - 1][1], K[i][1], seg(t, K[i - 1][0], K[i][0])); return K.at(-1)[1]; };
const level = t => curve1(LV, t), CK = [[w('a3', 'ثلاث'), 180], [w('d5', 'دقيقتين'), 112], [w('g2', 'نص'), 30], [w('h1', 'الموية'), 3], [A.knock, 0]], left = t => t < CK[0][0] ? 180 : curve1(CK, t);
const shortK = t => t > A.short && t < A.blow ? .55 + .45 * Math.sin(t * 37) * Math.sin(t * 23 + 1) : 0;
const mood = t => { const calm = .82; let dim = t < A.lamps ? .34 : lerp(.34, calm, ss(seg(t, A.lamps, A.lamps + .7))); if (t > A.pull1 && t < A.wake + .3) dim = lerp(calm, .4, t < A.faint ? seg(t, A.pull1 + .3, A.faint) : 1 - ss(seg(t, A.wake - .2, A.wake + .3))) * (t < A.faint ? .9 + .1 * Math.sin(t * 31) : 1); if (t > A.short) dim = .62; if (t > A.blow) dim = .15 + .1 * ss(seg(t, A.blow + 1.4, a_('f3'))); if (t > A.on2) dim = lerp(.25, calm + .06, eo(seg(t, A.on2, A.on2 + .4))); let red = t > A.short && t < A.blow ? .55 + .35 * Math.sin((t - A.short) * 7) : 0; if (t > A.short && t > a_('e9') - .4) red *= 1 - .75 * ss(seg(t, a_('e9') - .4, a_('e9'))); return { dim, red }; };

// ---------- the crew on the bench: one function of t ----------
const EDGE = [104, 46];   // where the capacitor waits, unconnected, at the edge of the table
const kick = (t, t0, d = .35) => t < t0 || t > t0 + d ? 0 : Math.sin(PI * seg(t, t0, t0 + d));
const capPos = t => { const u = seg(t, A.land - .5, A.land), e = ss(u), up = t > a_('d8') - .05 ? 1 : 0; return { x: lerp(EDGE[0], AT.cap[0], e), z: lerp(EDGE[1], AT.cap[1], e), y: 4 * e + 46 * Math.sin(PI * u), lie: 1 - ss(seg(t, a_('d8') - .1, a_('d8') + .22)), up, u }; };
function crew(D, t) {
  D.reset(); const { A: C, W: Wr } = D, pw = power(t), aw = awake(t), pl = pull(t), op = open(t), sh = shortK(t), pk = pumpK(t);
  // captain
  { const p = C.esp.userData.p.userData, a = amp('esp', t), dr = 1 - clamp(aw * 1.4), fall = t > A.sag && t < A.wake + .4 ? ss(seg(t, A.sag, A.faint + .25)) * (1 - back(seg(t, A.wake, A.wake + .4), 1.6)) : 0; p.tilt.rotation.set(1.12 + a * .07 - fall * .34 + .012 * Math.sin(t * 1.7), 0, fall * .16); C.esp.position.y = 4 + a * .9 + 1.6 * kick(t, a_('d12'), .3) + 1.4 * kick(t, a_('g9'), .3); C.esp.rotation.y = .05 * Math.sin(t * .8); p.set(t < A.lamps ? .7 : aw * (t > A.blow && t < A.on2 ? .35 : 1), a, t); void dr; }
  // doorman: stands sideways when the way is open
  { const a = amp('gate', t), bow = ss(seg(t, a_('c7') - .12, a_('c7') + .12)) * (1 - ss(seg(t, z_('c7') + .1, z_('c7') + .45))) + .7 * kick(t, a_('g8') - .05, .5); C.gate.rotation.set(bow * .3, op * 1.05, 0); C.gate.position.y = 4 + a * .5 + 1.5 * kick(t, a_('c5'), .22); if (t > a_('e6') && t < A.blow) C.gate.position.x = Math.sin(t * 60) * .16; }
  // relay
  { const p = C.rly.userData.p, a = amp('rly', t); p.pull(pl, pl > .02 && pl < .98 ? 1 : t > A.short && t < A.blow ? .6 + .4 * Math.sin(t * 90) : 0); let hop = a * 1.9 * Math.abs(Math.sin(t * 13)); for (const [q] of PULL) hop += 5.5 * kick(t, q - .02, .34); const strain = Math.max(ss(seg(t, a_('e1'), A.pull2)) * (t < A.pull2 ? 1 : 0), ss(seg(t, a_('g10'), A.pull3)) * (t < A.pull3 ? 1 : 0), t > A.short && t < A.blow ? .9 : 0, .45 * seg(t, a_('c8'), A.pull1) * (t < A.pull1 ? 1 : 0)); const sq = 1 + .07 * a - .1 * strain * (t < A.short || t > A.blow ? 1 : 0); C.rly.scale.set(1 + (1 - sq) * .5, sq, 1 + (1 - sq) * .5); C.rly.position.set(Math.sin(t * 77) * strain * .45, 4 + hop, Math.sin(t * 91) * strain * .3); C.rly.rotation.set(0, .12 * Math.sin(t * 2.1) * talk('rly', t) + (t > a_('b6') - .3 && t < z_('b7') ? .55 * ss(seg(t, a_('b6') - .3, a_('b6') + .1)) * (1 - ss(seg(t, z_('b7') - .3, z_('b7')))) : 0) + (t > a_('i3') - .2 ? .5 * ss(seg(t, a_('i3') - .2, a_('i3') + .15)) : 0), a * .06 * Math.sin(t * 13)); }
  // capacitor
  { const q = capPos(t), a = amp('cap', t), rock = q.lie * (.1 + .3 * a) * Math.sin(t * 15), p = C.cap.userData.p, on = t >= A.land, bounce = 3 * kick(t, A.land, .22) + a * 1.6 * Math.abs(Math.sin(t * 15)); C.cap.position.set(q.x - AT.cap[0], q.y + 5.7 * q.lie + bounce * (1 - .6 * q.lie), q.z - AT.cap[1]); C.cap.rotation.set(0, on ? .1 * Math.sin(t * 15) * a : .4, 0); const L_ = -PI / 2 * q.lie; C.cap.rotation.z = L_ + (on ? .07 * Math.sin(t * 14) * a : 0) - q.u * (1 - q.u) * 4 * .5 + (q.lie < 1 ? 0 : 0); C.cap.rotation.x = 0; if (q.lie > .01) { C.cap.rotation.y = -.55 * q.lie + rock; } p.xray(t > a_('d9') - .1 && t < z_('d11') + .2 ? Math.min(ss(seg(t, a_('d9') - .1, a_('d9') + .2)), 1 - ss(seg(t, z_('d11') - .1, z_('d11') + .2))) : t > a_('g6') - .1 && t < z_('g6') + .3 ? 1 : 0, t < A.wake ? 1 - .75 * ss(seg(t, a_('d9') + .15, A.wake)) : lerp(.25, 1, ss(seg(t, A.wake, A.wake + 1.2)))); for (const k of ['cp', 'cg']) { const g = eo(seg(t, A.join, A.join + .3)), n = Wr[k].geometry.index.count; Wr[k].visible = g > .01; Wr[k].geometry.setDrawRange(0, Math.floor(n * g / 60) * 60); } }
  // fuse: the one that says nothing; then its successor
  { const f = C.fuse.userData.p, h = t > A.short && t < A.blow ? .12 + .88 * seg(t, a_('e9') - .3, A.blow) ** 1.4 + amp('fuse', t) * .5 : t < A.blow ? .05 * pw : 0, cut = seg(t, A.blow, A.blow + .06); f.blow(h, cut, cut > 0 ? Math.exp(-(t - A.blow) * 6) : 0); const s = ss(seg(t, A.swapA, A.swapA + .5)), n = seg(t, A.swapA + .3, A.swapB); C.fuse.position.set(6 * s, 4 - 4 * ss(seg(s, .6, 1)) + 22 * Math.sin(PI * s), 36 * s); C.fuse.rotation.y = -.5 * s; D.F2.visible = t > A.swapA + .3; D.F2.position.set(AT.fuse[0], 4 + 62 * (1 - eo(n)), AT.fuse[1]); D.F2.rotation.set(0, (1 - eo(n)) * .6, 0); D.f2.blow(t > A.swapB ? .04 + .5 * Math.max(kick(t, a_('i5') + .3, 1.6), 0) + (t > A.pull3 ? .06 : 0) : 0, 0, 0); }
  D.mcb.lever(t < A.brkOff ? 1 : t < A.on2 - .06 ? 1 - seg(t, A.brkOff, A.brkOff + .07) : seg(t, A.on2 - .08, A.on2)); const live = t < A.blow || t > A.on2 ? 1 : 0;
  // currents
  for (const k of ['in', 'n1', 'n2']) Wr[k].flow(live * (k === 'in' && sh ? 1.2 + sh : .5), t, 1); const hot = pw * (sh ? 1.5 + sh : pl * 1.3); Wr.out.flow(pw * (sh ? 1.4 + sh : .6), t, 1); Wr.feed.flow(pw * Math.max(.35, sh ? 1.5 + sh : pl * 1.2), t, 1); Wr.hot.flow(hot, t, 1); if (sh) for (const k of ['in', 'out', 'feed', 'hot']) Wr[k].userData.u.uC.value.set('#ff3a20');
  const dc = pw * (t > A.sag && t < A.wake ? .3 : 1); Wr.v5.flow(dc * .9, t * 1.4); Wr.gnd.flow(dc * .7, t * 1.4); const give = t > a_('d9') && t < A.wake + .4; Wr.cp.flow(t > A.join + .3 ? pw * (give ? 1.8 : .8) : 0, give ? -t * 3 : t); Wr.cg.flow(t > A.join + .3 ? pw * .6 : 0, t);
  const sg = Math.max(talkT(t, 'c3') * .8, t > a_('c6') + .1 && t < A.faint ? aw : 0, t > a_('d12') && t < a_('e6') - .2 ? 1 : 0, t > a_('g7') ? 1 : 0); Wr.sig.flow(sg * 1.3 * pw, t * 2); const cur = op * pw * (t > A.faint && t < A.pull2 - .6 ? 0 : 1); Wr.col.flow(cur * 1.2, t * 2); Wr.emi.flow(cur * 1.1, t * 2); Wr.v5b.flow(cur * (pl > .5 ? 1 : 1.4), t * 1.8); Wr.dk.flow(0, t); Wr.da.flow(0, t); Wr.sen.flow(pw * (.3 + 1.4 * amp('eye', t)), t * 3);
  // whoever speaks stands in the light
  const alive = { esp: aw, gate: pw, rly: pw, cap: t > A.join ? pw : 0, fuse: pw }; for (const id in alive) { const p0 = t < A.lamps + 1 ? seg(t, A.lamps + { esp: 0, gate: .16, rly: .3, fuse: .44, cap: 9 }[id], A.lamps + { esp: .1, gate: .26, rly: .4, fuse: .54, cap: 9.1 }[id]) : t > A.on2 && t < A.on2 + 1 ? seg(t, A.on2 + { fuse: 0, rly: .12, gate: .24, esp: .36, cap: .48 }[id], A.on2 + { fuse: .1, rly: .22, gate: .34, esp: .46, cap: .58 }[id]) : 1, tk = talk(id, t); D.ring(id, (alive[id] * .16 + tk * (.7 + 1.2 * amp(id, t)) * Math.max(.3, alive[id])) * p0); }
  let best = null, bk = 0; for (const id in HEAD) { const k = talk(id, t); if (k > bk) { bk = k; best = id; } } if (best) { const p = best === 'cap' && t < A.land ? [capPos(t).x, 10, capPos(t).z] : HEAD[best]; D.spot(p, COL[best], bk * (.7 + .5 * amp(best, t)) * (t > A.blow && t < A.on2 ? .34 : 1) * (best === 'esp' ? .5 : best === 'cap' && t < A.land ? 1.9 : 1), t > A.short && t < A.blow ? .7 : 0); }
  D.lamps.forEach((l, i) => l.set(t > A.short && t < A.on2 ? .3 : .55));
  if (t > A.blow - .02) { D.burst([AT.fuse[0], 9, AT.fuse[1]], t - A.blow, 1); D.sm.position.set(AT.fuse[0], 9, AT.fuse[1]); D.sm.update(t, seg(t, A.blow + .1, A.blow + .5) * (1 - seg(t, a_('f5') - 1, a_('f5') + .5)), 9, 46); } if (t > A.short && t < A.blow) { D.sm2.position.set(-36, 20, 48); D.sm2.update(t, seg(t, A.short + .5, A.short + 1.5) * .7, 8, 40); const c = ((t - A.short) % .62); D.burst([-37, 8, 60], c, .34, Math.floor((t - A.short) / .62) * 13); }
}
const talkT = (t, id) => Math.min(seg(t, a_(id), a_(id) + .1), 1 - seg(t, z_(id), z_(id) + .2));

// ---------- shot makers ----------
const DK = (t0, a, b, f, o = {}) => S(t0, 'deck', a, b, (t, s, u) => { crew(s, t); f && f(t, s, u); }, o);
const hd = (id, wd, az, el, dx = 0, dy = 0) => { const h = id === 'edge' ? [EDGE[0], 9, EDGE[1]] : HEAD[id]; return [h[0] + dx, h[1] + dy, h[2], wd, az, el]; };
const CU = (t0, id, [w0, a0, e0], [w1, a1, e1], f, o) => DK(t0, hd(id, w0, a0, e0), hd(id, w1, a1, e1), f, o);
// the lookout in the tank: he looks down at the water, and up at us when he calls
const jit = t => .25 + .9 * amp('eye', t);
const TK = (t0, a, b, look, f, o = {}) => S(t0, 'tank', a, b, (t, s, u) => { s.set({ t, level: level(t) / 100, on: pumpK(t), look: typeof look === 'function' ? look(t) : look, turn: .22 * Math.sin(t * 3.1) + .1 * Math.sin(t * 7.7), jig: jit(t), a: amp('eye', t), k: 1 }); f && f(t, s, u); }, { blur: 9, spa: 30, ...o });
const EX = 40, EYY = 136, EZ = 20, tk = (wd, az, el, dy = 0) => [EX, EYY + dy, EZ, wd, az, el];
const PM = (t0, a, b, f, o = {}) => S(t0, 'tank', a, b, (t, s, u) => { const q = t > A.short && t < A.blow ? t - A.short : -1; s.set({ t, level: .2, on: pumpK(t), pump: 1, leak: t > A.leak - 6 && t < A.dry ? A.leak - 6 : null, wetK: t < A.leak - 4 ? 0 : t < A.dry ? .75 : .75 * (1 - ss(seg(t, A.dry, A.dry + .6))), flash: q < 0 ? 0 : Math.max(Math.exp(-q * 7), q < .9 ? .5 * Math.max(0, Math.sin(q * 60)) : 0) }); f && f(t, s, u); }, { blur: 9, spa: 20, ...o });
const DR = (t0, a, b, near, o = {}) => S(t0, 'door', a, b, (t, s) => { const K = [A.knock, A.knock + .2, A.knock + .4].filter(k => t >= k); s.set({ t, near: near(t), knock: K.length ? t - K.at(-1) : -1 }); }, { blur: 10, spa: 40, ...o });
const TR = (t0, a, b, o = {}) => S(t0, 'tray', a, b, (t, s) => s.set({ t }), { blur: 12, ...o });
const HS = (t0, a, b, o = {}) => S(t0, 'house', a, b, (t, s) => s.set({ t, level: level(t) / 100, ground: .86, on: pumpK(t), water: t > A.pull3 + 1.4 ? 1 : 0, dev: 1, hi: .5 }), o);
const CARDS = [], card = (t0, t1, title, sub, col = YEL) => CARDS.push({ t0, t1, title, sub, col }), who = id => card(a_(id) - .05, z_(id) + .15, TM.speakers[SC[id].spk].name === 'المخ' ? 'المخ (ESP32)' : TM.speakers[SC[id].spk].name, { esp: 'يفكّر ويقرّر', eye: 'يراقب الموية', gate: 'بوّاب الكهرب', rly: 'عضلات تشغّل الدينمو' }[SC[id].spk], COL[SC[id].spk]);

// ---------- A: five percent ----------
E('roof', 0, { t1: st('a2') });
TK(0, tk(60, 16, 5, -26), tk(22, -6, 2), t => 1 - ss(seg(t, w('a1', 'كابتن', 1) - .15, w('a1', 'كابتن', 1) + .15)) * (1 - ss(seg(t, w('a1', 'الموية') - .1, w('a1', 'الموية') + .15)) * .8), null, { ease: 1, e0: 0, e1: z_('a1') - .1 });
CU(st('a2'), 'esp', [46, -16, 14], [40, -8, 12]); TR(w('a2', 'والضيوف') - .1, [0, 11, 0, 52, -24, 20], [0, 11, 0, 42, -10, 16]);
TK(st('a3'), tk(24, 12, -6), tk(19, -4, -2), .05); DR(w('a3', 'عند') - .1, [24, 118, 0, 170, 14, 4], [28, 116, 0, 148, 6, 4], () => 0); E('steps2', w('a3', 'عند') + .1, { t1: st('a4'), k: .4 });
CU(st('a4'), 'esp', [58, 10, 4], [50, 6, 6]); DK(w('a4', 'كل') - .1, [6, 6, 8, 190, -26, 34], [4, 8, 14, 172, -12, 30], null, { blur: 6 }); for (const d of [0, .16, .3, .44]) E('switch', A.lamps + d, { k: .55 }); E('hum', A.lamps, { t1: A.pull1, k: .35 });
CU(w('a4', 'وأنت') - .1, 'esp', [42, 4, 12], [31, 0, 14]);
{ const T0 = z_('a4') + .12, T1 = st('b1'); DK(T0, [4, 10, 16, 150, 30, 16], [2, 12, 14, 128, 12, 14], t => hud.title(t, T0 + .05, T1 + .02, 'القبطان', 'وفريقه'), { blur: 8 }); E('whoosh', T0 - .05); }
// ---------- B: the crew ----------
CU(st('b1'), 'esp', [48, -18, 12], [38, -6, 14]); who('b1');
TK(st('b2'), tk(26, 18, 4), tk(18, -8, 0), t => t > w('b2', 'أراقب') - .1 && t < w('b2', 'وما') ? ss(seg(t, w('b2', 'أراقب') - .1, w('b2', 'أراقب') + .15)) * (1 - ss(seg(t, w('b2', 'وما') - .15, w('b2', 'وما') + .05))) : .05); who('b2');
CU(st('b3'), 'gate', [30, 14, 6], [22, 4, 8]); who('b3');
CU(st('b4'), 'rly', [50, 14, 4], [39, 4, 10]); who('b4');
CU(st('b5'), 'fuse', [44, 20, 16], [35, 12, 14]); DK(st('b6'), [2, 10, 48, 84, -30, 14], [4, 10, 50, 74, -22, 14]); CU(st('b7'), 'fuse', [26, 6, 12], [19, 0, 10]);
// ---------- C: a whisper opens the big door ----------
CU(st('c1'), 'esp', [48, 12, 5], [42, 6, 8]); CU(st('c2'), 'rly', [44, -8, 8], [38, 2, 12]); DK(w('c2', 'بس') - .05, hd('rly', 60, 24, 32), hd('rly', 52, 16, 36), t => tie(P3(-31, 22, 42), '؟', t, w('c2', 'ما'), { dx: 190, dy: -210, size: 110, col: COL.rly }));
DK(st('c3'), [8, 6, 8, 54, 26, 28], [14, 6, 18, 42, 14, 28], t => tie(P3(14, 2, 15), 'تيّار صغير', t, w('c3', 'كل') - .1, { dx: 210, dy: 200, size: 54, col: COL.esp }));
CU(st('c4'), 'rly', [42, 10, 6], [36, -4, 8]);
CU(st('c5'), 'gate', [40, -22, 14], [27, -6, 10]); DK(w('c5', 'اهمس') - .1, [-2, 8, 32, 100, 20, 30], [-4, 8, 34, 86, 8, 34]); card(w('c5', 'اهمس') - .1, z_('c5') + .3, 'الترانزستور', 'همسة صغيرة تفتح تيّار كبير', COL.gate);
DK(st('c6'), [9, 7, 11, 36, -24, 24], [20, 6, 20, 28, -8, 24]); CU(st('c7'), 'gate', [28, 6, 10], [25, -6, 14]);
DK(st('c8'), [-34, 6, 34, 74, -34, 40], [-31, 10, 42, 48, -14, 22]); DK(w('c8', 'خذوها') - .18, hd('rly', 40, 12, 14), hd('rly', 34, 4, 12), (t, s) => { s.A.rly.userData.p.xray(1); hud.tag('طَق!', 540, 1240, 170, COL.rly, t, A.pull1, { bare: true }); }); E('relay', A.pull1, { k: 1.8 });
{ const a = Math.max(z_('c8') + .05, A.pull1 + .5); PM(a, [-44, 14, 6, 70, 34, 12], [-46, 14, 6, 58, 20, 10], t => hud.tag('الدينمو اشتغل!', 540, 1330, 76, GRN, t, a + .1, { t1: st('d1') })); E('pump', A.pull1, { t1: A.faint + .5 }); }
// ---------- D: the captain faints ----------
CU(st('d1'), 'esp', [50, 10, 10], [34, -4, 12], t => { if (t > w('d1', 'أنا')) hud.tag('الكهرب هبطت', 540, 1330, 60, RED, t, w('d1', 'أنا')); }); E('powerdown', A.faint); E('relay', A.faint + .1, { k: .7 });
DK(z_('d1') + .2, [-2, 14, 10, 96, 14, 20], [-2, 14, 12, 88, 10, 22]);
DK(st('d2'), [-17, 14, 20, 86, 24, 14], [-15, 16, 18, 72, 14, 14]); CU(st('d3'), 'gate', [26, -10, 6], [23, -4, 6]); CU(st('d4'), 'rly', [44, -14, 18], [36, -4, 16], (t, s) => s.A.rly.userData.p.xray(1));
TK(st('d5'), tk(24, -14, -4), tk(17, 2, 0), .08, null, { shake: () => .35 });
CU(st('d6'), 'edge', [120, 34, 24], [44, 14, 16], null, { ease: 1, e0: st('d6') - .2, e1: a_('d6') + .5 }); E('whoosh', st('d6'), { k: .7 });
CU(st('d7'), 'gate', [28, 26, 10], [24, 20, 10]); DK(st('d8'), hd('edge', 46, 10, 8, 0, 6), hd('edge', 40, 2, 10, 0, 6));
DK(w('d8', 'أنت') - .1, hd('edge', 38, 0, 12, 0, 6), hd('edge', 27, -2, 14, 0, 6)); const HANDS = [[w('d8', 'شبكني') - .05, A.join + .3]];
DK(A.land - .55, [62, 16, 24, 120, 16, 30], [38, 12, 8, 62, 4, 26], null, { ease: 1, e0: A.land - .5, e1: A.land + .15 }); E('whoosh', A.land - .5, { k: .6 }); E('drop', A.land, { k: 1.6 }); E('switch', A.join + .1); E('switch', A.join + .25);
CU(st('d9'), 'cap', [44, -22, 18], [34, -10, 14], null, {}); DK(z_('d9') - .1, [18, 14, 0, 74, 10, 34], [6, 20, -4, 56, 0, 22]); E('hum', a_('d9') + .1, { t1: A.wake, k: 1.1 }); E('blip', A.wake);
CU(st('d10'), 'esp', [40, 8, 16], [36, 2, 16]); DK(st('d11'), [22, 18, 0, 72, 24, 12], [22, 18, 0, 60, 14, 12]); card(w('d11', 'كل') - .1, z_('d11') + .2, 'المكثّف', 'خزّان كهرب صغير، يسند وقت الهبوط', COL.cap);
CU(st('d12'), 'esp', [46, 0, 2], [38, 4, 6]); CU(st('d13'), 'gate', [25, 12, 8], [23, 0, 10]); DK(st('e1'), hd('rly', 40, -14, 6), hd('rly', 33, -4, 8), (t, s) => { if (t > A.pull2 - .1) s.A.rly.userData.p.xray(1); hud.tag('طَق!', 540, 1240, 170, COL.rly, t, A.pull2, { bare: true }); }); E('relay', A.pull2, { k: 1.9 });
// ---------- E: water on the wire ----------
HS(z_('e1') + .25, [-100, 110, 0, 380, 10, 6], [0, 240, 0, 420, 4, 5]); E('pump', A.pull2, { t1: A.blow + .3 }); E('water', A.pull2 + .7, { t1: A.short, k: .8 });
TK(st('e2'), [34, 74, 6, 100, 10, 10], [36, 108, 10, 62, -2, 6], .9); CU(st('e3'), 'rly', [46, 16, 2], [40, 6, 6]);
TK(st('e4'), tk(22, 10, 0), tk(18, 4, 2), t => .8 * ss(seg(t, w('e4', 'لا', 1), w('e4', 'لا', 1) + .3))); PM(w('e4', 'موية') - .15, [-49, 42, 6, 46, 16, 10], [-48, 27, 6, 30, 8, 14], t => tie(P3(-48, 21, 9), 'كهرب!', t, w('e4', 'سلك') - .05, { dx: 190, dy: -330, size: 62, col: RED, t1: A.short + .1 }), { ease: 1, e0: w('e4', 'موية') - .15, e1: z_('e4') }); for (let q = A.leak - 6; q < A.short; q += 1.15) if (q > w('e4', 'فيه') - 1.2) E('drip', q + .77); E('zap', A.short, { k: 1.7 }); E('sizzle', A.short, { t1: A.blow, k: 1.3 }); E('hum', A.short, { t1: A.blow, k: 2.4 });
const SHK = { shake: () => .8 };
CU(st('e5'), 'esp', [44, -10, 10], [38, 2, 12], null, SHK); card(st('e5'), z_('e5') + .15, 'تماس!', 'الكهرب لقت طريق مختصر', RED); DK(st('e6'), hd('gate', 34, 20, 18, -4), hd('gate', 28, 10, 16, -4), null, SHK); CU(st('e7'), 'rly', [38, -16, 14], [28, 2, 12], (t, s) => s.A.rly.userData.p.xray(1), { shake: () => 1.2 });
DK(st('e8'), [4, 12, 20, 170, 24, 26], [4, 12, 20, 140, -10, 22], null, { blur: 6, shake: () => 1 });
CU(z_('e8') + .1, 'fuse', [40, 22, 14], [15, 2, 9], null, { ease: 1, e0: z_('e8') + .1, e1: A.blow }); E('pop', A.blow, { k: 1.6 }); E('zap', A.blow, { k: 2 }); E('powerdown', A.blow + .12);
DK(A.blow + .75, [8, 10, 26, 150, -18, 26], [8, 10, 26, 138, -12, 28], null, { blur: 7 }); E('crackle', A.blow + .3, { t1: st('f4') });
// ---------- F: all but one ----------
CU(st('f1'), 'rly', [48, -12, 14], [44, -8, 14]); CU(st('f2'), 'gate', [36, 18, 12], [34, 14, 12]); CU(st('f3'), 'esp', [50, -6, 10], [48, -2, 10]); CU(w('f3', 'إلا') - .15, 'fuse', [42, 18, 20], [28, 8, 18]);
DK(st('f4'), [0, 10, 50, 92, -26, 14], [4, 9, 52, 76, -16, 14]); card(w('f4', 'عشان') - .1, z_('f4') + .3, 'الفيوز', 'يحترق هو، ويسلم الباقي', COL.fuse);
CU(st('f5'), 'esp', [44, 12, 8], [40, 6, 10]); CU(w('f5', 'أنت') - .1, 'esp', [38, 2, 13], [30, 0, 14]); HANDS.push([w('f5', 'هذا') - .05, w('f5', 'افصل') + .02]);
DK(w('f5', 'افصل') - .08, [38, 30, -90, 78, 14, 12], [38, 28, -90, 64, 6, 14]); E('switch', A.brkOff, { k: 1.5 }); PM(A.dry - .1, [-48, 25, 6, 36, 14, 16], [-48, 24, 6, 32, 6, 18], (t) => hud.tag('نشف ✓', 540, 1330, 76, GRN, t, A.dry + .45)); E('sweep', A.dry, { t1: A.dry + .6 });
CU(A.swapA - .06, 'fuse', [62, -18, 30], [44, -6, 24], null, {}); E('click', A.swapA + .1); E('drop', A.swapB - .05, { k: 1 }); E('click', A.swapB);
DK(A.on2 - .22, [38, 28, -86, 72, 10, 12], [38, 28, -86, 66, 8, 12]); E('switch', A.on2 - .02, { k: 1.6 }); DK(A.on2 + .16, [6, 8, 14, 176, 20, 30], [4, 8, 16, 150, 8, 28], null, { blur: 6 }); for (const d of [.12, .24, .36, .48]) E('switch', A.on2 + d, { k: .5 }); E('hum', A.on2, { t1: A.pull3, k: .4 });
// ---------- G: all together ----------
CU(st('g1'), 'rly', [46, 10, 8], [38, 2, 10]); TK(st('g2'), tk(22, 12, -2), tk(17, 2, 0), .06, null, { shake: () => .35 }); DK(st('g3'), [2, 14, 8, 120, -20, 18], hd('esp', 48, -6, 8)); TK(st('g4'), tk(20, -8, 0), tk(18, -6, 0), 0); CU(st('g5'), 'esp', [38, 14, 8], [36, 12, 8]); CU(st('g6'), 'cap', [36, -12, 10], [32, -6, 10]); CU(st('g7'), 'esp', [36, -12, 8], [34, -10, 8]); CU(st('g8'), 'gate', [25, 8, 8], [22, -2, 8]);
CU(st('g9'), 'esp', [48, 0, 0], [34, 0, 6]); CU(st('g10'), 'rly', [44, -12, 6], [32, -4, 10], (t, s) => { s.A.rly.userData.p.xray(ss(seg(t, A.pull3 - .5, A.pull3 - .3))); hud.tag('طَق!', 540, 1240, 200, COL.rly, t, A.pull3, { bare: true }); }, { shake: t => seg(t, a_('g10'), A.pull3) * (t < A.pull3 ? .8 : 0) }); E('relay', A.pull3, { k: 2.1 });
PM(A.pull3 + .42, [-44, 14, 6, 74, 36, 10], [-46, 15, 6, 60, 22, 10]); E('pump', A.pull3, { t1: a_('i1') + .6 }); E('water', A.pull3 + .8, { t1: st('i1'), k: .8 });
TK(st('h1'), [34, 80, 6, 104, 14, 10], [36, 112, 10, 58, 0, 6], t => .85 * (1 - ss(seg(t, w('h1', 'وصلت') - .15, w('h1', 'وصلت') + .1))));
{ const m = z_('h1') + .1, d = Math.max(m + .7, A.knock - 1.15); HS(m, [-20, 260, 0, 420, 8, 5], [40, 250, 0, 330, 4, 6]); DR(d, [44, 122, 0, 132, -10, 3], [52, 124, 0, 100, -3, 3], t => ss(seg(t, d - .3, A.knock - .1))); E('steps2', d - .6, { t1: A.knock - .15 }); for (const q of [0, .2, .4]) E('knock', A.knock + q); }
TK(st('h2'), tk(22, -12, 0), tk(17, 2, 0), .04, null, { shake: () => .3 }); CU(st('h3'), 'esp', [36, 8, 10], [32, 4, 12]); TK(st('h4'), tk(22, 8, -4), tk(18, 0, 0), .04); DK(st('h5'), [-14, 14, 26, 92, -20, 12], [-6, 14, 18, 118, 6, 18]);
// ---------- I: nobody noticed ----------
S(st('i1'), 'cup', [0, 15, 0, 40, -22, 12], [0, 13, 0, 28, -8, 13], (t, s) => { const o = w('i1', 'ونزلت') - .15; s.set({ t, open: .9 * ss(seg(t, o, o + .25)), fill: .02 + .62 * seg(t, o + .2, w('i1', 'ومحد') + 1.4) }); }, { blur: 8 }); E('squeak', w('i1', 'ونزلت') - .25); E('water', w('i1', 'ونزلت') - .1, { t1: st('i2'), k: .7 });
TR(w('i1', 'ومحد') - .1, [0, 11, 0, 40, 16, 16], [0, 11, 0, 48, 4, 20]);
CU(st('i2'), 'esp', [44, -10, 10], [35, -2, 13]); DK(st('i3'), [2, 10, 48, 86, -28, 14], [6, 10, 50, 74, -18, 14]); DK(z_('i3') + .12, hd('fuse', 30, 8, 12), hd('fuse', 27, 4, 12)); CU(st('i4'), 'cap', [36, 16, 10], [31, 8, 10]);
DK(st('i5'), [40, 9, 62, 60, 14, 26], hd('fuse', 21, 2, 11), null, { ease: 1, e0: st('i5'), e1: DUR - .6 }); E('end', z_('i5') + .3);

SH.sort((a, b) => a.t0 - b.t0); SH.forEach((s, i) => { s.t1 = SH[i + 1]?.t0 ?? DUR; if (s.t1 - s.t0 < .4) console.warn('short shot', i, s.set, s.t0.toFixed(2), (s.t1 - s.t0).toFixed(2)); });
window.render = t => {
  t = clamp(t, 0, DUR - 1e-4); let i = SH.findIndex(s => t < s.t1); if (i < 0) i = SH.length - 1; const s = SH[i], S0 = use(s.set); hud.begin();
  const lin = s.ease ? ss(seg(t, s.e0, s.e1)) : seg(t, s.t0, s.t1), u = s.ease ? lin : lerp(lin, eo(lin), .55), m = s.set === 'deck' ? mood(t) : { dim: s.set === 'tank' || s.set === 'house' ? .85 : 1, red: 0 };
  setCam(mixA(s.a, s.b, u), s, t, m); s.on(t, S0, u); scene.updateMatrixWorld();
  GU.fade.value = Math.min(1, seg(t, -.3, .15)) * (1 - seg(t, DUR - .9, DUR - .05)); post.composer.render();
  if (QS.has('nohud')) { hud.begin(); return; } hud.card(t, CARDS.find(b => t >= b.t0 && t < b.t1)); const ca = Math.min(eo(seg(t, CK[0][0] - .1, CK[0][0] + .2)), 1 - seg(t, st('i1') - .3, st('i1'))) * (t > z_('a4') + .1 && t < st('b1') ? 1 - Math.min(seg(t, z_('a4') + .1, z_('a4') + .3), 1 - seg(t, st('b1') - .2, st('b1'))) : 1) * (t > A.blow && t < a_('f1') ? 1 - Math.min(seg(t, A.blow, A.blow + .1), 1 - seg(t, a_('f1') - .4, a_('f1'))) : 1); hud.clock(t, ca, left(t), level(t), { done: t > w('h1', 'الموية') });
  HANDS.forEach(([a, b]) => hud.hand(t, a, b)); hud.note('توصيل كهرب الجدار على فني كهرباء', t, w('f5', 'افصل'), st('g1')); hud.caption(t, COL, Object.fromEntries(Object.entries(TM.speakers).map(([k, v]) => [k, v.name])));
};
window.DUR = DUR; window.EV = EV.sort((a, b) => a.t - b.t); window.SUBS = hud.subs.map(s => ({ t0: s.t0, t1: s.end > 1e8 ? s.t1 + .4 : s.end, text: s.w.map(x => x.w).join(' ') }));
window.PLAN_TIMES = SH.map((s, i) => [i, s.t0, s.set + '@' + IDS.filter(d => st(d) <= s.t0 + .001).at(-1)]); window.CLOCK = CK; window.READY = true;
