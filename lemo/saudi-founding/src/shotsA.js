// Prologue, chapter 1 (Diriyah 1727) and chapter 2 (the expansion), plus the chapter card used by every chapter.
import { glowSheet, mk, L, mover, camTrack, glowDisc, plaque, POST, cues, glowOn, transK, clamp, lerp, seg, ss, eio, eo, mulberry, moon, setMoon } from './common.js';
import { PAPER, band, humps, escarp, crags, crenel, tower, house, town, palm, palms, camel, horse, rider, seated, dallah, windowsHoles, windowsGlow, stars, crescent, poly, cut } from './motifs.js';
import { text as ptext } from './paper.js';

const P = x => { x.fillStyle = PAPER; };
const lights = (wins, col = '#fff') => x => windowsGlow(x, wins, col);
// —— chapter card: a cream paper plaque with the chapter's title and date, over a dim motif of the chapter ——
export function card(E) {
  const { title, sub, ladder = ['#120d08', '#3a2a1a', '#1a120b'], motif } = E;
  const S = mk({ sky: [[0, ladder[0]], [1, ladder[1]]], light: [0, -.01, -.12], lightR: .13, lightCol: '#ffd39a', key: 1.1, amb: .25, floor: .12 });
  const far = L(S, { w: .9, h: .3, z: -.11, y: -.06, col: ladder[1], trans: .7, k: .8, draw: x => { P(x); (motif || ((x) => escarp(x, -.45, .45, -.02, .05, 11)))(x); } });
  const fr = L(S, { w: .9, h: .2, z: -.04, y: -.12, col: ladder[2], trans: .05, draw: x => { P(x); band(x, -.45, .45, humps([[-.25, .02, .12], [.2, .03, .15]], .02), -.2); } });
  const pl = plaque(S, { w: .32, h: .09, z: -.07, x: 0, y: .02, lines: [{ s: title, y: .01, size: .027, font: 'Kufi' }, { s: sub, y: -.024, size: .014, font: 'Cairo', ink: '#5a3a1e' }] });
  const cam = camTrack([[E.T0, [0, .0, .5, 0, .0, -.08]], [E.T1, [0, .004, .44, 0, .005, -.08]]]);
  return {
    S, update(t) {
      const lt = t - E.T0;
      pl.set(eo(seg(lt, .5, 1.6)));
      S.U.uLit.value = .4 + .6 * ss(seg(lt, 0, 1.2));
      cam(S, t);
    },
    post: () => POST(.5, 6, 7, .25),
    grade: t => ({ expo: .95, vig: .5 }),
  };
}

