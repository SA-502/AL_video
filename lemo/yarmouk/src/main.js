// Battle of Yarmouk (636 CE) — 3D Map Explainer & Tactical War Engine
// Real elevation (AWS Terrarium) + Sentinel-2 cloudless 2016 + baked shadows + dynamic 3D regiments
// + cross-section gorge slice + torchlit night raid + dust storm climax + word-synced RTL Arabic HUD.
import * as THREE from 'three';
import { makePost } from './post.js';
import {
  COL, makeRegiment, setRegimentOpacity, animateFlag,
  makeBridge, makePillar, setPillarProgress,
  makeGlowTex, makeDustTex, makeArrowVolley, updateArrows
} from './units.js';

const Wd = 1920, Ht = 1080;
const Q = new URLSearchParams(location.search);
const SSAA = parseFloat(Q.get('ssaa') || '1.0');
const NO_DOF = Q.has('nodof');
const D2R = Math.PI / 180;

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / Math.max(0.0001, b - a));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const eio = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eo = x => { x = clamp(x); return 1 - Math.pow(1 - x, 3); };

// ---------------- Load Data ----------------
const fetchJSON = u => fetch(u).then(r => r.json());
const fetchBin = u => fetch(u).then(r => r.arrayBuffer());
const [meta, wmeta, hraw, wraw, TM] = await Promise.all([
  fetchJSON('assets/meta.json'),
  fetchJSON('assets/wide_meta.json'),
  fetchBin('assets/height.bin'),
  fetchBin('assets/wide_height.bin'),
  fetchJSON('timing.json')
]);

const hbuf = new Float32Array(hraw);
const wbuf = new Float32Array(wraw);
const EX = meta.ex || 3.2;         // Battlefield vertical exaggeration (m -> km * EX)
const WEX = wmeta.ex || 6.0;       // Wide regional vertical exaggeration
const { GW, GH, width_km: WK, height_km: HK } = meta;
const [B_W, B_S, B_E, B_N] = meta.bbox;
const [W_W, W_S, W_E, W_N] = wmeta.bbox;

// Accurate Mercator projection anchored at battlefield center = (0, 0, 0)
const mercRaw = (lon, lat) => [
  (lon + 180) / 360,
  (1 - Math.asinh(Math.tan(lat * D2R)) / Math.PI) / 2
];
const [mW0, mN0] = mercRaw(B_W, B_N);
const [mE0, mS0] = mercRaw(B_E, B_S);
const MX_SPAN = mE0 - mW0;
const MY_SPAN = mS0 - mN0;

function xz(lon, lat) {
  const [mx, my] = mercRaw(lon, lat);
  return [
    ((mx - mW0) / MX_SPAN - 0.5) * WK,
    ((my - mN0) / MY_SPAN - 0.5) * HK
  ];
}

const [WX0, WZ0] = xz(W_W, W_N);
const [WX1, WZ1] = xz(W_E, W_S);

function bil(buf, w, h, gx, gz) {
  const x0 = Math.max(0, Math.min(w - 2, Math.floor(gx)));
  const z0 = Math.max(0, Math.min(h - 2, Math.floor(gz)));
  const fx = clamp(gx - x0), fz = clamp(gz - z0);
  const a = buf[z0 * w + x0], b = buf[z0 * w + x0 + 1];
  const c = buf[(z0 + 1) * w + x0], d = buf[(z0 + 1) * w + x0 + 1];
  return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
}

function hDetail(X, Z) {
  return bil(hbuf, GW, GH, (X / WK + 0.5) * (GW - 1), (Z / HK + 0.5) * (GH - 1));
}
function hWide(X, Z) {
  return bil(wbuf, wmeta.GW, wmeta.GH, (X - WX0) / (WX1 - WX0) * (wmeta.GW - 1), (Z - WZ0) / (WZ1 - WZ0) * (wmeta.GH - 1));
}
const yDet = h => (h + 260) / 1000 * EX;                 // shifts Sea of Galilee (-210m) cleanly above y=0
const yWid = h => Math.max(h, 0) / 1000 * WEX + 0.05;    // flat sea, towering Lebanon/Druze mountains
function geoD(lon, lat, lift = 0) { const [X, Z] = xz(lon, lat); return new THREE.Vector3(X, yDet(hDetail(X, Z)) + lift, Z); }
function geoW(lon, lat, lift = 0) { const [X, Z] = xz(lon, lat); return new THREE.Vector3(X, yWid(hWide(X, Z)) + lift, Z); }

// Align wide mesh vertical datum with detail mesh seam smoothly
const BASE_Y_OFFSET = yDet(350) - yWid(350);

// Exact scene lookup helper
const SC = {};
TM.scenes.forEach(s => { SC[s.id] = s; });
const DUR = TM.dur;
window.DUR = DUR;

// ---------------- Renderer & Scene ----------------
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(SSAA);
renderer.setSize(Wd, Ht);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.domElement.style.width = Wd + 'px';
renderer.domElement.style.height = Ht + 'px';
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const fogColor = new THREE.Color(0x523f2e);
scene.background = fogColor.clone();
scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.0022);

const camera = new THREE.PerspectiveCamera(34, Wd / Ht, 0.25, 2200);
const post = makePost(renderer, scene, camera, Wd, Ht, { ssaa: SSAA, bloomStrength: 0.30 });

// Load terrain textures
const tl = new THREE.TextureLoader();
const loadTex = u => new Promise((res, rej) => tl.load(u, res, undefined, rej));
const [albedo, waterTex, shadowTex, walbedo, wwaterTex, wshadowTex] = await Promise.all([
  loadTex('assets/albedo.jpg'),
  loadTex('assets/water.png'),
  loadTex('assets/shadow.png'),
  loadTex('assets/wide_albedo.jpg'),
  loadTex('assets/wide_water.png'),
  loadTex('assets/wide_shadow.png')
]);
for (const t of [albedo, walbedo]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; }
for (const t of [shadowTex, wshadowTex]) { t.anisotropy = 8; }

// Cross-section cut uniforms (signature shot slicing through Wadi al-Ruqqad!)
const CUT = { p: new THREE.Vector4(0, 0, 0, 1), d: { value: 0 } };
const cutU = { cutP: { value: CUT.p }, cutD: CUT.d };
const CUT_GLSL = `uniform vec4 cutP; uniform float cutD;
  bool cutAway(vec3 w){ if (cutD <= 0.) return false; float s = dot(w.xz - cutP.xy, cutP.zw); return s > 0. && s < cutD; }
`;

function makeRoughTex(tex) {
  const c = document.createElement('canvas');
  c.width = tex.image.width;
  c.height = tex.image.height;
  const g = c.getContext('2d');
  g.drawImage(tex.image, 0, 0);
  const id = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < id.data.length; i += 4) {
    const w = id.data[i] / 255;
    id.data[i] = id.data[i + 1] = id.data[i + 2] = Math.round(238 * (1 - w) + 145 * w);
  }
  g.putImageData(id, 0, 0);
  return new THREE.CanvasTexture(c);
}

const LIGHT_CHUNK = THREE.ShaderChunk.lights_fragment_begin.replaceAll(
  'RE_Direct( directLight,',
  'directLight.color *= mix(1.0, texture2D(tShadow, vMapUv).r, 0.85);\n\t\tRE_Direct( directLight,'
);

function terrainMat(map, water, shadow, clipRect, fadeU = null) {
  const m = new THREE.MeshStandardMaterial({
    map,
    roughnessMap: makeRoughTex(water),
    roughness: 1.0,
    metalness: 0.04,
    transparent: !!fadeU,
    opacity: 1
  });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, cutU, {
      tShadow: { value: shadow },
      clipR: { value: clipRect || new THREE.Vector4(1, 1, -1, -1) }
    });
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;'
    );
    sh.fragmentShader = 'uniform sampler2D tShadow; uniform vec4 clipR; varying vec3 vWp;\n' + CUT_GLSL +
      sh.fragmentShader
        .replace('void main() {', 'void main() {\n if (vWp.x > clipR.x && vWp.x < clipR.z && vWp.z > clipR.y && vWp.z < clipR.w) discard;\n if (cutAway(vWp)) discard;')
        .replace('#include <lights_fragment_begin>', LIGHT_CHUNK);
  };
  return m;
}

function buildTerrainMesh(w, h, gw, gh, buf, yFn, mat) {
  const g = new THREE.PlaneGeometry(w, h, gw - 1, gh - 1);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, yFn(buf[i]));
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

// High-detail battlefield terrain (Yarmouk Plateau, Ruqqad & Yarmouk gorges, Sea of Galilee)
const detailMat = terrainMat(albedo, waterTex, shadowTex, null);
const detailMesh = buildTerrainMesh(WK, HK, GW, GH, hbuf, yDet, detailMat);
scene.add(detailMesh);

// Wide regional Levant + Iraq terrain (clipped softly around detail inset)
const clipInset = 1.6;
const wideClip = new THREE.Vector4(-WK / 2 + clipInset, -HK / 2 + clipInset, WK / 2 - clipInset, HK / 2 - clipInset);
const wideMat = terrainMat(walbedo, wwaterTex, wshadowTex, wideClip);
const wideMesh = buildTerrainMesh(WX1 - WX0, WZ1 - WZ0, wmeta.GW, wmeta.GH, wbuf, h => yWid(h) + BASE_Y_OFFSET - 0.15, wideMat);
wideMesh.position.set((WX0 + WX1) / 2, 0, (WZ0 + WZ1) / 2);
scene.add(wideMesh);

// Subtle tactical world-frame skirt for detail mesh when wide mesh is hidden during cross-section
const skirtMat = new THREE.MeshStandardMaterial({ color: 0x261d15, roughness: 0.9 });

