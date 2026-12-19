// Chapter 5: Kuwait, the ride, the letter at Yabrin, the night before Riyadh, the Masmak at dawn (1902).
import { mk, L, mover, camTrack, glowDisc, plaque, POST, cues, glowOn, transK, clamp, lerp, seg, ss, eio, eo, mulberry, moon, setMoon, vnoise } from './common.js';
import { PAPER, band, humps, escarp, crenel, tower, house, town, palm, palms, camel, horse, rider, seated, dallah, dhow, masmak, windowsHoles, windowsGlow, crescent, poly, cut } from './motifs.js';

const P = x => { x.fillStyle = PAPER; };
const flick = t => 1 + .06 * Math.sin(7.3 * t) * Math.sin(3.1 * t);

// —— E1: Kuwait by the sea at sunset: dhows, mud houses on the shore, a young man watching ——
export function eKuwait(E) {
  const S = mk({ sky: [[0, '#2c4a66'], [.55, '#d89a78'], [1, '#f6c48a']], light: [-.05, -.02, -.13], lightR: .22, lightCol: '#ffcf98', key: 1.2, keyCol: '#ffe2c0', amb: .38, ambCol: '#b09aa0', floor: .3, skyW: 1.4 });
  const sun = moon({ r: .02, x: -.08, y: -.02, z: -.146, gain: 1.5, core: '#fff3d6', mid: '#ffd590', edge: '#ffb060', haloCol: '#ffb070', haloGain: .6 }); S.add(sun);
  const seaF = L(S, { w: 1.4, h: .2, z: -.12, y: -.12, col: '#5d8c94', trans: .7, ppm: 2400, draw: x => { P(x); band(x, -.7, .7, () => .02, -.2); cut(x, () => { x.lineWidth = .0006; for (let k = 0; k < 8; k++) { x.beginPath(); for (let u = -.7; u < .7; u += .004) x.lineTo(u, .016 - k * .006 + .0012 * Math.sin(u * 80 + k * 2)); x.stroke(); } }); } });
  const boats = [[-.3, .018, 1], [.05, .02, 0], [.32, .016, 1]].map(([px, s, sail2], k) => L(S, { w: .06, h: .05, z: -.11, x: px, y: -.1, col: '#2a3a4a', trans: .1, ppm: 5000, draw: x => { P(x); dhow(x, 0, 0, s * 1.5, { sail2, flip: k === 1 }); } }));
  const seaN = L(S, { w: 1.4, h: .2, z: -.095, y: -.13, col: '#3d6b78', trans: .45, ppm: 3000, draw: x => { P(x); band(x, -.7, .7, u => .016 + .002 * Math.sin(u * 30), -.2); } });
  let wins = [];
  const shore = L(S, { w: 1.4, h: .25, z: -.07, y: -.14, col: '#1f3640', trans: .1, ppm: 4400, draw: x => { P(x); band(x, -.7, .7, () => .01, -.2); wins = town(x, .12, .62, .01, { seed: 301, skip: .55, wall: false, towers: .05 }); windowsHoles(x, wins); }, glowDraw: x => windowsGlow(x, wins), glow: 1.8, glowCol: '#ffc46a' });
  const boy = L(S, { w: .03, h: .05, z: -.05, x: -.08, y: -.13, col: '#0a1418', trans: .02, ppm: 6000, draw: x => { P(x); rider(x, 0, 0, .032); } });
  const front = L(S, { w: 1.4, h: .2, z: -.025, y: -.17, col: '#081014', trans: .02, draw: x => { P(x); band(x, -.7, .7, humps([[-.5, .02, .12], [.5, .02, .12]], .0)); } });
  const cam = camTrack([[E.T0, [.15, .0, .5, .15, -.03, -.1]], [E.T1, [-.08, .0, .4, -.08, -.04, -.1]]]);
  return {
    S, update(t) {
      boats.forEach((b, k) => { b.position.x += 0; b.position.y = -.1 + .0012 * Math.sin(t * 1.1 + k); b.rotation.z = .02 * Math.sin(t * .9 + k); });
      sun.position.y = lerp(-.015, -.04, seg(t, E.T0, E.T1));
      glowOn(shore, ss(seg(t, E.T0 + 4, E.T1)));
      cam(S, t);
    },
    post: () => POST(.5, 6, 8, .32),
    grade: () => ({ vig: .4 }),
  };
}

