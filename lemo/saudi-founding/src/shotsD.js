// Chapter 6 (thirty years of unification), chapter 7 (the name, 1932), the epilogue (the lamp on a table).
import * as THREE from 'three';
import { skyPanel } from './paper.js';
import { mk, L, mover, camTrack, glowDisc, plaque, POST, cues, glowOn, transK, tint, clamp, lerp, seg, ss, eio, eo, mulberry, moon, setMoon, vnoise } from './common.js';
import { PAPER, band, humps, escarp, crags, crenel, tower, house, town, palm, palms, camel, horse, rider, dallah, dhow, tent, windowsHoles, windowsGlow, crescent, poly, cut } from './motifs.js';
import { text as ptext, sheet } from './paper.js';

const P = x => { x.fillStyle = PAPER; };
const flick = t => 1 + .06 * Math.sin(7.3 * t) * Math.sin(3.1 * t);

// —— F1: a rider on a high rock looks over a vast layered land at dusk ——
export function fVista(E) {
  const S = mk({ sky: [[0, '#2a3460'], [.55, '#c08070'], [1, '#f0b07a']], light: [-.1, -.02, -.13], lightR: .3, lightCol: '#ffcf98', key: 1.1, amb: .3, ambCol: '#a08a90', floor: .25, skyW: 1.2 });
  const L1 = L(S, { w: 1.2, h: .3, z: -.135, y: -.06, col: '#c8907a', trans: .85, ppm: 2000, draw: x => { P(x); escarp(x, -.6, .6, -.01, .02, 401); } });
  const L2 = L(S, { w: 1.2, h: .3, z: -.12, y: -.075, col: '#a06a5a', trans: .7, ppm: 2400, draw: x => { P(x); escarp(x, -.6, .6, -.01, .025, 402); } });
  const L3 = L(S, { w: 1.2, h: .3, z: -.1, y: -.09, col: '#6a4038', trans: .4, ppm: 3000, draw: x => { P(x); band(x, -.6, .6, humps([[-.3, .02, .2], [.2, .025, .25]], .0)); town(x, -.35, -.25, .015, { seed: 403, skip: 1, scale: .6 }); town(x, .1, .2, .02, { seed: 404, skip: 1, scale: .6 }); } });
  const rock = L(S, { w: .5, h: .3, z: -.05, x: .16, y: -.15, col: '#1a0e0c', trans: .02, ppm: 4400, draw: x => { P(x); poly(x, [[-.25, -.15], [-.2, .02], [-.1, .06], [.05, .065], [.15, .04], [.25, -.15]]); } });
  const man = L(S, { w: .06, h: .06, z: -.045, x: .13, y: -.0855, col: '#0e0806', trans: .02, ppm: 6000, draw: x => { P(x); horse(x, 0, 0, .034, { rider: true, flip: true }); } });
  const cam = camTrack([[E.T0, [.05, .0, .46, .05, -.02, -.1]], [E.T1, [-.05, .01, .58, -.05, -.01, -.1]]]);
  return { S, update(t) { cam(S, t); }, post: () => POST(.52, 6, 8, .3), grade: () => ({ vig: .4 }) };
}

