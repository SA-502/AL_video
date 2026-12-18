// Chapter 2 (the expansion), chapter 3 (the siege of Diriyah, 1818), chapter 4 (Riyadh, the second state), and the paper map.
import * as THREE from 'three';
import { glowSheet, mk, L, mover, camTrack, glowDisc, plaque, POST, cues, glowOn, transK, tint, clamp, lerp, seg, ss, eio, eo, mulberry, moon, setMoon, vnoise } from './common.js';
import { PAPER, band, humps, escarp, crags, crenel, tower, house, town, palm, palms, camel, horse, rider, cannon, column, tent, windowsHoles, windowsGlow, crescent, poly, cut, KSA, PENINSULA_REST, REGIONS, proj, path, regionCell } from './motifs.js';
import { text as ptext } from './paper.js';

const P = x => { x.fillStyle = PAPER; };
const flick = t => 1 + .06 * Math.sin(7.3 * t) * Math.sin(3.1 * t);

// —— B1/B2: At-Turaif on its hill over the wadi: palaces, towers, the Salwa palace; sunlit noon ——
export function bTuraif(E) {
  const close = !!E.close;
  const S = mk({ sky: [[0, '#d9e2ef'], [.6, '#f5dfb4'], [1, '#f7d79c']], light: [.0, .04, -.13], lightR: .26, lightCol: '#fff0cc', key: 1.9, keyCol: '#fff6e8', keyPos: [.15, .36, .28], amb: .5, ambCol: '#e2c49c', floor: .4, skyW: 1.4 });
  const far = L(S, { w: 1.4, h: .3, z: -.125, y: -.07, col: '#e0b88c', trans: .8, ppm: 2400, draw: x => { P(x); escarp(x, -.7, .7, -.01, .03, 141); } });
  const hill = humps([[.02, .05, .22]], .0, .0006);
  let wins = [];
  const tur = L(S, { w: 1.1, h: .3, z: -.1, y: -.11, col: '#b77a4c', trans: .35, ppm: 4600,
    draw: x => { P(x); band(x, -.55, .55, hill);
      const R = mulberry(5);
      for (let u = -.25; u < .27; u += .022 + R() * .018) { const by = hill(u) - .006, w = .02 + R() * .025, h = .03 + R() * .03 + (.27 - Math.abs(u)) * .08;
        if (R() < .28) tower(x, u, by, w * .55, h * 1.25, { band: true }); else wins.push(...house(x, u, by, w, h, { seed: Math.round(u * 1000) + 9, skip: .5, rows: h > .05 ? 3 : 2 })); }
      // Salwa palace: the big stepped block at the top of the hill
      wins.push(...house(x, .02, hill(.02) + .02, .09, .05, { seed: 77, rows: 2, cols: 6, skip: .2 })); wins.push(...house(x, .02, hill(.02) + .07, .05, .03, { seed: 78, rows: 1, cols: 3, skip: .1 }));
      tower(x, -.035, hill(.02) + .02, .016, .08, { band: true }); tower(x, .075, hill(.02) + .02, .016, .075, { band: true });
      windowsHoles(x, wins); } });
  const wadi = L(S, { w: 1.3, h: .2, z: -.075, y: -.13, col: '#6f4024', trans: .15, ppm: 4000, draw: x => { P(x); band(x, -.65, .65, () => .006, -.2); palms(x, -.65, .65, .006, .065, { seed: 151, gap: .03 }); } });
  const front = L(S, { w: 1.4, h: .2, z: -.025, y: -.17, col: '#2a150a', trans: .02, draw: x => { P(x); band(x, -.7, .7, humps([[-.5, .02, .12], [.5, .025, .12]], .0)); palm(x, -.52, .02, .16, { lean: .12, seed: 3 }); } });
  const cam = close ? camTrack([[E.T0, [.03, .0, .4, .03, -.01, -.1]], [E.T1, [-.03, .01, .34, -.02, .0, -.1]]])
    : camTrack([[E.T0, [0, -.02, .56, 0, -.03, -.1]], [E.T1, [0, -.005, .48, 0, -.02, -.1]]]);
  return { S, update(t) { cam(S, t); }, post: () => POST(close ? .45 : .55, 6, 8, .25), grade: () => ({ vig: .3, gain: [1.04, 1, .94], lift: [.012, .006, 0] }) };
}

