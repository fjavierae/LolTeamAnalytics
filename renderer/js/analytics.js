// Motor de estadísticas del premade
import { playsRole } from './roomfit.js';
import { S, ROLES, ROLE_NAME, champ, clamp, pct, f1, pname, wilson } from './core.js';
// muestra a la vista: cuántas partidas y entre qué valores puede estar el win rate real (un 40 % en 10 partidas no significa nada)
const ciTxt = (wr, g) => { const [lo, hi] = wilson(Math.round(wr * g), g); return `${g} partidas, el real podría estar entre ${Math.round(lo * 100)}% y ${Math.round(hi * 100)}%`; };
import { archetype, ARCH } from './meta.js';

// Referencias típicas por rol (para puntuar sin depender de nada externo)
const BENCH = {
  TOP: { csm: 7.0, dsh: 0.22, vspm: 0.8, kp: 0.50 },
  JUNGLE: { csm: 5.6, dsh: 0.17, vspm: 1.1, kp: 0.62 },
  MIDDLE: { csm: 7.3, dsh: 0.25, vspm: 0.9, kp: 0.60 },
  BOTTOM: { csm: 8.0, dsh: 0.29, vspm: 0.9, kp: 0.60 },
  UTILITY: { csm: 1.2, dsh: 0.09, vspm: 2.5, kp: 0.68 },
};
export const RADAR_AXES = ['KDA', 'Farmeo', 'Daño', 'Visión', 'Participación', 'Supervivencia'];

export function prepare() {
  const idx = new Map(S.profiles.map((p, i) => [p.puuid, i]));
  for (const m of S.matches) {
    const by = { 100: [], 200: [] };
    for (const p of m.participants) { const i = idx.get(p.puuid); if (i !== undefined) (by[p.teamId] ||= []).push({ pi: i, p }); }
    const us = by[100].length >= by[200].length ? 100 : 200;
    m.us = us; m.members = by[us]; m.n = m.members.length;
    m.win = !!m.participants.find((p) => p.teamId === us)?.win;
    m.ourTeam = m.teams.find((t) => t.teamId === us) || m.teams[0];
    m.theirTeam = m.teams.find((t) => t.teamId !== us) || m.teams[1];
    m.enemies = m.participants.filter((p) => p.teamId !== us);
    m.mins = m.dur / 60;
    const tk = {}, td = {};
    for (const p of m.participants) { tk[p.teamId] = (tk[p.teamId] || 0) + p.k; td[p.teamId] = (td[p.teamId] || 0) + p.dmg; }
    for (const p of m.participants) { p.kp = tk[p.teamId] ? (p.k + p.a) / tk[p.teamId] : 0; p.dsh = td[p.teamId] ? p.dmg / td[p.teamId] : 0; }
    for (const x of m.members) x.opp = x.p.pos ? m.enemies.find((e) => e.pos === x.p.pos) || null : null;
  }
  S.matches.sort((a, b) => b.start - a.start);
}

export const inRange = (m) => (S.filters.range === 'all' || m.start >= Date.now() - (+S.filters.range) * 864e5) && (S.filters.patch === 'all' || m.version === S.filters.patch);
const qOk = (m) => {
  if (!inRange(m)) return false;
  const q = S.filters.queue;
  if (q === 'all') return true;
  if (q === 'normal') return m.queue === 400 || m.queue === 430 || m.queue === 490 || m.queue === 480;
  return m.queue === +q;
};

export function agg(list) {
  const s = { g: 0, w: 0, k: 0, d: 0, a: 0, cs: 0, mins: 0, dmg: 0, gold: 0, vis: 0, kp: 0, dsh: 0, solo: 0, fb: 0 };
  for (const { m, p } of list) {
    s.g++; s.w += p.win ? 1 : 0; s.k += p.k; s.d += p.d; s.a += p.a; s.cs += p.cs; s.mins += m.mins;
    s.dmg += p.dmg; s.gold += p.gold; s.vis += p.vis; s.kp += p.kp; s.dsh += p.dsh; s.solo += p.solo; s.fb += p.fb ? 1 : 0;
  }
  const g = s.g || 1;
  return {
    ...s, wr: s.g ? s.w / s.g : 0, kda: (s.k + s.a) / Math.max(1, s.d), csm: s.mins ? s.cs / s.mins : 0,
    dpm: s.mins ? s.dmg / s.mins : 0, gpm: s.mins ? s.gold / s.mins : 0, vspm: s.mins ? s.vis / s.mins : 0,
    kpAvg: s.kp / g, dshAvg: s.dsh / g, deaths: s.d / g, kills: s.k / g, assists: s.a / g, avgMins: s.mins / g,
  };
}

export const smooth = (w, g) => (w + 2) / (g + 4); // win rate suavizado (prior 50%)

function radarOf(a, role) {
  const b = BENCH[role] || BENCH.MIDDLE;
  if (!a.g) return [0, 0, 0, 0, 0, 0];
  const farm = role === 'UTILITY' ? clamp((a.assists / Math.max(1, a.deaths)) / 4.5 * 85, 0, 100) : clamp(a.csm / b.csm * 85, 0, 100);
  return [
    clamp(a.kda / 4.5 * 80, 0, 100), farm, clamp(a.dshAvg / b.dsh * 85, 0, 100),
    clamp(a.vspm / b.vspm * 85, 0, 100), clamp(a.kpAvg / b.kp * 85, 0, 100), clamp(100 - a.deaths * 11, 0, 100),
  ];
}