// —— F2: travelling alongside the riders through the regions: each section of the strip is another land, another ladder ——
// E.legs: [[time key, name, ladder {sky:[a,b], far, mid, near}, scenery fn(x, x0, x1)] ...]
const REGION_SETS = {
  qassim: { sky: ['#d9e2ef', '#f2d6a4'], far: '#d4a476', mid: '#9a6a42', near: '#4a2c18', scen: (x, a, b) => { band(x, a, b, () => .004, -.2); palms(x, a, b, .004, .06, { seed: 501, gap: .025 }); town(x, a + .08, a + .2, .004, { seed: 502, skip: 1 }); } },
  ahsa: { sky: ['#cfe0ea', '#f4e0b4'], far: '#7aa6a8', mid: '#5a8060', near: '#2a3a24', scen: (x, a, b) => { band(x, a, b, () => .004, -.2); palms(x, a, b - .12, .004, .07, { seed: 511, gap: .016 }); x.save(); x.fillRect(b - .12, -.2, .12, .2); x.restore(); for (let u = b - .11; u < b; u += .04) dhow(x, u, .01, .012); } },
  hail: { sky: ['#9aa8c8', '#e8c8a0'], far: '#8a7a8a', mid: '#5a4a5a', near: '#2a2028', scen: (x, a, b) => { crags(x, a, b, .0, .07, 521, { w: .05 }); town(x, a + .1, a + .22, .0, { seed: 522, skip: 1 }); } },
  hijar: { sky: ['#d8dcd0', '#f0d8a8'], far: '#c8a070', mid: '#8a6a40', near: '#3a2a14', scen: (x, a, b) => { band(x, a, b, () => .003, -.2); for (let u = a + .02; u < b; u += .07) { house(x, u, .003, .025, .014, { seed: Math.round(u * 1000), skip: 1 }); palm(x, u + .025, .003, .035, { seed: Math.round(u * 999) }); } } },
  asir: { sky: ['#c8dccf', '#eae0c0'], far: '#7a9a7a', mid: '#4a6a48', near: '#1e3020', scen: (x, a, b) => { x.beginPath(); x.moveTo(a, -.2); for (let u = a; u <= b; u += .003) { const s = Math.floor((u - a) / .018); x.lineTo(u, .004 + (s % 6) * .008 * (u < (a + b) / 2 ? 1 : -1) + .03 * (u < (a + b) / 2 ? 0 : 1)); } x.lineTo(b, -.2); x.fill(); for (let u = a + .03; u < b; u += .06) tower(x, u, .02, .012, .03, { cs: .0015 }); } },
};
export function fTravel(E) {
  const C = cues(E), legs = E.legs.map(([k, name]) => [k.includes(':') ? C.word(...k.split(':')) : C.at(k), name]);
  const LEN = .5;   // width of one region on the strip
  const n = legs.length, W = n * LEN + .6;
  const S = mk({ light: [0, .02, -.13], lightR: .4, lightCol: '#ffe8c0', key: 1.4, amb: .45, ambCol: '#c8b8a0', floor: .35 });
  // sky: one long gradient strip per region, side by side, moving with the far layer
  const skies = legs.map(([, nm], i) => S.add(skyPanel({ w: LEN + .01, h: .5, z: -.15, x: -i * LEN, y: .05, stops: [[0, REGION_SETS[nm].sky[0]], [1, REGION_SETS[nm].sky[1]]] })));
  const lay = (z, key, yy, trans, ppm, f) => legs.map(([, nm], i) => L(S, { w: LEN + .03, h: .3, z, x: -i * LEN, y: yy, col: REGION_SETS[nm][key], trans, ppm, draw: x => { P(x); f(x, nm); } }));
  const far = lay(-.125, 'far', -.07, .75, 2200, (x, nm) => escarp(x, -.27, .27, -.01, .03, 530 + nm.length));
  const mid = lay(-.095, 'mid', -.1, .3, 3600, (x, nm) => REGION_SETS[nm].scen(x, -.265, .265));
  const near = lay(-.06, 'near', -.135, .08, 3600, (x, nm) => band(x, -.27, .27, humps([[-.15, .012, .1], [.12, .015, .12]], .0)));
  const riders = [0, 1, 2, 3, 4].map(k => mover(S, { w: .05, h: .05, z: -.059, col: '#0e0806', trans: .02, ppm: 6000, draw: (x, p) => horse(x, 0, 0, .026, { pose: p, rider: true, flip: true, flag: k === 0, spear: k === 2 }) }));
  // the position along the strip: eases from one region to the next at each leg's time
  const pos = t => { let p = 0; legs.forEach(([t0], i) => { if (i) p += eio(seg(t, t0 - 1.2, t0 + 1.2)); }); return p; };
  const cam = camTrack([[E.T0, [0, -.04, .46, 0, -.065, -.1]], [E.T1, [0, -.04, .46, 0, -.065, -.1]]]);
  return {
    S, update(t) {
      const p = pos(t), lt = t - E.T0;
      // every layer moves right as we travel left (riders face −x); near layers lead a little (parallax)
      const place = (arr, k) => arr.forEach((m, i) => { m.position.x = (p - i) * LEN * k; });
      place(skies, 1); place(far, 1); place(mid, 1); place(near, 1);
      riders.forEach((r, k) => r.set(-.06 + k * .045 + .003 * Math.sin(t + k), -.128, t + k * .2, 2.4));
      cam(S, t);
    },
    post: () => POST(.54, 6, 8, .28),
    grade: () => ({ vig: .38 }),
  };
}