// —— the paper map: the peninsula on a dark sea; KSA's regions are separate paper pieces that light one by one ——
// E.steps: [[time key ('sceneId' | 'sceneId:word'), [regions...]], ...]; E.all: light everything at a key; E.labels
export function map(E) {
  const C = cues(E), K = .0125;
  const S = mk({ bg: '#05080c', light: [0, .0, -.12], lightR: .2, lightCol: E.lightCol || '#ffd9a0', key: 1.0, amb: .3, ambCol: '#a0a8b8', floor: .25, keyPos: [0, .3, .35] });
  const sea = L(S, { w: .8, h: .48, z: -.13, col: E.sea || '#1f3a4a', trans: .55, ppm: 1800, draw: x => { P(x); x.fillRect(-.4, -.24, .8, .48); cut(x, () => { x.lineWidth = .0006; for (let k = 0; k < 48; k++) { x.beginPath(); for (let u = -.4; u < .4; u += .004) x.lineTo(u, -.24 + k * .01 + .0015 * Math.sin(u * 90 + k)); x.stroke(); } }); } });
  const rest = L(S, { w: .62, h: .4, z: -.11, col: E.rest || '#6a5a48', trans: .35, ppm: 3000, draw: x => { P(x); for (const p of PENINSULA_REST) { path(x, p, K); x.fill(); } } });
  const land = L(S, { w: .62, h: .4, z: -.105, col: E.land || '#7a6450', trans: .4, ppm: 3000, draw: x => { P(x); path(x, KSA, K); x.fill(); } });
  const ids = REGIONS.map(r => r[0]);
  const pieces = Object.fromEntries(ids.map(id => [id, L(S, { w: .62, h: .4, z: -.098, col: E.lit || '#e8c890', trans: .6, ppm: 3000, glow: 1.25, glowCol: E.glowCol || '#ffcf86',
    draw: x => { P(x); regionCell(x, id, K, .0007); }, glowDraw: x => { x.fillStyle = '#fff'; regionCell(x, id, K, .0007); } })]));
  for (const m of Object.values(pieces)) { glowOn(m, 0); m.visible = false; }
  // labels: small paper words above their region
  const lab = (E.labels || []).map(([id, s]) => { const r = REGIONS.find(q => q[0] === id), [px, py] = proj(r[1], r[2], K);
    const m = L(S, { w: .08, h: .02, z: -.09, x: px, y: py, col: '#2a1c10', trans: .02, ppm: 8000, shadow: false, draw: x => { x.direction = 'rtl'; ptext(x, s, 0, 0, .011, 'Kufi', { weight: 700, fill: PAPER }); } }); m.userData.id = id; return m; });
  const when = k => { const [id, w] = k.split(':'); return w ? C.word(id, w) : C.at(id); };
  const steps = (E.steps || []).map(([k, list]) => [when(k), list]);
  const cam = camTrack([[E.T0, [0, .0, .5, 0, .0, -.1]], [E.T1, [0, .0, .44, 0, .0, -.1]]]);
  return {
    S, update(t) {
      for (const id of ids) { let k = 0; for (const [t0, list] of steps) if (list.includes(id) || list === 'all') k = Math.max(k, ss(seg(t, t0, t0 + 1.2))); const m = pieces[id]; m.visible = k > .001; glowOn(m, k * flick(t + id.length)); m.position.z = -.098 + .006 * k; }
      for (const m of lab) { const p = pieces[m.userData.id]; m.visible = p.visible; m.material.opacity = 1; }
      cam(S, t);
    },
    post: () => POST(.56, 3, 4, .3),
    grade: () => ({ vig: .55 }),
  };
}

