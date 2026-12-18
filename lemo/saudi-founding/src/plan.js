// The film's shot list: [builder, start key ('0' | scene id | 'ch:<chapter>'), transition, extra props]
// Start keys are scene ids: a shot starts 0.45 s before its first line. Chapter cards start at the chapter's silence.
import * as A from './shotsA.js';
import * as B from './shotsB.js';
import * as Cc from './shotsC.js';
import * as D from './shotsD.js';
const card = (ch, title, sub, ladder) => [A.card, 'ch:' + ch, 'slow', { title, sub, ladder }];
export const PLAN = [
  // Prologue
  [A.pNight, '0', 'cut'],
  [A.pTowns, 'p02'],
  [A.pWadi, 'p04'],
  // 1 · Diriyah
  card('ch1', 'الفصل الأول · الدرعية', '1727م · 1139هـ', ['#2a1a10', '#8a5a36', '#2a170c']),
  [A.aDawn, 'a01'],
  [A.aFound, 'a02'],
  [A.aRoads, 'a04'],
  [A.aMajlis, 'a06'],
  [A.aChain, 'a07'],
  // 2 · the expansion
  card('ch2', 'الفصل الثاني · الدولة تتسع', '1765 – 1814م', ['#3a2a14', '#c09060', '#3a2410']),
  [B.bTuraif, 'b01'],
  [B.bTuraif, 'b03', 'dissolve', { close: true }],
  [B.map, 'b05', 'dissolve', { steps: [['b05', ['najd', 'sudair']], ['b06:اتساعها', ['qassim', 'hail', 'ahsa', 'east']], ['b06:الخليج', ['hijaz', 'makkah', 'north']], ['b06:مكة', ['asir', 'tabuk', 'najran']]], labels: [['najd', 'الدرعية'], ['hijaz', 'الحجاز'], ['ahsa', 'الأحساء']] }],
  [B.bMarket, 'b06b'],
  // 3 · the siege
  card('ch3', 'الفصل الثالث · الحصار', '1818م · 1233هـ', ['#1a0a08', '#7a2a1a', '#1a0806']),
  [B.cMarch, 'c01'],
  [B.cSiege, 'c03'],
  [B.cSiege, 'c05b', 'dissolve', { storm: true }],
  [B.cGate, 'c06'],
  [B.cRuins, 'c08'],
  // 4 · Riyadh
  card('ch4', 'الفصل الرابع · الرياض', '1824 – 1891م', ['#0a0820', '#3a2a66', '#0c0a20']),
  [B.dSouth, 'd01'],
  [B.dRiyadh, 'd04'],
  [B.dRiyadh, 'd06', 'dissolve', { split: true }],
  [B.dHail, 'd08'],
  [B.dLeave, 'd09'],
  // 5 · the return
  card('ch5', 'الفصل الخامس · العودة', '1902م · 1319هـ', ['#0a1018', '#2a4a5a', '#081014']),
  [Cc.eKuwait, 'e01'],
  [Cc.eRide, 'e03'],
  [Cc.eLetter, 'e06'],
  [Cc.eApproach, 'e09'],
  [Cc.eMasmak, 'e10b', 'dissolve', { phase: 'night' }],
  [Cc.eMasmak, 'e13', 'dissolve', { phase: 'gate' }],
  [Cc.eSpear, 'e14', 'cut'],
  [Cc.eSunrise, 'e15'],
  // 6 · thirty years
  card('ch6', 'الفصل السادس · ثلاثون عاماً', '1902 – 1932م', ['#2a1a14', '#a06a50', '#2a140c']),
  [D.fVista, 'f01'],
  [D.fTravel, 'f02', 'dissolve', { legs: [['f02', 'qassim'], ['f03', 'ahsa'], ['f04', 'hail'], ['f04b', 'hijar'], ['f05', 'asir']] }],
  [D.fHijaz, 'f06'],
  [B.map, 'f08', 'dissolve', { steps: [['f08', ['najd', 'sudair', 'qassim', 'hail', 'ahsa', 'east', 'asir', 'north', 'hijaz', 'makkah']], ['f09', ['tabuk', 'najran', 'jazan', 'empty']]], labels: [['najd', 'نجد'], ['hijaz', 'الحجاز'], ['ahsa', 'الأحساء'], ['asir', 'عسير'], ['hail', 'حائل']] }],
  // 7 · the name
  card('ch7', 'الفصل السابع · الإعلان', '23 سبتمبر 1932م', ['#04140a', '#1e5a3a', '#03100a']),
  [D.gName, 'g01'],
  [B.map, 'g06b', 'dissolve', { steps: [['g06b', 'all']], sea: '#123a2a', land: '#1e5a3a', lit: '#e8d8a0', glowCol: '#ffe0a0', labels: [['najd', 'الرياض']] }],
  // Epilogue
  [A.aDawn, 'h01b', 'slow', { reprise: true }],
  [D.hLamp, 'h03', 'slow'],
];

// —— sound events for mix.py (no music: ambience + foley only) ——
export function soundEvents({ SC, CH, TM, plan }) {
  const ev = plan.map(p => ({ t: p.start, type: 'shot', id: p.build.name, ...(p.extra.phase ? { phase: p.extra.phase } : {}), ...(p.extra.storm ? { storm: 1 } : {}) }));
  const w = (id, s, n = 0) => { const sc = SC[id]; if (!sc) return null; const m = sc.words.filter(q => q.w.includes(s)); return (m[n] || m[0] || { t0: sc.t0 }).t0; };
  const add = (type, t, o = {}) => { if (t != null) ev.push({ t, type, ...o }); };
  add('lamp', 0.3);
  add('boom', w('c05b', 'وانفجر'));
  add('gate', w('e13', 'انفتح'));
  add('thud', w('g04', 'المملكة'));
  add('thud', w('h07', 'المملكة'));
  for (const c of TM.chapters) if (c.title) add('card', c.t0 + .5);
  return ev.sort((a, b) => a.t - b.t);
}