// —— F3: the Hijaz: Taif's mountains, Makkah's valley of lights between dark mountains (no Kaaba), Jeddah's tall houses by the sea ——
export function fHijaz(E) {
  const C = cues(E);
  const S = mk({ sky: [[0, '#0e1430'], [.6, '#3a3a6a'], [1, '#8a6a7a']], stars: 220, light: [0, .0, -.13], lightR: .3, lightCol: '#e0d0ff', key: .9, amb: .3, ambCol: '#8a84b0', floor: .22, skyW: 1.8 });
  const mtn = L(S, { w: 1.8, h: .3, z: -.125, y: -.06, col: '#4a4878', trans: .7, ppm: 2200, draw: x => { P(x); crags(x, -.9, .9, -.01, .09, 601, { w: .08 }); } });
  let lightsM = [], winsJ = [];
  const valley = L(S, { w: 1.6, h: .25, z: -.1, y: -.1, col: '#2a2850', trans: .3, ppm: 3800, draw: x => { P(x);
      crags(x, -.8, -.3, .0, .06, 602, { w: .05 });                                      // Taif's hills on the left
      crags(x, -.25, -.1, .0, .07, 603, { w: .04 }); crags(x, .1, .25, .0, .07, 604, { w: .04 });   // Makkah's valley between two dark ridges
      band(x, -.1, .1, () => .004, -.2); const R = mulberry(6);
      for (let i = 0; i < 70; i++) lightsM.push([-.09 + R() * .18, .006 + R() * .02, .0012, .0012]);
      x.fillRect(.3, -.2, .5, .2);                                                       // Jeddah: tall houses (roshan) on the right
      for (let u = .32; u < .78; u += .035 + R() * .015) { const h = .045 + R() * .04; x.fillRect(u, 0, .028, h); crenel(x, u, u + .028, h, .0018); for (let r = 0; r < 3; r++) { const ry = h * (.18 + r * .26); x.fillRect(u - .002, ry - .002, .032, .014); winsJ.push([u + .004, ry, .02, .009]); } }
      windowsHoles(x, lightsM); windowsHoles(x, winsJ); cut(x, () => {}); }, glowDraw: x => { windowsGlow(x, lightsM); windowsGlow(x, winsJ); }, glow: 1.5, glowCol: '#ffd08a' });
  const sea = L(S, { w: .6, h: .1, z: -.09, x: .6, y: -.12, col: '#3a4a7a', trans: .5, draw: x => { P(x); band(x, -.3, .3, u => .006 + .001 * Math.sin(u * 80), -.2); } });
  const front = L(S, { w: 1.8, h: .2, z: -.025, y: -.17, col: '#05050f', trans: .02, draw: x => { P(x); band(x, -.9, .9, humps([[-.6, .02, .12], [.1, .015, .2], [.7, .02, .12]], .0)); } });
  const tM = C.word('f06', 'مكة'), tJ = C.word('f07', 'جدة');
  const cam = camTrack([[E.T0, [-.5, .0, .48, -.5, -.02, -.1]], [tM, [0, .0, .44, 0, -.03, -.1]], [tJ, [.5, .0, .48, .5, -.03, -.1]], [E.T1, [.52, .0, .5, .52, -.03, -.1]]]);
  return { S, update(t) { glowOn(valley, ss(seg(t, tM - 1.5, tM + 1)) * flick(t)); cam(S, t); }, post: () => POST(.52, 6, 8, .38), grade: () => ({ vig: .45 }) };
}