// —— P1: the lamp turns on: a desert night in Najd, a lone caravan on the dunes ——
export function pNight(E) {
  const S = mk({ sky: [[0, '#050a1e'], [.7, '#14214a'], [1, '#263463']], stars: 420, starMinY: -.06, light: [.1, .0, -.13], lightR: .2, lightCol: '#b9c9f2', key: .9, keyCol: '#c8d4ff', amb: .28, ambCol: '#8696c8', floor: .2, skyW: 1.2 });
  const mn = moon({ r: .011, x: .17, y: .1, z: -.145, gain: 1.8 }); S.add(mn);
  const far = L(S, { w: 1.2, h: .3, z: -.125, y: -.07, col: '#6273a8', trans: .85, ppm: 2600, draw: x => { P(x); band(x, -.6, .6, humps([[-.4, .03, .15], [-.1, .045, .2], [.25, .03, .12], [.48, .04, .14]], .0)); } });
  const mid = L(S, { w: 1.1, h: .3, z: -.09, y: -.09, col: '#3a4878', trans: .45, ppm: 3200, draw: x => { P(x); band(x, -.55, .55, humps([[-.3, .035, .18], [.05, .02, .2], [.35, .04, .16]], .0, .0008)); } });
  const ridge = u => humps([[-.3, .035, .18], [.05, .02, .2], [.35, .04, .16]], .0, .0008)(u) - .09 - .0015;
  const car = [0, 1, 2, 3].map(k => mover(S, { w: .03, h: .03, z: -.0895, ax: 0, ay: 0, col: '#141a33', trans: .05, ppm: 6000, draw: (x, p) => camel(x, 0, 0, .012, { pose: (p + k) % 2, load: k > 0, rider: k === 0 }) }));
  const near = L(S, { w: 1, h: .25, z: -.05, y: -.12, col: '#171e3c', trans: .12, draw: x => { P(x); band(x, -.5, .5, humps([[-.35, .03, .1], [.2, .02, .18]], 0, .0006)); } });
  const front = L(S, { w: 1, h: .2, z: -.015, y: -.14, col: '#060915', trans: .02, draw: x => { P(x); band(x, -.5, .5, humps([[-.42, .02, .08], [.38, .028, .1]], -.01)); } });
  const cam = camTrack([[E.T0, [0, .02, .58, 0, .0, -.09]], [E.T1, [-.02, .01, .48, -.02, -.005, -.09]]]);
  return {
    S, update(t) {
      const lt = t - E.T0;
      // the lamp switches on: the source, then each layer from the back, then the moon
      S.U.uLit.value = ss(seg(lt, .3, 1.6));
      transK(far, .85 * ss(seg(lt, .5, 1.8))); transK(mid, .45 * ss(seg(lt, .9, 2.2))); transK(near, .12 * ss(seg(lt, 1.2, 2.6)));
      S.sky.material.color.setScalar(ss(seg(lt, 0, 1.4)));
      setMoon(mn, ss(seg(lt, 1.4, 3)));
      const u = lerp(.3, -.2, seg(t, E.T0 + 1, E.T1));
      car.forEach((c, k) => { const px = u + k * .035; c.set(px, ridge(px), t + k * .3, 1.6); });
      cam(S, t);
    },
    post: () => POST(.56, 7, 8, .35),
    grade: () => ({ vig: .45 }),
  };
}

// —— P2: scattered towns, each behind its own wall, dark desert between; a caravan with one lantern ——
export function pTowns(E) {
  const S = mk({ sky: [[0, '#070d26'], [.7, '#24326a'], [1, '#4a5a90']], stars: 520, starMinY: -.02, light: [0, .0, -.13], lightR: .3, lightCol: '#b9c9f2', key: 1.0, keyCol: '#c8d4ff', amb: .26, ambCol: '#8696c8', floor: .25, skyW: 1.9 });
  const far = L(S, { w: 1.9, h: .3, z: -.125, y: -.085, col: '#4d5f94', trans: .8, ppm: 2400, draw: x => { P(x); escarp(x, -.95, .95, -.01, .04, 21); } });
  const T = [[-.6, .03], [-.22, .02], [.18, .035], [.56, .025]];
  const winsAll = [];
  const hill = humps(T.map(([c, h]) => [c, h, .07]), .0);
  const towns = L(S, { w: 1.7, h: .24, z: -.095, y: -.1, col: '#25305c', trans: .3, ppm: 3600,
    draw: x => { P(x); band(x, -.85, .85, hill); T.forEach(([c, h], i) => winsAll.push(...town(x, c - .07, c + .07, hill(c) - .004, { seed: 7 + i, scale: 1.5, skip: .7, wallH: .014 }))); windowsHoles(x, winsAll); },
    glowDraw: x => windowsGlow(x, winsAll), glow: 2.4, glowCol: '#ffc46a' });
  const dhill = humps([[-.62, .012, .12], [-.05, .018, .2], [.45, .014, .15]], .0, .0006);
  const dark = L(S, { w: 1.8, h: .25, z: -.06, y: -.13, col: '#161d3a', trans: .1, draw: x => { P(x); band(x, -.9, .9, dhill); } });
  const car = [0, 1, 2].map(k => mover(S, { w: .03, h: .03, z: -.0605, col: '#0e1226', trans: .05, ppm: 6000, draw: (x, p) => camel(x, 0, 0, .012, { pose: (p + k) % 2, load: k > 0, rider: k === 0, flip: true }) }));
  const lant = glowDisc(S, .006, '#ffb860');
  const front = L(S, { w: 1.9, h: .2, z: -.015, y: -.155, col: '#05070f', trans: .02, draw: x => { P(x); band(x, -.95, .95, humps([[-.7, .015, .1], [-.2, .01, .1], [.3, .018, .12], [.8, .015, .1]], -.01)); } });
  const cam = camTrack([[E.T0, [.45, -.01, .48, .45, -.03, -.09]], [E.T1, [-.42, -.005, .46, -.42, -.03, -.09]]]);
  return {
    S, update(t) {
      const u = lerp(.42, -.42, seg(t, E.T0, E.T1));
      car.forEach((c, k) => { const px = u + .04 + k * .028; c.set(px, dhill(px) - .13 - .001, t + k * .3, 1.4); });
      lant.position.set(u + .03, dhill(u + .04) - .13 + .02, -.058); lant.userData.set(1.3 * (1 + .06 * Math.sin(7.3 * t) * Math.sin(3.1 * t)));
      cam(S, t);
    },
    post: () => POST(.54, 6, 7, .35),
    grade: () => ({ vig: .45 }),
  };
}