// Lights (dynamically driven across the 6-day narrative arc!)
const sun = new THREE.DirectionalLight(0xffdfb0, 3.0);
sun.position.set(-140, 56, 48);
const hemi = new THREE.HemisphereLight(0xaec6df, 0x4d3420, 0.72);
const rimLight = new THREE.DirectionalLight(0x88b4e6, 0.45);
rimLight.position.set(110, 45, -90);
scene.add(sun, hemi, rimLight);

// ---------------- Glowing Tactical Ribbons ----------------
const PIXK = 2 * Math.tan(THREE.MathUtils.degToRad(17)) / Ht;
const RIB_V = `attribute float aSide; attribute vec3 aNorm; attribute float aAlong;
  uniform float wW, pxW, pixK; varying float vSide, vAlong; varying vec3 vW;
  void main(){
    vec4 wp = modelMatrix * vec4(position, 1.);
    float pw = length(cameraPosition - wp.xyz) * pixK;
    float hw = max(wW * 0.5, pxW * 0.5 * pw);
    wp.xyz += aNorm * aSide * hw;
    vSide = aSide; vAlong = aAlong; vW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const RIB_F = `varying float vSide, vAlong; varying vec3 vW;
  uniform vec3 col; uniform float k, inten, revA, revB, soft, head, headAmt, dash, duty,
    flowSp, flowLen, flowAmt, flowPh, base, L, endFade, normalA;
  ${CUT_GLSL}
  void main(){
    if (cutAway(vW)) discard;
    float g = exp(-vSide * vSide * k);
    float vis = smoothstep(revA - soft, revA, vAlong) * (1. - smoothstep(revB, revB + soft, vAlong));
    if (vis <= 0.) discard;
    float e = smoothstep(0., endFade, vAlong) * smoothstep(L, L - endFade, vAlong);
    float a = base;
    if (dash > 0.) a *= step(fract(vAlong / dash), duty);
    if (flowAmt > 0.) {
      float f = fract((vAlong - flowPh) / flowSp);
      a += flowAmt * smoothstep(1. - flowLen / flowSp, 1., f) * smoothstep(1., 0.96, f);
    }
    a += headAmt * exp(-pow((vAlong - head) / max(0.8, soft * 1.4), 2.));
    if (normalA > 0.) { gl_FragColor = vec4(col, normalA * g * vis * e * inten); return; }
    gl_FragColor = vec4(col * g * a * inten * vis * e, 1.);
  }`;

function makeRibbon(pts, o = {}) {
  const pos = [], side = [], nrm = [], al = [], idx = [];
  let L = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const t = new THREE.Vector3().subVectors(b, a);
    const n = new THREE.Vector3().crossVectors(t, new THREE.Vector3(0, 1, 0)).normalize();
    if (i) L += pts[i].distanceTo(pts[i - 1]);
    const p = pts[i];
    for (const s of [1, -1]) {
      pos.push(p.x, p.y, p.z);
      side.push(s);
      nrm.push(n.x, n.y, n.z);
      al.push(L);
    }
    if (i) { const q = 2 * i; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
  g.setAttribute('aNorm', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aAlong', new THREE.Float32BufferAttribute(al, 1));
  g.setIndex(idx);
  const uniforms = {
    ...cutU,
    col: { value: new THREE.Color(o.col ?? COL.amber) },
    k: { value: o.k ?? 2.6 },
    inten: { value: 0 },
    wW: { value: o.wW ?? 0 },
    pxW: { value: o.pxW ?? 4 },
    pixK: { value: PIXK },
    revA: { value: 0 },
    revB: { value: 1e9 },
    soft: { value: o.soft ?? 3 },
    head: { value: -1e6 },
    headAmt: { value: o.headAmt ?? 2.5 },
    dash: { value: o.dash ?? 0 },
    duty: { value: o.duty ?? 0.55 },
    flowSp: { value: o.flowSp ?? 45 },
    flowLen: { value: o.flowLen ?? 12 },
    flowAmt: { value: o.flowAmt ?? 0 },
    flowPh: { value: 0 },
    base: { value: o.base ?? 1.0 },
    L: { value: L },
    endFade: { value: o.endFade ?? 0.2 },
    normalA: { value: o.normalA ?? 0 }
  };
  const normal = (o.normalA ?? 0) > 0;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: RIB_V,
    fragmentShader: RIB_F,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending,
    toneMapped: false
  }));
  m.renderOrder = o.order ?? 4;
  m.frustumCulled = false;
  scene.add(m);
  return { mesh: m, u: uniforms, L, pts };
}

function setRibbon(r, { op = 0, rev = 1, head = false, flowPh = 0 } = {}) {
  r.u.inten.value = op;
  r.mesh.visible = op > 0.005;
  r.u.revA.value = clamp(rev) * r.L;
  r.u.head.value = head && rev > 0.01 && rev < 0.99 ? clamp(rev) * r.L : -1e6;
  r.u.flowPh.value = flowPh;
}

function samplePath(pts, u) {
  u = clamp(u);
  const f = u * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f));
  const fr = f - i;
  const p = pts[i].clone().lerp(pts[i + 1], fr);
  const dir = new THREE.Vector3().subVectors(pts[i + 1], pts[i]).normalize();
  return { p, dir };
}

function smoothGeoW(coords, lift = 1.4, n = 180) {
  const raw = coords.map(([lo, la]) => { const [X, Z] = xz(lo, la); return new THREE.Vector3(X, 0, Z); });
  const curve = new THREE.CatmullRomCurve3(raw, false, 'centripetal');
  return curve.getSpacedPoints(n).map(p => new THREE.Vector3(p.x, yWid(hWide(p.x, p.z)) + BASE_Y_OFFSET + lift, p.z));
}
function smoothGeoD(coords, lift = 0.25, n = 120) {
  const raw = coords.map(([lo, la]) => { const [X, Z] = xz(lo, la); return new THREE.Vector3(X, 0, Z); });
  const curve = new THREE.CatmullRomCurve3(raw, false, 'centripetal');
  return curve.getSpacedPoints(n).map(p => new THREE.Vector3(p.x, yDet(hDetail(p.x, p.z)) + lift, p.z));
}

// ---------------- Regional Routes (Wide Levant + Iraq) ----------------
// 1. Guarded Roman northern road (al-Hira -> Euphrates -> Aleppo/Homs)
const northRoadPts = smoothGeoW([[44.49, 31.88], [43.2, 33.4], [40.8, 34.7], [38.9, 35.9], [37.1, 36.2], [36.71, 34.73]], 1.6, 160);
const northRoad = makeRibbon(northRoadPts, { col: COL.byz, pxW: 4.5, dash: 18, duty: 0.55, base: 0.95, headAmt: 0, order: 4 });
const northCasing = makeRibbon(northRoadPts, { col: 0x090605, pxW: 8.5, normalA: 0.55, base: 1, headAmt: 0, order: 3 });

// 2. Khalid's Legendary 5-Day Desert Crossing (al-Hira -> Samawah -> Quraqir/Suwa -> Palmyra -> Damascus!)
const desertPts = smoothGeoW([[44.49, 31.88], [43.3, 31.3], [41.1, 31.4], [39.1, 31.85], [38.55, 33.3], [38.27, 34.55], [37.1, 34.05], [36.29, 33.51]], 2.0, 220);
const desertCase = makeRibbon(desertPts, { col: 0x080d0b, pxW: 11, normalA: 0.65, base: 1, headAmt: 0, order: 3 });
const desertGlow = makeRibbon(desertPts, { col: COL.muslimGold, pxW: 16, k: 3.1, base: 0.45, headAmt: 3.0, soft: 14, order: 4 });
const desertCore = makeRibbon(desertPts, { col: COL.muslim, pxW: 5.5, k: 1.5, base: 1.25, flowAmt: 2.2, flowSp: 85, flowLen: 22, headAmt: 4.2, soft: 16, order: 5 });

// 3. Byzantine massive counter-offensive converging south (Antioch -> Homs -> Damascus -> Yarmouk)
const byzMarchPts = smoothGeoW([[36.16, 36.20], [36.55, 35.35], [36.71, 34.73], [36.29, 33.51], [35.95, 32.98], [35.80, 32.82]], 1.8, 160);
const byzMarchCase = makeRibbon(byzMarchPts, { col: 0x0b0505, pxW: 11, normalA: 0.62, base: 1, headAmt: 0, order: 3 });
const byzMarchCore = makeRibbon(byzMarchPts, { col: COL.byz, pxW: 6.5, k: 1.6, base: 1.35, flowAmt: 2.5, flowSp: 70, flowLen: 18, headAmt: 3.8, soft: 14, order: 5 });

// 4. Muslim tactical withdrawal (Homs -> Damascus -> Yarmouk)
const retreatPts = smoothGeoW([[36.71, 34.73], [36.45, 34.05], [36.29, 33.51], [36.08, 33.15], [35.95, 32.84]], 1.9, 140);
const retreatCore = makeRibbon(retreatPts, { col: COL.muslimGold, pxW: 4.5, k: 1.8, dash: 14, duty: 0.6, base: 1.25, headAmt: 2.8, soft: 10, order: 6 });

// 5. Post-Yarmouk expansion waves (Yarmouk -> Damascus & Jerusalem)
const expDamPts = smoothGeoW([[35.92, 32.84], [36.12, 33.20], [36.29, 33.51]], 1.9, 90);
const expJerPts = smoothGeoW([[35.88, 32.80], [35.62, 32.35], [35.23, 31.78]], 1.9, 90);
const expDam = makeRibbon(expDamPts, { col: 0x34d399, pxW: 5.5, base: 1.3, headAmt: 3.0, soft: 6, order: 5 });
const expJer = makeRibbon(expJerPts, { col: 0x34d399, pxW: 5.5, base: 1.3, headAmt: 3.0, soft: 6, order: 5 });

// ---------------- Battlefield Rivers & Tactical Ribbons ----------------
// Highlight Wadi al-Ruqqad and Wadi al-Yarmouk canyon corridors softly in glowing teal/slate
const ruqqadRiverPts = smoothGeoD([
  [35.920, 32.965], [35.880, 32.900], [35.850, 32.850], [35.838, 32.815],
  [35.815, 32.790], [35.785, 32.770], [35.758, 32.752]
], 0.14, 120);
const yarmoukRiverPts = smoothGeoD([
  [36.02, 32.725], [35.92, 32.730], [35.85, 32.725], [35.81, 32.735],
  [35.758, 32.752], [35.69, 32.72], [35.60, 32.68]
], 0.14, 140);
const ruqqadLine = makeRibbon(ruqqadRiverPts, { col: 0x5cc5e8, pxW: 4.5, k: 2.0, base: 0.95, headAmt: 0, order: 3 });
const yarmoukLine = makeRibbon(yarmoukRiverPts, { col: 0x5cc5e8, pxW: 4.5, k: 2.0, base: 0.95, headAmt: 0, order: 3 });

// Khalid's Mobile Guard lightning counter-strike ribbon (Days 2-3)
const mobStrikePts = smoothGeoD([[35.942, 32.830], [35.922, 32.872], [35.875, 32.885], [35.838, 32.860], [35.825, 32.835]], 0.35, 90);
const mobStrike = makeRibbon(mobStrikePts, { col: COL.muslimGold, pxW: 6.5, k: 1.8, base: 1.35, flowAmt: 2.2, flowSp: 4, flowLen: 1.2, headAmt: 3.5, soft: 1.5, order: 6 });

// Day 5 Night Raid: Dirar's 500 cavalry slipping around north to seize Wadi al-Ruqqad bridge!
const dirarPts = smoothGeoD([[35.955, 32.835], [35.945, 32.890], [35.905, 32.918], [35.862, 32.895], [35.836, 32.842], [35.836, 32.816]], 0.38, 130);
const dirarLine = makeRibbon(dirarPts, { col: COL.torch, pxW: 6.0, k: 1.8, dash: 0.7, duty: 0.6, base: 1.35, headAmt: 3.8, soft: 1.2, order: 6 });

// Day 6 Final Pincer Envelopment: Khalid sweeps around Byzantine left wing to seal the plateau!
const pincerPts = smoothGeoD([[35.925, 32.860], [35.898, 32.895], [35.855, 32.888], [35.822, 32.862], [35.812, 32.826], [35.830, 32.790]], 0.40, 140);
const pincerGlow = makeRibbon(pincerPts, { col: COL.muslimGold, pxW: 16, k: 2.8, base: 0.55, headAmt: 3.5, soft: 2.0, order: 5 });
const pincerCore = makeRibbon(pincerPts, { col: 0x22e39a, pxW: 7.0, k: 1.5, base: 1.45, flowAmt: 2.5, flowSp: 4.5, flowLen: 1.4, headAmt: 4.5, soft: 1.8, order: 6 });

// ---------------- 3D Cross-Section Rock Wall (Signature Shot at lat=32.790°N) ----------------
// Slices E->W straight through Wadi al-Ruqqad (drops ~200m+ sheer!) so the trap is crystal clear.
const SEC_LAT = 32.790;
const SEC_LON0 = 35.720, SEC_LON1 = 35.950;
const SEC_N = 180;
const SEC_PTS = [];
for (let i = 0; i < SEC_N; i++) {
  const lo = lerp(SEC_LON0, SEC_LON1, i / (SEC_N - 1));
  const [X, Z] = xz(lo, SEC_LAT);
  SEC_PTS.push({ lo, X, Z, h: hDetail(X, Z) });
}
const SEC_BASE_Y = -2.2;
const secWall = (() => {
  const pos = [], al = [], idx = [];
  let s = 0;
  SEC_PTS.forEach((p, i) => {
    if (i) s += Math.hypot(p.X - SEC_PTS[i - 1].X, p.Z - SEC_PTS[i - 1].Z);
    const top = yDet(p.h);
    pos.push(p.X, top, p.Z, p.X, SEC_BASE_Y, p.Z);
    al.push(s, s);
    if (i) { const q = 2 * i; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(al, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    uniforms: { op: { value: 0 }, maxY: { value: yDet(460) } },
    vertexShader: `attribute float aS; varying float vY, vS; void main(){ vY = position.y; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying float vY, vS; uniform float op, maxY;
      void main(){
        float k = clamp((vY + 2.2) / (maxY + 2.2), 0., 1.);
        float strata = 0.5 + 0.5 * sin(vY * 22.0 + sin(vS * 0.7) * 1.4);
        float fine = 0.5 + 0.5 * sin(vY * 65.0 + vS * 0.4);
        vec3 deep = vec3(0.08, 0.055, 0.042);
        vec3 basalt = vec3(0.24, 0.16, 0.11);
        vec3 cap = vec3(0.56, 0.40, 0.25);
        vec3 col = mix(deep, basalt, smoothstep(0.1, 0.72, k));
        col = mix(col, cap, smoothstep(0.84, 0.99, k));
        col *= 0.80 + 0.22 * strata + 0.08 * fine;
        // Thin glowing amber edge line along the real ground profile
        float rim = smoothstep(maxY - 0.12, maxY, vY);
        gl_FragColor = vec4(col, op);
      }`
  });
  const m = new THREE.Mesh(g, mat);
  m.visible = false;
  m.renderOrder = 3;
  scene.add(m);
  return { mesh: m, u: mat.uniforms };
})();
const secRimPts = SEC_PTS.map(p => new THREE.Vector3(p.X, yDet(p.h) + 0.06, p.Z));
const secRim = makeRibbon(secRimPts, { col: COL.amberCore, pxW: 4.5, k: 1.5, base: 1.4, headAmt: 0, order: 7 });

// ---------------- Stone Arch Bridge over Wadi al-Ruqqad ----------------
const BRIDGE_LL = [35.838, 32.815];
const bridge = makeBridge();
const bridgePos = geoD(...BRIDGE_LL, -0.05);
bridge.position.copy(bridgePos);
bridge.rotation.y = 0.35;
scene.add(bridge);

const glowTex = makeGlowTex();
const emGlowTex = makeGlowTex('rgba(160,255,215,1)', 'rgba(16,185,129,0.55)', 'rgba(16,185,129,0)');
const crGlowTex = makeGlowTex('rgba(255,190,190,1)', 'rgba(220,38,38,0.55)', 'rgba(220,38,38,0)');
const bridgeBeacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 }));
bridgeBeacon.position.copy(bridgePos).add(new THREE.Vector3(0, 0.7, 0));
bridgeBeacon.scale.set(4.5, 4.5, 1);
scene.add(bridgeBeacon);

// ---------------- Regional City Beacons ----------------
const CITIES = [
  { id: 'hira', name: 'الحيرة', ll: [44.49, 31.88], tex: emGlowTex },
  { id: 'samawah', name: 'بادية السماوة', ll: [41.2, 31.5], tex: glowTex },
  { id: 'damascus', name: 'دمشق', ll: [36.29, 33.51], tex: emGlowTex },
  { id: 'homs', name: 'حمص', ll: [36.71, 34.73], tex: emGlowTex },
  { id: 'antioch', name: 'أنطاكية', ll: [36.16, 36.20], tex: crGlowTex },
  { id: 'jerusalem', name: 'بيت المقدس', ll: [35.23, 31.78], tex: emGlowTex },
  { id: 'yarmouk', name: 'سهل اليرموك', ll: [35.88, 32.81], tex: glowTex }
];
const citySprites = {};
for (const c of CITIES) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: c.tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, opacity: 0 }));
  sp.position.copy(geoW(...c.ll, 5.5));
  sp.scale.set(22, 22, 1);
  sp.renderOrder = 10;
  scene.add(sp);
  citySprites[c.id] = sp;
}

// ---------------- 3D Comparison Pillars (Force Ratio) ----------------
const pillarM = makePillar(COL.muslim, 0xa7f3d0, 8, 1.85);   // ~24–40k Muslims
const pillarB = makePillar(COL.byz, 0xfecaca, 22, 1.85);     // ~100k+ Byzantines (ancient chroniclers)
pillarM.position.copy(geoD(35.915, 32.810, 0.05));
pillarB.position.copy(geoD(35.865, 32.810, 0.05));
scene.add(pillarM, pillarB);

// ---------------- 3D Tactical Army Regiments ----------------
function placeReg(reg, lon, lat, headingRad = 0, op = 1, lift = 0.08) {
  const p = geoD(lon, lat, lift);
  reg.position.copy(p);
  reg.rotation.y = headingRad;
  setRegimentOpacity(reg, op);
}

// Muslim divisions (positioned along eastern plateau facing west toward Byzantines)
const mRight = [makeRegiment('M', 1.45, 0.9, 'inf'), makeRegiment('M', 1.45, 0.9, 'inf')];      // Amr ibn al-As (north/right)
const mCenterR = [makeRegiment('M', 1.5, 0.95, 'inf'), makeRegiment('M', 1.5, 0.95, 'inf')];   // Abu Ubayda
const mCenterL = [makeRegiment('M', 1.5, 0.95, 'inf'), makeRegiment('M', 1.5, 0.95, 'inf')];   // Shurahbil
const mLeft = [makeRegiment('M', 1.45, 0.9, 'inf'), makeRegiment('M', 1.45, 0.9, 'inf')];       // Yazid ibn Abi Sufyan
const mMobile = makeRegiment('M', 1.55, 1.05, 'hero', 'خالد');                                  // Khalid Mobile Guard
const mMobile2 = makeRegiment('M', 1.25, 0.85, 'cav');
const mDirar = makeRegiment('M', 1.25, 0.85, 'cav', 'ضرار');                                    // Night bridge raiders
const mIkrimah = makeRegiment('M', 1.35, 0.85, 'hero', 'عكرمة');                                // 400 Oath unto death
const mCamp = [makeRegiment('M', 1.1, 0.8, 'inf'), makeRegiment('M', 1.1, 0.8, 'inf')];         // Rear camp (women rally!)

// Byzantine formations (massive stacked crimson wall west of Muslim lines)
const bLeft = [makeRegiment('B', 1.8, 1.25, 'inf'), makeRegiment('B', 1.8, 1.25, 'inf'), makeRegiment('B', 1.65, 1.1, 'cav')];
const bCenter = [makeRegiment('B', 2.0, 1.35, 'inf'), makeRegiment('B', 2.0, 1.35, 'inf'), makeRegiment('B', 2.0, 1.2, 'inf')];
const bRight = [makeRegiment('B', 1.85, 1.25, 'inf'), makeRegiment('B', 1.85, 1.25, 'inf'), makeRegiment('B', 1.65, 1.1, 'cav')];
const bGeorge = makeRegiment('B', 1.05, 0.85, 'cav', 'جرجة');                                   // Switches side Day 1!

const allRegs = [...mRight, ...mCenterR, ...mCenterL, ...mLeft, mMobile, mMobile2, mDirar, mIkrimah, ...mCamp, ...bLeft, ...bCenter, ...bRight, bGeorge];
allRegs.forEach(r => scene.add(r));

// Day 4 Arrow Volley (raining from Byzantine center onto Muslim lines)
const arrows = makeArrowVolley(
  [geoD(35.875, 32.785, 0.45), geoD(35.882, 32.855, 0.45)],
  [geoD(35.915, 32.785, 0.25), geoD(35.922, 32.855, 0.25)],
  54
);
arrows.forEach(a => scene.add(a.line));

// Day 5 Night Raid Torch Trail sprites (amber lights moving stealthily along canyon rim!)
const torches = [];
for (let i = 0; i < 16; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0
  }));
  sp.scale.set(1.5, 1.5, 1);
  scene.add(sp);
  torches.push(sp);
}

// Day 6 Dust Storm billowing volumetric billboards
const dustTex = makeDustTex();
const dustPlanes = [];
for (let i = 0; i < 28; i++) {
  const mat = new THREE.SpriteMaterial({ map: dustTex, transparent: true, opacity: 0, depthWrite: false, color: 0xe6b576 });
  const sp = new THREE.Sprite(mat);
  sp.userData = {
    seed: i * 1.371,
    baseZ: (i % 7) * 2.5 - 7.5,
    baseY: 1.6 + (i % 4) * 1.35,
    baseX: Math.floor(i / 7) * 5.0 - 9.0,
    scale: 10 + (i % 5) * 3.8
  };
  sp.scale.set(sp.userData.scale * 1.7, sp.userData.scale * 0.9, 1);
  scene.add(sp);
  dustPlanes.push(sp);
}

// Clash burst glow sprites (pulsing subtle golden sparks where front lines collide)
const clashSprites = [];
for (let i = 0; i < 6; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0
  }));
  sp.scale.set(3.2, 3.2, 1);
  scene.add(sp);
  clashSprites.push(sp);
}

// ---------------- 2D Cinematic Arabic HUD & Word-Synced Subtitles ----------------
const hud = document.createElement('canvas');
hud.id = 'hud';
hud.width = Wd;
hud.height = Ht;
document.body.appendChild(hud);
const ctx = hud.getContext('2d');

// Pre-build readable subtitle chunks (max 8 words per line, NEVER wrapping!)
const SUB_CHUNKS = [];
for (const sc of TM.scenes) {
  const ws = sc.words;
  let i = 0;
  while (i < ws.length) {
    let take = Math.min(8, ws.length - i);
    // Prefer breaking at Arabic punctuation if inside 5..9 words
    for (let k = Math.min(9, ws.length - i) - 1; k >= 4; k--) {
      if (/[،.؟!:…]$/.test(ws[i + k].w)) { take = k + 1; break; }
    }
    const slice = ws.slice(i, i + take);
    SUB_CHUNKS.push({
      t0: slice[0].t0,
      t1: slice[slice.length - 1].t1,
      words: slice,
      text: slice.map(x => x.w).join(' ')
    });
    i += take;
  }
}
// Export clean SRT lines for dump-subs.mjs
window.SUBTITLES = SUB_CHUNKS.map(c => ({ t0: c.t0, t1: c.t1 + 0.18, text: c.text }));
window.SUBS = window.SUBTITLES;

// Sound events exported for mix.py (natural soundscape + foley, NO MUSIC)
window.EVENTS = [
  { t: 0.0, type: 'hook_wind' },
  { t: SC.m01.t0, type: 'whoosh_wide' },
  { t: SC.m02.t0, type: 'desert_start' },
  { t: SC.m04.t0, type: 'cities_boom' },
  { t: SC.r01.t0, type: 'byz_march' },
  { t: SC.r03.t0, type: 'dive_yarmouk' },
  { t: SC.t01.t0 + 1.0, type: 'terrain_cut' },
  { t: SC.t02.t0 + 1.5, type: 'bridge_focus' },
  { t: SC.t03.t0, type: 'pillars_rise' },
  { t: SC.d01.t0 + 0.5, type: 'clash_light' },
  { t: SC.d02.t0 + 1.0, type: 'clash_heavy' },
  { t: SC.d03.t0 + 0.5, type: 'cav_charge' },
  { t: SC.d04.t0 + 0.8, type: 'arrow_volley' },
  { t: SC.d05.t0 + 4.0, type: 'night_raid' },
  { t: SC.d06.t0 + 0.5, type: 'dawn_pincer' },
  { t: SC.d07.t0 + 0.2, type: 'dust_storm' },
  { t: SC.d08.t0 + 1.5, type: 'trap_close' },
  { t: SC.a01.t0, type: 'calm_resolve' }
];

// Helper: project 3D world point to 2D canvas px
const _pv = new THREE.Vector3();
function project(p) {
  _pv.copy(p).project(camera);
  if (_pv.z > 1 || _pv.z < -1) return null;
  const x = (_pv.x * 0.5 + 0.5) * Wd;
  const y = (-_pv.y * 0.5 + 0.5) * Ht;
  if (x < 90 || x > Wd - 90 || y < 80 || y > Ht - 170) return null;
  return [x, y];
}

function drawPillLabel(p, text, sub = '', col = '#f5c542', op = 1) {
  if (op <= 0.02) return;
  const pt = project(p);
  if (!pt) return;
  const [x, y] = pt;
  ctx.save();
  ctx.globalAlpha = op;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 24px "Cairo", sans-serif';
  const tw = ctx.measureText(text).width;
  ctx.font = '700 17px "Cairo", sans-serif';
  const sw = sub ? ctx.measureText(sub).width : 0;
  const pw = Math.max(tw, sw) + 38, ph = sub ? 66 : 42;
  // Subtle dark frosted pill with thin colored accent bar
  ctx.fillStyle = 'rgba(10, 12, 16, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x - pw / 2, y - ph - 12, pw, ph, 7);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - pw / 2 + 10, y - 12);
  ctx.lineTo(x + pw / 2 - 10, y - 12);
  ctx.stroke();
  // Small leader dot
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Text
  ctx.font = '700 24px "Cairo", sans-serif';
  ctx.fillStyle = '#fff9ee';
  ctx.fillText(text, x, y - (sub ? 52 : 33));
  if (sub) {
    ctx.font = '700 17px "Cairo", sans-serif';
    ctx.fillStyle = col;
    ctx.fillText(sub, x, y - 27);
  }
  ctx.restore();
}

function drawStatCard(title, value, note, color, op, x = 84, y = 112) {
  if (op <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = op;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.font = '700 20px "Cairo", sans-serif';
  const w1 = ctx.measureText(title).width;
  ctx.font = '700 42px "Cairo", sans-serif';
  const w2 = ctx.measureText(value).width;
  ctx.font = '700 16px "Cairo", sans-serif';
  const w3 = note ? ctx.measureText(note).width : 0;
  const w = Math.max(330, Math.max(w1, w2, w3) + 52);
  const h = note ? 132 : 106;
  ctx.fillStyle = 'rgba(10, 12, 16, 0.84)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(x + w - 6, y + 10, 6, h - 20);
  ctx.font = '700 20px "Cairo", sans-serif';
  ctx.fillStyle = '#d7cbb8';
  ctx.fillText(title, x + w - 22, y + 32);
  ctx.font = '700 42px "Cairo", sans-serif';
  ctx.fillStyle = '#fff9ee';
  ctx.fillText(value, x + w - 22, y + 78);
  if (note) {
    ctx.font = '700 16px "Cairo", sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(note, x + w - 22, y + 110);
  }
  ctx.restore();
}

function drawChapterBadge(t) {
  let active = TM.chapters[0];
  for (const c of TM.chapters) if (t >= c.t0) active = c;
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  const rx = Wd - 56, ty = 46;
  ctx.fillStyle = 'rgba(10, 12, 16, 0.72)';
  ctx.beginPath();
  ctx.roundRect(rx - 330, ty - 6, 330, 74, 8);
  ctx.fill();
  ctx.fillStyle = '#f5c542';
  ctx.fillRect(rx - 5, ty + 4, 5, 54);
  ctx.font = '700 24px "Cairo", sans-serif';
  ctx.fillStyle = '#fff7e6';
  ctx.fillText(active.title, rx - 18, ty + 24);
  ctx.font = '700 17px "Cairo", sans-serif';
  ctx.fillStyle = '#f5c542';
  ctx.fillText(active.sub, rx - 18, ty + 50);
  // Thin film progress bar along very top
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, 0, Wd, 4);
  ctx.fillStyle = '#f5c542';
  ctx.fillRect(Wd * (1 - clamp(t / DUR)), 0, Wd * clamp(t / DUR), 4);
  ctx.restore();
}

function drawHeroTitle(t) {
  const op = ss(seg(t, 1.2, 2.3)) * (1 - ss(seg(t, 8.2, 9.4)));
  if (op <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = op;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  // Soft cinematic center glow behind type (no opaque card!)
  const gr = ctx.createRadialGradient(Wd / 2, Ht * 0.41, 40, Wd / 2, Ht * 0.41, 560);
  gr.addColorStop(0, 'rgba(6, 7, 10, 0.56)');
  gr.addColorStop(1, 'rgba(6, 7, 10, 0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, Ht * 0.14, Wd, Ht * 0.55);

  ctx.font = '700 112px "Amiri", serif';
  ctx.fillStyle = '#fff7e8';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 24;
  ctx.fillText('معركة اليرموك', Wd / 2, Ht * 0.41);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#f5c542';
  const lw = 280 * eo(seg(t, 1.6, 2.8));
  ctx.fillRect(Wd / 2 - lw / 2, Ht * 0.46, lw, 4);

  ctx.font = '700 32px "Cairo", sans-serif';
  ctx.fillStyle = '#f5d482';
  ctx.fillText('15 هـ · 636 م  |  القصة الكاملة للفخ الذي غيّر التاريخ', Wd / 2, Ht * 0.515);
  ctx.restore();
}

function drawEndTitle(t) {
  const op = ss(seg(t, 307.2, 309.0)) * (1 - ss(seg(t, 314.6, 315.2)));
  if (op <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = op;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  const gr = ctx.createRadialGradient(Wd / 2, Ht * 0.46, 30, Wd / 2, Ht * 0.46, 540);
  gr.addColorStop(0, 'rgba(5, 7, 10, 0.70)');
  gr.addColorStop(1, 'rgba(5, 7, 10, 0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, Ht * 0.2, Wd, Ht * 0.55);
  ctx.font = '700 84px "Amiri", serif';
  ctx.fillStyle = '#fff7e8';
  ctx.fillText('ستة أيام… قلبت خريطة العالم', Wd / 2, Ht * 0.45);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(Wd / 2 - 140, Ht * 0.495, 280, 4);
  ctx.font = '700 28px "Cairo", sans-serif';
  ctx.fillStyle = '#f5c542';
  ctx.fillText('معركة اليرموك  ·  رجب 15 هـ  ·  أغسطس 636 م', Wd / 2, Ht * 0.55);
  ctx.restore();
}

function drawSubtitles(t) {
  const ch = SUB_CHUNKS.find(c => t >= c.t0 - 0.10 && t <= c.t1 + 0.22);
  if (!ch) return;
  const op = ss(seg(t, ch.t0 - 0.10, ch.t0 + 0.08)) * (1 - ss(seg(t, ch.t1 + 0.04, ch.t1 + 0.22)));
  ctx.save();
  // Soft dark floor gradient for effortless readability over sunlit desert
  const grad = ctx.createLinearGradient(0, Ht - 195, 0, Ht);
  grad.addColorStop(0, 'rgba(6, 7, 10, 0)');
  grad.addColorStop(1, 'rgba(6, 7, 10, 0.80)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, Ht - 195, Wd, 195);

  ctx.globalAlpha = op;
  ctx.direction = 'rtl';
  ctx.font = '700 39px "Cairo", sans-serif';
  const totalW = ctx.measureText(ch.text).width;
  const padX = 28;
  const shelfW = Math.min(Wd - 160, totalW + padX * 2 + 12);
  const cx = Wd / 2;
  const sy = Ht - 74;

  ctx.fillStyle = 'rgba(10, 12, 16, 0.72)';
  ctx.beginPath();
  ctx.roundRect(cx - shelfW / 2, sy - 35, shelfW, 66, 8);
  ctx.fill();
  // Gold vertical rule on RTL right edge
  ctx.fillStyle = '#f5c542';
  ctx.fillRect(cx + shelfW / 2 - 5, sy - 25, 5, 46);

  // Word-by-word highlight (RTL draw right -> left)
  let cursorX = cx + totalW / 2;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const spW = ctx.measureText(' ').width;
  for (const w of ch.words) {
    const ww = ctx.measureText(w.w).width;
    const active = t >= w.t0 - 0.04 && t <= w.t1 + 0.08;
    const past = t > w.t1 + 0.08;
    ctx.fillStyle = active ? '#fde047' : (past ? '#fff8ec' : 'rgba(246, 239, 227, 0.72)');
    ctx.fillText(w.w, cursorX, sy - 1);
    cursorX -= ww + spW;
  }
  ctx.restore();
}

function drawCredit() {
  ctx.save();
  ctx.font = '700 14px "Cairo", sans-serif';
  ctx.fillStyle = 'rgba(235, 226, 210, 0.56)';
  ctx.textAlign = 'left';
  ctx.direction = 'rtl';
  ctx.fillText('التضاريس: AWS Terrain · الصور: Sentinel-2 cloudless 2016 (CC BY 4.0) · المسارات تخطيطية', 24, Ht - 18);
  ctx.restore();
}

// ---------------- Smooth Monotone Camera Rig ----------------
const camPos = (lon, lat, dx, dy, dz, isWide = false) => {
  const p = isWide ? geoW(lon, lat, 0) : geoD(lon, lat, 0);
  return { p: [p.x + dx, p.y + dy, p.z + dz], tgt: [p.x, p.y, p.z] };
};

const KEYS = [
  // HOOK: low roaring flyover over the real Yarmouk/Ruqqad basalt gorges!
  { t: 0.0,  ...camPos(35.838, 32.805, -13, 7.5, 16),  fov: 38 },
  { t: 7.5,  ...camPos(35.840, 32.810, -4, 6.2, 13.5), fov: 35 },
  { t: 15.0, ...camPos(35.860, 32.815, 8, 12.5, 22),   fov: 35 },
  { t: 23.4, ...camPos(35.88, 32.82, 0, 58, 52),       fov: 36 },
  // MARCH (634 CE): pull out to entire Iraq -> Samawah -> Levant!
  { t: 25.0, ...camPos(40.2, 33.1, 0, 420, 430, true), fov: 36 },
  { t: 38.0, ...camPos(40.5, 32.8, 10, 390, 410, true), fov: 36 },
  { t: 54.0, ...camPos(40.2, 32.7, -10, 340, 360, true), fov: 36 },
  { t: 67.5, ...camPos(38.6, 33.2, -30, 290, 310, true), fov: 35 },
  { t: 81.2, ...camPos(36.3, 33.7, -50, 260, 280, true), fov: 35 },
  // RETREAT (636 CE): Heraclius strikes from Antioch/Homs -> tactical pullback to Yarmouk
  { t: 92.0, ...camPos(36.4, 34.4, -55, 290, 310, true), fov: 35 },
  { t: 106.0,...camPos(36.2, 33.6, -30, 220, 235, true), fov: 34 },
  { t: 116.5,...camPos(35.88, 32.82, 10, 30, 34),        fov: 34 },
  // TRAP: SIGNATURE 3D CROSS-SECTION SLICE straight across Wadi al-Ruqqad!
  { t: 119.0,...camPos(35.835, 32.790, 0, 5.8, 22),      fov: 34 },
  { t: 129.0,...camPos(35.825, 32.790, -2, 4.9, 17.5),   fov: 33 },
  // Bridge focus
  { t: 132.0,...camPos(35.838, 32.815, -5.5, 5.5, 9.5),  fov: 32 },
  { t: 140.5,...camPos(35.845, 32.815, 3.0, 7.0, 12.0),  fov: 32 },
  // 3D Force Comparison Pillars square-on (entire crimson & emerald pillars visible with breathing room!)
  { t: 143.0,...camPos(35.890, 32.810, 0, 12.5, 31.0),   fov: 35 },
  { t: 153.8,...camPos(35.890, 32.810, -2.5, 13.8, 33.0),fov: 35 },
  // 40 Kura'dis + Mobile Guard formation overview
  { t: 156.5,...camPos(35.885, 32.820, 14, 17.5, 16),    fov: 34 },
  { t: 171.5,...camPos(35.880, 32.822, 8, 15.5, 19),     fov: 34 },
  // DAYS 1–3: Kinetic combat sweeps!
  { t: 175.0,...camPos(35.875, 32.825, 3, 9.0, 14.5),    fov: 33 },
  { t: 191.5,...camPos(35.882, 32.822, -4, 9.5, 15.0),   fov: 33 },
  { t: 195.0,...camPos(35.910, 32.820, 12, 11.5, 17),    fov: 34 },
  { t: 208.0,...camPos(35.925, 32.825, 11, 9.5, 15),     fov: 33 },
  { t: 211.0,...camPos(35.885, 32.855, 8, 12.5, 18),     fov: 34 },
  { t: 223.8,...camPos(35.865, 32.835, -3, 14.0, 17),    fov: 34 },
  // DAYS 4–5: Arrow storm sunset -> Torchlit night raid!
  { t: 226.5,...camPos(35.898, 32.820, 7, 8.2, 14.5),    fov: 33 },
  { t: 243.5,...camPos(35.905, 32.822, 4, 10.5, 16),     fov: 33 },
  { t: 246.5,...camPos(35.885, 32.860, 10, 21.0, 24),    fov: 35 },
  { t: 256.5,...camPos(35.845, 32.825, -5, 8.5, 14),     fov: 33 },
  { t: 260.8,...camPos(35.838, 32.815, -4, 6.2, 10.5),   fov: 32 },
  // DAY 6: Grand pincer -> dust storm -> blocked bridge abyss!
  { t: 263.5,...camPos(35.880, 32.845, 14, 18.0, 20),    fov: 35 },
  { t: 275.5,...camPos(35.845, 32.845, 4, 15.0, 19),     fov: 35 },
  { t: 278.5,...camPos(35.855, 32.820, -10, 9.5, 17),    fov: 37 },
  { t: 287.5,...camPos(35.842, 32.818, -8, 8.0, 15.5),   fov: 36 },
  { t: 291.0,...camPos(35.838, 32.815, -6, 6.8, 12.0),   fov: 34 },
  { t: 301.0,...camPos(35.822, 32.798, -11, 12.0, 18),   fov: 35 },
  // AFTERMATH: calm pull back across the entire Levant!
  { t: 305.0,...camPos(35.88, 32.85, 0, 120, 130, true), fov: 35 },
  { t: 315.2,...camPos(36.05, 33.10, 20, 290, 310, true), fov: 34 }
];

function evalCam(t) {
  let i = 0;
  while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const u = eio(seg(t, a.t, b.t));
  // Subtle continuous orbital breathing + tiny shake during heavy clashes/dust storm
  const shakeAmt =
    (t > SC.d02.t0 && t < SC.d02.t0 + 4 ? 0.14 : 0) +
    (t > SC.d06.t0 && t < SC.d06.t0 + 5 ? 0.18 : 0) +
    (t > SC.d07.t0 && t < SC.d08.t0 + 2 ? 0.24 : 0);
  const shx = Math.sin(t * 27.3) * shakeAmt;
  const shy = Math.cos(t * 33.1) * shakeAmt * 0.7;
  const px = lerp(a.p[0], b.p[0], u) + Math.sin(t * 0.22) * 0.25 + shx;
  const py = lerp(a.p[1], b.p[1], u) + Math.cos(t * 0.18) * 0.14 + shy;
  const pz = lerp(a.p[2], b.p[2], u) + Math.sin(t * 0.19 + 1.2) * 0.25;
  const tx = lerp(a.tgt[0], b.tgt[0], u);
  const ty = lerp(a.tgt[1], b.tgt[1], u);
  const tz = lerp(a.tgt[2], b.tgt[2], u);
  camera.position.set(px, py, pz);
  camera.lookAt(tx, ty, tz);
  camera.fov = lerp(a.fov, b.fov, u);
  camera.updateProjectionMatrix();
  const dist = Math.hypot(px - tx, py - ty, pz - tz);
  // Dynamic subtle DoF only on close battlefield shots
  post.dof.focus = dist;
  post.dof.aper = NO_DOF ? 0 : (dist < 40 ? 2.6 : 0);
  post.dof.maxCoc = NO_DOF ? 0 : (dist < 40 ? 5.5 : 0);
  return dist;
}

// ---------------- Master Frame Renderer (100% Deterministic) ----------------
function renderFrame(t) {
  t = clamp(t, 0, DUR);
  const dist = evalCam(t);

  // ---- Dynamic Lighting & Weather Arc ----
  const isNight = ss(seg(t, 245.0, 248.5)) * (1 - ss(seg(t, 260.2, 263.0)));
  const isStorm = ss(seg(t, 276.2, 279.0)) * (1 - ss(seg(t, 297.5, 302.5)));
  const isSunset = ss(seg(t, 224.0, 228.0)) * (1 - isNight) + (1 - ss(seg(t, 0.0, 24.0))) * 0.65;
  const isWideView = t >= 24.5 && t <= 114.0 || t >= 303.0;

  // Sun, fog, and post grade interpolation
  const baseFog = new THREE.Color(0x523f2e);
  const noonFog = new THREE.Color(0x6e604c);
  const sunsetFog = new THREE.Color(0x633b22);
  const nightFog = new THREE.Color(0x0b1326);
  const stormFog = new THREE.Color(0x9b6e3f);
  const fc = baseFog.clone();
  if (t >= 24 && t < 82) fc.lerp(noonFog, 0.7);
  fc.lerp(sunsetFog, clamp(isSunset));
  fc.lerp(nightFog, isNight);
  fc.lerp(stormFog, isStorm * 0.85);
  scene.background.copy(fc);
  scene.fog.color.copy(fc);
  scene.fog.density = isWideView ? 0.00055 : lerp(0.0038, 0.0082, isStorm) + isNight * 0.002;
  detailMesh.visible = !isWideView;
  if (isWideView) wideClip.set(1, 1, -1, -1);
  else wideClip.set(-WK / 2 + clipInset, -HK / 2 + clipInset, WK / 2 - clipInset, HK / 2 - clipInset);

  sun.intensity = lerp(lerp(3.1, 2.5, clamp(isSunset)), 0.72, isNight) * (1 - isStorm * 0.25);
  sun.color.setHex(0xffe1b0).lerp(new THREE.Color(0xff9c52), clamp(isSunset) * 0.7).lerp(new THREE.Color(0x88a9d6), isNight);
  hemi.intensity = lerp(0.75, 0.42, isNight);
  post.grade.uniforms.night.value = isNight * 0.85;
  post.grade.uniforms.storm.value = isStorm * 0.65;
  post.grade.uniforms.warm.value = isNight > 0.5 ? 0 : (isWideView ? 0.15 : 0.32);
  post.grade.uniforms.fade.value = ss(seg(t, 0, 0.65)) * (1 - ss(seg(t, DUR - 0.8, DUR)));
  post.bloom.strength = 0.28 + isNight * 0.18 + isStorm * 0.06;

  // Hide wide terrain during deep cross-section cut so cut looks razor clean
  const cutAmt = ss(seg(t, 118.2, 120.2)) * (1 - ss(seg(t, 129.6, 131.5)));
  const [, cutZ] = xz(35.84, SEC_LAT);
  CUT.p.set(0, cutZ, 0, 1); // cut away everything south (positive Z) of SEC_LAT!
  CUT.d.value = cutAmt > 0.01 ? 100 * cutAmt : 0;
  wideMesh.visible = cutAmt < 0.05;
  secWall.mesh.visible = cutAmt > 0.01;
  secWall.u.op.value = cutAmt;
  setRibbon(secRim, { op: cutAmt * 1.4, rev: 1 });

  // ---- River Gorges highlight on battlefield ----
  const riverOp = (t < 24.5 || t > 115 && t < 303.5) ? (0.45 + 0.55 * ss(seg(t, 117, 119))) * (1 - isStorm * 0.5) : 0;
  setRibbon(ruqqadLine, { op: riverOp });
  setRibbon(yarmoukLine, { op: riverOp });

  // ---- Regional Routes & Beacons ----
  const wideOp = (t >= 23.8 && t <= 116.5) || t >= 302.5 ? 1 : 0;
  const nRev = ss(seg(t, 40.5, 44.5));
  const nOp = t >= 40 && t <= 84 ? (1 - ss(seg(t, 81, 84))) * 0.85 : 0;
  setRibbon(northCasing, { op: nOp, rev: nRev });
  setRibbon(northRoad, { op: nOp, rev: nRev });

  const dRev = eio(seg(t, 45.0, 68.5));
  const dOp = t >= 44 && t <= 92 ? (1 - ss(seg(t, 88, 92))) : 0;
  setRibbon(desertCase, { op: dOp, rev: dRev });
  setRibbon(desertGlow, { op: dOp, rev: dRev, head: true });
  setRibbon(desertCore, { op: dOp, rev: dRev, head: true, flowPh: t * 30 });

  const bRev = eio(seg(t, 82.0, 93.5));
  const bOp = t >= 81.5 && t <= 115 ? (1 - ss(seg(t, 112, 115))) : 0;
  setRibbon(byzMarchCase, { op: bOp, rev: bRev });
  setRibbon(byzMarchCore, { op: bOp, rev: bRev, head: true, flowPh: t * 28 });

  const rRev = eio(seg(t, 95.0, 111.0));
  const rOp = t >= 94.5 && t <= 116.5 ? (1 - ss(seg(t, 114, 116.5))) : 0;
  setRibbon(retreatCore, { op: rOp, rev: rRev, head: true });

  const eRev = eio(seg(t, 302.5, 308.5));
  const eOp = t >= 302.0 ? ss(seg(t, 302.0, 303.5)) : 0;
  setRibbon(expDam, { op: eOp, rev: eRev, head: true });
  setRibbon(expJer, { op: eOp, rev: eRev, head: true });

  const pulse = 1 + Math.sin(t * 4.5) * 0.12;
  for (const [id, sp] of Object.entries(citySprites)) {
    let op = 0;
    if (id === 'hira') op = ss(seg(t, 26, 28)) * (1 - ss(seg(t, 84, 88)));
    if (id === 'samawah') op = ss(seg(t, 45, 48)) * (1 - ss(seg(t, 76, 80)));
    if (id === 'damascus') op = (ss(seg(t, 72, 74)) * (1 - ss(seg(t, 112, 115)))) + ss(seg(t, 303.5, 305.5));
    if (id === 'homs') op = ss(seg(t, 75, 77)) * (1 - ss(seg(t, 112, 115)));
    if (id === 'antioch') op = ss(seg(t, 82, 84)) * (1 - ss(seg(t, 112, 115)));
    if (id === 'jerusalem') op = ss(seg(t, 304.5, 306.5));
    if (id === 'yarmouk') op = ss(seg(t, 108, 111)) * (1 - ss(seg(t, 115, 117))) + ss(seg(t, 302.5, 304.0)) * 0.7;
    sp.material.opacity = clamp(op) * (wideOp ? 0.95 : 0);
    const sc = (dist > 120 ? 32 : 12) * pulse;
    sp.scale.set(sc, sc, 1);
  }

  // ---- Bridge Glow Beacon ----
  const brOp = (t < 24 || (t > 130 && t < 142) || (t > 246 && t < 302)) ? (0.55 + 0.45 * Math.sin(t * 5.0)) : 0;
  bridgeBeacon.material.opacity = brOp * (isNight ? 1.0 : 0.65);
  bridgeBeacon.material.map = (t >= 257.5) ? emGlowTex : glowTex;

  // ---- 3D Comparison Pillars (Force Ratio) ----
  const pOp = ss(seg(t, 141.6, 143.0)) * (1 - ss(seg(t, 153.2, 154.5)));
  pillarM.visible = pillarB.visible = pOp > 0.01;
  if (pOp > 0.01) {
    setPillarProgress(pillarM, eo(seg(t, 142.4, 146.0)) * (1 - ss(seg(t, 153.2, 154.5)) * 0.2));
    setPillarProgress(pillarB, eo(seg(t, 143.2, 148.0)) * (1 - ss(seg(t, 153.2, 154.5)) * 0.2));
  }

  // ---- Tactical Army Choreographies (Deterministic across all 6 Days!) ----
  const regVis = ((t < 24.5) || (t > 154.0 && t < 302.5)) ? 1 : 0;
  const formP = ss(seg(t, 155.0, 158.0));
  const vis = t < 24.5 ? ss(seg(t, 0.5, 2.0)) * (1 - ss(seg(t, 22, 24.5))) : regVis * formP;

  // Baseline positions
  let mShift = 0, bShift = 0, mLeftDrop = 0, mRightDrop = 0;
  let mobLon = 35.948, mobLat = 32.825, mobHeading = Math.PI * 0.5;
  let dirLon = 35.955, dirLat = 32.835, dirOp = 0;
  let ikrOp = 0, georgeFaction = 'B', georgeLon = 35.875, georgeLat = 32.815, georgeOp = 0;
  let mobTrailRev = 0, mobTrailOp = 0, dirTrailRev = 0, dirTrailOp = 0, pinRev = 0, pinOp = 0;

  if (t >= 172.0 && t < 192.0) {
    // Day 1: George rides across & converts!
    const u = ss(seg(t, 175.0, 181.0));
    georgeOp = vis * (1 - ss(seg(t, 189.0, 191.5)));
    georgeLon = lerp(35.876, 35.908, u);
    georgeLat = lerp(32.816, 32.818, u);
    georgeFaction = t > 181.2 ? 'M' : 'B';
    bShift = Math.sin(seg(t, 183, 191) * Math.PI) * 0.008;
  }
  if (t >= 192.0 && t < 208.5) {
    // Day 2: Byzantine surprise dawn surge pushes Muslim flanks back to camp!
    const push = Math.sin(seg(t, 193.0, 206.0) * Math.PI);
    bShift = push * 0.022;
    mLeftDrop = push * 0.024;
    mRightDrop = push * 0.020;
  }
  if (t >= 208.5 && t < 224.0) {
    // Day 2-3: Khalid's Mobile Guard rockets to the north flank & shatters Byzantines!
    const u = eio(seg(t, 209.0, 216.0));
    const p = samplePath(mobStrikePts, u);
    mobLon = B_W + (p.p.x / WK + 0.5) * (B_E - B_W);
    mobLat = B_N - (p.p.z / HK + 0.5) * (B_N - B_S);
    mobHeading = Math.atan2(p.dir.x, p.dir.z);
    mobTrailRev = u;
    mobTrailOp = ss(seg(t, 209.0, 210.5)) * (1 - ss(seg(t, 221.0, 223.8)));
    bShift = lerp(0.015, -0.006, u);
    mRightDrop = lerp(0.012, 0.0, u);
  }
  if (t >= 224.0 && t < 244.0) {
    // Day 4 ("يوم العَوَر"): Heavy arrows + Ikrimah's 400 hold the breach!
    bShift = Math.sin(seg(t, 225, 242) * Math.PI) * 0.018;
    mLeftDrop = Math.sin(seg(t, 226, 238) * Math.PI) * 0.022;
    ikrOp = vis * ss(seg(t, 233.0, 235.0)) * (1 - ss(seg(t, 242.0, 244.0)));
  }
  if (t >= 244.0 && t < 261.5) {
    // Day 5 Night Raid: Dirar snakes along the north cliffs with torches & seizes Ruqqad Bridge!
    const u = eio(seg(t, 247.0, 257.5));
    const p = samplePath(dirarPts, u);
    dirLon = B_W + (p.p.x / WK + 0.5) * (B_E - B_W);
    dirLat = B_N - (p.p.z / HK + 0.5) * (B_N - B_S);
    dirOp = ss(seg(t, 246.5, 248.0));
    dirTrailRev = u;
    dirTrailOp = ss(seg(t, 247.0, 249.0));
  }
  if (t >= 261.5 && t < 302.5) {
    // Day 6: Khalid executes massive pincer + storm + Byzantine collapse into Dirar's bridge!
    const u = eio(seg(t, 263.0, 275.5));
    const p = samplePath(pincerPts, u);
    mobLon = B_W + (p.p.x / WK + 0.5) * (B_E - B_W);
    mobLat = B_N - (p.p.z / HK + 0.5) * (B_N - B_S);
    mobHeading = Math.atan2(p.dir.x, p.dir.z);
    pinRev = u;
    pinOp = ss(seg(t, 262.8, 264.5));
    dirOp = 1;
    dirLon = 35.838; dirLat = 32.816;
    const collapse = eio(seg(t, 277.0, 297.0));
    mShift = -collapse * 0.032;
    bShift = -collapse * 0.045;
  }

  // Place Muslim divisions
  placeReg(mRight[0], 35.915 + mShift + mRightDrop, 32.852, -Math.PI / 2, vis);
  placeReg(mRight[1], 35.925 + mShift + mRightDrop, 32.842, -Math.PI / 2, vis);
  placeReg(mCenterR[0], 35.912 + mShift, 32.830, -Math.PI / 2, vis);
  placeReg(mCenterR[1], 35.924 + mShift, 32.826, -Math.PI / 2, vis);
  placeReg(mCenterL[0], 35.912 + mShift, 32.812, -Math.PI / 2, vis);
  placeReg(mCenterL[1], 35.924 + mShift, 32.808, -Math.PI / 2, vis);
  placeReg(mLeft[0], 35.916 + mShift + mLeftDrop, 32.790, -Math.PI / 2, vis);
  placeReg(mLeft[1], 35.927 + mShift + mLeftDrop, 32.782, -Math.PI / 2, vis);
  placeReg(mCamp[0], 35.958, 32.820, -Math.PI / 2, vis * (t >= 190 && t <= 220 ? 1 : 0.72));
  placeReg(mCamp[1], 35.962, 32.805, -Math.PI / 2, vis * (t >= 190 && t <= 220 ? 1 : 0.72));
  placeReg(mMobile, mobLon, mobLat, mobHeading, vis);
  placeReg(mMobile2, mobLon + 0.008, mobLat - 0.008, mobHeading, vis);
  placeReg(mDirar, dirLon, dirLat, -Math.PI / 2, vis * dirOp);
  placeReg(mIkrimah, 35.908 + mLeftDrop * 0.4, 32.795, -Math.PI / 2, ikrOp);

  // Place Byzantine wall (collapses slightly toward Wadi al-Ruqqad ravine on Day 6!)
  const bFleeFade = 1 - ss(seg(t, 293.0, 300.5));
  const bVis = vis * bFleeFade;
  bLeft.forEach((r, i) => placeReg(r, 35.875 + bShift - i * 0.011, 32.852 - (t > 282 ? 0.014 * ss(seg(t, 282, 295)) : 0), Math.PI / 2, bVis));
  bCenter.forEach((r, i) => placeReg(r, 35.874 + bShift - i * 0.012, 32.822 - (i - 1) * 0.014, Math.PI / 2, bVis));
  bRight.forEach((r, i) => placeReg(r, 35.878 + bShift - i * 0.011, 32.788, Math.PI / 2, bVis));

  // George Day 1 switch
  bGeorge.userData.mats[0].color.setHex(georgeFaction === 'M' ? COL.muslim : COL.byz);
  bGeorge.userData.mats[2].color.setHex(georgeFaction === 'M' ? 0x22e39a : 0xff5a5a);
  placeReg(bGeorge, georgeLon, georgeLat, georgeFaction === 'M' ? -Math.PI / 2 : Math.PI / 2, georgeOp);

  // Animate fluttering banners
  for (const r of allRegs) if (r.visible) animateFlag(r, t, isStorm > 0.3 ? 16 : 6.5);

  // Tactical ribbons
  setRibbon(mobStrike, { op: mobTrailOp, rev: mobTrailRev, head: true, flowPh: t * 8 });
  setRibbon(dirarLine, { op: dirTrailOp, rev: dirTrailRev, head: true });
  setRibbon(pincerGlow, { op: pinOp, rev: pinRev, head: true });
  setRibbon(pincerCore, { op: pinOp, rev: pinRev, head: true, flowPh: t * 10 });

  // Day 4 Arrows
  const arrowAmt = ss(seg(t, 224.8, 226.5)) * (1 - ss(seg(t, 238.5, 241.5)));
  updateArrows(arrows, t, arrowAmt);

  // Day 5 Torchlight Sprites
  const torchOp = isNight * ss(seg(t, 246.5, 249.0));
  const curU = eio(seg(t, 247.0, 257.5));
  torches.forEach((sp, i) => {
    const tu = clamp(curU - i * 0.035);
    const pt = samplePath(dirarPts, tu).p;
    sp.position.copy(pt).add(new THREE.Vector3(0, 0.42, 0));
    sp.material.opacity = torchOp * (i < 10 ? 0.92 : 0.55) * (0.75 + 0.25 * Math.sin(t * 14 + i * 2.1));
    const s = 0.68 + 0.14 * Math.sin(t * 11 + i);
    sp.scale.set(s, s, 1);
  });

  // Clash glow sparks along front line during fighting days
  const clashAmt = (t >= 182 && t <= 241 || t >= 263 && t <= 292) ? (0.45 + 0.35 * Math.sin(t * 16)) * (1 - isNight) : 0;
  clashSprites.forEach((sp, i) => {
    const clLat = 32.785 + i * 0.014;
    const clLon = 35.894 + (bShift + mShift) * 0.5;
    sp.position.copy(geoD(clLon, clLat, 0.5));
    sp.material.opacity = clashAmt * (0.5 + 0.5 * Math.sin(t * 9 + i * 1.9));
  });

  // Day 6 Dust Storm billowing across plateau SW -> NE into Byzantine faces!
  dustPlanes.forEach((sp, i) => {
    sp.material.opacity = isStorm * (0.16 + 0.08 * Math.sin(t * 2 + sp.userData.seed));
    const drift = ((t * 5.2 + sp.userData.seed * 8) % 28) - 14;
    sp.position.set(
      sp.userData.baseX + drift * 0.75,
      sp.userData.baseY + Math.sin(t * 1.2 + i) * 0.35,
      sp.userData.baseZ - drift * 0.55
    );
  });

  // Render 3D WebGL frame
  post.composer.render();

  // ---- 2D Cinematic Arabic HUD ----
  ctx.clearRect(0, 0, Wd, Ht);
  drawChapterBadge(t);
  drawHeroTitle(t);
  drawEndTitle(t);

  // World-projected tactical labels (timed strictly to what narrator mentions!)
  if (t >= 25 && t <= 84) {
    drawPillLabel(geoW(44.49, 31.88, 3), 'الحيرة (العراق)', '634 م', '#34d399', ss(seg(t, 26, 28)) * (1 - ss(seg(t, 80, 84))));
    drawPillLabel(geoW(41.2, 31.5, 3), 'بادية السماوة', '5 أيام بلا ماء', '#f5c542', ss(seg(t, 44, 46)) * (1 - ss(seg(t, 70, 74))));
    drawPillLabel(geoW(36.29, 33.51, 3), 'دمشق', '', '#34d399', ss(seg(t, 70, 72)) * (1 - ss(seg(t, 82, 84))));
    drawPillLabel(geoW(36.71, 34.73, 3), 'حمص', '', '#34d399', ss(seg(t, 74, 76)) * (1 - ss(seg(t, 82, 84))));
  }
  if (t >= 82 && t <= 115) {
    drawPillLabel(geoW(36.16, 36.20, 3), 'أنطاكية · هرقل', 'حشد الروم', '#ef4444', ss(seg(t, 82.5, 84)) * (1 - ss(seg(t, 108, 112))));
    drawPillLabel(geoW(36.29, 33.51, 3), 'دمشق', 'إعادة الجزية والانسحاب', '#f5c542', ss(seg(t, 95, 97)) * (1 - ss(seg(t, 110, 113))));
    drawPillLabel(geoW(35.88, 32.81, 3), 'سهل اليرموك', '', '#f5c542', ss(seg(t, 107, 109)) * (1 - ss(seg(t, 113, 115))));
  }
  if (t >= 117.5 && t <= 130.0) {
    drawPillLabel(geoD(35.805, 32.790, 1.0), 'وادي الرقاد', 'هاوية ~200 متر', '#5cc5e8', ss(seg(t, 119.5, 121)) * (1 - ss(seg(t, 128.5, 130))));
    drawPillLabel(geoD(35.890, 32.790, 1.0), 'هضبة المعركة', 'موقع الجيشين', '#f5c542', ss(seg(t, 121, 122.5)) * (1 - ss(seg(t, 128.5, 130))));
    drawStatCard('مقطع تضاريس حقيقي', 'عمق ≈ 200 م', 'لا مفر للروم نحو الغرب والجنوب', '#5cc5e8', ss(seg(t, 119.5, 121)) * (1 - ss(seg(t, 128.5, 130))));
  }
  if (t >= 131.0 && t <= 141.0) {
    drawPillLabel(geoD(...BRIDGE_LL, 1.1), 'جسر وادي الرقاد', 'المنفذ الوحيد للخروج', '#f5c542', ss(seg(t, 132, 133.5)) * (1 - ss(seg(t, 139.5, 141))));
  }
  if (t >= 142.0 && t <= 154.0) {
    const fop = ss(seg(t, 142.8, 144.2)) * (1 - ss(seg(t, 152.5, 154)));
    drawPillLabel(pillarM.position.clone().add(new THREE.Vector3(0, 2.3, 0)), '24 – 40 ألف', 'جيش المسلمين', '#34d399', fop);
    drawPillLabel(pillarB.position.clone().add(new THREE.Vector3(0, 6.0, 0)), '100+ ألف', 'جيش الروم (المصادر القديمة)', '#ef4444', fop);
    drawStatCard('مقارنة القوة العددية', 'تفوّق رومي كبير', 'التقديرات الحديثة تؤكد الفارق الكبير', '#f5c542', fop);
  }
  if (t >= 156 && t <= 171.5) {
    const o = ss(seg(t, 157, 158.5)) * (1 - ss(seg(t, 170, 171.5)));
    drawPillLabel(geoD(35.915, 32.852, 1.0), 'عمرو بن العاص', 'الميمنة', '#34d399', o);
    drawPillLabel(geoD(35.912, 32.821, 1.0), 'أبو عبيدة', 'القلب', '#34d399', o);
    drawPillLabel(geoD(35.916, 32.790, 1.0), 'يزيد بن أبي سفيان', 'الميسرة', '#34d399', o);
    drawPillLabel(geoD(35.948, 32.825, 1.3), 'خالد بن الوليد', 'طليعة الخيل المتحركة', '#f5c542', o);
    drawStatCard('تنظيم خالد الجديد', '40 كُردوساً', 'مرونة عالية لمواجهة التفوّق العددي', '#10b981', o);
  }
  if (t >= 173 && t <= 191) {
    drawPillLabel(bGeorge.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 'القائد جرجة', t > 181.2 ? 'أسلم وقاتل مع المسلمين' : 'مبارزة اليوم الأول', t > 181.2 ? '#34d399' : '#ef4444', ss(seg(t, 175, 176.5)) * (1 - ss(seg(t, 189.5, 191))));
  }
  if (t >= 194 && t <= 208) {
    drawStatCard('اليوم الثاني', 'هجوم الفجر المفاجئ', 'ثبات النساء في المعسكر الخلفي', '#ef4444', ss(seg(t, 194.5, 196)) * (1 - ss(seg(t, 206.5, 208))));
  }
  if (t >= 209 && t <= 223) {
    drawStatCard('اليوم الثاني والثالث', 'الضربة الصاعقة', 'طليعة الخيل المتحركة بقيادة خالد', '#f5c542', ss(seg(t, 209.5, 211)) * (1 - ss(seg(t, 221.5, 223))));
  }
  if (t >= 225 && t <= 243.5) {
    drawStatCard('اليوم الرابع · يوم العَوَر', '400 بايعوا على الموت', 'بقيادة عكرمة بن أبي جهل', '#f5c542', ss(seg(t, 232, 233.5)) * (1 - ss(seg(t, 242, 243.5))));
  }
  if (t >= 247 && t <= 261) {
    drawStatCard('ليلة اليوم الخامس', 'عملية سرّية بالظلام', 'ضرار بن الأزور و500 فارس للجسر', '#ff9b38', ss(seg(t, 247.5, 249)) * (1 - ss(seg(t, 259.5, 261))));
    drawPillLabel(geoD(...BRIDGE_LL, 1.2), 'جسر الرقاد', t > 257.5 ? 'تحت سيطرة المسلمين' : 'الهدف الليلي', t > 257.5 ? '#34d399' : '#ff9b38', ss(seg(t, 252, 253.5)) * (1 - ss(seg(t, 259.5, 261))));
  }
  if (t >= 262.5 && t <= 275.5) {
    drawStatCard('فجر اليوم السادس', 'الكماشة الكبرى', 'خالد يلتفّ خلف الجناح الأيسر للروم', '#10b981', ss(seg(t, 263, 264.5)) * (1 - ss(seg(t, 274, 275.5))));
  }
  if (t >= 277 && t <= 287.5) {
    drawStatCard('اللحظة الفاصلة', 'عاصفة الغبار', 'الريح في وجوه الروم', '#f5c542', ss(seg(t, 277.5, 279)) * (1 - ss(seg(t, 286, 287.5))));
  }
  if (t >= 288.5 && t <= 300.5) {
    drawPillLabel(geoD(...BRIDGE_LL, 1.2), 'ضرار يسدّ الجسر!', 'انقفل الفخ', '#34d399', ss(seg(t, 289, 290.5)) * (1 - ss(seg(t, 299, 300.5))));
  }
  if (t >= 303 && t <= 314.5) {
    drawPillLabel(geoW(36.29, 33.51, 3), 'دمشق', 'فُتحت مجدداً', '#34d399', ss(seg(t, 303.5, 305)) * (1 - ss(seg(t, 313, 314.5))));
    drawPillLabel(geoW(35.23, 31.78, 3), 'بيت المقدس', 'فُتحت 637 م', '#34d399', ss(seg(t, 304.5, 306)) * (1 - ss(seg(t, 313, 314.5))));
  }

  drawSubtitles(t);
  drawCredit();
}

// Wait for Arabic fonts then signal READY (Lemo-Opuscar contract)
await document.fonts.ready;
window.render = renderFrame;
window.READY = true;
renderFrame(parseFloat(Q.get('t') || '3.5'));