export const execScore = (a, role) => radarOf(a, role).reduce((x, v) => x + v, 0) / 6;

export function compute() {
  RDkey = ''; // los datos por rol se recalculan
  const games = S.matches.filter(qOk);
  const team = games.filter((m) => m.n >= S.filters.min);
  const multi = games.filter((m) => m.n >= 2);
  const N = S.profiles.length;
  const T = { games, team, multi };

  // --- jugadores
  T.players = S.profiles.map((prof, pi) => {
    // Solo partidas jugadas en su posición asignada (si la partida no informa posición, se cuenta)
    const list = games.map((m) => { const x = m.members.find((y) => y.pi === pi); return x && (!x.p.pos || x.p.pos === prof.role) ? { m, p: x.p } : null; }).filter(Boolean);
    const a = agg(list);
    const byChamp = new Map();
    for (const it of list) { const k = it.p.championId; if (!byChamp.has(k)) byChamp.set(k, []); byChamp.get(k).push(it); }
    const champs = [...byChamp.entries()].map(([id, l]) => ({ id: +id, ...agg(l), sm: smooth(l.filter((x) => x.p.win).length, l.length) }))
      .sort((x, y) => y.g - x.g || y.wr - x.wr);
    // Solo Q individual (cola 420 sin acompañantes) vs premade (2+ jugadores), por campeón y sin filtro de cola
    const spl = new Map();
    for (const m of S.matches) {
      const x = m.members.find((y) => y.pi === pi);
      if (!x || (x.p.pos && x.p.pos !== prof.role) || !inRange(m)) continue;
      const e = spl.get(x.p.championId) || { solo: [], prem: [], norm: [] };
      if (m.queue === 420 && m.n === 1) e.solo.push({ m, p: x.p });
      else if ([400, 430, 490].includes(m.queue) && m.n === 1) e.norm.push({ m, p: x.p });
      else if (m.n >= 2) e.prem.push({ m, p: x.p });
      spl.set(x.p.championId, e);
    }
    const split = new Map([...spl].map(([id, e]) => [id, { solo: agg(e.solo), prem: agg(e.prem), norm: agg(e.norm), ind: agg([...e.solo, ...e.norm]) }]));
    const rad = radarOf(a, prof.role);
    const withMates = S.profiles.map((_, pj) => {
      if (pj === pi) return null;
      const l = list.filter((it) => it.m.members.some((x) => x.pi === pj));
      return { pj, g: l.length, w: l.filter((x) => x.p.win).length, wr: l.length ? l.filter((x) => x.p.win).length / l.length : 0 };
    });
    const main = champs[0]?.id ?? prof.mastery?.[0]?.championId ?? 266;
    return { pi, list, a, champs, split, rad, score: rad.reduce((s, v) => s + v, 0) / 6, withMates, main };
  });

  // --- equipo
  const ta = { g: team.length, w: team.filter((m) => m.win).length };
  ta.wr = ta.g ? ta.w / ta.g : 0;
  ta.avgMins = team.length ? team.reduce((s, m) => s + m.mins, 0) / team.length : 0;
  const tk = team.reduce((s, m) => { for (const x of m.members) { s.k += x.p.k; s.d += x.p.d; s.a += x.p.a; } return s; }, { k: 0, d: 0, a: 0 });
  ta.kda = (tk.k + tk.a) / Math.max(1, tk.d);
  T.ta = ta;
  const rec = [...team].sort((a, b) => b.start - a.start);
  T.form = rec.slice(0, 10).map((m) => m.win);
  let streak = 0; for (const m of rec) { if (m.win === rec[0].win) streak++; else break; }
  T.streak = rec.length ? { win: rec[0].win, n: streak } : { win: true, n: 0 };
  T.mvp = [...T.players].sort((a, b) => b.score - a.score)[0];

  // --- dúos
  T.duo = Array.from({ length: N }, () => Array.from({ length: N }, () => ({ g: 0, w: 0 })));
  for (const m of multi) for (const x of m.members) for (const y of m.members) if (x.pi !== y.pi) { const c = T.duo[x.pi][y.pi]; c.g++; if (m.win) c.w++; }
  T.duoList = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const c = T.duo[i][j]; if (c.g) T.duoList.push({ i, j, ...c, wr: c.w / c.g, sm: smooth(c.w, c.g) }); }
  T.duoList.sort((a, b) => b.sm - a.sm);

  // --- combos de campeones (parejas dentro de la misma partida)
  const cm = new Map();
  for (const m of multi) {
    for (let a = 0; a < m.members.length; a++) for (let b = a + 1; b < m.members.length; b++) {
      let x = m.members[a], y = m.members[b];
      if (x.pi > y.pi) [x, y] = [y, x];
      const key = `${x.pi}:${x.p.championId}|${y.pi}:${y.p.championId}`;
      let c = cm.get(key); if (!c) { c = { a: { pi: x.pi, id: x.p.championId }, b: { pi: y.pi, id: y.p.championId }, g: 0, w: 0 }; cm.set(key, c); }
      c.g++; if (m.win) c.w++;
    }
  }
  T.combos = [...cm.values()].map((c) => ({ ...c, wr: c.w / c.g, sm: smooth(c.w, c.g) }));
  T.bestCombos = T.combos.filter((c) => c.g >= 2).sort((a, b) => b.sm - a.sm || b.g - a.g).slice(0, 8);
  T.worstCombos = T.combos.filter((c) => c.g >= 3 && c.wr < 0.45).sort((a, b) => a.sm - b.sm).slice(0, 4);

  T.comboMap = new Map(T.combos.map((c) => [`${c.a.pi}:${c.a.id}|${c.b.pi}:${c.b.id}`, c]));
  const mu = new Map();
  for (const m of multi) for (const x of m.members) if (x.opp && ['TOP', 'JUNGLE', 'MIDDLE'].includes(S.profiles[x.pi].role)) { const k = `${x.pi}:${x.p.championId}|${x.opp.championId}`; const c = mu.get(k) || { g: 0, w: 0 }; c.g++; if (m.win) c.w++; mu.set(k, c); }
  T.matchups = mu;

  // --- tamaño del premade
  T.sizes = [2, 3, 4, 5].map((n) => { const l = multi.filter((m) => m.n === n); return { n, g: l.length, w: l.filter((m) => m.win).length, wr: l.length ? l.filter((m) => m.win).length / l.length : 0 }; });

  // --- objetivos
  const keys = ['dragon', 'baron', 'herald', 'grubs', 'tower', 'inhib'];
  T.obj = { avg: {}, enemy: {}, first: {} };
  for (const k of keys) {
    T.obj.avg[k] = team.length ? team.reduce((s, m) => s + (m.ourTeam?.obj[k] || 0), 0) / team.length : 0;
    T.obj.enemy[k] = team.length ? team.reduce((s, m) => s + (m.theirTeam?.obj[k] || 0), 0) / team.length : 0;
  }
  for (const [k, label] of [['firstBlood', 'Primera sangre'], ['firstDragon', 'Primer dragón'], ['firstTower', 'Primera torre'], ['firstBaron', 'Primer barón']]) {
    const yes = team.filter((m) => m.ourTeam?.obj[k]), no = team.filter((m) => !m.ourTeam?.obj[k]);
    T.obj.first[k] = { label, yes: yes.length, wrYes: yes.length ? yes.filter((m) => m.win).length / yes.length : NaN, no: no.length, wrNo: no.length ? no.filter((m) => m.win).length / no.length : NaN };
  }

  // --- duración, día y hora
  const bucket = (arr, fn, labels) => labels.map((label, i) => { const l = arr.filter((m) => fn(m) === i); return { label, g: l.length, w: l.filter((m) => m.win).length, wr: l.length ? l.filter((m) => m.win).length / l.length : NaN }; });
  T.dur = bucket(team, (m) => (m.mins < 25 ? 0 : m.mins < 30 ? 1 : m.mins < 36 ? 2 : 3), ['< 25 min', '25–30', '30–36', '36+ min']);
  T.day = bucket(team, (m) => (new Date(m.start).getDay() + 6) % 7, ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']);
  T.hour = bucket(team, (m) => { const h = new Date(m.start).getHours(); return h < 6 ? 3 : h < 14 ? 0 : h < 20 ? 1 : 2; }, ['Mañana', 'Tarde', 'Noche', 'Madrugada']);

  // --- rivales
  const en = new Map();
  for (const m of team) for (const e of m.enemies) { const c = en.get(e.championId) || { id: e.championId, g: 0, w: 0 }; c.g++; if (m.win) c.w++; en.set(e.championId, c); }
  T.enemy = [...en.values()].map((c) => ({ ...c, wr: c.w / c.g, sm: smooth(c.w, c.g) }));
  T.nemesis = T.enemy.filter((c) => c.g >= 3).sort((a, b) => a.sm - b.sm).slice(0, 6);
  T.easy = T.enemy.filter((c) => c.g >= 3).sort((a, b) => b.sm - a.sm).slice(0, 6);
  const bn = new Map();
  for (const m of team) for (const id of m.theirTeam?.bans || []) bn.set(id, (bn.get(id) || 0) + 1);
  T.bannedAgainst = [...bn.entries()].map(([id, n]) => ({ id, n, rate: n / Math.max(1, team.length) })).sort((a, b) => b.n - a.n).slice(0, 8);
  const bo = new Map();
  for (const m of team) for (const id of m.ourTeam?.bans || []) bo.set(id, (bo.get(id) || 0) + 1);
  T.bannedByUs = [...bo.entries()].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n).slice(0, 8);

  T.insights = insights(T);
  S.T = T;
  return T;
}