// —— G1: the name: a long paper strip writes itself, «المملكة العربية السعودية», over the lit map; date strips ——
export function gName(E) {
  const C = cues(E);
  const S = mk({ bg: '#04100a', sky: [[0, '#06140e'], [1, '#14402a']], light: [0, .0, -.12], lightR: .22, lightCol: '#ffe2a0', key: 1.2, keyCol: '#fff0d0', amb: .3, ambCol: '#90a890', floor: .2 });
  const pal = L(S, { w: .9, h: .3, z: -.12, y: -.1, col: '#1e5a3a', trans: .6, ppm: 2600, draw: x => { P(x); band(x, -.45, .45, () => .0, -.2); palms(x, -.45, .45, .0, .07, { seed: 701, gap: .05 }); } });
  const decree = plaque(S, { w: .34, h: .06, z: -.06, x: 0, y: .075, col: '#efe2c4', lines: [{ s: 'أمر ملكي · 17 جمادى الأولى 1351هـ', y: 0, size: .016, font: 'Cairo', ink: '#3a2a1a' }] });
  const name = plaque(S, { w: .44, h: .09, z: -.05, x: 0, y: -.005, col: '#f2e6c8', lines: [{ s: 'المملكة العربية السعودية', y: .002, size: .04, font: 'Amiri', ink: '#0e4a2a' }] });
  const date = plaque(S, { w: .3, h: .055, z: -.055, x: 0, y: -.08, col: '#efe2c4', lines: [{ s: '23 سبتمبر 1932م', y: .007, size: .018, font: 'Kufi' }, { s: 'الخميس 21 جمادى الأولى 1351هـ', y: -.014, size: .01, font: 'Cairo', ink: '#5a3a1e' }] });
  const front = L(S, { w: 1, h: .2, z: -.02, y: -.17, col: '#020a06', trans: .02, draw: x => { P(x); band(x, -.5, .5, humps([[-.4, .02, .12], [.4, .02, .12]], .0)); } });
  const tD = C.at('g02'), tN = C.at('g04'), tDate = C.word('g06', 'سبتمبر');
  const cam = camTrack([[E.T0, [0, .03, .5, 0, .03, -.08]], [tN - 1, [0, .0, .44, 0, .0, -.08]], [E.T1, [0, -.02, .5, 0, -.02, -.08]]]);
  return {
    S, update(t) {
      decree.set(eo(seg(t, tD, tD + 1.2)));
      name.set(eo(seg(t, tN - .2, tN + 2)));
      date.set(eo(seg(t, tDate - .3, tDate + 1)));
      cam(S, t);
    },
    post: () => POST(.5, 5, 7, .35),
    grade: () => ({ vig: .45 }),
  };
}

// —— H1: from the mud town to the sea: one long lateral pass across all the ladders of the film ——
export function hPass(E) {
  const legs = ['night', 'dawn', 'noon', 'dusk', 'sea'];
  const SETS = { night: ['#0a1030', '#3a4878', '#1a2040'], dawn: ['#f0c890', '#b07a50', '#4a2414'], noon: ['#f2e0b4', '#c8946a', '#6a3a20'], dusk: ['#e09a70', '#8a4a3a', '#2a1210'], sea: ['#90b8c8', '#4a7a8a', '#1a3a44'] };
  const LEN = .5, S = mk({ light: [0, .0, -.13], lightR: .4, lightCol: '#ffe0b0', key: 1.2, amb: .4, ambCol: '#b0a8a0', floor: .3 });
  const skies = legs.map((nm, i) => S.add(skyPanel({ w: LEN + .01, h: .5, z: -.15, x: i * LEN, y: .05, stops: [[0, SETS[nm][0]], [1, SETS[nm][0]]] })));
  const mid = legs.map((nm, i) => L(S, { w: LEN + .03, h: .3, z: -.1, x: i * LEN, y: -.1, col: SETS[nm][1], trans: .35, ppm: 3200, draw: x => { P(x);
    if (nm === 'sea') { band(x, -.27, .27, () => .004, -.2); dhow(x, .05, .006, .02); } else { band(x, -.27, .27, () => .002, -.2); town(x, -.2, .2, .002, { seed: 800 + i, skip: 1 }); palms(x, -.27, .27, .002, .05, { seed: 810 + i, gap: .06 }); } } }));
  const near = legs.map((nm, i) => L(S, { w: LEN + .03, h: .3, z: -.06, x: i * LEN, y: -.14, col: SETS[nm][2], trans: .08, draw: x => { P(x); band(x, -.27, .27, humps([[-.1, .012, .12]], .0)); } }));
  const cam = camTrack([[E.T0, [0, .0, .48, 0, -.02, -.1]], [E.T1, [(legs.length - 1) * LEN, .0, .48, (legs.length - 1) * LEN, -.02, -.1]]]);
  return { S, update(t) { skies.forEach(m => { }); cam(S, t); }, post: () => POST(.58, 6, 8, .28), grade: () => ({ vig: .4 }) };
}