// —— B4: the market in the wadi under At-Turaif: tents, caravans, horses; then the sky darkens (a far power is watching) ——
export function bMarket(E) {
  const C = cues(E);
  const S = mk({ sky: [[0, '#d7e0ec'], [1, '#f2d6a4']], light: [0, .03, -.13], lightR: .3, lightCol: '#fff0cc', key: 1.7, amb: .5, ambCol: '#dfc39c', floor: .4, skyW: 1.6 });
  const far = L(S, { w: 1.6, h: .3, z: -.125, y: -.05, col: '#c99a6c', trans: .7, ppm: 2400, draw: x => { P(x); band(x, -.8, .8, u => .03 + .004 * Math.sin(u * 6), -.2); town(x, -.45, .1, .026, { seed: 160, skip: .8, tall: 1.4 }); } });
  const tents = L(S, { w: 1.5, h: .2, z: -.1, y: -.1, col: '#5a3220', trans: .15, ppm: 4200, draw: x => { P(x); band(x, -.75, .75, () => .002, -.2); const R = mulberry(3); for (let u = -.7; u < .7; u += .08 + R() * .05) tent(x, u, .002, .05 + R() * .02, .011 + R() * .004); palms(x, -.75, .75, .002, .05, { seed: 161, gap: .09 }); } });
  const ground = u => .004 * Math.sin(u * 7);
  const cam1 = [0, 1, 2, 3].map(k => mover(S, { w: .03, h: .03, z: -.0805, col: '#2a140a', trans: .05, ppm: 6000, draw: (x, p) => camel(x, 0, 0, .013, { pose: (p + k) % 2, load: true, rider: k === 0 }) }));
  const hr = [0, 1].map(k => mover(S, { w: .04, h: .04, z: -.078, col: '#24110a', trans: .05, ppm: 6000, draw: (x, p) => horse(x, 0, 0, .017, { pose: p, rider: true, flip: true }) }));
  const mid = L(S, { w: 1.5, h: .2, z: -.08, y: -.115, col: '#7a4a2a', trans: .12, draw: x => { P(x); band(x, -.75, .75, u => ground(u), -.2); } });
  const front = L(S, { w: 1.6, h: .2, z: -.025, y: -.17, col: '#22110a', trans: .02, draw: x => { P(x); band(x, -.8, .8, humps([[-.55, .02, .12], [.5, .02, .12]], .0)); palm(x, .52, .02, .15, { seed: 7 }); } });
  const tDark = C.at('b08');
  const cam = camTrack([[E.T0, [-.2, .0, .5, -.2, -.02, -.1]], [E.T1, [.15, .005, .5, .15, -.02, -.1]]]);
  return {
    S, update(t) {
      const u = lerp(-.4, .2, seg(t, E.T0, E.T1));
      cam1.forEach((c, k) => { const px = u + k * .032; c.set(px, ground(px) - .115, t + k * .2, 1.5); });
      hr.forEach((c, k) => { const px = lerp(.45, -.1, seg(t, E.T0, E.T1)) + k * .05; c.set(px, ground(px) - .115, t, 2.2); });
      const d = ss(seg(t, tDark, tDark + 2.5));
      S.U.uLit.value = 1 - .55 * d; S.key.intensity = 1.7 * (1 - .6 * d); S.sky.material.color.setScalar(1 - .6 * d);
      cam(S, t);
    },
    post: () => POST(.58, 6, 8, .25),
    grade: t => ({ vig: .3 + .25 * ss(seg(t, tDark, tDark + 2.5)), sat: 1 - .25 * ss(seg(t, tDark, tDark + 2.5)) }),
  };
}

// —— C1: the campaign: columns of soldiers and cannon crossing Najd under a red sky; towns pass behind (Ar-Rass, Unaizah…) ——
export function cMarch(E) {
  const S = mk({ sky: [[0, '#2a1210'], [.6, '#8a3a26'], [1, '#d9754a']], light: [0, -.02, -.13], lightR: .3, lightCol: '#ffb080', key: 1.1, keyCol: '#ffcfa8', amb: .3, ambCol: '#a06a5a', floor: .25, skyW: 2 });
  const far = L(S, { w: 2, h: .3, z: -.125, y: -.075, col: '#a34a30', trans: .7, ppm: 2200, draw: x => { P(x); escarp(x, -1, 1, -.01, .03, 171); } });
  const towns = L(S, { w: 1.9, h: .2, z: -.105, y: -.085, col: '#6a2c1c', trans: .3, ppm: 3200, draw: x => { P(x); band(x, -.95, .95, () => .0, -.2); for (const [c, sd] of [[-.7, 1], [-.25, 2], [.2, 3], [.65, 4]]) { town(x, c - .06, c + .06, .002, { seed: 180 + sd, skip: 1, scale: 1.2 }); palms(x, c + .07, c + .12, .0, .04, { seed: sd }); } } });
  const line = u => .003 * Math.sin(u * 5);
  const sol = L(S, { w: 2.4, h: .06, z: -.08, y: -.105, ax: 0, ay: 0, col: '#2a0e08', trans: .03, ppm: 5200, draw: x => { P(x); column(x, -1.2, 1.2, 0, .017, { seed: 4 }); } });
  const guns = [0, 1, 2].map(k => L(S, { w: .06, h: .04, z: -.079, col: '#1e0a06', trans: .02, ppm: 6000, draw: x => { P(x); cannon(x, 0, 0, .045); } }));
  const dust = L(S, { w: 2, h: .1, z: -.07, y: -.1, col: '#c27a52', trans: .9, k: .7, ppm: 1600, draw: x => { const g = x.createLinearGradient(0, -.05, 0, .05); g.addColorStop(0, 'rgba(154,154,154,.9)'); g.addColorStop(1, 'rgba(154,154,154,0)'); x.fillStyle = g; x.fillRect(-1, -.05, 2, .1); } });
  dust.material.transparent = true; dust.material.opacity = .35; dust.castShadow = false;
  const front = L(S, { w: 2, h: .2, z: -.025, y: -.165, col: '#120504', trans: .02, draw: x => { P(x); band(x, -1, 1, humps([[-.7, .02, .12], [.1, .015, .2], [.75, .02, .12]], .0)); } });
  const cam = camTrack([[E.T0, [-.4, -.02, .42, -.4, -.05, -.1]], [E.T1, [.4, -.015, .42, .4, -.05, -.1]]]);
  return {
    S, update(t) {
      const lt = t - E.T0, step = Math.floor(lt * 3) % 2;
      sol.position.set(-.3 + lt * .012, -.105 + (step ? .0004 : 0), -.08);
      guns.forEach((g, k) => { const px = -.6 + k * .55 + lt * .012; g.position.set(px, -.104 + line(px), -.079); });
      cam(S, t);
    },
    post: () => POST(.56, 6, 8, .3),
    grade: () => ({ vig: .45, sat: .95 }),
  };
}

