// A procedural Saudi neighbourhood seen as a tilt-shift model: villas behind boundary walls, flat roofs with parapets,
// water tanks and AC condensers, palms, black/yellow kerbs, a mosque, street lamps, parked cars.
// Coordinates: metres; x+ east, z+ south, y up. Every random choice comes from a seeded PRNG (deterministic render).
import * as THREE from 'three';
import { GB } from './geo.js';
import { U } from './sky.js';
import { mulberry } from '/core/lib.js';

export const AV = [-216, -108, 0, 108, 216];          // north–south streets (x)
export const ST = [-210, -140, -70, 0, 70, 140, 210]; // east–west streets (z)
export const RW = 16;                                  // street width
export const CURB = .18;
export const EXT = { x0: -300, x1: 300, z0: -260, z1: 260 };
export const HERO_PLOT = { bx: 2, bz: 4, row: 1, k: 1 };
export const BIG_PLOT = { bx: 2, bz: 4, row: 1, k: 2 };   // k and k+1: one wide building (the 50 kW system)
//   // block (x index, z index), south row, second plot from the west

const FACADE = ['#eadfc8', '#e4d3b4', '#d9c3a0', '#f0e9dc', '#e6cba8', '#cfc2ad', '#ddd2bf', '#e9d6b8', '#c9b28c', '#efe4cf'];
const ROOFC = ['#d6d2ca', '#cbc6bc', '#dedad2', '#c4beb2'];
const TRIM = ['#8a6a4a', '#5f6f7a', '#a0705a', '#7a7468', '#4f5d6a'];
const GATE = ['#3b3f44', '#5a4632', '#2f3c48', '#6b6f73'];

export function buildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = U.night; sh.uniforms.uSky = U.sky; sh.uniforms.uLit = U.lit;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 wp; varying vec3 vWp; varying vec2 vFac; varying vec3 vWP;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvWp = wp; vFac = uv; vWP = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; varying vec2 vFac; varying vec3 vWP; uniform float uNight; uniform vec3 uSky; uniform float uLit;
      float hh(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); float a = hh(vec3(i,1.)), b = hh(vec3(i+vec2(1,0),1.)), c = hh(vec3(i+vec2(0,1),1.)), d = hh(vec3(i+vec2(1,1),1.)); return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
      float gWin = 0.; float gLit = 0.;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float gn = vn(vWP.xz * .6 + vWP.y * .13) * .6 + vn(vWP.xz * 2.7 - vWP.y * .9) * .4; diffuseColor.rgb *= .92 + .14 * gn;
        diffuseColor.rgb *= mix(.7, 1., smoothstep(${CURB.toFixed(2)}, 2.4, vWP.y)); }
      if (vFac.x >= 0. && vWp.x > 0.) {
        vec2 cs = vWp.xy; vec2 q = vFac / cs; vec2 id = floor(q); vec2 f = fract(q);
        float ty = floor(vWp.z / 1000.);
        float wx = .3, wy0 = .3, wy1 = .78;
        if (ty == 1.) { wx = .36; wy0 = .36; wy1 = .72; }
        if (ty == 2.) { wx = .22; wy0 = .25; wy1 = .82; }
        vec2 fw = fwidth(q) * 1.2;
        float win = smoothstep(wx-fw.x, wx+fw.x, f.x) * (1.-smoothstep(1.-wx-fw.x, 1.-wx+fw.x, f.x))
                  * smoothstep(wy0-fw.y, wy0+fw.y, f.y) * (1.-smoothstep(wy1-fw.y, wy1+fw.y, f.y));
        float lod = clamp(max(fw.x, fw.y) * 2.5 - .35, 0., 1.);
        win = mix(win, (1.-2.*wx)*(wy1-wy0), lod);
        float r = hh(vec3(id, fract(vWp.z / 1000.) * 97.));
        vec3 glass = mix(vec3(.05,.08,.11), uSky * .75, .25 + .4*r);
        gWin = win;
        float inY = (f.y - wy0) / (wy1 - wy0), inX = (f.x - wx) / (1. - 2.*wx);
        float frame = win * (1. - smoothstep(0., fw.y * 2.5 + .03, min(min(inY, 1. - inY) * (wy1-wy0) * cs.y, min(inX, 1.-inX) * (1.-2.*wx) * cs.x) - .07));
        // a darker reveal around each window (deep Najdi-style recess)
        float rev = smoothstep(wx-.08-fw.x, wx-.08+fw.x, f.x) * (1.-smoothstep(1.-wx+.08-fw.x, 1.-wx+.08+fw.x, f.x)) * smoothstep(wy0-.06-fw.y, wy0-.06+fw.y, f.y) * (1.-smoothstep(wy1+.05-fw.y, wy1+.05+fw.y, f.y));
        diffuseColor.rgb *= 1. - .25 * rev * (1. - lod);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, win);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .88, .84), frame * (1. - lod) * .65);
        gLit = win * step(r, .42) * (1. - lod * .6) * step(hh(vec3(id.yx, 3.3)), uLit);
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, .2, gWin);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor = mix(metalnessFactor, .35, gWin);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += gLit * uNight * vec3(1.0, .74, .44) * 1.35;`);
  };
  return m;
}

// —— Solar panel texture: cells, busbars, aluminium frame ——
function panelTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#c9ced4'; x.fillRect(0, 0, 128, 256);
  x.fillStyle = '#101a2e'; x.fillRect(5, 5, 118, 246);
  const nx = 6, ny = 12, cw = 118 / nx, ch = 246 / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const g = x.createLinearGradient(0, 5 + j * ch, 0, 5 + (j + 1) * ch); g.addColorStop(0, '#1b2b4c'); g.addColorStop(1, '#14223e');
    x.fillStyle = g; x.fillRect(5 + i * cw + .8, 5 + j * ch + .8, cw - 1.6, ch - 1.6);
  }
  x.strokeStyle = 'rgba(190,200,215,.35)'; x.lineWidth = .6;
  for (let i = 0; i < nx; i++) for (const f of [.33, .66]) { x.beginPath(); x.moveTo(5 + (i + f) * cw, 5); x.lineTo(5 + (i + f) * cw, 251); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function panelMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: panelTexture(), roughness: .22, metalness: .35, envMapIntensity: 1.4 });
  m.userData.u = { uPulse: { value: 0 }, uWave: { value: 0 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPW; uniform float uPulse, uWave;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float w = fract((vPW.x * .12 + vPW.z * .05) - uWave); float band = smoothstep(.0, .12, w) * (1. - smoothstep(.12, .3, w));
        totalEmissiveRadiance += uPulse * (vec3(.25,.75,1.) * (.18 + 1.1 * band)) * (diffuseColor.b > .2 ? 1. : .4); }`);
  };
  return m;
}