function insights(T) {
  const out = [];
  const add = (kind, icon, title, text) => out.push({ kind, icon, title, text });
  const P = S.profiles;
  const nm = (i) => pname(i);

  const duos = T.duoList.filter((d) => d.g >= 4);
  if (duos.length) {
    const b = duos[0];
    add('good', 'link', 'Vuestro mejor dúo', `<b>${nm(b.i)}</b> + <b>${nm(b.j)}</b> ganan el <b>${pct(b.wr)}</b> de las partidas juntos (${ciTxt(b.wr, b.g)}).${b.g < 12 ? ' <i>Muestra corta: tómalo como indicio.</i>' : ''} Buscad fases de línea que los conecten.`);
    const w = duos[duos.length - 1];
    if (w !== b && w.wr < 0.47 && w.g >= 12 && wilson(Math.round(w.wr * w.g), w.g)[1] < 0.58) add('warn', 'alert', 'Sinergia por pulir', `<b>${nm(w.i)}</b> + <b>${nm(w.j)}</b> solo ganan el <b>${pct(w.wr)}</b> (${ciTxt(w.wr, w.g)}). Revisad qué campeones juegan en esas partidas o coordinad mejor el roaming.`);
  }

  const s5 = T.sizes.find((s) => s.n === 5), s3 = T.sizes.find((s) => s.n === 3);
  if (s5 && s5.g >= 4) {
    const rest = T.sizes.filter((s) => s.n < 5).reduce((a, s) => ({ g: a.g + s.g, w: a.w + s.w }), { g: 0, w: 0 });
    if (rest.g >= 4) {
      const d = s5.wr - rest.w / rest.g;
      add(d >= 0 ? 'good' : 'warn', 'users', d >= 0 ? 'Jugar los cinco os hace más fuertes' : 'Los cinco juntos rinden menos',
        `Con el equipo completo ganáis <b>${pct(s5.wr)}</b> frente a <b>${pct(rest.w / rest.g)}</b> con 2–4 jugadores (${s5.g} vs ${rest.g} partidas).`);
    }
  } else if (s3 && s3.g >= 6) add('tip', 'users', 'Muestra de 5 premade baja', `Solo ${s5?.g || 0} partidas con los cinco. Jugad más en 5 para obtener datos de sinergia fiables.`);

  const d = T.dur;
  const early = d.slice(0, 2).reduce((a, x) => ({ g: a.g + x.g, w: a.w + x.w }), { g: 0, w: 0 });
  const late = d.slice(2).reduce((a, x) => ({ g: a.g + x.g, w: a.w + x.w }), { g: 0, w: 0 });
  if (early.g >= 6 && late.g >= 6) {
    const e = early.w / early.g, l = late.w / late.g;
    if (Math.abs(e - l) > 0.1) add('tip', 'clock', e > l ? 'Sois un equipo de snowball' : 'Escaláis mejor en late',
      e > l ? `Ganáis <b>${pct(e)}</b> si acaba antes de 30 min y solo <b>${pct(l)}</b> después. Cerrad la partida tras ganar ventaja, no la alarguéis.`
        : `Ganáis <b>${pct(l)}</b> en partidas largas frente a <b>${pct(e)}</b> en cortas. Jugad seguros hasta los objetivos grandes y no forcéis early.`);
  }

  const fd = T.obj.first.firstDragon, ft = T.obj.first.firstTower;
  if (fd.yes >= 5 && fd.no >= 5 && fd.wrYes - fd.wrNo > 0.12) add('tip', 'dragon', 'El primer dragón es clave', `Con el primer dragón ganáis <b>${pct(fd.wrYes)}</b>, sin él <b>${pct(fd.wrNo)}</b>. Preparad visión y prioridad bot desde el minuto 4.`);
  else if (ft.yes >= 5 && ft.no >= 5 && ft.wrYes - ft.wrNo > 0.12) add('tip', 'tower', 'La primera torre decide', `Tomándola ganáis <b>${pct(ft.wrYes)}</b>; si no, <b>${pct(ft.wrNo)}</b>. Jugad la fase de líneas para conseguir placas y torre.`);

  // jugadores
  const sup = T.players.find((p) => P[p.pi].role === 'UTILITY');
  if (sup && sup.a.g >= 5 && sup.a.vspm < BENCH.UTILITY.vspm * 0.85)
    add('warn', 'eye', 'Más visión desde el support', `<b>${nm(sup.pi)}</b> hace <b>${f1(sup.a.vspm, 2)}</b> de visión/min (referencia ~${BENCH.UTILITY.vspm}). Más guardianes de control antes de dragón y barón.`);
  const dead = [...T.players].filter((p) => p.a.g >= 5).sort((a, b) => b.a.deaths - a.a.deaths)[0];
  if (dead && dead.a.deaths > 5.3) add('warn', 'skull', 'Demasiadas muertes', `<b>${nm(dead.pi)}</b> muere <b>${f1(dead.a.deaths)}</b> veces por partida. Cada muerte evitada regala oro y objetivos al rival.`);
  const farm = T.players.filter((p) => p.a.g >= 5 && P[p.pi].role !== 'UTILITY').map((p) => ({ p, r: p.a.csm / BENCH[P[p.pi].role].csm })).sort((a, b) => a.r - b.r)[0];
  if (farm && farm.r < 0.88) add('tip', 'coin', 'Margen de mejora en farmeo', `<b>${nm(farm.p.pi)}</b> promedia <b>${f1(farm.p.a.csm)}</b> CS/min (${ROLE_NAME[P[farm.p.pi].role]} ~${BENCH[P[farm.p.pi].role].csm}). Practicar last-hit son victorias gratis.`);
  const mvp = T.mvp;
  if (mvp && mvp.a.g >= 5) add('good', 'star', 'MVP del equipo', `<b>${nm(mvp.pi)}</b> lidera el rendimiento global (${f1(mvp.score, 0)}/100) con <b>${f1(mvp.a.kda)}</b> KDA.`);

  // campeones
  const bestChamp = T.players.flatMap((p) => p.champs.filter((c) => c.g >= 4).map((c) => ({ ...c, pi: p.pi }))).sort((a, b) => b.sm - a.sm)[0];
  if (bestChamp) add('good', 'swords', 'Pick de confianza', `<b>${nm(bestChamp.pi)}</b> con <b>${champ(bestChamp.id).name}</b>: ${pct(bestChamp.wr)} (${ciTxt(bestChamp.wr, bestChamp.g)}).${bestChamp.g < 10 ? ' <i>Muestra corta.</i>' : ' Priorizadlo en draft.'}`);
  const badChamp = T.players.flatMap((p) => p.champs.filter((c) => c.g >= 4 && c.wr < 0.4).map((c) => ({ ...c, pi: p.pi }))).sort((a, b) => a.sm - b.sm)[0];
  if (badChamp && badChamp.g >= 8) add('warn', 'ban', 'Pick a evitar', `<b>${nm(badChamp.pi)}</b> con <b>${champ(badChamp.id).name}</b> gana solo ${pct(badChamp.wr)} (${ciTxt(badChamp.wr, badChamp.g)}). Cambiad de pool o practicadlo en normales.`);

  const bc = T.bestCombos.find((c) => c.g >= 3);
  if (bc) add('good', 'combo', 'Combo estrella', `<b>${champ(bc.a.id).name}</b> (${nm(bc.a.pi)}) + <b>${champ(bc.b.id).name}</b> (${nm(bc.b.pi)}): ${pct(bc.wr)} en ${bc.g} partidas.`);
  if (T.nemesis[0] && T.nemesis[0].g >= 3) add('warn', 'target', 'Bestia negra', `Contra <b>${champ(T.nemesis[0].id).name}</b> ganáis solo ${pct(T.nemesis[0].wr)} (${T.nemesis[0].g} partidas). Considerad banearlo o preparar un counter.`);

  const days = T.day.filter((x) => x.g >= 4).sort((a, b) => b.wr - a.wr);
  if (days.length >= 2 && days[0].wr - days[days.length - 1].wr > 0.2) add('tip', 'calendar', 'Cuándo jugáis mejor', `Los <b>${days[0].label}</b> ganáis ${pct(days[0].wr)}; los <b>${days[days.length - 1].label}</b> solo ${pct(days[days.length - 1].wr)}. Quizá toca cambiar el día de las quedadas.`);
  return out;
}