// —— C2/C3: the siege: Diriyah's walls on their hill; cannon in the foreground flash; six moons cross; (storm: wind, sparks, a blast) ——
export function cSiege(E) {
  const C = cues(E), storm = !!E.storm;
  const S = mk({ sky: [[0, '#1a0c0c'], [.6, '#5a2418'], [1, '#a2482a']], stars: 140, starMinY: .03, light: [0, .0, -.13], lightR: .25, lightCol: '#ff9a60', key: .9, keyCol: '#ffbf90', amb: .26, ambCol: '#8a5a50', floor: .22 });
  const mn = moon({ r: .008, x: 0, y: .1, z: -.145, gain: 1.4, core: '#fff0d8', haloCol: '#ffb080' }); S.add(mn);
  const far = L(S, { w: 1, h: .3, z: -.125, y: -.07, col: '#7a3020', trans: .7, ppm: 2600, draw: x => { P(x); escarp(x, -.5, .5, -.01, .03, 191); } });
  let wins = [];
  const hill = humps([[0, .035, .25]], .0);
  const city = L(S, { w: .8, h: .28, z: -.1, y: -.1, col: '#5e2618', trans: .4, ppm: 4200,
    draw: x => { P(x); band(x, -.4, .4, hill); x.fillRect(-.3, hill(0) - .03, .6, .05); crenel(x, -.3, .3, hill(0) + .02, .004); for (const c of [-.3, -.15, 0, .15, .3]) tower(x, c, hill(0) - .03, .022, .075, { band: true });
      wins = town(x, -.22, .22, hill(0) + .02, { seed: 199, skip: .6, wall: false, tall: 1.3 }); windowsHoles(x, wins); },
    glowDraw: x => windowsGlow(x, wins), glow: 1.6, glowCol: '#ffb860' });
  const guns = [[-.22, .03], [-.06, .03], [.12, .03], [.28, .03]].map(([px, s]) => L(S, { w: .1, h: .06, z: -.05, x: px, y: -.135, col: '#140604', trans: .02, ppm: 5600, draw: x => { P(x); cannon(x, 0, 0, s, { flip: true }); } }));
  const flash = [-.22, -.06, .12, .28].map(px => { const g = glowDisc(S, .03, '#ffb060'); g.position.set(px - .035, -.118, -.048); return g; });
  const front = L(S, { w: 1, h: .2, z: -.03, y: -.17, col: '#0c0403', trans: .02, draw: x => { P(x); band(x, -.5, .5, humps([[-.35, .025, .15], [.3, .02, .2]], .01)); } });
  const blast = glowDisc(S, .07, '#ffd090'); blast.position.set(.32, -.12, -.06);
  const tBoom = storm ? C.word('c05b', 'وانفجر') : 1e9;
  const moons = !storm ? [C.at('c05'), C.end('c05') + 2.4] : null;
  const cam = camTrack([[E.T0, [0, .0, .52, 0, -.02, -.1]], [E.T1, [0, -.005, .46, 0, -.025, -.1]]]);
  return {
    S, update(t) {
      // six moons cross the sky while "six months" is said (C2), otherwise one slow moon
      if (moons && t > moons[0]) { const k = seg(t, moons[0], moons[1]) * 6, f = k % 1; mn.position.set(lerp(.28, -.28, f), .06 + .05 * Math.sin(f * Math.PI), -.145); setMoon(mn, ss(seg(f, 0, .1)) * (1 - ss(seg(f, .9, 1)))); }
      else { mn.position.set(.12, .09, -.145); setMoon(mn, storm ? .3 : 1); }
      flash.forEach((g, k) => { const ph = (t * .37 + k * .29) % 1; g.userData.set(storm && t > tBoom ? 0 : 2.2 * Math.exp(-ph * 30) * (ph < .3 ? 1 : 0)); });
      
      if (storm) { const w = vnoise(t * 1.3) - .5; S.cam.rotation.z += 0; blast.userData.set(t > tBoom ? 3 * Math.exp(-(t - tBoom) * 1.6) : 0); }
      else blast.userData.set(0);
      glowOn(city, .7 + .3 * flick(t));
      cam(S, t, storm ? { hand: .0014, handF: 1.2 } : {});
    },
    post: () => POST(.52, 6, 8, .35),
    grade: t => ({ vig: .5, expo: storm && t > tBoom ? 1 + .6 * Math.exp(-(t - tBoom) * 2) : 1 }),
  };
}

