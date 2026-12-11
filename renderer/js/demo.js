// Datos DEMO: partidas sintéticas con la misma forma que las reales (para ver la app sin API key válida)
import { S } from './core.js';

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const POOLS = {
  TOP: ['Ornn', 'Sett', 'Camille', 'Jax', 'Aatrox', 'Malphite', 'KSante', 'Fiora', 'Gnar', 'Renekton'],
  JUNGLE: ['LeeSin', 'Viego', 'Elise', 'Graves', 'Sejuani', 'Nidalee', 'Khazix', 'Vi', 'Nocturne', 'Amumu'],
  MIDDLE: ['Ahri', 'Sylas', 'Viktor', 'Orianna', 'Syndra', 'Zed', 'Akali', 'Yasuo', 'Lux', 'Azir'],
  BOTTOM: ['Jinx', 'Kaisa', 'Ezreal', 'Jhin', 'Caitlyn', 'Ashe', 'Vayne', 'Draven', 'Xayah', 'Lucian'],
  UTILITY: ['Lulu', 'Nautilus', 'Thresh', 'Leona', 'Rakan', 'Karma', 'Yuumi', 'Pyke', 'Braum', 'Alistar'],
};
// Preferencias de cada jugador (pesos): da personalidad a cada card
const MAINS = {
  TOP: [5, 4, 3, 2, 2, 1, 1, 1, 1, 1], JUNGLE: [5, 4, 3, 3, 2, 2, 1, 1, 1, 1], MIDDLE: [6, 4, 3, 2, 2, 1, 1, 1, 1, 1],
  BOTTOM: [6, 4, 3, 2, 2, 1, 1, 1, 1, 1], UTILITY: [6, 4, 3, 2, 2, 1, 1, 1, 1, 1],
};
const ICONS = [22, 12, 7, 19, 26];
const BASE = { // k, d, a, cs/min, dmgShare, vision/min
  TOP: [4.6, 4.4, 5.2, 7.0, 0.23, 0.75], JUNGLE: [5.4, 4.7, 8.0, 5.6, 0.17, 1.1], MIDDLE: [6.4, 4.3, 7.0, 7.4, 0.26, 0.9],
  BOTTOM: [7.0, 4.7, 6.5, 8.3, 0.30, 0.9], UTILITY: [1.6, 5.1, 12.5, 1.3, 0.07, 2.0],
};
// Sinergias ocultas que el análisis debería descubrir
const COMBO = { 'Jinx|Lulu': 0.16, 'Kaisa|Nautilus': 0.10, 'Ahri|Viego': 0.10, 'Sett|Leona': 0.06, 'Ezreal|Yuumi': -0.14, 'Fiora|Thresh': -0.08 };
const CHAMP_ADJ = { Ornn: 0.06, Camille: 0.03, Fiora: -0.12, Yasuo: -0.1, Jinx: 0.05, Yuumi: -0.08, Lulu: 0.05, Viego: 0.05 };
const DOW_ADJ = [0, 0.02, 0.0, 0.03, -0.1, -0.12, 0.05]; // lun..dom

// posición de una muerte: más probable en la mitad del mapa rival
function deathPos(R, teamId) {
  let x = 800 + R() * 13200, y = 800 + R() * 13200;
  const rivalHalf = teamId === 100 ? x + y > 14870 : x + y < 14870;
  if (!rivalHalf && R() < 0.5) { x = 14870 - x; y = 14870 - y; }
  return [Math.round(x), Math.round(y)];
}