// —— E2: riders in the desert night under a thin moon (travelling alongside; near dunes rush past) ——
export function eRide(E) {
  const S = mk({ sky: [[0, '#050718'], [1, '#22284e']], stars: 700, light: [0, .0, -.13], lightR: .3, lightCol: '#b8c4f0', key: .8, amb: .24, ambCol: '#7a84b8', floor: .2, skyW: 1.2 });
  const cr = L(S, { w: .04, h: .04, z: -.145, x: .15, y: .09, col: '#fff0c8', k: 2.5, trans: 1, shadow: false, recv: false, ppm: 6000, draw: x => { P(x); crescent(x, 0, 0, .012); } });
  const far = L(S, { w: 3, h: .3, z: -.125, y: -.08, col: '#3e4a7c', trans: .7, ppm: 1600, draw: x => { P(x); band(x, -1.5, 1.5, humps([[-1, .03, .3], [-.3, .025, .25], [.4, .035, .3], [1.1, .03, .25]], .0)); } });
  const mid = L(S, { w: 3, h: .25, z: -.09, y: -.11, col: '#1e2448', trans: .2, ppm: 2400, draw: x => { P(x); band(x, -1.5, 1.5, humps([[-1.2, .02, .15], [-.6, .025, .2], [.1, .02, .2], [.8, .03, .2], [1.3, .02, .15]], .0)); } });
  const riders = [0, 1, 2, 3, 4, 5].map(k => mover(S, { w: .05, h: .05, z: -.064, col: '#090b1c', trans: .02, ppm: 6000, draw: (x, p) => k % 2 ? camel(x, 0, 0, .017, { pose: p, rider: true }) : horse(x, 0, 0, .022, { pose: p, rider: true, spear: k === 0 }) }));
  const ground = L(S, { w: .9, h: .2, z: -.066, y: -.202, col: '#141834', trans: .05, draw: x => { P(x); band(x, -.45, .45, () => .09, -.2); } });
  const front = L(S, { w: 4, h: .2, z: -.025, y: -.2, col: '#03040c', trans: .02, ppm: 2400, draw: x => { P(x); band(x, -2, 2, humps([[-1.6, .03, .08], [-1, .025, .1], [-.4, .035, .08], [.3, .03, .1], [.9, .035, .08], [1.6, .03, .1]], .0)); } });
  const cam = camTrack([[E.T0, [0, -.05, .44, 0, -.08, -.1]], [E.T1, [0, -.045, .42, 0, -.075, -.1]]]);
  return {
    S, update(t) {
      const lt = t - E.T0;
      far.position.x = .2 - lt * .003; mid.position.x = .4 - lt * .012; front.position.x = 1.2 - lt * .05;
      riders.forEach((r, k) => r.set(-.12 + k * .05 + .004 * Math.sin(t * .7 + k), -.112, t + k * .17, 3));
      cam(S, t);
    },
    post: () => POST(.53, 6, 8, .38),
    grade: () => ({ vig: .5 }),
  };
}