// —— C4: the surrender: one gate in the wall, its lamp dims; a lone figure walks out at dawn toward the far road ——
export function cGate(E) {
  const C = cues(E);
  const S = mk({ sky: [[0, '#3a2a3a'], [.6, '#a46a5a'], [1, '#e8a476']], light: [0, -.02, -.13], lightR: .2, lightCol: '#ffc49a', key: 1.0, amb: .3, ambCol: '#a08080', floor: .22 });
  const far = L(S, { w: .9, h: .3, z: -.125, y: -.09, col: '#a8705a', trans: .7, ppm: 2600, draw: x => { P(x); escarp(x, -.45, .45, -.01, .025, 211); } });
  const wall = L(S, { w: .9, h: .3, z: -.08, y: -.1, col: '#3e1c12', trans: .1, ppm: 4400,
    draw: x => { P(x); x.fillRect(-.45, -.05, .9, .14); crenel(x, -.45, .45, .09, .005); tower(x, -.07, -.05, .04, .18, { band: true }); tower(x, .07, -.05, .04, .18, { band: true });
      cut(x, () => { x.beginPath(); x.moveTo(-.022, -.05); x.lineTo(-.022, .03); x.lineTo(0, .045); x.lineTo(.022, .03); x.lineTo(.022, -.05); x.fill(); }); } });
  const inside = L(S, { w: .06, h: .1, z: -.1, y: -.11, col: '#ffcf8a', trans: .95, ppm: 3000, draw: x => { P(x); x.fillRect(-.03, -.05, .06, .1); } });
  const ground = L(S, { w: .9, h: .2, z: -.06, y: -.24, col: '#2a120a', trans: .05, draw: x => { P(x); band(x, -.45, .45, () => .09, -.2); } });
  const man = mover(S, { w: .03, h: .05, z: -.07, col: '#160804', trans: .02, ppm: 6000, draw: (x, p) => rider(x, 0, 0, .03 + p * .0003) });
  const cam = camTrack([[E.T0, [0, .0, .44, 0, -.02, -.09]], [E.T1, [0, .0, .54, 0, -.02, -.09]]]);
  const tGo = C.word('c06', 'يسلم');
  return {
    S, update(t) {
      const k = seg(t, tGo, tGo + 7);
      man.set(lerp(0, .02, k), lerp(-.149, -.152, k), t, 1.2, k > 0 ? 1 : 0);
      man.poses.forEach(m => { m.scale.setScalar(1 - .5 * k); });
      transK(inside, .95 * (1 - .8 * ss(seg(t, C.at('c07'), C.at('c07') + 3))));
      cam(S, t);
    },
    post: () => POST(.5, 6, 8, .3),
    grade: () => ({ vig: .5, sat: .85 }),
  };
}

