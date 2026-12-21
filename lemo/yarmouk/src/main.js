// «اليرموك» — cinematic film page (Canvas 2D, a pure function of t). Paintings with camera moves, light, dust, animated war maps,
// chapter and day cards, burned-in subtitles. Timeline: timing.json (prep_voice.py). Sound events for mix.py: window.EV. Subtitles: window.SUBS.
// Query: ?from=a&to=b (render a part), ?nosub=1, ?ssaa ignored (2D). Deterministic: no Math.random, no Date.
import { drawMap, MAPS } from './maps.js';

const Q = new URLSearchParams(location.search);
const W = innerWidth, H = innerHeight, K = W / 1920;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg01 = (x, a, b) => clamp((x - a) / (b - a));
const ss = x => x * x * (3 - 2 * x);
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const strHash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 1000003; return h; };

const TM = await (await fetch('timing.json')).json();
const ST = await (await fetch('story.json')).json();
const PA = await (await fetch('paintings.json')).json();
const LINE = Object.fromEntries(ST.lines.map(l => [l.id, l]));
const CH = Object.fromEntries(TM.chapters.map(c => [c.id, c]));
const FROM = Q.has('from') ? +Q.get('from') : 0, TO = Q.has('to') ? +Q.get('to') : TM.dur;
window.DUR = +(TO - FROM).toFixed(3);
const DUR = TM.dur;

// A painting that was not generated (or was refused by the image filter) borrows a close one; the camera move makes it a different shot.
const FALL = { aftermath: 'ruined_fields', bridge_taken: 'bridge_cross', cavalry_flank: 'cavalry_charge', dusk_dust: 'withdraw_dusk', envoy_flag: 'vahan_tent',
  george_rides: 'byz_scouts', george_turns: 'khalid_back_tent', gorge_dusk: 'gorge_dawn', great_charge: 'commanders_view', homs_house: 'medina_dawn',
  ikrimah_banner: 'muslim_camp', levant_peace: 'damascus_gate', night_fires: 'muslim_camp', night_riders: 'khalid_night', night_wounded: 'council_fire',
  ravine_edge: 'gorge_dawn', shield_wall: 'byz_dawn_attack', sword_wall: 'khalid_night', the_400: 'khalid_back_tent', the_400_dust: 'arrows_sky', two_riders: 'letter_rider' };
const resolve = k => { for (let i = 0; i < 4; i++) k = (PA.ALIAS || {})[k] || FALL[k] || k; return k; };

const NIGHT = new Set(['desert_night', 'khalid_night', 'byz_camp_night', 'council_fire', 'night_fires', 'night_riders', 'night_wounded', 'bridge_night']);
const DESERT = /^(desert_|camels_|guide_camel|bush_stump|water_found|search_dunes|emerge_green|hira_camp)/;
const BATTLE_KEYS = new Set(['ajnadayn_clash', 'byz_dawn_attack', 'cavalry_charge', 'great_charge', 'cavalry_flank', 'arrows_sky', 'the_400', 'the_400_dust', 'duel', 'dawn_lines', 'shield_wall', 'women_camp', 'ikrimah_banner', 'ravine_edge', 'aftermath', 'commanders_view', 'bridge_taken', 'bridge_cross', 'dusk_dust']);
const SOUND_KEY = { arrows_sky: 'arrows', the_400_dust: 'arrows', byz_dawn_attack: 'march', shield_wall: 'march', cavalry_charge: 'charge', great_charge: 'charge', cavalry_flank: 'charge', duel: 'clash', ikrimah_banner: 'clash', women_camp: 'clash' };
function moodOf(ln, key) {
  if (ln.map) return /^day|cavalry_mass|kardus|battlefield/.test(ln.map) ? 'map' : 'map';
  const raw = ln.img;
  if (NIGHT.has(raw) || NIGHT.has(key)) return 'night';
  if (DESERT.test(key)) return 'desert';
  if (BATTLE_KEYS.has(raw) || BATTLE_KEYS.has(key)) return 'battle';
  if (/^(damascus|bosra|homs|medina|antioch|heraclius|letter|elder|council)/.test(key)) return 'city';
  return 'wind';
}