// —— E3: Yabrin: a campfire, men seated; the letter; some riders turn back; the Ramadan crescent ——
export function eLetter(E) {
  const C = cues(E);
  const S = mk({ sky: [[0, '#050616'], [1, '#1e2040']], stars: 650, light: [0, -.03, -.13], lightR: .12, lightCol: '#ffb070', key: .6, amb: .2, ambCol: '#6a6a90', floor: .12, skyW: 1.2 });
  const cr = L(S, { w: .04, h: .04, z: -.145, x: -.14, y: .1, col: '#fff0c8', k: 2.5, trans: 1, shadow: false, recv: false, ppm: 6000, draw: x => { P(x); crescent(x, 0, 0, .008, .7, -.9); } });
  const far = L(S, { w: 1.2, h: .3, z: -.125, y: -.085, col: '#3a3a6a', trans: .7, ppm: 2400, draw: x => { P(x); band(x, -.6, .6, humps([[-.3, .02, .2], [.3, .03, .25]], .0)); palms(x, -.55, -.3, .01, .035, { seed: 7, gap: .03 }); } });
  const men = L(S, { w: .3, h: .06, z: -.08, y: -.13, col: '#0c0a14', trans: .02, ppm: 6000, draw: x => { P(x); for (const [px, f] of [[-.09, 0], [-.055, 0], [-.02, 0], [.05, 1], [.085, 1], [.12, 1]]) seated(x, px, 0, .03, { flip: !!f }); dallah(x, .02, 0, .009); } });
  const fire = glowDisc(S, .03, '#ff9a4a'); fire.position.set(.015, -.125, -.078);
  const lead = L(S, { w: .03, h: .06, z: -.079, x: -.13, y: -.13, col: '#0a0810', trans: .02, ppm: 6000, draw: x => { P(x); rider(x, 0, 0, .042); x.fillRect(.008, .028, .012, .008); } });
  const back = [0, 1, 2].map(k => mover(S, { w: .05, h: .05, z: -.1, col: '#14142a', trans: .1, ppm: 5000, draw: (x, p) => camel(x, 0, 0, .014, { pose: p, rider: true, flip: true }) }));
  const ground = L(S, { w: 1.2, h: .2, z: -.07, y: -.23, col: '#100e20', trans: .05, draw: x => { P(x); band(x, -.6, .6, () => .1, -.2); } });
  const front = L(S, { w: 1.2, h: .2, z: -.02, y: -.18, col: '#030208', trans: .02, draw: x => { P(x); band(x, -.6, .6, humps([[-.45, .02, .1], [.45, .02, .1]], .0)); } });
  const tChoice = C.word('e07', 'يرجع', 1), tRet = C.at('e08');
  const cam = camTrack([[E.T0, [0, -.07, .36, 0, -.1, -.09]], [tChoice, [0, -.06, .4, 0, -.09, -.09]], [E.T1, [.0, -.05, .46, .0, -.08, -.09]]]);
  return {
    S, update(t) {
      fire.userData.set(1.1 * (.85 + .15 * vnoise(t * 6)));
      const k = seg(t, tChoice, tRet + 3);
      back.forEach((r, i) => r.set(lerp(-.2 - i * .03, -.55 - i * .03, k), -.115, t + i * .2, 1.4, k > 0 && k < 1 ? 1 : 0));
      cam(S, t);
    },
    post: () => POST(.47, 6, 8, .4),
    grade: () => ({ vig: .55 }),
  };
}

// —— E4: the approach: riders cross the last ridge; Riyadh asleep on the horizon, a few lamps ——
export function eApproach(E) {
  const S = mk({ sky: [[0, '#04051a'], [1, '#1c2244']], stars: 650, light: [0, .0, -.13], lightR: .26, lightCol: '#b0bcf0', key: .7, amb: .22, ambCol: '#7a84b0', floor: .2 });
  let wins = [];
  const city = L(S, { w: 1, h: .25, z: -.12, y: -.08, col: '#2c3466', trans: .55, ppm: 3000, draw: x => { P(x); band(x, -.5, .5, () => .0, -.2); wins = town(x, -.3, .2, .0, { seed: 331, skip: .85, scale: .8 }); masmak(x, .05, .0, .07); windowsHoles(x, wins); }, glowDraw: x => windowsGlow(x, wins), glow: 1.5, glowCol: '#ffb860' });
  const pal = L(S, { w: 1, h: .2, z: -.1, y: -.09, col: '#2c3462', trans: .3, ppm: 3600, draw: x => { P(x); band(x, -.5, .5, () => .0, -.2); palms(x, -.5, .5, .0, .03, { seed: 333, gap: .03 }); } });
  const ridge = u => humps([[-.1, .03, .3]], .0)(u);
  const riders = [0, 1, 2, 3].map(k => mover(S, { w: .05, h: .05, z: -.05, col: '#020206', trans: .02, ppm: 6000, draw: (x, p) => horse(x, 0, 0, .03, { pose: p, rider: true, flip: true }) }));
  const front = L(S, { w: 1, h: .25, z: -.051, y: -.16, col: '#05060f', trans: .02, draw: x => { P(x); band(x, -.5, .5, ridge); } });
  const cam = camTrack([[E.T0, [0, -.04, .48, 0, -.07, -.1]], [E.T1, [-.03, -.04, .42, -.03, -.08, -.1]]]);
  return {
    S, update(t) {
      const u = lerp(.35, -.05, seg(t, E.T0, E.T1));
      riders.forEach((r, k) => { const px = u + k * .045; r.set(px, ridge(px) - .16 - .001, t + k * .2, 1.6); });
      glowOn(city, .5 * flick(t));
      cam(S, t);
    },
    post: () => POST(.53, 6, 8, .4),
    grade: () => ({ vig: .5 }),
  };
}