export { BENCH };

// ¿Encaja el campeón en la línea? (heurística por clase, para sugerencias basadas en maestría)
const ROLE_TAGS = {
  TOP: ['Fighter', 'Tank'], JUNGLE: ['Fighter', 'Assassin', 'Tank'], MIDDLE: ['Mage', 'Assassin'],
  BOTTOM: ['Marksman'], UTILITY: ['Support', 'Tank', 'Mage'],
};
export function roleFits(id, role) {
  const tags = champ(id).tags || [];
  return (ROLE_TAGS[role] || []).includes(tags[0]);
}

// ================= Datos de un jugador en CUALQUIER posición (para cambios de rol) =================
let RD = new Map(), RDkey = '';
export function roleData(pi, role) {
  const key = S.matches.length + '|' + S.filters.range + '|' + S.filters.patch;
  if (key !== RDkey) { RD = new Map(); RDkey = key; }
  const k = pi + ':' + role;
  if (RD.has(k)) return RD.get(k);
  const list = [];
  for (const m of S.matches) { if (!inRange(m)) continue; const x = m.members.find((y) => y.pi === pi); if (x && x.p.pos === role) list.push({ m, p: x.p }); }
  const a = agg(list), by = new Map();
  for (const it of list) { const c = it.p.championId; if (!by.has(c)) by.set(c, []); by.get(c).push(it); }
  const champs = [...by.entries()].map(([id, l]) => ({ id: +id, ...agg(l), sm: smooth(l.filter((x) => x.p.win).length, l.length) })).sort((x, y) => y.g - x.g || y.wr - x.wr);
  const r = { role, list, a, champs, g: a.g, wr: a.wr, sm: smooth(a.w, a.g) };
  RD.set(k, r);
  return r;
}
// posición asignada a un hueco del draft (por defecto, la de su jugador)
// línea efectiva de la casilla: la propuesta para un pick «flex» si lo hay (ver flex.js) o la asignada a mano / habitual
export const roleOf = (i) => (S.flexMap && S.flexMap[i]) || (S.draft && S.draft.role && S.draft.role[i]) || S.profiles[i].role;
export const inParty = (i) => !S.party || S.party.includes(i);