function makeTl(R, parts, usSide, win, mins, teams) {
  const N = Math.floor(mins) + 1, g = [], x = [], c = [];
  const throwFlag = !win && R() < 0.3, comeFlag = win && R() < 0.2;
  const peakMin = 16 + Math.floor(R() * 10), final = 4000 + R() * 6000;
  const bias = parts.map(() => (R() - 0.5) * 1000);
  for (let m = 0; m < N; m++) {
    let lead = (win ? 1 : -1) * final * Math.pow(m / mins, 1.6) + (R() - 0.5) * 700;
    if (throwFlag) lead += 5500 * Math.exp(-Math.pow(m - peakMin, 2) / 60);
    if (comeFlag) lead -= 5000 * Math.exp(-Math.pow(m - 12, 2) / 50);
    const gg = [], xx = [], cc = [];
    parts.forEach((p, i) => {
      const ours = p.teamId === usSide, f = m / mins;
      gg.push(Math.round(500 + (p.gold - 500) * Math.pow(f, 1.05) + (ours ? lead : -lead) / 10 + bias[i] * Math.min(1, m / 15)));
      xx.push(Math.round(19000 * f * (0.9 + R() * 0.2))); cc.push(Math.round(p.cs * f));
    });
    g.push(gg); x.push(xx); c.push(cc);
  }
  const kills = [], mon = [], bld = [];
  parts.forEach((p, i) => {
    for (let k = 0; k < p.d; k++) {
      const killer = parts.map((q, j) => (q.teamId !== p.teamId ? j : -1)).filter((j) => j >= 0);
      const pos = deathPos(R, p.teamId);
      kills.push([Math.round(150 + R() * (mins * 60 - 180)), killer[Math.floor(R() * killer.length)] + 1, i + 1, Math.floor(R() * 4), pos[0], pos[1]]);
    }
  });
  if (throwFlag) {
    const ours = parts.map((p, i) => (p.teamId === usSide ? i : -1)).filter((i) => i >= 0), t0 = peakMin * 60 + 40;
    for (let k = 0; k < 3; k++) { const pos = deathPos(R, usSide); kills.push([t0 + k * 7, 2, ours[k] + 1, 2, pos[0], pos[1]]); }
    mon.push([t0 + 90, usSide === 100 ? 200 : 100, 'BARON_NASHOR', '']);
  }
  teams.forEach((t) => {
    for (let k = 0; k < t.obj.dragon; k++) mon.push([360 + k * 330 + Math.round(R() * 60), t.teamId, 'DRAGON', 'FIRE_DRAGON']);
    if (t.obj.baron) mon.push([Math.round(1300 + R() * 700), t.teamId, 'BARON_NASHOR', '']);
    if (t.obj.herald) mon.push([Math.round(500 + R() * 300), t.teamId, 'RIFTHERALD', '']);
    const other = teams.find((o) => o !== t).teamId;
    for (let k = 0; k < t.obj.tower; k++) bld.push([Math.round(500 + R() * (mins * 60 - 560)), other, 'TOWER_BUILDING']);
  });
  kills.sort((a, b) => a[0] - b[0]); mon.sort((a, b) => a[0] - b[0]); bld.sort((a, b) => a[0] - b[0]);
  const wd = [], wk = [];
  parts.forEach((p, i) => {
    const n = Math.round(mins * (p.pos === 'UTILITY' ? 1.1 : 0.35) * (0.7 + R() * 0.6));
    for (let k = 0; k < n; k++) wd.push([Math.round(90 + R() * (mins * 60 - 120)), i + 1, 'YELLOW_TRINKET']);
    const nk = Math.round(mins * (p.pos === 'UTILITY' ? 0.2 : 0.07) * (0.5 + R()));
    for (let k = 0; k < nk; k++) wk.push([Math.round(120 + R() * (mins * 60 - 150)), i + 1, 'YELLOW_TRINKET']);
  });
  wd.sort((a, b) => a[0] - b[0]); wk.sort((a, b) => a[0] - b[0]);
  return { v: 2, g, x, c, kills, mon, bld, wd, wk };
}

