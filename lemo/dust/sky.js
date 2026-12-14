// Sky and time of day for a full Riyadh day (adapted from the Lemo-Opuscar tilt-shift demo's sky.js).
// clock = seconds since midnight. z+ is south, x+ is east. Sun rises in the east, passes high in the south, sets in the west.
import * as THREE from 'three';
import { clamp, lerp } from '/core/lib.js';

export const U = { night: { value: 0 }, sky: { value: new THREE.Color('#8fb4d8') }, lit: { value: 1 } };

const skyMat = new THREE.ShaderMaterial({
  uniforms: { zen: { value: new THREE.Color() }, horS: { value: new THREE.Color() }, horA: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(1, .1, 0) }, sunCol: { value: new THREE.Color() }, glow: { value: 1 } },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }`,
  fragmentShader: `varying vec3 vD; uniform vec3 zen, horS, horA, sunDir, sunCol; uniform float glow;
    void main(){ vec3 d = normalize(vD); float t = max(d.y, 0.);
      vec2 hd = normalize(d.xz + 1e-5), hs = normalize(sunDir.xz + 1e-5); float side = dot(hd, hs) * .5 + .5;
      vec3 hor = mix(horA, horS, pow(side, 2.));
      vec3 c = mix(hor, zen, pow(t, .45));
      float s = max(dot(d, normalize(sunDir)), 0.);
      c += sunCol * (pow(s, 8.) * .35 + pow(s, 64.) * .6) * glow;
      if (d.y < 0.) c = mix(hor, hor * .7, min(-d.y * 4., 1.));
      gl_FragColor = vec4(c, 1.); }`,
  side: THREE.BackSide, depthWrite: false, fog: false,
});

// Keyframes by sun elevation (°). Desert palette: dusty warm horizon, deep blue zenith at noon.
const K = [
  { e: -14, zen: '#070d22', horS: '#1c2440', horA: '#121a34', sun: '#ff7a3c', sunI: 0, hemS: '#3c5290', hemG: '#1c1d24', hemI: .9, night: 1, fog: '#1c2646', expo: 1.55, glow: .1 },
  { e: -6, zen: '#0f1c3c', horS: '#5a4a6c', horA: '#22305a', sun: '#ff7a3c', sunI: 0, hemS: '#4a64a8', hemG: '#23252e', hemI: 1.0, night: .95, fog: '#2c3a64', expo: 1.5, glow: .3 },
  { e: -2.5, zen: '#2c4580', horS: '#f3a47e', horA: '#5f6c9c', sun: '#ff8a55', sunI: 0, hemS: '#6d80bc', hemG: '#3c3640', hemI: 1.05, night: .72, fog: '#7c7a9c', expo: 1.36, glow: .85 },
  { e: 1.5, zen: '#3d62a3', horS: '#f6a868', horA: '#8a93b6', sun: '#ff9a50', sunI: 2.4, hemS: '#7288c0', hemG: '#4e4236', hemI: .85, night: .45, fog: '#a8a6b8', expo: 1.12, glow: 1 },
  { e: 6, zen: '#4f7fc4', horS: '#f6c890', horA: '#b0bcd2', sun: '#ffb877', sunI: 3.7, hemS: '#8aa6d6', hemG: '#6a5a46', hemI: .72, night: .1, fog: '#c4c4cc', expo: 1.05, glow: 1 },
  { e: 14, zen: '#4a88d4', horS: '#eedcbc', horA: '#cad4e0', sun: '#ffdcae', sunI: 4.4, hemS: '#b3c6dc', hemG: '#957f60', hemI: .62, night: 0, fog: '#d6d6d4', expo: 1.0, glow: .9 },
  { e: 35, zen: '#3c82d8', horS: '#e6e2d6', horA: '#d4dce6', sun: '#fff0d8', sunI: 4.9, hemS: '#bccce0', hemG: '#9c8664', hemI: .6, night: 0, fog: '#dcdcd8', expo: .98, glow: .8 },
  { e: 80, zen: '#3478d0', horS: '#e8e4da', horA: '#dadfe6', sun: '#fff6e6', sunI: 5.1, hemS: '#c4d2e4', hemG: '#a08a68', hemI: .6, night: 0, fog: '#e0e0dc', expo: .96, glow: .7 },
];
const _a = new THREE.Color(), _b = new THREE.Color();
const cl = (k0, k1, u, f) => _a.set(k0[f]).lerp(_b.set(k1[f]), u).clone();

const RISE = 5.6 * 3600, SET = 18.6 * 3600, NOON = (RISE + SET) / 2, MAXE = 74;
// elevation: a sine arc over the day, continuing below the horizon at night (deep night ≈ -30°)
export function sunElev(clock) {
  const c = ((clock % 86400) + 86400) % 86400;
  if (c >= RISE && c <= SET) return MAXE * Math.sin(Math.PI * (c - RISE) / (SET - RISE));
  const nightLen = 86400 - (SET - RISE), x = c > SET ? c - SET : c + 86400 - SET;
  return -30 * Math.sin(Math.PI * x / nightLen);
}
// azimuth in degrees: 70° (ENE) at sunrise → 180° (south) at noon → 290° (WNW) at sunset
export function sunAzDeg(clock) {
  const c = ((clock % 86400) + 86400) % 86400;
  const u = clamp((c - RISE) / (SET - RISE), -.3, 1.3);
  return lerp(70, 290, u);
}

export function skyState(clock, azDeg) {
  const e = sunElev(clock), az = (azDeg ?? sunAzDeg(clock)) * Math.PI / 180;
  let i = 0; while (i < K.length - 2 && e > K[i + 1].e) i++;
  const k0 = K[i], k1 = K[i + 1], u = clamp((e - k0.e) / (k1.e - k0.e));
  const er = e * Math.PI / 180;
  return {
    e, az,
    dir: new THREE.Vector3(Math.sin(az) * Math.cos(er), Math.sin(er), -Math.cos(az) * Math.cos(er)),
    zen: cl(k0, k1, u, 'zen'), horS: cl(k0, k1, u, 'horS'), horA: cl(k0, k1, u, 'horA'), sun: cl(k0, k1, u, 'sun'), hemS: cl(k0, k1, u, 'hemS'), hemG: cl(k0, k1, u, 'hemG'), fog: cl(k0, k1, u, 'fog'),
    sunI: lerp(k0.sunI, k1.sunI, u), hemI: lerp(k0.hemI, k1.hemI, u), night: lerp(k0.night, k1.night, u), expo: lerp(k0.expo, k1.expo, u), glow: lerp(k0.glow, k1.glow, u),
  };
}

export function makeSky(scene, renderer) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 16), skyMat); dome.frustumCulled = false; dome.renderOrder = -1; scene.add(dome);
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0003; sun.shadow.normalBias = .3; sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#9cbce6', '#6b6356', .9); scene.add(hemi);
  const glow = new THREE.DirectionalLight('#ffb48c', 0); scene.add(glow, glow.target);   // low warm fill at dawn/dusk from the sun's side
  scene.fog = new THREE.FogExp2('#d6d6d4', .0004);
  const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
  const pm = new THREE.PMREMGenerator(renderer); const cache = new Map();
  function env(e) {
    const key = Math.round(clamp(e, -20, 40) / 2) * 2;
    if (!cache.has(key)) cache.set(key, pm.fromScene(envScene, 0, .1, 200).texture);
    return cache.get(key);
  }
  const DZ = new THREE.Color('#9c7a55'), DH = new THREE.Color('#c79c6a'), DS = new THREE.Color('#ffae6a'), DF = new THREE.Color('#b98f5f'), DHS = new THREE.Color('#b89272');
  function apply(clock, focus, span, o = {}) {
    const s = skyState(clock, o.az);
    const dd = o.dust || 0;   // dust storm: the whole sky turns ochre, the sun dims
    if (dd > 0) {
      s.zen.lerp(DZ, dd * .85); s.horS.lerp(DH, dd * .95); s.horA.lerp(DH, dd * .95); s.sun.lerp(DS, dd); s.hemS.lerp(DHS, dd * .7); s.fog.lerp(DF, dd);
      s.sunI *= 1 - .72 * dd; s.glow *= 1 - .6 * dd; s.hemI *= 1 + .15 * dd;
    }
    const S2 = skyMat.uniforms;
    S2.zen.value.copy(s.zen); S2.horS.value.copy(s.horS); S2.horA.value.copy(s.horA); S2.sunDir.value.copy(s.dir); S2.sunCol.value.copy(s.sun); S2.glow.value = s.glow;
    const d = s.dir.clone(); if (d.y < .08) { d.y = .08; d.normalize(); }
    sun.color.copy(s.sun); sun.intensity = s.sunI * (o.sunMul ?? 1);
    sun.position.copy(focus).addScaledVector(d, 900); sun.target.position.copy(focus); sun.target.updateMatrixWorld();
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 50, far: 2200 }); sun.shadow.camera.updateProjectionMatrix();
    hemi.color.copy(s.hemS); hemi.groundColor.copy(s.hemG); hemi.intensity = s.hemI;
    scene.fog.color.copy(s.fog); scene.fog.density = o.fog ?? .0004;
    U.night.value = s.night; U.sky.value.copy(s.horA).lerp(s.zen, .5); U.lit.value = clamp(.35 + (s.night - .6) * 2, .15, 1);
    const gi = clamp((4 - Math.abs(s.e)) / 5) * 1.1; glow.intensity = gi;
    glow.position.copy(focus).add(new THREE.Vector3(Math.sin(s.az), .2, -Math.cos(s.az)).multiplyScalar(500)); glow.target.position.copy(focus); glow.target.updateMatrixWorld();
    scene.environment = env(s.e); scene.environmentIntensity = .3 + .3 * (1 - s.night);
    return s;
  }
  return { dome, sun, hemi, apply };
}