// —— P3: Wadi Hanifa at night: palms both sides, the mud town on the far bank; its windows light as its name is said ——
export function pWadi(E) {
  const C = cues(E);
  const S = mk({ sky: [[0, '#070c22'], [1, '#2a3360']], stars: 380, starMinY: .0, light: [0, .01, -.13], lightR: .2, lightCol: '#c3cdf0', key: .9, keyCol: '#cdd6ff', amb: .3, ambCol: '#8a96c4', floor: .22 });
  const mn = moon({ r: .009, x: -.16, y: .11, z: -.145, gain: 1.6 }); S.add(mn);
  const far = L(S, { w: .9, h: .3, z: -.125, y: -.07, col: '#58689c', trans: .8, ppm: 2600, draw: x => { P(x); escarp(x, -.45, .45, -.01, .04, 31); } });
  let wins = [];
  const tw = L(S, { w: .7, h: .2, z: -.1, y: -.07, col: '#2e3864', trans: .3, ppm: 4200,
    draw: x => { P(x); band(x, -.35, .35, humps([[-.02, .025, .14]], -.005)); wins = town(x, -.13, .1, .012, { seed: 41, skip: .45, towers: .3 }); tower(x, .12, .006, .012, .04); tower(x, -.15, .006, .012, .036); windowsHoles(x, wins); },
    glowDraw: x => windowsGlow(x, wins), glow: 2.6, glowCol: '#ffc46a' });
  glowOn(tw, 0);
  const pal = L(S, { w: .9, h: .25, z: -.075, y: -.1, col: '#1d2547', trans: .15, ppm: 4400, draw: x => { P(x); palms(x, -.45, -.12, .0, .07, { seed: 3, gap: .028 }); palms(x, .12, .45, .0, .075, { seed: 8, gap: .03 }); band(x, -.45, .45, () => .002, -.2); } });
  const wadi = L(S, { w: .9, h: .1, z: -.06, y: -.105, col: '#3c4a7a', trans: .5, draw: x => { P(x); x.beginPath(); x.ellipse(0, -.01, .3, .012, 0, 0, Math.PI * 2); x.fill(); } });
  const front = L(S, { w: 1, h: .25, z: -.025, y: -.15, col: '#070a16', trans: .02, draw: x => { P(x); band(x, -.5, .5, humps([[-.4, .04, .1], [.4, .045, .12]], .0)); palm(x, -.39, .03, .12, { lean: .12, seed: 5 }); palm(x, .42, .04, .13, { lean: -.15, seed: 6 }); } });
  const tName = C.word('p04', 'الدرعية');
  const cam = camTrack([[E.T0, [0, .03, .6, 0, -.01, -.1]], [tName, [0, .015, .5, -.01, -.03, -.1]], [E.T1, [-.01, .01, .42, -.01, -.035, -.1]]]);
  return {
    S, update(t) {
      glowOn(tw, ss(seg(t, tName - .3, tName + 2.2)));
      setMoon(mn, 1);
      cam(S, t);
    },
    post: t => POST(.52, 7, 8, .38),
    grade: () => ({ vig: .42 }),
  };
}