function champProfileRole(pi, id, role) {
  const rd = roleData(pi, role), c = rd.champs.find((x) => x.id === id);
  const base = rd.g ? rd.wr : 0.5, g = c ? c.g : 0, w = c ? c.w : 0, K = 8;
  const sm = (w + K * base) / (g + K);
  const mas = (S.profiles[pi].mastery || []).find((m) => m.championId === id) || null;
  const exec = c ? execScore(c, role) : null;
  let verdict = 'unknown';
  if (rd.g < 5) verdict = g ? 'low' : 'unknown';
  else if (g >= 4 && sm >= base + 0.05) verdict = 'strong';
  else if (g >= 3 && sm <= base - 0.06) verdict = 'risk';
  else if (g >= 3) verdict = 'ok';
  else if (g >= 1 || (mas && mas.points > 60000)) verdict = 'low';
  return { id, pi, role, offRole: true, roleG: rd.g, g, w, wr: c ? c.wr : NaN, sm, base, delta: sm - base, kda: c ? c.kda : NaN, csm: c ? c.csm : NaN, exec, mas, verdict };
}

// ================= DRAFT: dominio de un jugador con un campeón =================
export function champProfile(pi, id, asRole) {
  if (asRole && asRole !== S.profiles[pi].role) return champProfileRole(pi, id, asRole);
  const pl = S.T.players[pi], role = S.profiles[pi].role;
  const c = pl.champs.find((x) => x.id === id);
  const base = pl.a.g ? pl.a.wr : 0.5;
  const g = c ? c.g : 0, w = c ? c.w : 0, K = 8;
  const sm = (w + K * base) / (g + K); // win rate suavizado hacia la media del jugador
  const mas = (S.profiles[pi].mastery || []).find((m) => m.championId === id) || null;
  const exec = c ? execScore(c, role) : null;
  let verdict = 'unknown';
  if (g >= 4 && sm >= base + 0.05) verdict = 'strong';
  else if (g >= 3 && sm <= base - 0.06) verdict = 'risk';
  else if (g >= 3) verdict = 'ok';
  else if (g >= 1 || (mas && mas.points > 60000)) verdict = 'low';
  return { id, pi, role, offRole: false, roleG: pl.a.g, g, w, wr: c ? c.wr : NaN, sm, base, delta: sm - base, kda: c ? c.kda : NaN, csm: c ? c.csm : NaN, exec, mas, verdict };
}