export function makeDemo() {
  const R = rng(20241120);
  const pick = (arr, w) => { const t = w ? w.reduce((a, b) => a + b, 0) : arr.length; let x = R() * t; for (let i = 0; i < arr.length; i++) { x -= w ? w[i] : 1; if (x <= 0) return arr[i]; } return arr[arr.length - 1]; };
  const keyOf = (name) => { const c = Object.values(S.champs).find((c) => c.id.toLowerCase() === name.toLowerCase()); return c ? c.key : null; };
  const pools = Object.fromEntries(Object.entries(POOLS).map(([r, a]) => [r, a.map((n, i) => ({ n, k: keyOf(n), w: MAINS[r][i] })).filter((x) => x.k)]));
  const randChamp = (role) => pick(pools[role].map((x) => x), pools[role].map((x) => x.w));

  const roles = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
  const names = [['AhogandoPenas', 'EUW'], ['ReportaMiVida', 'Solo'], ['Thairy', 'EUW'], ['Ondoo89', 'EUW'], ['TURUTA GALÁCTICA', 'EUW']];
  const tiers = [['GOLD', 'II', 47], ['PLATINUM', 'IV', 12], ['EMERALD', 'IV', 63], ['GOLD', 'I', 88], ['PLATINUM', 'III', 31]];
  const skill = [0.0, 0.04, 0.06, 0.02, -0.02];
  const profiles = names.map(([gameName, tagLine], i) => {
    const [tier, rank, lp] = tiers[i]; const w = 90 + Math.floor(R() * 90), l = 80 + Math.floor(R() * 80);
    return {
      role: roles[i], gameName, tagLine, puuid: 'demo-' + i, level: 180 + Math.floor(R() * 320), iconId: ICONS[i],
      ranks: [{ queue: 'RANKED_SOLO_5x5', tier, rank, lp, wins: w, losses: l }, { queue: 'RANKED_FLEX_SR', tier: i % 2 ? 'SILVER' : 'GOLD', rank: 'III', lp: 20 + i * 11, wins: 40 + i * 5, losses: 32 + i * 3 }],
      mastery: pools[roles[i]].slice(0, 6).map((x, j) => ({ championId: +x.k, level: 7 - Math.min(j, 3), points: Math.round(240000 / (1 + j * 0.7) + R() * 20000) })),
    };
  });

  // fotos del rango de las últimas semanas (en la app real las va guardando cada sincronización)
  const TI = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND'], DV = ['IV', 'III', 'II', 'I'];
  profiles.forEach((p) => {
    const s = p.ranks[0], end = TI.indexOf(s.tier) * 400 + DV.indexOf(s.rank) * 100 + s.lp;
    let v = end; const pts = [];
    for (let k = 0; k < 14; k++) { pts.unshift(v); v = Math.max(0, v - Math.round((R() - 0.42) * 60)); }
    p.lpHist = pts.map((x, k) => ({ t: Date.now() - (13 - k) * 5 * 864e5, queue: 'RANKED_SOLO_5x5', tier: TI[Math.floor(x / 400)], rank: DV[Math.floor((x % 400) / 100)], lp: x % 100 }));
  });
  const now = Date.now(), matches = [];
  let id = 7000000000;
  const mkParticipant = (puuid, name, tag, role, ch, teamId, win, mins, tk) => {
    const [k, d, a, csm, ds, vs] = BASE[role];
    const sw = win ? 1.18 : 0.82, sl = win ? 0.8 : 1.25;
    const kk = Math.max(0, Math.round(k * sw * (0.6 + R() * 0.8))), dd = Math.max(0, Math.round(d * sl * (0.55 + R() * 0.9))), aa = Math.max(0, Math.round(a * sw * (0.6 + R() * 0.8)));
    return {
      puuid, name, tag, championId: +ch.k, champ: ch.n, teamId, pos: role, win, k: kk, d: dd, a: aa,
      cs: Math.round(csm * mins * (0.85 + R() * 0.3) * (win ? 1.04 : 0.96)), gold: Math.round((9500 + (role === 'UTILITY' ? -3200 : 1200)) * mins / 30 * (win ? 1.1 : 0.9) * (0.9 + R() * 0.2)),
      dmg: Math.round(mins * 1000 * ds * 3.1 * (0.7 + R() * 0.6) * (win ? 1.1 : 0.9)), taken: Math.round(mins * 780 * (0.7 + R() * 0.6)),
      vis: Math.round(vs * mins * (0.7 + R() * 0.6)), wards: Math.round(mins * 0.5), cwards: Math.round(mins / 10 + R() * 2), lvl: 15 + Math.round(R() * 3),
      fb: R() < 0.07, solo: R() < 0.2 ? 1 : 0, obj: Math.round(R() * 9000), cc: Math.round(R() * 40), heal: role === 'UTILITY' ? Math.round(R() * 6000) : 0,
      perk: [8005, 8112, 8010, 8229, 8021, 8437, 8214][Math.floor(R() * 7)], items: [3031, 3153, 3089, 3157, 6672, 3078, 3071, 3036, 3115, 3020, 3157, 3065].sort(() => R() - 0.5).slice(0, 5),
    };
  };

  const build = (memberIdx, queue, start) => {
    const usSide = R() < 0.5 ? 100 : 200, them = usSide === 100 ? 200 : 100;
    const ours = {};
    memberIdx.forEach((i) => { ours[roles[i]] = { i, ch: randChamp(roles[i]) }; });
    roles.forEach((r) => { if (!ours[r]) ours[r] = { i: -1, ch: randChamp(r) }; });
    // probabilidad de victoria
    let p = 0.5 + 0.035 * (memberIdx.length - 2);
    memberIdx.forEach((i) => { p += skill[i] / 2 + (CHAMP_ADJ[ours[roles[i]].ch.n] || 0) / 2; });
    for (const [k, v] of Object.entries(COMBO)) { const [a, b] = k.split('|'); if (roles.some((r) => ours[r].ch.n === a && ours[r].i >= 0) && roles.some((r) => ours[r].ch.n === b && ours[r].i >= 0)) p += v; }
    const dow = (new Date(start).getDay() + 6) % 7; p += DOW_ADJ[dow];
    const mins = 20 + R() * 20;
    // el equipo es de snowball: más victorias en partidas cortas
    p += (30 - mins) * 0.006;
    const win = R() < Math.max(0.12, Math.min(0.88, p));
    const parts = [];
    roles.forEach((r) => {
      const o = ours[r];
      const pr = o.i >= 0 ? profiles[o.i] : null;
      parts.push(mkParticipant(pr ? pr.puuid : 'x-' + id + r, pr ? pr.gameName : 'Invocador', pr ? pr.tagLine : '', r, o.ch, usSide, win, mins));
      parts.push(mkParticipant('y-' + id + r, 'Rival', 'EUW', r, randChamp(r), them, !win, mins));
    });
    const tObj = (w) => {
      const f = w ? 1 : 0.55;
      return { baron: w ? (R() < 0.55 ? 1 : 0) : (R() < 0.15 ? 1 : 0), dragon: Math.round((w ? 3.1 : 1.6) * (0.5 + R())), herald: R() < 0.5 * f ? 1 : 0, grubs: Math.round(R() * 3 * f), tower: Math.round((w ? 8 : 3) * (0.7 + R() * 0.5)), inhib: w ? 1 + Math.round(R() * 2) : Math.round(R() * 0.8), firstDragon: R() < (w ? 0.66 : 0.32), firstBaron: false, firstTower: R() < (w ? 0.7 : 0.28), firstBlood: R() < (w ? 0.58 : 0.4) };
    };
    const allCh = Object.values(pools).flat();
    const bans = () => Array.from({ length: 5 }, () => +allCh[Math.floor(R() * allCh.length)].k);
    const teams = [{ teamId: usSide, win, bans: bans(), obj: tObj(win) }, { teamId: them, win: !win, bans: bans(), obj: tObj(!win) }];
    // los rivales baneaban a menudo a Jinx y Lulu
    if (R() < 0.45) teams[1].bans[0] = +keyOf('Jinx'); if (R() < 0.3) teams[1].bans[1] = +keyOf('Lulu');
    return { id: 'EUW1_' + id++, queue, start, dur: Math.round(mins * 60), version: start < now - 40 * 86400000 ? '16.20' : start < now - 20 * 86400000 ? '16.21' : '16.22', teams: teams.sort((a, b) => a.teamId - b.teamId), participants: parts, tl: makeTl(R, parts, usSide, win, mins, teams) };
  };

  const rndStart = (daysBack) => { const d = new Date(now - daysBack * 86400000); d.setHours(19 + Math.floor(R() * 6), Math.floor(R() * 60)); return d.getTime() > now ? now - 3600000 * (1 + R() * 5) : d.getTime(); };
  // partidas premade
  for (let g = 0; g < 135; g++) {
    const r = R(); const n = r < 0.18 ? 2 : r < 0.46 ? 3 : r < 0.72 ? 4 : 5;
    let idxs = [0, 1, 2, 3, 4];
    if (n < 5) { // support+adc suelen ir juntos
      idxs = R() < 0.55 ? [3, 4, ...[0, 1, 2].sort(() => R() - 0.5)] : idxs.sort(() => R() - 0.5);
      idxs = idxs.slice(0, n);
    }
    const q = R() < 0.55 ? 440 : R() < 0.75 ? 400 : R() < 0.5 ? 420 : 700;
    matches.push(build(idxs, q, rndStart(Math.floor(g * 0.42 + R() * 2))));
  }
  // partidas en solitario (ranked) de cada uno
  for (let i = 0; i < 5; i++) for (let g = 0; g < 14; g++) matches.push(build([i], 420, rndStart(1 + g * 1.8 + R() * 2)));
  matches.sort((a, b) => b.start - a.start);
  return { profiles, matches, fetchedAt: Date.now(), errors: [], platform: 'euw1' };
}