// —— A1: Diriyah at dawn: the wadi, the palms, the towers with their triangular crenellations (lateral travel) ——
export function aDawn(E) {
  const S = mk({ sky: [[0, '#5a6b9a'], [.55, '#e9b48a'], [1, '#f6d6a0']], light: [.05, -.03, -.13], lightR: .2, lightCol: '#ffdba0', key: 1.4, keyCol: '#ffe6c2', amb: .38, ambCol: '#c9a88a', floor: .3, skyW: 1.5 });
  const sun = moon({ r: .016, x: .1, y: -.04, z: -.146, gain: 1.4, core: '#fff3d0', mid: '#ffd78a', edge: '#f7b860', haloCol: '#ffb870', haloGain: .5 }); S.add(sun);
  const far = L(S, { w: 1.5, h: .3, z: -.125, y: -.08, col: '#c58f6a', trans: .8, ppm: 2400, draw: x => { P(x); escarp(x, -.75, .75, -.01, .04, 51); } });
  let wins = [];
  const city = L(S, { w: 1.3, h: .24, z: -.1, y: -.08, col: '#8a4f2e', trans: .4, ppm: 4200,
    draw: x => { P(x); band(x, -.65, .65, humps([[-.3, .02, .15], [.15, .03, .2]], .0)); wins = town(x, -.5, .5, .014, { seed: 61, skip: .55, towers: .25, tall: 1.2 }); windowsHoles(x, wins); },
    glowDraw: x => windowsGlow(x, wins), glow: 1.8, glowCol: '#ffc46a' });
  const pal = L(S, { w: 1.4, h: .24, z: -.07, y: -.11, col: '#4b2716', trans: .12, ppm: 4400, draw: x => { P(x); palms(x, -.7, .7, .0, .08, { seed: 13, gap: .035 }); band(x, -.7, .7, () => .001, -.2); } });
  const front = L(S, { w: 1.5, h: .25, z: -.03, y: -.15, col: '#1d0e07', trans: .02, ppm: 4400, draw: x => { P(x); band(x, -.75, .75, humps([[-.55, .03, .1], [.1, .02, .15], [.6, .035, .12]], .0)); tower(x, -.12, .0, .03, .11, { band: true }); tower(x, .3, .0, .034, .125, { band: true }); x.fillRect(-.12, 0, .42, .05); crenel(x, -.12, .3, .05, .004); } });
  const cam = camTrack([[E.T0, [.3, .0, .5, .3, -.02, -.1]], [E.T1, [-.28, .01, .47, -.28, -.015, -.1]]]);
  return {
    S, update(t) {
      const k = seg(t, E.T0, E.T1);
      glowOn(city, 1 - ss(seg(t, E.T0 + 3, E.T1)) * .8);
      sun.position.y = lerp(-.05, .0, k);
      cam(S, t);
    },
    post: () => POST(.53, 6, 8, .3),
    grade: () => ({ vig: .35, gain: [1.04, 1, .93], lift: [.012, .006, 0] }),
  };
}