// —— C5: the ruins: broken towers and walls, cut palms, embers; smoke; the windows all dark ——
export function cRuins(E) {
  const S = mk({ sky: [[0, '#121014'], [.6, '#3a2420'], [1, '#6a3a2a']], light: [0, -.02, -.13], lightR: .22, lightCol: '#e08a60', key: .7, keyCol: '#d0a090', amb: .22, ambCol: '#6a5a5a', floor: .18 });
  const far = L(S, { w: 1, h: .3, z: -.125, y: -.08, col: '#4a2a22', trans: .6, ppm: 2600, draw: x => { P(x); escarp(x, -.5, .5, -.01, .03, 221); } });
  const R = mulberry(9);
  const broken = (x, c, b, w, h) => { tower(x, c, b, w, h, { vents: false }); cut(x, () => { poly(x, [[c - w, b + h * (.5 + R() * .3)], [c + w * .2, b + h * (.75 + R() * .2)], [c + w, b + h * (.4 + R() * .3)], [c + w, b + h * 2], [c - w, b + h * 2]]); }); };
  const ruin = L(S, { w: 1, h: .3, z: -.1, y: -.1, col: '#2e1610', trans: .15, ppm: 4400, draw: x => { P(x); band(x, -.5, .5, humps([[0, .02, .25]], .0)); for (let u = -.35; u < .36; u += .05) broken(x, u + R() * .02, .01, .02 + R() * .015, .04 + R() * .06); } });
  const stumps = L(S, { w: 1, h: .2, z: -.075, y: -.12, col: '#1e0d08', trans: .05, ppm: 4400, draw: x => { P(x); band(x, -.5, .5, () => .004, -.2); for (let u = -.45; u < .45; u += .04) { const h = .01 + R() * .03; poly(x, [[u - .003, .004], [u - .0025, .004 + h], [u + .002, .004 + h * .8], [u + .003, .004]]); } palm(x, .3, .004, .06, { lean: 1.3, seed: 4 }); } });
  const embers = [];
  for (let i = 0; i < 18; i++) { const g = glowDisc(S, .004 + R() * .005, '#ff7a3a'); g.position.set((R() - .5) * .8, -.1 + R() * .03, -.09 + R() * .02); g.userData.ph = R() * 10; embers.push(g); }
  const front = L(S, { w: 1, h: .2, z: -.03, y: -.17, col: '#080303', trans: .02, draw: x => { P(x); band(x, -.5, .5, humps([[-.4, .025, .12], [.35, .02, .15]], .01)); } });
  const cam = camTrack([[E.T0, [.08, .0, .5, .08, -.02, -.1]], [E.T1, [-.08, -.005, .54, -.08, -.02, -.1]]]);
  return {
    S, update(t) { embers.forEach(g => g.userData.set(.6 * (.5 + .5 * vnoise(t * 1.5 + g.userData.ph)))); cam(S, t); },
    post: () => POST(.56, 6, 8, .4),
    grade: () => ({ vig: .55, sat: .75 }),
  };
}

// —— D1: south of Najd at night: a lone rider in the hills; campfires gather one by one ——
export function dSouth(E) {
  const C = cues(E);
  const S = mk({ sky: [[0, '#06061a'], [1, '#2a2050']], stars: 600, light: [0, .0, -.13], lightR: .3, lightCol: '#b8b0ff', key: .8, keyCol: '#c8c0ff', amb: .25, ambCol: '#7a70b0', floor: .2, skyW: 1.6 });
  const far = L(S, { w: 1.6, h: .3, z: -.125, y: -.08, col: '#4a4282', trans: .75, ppm: 2400, draw: x => { P(x); escarp(x, -.8, .8, -.01, .045, 231); } });
  const hills = u => humps([[-.5, .03, .15], [-.1, .02, .12], [.3, .035, .18], [.65, .02, .12]], .0, .0006)(u);
  const mid = L(S, { w: 1.6, h: .25, z: -.09, y: -.11, col: '#3a3272', trans: .35, draw: x => { P(x); band(x, -.8, .8, hills); } });
  const fires = []; const R = mulberry(3);
  for (let i = 0; i < 9; i++) { const px = -.6 + i * .15 + R() * .04; const g = glowDisc(S, .016, '#ff9a4a'); g.position.set(px, hills(px) - .11 + .003, -.088); g.userData.k = i; fires.push(g); }
  const hr = mover(S, { w: .05, h: .05, z: -.0595, col: '#0a0818', trans: .02, ppm: 6000, draw: (x, p) => horse(x, 0, 0, .032, { pose: p, rider: true }) });
  const ridge = u => humps([[-.3, .02, .2], [.4, .015, .2]], .0)(u);
  const near = L(S, { w: 1.6, h: .25, z: -.06, y: -.14, col: '#120f2a', trans: .08, draw: x => { P(x); band(x, -.8, .8, ridge); } });
  const front = L(S, { w: 1.6, h: .2, z: -.02, y: -.17, col: '#04030c', trans: .02, draw: x => { P(x); band(x, -.8, .8, humps([[-.6, .02, .1], [.6, .02, .1]], .0)); } });
  const tGather = C.at('d03');
  const cam = camTrack([[E.T0, [-.3, -.03, .46, -.3, -.06, -.1]], [E.T1, [.3, -.025, .46, .3, -.06, -.1]]]);
  return {
    S, update(t) {
      const u = lerp(-.45, .45, seg(t, E.T0, E.T1));
      hr.set(u, ridge(u) - .14, t, 2.2);
      fires.forEach(g => { const k = ss(seg(t, tGather + g.userData.k * .7, tGather + g.userData.k * .7 + .6)); g.userData.set(1.4 * k * flick(t + g.userData.k)); });
      cam(S, t);
    },
    post: () => POST(.56, 6, 8, .4),
    grade: () => ({ vig: .5 }),
  };
}