export function buildHood(scene) {
  const R = mulberry(20261204);
  const bld = new GB(), plain = new GB(), ground = new GB(), green = new GB();
  let bigRoof = null;
  const blocks = [], roofs = [], lamps = [], parked = [], acs = [];

  // —— Ground: desert base, asphalt, blocks raised as pavement ——
  ground.flat(-2000, 2000, -2000, 2000, -.02, '#cfae7e');
  ground.flat(EXT.x0, EXT.x1, EXT.z0, EXT.z1, 0, '#45484d');
  const xs = [EXT.x0, ...AV, EXT.x1], zs = [EXT.z0, ...ST, EXT.z1];
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const x0 = xs[i] + (i ? RW / 2 : 0), x1 = xs[i + 1] - (i < xs.length - 2 ? RW / 2 : 0);
    const z0 = zs[j] + (j ? RW / 2 : 0), z1 = zs[j + 1] - (j < zs.length - 2 ? RW / 2 : 0);
    blocks.push({ i, j, x0, x1, z0, z1 });
  }
  // asphalt patches and centre dashes
  for (const x of AV) for (let z = EXT.z0; z < EXT.z1; z += 9) plain.box(x - .12, x + .12, .01, .03, z, z + 4.5, '#e9e4d6', '#e9e4d6', { noSides: true });
  for (const z of ST) for (let x = EXT.x0; x < EXT.x1; x += 9) plain.box(x, x + 4.5, .01, .03, z - .12, z + .12, '#e9e4d6', '#e9e4d6', { noSides: true });
  for (let k = 0; k < 140; k++) { const x = EXT.x0 + R() * (EXT.x1 - EXT.x0), z = EXT.z0 + R() * (EXT.z1 - EXT.z0), s = 1.5 + R() * 4; plain.box(x, x + s, .005, .012, z, z + s * (.4 + R()), '#3c3f44', '#3c3f44', { noSides: true }); }

  for (const b of blocks) {
    // pavement slab + black/yellow painted kerb, 1 m stripes (a very Saudi detail)
    plain.box(b.x0, b.x1, 0, CURB, b.z0, b.z1, '#bdb6aa', '#c8c1b4');
    const kerb = (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L), dx = (bx - ax) / L, dz = (bz - az) / L;
      for (let s = 0; s < n; s++) {
        const c = s % 2 ? '#f2c230' : '#1d1f22', x0 = ax + dx * s, z0 = az + dz * s, x1 = ax + dx * (s + 1), z1 = az + dz * (s + 1);
        plain.box(Math.min(x0, x1) - (dz ? .12 : 0), Math.max(x0, x1) + (dz ? .12 : 0), 0, CURB + .06, Math.min(z0, z1) - (dx ? .12 : 0), Math.max(z0, z1) + (dx ? .12 : 0), c, c);
      }
    };
    kerb(b.x0, b.z0, b.x1, b.z0); kerb(b.x0, b.z1, b.x1, b.z1); kerb(b.x0, b.z0, b.x0, b.z1); kerb(b.x1, b.z0, b.x1, b.z1);
    // street lamps on the south edge of each block
    for (let x = b.x0 + 12; x < b.x1 - 6; x += 26) lamps.push({ x, z: b.z1 - .6, face: 1 });

    // two rows of plots, back to back
    const nP = Math.max(1, Math.round((b.x1 - b.x0 - 2) / 23)), pw = (b.x1 - b.x0 - 2) / nP, depth = (b.z1 - b.z0 - 2) / 2;
    for (let row = 0; row < 2; row++) for (let k = 0; k < nP; k++) {
      const px0 = b.x0 + 1 + k * pw, px1 = px0 + pw, pz0 = b.z0 + 1 + row * depth, pz1 = pz0 + depth;
      const front = row === 1 ? 1 : -1;   // row 1 faces the street to the south (+z)
      const hero = b.i === HERO_PLOT.bx && b.j === HERO_PLOT.bz && row === HERO_PLOT.row && k === HERO_PLOT.k;
      const isMosque = b.i === 1 && b.j === 3 && row === 1 && k === nP - 1;
      const inBig = b.i === BIG_PLOT.bx && b.j === BIG_PLOT.bz && row === BIG_PLOT.row;
      if (inBig && k === BIG_PLOT.k + 1) continue;
      if (inBig && k === BIG_PLOT.k) { bigBuilding({ px0, px1: px1 + pw, pz0, pz1 }); continue; }
      const empty = !hero && !isMosque && R() < .09;
      plot({ px0, px1, pz0, pz1, front, hero, isMosque, empty, block: b });
    }
  }

  function bigBuilding({ px0, px1, pz0, pz1 }) {   // 40 × 17 m, two floors, flat roof with room for 83 panels
    const y0 = CURB, wall = '#e8e0d0', trim = '#b9652f', vx0 = (px0 + px1) / 2 - 20, vx1 = vx0 + 40, vz1 = pz1 - 5.5, vz0 = vz1 - 17, h = y0 + 7.8;
    plain.box(px0 + .3, px1 - .3, y0, y0 + .04, pz0 + .3, pz1 - .3, '#c9c4ba');
    for (let k = 0; k < 13; k++) plain.box(px0 + 3 + k * 3, px0 + 3.12 + k * 3, y0 + .04, y0 + .055, pz1 - 4.6, pz1 - .8, '#f3f1ea', '#f3f1ea', { noSides: true });   // parking bays
    for (const k of [0, 1, 3, 6, 7, 10]) parked.push({ x: px0 + 5.2 + k * 3, z: pz1 - 2.6, yaw: Math.PI / 2 });
    bld.box(vx0, vx1, y0, h, vz0, vz1, wall, '#d2cdc3', { facade: true, wp: [3.3, 3.8, 2000 + 41] });
    plain.box(vx0 - .1, vx1 + .1, h - .45, h - .1, vz0 - .1, vz1 + .1, trim); plain.box(vx0 - .08, vx1 + .08, y0 + 3.75, y0 + 4.0, vz0 - .08, vz1 + .08, trim);
    plain.box((vx0 + vx1) / 2 - 4, (vx0 + vx1) / 2 + 4, y0, y0 + 3.6, vz1, vz1 + 2, wall, '#d2cdc3'); plain.box((vx0 + vx1) / 2 - 4.2, (vx0 + vx1) / 2 + 4.2, y0 + 3.6, y0 + 3.95, vz1, vz1 + 2.2, trim);
    const pw = .28, ph = 1.0;
    plain.box(vx0, vx1, h, h + ph, vz0, vz0 + pw, wall); plain.box(vx0, vx1, h, h + ph, vz1 - pw, vz1, wall); plain.box(vx0, vx0 + pw, h, h + ph, vz0, vz1, wall); plain.box(vx1 - pw, vx1, h, h + ph, vz0, vz1, wall);
    const ax0 = vx0 + .4, az0 = vz0 + .4; bld.box(ax0, ax0 + 5, h, h + 2.9, az0, az0 + 4, wall, '#d2cdc3', { facade: true, wp: [2.5, 2.9, 1000 + 13] });
    for (let k = 0; k < 9; k++) { const cx = vx0 + 9 + k * 3.2, cz = vz0 + 1.6; plain.box(cx - .7, cx + .7, h, h + 1.1, cz - .5, cz + .5, '#e3e3df'); plain.cyl(cx, cz, .38, h + 1.1, h + 1.16, '#3a3d40', 14); }   // rooftop AC units along the north side
    bigRoof = { x0: vx0, x1: vx1, z0: vz0, z1: vz1, h, front: 1, big: true, keepOut: [] };
    roofs.push(bigRoof);
  }

  function plot(p) {
    const { px0, px1, pz0, pz1, front } = p, y0 = CURB;
    if (p.empty) {   // sand lot with tyre tracks
      plain.box(px0 + .3, px1 - .3, y0, y0 + .05, pz0 + .3, pz1 - .3, '#d6b585', '#d6b585');
      for (let k = 0; k < 3; k++) { const z = pz0 + 4 + R() * (pz1 - pz0 - 8); plain.box(px0 + 2, px1 - 2, y0 + .05, y0 + .06, z, z + .5, '#c4a272', '#c4a272', { noSides: true }); }
      return;
    }
    if (p.isMosque) { mosque(p); return; }
    let wall = FACADE[Math.floor(R() * FACADE.length)], trim = TRIM[Math.floor(R() * TRIM.length)];
    if (p.hero) { wall = '#ece3d2'; trim = '#2a62c9'; }   // the hero house: the one white house with the brand's blue trim
    // courtyard paving
    plain.box(px0 + .3, px1 - .3, y0, y0 + .04, pz0 + .3, pz1 - .3, R() < .5 ? '#d9d3c7' : '#cbc3b4');
    // boundary wall (سور) with a coping and a gate on the street side
    const bw = .3, bh = 2.8, wc = wall, gw = 4.2, gx = (px0 + px1) / 2 + (R() - .5) * 6;
    const fz = front > 0 ? pz1 : pz0;
    plain.box(px0, gx - gw / 2, y0, y0 + bh, fz - bw / 2, fz + bw / 2, wc); plain.box(gx + gw / 2, px1, y0, y0 + bh, fz - bw / 2, fz + bw / 2, wc);
    plain.box(gx - gw / 2, gx + gw / 2, y0 + .2, y0 + 2.4, fz - .08, fz + .08, p.hero ? '#2a62c9' : GATE[Math.floor(R() * GATE.length)]);
    const bz = front > 0 ? pz0 : pz1;
    plain.box(px0, px1, y0, y0 + bh, bz - bw / 2, bz + bw / 2, wc);
    plain.box(px0 - bw / 2, px0 + bw / 2, y0, y0 + bh, pz0, pz1, wc); plain.box(px1 - bw / 2, px1 + bw / 2, y0, y0 + bh, pz0, pz1, wc);
    plain.box(px0, px1, y0 + bh, y0 + bh + .12, fz - .22, fz + .22, trim);
    // the villa
    const sx = 3.2 + R() * 1.2, w = Math.min(16 + R() * 2, px1 - px0 - 2 * sx), setF = 5 + R() * 1.5, d = Math.min(14 + R() * 3, pz1 - pz0 - setF - 3);
    const vx0 = px0 + (px1 - px0 - w) / 2 + (R() - .5) * 1.5, vx1 = vx0 + w;
    const vz0 = front > 0 ? pz1 - setF - d : pz0 + setF, vz1 = vz0 + d;
    const floors = p.hero ? 2 : R() < .15 ? 3 : 2, fh = 3.6, h = y0 + floors * fh;
    const roofc = ROOFC[Math.floor(R() * ROOFC.length)];
    bld.box(vx0, vx1, y0, h, vz0, vz1, wall, roofc, { facade: true, wp: [3 + R() * .8, fh, Math.floor(R() * 3) * 1000 + R() * 97] });
    // entrance porch and a trim band between floors
    const ez = front > 0 ? vz1 : vz0, ex = (vx0 + vx1) / 2 + (R() - .5) * 4;
    plain.box(ex - 2, ex + 2, y0, y0 + 3.3, ez - (front > 0 ? 0 : 2.2), ez + (front > 0 ? 2.2 : 0), wall, roofc);
    plain.box(ex - 2.1, ex + 2.1, y0 + 3.3, y0 + 3.6, ez - (front > 0 ? 0 : 2.3), ez + (front > 0 ? 2.3 : 0), trim);
    for (let f = 1; f < floors; f++) plain.box(vx0 - .06, vx1 + .06, y0 + f * fh - .12, y0 + f * fh + .12, vz0 - .06, vz1 + .06, trim);
    // parapet with small crenellations
    const pw = .28, ph = 1.1;
    plain.box(vx0, vx1, h, h + ph, vz0, vz0 + pw, wall); plain.box(vx0, vx1, h, h + ph, vz1 - pw, vz1, wall);
    plain.box(vx0, vx0 + pw, h, h + ph, vz0, vz1, wall); plain.box(vx1 - pw, vx1, h, h + ph, vz0, vz1, wall);
    for (let x = vx0 + .6; x < vx1 - .6; x += 1.6) { plain.box(x, x + .7, h + ph, h + ph + .35, vz1 - pw, vz1, wall); plain.box(x, x + .7, h + ph, h + ph + .35, vz0, vz0 + pw, wall); }
    // roof annex (stair room) at the back corner
    const ax0 = R() < .5 ? vx0 + .3 : vx1 - 5.3, az0 = front > 0 ? vz0 + .3 : vz1 - 5.3;
    bld.box(ax0, ax0 + 5, h, h + 3, az0, az0 + 5, wall, roofc, { facade: true, wp: [2.5, 3, 1000 + R() * 97] });
    // water tanks (white or blue) and AC condensers along the parapet
    const tanks = 1 + Math.floor(R() * 2);
    for (let k = 0; k < tanks; k++) {
      const tx = ax0 + 6.2 + k * 2.1, tz = az0 + 1.5; if (tx > vx1 - 1 || tx < vx0 + 1) continue;
      plain.box(tx - .8, tx + .8, h, h + .5, tz - .8, tz + .8, '#9a9892');
      plain.cyl(tx, tz, .78, h + .5, h + 2.2, R() < .6 ? '#f1f0ea' : '#3f78b4', 14);
    }
    const acList = [], nac = 3 + Math.floor(R() * 4);
    for (let k = 0; k < nac; k++) {
      const along = R(), side = Math.floor(R() * 3);
      let cx, cz;
      if (side === 0) { cx = vx0 + 1.2 + along * (w - 2.4); cz = (front > 0 ? vz1 : vz0) - front * 1.0; }
      else if (side === 1) { cx = vx0 + 1.0; cz = vz0 + 1.5 + along * (d - 3); }
      else { cx = vx1 - 1.0; cz = vz0 + 1.5 + along * (d - 3); }
      if (p.hero && side === 0) continue;   // keep the hero's south half free for the panels
      plain.box(cx - .45, cx + .45, h, h + .72, cz - .18, cz + .18, '#e3e3df');
      plain.box(cx - .3, cx + .3, h + .08, h + .64, cz + (side === 0 ? front * .18 : .18), cz + (side === 0 ? front * .2 : .2), '#3a3d40');
      acs.push({ x: cx, y: h + .36, z: cz }); acList.push([cx - .5, cx + .5, cz - .3, cz + .3]);
    }
    // palms and a parked car in the courtyard / on the street
    const np = Math.floor(R() * 3);
    for (let k = 0; k < np; k++) palm(px0 + 1.5 + R() * (px1 - px0 - 3), front > 0 ? pz1 - 1.5 - R() * 2.5 : pz0 + 1.5 + R() * 2.5, 5 + R() * 3);
    if (R() < .7) parked.push({ x: gx + (R() < .5 ? -1 : 1) * (gw / 2 + 2.5), z: front > 0 ? pz1 + 2.2 : pz0 - 2.2, yaw: 0 });
    roofs.push({ x0: vx0, x1: vx1, z0: vz0, z1: vz1, h, front, hero: p.hero, ax0, az0,
      keepOut: [[ax0 - .3, ax0 + 5.3, az0 - .3, az0 + 5.3], [ax0 + 5.2, ax0 + 9.4, az0 + .3, az0 + 2.7], ...acList] });
  }

  function palm(x, z, ht) {
    plain.cyl(x, z, .22, CURB, CURB + ht, '#7a5a3c', 7, false);
    for (let k = 0; k < 11; k++) {
      const a = k / 11 * Math.PI * 2 + R() * .3, L = 2.6 + R() * .8, droop = .9 + R() * .9;
      const tip = [x + Math.cos(a) * L, CURB + ht - droop, z + Math.sin(a) * L], s = [-Math.sin(a) * .42, 0, Math.cos(a) * .42];
      const base = [x, CURB + ht + .2, z], mid = [x + Math.cos(a) * L * .5, CURB + ht + .25 - droop * .2, z + Math.sin(a) * L * .5];
      const col = k % 3 ? '#5f8a37' : '#4c7330';
      green.quad(base, [mid[0] + s[0], mid[1], mid[2] + s[2]], tip, [mid[0] - s[0], mid[1], mid[2] - s[2]], [0, 1, 0], col);
    }
  }

  function mosque(p) {
    const { px0, px1, pz0, pz1 } = p, y0 = CURB, cx = (px0 + px1) / 2 - 1, cz = (pz0 + pz1) / 2;
    plain.box(px0 + .3, px1 - .3, y0, y0 + .05, pz0 + .3, pz1 - .3, '#e6e1d6');
    bld.box(cx - 8, cx + 8, y0, y0 + 7.5, cz - 8, cz + 6, '#f2eee6', '#e2ddd2', { facade: true, wp: [3.2, 7.5, 2000 + 11] });
    plain.cyl(cx, cz - 1, 4.2, y0 + 7.5, y0 + 9, '#f2eee6', 24);
    for (let k = 0; k < 8; k++) { const r = 4.1 * Math.cos(k / 8 * Math.PI / 2), r2 = 4.1 * Math.cos((k + 1) / 8 * Math.PI / 2); const ya = y0 + 9 + 4.1 * Math.sin(k / 8 * Math.PI / 2), yb = y0 + 9 + 4.1 * Math.sin((k + 1) / 8 * Math.PI / 2); for (let s = 0; s < 24; s++) { const a0 = s / 24 * Math.PI * 2, a1 = (s + 1) / 24 * Math.PI * 2; plain.quad([cx + Math.cos(a1) * r, ya, cz - 1 + Math.sin(a1) * r], [cx + Math.cos(a0) * r, ya, cz - 1 + Math.sin(a0) * r], [cx + Math.cos(a0) * r2, yb, cz - 1 + Math.sin(a0) * r2], [cx + Math.cos(a1) * r2, yb, cz - 1 + Math.sin(a1) * r2], [Math.cos((a0 + a1) / 2), .6, Math.sin((a0 + a1) / 2)], '#e9ecef'); } }
    const mx = px1 - 3.5, mz = pz1 - 4;
    plain.cyl(mx, mz, 1.5, y0, y0 + 22, '#f2eee6', 12); plain.cyl(mx, mz, 2.1, y0 + 17, y0 + 18, '#d8d2c4', 12); plain.cyl(mx, mz, 1.1, y0 + 22, y0 + 25, '#f2eee6', 12);
    plain.cyl(mx, mz, .5, y0 + 25, y0 + 26.4, '#c9a24a', 8);
    roofs.push({ x0: cx - 8, x1: cx + 8, z0: cz - 8, z1: cz + 6, h: y0 + 7.5, mosque: true });
  }

  const bMat = buildingMaterial();
  const plainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 });
  const add = (g, m, cast = true) => { const mesh = new THREE.Mesh(g.build(), m); mesh.castShadow = cast; mesh.receiveShadow = true; scene.add(mesh); return mesh; };
  add(ground, plainMat, false); add(bld, bMat); add(plain, plainMat);
  const gm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }); add(green, gm);

  // —— Street lamps: poles + heads (glow at night) + light pools ——
  const lampG = new GB();
  for (const L of lamps) { lampG.box(L.x - .1, L.x + .1, CURB, CURB + 8, L.z - .1, L.z + .1, '#8d9196'); lampG.box(L.x - .1, L.x + .1, CURB + 7.8, CURB + 8, L.z, L.z + 1.6, '#8d9196'); }
  add(lampG, plainMat);
  const headMat = new THREE.MeshBasicMaterial({ color: '#ffb066' });
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .16, .9), headMat, lamps.length);
  const pc = document.createElement('canvas'); pc.width = pc.height = 128; { const x = pc.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.2, 'rgba(255,255,255,.6)'); gr.addColorStop(.5, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }
  const poolMat = new THREE.MeshBasicMaterial({ color: '#ffb070', map: new THREE.CanvasTexture(pc), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), poolMat, lamps.length);
  const m4 = new THREE.Matrix4();
  lamps.forEach((L, i) => { heads.setMatrixAt(i, m4.makeTranslation(L.x, CURB + 7.85, L.z + 1.3)); pools.setMatrixAt(i, m4.makeTranslation(L.x, CURB + .05, L.z + 2)); });
  scene.add(heads, pools);

  return { roofs, parked, acs, lamps, headMat, poolMat, hero: roofs.find(r => r.hero), big: bigRoof };
}