const primary = (id) => (champ(id).tags || [])[0] || '';
export function analyzeDraft(ours, theirs = [], light = false) {
  const T = S.T;
  const slots = ours.map((id, i) => (id ? (inParty(i) ? { slot: i, ...champProfile(i, id, roleOf(i)) } : { slot: i, pi: i, id, random: true, role: roleOf(i), g: 0, w: 0, wr: NaN, sm: 0.5, base: 0.5, delta: 0, kda: NaN, csm: NaN, exec: null, mas: null, verdict: 'random' }) : null));
  const filledAll = slots.filter(Boolean), filled = filledAll.filter((x) => !x.random);
  const out = { slots, filled: filledAll.length };
  if (!filledAll.length) return out;
  out.base = filled.length ? filled.reduce((s, x) => s + x.sm, 0) / filled.length : 0.5;

  out.pairs = [];
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
    if (!ours[i] || !ours[j] || !inParty(i) || !inParty(j)) continue;
    const combo = T.comboMap.get(`${i}:${ours[i]}|${j}:${ours[j]}`);
    const d = T.duo[i][j];
    out.pairs.push({ i, j, a: ours[i], b: ours[j], combo: combo && combo.g >= 2 ? combo : null, duo: d.g >= 4 ? { ...d, wr: d.w / d.g } : null });
  }
  const adj = [];
  for (const p of out.pairs) { if (p.combo) adj.push(p.combo.sm - 0.5); else if (p.duo) adj.push((((p.duo.w + 2) / (p.duo.g + 4)) - 0.5) * 0.5); }
  out.synergy = adj.length ? adj.reduce((s, x) => s + x, 0) / adj.length : 0;
  out.synergyN = adj.length;

  // rivales: lo que conocemos de enfrentarnos a esos campeones
  out.enemy = [];
  theirs.forEach((id, i) => {
    if (!id) return;
    const e = T.enemy.find((x) => x.id === id);
    const mine = ours.findIndex((c, j) => c && roleOf(j) === ROLES[i] && roleOf(j) === S.profiles[j].role && inParty(j));
    const lane = mine >= 0 && i < 3 ? T.matchups.get(`${mine}:${ours[mine]}|${id}`) : null;
    out.enemy.push({ slot: i, id, g: e ? e.g : 0, wr: e ? e.wr : NaN, sm: e ? e.sm : 0.5, lane: lane ? { ...lane, wr: lane.w / lane.g } : null });
  });
  out.enemyAdj = out.enemy.length ? out.enemy.reduce((s, x) => s + (x.sm - 0.5), 0) / out.enemy.length : 0;

  out.est = clamp(out.base + 0.4 * out.synergy + 0.3 * out.enemyAdj, 0.15, 0.85);
  const games = filled.reduce((s, x) => s + x.g, 0);
  out.games = games;
  out.confidence = games < 8 ? 'Baja' : games < 25 ? 'Media' : 'Alta';

  // composición
  const tags = { Tank: 0, Fighter: 0, Mage: 0, Assassin: 0, Marksman: 0, Support: 0 };
  filledAll.forEach((x) => { const t = primary(x.id); if (t in tags) tags[t]++; });
  const ap = tags.Mage, ad = tags.Marksman + tags.Fighter + tags.Assassin, front = tags.Tank + tags.Fighter;
  out.comp = { tags, ap, ad, front };
  out.warnings = [];
  if (filledAll.length >= 4) {
    if (front < 1) out.warnings.push(['warn', 'Sin frontline: ningún tanque ni luchador. Os costará iniciar y proteger a los carries.']);
    if (ap === 0) out.warnings.push(['warn', 'Todo el daño es físico: el rival puede itemizar armadura sin penalización.']);
    if (ad === 0 && ap > 0) out.warnings.push(['warn', 'Todo el daño es mágico: fácil de contrarrestar con resistencia mágica.']);
    if (tags.Marksman + tags.Mage === 0) out.warnings.push(['tip', 'No hay un carry de daño sostenido (tirador o mago). Dependéis de burst y asesinatos.']);
  }
  const unknown = filled.filter((x) => x.verdict === 'unknown' || x.verdict === 'low').length;
  if (unknown >= 2) out.warnings.push(['warn', `${unknown} jugadores con poca o ninguna experiencia en su campeón. Es el mayor riesgo de este draft.`]);
  const risk = filled.filter((x) => x.verdict === 'risk');
  risk.forEach((x) => out.warnings.push(['warn', `${S.profiles[x.pi].gameName} gana solo ${pctS(x.wr)} con ${champ(x.id).name} (${x.g} partidas).`]));
  if (out.synergy > 0.03) out.warnings.push(['good', 'Los campeones elegidos tienen sinergias comprobadas entre sí en vuestras partidas.']);
  const strong = filled.filter((x) => x.verdict === 'strong').length;
  if (strong >= 3) out.warnings.push(['good', `${strong} jugadores están en un campeón de confianza.`]);

  if (light) return out;
  // mejoras posibles: cambiar un pick por uno mejor del mismo jugador
  const used = new Set([...ours, ...theirs, ...((S.draft && S.draft.bans) || [])].filter(Boolean));
  out.swaps = [];
  filled.forEach((x) => {
    if (x.verdict === 'strong') return;
    const pool = x.offRole ? roleData(x.pi, x.role).champs : S.T.players[x.pi].champs;
    const best = pool.filter((c) => c.g >= 3 && !used.has(c.id)).map((c) => champProfile(x.pi, c.id, x.role)).sort((a, b) => b.sm - a.sm)[0];
    if (best && best.sm - x.sm >= 0.03) out.swaps.push({ slot: x.slot, from: x, to: best, gain: best.sm - x.sm });
  });
  out.swaps.sort((a, b) => b.gain - a.gain);
  // bans recomendados: rivales que más os cuestan y aún no están en el draft rival
  const picked = new Set([...ours, ...theirs].filter(Boolean));
  out.bans = S.T.nemesis.filter((c) => !picked.has(c.id)).slice(0, 3);
  return out;
}
const pctS = (x) => (isFinite(x) ? Math.round(x * 100) + '%' : '–');