// —— E5/E6: the Masmak: night wait → dawn → the gate opens (light spills out) → the spear point in the door ——
export function eMasmak(E) {
  const C = cues(E), phase = E.phase || 'night';
  const S = mk({ sky: [[0, '#04061a'], [.6, '#1e2448'], [1, '#3a3a5a']], stars: 500, starMinY: .02, light: [0, .0, -.13], lightR: .22, lightCol: '#b8c0e8', key: .8, amb: .22, ambCol: '#7a80a8', floor: .2 });
  const dawnSky = L(S, { w: 1.1, h: .6, z: -.149, y: .05, col: '#e89a6a', trans: 1, k: 1.2, shadow: false, recv: false, ppm: 900, draw: x => { const g = x.createLinearGradient(0, -.3, 0, .3); g.addColorStop(0, 'rgba(154,154,154,1)'); g.addColorStop(.6, 'rgba(154,154,154,.3)'); g.addColorStop(1, 'rgba(154,154,154,0)'); x.fillStyle = g; x.fillRect(-.55, -.3, 1.1, .6); } });
  dawnSky.material.transparent = true; dawnSky.material.alphaTest = .001;
  const far = L(S, { w: 1, h: .3, z: -.125, y: -.09, col: '#2a2e58', trans: .6, ppm: 2600, draw: x => { P(x); town(x, -.5, .5, .0, { seed: 341, skip: 1, wall: false, scale: .8 }); } });
  let M;
  const fort = L(S, { w: .5, h: .3, z: -.09, y: -.11, col: '#1e1e3e', trans: .15, ppm: 5200, draw: x => { P(x); band(x, -.25, .25, () => .0, -.2); M = masmak(x, .02, .0, .3); windowsHoles(x, M.wins); }, glowDraw: x => windowsGlow(x, M.wins), glow: 1.4, glowCol: '#ffb860' });
  // the gate: two door leaves behind the arched opening; they swing (scale on x) to show the warm courtyard
  const [gx, gy, gw, gh] = M.gate;
  const court = L(S, { w: gw * 1.1, h: gh * 1.2, z: -.092, x: gx, y: -.11 + gh * .5, col: '#ffcf8a', trans: .95, ppm: 4000, draw: x => { P(x); x.fillRect(-gw * .55, -gh * .6, gw * 1.1, gh * 1.2); } });
  const leafL = L(S, { w: gw / 2, h: gh, z: -.0905, x: gx - gw / 2, y: -.11 + gh / 2, ax: -gw / 4, ay: 0, col: '#3a2418', trans: .05, ppm: 6000, draw: x => { P(x); x.fillRect(-gw / 4, -gh / 2, gw / 2, gh); cut(x, () => { x.lineWidth = gw * .01; for (let k = 1; k < 6; k++) { x.beginPath(); x.moveTo(-gw / 4, -gh / 2 + k * gh / 6); x.lineTo(gw / 4, -gh / 2 + k * gh / 6); x.stroke(); } }); } });
  const leafR = L(S, { w: gw / 2, h: gh, z: -.0905, x: gx + gw / 2, y: -.11 + gh / 2, ax: gw / 4, ay: 0, col: '#3a2418', trans: .05, ppm: 6000, draw: x => { P(x); x.fillRect(-gw / 4, -gh / 2, gw / 2, gh); x.fillRect(-gw * .2, -gh * .1, gw * .03, gh * .3); } });
  leafL.position.set(gx - gw / 2, -.11 + gh / 2, -.0905); leafR.position.set(gx + gw / 2, -.11 + gh / 2, -.0905);
  const house1 = L(S, { w: .3, h: .2, z: -.06, x: -.26, y: -.14, col: '#0e0e22', trans: .05, ppm: 5000, draw: x => { P(x); house(x, 0, -.1, .22, .16, { seed: 351, skip: 1, vents: true }); } });
  const men = L(S, { w: .2, h: .05, z: -.058, x: -.2, y: -.146, col: '#06060f', trans: .02, ppm: 6000, draw: x => { P(x); for (const px of [-.05, -.02, .01, .04]) rider(x, px, 0, .03 + (px * 1000 % 3) * .001); } });
  const front = L(S, { w: 1, h: .2, z: -.025, y: -.17, col: '#03030a', trans: .02, draw: x => { P(x); band(x, -.5, .5, humps([[.4, .02, .12]], .0)); palm(x, .38, .02, .15, { seed: 3, lean: -.08 }); } });
  const sunG = glowDisc(S, .12, '#ffb070'); sunG.position.set(.3, -.08, -.148);
  let tDawn, tOpen, cam;
  if (phase === 'night') { tDawn = C.at('e12c') + 2; tOpen = 1e9; cam = camTrack([[E.T0, [-.1, .0, .5, -.1, -.03, -.1]], [E.T1, [-.02, .0, .44, -.02, -.025, -.1]]]); }
  else { tDawn = E.T0 - 30; tOpen = C.word('e13', 'انفتح'); cam = camTrack([[E.T0, [-.02, .0, .44, -.02, -.025, -.1]], [tOpen, [-.015, .0, .36, -.015, -.035, -.1]], [E.T1, [-.01, .0, .32, -.01, -.04, -.1]]]); }
  return {
    S, update(t) {
      const d = ss(seg(t, tDawn, tDawn + 14));
      transK(dawnSky, d); dawnSky.material.opacity = d; S.sky.material.color.setScalar(1 + .2 * d);
      S.U.uLightCol.value.setRGB(lerp(.72, 1, d), lerp(.75, .82, d), lerp(.91, .62, d)); S.key.intensity = .8 + .8 * d;
      sunG.userData.set(.9 * d);
      const o = eo(seg(t, tOpen, tOpen + 1.6));
      leafL.scale.x = Math.max(.08, 1 - o * .9); leafR.scale.x = Math.max(.08, 1 - o * .9);
      transK(court, .95 * (.3 + .7 * o)); glowOn(fort, (1 - d * .7) * flick(t));
      cam(S, t, phase === 'gate' && t > tOpen && t < tOpen + 2 ? { hand: .0016, handF: 2 } : {});
    },
    post: () => POST(phase === 'night' ? .54 : .45, 6, 8, .38),
    grade: () => ({ vig: .5 }),
  };
}