// —— Panels on a roof: rows tilted 25° to the south, built from a shared material. Returns the meshes in build order ——
export function addPanels(scene, roof, mat, o = {}) {
  const geo = new THREE.BoxGeometry(1.13, .045, 2.28);
  const legG = new THREE.BoxGeometry(.05, 1, .05), legM = new THREE.MeshStandardMaterial({ color: '#a9adb2', roughness: .4, metalness: .6 });
  const list = [], tilt = 25 * Math.PI / 180;
  const pad = .9, x0 = roof.x0 + pad, x1 = roof.x1 - pad;
  const zS = roof.z1 - .9, zN = roof.z0 + (o.north ?? 6);   // panels fill the roof from the south parapet back toward the annex
  const nCol = Math.floor((x1 - x0) / 1.17), rowSp = 3.4;
  const rows = Math.max(1, Math.min(o.rows ?? 3, Math.floor((zS - zN) / rowSp) + 1));
  const xs0 = x0 + ((x1 - x0) - nCol * 1.17) / 2 + .58;
  for (let r = 0; r < rows; r++) for (let c = 0; c < nCol; c++) {
    const g = new THREE.Group();
    const zc = zS - 1.1 - r * rowSp, x = xs0 + c * 1.17;
    if ((roof.keepOut || []).some(([a, b, z0, z1]) => x + .6 > a && x - .6 < b && zc + 1.1 > z0 && zc - 1.1 < z1)) continue;   // annex, tanks, AC units
    const p = new THREE.Mesh(geo, mat); p.rotation.x = tilt; p.castShadow = p.receiveShadow = true;
    p.position.y = .5 + Math.sin(tilt) * 1.14 * .5; g.add(p);
    const l1 = new THREE.Mesh(legG, legM); l1.scale.y = .5; l1.position.set(0, .25, .95); g.add(l1);
    const l2 = new THREE.Mesh(legG, legM); l2.scale.y = 1.4; l2.position.set(0, .7, -.95); g.add(l2);
    g.position.set(x, roof.h, zc);
    g.userData = { r, c, base: g.position.y };
    scene.add(g); list.push(g);
  }
  return list;
}