// ================= Sugerencia de drafts =================
// Candidatos de un jugador: lo que ha jugado en su línea, su maestría y el meta pro de esa línea
function candidates(pi) {
  const p = S.profiles[pi], role = p.role, T = S.T;
  const map = new Map();
  const add = (id) => { if (!map.has(id)) map.set(id, champProfile(pi, id)); };
  T.players[pi].champs.filter((c) => c.g >= 1 && playsRole(c.id, role)).forEach((c) => add(c.id));
  (p.mastery || []).filter((m) => playsRole(m.championId, role)).slice(0, 5).forEach((m) => add(m.championId));
  const metaRole = (S.M && S.M.byRole && S.M.byRole[role]) || [];
  metaRole.slice(0, 8).filter((c) => playsRole(c.id, role)).forEach((c) => add(c.id));
  return [...map.values()].map((x) => {
    const meta = metaRole.find((c) => c.id === x.id) || null;
    let score = x.sm;
    score += x.g >= 1 ? Math.min(x.g, 10) / 10 * 0.03 : -0.05;
    if (x.mas) score += Math.min(x.mas.points, 300000) / 300000 * 0.02;
    if (meta) score += meta.presence * 0.12 + (meta.wr - 0.5) * 0.2;
    return { ...x, meta, score };
  }).sort((p1, p2) => p2.score - p1.score).slice(0, 5);
}

function reasonsFor(c, a, i) {
  const out = [];
  const sp = S.T.players[i].split.get(c.id);
  if (c.g) out.push(`${c.g} partidas · ${pct(c.wr)} WR${sp && sp.solo.g ? ` (Solo Q ${pct(sp.solo.wr)})` : ''}`);
  else if (c.mas) out.push(`Sin partidas, pero ${Math.round(c.mas.points / 1000)}k de maestría`);
  if (c.meta) out.push(`Meta pro: ${pct(c.meta.presence)} de presencia`);
  const pair = a.pairs.find((q) => (q.i === i || q.j === i) && q.combo && q.combo.sm > 0.55);
  if (pair) out.push(`Combo con ${champ(pair.i === i ? pair.b : pair.a).name}: ${pct(pair.combo.wr)} en ${pair.combo.g}`);
  return out;
}