// —— D2/D3: Riyadh: the walled town, Qasr al-Hukm lights; (split: rival lights flicker, the town darkens in halves) ——
export function dRiyadh(E) {
  const C = cues(E), split = !!E.split;
  const S = mk({ sky: [[0, '#0c0a24'], [.65, '#3a2c66'], [1, '#7a5a8a']], stars: 300, starMinY: .03, light: [0, .0, -.13], lightR: .24, lightCol: '#d8c8ff', key: .9, keyCol: '#d8d0ff', amb: .28, ambCol: '#8a80b8', floor: .22 });
  const far = L(S, { w: 1, h: .3, z: -.125, y: -.08, col: '#5a4a8a', trans: .75, ppm: 2600, draw: x => { P(x); escarp(x, -.5, .5, -.01, .03, 241); } });
  let winsL = [], winsR = [], winsQ = [];
  const city = L(S, { w: .9, h: .28, z: -.1, y: -.1, col: '#2e2558', trans: .3, ppm: 4400,
    draw: x => { P(x); band(x, -.45, .45, () => .0, -.2); x.fillRect(-.36, -.02, .72, .035); crenel(x, -.36, .36, .015, .0035); for (const c of [-.36, -.18, .18, .36]) tower(x, c, -.02, .02, .06);
      winsL = town(x, -.33, -.06, .015, { seed: 251, skip: .5, wall: false }); winsR = town(x, .06, .33, .015, { seed: 252, skip: .5, wall: false });
      // Qasr al-Hukm: the big block in the middle
      winsQ = house(x, 0, .015, .1, .06, { seed: 253, rows: 3, cols: 7, skip: .15 }); tower(x, -.055, .015, .018, .085, { band: true }); tower(x, .055, .015, .018, .085, { band: true });
      windowsHoles(x, [...winsL, ...winsR, ...winsQ]); } });
  const mkGlow = wins => glowSheet(S, wins, { w: .9, h: .28, z: -.0995, y: -.1, off: '#120e26' });
  const gL = mkGlow(winsL), gR = mkGlow(winsR), gQ = mkGlow(winsQ);
  const pal = L(S, { w: 1, h: .2, z: -.07, y: -.12, col: '#15102e', trans: .08, ppm: 4400, draw: x => { P(x); band(x, -.5, .5, () => .002, -.2); palms(x, -.5, -.25, .002, .06, { seed: 255 }); palms(x, .26, .5, .002, .06, { seed: 256 }); } });
  const front = L(S, { w: 1, h: .2, z: -.025, y: -.17, col: '#05040e', trans: .02, draw: x => { P(x); band(x, -.5, .5, humps([[-.4, .02, .12], [.4, .02, .12]], .0)); } });
  const tOn = split ? E.T0 : C.word('d04', 'الرياض');
  const tSplit = split ? C.at('d07') : 1e9;
  const cam = camTrack([[E.T0, [0, .005, .56, 0, -.02, -.1]], [E.T1, [0, .0, .47, 0, -.015, -.1]]]);
  return {
    S, update(t) {
      const on = split ? 1 : ss(seg(t, tOn, tOn + 3));
      glowOn(gQ, (split ? 1 : ss(seg(t, C.word('d05', 'قصر'), C.word('d05', 'قصر') + 1.2))) * flick(t));
      const s = ss(seg(t, tSplit, tSplit + 4));
      glowOn(gL, on * (1 - s * .7 * (.5 + .5 * Math.sin(t * 2.1))) * flick(t + 1));
      glowOn(gR, on * (1 - s * .7 * (.5 + .5 * Math.sin(t * 2.1 + 3))) * flick(t + 2));
      cam(S, t);
    },
    post: () => POST(.54, 6, 8, .38),
    grade: () => ({ vig: .45 }),
  };
}