// —— A2: the founding: Diriyah's gate at sunrise, a single horseman; the date strip grows on «1727» ——
export function aFound(E) {
  const C = cues(E);
  const S = mk({ sky: [[0, '#7c8fb8'], [.5, '#f1c48e'], [1, '#ffe0a8']], light: [-.02, -.02, -.13], lightR: .18, lightCol: '#ffe0a8', key: 1.5, keyCol: '#fff0d6', amb: .4, ambCol: '#d8b48c', floor: .3 });
  const sun = moon({ r: .02, x: -.02, y: -.03, z: -.146, gain: 1.6, core: '#fff7da', mid: '#ffe09a', edge: '#ffc170', haloCol: '#ffc070', haloGain: .7 }); S.add(sun);
  const far = L(S, { w: .9, h: .3, z: -.125, y: -.085, col: '#cf9a70', trans: .8, ppm: 2600, draw: x => { P(x); escarp(x, -.45, .45, -.01, .035, 71); } });
  let wins = [];
  const wall = L(S, { w: .8, h: .24, z: -.09, y: -.1, col: '#7b4426', trans: .3, ppm: 4400,
    draw: x => { P(x); x.fillRect(-.4, -.05, .8, .085); crenel(x, -.4, .4, .035, .004); tower(x, -.06, .0, .03, .085, { band: true }); tower(x, .06, .0, .03, .085, { band: true });
      cut(x, () => { x.beginPath(); x.moveTo(-.016, -.05); x.lineTo(-.016, .022); x.lineTo(0, .032); x.lineTo(.016, .022); x.lineTo(.016, -.05); x.fill(); });
      wins = [...house(x, -.25, .035, .05, .03, { seed: 3 }), ...house(x, .24, .035, .06, .028, { seed: 4 })]; tower(x, -.33, .035, .02, .05); tower(x, .34, .035, .02, .045); windowsHoles(x, wins); },
    glowDraw: x => windowsGlow(x, wins), glow: 1.6, glowCol: '#ffc46a' });
  const ground = L(S, { w: .9, h: .2, z: -.06, y: -.15, col: '#5a2f18', trans: .1, draw: x => { P(x); band(x, -.45, .45, () => .045 + .002 * Math.sin(x * 9), -.2); } });
  const hr = mover(S, { w: .05, h: .05, z: -.07, col: '#1a0d06', trans: .03, ppm: 6000, draw: (x, p) => horse(x, 0, 0, .026, { pose: p, rider: true, flip: true, spear: true }) });
  const front = L(S, { w: 1, h: .2, z: -.025, y: -.16, col: '#1c0d06', trans: .02, draw: x => { P(x); band(x, -.5, .5, humps([[-.42, .03, .1], [.43, .03, .1]], .0)); palm(x, -.4, .02, .13, { lean: .15, seed: 2 }); palm(x, .41, .02, .12, { lean: -.12, seed: 9 }); } });
  const strip = plaque(S, { w: .15, h: .05, z: -.05, x: .0, y: .085, lines: [{ s: '1727', y: .006, size: .028, font: 'Kufi' }, { s: '1139هـ', y: -.016, size: .012, font: 'Cairo', ink: '#5a3a1e' }] });
  const tDate = C.word('a02', 'فبراير'), tName = C.word('a02', 'محمد');
  const cam = camTrack([[E.T0, [0, .02, .54, 0, .0, -.09]], [E.T1, [0, .01, .44, 0, -.005, -.09]]]);
  return {
    S, update(t) {
      sun.position.y = lerp(-.035, .02, seg(t, E.T0, E.T1));
      const k = seg(t, tName - 1, tName + 6);
      hr.set(lerp(.22, .03, eo(k)), -.105, t, k > 0 && k < 1 ? 2.4 : 0);
      strip.set(eo(seg(t, tDate - .3, tDate + .8)) * (1 - ss(seg(t, E.T1 - 1.2, E.T1 - .2))));
      glowOn(wall, .6 + .4 * ss(seg(t, tName, tName + 2)));
      cam(S, t);
    },
    post: () => POST(.5, 6, 8, .32),
    grade: () => ({ vig: .35, gain: [1.05, 1, .92], lift: [.012, .006, 0] }),
  };
}

