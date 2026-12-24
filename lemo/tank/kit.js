// Shared materials, geometry helpers, procedural textures and the studio light set. Units: millimetres. Everything is deterministic.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry, clamp } from '/core/lib.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const G = (...kids) => { const g = new THREE.Group(); kids.flat().forEach(k => k && g.add(k)); return g; };
const S = (color, roughness = .5, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const P = (color, roughness, metalness, clearcoat, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat, clearcoatRoughness: .25, ...o });
export const mat = { S, P };
export const M = {
  steel: S('#aeb4bb', .36, 1), tin: S('#b9bdc2', .36, 1), solder: S('#dfe3e6', .3, 1), gold: S('#e0b25a', .3, 1), copper: S('#d57a45', .32, 1), brass: S('#c8a258', .35, 1), alu: S('#a4a9b0', .45, 1), darkSteel: S('#5b6068', .38, 1),
  epoxy: P('#1f2124', .55, 0, .12), black: S('#212327', .5), blackGloss: P('#1c1e22', .3, 0, .5), rubber: S('#1d1e20', .9), white: P('#eceae4', .42, 0, .3), offwhite: S('#dcd9d0', .6), grey: S('#6d737b', .55), lightGrey: P('#cdd1d5', .45, 0, .25),
  relayBlue: P('#1d5fc0', .36, 0, .45), termBlue: P('#2a72cf', .42, 0, .3), termGreen: P('#2f9a55', .42, 0, .3), red: P('#c5342b', .4, 0, .4), orange: P('#ee7a22', .42, 0, .35), yellow: P('#f0bd2c', .42, 0, .35),
  ceramic: S('#b89a70', .55), resistor: P('#d8bf93', .55, 0, .2), fr4: S('#857a52', .75), glass: new THREE.MeshPhysicalMaterial({ color: '#eaf4f8', roughness: .06, metalness: 0, transparent: true, opacity: .22, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide }),
};
const shadow = m => { m.castShadow = true; m.receiveShadow = true; return m; };
export const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = shadow(new THREE.Mesh(geo, m)); o.position.set(x, y, z); return o; };
// box standing on y (bottom at y), rounded edges
export const box = (w, h, d, m, x = 0, y = 0, z = 0, r = Math.min(w, h, d) * .12) => mesh(r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * .49)) : new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);
export const cyl = (r, h, m, x = 0, y = 0, z = 0, r2 = r, seg = 40) => mesh(new THREE.CylinderGeometry(r2, r, h, seg), m, x, y + h / 2, z);
export const lathe = (pts, m, x = 0, y = 0, z = 0, seg = 48) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), m, x, y, z);
export const curve = (pts, tension = .5) => new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), false, 'catmullrom', tension);
export const tube = (pts, r, m, seg = 40, rs = 10, tension = .5) => mesh(new THREE.TubeGeometry(pts.getPoint ? pts : curve(pts, tension), seg, r, rs), m);
export const sphere = (r, m, x = 0, y = 0, z = 0) => mesh(new THREE.SphereGeometry(r, 28, 20), m, x, y, z);
export const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
export const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
// a path with rounded corners on the table: straight runs + small arcs (reads as a laid wire)
export function route(pts, rad = 5) {
  const p = pts.map(q => q.isVector3 ? q.clone() : V(...q)), path = new THREE.CurvePath(); let cur = p[0];
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i].clone().sub(p[i - 1]), b = p[i + 1].clone().sub(p[i]), r = Math.min(rad, a.length() * .48, b.length() * .48);
    const s = p[i].clone().addScaledVector(a.normalize(), -r), e = p[i].clone().addScaledVector(b.normalize(), r);
    if (s.distanceTo(cur) > 1e-3) path.add(new THREE.LineCurve3(cur.clone(), s)); path.add(new THREE.QuadraticBezierCurve3(s, p[i].clone(), e)); cur = e;
  }
  path.add(new THREE.LineCurve3(cur.clone(), p.at(-1))); path.isCurve = true; return path;
}
// ---- wire whose current is visible: soft pulses travel inside the insulation ----
export function wire(pts, r, color, o = {}) {
  const c = pts.isCurve ? pts : route(pts, o.rad ?? 5), len = c.getLength(), seg = Math.max(20, Math.min(260, Math.round(len / 1.4)));
  const m = P(color, .42, 0, .35), u = { uT: { value: 0 }, uOn: { value: 0 }, uC: { value: new THREE.Color(o.glow || '#6fd6ff') }, uL: { value: len / (o.period || 14) }, uAC: { value: 0 }, uCut: { value: 1 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLen;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLen = uv.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLen; uniform float uT, uOn, uL, uAC, uCut; uniform vec3 uC;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float ph = vLen * uL - mix(uT, .35 * sin(uT * 7.), uAC); float d = fract(ph); float b = smoothstep(.0, .22, d) * (1. - smoothstep(.3, .62, d));
          totalEmissiveRadiance += uC * uOn * step(vLen, uCut) * (.22 + 1.5 * b); }`);
  };
  const w = mesh(new THREE.TubeGeometry(c, seg, r, 10), m); w.geometry.computeVertexNormals; w.userData = { u, c, len };
  // uv.x in TubeGeometry runs along the length
  w.flow = (on, t, ac = 0) => { u.uOn.value = on; u.uT.value = t; u.uAC.value = ac; };
  const defs = m.defines = { ...(m.defines || {}), USE_UV: '' }; void defs; return w;
}
// ---- canvas textures ----
export function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { g, c }; return t; }
export function decal(w, d, px, draw, o = {}) {   // flat print lying on y
  const t = canvasTex(Math.round(w * px), Math.round(d * px), (g, W, H) => { g.scale(px, px); draw(g, w, d); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), S('#fff', o.rough ?? .6, o.metal ?? 0, { map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...(o.emissive ? { emissive: '#fff', emissiveMap: t, emissiveIntensity: o.emissive } : {}) }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.userData.tex = t; return m;
}
export const txt = (g, s, x, y, size, col = '#e8e8e4', w = 700, al = 'center', font = 'Cairo') => { g.font = `${w} ${size}px ${font}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y); };
export function noiseTex(size, base, spread, n, seed, o = {}) {
  const R = mulberry(seed);
  const t = canvasTex(size, size, g => { g.fillStyle = base; g.fillRect(0, 0, size, size); for (let i = 0; i < n; i++) { const v = (R() - .5) * spread; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; const s = (o.min || 1) + R() * (o.max || 2); g.fillRect(R() * size, R() * size, s, s * (o.stretch || 1)); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.rep) t.repeat.set(o.rep, o.rep); return t;
}
export function woodTex(seed = 3) {
  const R = mulberry(seed); const t = canvasTex(1024, 1024, (g, W, H) => {
    for (let p = 0; p < 4; p++) { const x = p * W / 4; const l = 30 + R() * 7; g.fillStyle = `hsl(27,${36 + R() * 8}%,${l}%)`; g.fillRect(x, 0, W / 4, H);
      for (let i = 0; i < 130; i++) { const gx = x + R() * W / 4, a = R() * 14; g.strokeStyle = `rgba(${R() > .5 ? '25,12,4' : '255,214,160'},${.03 + R() * .09})`; g.lineWidth = .6 + R() * 2.4; g.beginPath(); g.moveTo(gx, 0); g.bezierCurveTo(gx + a, H * .3, gx - a, H * .6, gx + a * .5, H); g.stroke(); }
      g.fillStyle = 'rgba(10,5,2,.55)'; g.fillRect(x, 0, 2, H); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// ---- the studio: soft boxes baked into an environment map ----
export function studioEnv(renderer, o = {}) {
  const s = new THREE.Scene(), panel = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(o.room || '#1b1f26').multiplyScalar(o.roomK ?? 1), side: THREE.BackSide })));
  panel(26, 16, -6, 26, -10, '#fff6ea', o.top ?? 4.2); panel(8, 34, 30, 8, -6, '#dfeaff', o.side ?? 5.5); panel(6, 26, -30, 7, 6, '#ffe7cd', 3.2); panel(34, 5, 0, 7, -34, '#e8f0ff', 5); panel(40, 16, 0, 15, 34, '#fff8f0', o.front ?? 1.5);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ color: o.floor || '#14161a' })); f.rotation.x = -Math.PI / 2; f.position.y = -14; s.add(f);
  const p = new THREE.PMREMGenerator(renderer), e = p.fromScene(s, .02).texture; return e;
}
export function bgTex(c0, c1, c2, cy = .45) { return canvasTex(512, 912, (g, W, H) => { const r = g.createRadialGradient(W * .5, H * cy, 20, W * .5, H * cy, H * .72); r.addColorStop(0, c0); r.addColorStop(.5, c1); r.addColorStop(1, c2); g.fillStyle = r; g.fillRect(0, 0, W, H); }); }
// ---- smoke: soft sprites, position is a pure function of age ----
const puff = canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(.5, 'rgba(255,255,255,.2)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
export function smoke(n, seed, color = '#c9ccd2') {
  const R = mulberry(seed), g = new THREE.Group(), L = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color, transparent: true, opacity: 0, depthWrite: false })); s.userData = { b: i / n, a: R() * 6.28, r: R(), k: R() }; g.add(s); L.push(s); }
  // t: time, amt: 0..1 density, size: mm, wind: V drift per life
  g.update = (t, amt, size = 6, rise = 26, wind = null, life = 1.8) => L.forEach(s => { const d = s.userData, u = ((t / life + d.b) % 1 + 1) % 1, w = u * u; s.position.set(Math.cos(d.a) * size * .35 * u + Math.sin(t * 1.3 + d.a) * size * .2 * u, rise * u * (.7 + .5 * d.k), Math.sin(d.a) * size * .35 * u); if (wind) s.position.addScaledVector(wind, w); const z = size * (.35 + 1.2 * u); s.scale.set(z, z, 1); s.material.opacity = amt * .5 * Math.sin(Math.PI * clamp(u * 1.02)) ** 1.2; s.visible = amt > .01; });
  return g;
}
// glow sprite (sparks, LED halo)
const glowT = canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.55)'); r.addColorStop(.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
export function glow(color, size) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); s.scale.set(size, size, 1); s.set = (k, z = size) => { s.visible = k > .003; s.material.opacity = Math.min(1, k); s.scale.set(z, z, 1); }; return s; }