// Devuelve hasta "max" drafts distintos, ordenados por puntuación, con el porqué de cada pick
export function suggestDrafts(theirs = [], max = 3) {
  const enemy = new Set((theirs || []).filter(Boolean));
  const cands = S.profiles.map((_, i) => candidates(i).filter((c) => !enemy.has(c.id)));
  if (cands.some((c) => !c.length)) return [];
  const M = S.M, results = [];
  const rec = (i, cur) => {
    if (i === 5) {
      const ids = cur.map((c) => c.id), a = analyzeDraft(ids, theirs, true);
      let score = cur.reduce((s, c) => s + c.score, 0) / 5 + 0.4 * a.synergy + 0.3 * a.enemyAdj;
      score += a.comp.front >= 1 ? 0.015 : -0.03;
      score += a.comp.ap >= 1 && a.comp.ad >= 1 ? 0.015 : -0.03;
      if (M) {
        const bot = M.bot.find((p) => p.a === ids[3] && p.b === ids[4]); if (bot) score += (bot.wr - 0.5) * 0.15;
        const mj = M.mj.find((p) => p.a === ids[1] && p.b === ids[2]); if (mj) score += (mj.wr - 0.5) * 0.15;
      }
      results.push({ picks: ids, score, arch: archetype(ids), cur: [...cur] });
      return;
    }
    for (const c of cands[i]) { if (cur.some((x) => x && x.id === c.id)) continue; cur[i] = c; rec(i + 1, cur); }
    cur[i] = null;
  };
  rec(0, [null, null, null, null, null]);
  results.sort((x, y) => y.score - x.score);
  const diff = (x, y) => x.picks.filter((id, i) => id !== y.picks[i]).length;
  const out = [];
  for (const r of results) { if (out.length >= max) break; if (!out.some((o) => o.arch === r.arch) && out.every((o) => diff(o, r) >= 2)) out.push(r); }
  for (const r of results) { if (out.length >= max) break; if (!out.includes(r) && out.every((o) => diff(o, r) >= 2)) out.push(r); }
  return out.map((r) => {
    const full = analyzeDraft(r.picks, theirs);
    return {
      picks: r.picks, est: full.est, arch: r.arch, archName: ARCH[r.arch].name, confidence: full.confidence,
      warnings: full.warnings.filter((w) => w[0] !== 'good').slice(0, 2),
      slots: r.cur.map((c, i) => ({ id: c.id, reasons: reasonsFor(c, full, i) })),
    };
  });
}
export const suggestDraft = () => { const s = suggestDrafts([], 1)[0]; return s ? s.picks : null; };

// Estadísticas del campeón en Solo Q (individual) y en premade
export function champSplit(pi, id) {
  const s = S.T.players[pi].split.get(id);
  return s || { solo: agg([]), prem: agg([]), norm: agg([]), ind: agg([]) };
}
// Qué campeones están listos para llevar a premade y cuáles hay que trabajar
export function splitInsights(pi) {
  const rows = [...S.T.players[pi].split.entries()].map(([id, s]) => ({ id, ...s }));
  const ready = rows.filter((r) => r.ind.g >= 4 && r.ind.wr >= 0.55 && r.prem.g <= 1).sort((a, b) => b.ind.wr - a.ind.wr).slice(0, 5);
  const gap = rows.filter((r) => r.ind.g >= 3 && r.prem.g >= 3 && r.ind.wr - r.prem.wr >= 0.15).sort((a, b) => (b.ind.wr - b.prem.wr) - (a.ind.wr - a.prem.wr)).slice(0, 4);
  const work = rows.filter((r) => r.prem.g >= 3 && r.prem.wr <= 0.4 && r.ind.g < 3).sort((a, b) => b.prem.g - a.prem.g).slice(0, 4);
  return { ready, gap, work };
}

// ¿Cuánto acierta la estimación de victoria? Se prueba con las partidas en las que jugasteis los cinco,
// quitando cada partida del cálculo de dominio de cada campeón (para no hacer trampa).
export function backtest() {
  const rows = [];
  for (const m of S.matches) {
    if (m.n < 5 || !S.T) continue;
    const sms = m.members.map((x) => {
      const pl = S.T.players[x.pi], c = pl.champs.find((q) => q.id === x.p.championId);
      const base = pl.a.g ? pl.a.wr : 0.5;
      let g = c ? c.g : 0, w = c ? c.w : 0;
      if (c && pl.list.some((it) => it.m === m)) { g -= 1; w -= x.p.win ? 1 : 0; }
      return (w + 8 * base) / (Math.max(0, g) + 8);
    });
    rows.push({ est: sms.reduce((s, v) => s + v, 0) / sms.length, win: m.win });
  }
  if (rows.length < 12) return { n: rows.length };
  const hit = rows.filter((r) => (r.est > 0.5) === r.win).length;
  const hi = rows.filter((r) => r.est >= 0.5), lo = rows.filter((r) => r.est < 0.5);
  return { n: rows.length, acc: hit / rows.length, wrHi: hi.length ? hi.filter((r) => r.win).length / hi.length : NaN, nHi: hi.length, wrLo: lo.length ? lo.filter((r) => r.win).length / lo.length : NaN, nLo: lo.length };
}

export const queueOk = (m) => {
  const q = S.filters.queue;
  if (q === 'all') return true;
  if (q === 'normal') return [400, 430, 490, 480].includes(m.queue);
  return m.queue === +q;
};
// Mejores respuestas de un jugador contra un campeón rival, según su historial en esa línea
export function counterPicks(pi, enemyId) {
  return S.T.players[pi].champs.map((c) => {
    const r = S.T.matchups.get(`${pi}:${c.id}|${enemyId}`);
    return r ? { id: c.id, g: r.g, w: r.w, wr: r.w / r.g, sm: (r.w + 2) / (r.g + 4) } : null;
  }).filter(Boolean).sort((a, b) => b.sm - a.sm).slice(0, 3);
}