// —— E6b: the spear point: a close look at the door's wooden boards and the iron point stuck in them ——
export function eSpear(E) {
  const S = mk({ bg: '#0a0604', light: [.02, .02, -.12], lightR: .12, lightCol: '#ffd09a', key: 1.4, keyCol: '#ffe0c0', amb: .3, ambCol: '#9a8070', floor: .2 });
  const door = L(S, { w: .5, h: .32, z: -.1, col: '#5a3a22', trans: .2, ppm: 3000, draw: x => { P(x); x.fillRect(-.25, -.16, .5, .32); cut(x, () => { x.lineWidth = .0005; for (let k = -6; k <= 6; k++) { x.beginPath(); x.moveTo(k * .04, -.16); x.lineTo(k * .04 + .001, .16); x.stroke(); } }); } });
  const nails = L(S, { w: .5, h: .32, z: -.098, col: '#2a1a10', trans: .05, ppm: 3000, draw: x => { P(x); for (const yy of [-.1, 0, .1]) { x.fillRect(-.25, yy - .006, .5, .012); for (let k = -11; k <= 11; k += 2) { x.beginPath(); x.arc(k * .02, yy, .0028, 0, Math.PI * 2); x.fill(); } } } });
  const spear = L(S, { w: .1, h: .03, z: -.09, x: .02, y: .02, ax: -.04, ay: 0, col: '#1a1410', trans: .02, ppm: 6000, draw: x => { P(x); poly(x, [[-.05, 0], [-.025, .007], [.0, .002], [.04, .0015], [.04, -.0015], [.0, -.002], [-.025, -.007]]); } });
  spear.rotation.z = -.35;
  const cam = camTrack([[E.T0, [.0, .0, .32, .0, .0, -.1]], [E.T1, [.015, .01, .22, .02, .015, -.1]]]);
  return { S, update(t) { cam(S, t); }, post: () => POST(.35, 5, 7, .3), grade: () => ({ vig: .55 }) };
}