// —— H2: the lamp on a table in a dark room; the camera pulls out of the box; a dallah and cups in its spill; two date strips ——
export function hLamp(E) {
  const C = cues(E);
  const S = mk({ bg: '#020202', light: [0, .0, -.12], lightR: .14, lightCol: '#ffd59a', key: .9, amb: .14, ambCol: '#8a7a6a', floor: .1 });
  // the box's own stack: Diriyah towers and palms at dawn, small (it is a lamp)
  const skyB = L(S, { w: .56, h: .33, z: -.15, col: '#c09060', trans: .45, ppm: 1400, draw: x => { const g = x.createLinearGradient(0, .165, 0, -.165); g.addColorStop(0, '#9aa0b0'); g.addColorStop(1, '#f4d6a0'); x.fillStyle = g; x.fillRect(-.28, -.165, .56, .33); } });
  const far = L(S, { w: .56, h: .33, z: -.12, col: '#c08a62', trans: .75, ppm: 2600, draw: x => { P(x); escarp(x, -.28, .28, -.06, .03, 901); } });
  const mid = L(S, { w: .56, h: .33, z: -.09, col: '#6a3a20', trans: .3, ppm: 3200, draw: x => { P(x); band(x, -.28, .28, () => -.08, -.2); town(x, -.2, .2, -.08, { seed: 902, skip: .7 }); palms(x, -.28, .28, -.08, .05, { seed: 903, gap: .05 }); } });
  const frontB = L(S, { w: .56, h: .33, z: -.04, col: '#1e0e06', trans: .02, draw: x => { P(x); band(x, -.28, .28, humps([[-.2, .02, .1], [.2, .02, .1]], -.13), -.2); palm(x, -.24, -.11, .1, { lean: .1, seed: 904 }); } });
  // the box: a wooden frame around the cavity, a black lining; the table under it; the room
  const frame = L(S, { w: .7, h: .45, z: .002, col: '#3a2416', trans: 0, ppm: 2000, shadow: false, draw: x => { P(x); x.fillRect(-.35, -.225, .7, .45); cut(x, () => x.fillRect(-.28, -.165, .56, .33)); } });
  const table = new THREE.Mesh(new THREE.BoxGeometry(2.4, .03, 1.2), new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: .6 })); table.position.set(0, -.24, -.1); table.receiveShadow = true; S.scene.add(table);
  const spill = new THREE.PointLight('#ffc070', .35, 1.6, 2); spill.position.set(0, -.05, .12); S.scene.add(spill);
  const props = L(S, { w: .5, h: .12, z: .12, x: .48, y: -.165, col: '#2a1a10', trans: 0, ppm: 3000, draw: x => { P(x); dallah(x, -.06, -.06, .08); for (const u of [.04, .08]) { x.beginPath(); x.moveTo(u - .012, -.06); x.lineTo(u - .015, -.035); x.lineTo(u + .015, -.035); x.lineTo(u + .012, -.06); x.fill(); } } });
  const d1 = plaque(S, { w: .2, h: .05, z: -.03, x: .11, y: .1, lines: [{ s: 'يوم التأسيس · 22 فبراير', y: 0, size: .014, font: 'Kufi' }] });
  const d2 = plaque(S, { w: .2, h: .05, z: -.03, x: -.11, y: .1, lines: [{ s: 'اليوم الوطني · 23 سبتمبر', y: 0, size: .014, font: 'Kufi' }] });
  const name = plaque(S, { w: .4, h: .075, z: -.03, x: 0, y: .1, col: '#f2e6c8', lines: [{ s: 'المملكة العربية السعودية', y: 0, size: .032, font: 'Amiri', ink: '#0e4a2a' }] });
  const t5 = C.at('h05'), t6 = C.at('h06'), t7 = C.at('h07');
  const cam = camTrack([[E.T0, [0, .0, .5, 0, .0, -.08]], [t5 - 1, [0, .0, .5, 0, .0, -.08]], [t7, [0, .03, .9, 0, -.02, -.08]], [E.T1, [0, .05, 1.25, 0, -.03, -.08]]]);
  return {
    S, update(t) {
      d1.set(eo(seg(t, t5, t5 + 1)) * (1 - ss(seg(t, t7 - .8, t7)))); d2.set(eo(seg(t, t6, t6 + 1)) * (1 - ss(seg(t, t7 - .8, t7))));
      name.set(eo(seg(t, t7, t7 + 1.6)));
      cam(S, t, { fov: 26 });
    },
    post: t => POST(lerp(.55, 1.3, seg(t, t5, E.T1)), 6, 8, .35),
    grade: t => ({ vig: .55 }),
  };
}