// —— A3: beyond the wall: farms in the wadi and the caravan road; caravans arrive at Diriyah ——
export function aRoads(E) {
  const S = mk({ sky: [[0, '#93a9cf'], [1, '#f2d2a0']], light: [0, .02, -.13], lightR: .22, lightCol: '#ffe6b8', key: 1.6, keyCol: '#fff2dc', amb: .45, ambCol: '#d4b894', floor: .35, skyW: 1.4 });
  const far = L(S, { w: 1.4, h: .3, z: -.125, y: -.075, col: '#d6a678', trans: .8, ppm: 2400, draw: x => { P(x); escarp(x, -.7, .7, -.01, .035, 81); } });
  const farm = L(S, { w: 1.3, h: .22, z: -.11, y: -.08, col: '#a87048', trans: .5, ppm: 3200, draw: x => { P(x); band(x, -.65, .65, () => .004, -.2); palms(x, -.6, .6, .004, .05, { seed: 31, gap: .024 }); } });
  const field = L(S, { w: 1.3, h: .2, z: -.1, y: -.1, col: '#8a5a34', trans: .3, ppm: 3200, draw: x => { P(x); band(x, -.65, .65, u => .006 + .001 * Math.sin(u * 30), -.2); cut(x, () => { x.lineWidth = .0007; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(-.65, -.002 - k * .005); x.lineTo(.65, -.002 - k * .005); x.stroke(); } }); } });
  const road = u => .014 + .002 * Math.sin(u * 8);
  const mid = L(S, { w: 1.3, h: .2, z: -.08, y: -.12, col: '#6a3a20', trans: .15, draw: x => { P(x); band(x, -.65, .65, road, -.2); } });
  const cara = [0, 1, 2, 3, 4, 5].map(k => mover(S, { w: .03, h: .03, z: -.0805, col: '#3a1e10', trans: .05, ppm: 6000, draw: (x, p) => camel(x, 0, 0, .013, { pose: (p + k) % 2, load: k % 3 !== 0, rider: k % 3 === 0, flip: true }) }));
  const city = L(S, { w: .5, h: .3, z: -.05, x: -.33, y: -.12, col: '#3a1c0e', trans: .05, ppm: 4400, draw: x => { P(x); x.fillRect(-.25, -.15, .5, .19); crenel(x, -.25, .25, .04, .005); tower(x, .16, -.15, .045, .25, { band: true }); tower(x, -.05, -.15, .04, .22, { band: true }); house(x, -.18, .04, .08, .05, { seed: 4 }); } });
  const front = L(S, { w: 1.5, h: .2, z: -.025, y: -.17, col: '#1d0e07', trans: .02, draw: x => { P(x); band(x, -.75, .75, humps([[.4, .025, .15], [-.1, .01, .2]], .0)); palm(x, .45, .02, .15, { lean: -.1, seed: 12 }); } });
  const cam = camTrack([[E.T0, [.12, -.01, .5, .12, -.03, -.1]], [E.T1, [-.02, .005, .46, -.04, -.03, -.1]]]);
  return {
    S, update(t) {
      const u = lerp(.35, -.12, seg(t, E.T0, E.T1));
      cara.forEach((c, k) => { const px = u + k * .032; c.set(px, road(px) - .12 - .0005, t + k * .2, 1.6, px > -.13 ? 1 : 0); });
      cam(S, t);
    },
    post: () => POST(.53, 6, 8, .28),
    grade: () => ({ vig: .32, lift: [.012, .006, 0] }),
  };
}

// —— A4: 1744: a lit majlis window at night; two seated silhouettes, a coffee pot; the meeting, told by light only ——
export function aMajlis(E) {
  const S = mk({ sky: [[0, '#0b0e24'], [1, '#2a2a50']], stars: 260, light: [0, .0, -.12], lightR: .12, lightCol: '#ffcf90', key: .9, amb: .25, ambCol: '#9a8a9c', floor: .15 });
  const back = L(S, { w: .8, h: .3, z: -.12, y: -.05, col: '#40466e', trans: .6, ppm: 2600, draw: x => { P(x); town(x, -.4, .4, -.02, { seed: 91, skip: .9, wall: false }); } });
  // the room: a warm interior panel seen through a big window in a mud wall
  const room = L(S, { w: .24, h: .14, z: -.08, y: .0, col: '#f0b46a', trans: .95, k: 1.1, ppm: 4000, draw: x => { P(x); x.fillRect(-.12, -.07, .24, .14); } });
  const fig = L(S, { w: .2, h: .1, z: -.075, y: -.04, col: '#3a1c0c', trans: .02, ppm: 6000, draw: x => { P(x); seated(x, -.045, 0, .065); seated(x, .045, 0, .065, { flip: true }); dallah(x, 0, 0, .018); x.fillRect(-.12, -.004, .24, .006); } });
  const wall = L(S, { w: .7, h: .4, z: -.05, y: .0, col: '#2a1810', trans: .03, ppm: 4400, draw: x => { P(x); x.fillRect(-.35, -.2, .7, .3); crenel(x, -.35, .35, .1, .006);
    cut(x, () => { x.beginPath(); x.moveTo(-.085, -.055); x.lineTo(-.085, .045); x.lineTo(0, .065); x.lineTo(.085, .045); x.lineTo(.085, -.055); x.fill(); }); vents(x, -.3, .3, .085, .003); } });
  const lamp = glowDisc(S, .03, '#ffb060'); lamp.position.set(0, -.01, -.07);
  const cam = camTrack([[E.T0, [0, .0, .5, 0, .0, -.08]], [E.T1, [0, -.005, .34, 0, -.01, -.08]]]);
  return {
    S, update(t) { lamp.userData.set(.5 + .05 * Math.sin(7.3 * t) * Math.sin(3.1 * t)); cam(S, t); },
    post: () => POST(.42, 5, 7, .35),
    grade: () => ({ vig: .5 }),
  };
}
function vents(x, x0, x1, y, s) { cut(x, () => { for (let a = x0 + s; a < x1 - s; a += s * 2.4) poly(x, [[a - s * .45, y], [a, y + s * .9], [a + s * .45, y]]); }); }