// —— E7: sunrise over Riyadh; the date strip «15 يناير 1902» ——
export function eSunrise(E) {
  const C = cues(E);
  const S = mk({ sky: [[0, '#6a7aa8'], [.55, '#f0a870'], [1, '#ffd49a']], light: [.12, -.02, -.13], lightR: .25, lightCol: '#ffd8a0', key: 1.5, keyCol: '#ffe8cc', amb: .4, ambCol: '#c8a890', floor: .3 });
  const sun = moon({ r: .022, x: .12, y: -.03, z: -.146, gain: 1.6, core: '#fff6d6', mid: '#ffe09a', edge: '#ffbf70', haloCol: '#ffc070', haloGain: .7 }); S.add(sun);
  let M;
  const city = L(S, { w: 1, h: .3, z: -.1, y: -.1, col: '#7a4a32', trans: .35, ppm: 4400, draw: x => { P(x); band(x, -.5, .5, () => .0, -.2); town(x, -.45, -.14, .0, { seed: 361, skip: .6 }); town(x, .16, .45, .0, { seed: 362, skip: .6 }); M = masmak(x, .01, .0, .26); } });
  const pal = L(S, { w: 1.1, h: .2, z: -.07, y: -.12, col: '#3a1e12', trans: .1, ppm: 4400, draw: x => { P(x); band(x, -.55, .55, () => .002, -.2); palms(x, -.55, -.2, .002, .07, { seed: 363 }); palms(x, .22, .55, .002, .07, { seed: 364 }); } });
  const front = L(S, { w: 1.1, h: .2, z: -.025, y: -.17, col: '#1a0c06', trans: .02, draw: x => { P(x); band(x, -.55, .55, humps([[-.45, .02, .1], [.45, .02, .1]], .0)); } });
  const strip = plaque(S, { w: .2, h: .055, z: -.05, x: 0, y: .09, lines: [{ s: '15 يناير 1902', y: .006, size: .02, font: 'Kufi' }, { s: '5 شوال 1319هـ', y: -.017, size: .011, font: 'Cairo', ink: '#5a3a1e' }] });
  const tDate = C.word('e15', 'يناير');
  const cam = camTrack([[E.T0, [0, -.01, .44, 0, -.02, -.1]], [E.T1, [0, .01, .54, 0, .0, -.1]]]);
  return {
    S, update(t) {
      sun.position.y = lerp(-.04, .03, seg(t, E.T0, E.T1));
      strip.set(eo(seg(t, tDate - .3, tDate + .8)) * (1 - ss(seg(t, E.T1 - 1.2, E.T1 - .3))));
      cam(S, t);
    },
    post: () => POST(.5, 6, 8, .3),
    grade: () => ({ vig: .35, gain: [1.05, 1, .92], lift: [.012, .006, 0] }),
  };
}