// —— D4: Ha'il in the north: the granite mountains of Aja and a fort; its lights grow year after year ——
export function dHail(E) {
  const S = mk({ sky: [[0, '#0a0a20'], [1, '#3a3060']], stars: 400, light: [0, .0, -.13], lightR: .25, lightCol: '#c8c0ff', key: .9, amb: .26, ambCol: '#7a72a8', floor: .2 });
  const mtn = L(S, { w: 1, h: .3, z: -.12, y: -.06, col: '#4e4680', trans: .65, ppm: 2800, draw: x => { P(x); crags(x, -.5, .5, -.01, .09, 261, { w: .06 }); } });
  let wins = [];
  const fort = L(S, { w: .7, h: .25, z: -.095, y: -.1, col: '#272050', trans: .3, ppm: 4400, draw: x => { P(x); band(x, -.35, .35, () => .0, -.2); wins = town(x, -.22, .22, .0, { seed: 263, skip: .55, scale: 1.1 }); tower(x, .0, .0, .025, .08, { band: true }); windowsHoles(x, wins); }, glowDraw: x => windowsGlow(x, wins), glow: 2.2, glowCol: '#ffc46a' });
  const front = L(S, { w: 1, h: .2, z: -.03, y: -.16, col: '#06051a', trans: .02, draw: x => { P(x); band(x, -.5, .5, humps([[-.3, .025, .2], [.35, .02, .15]], .0)); } });
  const cam = camTrack([[E.T0, [0, .0, .5, 0, -.01, -.1]], [E.T1, [0, -.005, .42, 0, -.015, -.1]]]);
  return { S, update(t) { glowOn(fort, ss(seg(t, E.T0, E.T1 - 1)) * flick(t)); cam(S, t); }, post: () => POST(.5, 6, 8, .38), grade: () => ({ vig: .5 }) };
}

// —— D5: the family leaves Riyadh by night; behind them the windows go out one by one; a child on a camel ——
export function dLeave(E) {
  const C = cues(E);
  const S = mk({ sky: [[0, '#070618'], [1, '#2a2048']], stars: 500, light: [.1, .0, -.13], lightR: .25, lightCol: '#c0b8f0', key: .8, amb: .25, ambCol: '#7a70a8', floor: .2, skyW: 1.4 });
  const far = L(S, { w: 1.4, h: .3, z: -.125, y: -.085, col: '#463e78', trans: .7, ppm: 2400, draw: x => { P(x); escarp(x, -.7, .7, -.01, .03, 271); } });
  let wins = [];
  const city = L(S, { w: .6, h: .25, z: -.105, x: .28, y: -.1, col: '#241e4a', trans: .3, ppm: 4000, draw: x => { P(x); band(x, -.3, .3, () => .0, -.2); wins = town(x, -.25, .25, .0, { seed: 281, skip: .45 }); windowsHoles(x, wins); } });
  const lamps = wins.map(w => glowSheet(S, [w], { w: .6, h: .25, z: -.1045, x: .28, y: -.1, off: '#120e26', ppm: 2000 }));
  const road = u => .002 * Math.sin(u * 6);
  const fam = [0, 1, 2, 3, 4].map(k => mover(S, { w: .035, h: .035, z: -.0695, col: '#0c0a1e', trans: .03, ppm: 6000, draw: (x, p) => camel(x, 0, 0, .014, { pose: (p + k) % 2, load: k > 1, rider: k < 2, flip: true }) }));
  const mid = L(S, { w: 1.4, h: .2, z: -.07, y: -.13, col: '#1a1636', trans: .08, draw: x => { P(x); band(x, -.7, .7, road, -.2); } });
  const front = L(S, { w: 1.4, h: .2, z: -.025, y: -.17, col: '#040310', trans: .02, draw: x => { P(x); band(x, -.7, .7, humps([[-.5, .02, .12], [.55, .02, .12]], .0)); } });
  const tOut = C.at('d09'), tEnd = C.end('d09');
  const cam = camTrack([[E.T0, [.15, -.03, .46, .15, -.06, -.1]], [E.T1, [-.15, -.03, .46, -.15, -.06, -.1]]]);
  return {
    S, update(t) {
      const u = lerp(.05, -.45, seg(t, tOut - 2, E.T1));
      fam.forEach((c, k) => { const px = u + k * .032; c.set(px, road(px) - .13, t + k * .3, 1.4); });
      lamps.forEach((m, i) => { const tt = lerp(tOut, tEnd + 2, (i + .5) / lamps.length); glowOn(m, (1 - ss(seg(t, tt, tt + .5))) * flick(t + i)); });
      cam(S, t);
    },
    post: () => POST(.56, 6, 8, .38),
    grade: () => ({ vig: .5 }),
  };
}