// —— A5: towns join one by one: small lamps light along a chain of ridges toward Diriyah (and Riyadh last) ——
export function aChain(E) {
  const C = cues(E);
  const S = mk({ sky: [[0, '#2a2f55'], [.6, '#9a6a6a'], [1, '#e3a070']], stars: 120, starMinY: .05, light: [0, .0, -.13], lightR: .3, lightCol: '#ffd8a0', key: 1.0, amb: .3, ambCol: '#a08a90', floor: .22, skyW: 1.6 });
  const far = L(S, { w: 1.6, h: .3, z: -.125, y: -.07, col: '#a06a5a', trans: .75, ppm: 2400, draw: x => { P(x); escarp(x, -.8, .8, -.01, .035, 101); } });
  const POS = [.62, .42, .22, .02, -.18, -.38, -.58];   // town centres along the chain (Diriyah at .02, Riyadh at -.18)
  const groups = POS.map(() => []);
  const tw = L(S, { w: 1.5, h: .22, z: -.095, y: -.1, col: '#5a3326', trans: .3, ppm: 3800,
    draw: x => { P(x); band(x, -.75, .75, humps(POS.map(c => [c, .015, .05]), .0)); POS.forEach((c, i) => groups[i] = town(x, c - .04, c + .04, .012, { seed: 120 + i, scale: i === 3 ? 1.15 : .85, skip: .55 })); windowsHoles(x, groups.flat()); } });
  const lamps = groups.map(g => glowSheet(S, g, { w: 1.5, h: .22, z: -.0945, y: -.1, off: '#2a160e' }));
  const front = L(S, { w: 1.6, h: .2, z: -.03, y: -.15, col: '#1c0e0a', trans: .02, draw: x => { P(x); band(x, -.8, .8, humps([[-.6, .02, .1], [0, .015, .2], [.55, .025, .1]], .0)); } });
  // the order they light: Diriyah first, then the neighbours outward, Riyadh last (b02 says it resisted ~30 years)
  const t0 = C.at('a07'), t1 = C.end('a07b');
  const order = [3, 2, 5, 1, 6, 0];
  const cam = camTrack([[E.T0, [0, .0, .62, 0, -.01, -.09]], [E.T1, [0, .005, .56, .0, -.01, -.09]]]);
  return {
    S, update(t) {
      glowOn(lamps[3], 1);
      order.forEach((g, i) => { if (g === 3) return; glowOn(lamps[g], ss(seg(t, lerp(t0, t1, (i + .5) / order.length), lerp(t0, t1, (i + .5) / order.length) + 1))); });
      glowOn(lamps[4], ss(seg(t, C.at('a08'), C.at('a08') + 2)));   // Riyadh, after the long struggle
      cam(S, t);
    },
    post: () => POST(.62, 5, 6, .35),
    grade: () => ({ vig: .4 }),
  };
}