// ───────── images ─────────
const need = new Set(['gorge_dawn']);
for (const l of ST.lines) if (l.img) need.add(resolve(l.img));
const IMG = {};
await Promise.all([...need].map(async k => {
  const im = new Image(); im.src = `img/${k}.jpg`;
  try { await im.decode(); IMG[k] = im; } catch (e) { console.error('missing painting', k); }
}));
await Promise.all([document.fonts.load('700 40px Cairo', 'ابت'), document.fonts.load('700 40px Amiri', 'ابت'), document.fonts.load('700 40px Kufi', 'ابت')]);

// ───────── canvas ─────────
const canvas = document.getElementById('c'); canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d', { alpha: false });
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const fgC = mk(1920, 1080), fgX = fgC.getContext('2d');
const mapC = mk(1920, 1080), mapX = mapC.getContext('2d');
const BAR = 100, WINH = 880;

// film grain tile, vignette (cached)
const grain = mk(512, 512); { const g = grain.getContext('2d'), id = g.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = 128 + (hash(i) - .5) * 130; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; } g.putImageData(id, 0, 0); }
const vig = mk(1920, 1080); { const g = vig.getContext('2d'), r = g.createRadialGradient(960, 540, 380, 960, 540, 1180); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(8,4,0,.62)'); g.fillStyle = r; g.fillRect(0, 0, 1920, 1080); }

// ───────── shot plan ─────────
const FR = [      // camera moves: zoom0→zoom1, centre (x,y in image space) 0→1
  { z0: 1.00, z1: 1.14, x0: .5, y0: .52, x1: .5, y1: .5 }, { z0: 1.16, z1: 1.03, x0: .5, y0: .5, x1: .5, y1: .52 },
  { z0: 1.12, z1: 1.12, x0: .62, y0: .5, x1: .38, y1: .5 }, { z0: 1.12, z1: 1.12, x0: .38, y0: .5, x1: .62, y1: .5 },
  { z0: 1.10, z1: 1.12, x0: .5, y0: .66, x1: .5, y1: .40 }, { z0: 1.30, z1: 1.44, x0: .30, y0: .56, x1: .35, y1: .52 },
  { z0: 1.30, z1: 1.44, x0: .70, y0: .56, x1: .65, y1: .52 }, { z0: 1.50, z1: 1.64, x0: .5, y0: .46, x1: .5, y1: .44 },
];
const segs = [];
const scenes = TM.scenes;
scenes.forEach((s, i) => {
  const ln = LINE[s.id], key = ln.img ? resolve(ln.img) : null, next = scenes[i + 1], prevS = scenes[i - 1];
  const firstOfCh = i === 0 || prevS.ch !== s.ch;
  const a = i === 0 ? 0 : (firstOfCh ? CH[s.ch].t0 : s.t0 - .35);
  const b = next ? (next.ch !== s.ch ? CH[next.ch].t0 : next.t0 - .35) : DUR;
  const mood = moodOf(ln, key || ''), battle = mood === 'battle' || /^d/.test(s.ch);
  const tr = i === 0 ? 0 : firstOfCh ? 1.0 : (ln.map || LINE[prevS.id].map) ? .7 : .55;
  if (ln.map) { const aEff = firstOfCh && CH[s.ch].title ? Math.min(b - 3, CH[s.ch].tEnd - .4) : a; segs.push({ a, aEff, b, kind: 'map', map: ln.map, mood, tr, scene: s.id, ln }); return; }
  const n = Math.max(1, Math.round((b - a) / (battle ? 5.0 : 6.4)));
  for (let j = 0; j < n; j++) {
    const sa = a + (b - a) * j / n, sb = a + (b - a) * (j + 1) / n, h = strHash(s.id) + j * 13;
    let f = j === 0 ? FR[Math.floor(hash(h) * 4)] : FR[2 + Math.floor(hash(h) * 6)];
    if (j === n - 1 && n > 1 && hash(h + 5) > .5) f = FR[1];
    const boost = battle ? 1.7 : 1;
    segs.push({ a: sa, b: sb, kind: 'img', key, mood, battle, tr: j === 0 ? tr : (battle ? 0 : .3), scene: s.id, seed: h,
      f: { ...f, z1: f.z0 + (f.z1 - f.z0) * boost }, ln, j, n, first: j === 0 });
  }
});

// ───────── subtitles + sound events ─────────
const NAME = { heraclius: 'هرقل', elder: 'شيخ الروم', vahan: 'باهان', george: 'جرجة', envoy: 'رسول الروم' };
const SUBS = [], EV = [];
for (const s of scenes) {
  let cur = [], len = 0;
  const flush = () => { if (!cur.length) return; SUBS.push({ t0: cur[0].t0, t1: cur[cur.length - 1].t1, text: cur.map(w => w.w).join(' '), who: s.who }); cur = []; len = 0; };
  s.words.forEach((w, k) => {
    cur.push(w); len += w.w.length + 1;
    const gap = s.words[k + 1] ? s.words[k + 1].t0 - w.t1 : 9;
    if (len > 34 || /[.،؟!:…]$/.test(w.w) && len > 14 || gap > .7) flush();
  });
  flush();
}
SUBS.forEach((c, i) => { const nx = SUBS[i + 1]; c.t1 = Math.min(nx ? nx.t0 - .05 : c.t1 + .8, Math.max(c.t1 + .3, c.t0 + 1.3)); });
window.SUBS = SUBS.map(c => ({ t0: +(c.t0 - FROM).toFixed(3), t1: +(c.t1 - FROM).toFixed(3), text: (c.who !== 'nar' ? NAME[c.who] + ': ' : '') + c.text.replace(/[.،]$/, '') }));

EV.push({ t: 0, type: 'shot', id: 'wind' });
for (const c of TM.chapters) if (c.title) { EV.push({ t: c.t0, type: 'card', id: c.id }); EV.push({ t: c.t0, type: 'shot', id: 'card' }); }
for (const sg of segs) {
  const raw = sg.ln.img;
  if (sg.first !== false) EV.push({ t: +(sg.a + (sg.a === CH[sg.ln.ch]?.t0 ? CH[sg.ln.ch].tEnd - CH[sg.ln.ch].t0 : 0)).toFixed(2), type: 'shot', id: sg.mood });
  if (sg.kind === 'img' && sg.j > 0) EV.push({ t: +sg.a.toFixed(2), type: 'cut', id: sg.mood });
  if (sg.kind === 'img' && sg.j === 0 && SOUND_KEY[raw]) EV.push({ t: +(sg.a + .25).toFixed(2), type: SOUND_KEY[raw] });
  if (sg.kind === 'map' && sg.ln.ch.startsWith('d')) EV.push({ t: +(sg.a + .3).toFixed(2), type: 'clash' });
}
EV.sort((x, y) => x.t - y.t);
window.EV = EV.map(e => ({ ...e, t: +(e.t - FROM).toFixed(3) }));

// ───────── drawing ─────────
function layer(g, im, z, cx, cy, shx, shy) {
  const sw = 1920 * z, sh = 1080 * z;
  const dx = clamp(960 - cx * sw, 1920 - sw, 0) + shx, dy = clamp(540 - cy * sh, BAR + WINH - sh, BAR) + shy;
  g.drawImage(im, dx, dy, sw, sh);
  return { dx, dy, sw, sh };
}
function drawImgSeg(sg, t) {
  const im = IMG[sg.key] || IMG.gorge_dawn, u = clamp((t - sg.a) / (sg.b - sg.a)), f = sg.f;
  const z = f.z0 + (f.z1 - f.z0) * u, cx = f.x0 + (f.x1 - f.x0) * u + Math.sin(t * .8 + sg.seed) * .004, cy = f.y0 + (f.y1 - f.y0) * u + Math.sin(t * 1.15 + sg.seed * 2) * .003;
  let shx = 0, shy = 0;
  if (sg.battle) { const d = Math.exp(-(t - sg.a) * 3.2), amp = 14 * d + 2.2; shx = Math.sin(t * 31 + sg.seed) * amp; shy = Math.cos(t * 27 + sg.seed) * amp * .7; }
  ctx.save(); const L = layer(ctx, im, z, cx, cy, shx, shy);
  // 2.5D: the lower part of the picture (foreground) grows a little faster than the far part
  const zf = z * (1.03 + .03 * u), hor = L.dy + L.sh * .50;
  fgX.clearRect(0, 0, 1920, 1080); fgX.globalCompositeOperation = 'source-over'; layer(fgX, im, zf, cx, cy + .012, shx * 1.6, shy * 1.6);
  const gr = fgX.createLinearGradient(0, hor - 70, 0, hor + 190); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
  fgX.globalCompositeOperation = 'destination-in'; fgX.fillStyle = gr; fgX.fillRect(0, 0, 1920, 1080);
  ctx.drawImage(fgC, 0, 0);
  ctx.restore();
}
function drawMapSeg(sg, t, alpha) {
  const p = clamp((t - sg.aEff) / (sg.b - sg.aEff));
  mapX.save(); mapX.clearRect(0, 0, 1920, 1080); drawMap(mapX, sg.map, p, t); mapX.restore();
  const z = 1 + .035 * p;
  ctx.drawImage(mapC, 960 - 960 * z, 540 - 540 * z, 1920 * z, 1080 * z);
}
function drawSeg(sg, t) { if (sg.kind === 'map') drawMapSeg(sg, t); else drawImgSeg(sg, t); }

function particles(mood, t) {
  const heavy = mood === 'battle' || mood === 'desert', night = mood === 'night';
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const nd = heavy ? 150 : 70;
  for (let i = 0; i < nd; i++) {            // floating dust motes
    const sp = 14 + hash(i * 5) * (heavy ? 90 : 26), x = ((hash(i) * 2400 + t * sp) % 2400) - 240, y = BAR + (hash(i + 99) * WINH + Math.sin(t * .5 + i) * 20 + (heavy ? 0 : -t * 4 * hash(i + 7))) % WINH;
    const r = .8 + hash(i + 3) * 2.2, a = (.12 + hash(i + 8) * .3) * (.6 + .4 * Math.sin(t * 1.7 + i));
    ctx.fillStyle = night ? `rgba(180,200,255,${a * .7})` : `rgba(255,220,160,${a})`; ctx.beginPath(); ctx.arc(x * 1, y, r, 0, 7); ctx.fill();
  }
  if (heavy) {                               // wind-blown sand streaks
    ctx.strokeStyle = 'rgba(235,190,120,.16)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 26; i++) { const v = 700 + hash(i * 3) * 900, x = ((hash(i * 2) * 3200 + t * v) % 3400) - 500, y = BAR + hash(i * 2 + 1) * WINH, l = 90 + hash(i + 40) * 230; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y + l * .035); ctx.stroke(); }
  }
  if (night || mood === 'battle') {           // embers rising
    for (let i = 0; i < 34; i++) { const x = (hash(i * 7) * 1920 + Math.sin(t * .8 + i) * 40) % 1920, y = BAR + WINH - ((t * (20 + hash(i) * 40) + hash(i + 50) * WINH) % WINH), a = .25 + .45 * Math.abs(Math.sin(t * 3 + i)); ctx.fillStyle = `rgba(255,${130 + hash(i) * 70 | 0},40,${a})`; ctx.beginPath(); ctx.arc(x, y, 1.2 + hash(i + 5) * 1.6, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}
function grade(mood) {
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  if (mood === 'night') ctx.fillStyle = 'rgba(78,98,160,.50)'; else if (mood === 'battle') ctx.fillStyle = 'rgba(255,206,160,.16)'; else if (mood === 'desert') ctx.fillStyle = 'rgba(255,224,170,.12)'; else ctx.fillStyle = 'rgba(255,232,200,.07)';
  ctx.fillRect(0, BAR, 1920, WINH);
  if (mood !== 'map') { ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = mood === 'night' ? 'rgba(30,50,110,.35)' : 'rgba(120,60,10,.28)'; ctx.fillRect(0, BAR, 1920, WINH); }
  ctx.restore();
}
function goldText(s, x, y, size, font, a, o = {}) {
  ctx.save(); ctx.globalAlpha *= a; ctx.font = `700 ${size}px ${font}`; ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const g = ctx.createLinearGradient(0, y - size * .6, 0, y + size * .6); g.addColorStop(0, '#fff0b8'); g.addColorStop(.5, '#e6bb5a'); g.addColorStop(1, '#a8741c');
  ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 4; ctx.fillStyle = o.plain || g; ctx.fillText(s, x, y); ctx.restore();
}
const DAYNUM = { d1: '١', d2: '٢', d3: '٣', d4: '٤', d5: '٥', d6: '٦' };
function card(t) {
  for (const c of TM.chapters) {
    if (!c.title) continue;
    let t0 = c.t0, t1 = c.tEnd;
    if (c.id === 'c1') { // main title first, then the chapter card
      const mid = t0 + 4.8;
      if (t >= t0 && t < mid) { const a = Math.min(seg01(t, t0, t0 + .9), 1 - seg01(t, mid - .8, mid)); mainTitle(a, (t - t0) / 4.8); return; }
      t0 = mid;
    }
    if (t < t0 || t > t1 + .3) continue;
    const a = Math.min(seg01(t, t0, t0 + .8), 1 - seg01(t, t1 - .5, t1 + .3)), u = (t - t0) / (t1 - t0);
    ctx.save(); ctx.fillStyle = `rgba(6,3,0,${.66 * a})`; ctx.fillRect(0, BAR, 1920, WINH); ctx.restore();
    if (DAYNUM[c.id]) { ctx.save(); ctx.globalAlpha = .13 * a; ctx.font = '700 760px Amiri'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e6bb5a'; ctx.fillText(DAYNUM[c.id], 960, 560); ctx.restore(); }
    const s = 1.05 - .05 * ss(clamp(u * 2.2));
    ctx.save(); ctx.translate(960, 540); ctx.scale(s, s); ctx.translate(-960, -540);
    goldText(c.title, 960, 500, c.id.startsWith('d') ? 170 : 128, 'Amiri', a);
    if (c.sub) goldText(c.sub, 960, 640, 54, 'Cairo', a * .95, { plain: '#efe2c0' });
    ctx.globalAlpha = a; ctx.strokeStyle = '#d9a94a'; ctx.lineWidth = 3; const w = 380 * ss(clamp(u * 3));
    ctx.beginPath(); ctx.moveTo(960 - w, 400); ctx.lineTo(960 + w, 400); ctx.moveTo(960 - w, 720); ctx.lineTo(960 + w, 720); ctx.stroke();
    ctx.restore(); return;
  }
}
function mainTitle(a, u) {
  ctx.save(); ctx.fillStyle = `rgba(4,2,0,${.74 * a})`; ctx.fillRect(0, BAR, 1920, WINH); ctx.restore();
  ctx.save(); ctx.translate(960, 540); const s = 1.0 + .05 * u; ctx.scale(s, s); ctx.translate(-960, -540);
  goldText('اليرموك', 960, 470, 280, 'Amiri', a);
  goldText('سيف الله… وإمبراطورية الروم', 960, 660, 62, 'Cairo', a, { plain: '#efe2c0' });
  goldText('٦٣٦ م', 960, 770, 46, 'Cairo', a * .85, { plain: '#d9b86a' });
  ctx.restore();
}
function endCard(t) {
  const t0 = DUR - 7.2; if (t < t0) return; const a = ss(seg01(t, t0, t0 + 1.6));
  ctx.save(); ctx.fillStyle = `rgba(4,2,0,${.8 * a})`; ctx.fillRect(0, BAR, 1920, WINH); ctx.restore();
  goldText('اليرموك · ٦٣٦ م', 960, 470, 120, 'Amiri', a);
  goldText('المصادر: تاريخ الطبري · فتوح البلدان للبلاذري', 960, 620, 40, 'Cairo', a * .85, { plain: '#e8d9ae' });
  goldText('الصور مولّدة بالذكاء الاصطناعي، والخرائط توضيحية', 960, 690, 32, 'Cairo', a * .65, { plain: '#cdbd90' });
}
function subtitle(t) {
  if (Q.has('nosub')) return;
  const c = SUBS.find(q => t > q.t0 - .08 && t < q.t1); if (!c) return;
  const a = Math.min(seg01(t, c.t0 - .08, c.t0 + .1), 1 - seg01(t, c.t1 - .15, c.t1));
  ctx.save(); ctx.globalAlpha = a; ctx.direction = 'rtl'; ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
  let size = 46; ctx.font = `700 ${size}px Cairo`;
  const name = c.who !== 'nar' ? NAME[c.who] + ':' : '', wn = name ? ctx.measureText(name).width + 18 : 0, wt = ctx.measureText(c.text).width;
  while (wt * size / 46 + wn > 1760 && size > 32) size -= 2;
  ctx.font = `700 ${size}px Cairo`; const w2 = ctx.measureText(c.text).width, wn2 = name ? ctx.measureText(name).width + 18 : 0, right = 960 + (w2 + wn2) / 2, y = 1030;
  ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 8; ctx.fillStyle = '#fbf3e4'; ctx.fillText(c.text, right, y);
  if (name) { ctx.fillStyle = '#e6bb5a'; ctx.fillText(name, right - w2 - 18, y); }
  ctx.restore();
}

function render(tt) {
  const t = tt + FROM;
  ctx.setTransform(K, 0, 0, K, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1920, 1080);
  let i = segs.findIndex(s => t >= s.a && t < s.b); if (i < 0) i = t >= DUR ? segs.length - 1 : 0;
  const sg = segs[i], pv = segs[i - 1];
  ctx.save(); ctx.beginPath(); ctx.rect(0, BAR, 1920, WINH); ctx.clip();
  const tin = sg.tr > 0 ? clamp((t - sg.a) / sg.tr) : 1;
  if (pv && tin < 1) { drawSeg(pv, Math.min(t, pv.b)); ctx.globalAlpha = ss(tin); }
  drawSeg(sg, t); ctx.globalAlpha = 1;
  if (sg.kind === 'img') { grade(sg.mood); particles(sg.mood, t); } else grade('map');
  ctx.drawImage(vig, 0, 0);
  // film grain
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .10; const f = Math.floor(t * 24); ctx.drawImage(grain, -(hash(f) * 512 | 0), -(hash(f + 1) * 512 | 0)); ctx.drawImage(grain, 512 - (hash(f) * 512 | 0), -(hash(f + 1) * 512 | 0)); ctx.drawImage(grain, -(hash(f) * 512 | 0), 512 - (hash(f + 1) * 512 | 0)); ctx.drawImage(grain, 512 - (hash(f) * 512 | 0), 512 - (hash(f + 1) * 512 | 0));
  ctx.restore();
  card(t); endCard(t); subtitle(t);
  const fi = 1 - seg01(t, .2, 2.2), fo = seg01(t, DUR - 2.2, DUR - .2);
  if (fi + fo > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, fi + fo)})`; ctx.fillRect(0, 0, 1920, 1080); }
}
window.render = render;
render(0);
window.READY = true;
