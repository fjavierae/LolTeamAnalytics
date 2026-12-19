// Motor del entrenamiento: disciplinas (con rangos medidos en tus partidas), experiencia, racha, misiones semanales e insignias.
// Todo se calcula desde lo que ya está guardado (partidas medidas, lecciones, situaciones, tarjetas): no se puede sumar dos veces
// y no se gana nada por pulsar botones. La experiencia premia hacer bien las cosas en partida, que es lo que de verdad mejora.
import { S } from './core.js';
import { HABIT_LESSONS } from './lessons.js';
import { gameResults, checkOf, appliesTo, goalText } from './matchgoals.js';
import { mine, lessonState } from './today.js';
import { seenCards } from './learnloop.js';
import { fundStateOf } from './fundview.js';
import { concept } from './placement.js';

// Las referencias numéricas son orientativas (las de la comunidad y las medianas de vuestras victorias), no datos oficiales de Riot.
export const DISCIPLINES = [
  { id: 'lane', name: 'Fase de líneas', idea: 'Llegar al mid game sin haber regalado nada.', checks: ['early10', 'cs10', 'gd15'], fund: ['death', 'gold', 'trade', 'wave'],
    why: 'En los primeros minutos se decide quién llega con ventaja. Cada muerte temprana cuesta oro, experiencia y oleadas; farmear al ritmo de tu puesto y no quedarte por detrás de tu rival directo es lo que separa una línea ganada de una perdida.',
    drills: { all: ['Antes de la partida, decide tu plan de oleada: empujar, congelar o cambiar golpes.', 'Mira los hechizos del rival y si tiene teletransporte o ignición.', 'Si no ves a su jungla, juega como si viniera hacia ti.'], UTILITY: ['Pon las dos primeras wards en el río y en el arbusto clave.', 'Acuerda con tu ADC si el nivel 2 es all-in o seguro.'], JUNGLE: ['Planifica tu ruta de limpieza y el primer gank hacia la línea más fuerte.', 'Anota dónde empieza el jungla rival.'] } },
  { id: 'farm', name: 'Farmeo', idea: 'Oro estable, partida tras partida.', checks: ['csm'], fund: ['gold', 'wave', 'push', 'freeze'], noRole: ['UTILITY'],
    why: 'Los súbditos son la mayor fuente de oro constante. Los profesionales no persiguen un número: no desperdician oleadas. Referencias de la comunidad: ~8 por minuto en la línea de abajo, ~7 en las demás, ~5,5 en la jungla.',
    drills: { all: ['Diez minutos en la herramienta de práctica: busca 80 súbditos a los 10:00.', 'Si dejas una oleada por una kill, que merezca la pena.', 'Antes de volver a base, empuja la oleada para que te espere.'], JUNGLE: ['Limpia los campamentos que reaparecen antes de ir a la línea.', 'No dejes el campamento de dragón o grandes sin tiempos.'] } },
  { id: 'vision', name: 'Visión', idea: 'Saber antes de que pase.', checks: ['ctrlWards', 'wards', 'vspm'], fund: ['vision', 'map', 'comm'],
    why: 'Es la mejora más barata: no pide mecánica, solo disciplina. Evita las peleas que no quieres y te dice dónde está cada rival. Referencias de la comunidad: ~2,5 puntos de visión por minuto en support, ~1 en jungla y ~0,9 en el resto.',
    drills: { all: ['En cada vuelta a base, si no tienes una control ward puesta, compra otra.', 'Ponla donde se jugará lo siguiente: el río del próximo objetivo.', 'Usa el abalorio cuando tenga carga.'], UTILITY: ['Limpia la visión rival antes de ir a un objetivo.', 'Cambia de sitio las wards cuando cambie la zona de juego.'] } },
  { id: 'obj', name: 'Objetivos', idea: 'Convertir la ventaja en torres y dragones.', checks: ['objDeath', 'objPresence'], fund: ['objs', 'objprep', 'lead'],
    why: 'Un dragón o un Barón casi nunca se pierde en el foso: se pierde un minuto antes, cuando alguien muere o llega tarde. Con ventaja, tomar objetivos antes que kills es lo que acaba la partida.',
    drills: { all: ['Empieza a prepararte entre 60 y 90 segundos antes del objetivo.', 'Vuelve a base con tiempo para llegar con vida y objetos.', 'No entres solo en zonas sin visión.'] } },
  { id: 'mid', name: 'Mid game y peleas', idea: 'Estar en las peleas sin morir gratis.', checks: ['midDeaths', 'kp'], fund: ['fight', 'spells', 'cross', 'side'],
    why: 'Entre el 14:00 y el 25:00 las líneas se rompen y cada muerte puede costar una torre. Estar en las peleas de tu equipo suma; morir solo en una línea lateral resta.',
    drills: { all: ['Ve a por oleadas laterales solo cuando veas a varios rivales.', 'Si no los ves, supón que vienen a por ti.', 'Tras ganar una pelea, coge torre u objetivo y vuelve a base.'] } },
];
export const TIERS = ['Sin rango', 'Aprendiz', 'Competente', 'Maestro'];
// rango: cumplimiento medio en tus últimas partidas medidas y mínimo de partidas para que cuente
export const RULES = [null, { rate: 0.5, n: 6 }, { rate: 0.7, n: 10 }, { rate: 0.8, n: 15 }];

const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const addDay = (t, k) => { const d = new Date(t); d.setDate(d.getDate() + k); return d.getTime(); };
const monday = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };

// ---- lo guardado: días de estudio y misiones ya cumplidas ----
const KEY = 'train_v1';
const loadAll = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const mem = (pi) => ({ days: {}, quests: {}, week: null, ...(loadAll()[pi] || {}) });
const store = (pi, v) => { const d = loadAll(); d[pi] = v; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin guardar */ } };
// se llama cuando estudias o repasas: cuenta ese día para la racha
export function touch(pi, now = Date.now()) {
  if (pi == null) return;
  const m = mem(pi), k = dayKey(now);
  if (m.days[k]) return;
  m.days[k] = 1; store(pi, m);
}

// ---- partidas medidas ----
export function measuredGames(pi, limit = 60) {
  return mine(pi).sort((a, b) => b.start - a.start).slice(0, limit).map((m) => ({ m, r: gameResults(m, pi) })).filter((g) => g.r && Object.keys(g.r).length);
}
// qué comprobaciones de una disciplina valen en el puesto de ese jugador
export const checksFor = (d, pi) => d.checks.filter((c) => appliesTo(checkOf(c), S.profiles[pi].role));
export const disciplinesFor = (pi) => DISCIPLINES.filter((d) => !(d.noRole || []).includes(S.profiles[pi].role) && checksFor(d, pi).length);

export function skill(pi, d, games = measuredGames(pi)) {
  const cs = checksFor(d, pi), role = S.profiles[pi].role;
  const rows = games.map((g) => { const have = cs.filter((c) => g.r[c]); return have.length ? { m: g.m, score: have.filter((c) => g.r[c].ok).length / have.length, n: have.length } : null; }).filter(Boolean).slice(0, 20);
  const rate = rows.length ? rows.reduce((s, r) => s + r.score, 0) / rows.length : NaN;
  let tier = 0;
  for (let t = 3; t >= 1; t--) if (rows.length >= RULES[t].n && rate >= RULES[t].rate) { tier = t; break; }
  const nextRule = RULES[tier + 1] || null;
  const checks = cs.map((c) => {
    const l = games.filter((g) => g.r[c]).slice(0, 20), recent = l.slice(0, 10).reverse();
    return { id: c, title: checkOf(c).title, rule: checkOf(c).rule, goal: goalText(c, role), n: l.length, rate: l.length ? l.filter((g) => g.r[c].ok).length / l.length : NaN, pills: recent.map((g) => ({ ok: g.r[c].ok, text: g.r[c].text, id: g.m.id })) };
  });
  const weakest = checks.filter((c) => c.n >= 3).sort((a, b) => a.rate - b.rate)[0] || null;
  const lessons = HABIT_LESSONS.filter((l) => l.checks.some((c) => cs.includes(c)));
  return { d, tier, concept: concept(pi, d.id, tier), rate, n: rows.length, nextRule, checks, weakest, lessons, drills: [...(d.drills[role] || []), ...d.drills.all] };
}
export const discOf = (lesson) => DISCIPLINES.find((d) => d.checks.some((c) => lesson.checks.includes(c))) || null;
export const skills = (pi) => { const g = measuredGames(pi); return disciplinesFor(pi).map((d) => skill(pi, d, g)); };

// ---- experiencia ----
export const XP = { check: 8, perfect: 20, quiz: 20, start: 10, lesson: 60, fund: 40, card: 3, tier: 100 };
export const levelOf = (xp) => Math.floor(Math.sqrt(xp / 60)) + 1;
export const xpAt = (lv) => 60 * (lv - 1) ** 2;
export const RANKS = [[1, 'Recluta'], [3, 'Aprendiz'], [5, 'Estudiante de la Grieta'], [8, 'Estratega'], [12, 'Veterano'], [17, 'Maestro de la Grieta'], [24, 'Leyenda']];
export const rankOf = (lv) => [...RANKS].reverse().find(([n]) => lv >= n)[1];

export function weekQuests(pi, sk, games, now = Date.now()) {
  const m = mem(pi), wk = monday(now), end = addDay(wk, 7);
  // la comprobación de la semana se fija el lunes y no cambia hasta el siguiente
  if (!m.week || m.week.at !== wk) {
    const weak = sk.map((s) => s.weakest).filter(Boolean).sort((a, b) => a.rate - b.rate)[0];
    m.week = { at: wk, check: weak ? weak.id : null }; store(pi, m);
  }
  const inWeek = (t) => t >= wk && t < end;
  const out = [];
  const c = m.week.check;
  if (c) {
    const ok = games.filter((g) => inWeek(g.m.start) && g.r[c] && g.r[c].ok).length;
    out.push({ id: `${wk}:1`, label: `Cumple «${checkOf(c).title.toLowerCase()}» en 3 partidas`, have: Math.min(ok, 3), need: 3, xp: 60, hint: goalText(c, S.profiles[pi].role) });
  }
  const days = Object.keys(m.days).filter((k) => inWeek(new Date(k + 'T12:00:00').getTime())).length;
  out.push({ id: `${wk}:2`, label: 'Estudia o repasa 3 días distintos', have: Math.min(days, 3), need: 3, xp: 40, hint: 'Vale cualquier lección, situación o tarjeta' });
  const steps = [...HABIT_LESSONS.flatMap((l) => { const st = lessonState(pi, l.id) || {}; return [st.quizAt, st.startedAt, st.passedAt]; }), ...Object.values(fundStateOf(pi).passed)].filter((t) => typeof t === 'number' && inWeek(t)).length;
  out.push({ id: `${wk}:3`, label: 'Completa 2 pasos de aprendizaje', have: Math.min(steps, 2), need: 2, xp: 40, hint: 'Aprender una lección, empezar una práctica o superar las situaciones de una lección de Fundamentos' });
  for (const q of out) q.done = q.have >= q.need;
  const claimed = out.filter((q) => q.done && !m.quests[q.id]);
  if (claimed.length) { for (const q of claimed) m.quests[q.id] = now; store(pi, m); }
  return out;
}

export function streakOf(pi, games, now = Date.now()) {
  const set = new Set([...Object.keys(mem(pi).days), ...games.map((g) => dayKey(g.m.start))]);
  let t = now, n = 0;
  if (!set.has(dayKey(t))) t = addDay(t, -1); // hoy aún puede contar
  while (set.has(dayKey(t))) { n++; t = addDay(t, -1); }
  // mejor racha
  const days = [...set].sort(); let best = 0, run = 0, prev = null;
  for (const k of days) { const tt = new Date(k + 'T12:00:00').getTime(); run = prev != null && dayKey(addDay(prev, 1)) === k ? run + 1 : 1; prev = tt; best = Math.max(best, run); }
  return { n, best, today: set.has(dayKey(now)) };
}

export function profile(pi, now = Date.now()) {
  const games = measuredGames(pi), sk = skills(pi);
  let xp = 0;
  const parts = { partidas: 0, estudio: 0, rangos: 0, misiones: 0 };
  for (const g of games) {
    const ids = Object.keys(g.r), ok = ids.filter((c) => g.r[c].ok).length;
    parts.partidas += ok * XP.check + (ids.length >= 3 && ok === ids.length ? XP.perfect : 0);
  }
  for (const l of HABIT_LESSONS) { const st = lessonState(pi, l.id); if (!st) continue; parts.estudio += (st.quizAt ? XP.quiz : 0) + (st.startedAt ? XP.start : 0) + (st.passed ? XP.lesson : 0); }
  parts.estudio += Object.keys(fundStateOf(pi).passed).length * XP.fund + seenCards(pi).length * XP.card;
  for (const s of sk) parts.rangos += s.tier * XP.tier;
  const quests = weekQuests(pi, sk, games, now), done = Object.keys(mem(pi).quests);
  const qxp = {}; for (const q of quests) qxp[q.id] = q.xp;
  parts.misiones = done.reduce((s, id) => s + (qxp[id] || 50), 0);
  xp = Object.values(parts).reduce((a, b) => a + b, 0);
  const lv = levelOf(xp), lo = xpAt(lv), hi = xpAt(lv + 1);
  const streak = streakOf(pi, games, now);
  const ctx = { pi, games, sk, xp, lv, streak, fund: Object.keys(fundStateOf(pi).passed).length, cards: seenCards(pi).length };
  return { xp, lv, rank: rankOf(lv), into: xp - lo, span: hi - lo, parts, streak, quests, badges: BADGES.map((b) => ({ ...b, ok: !!b.test(ctx) })), sk, games };
}

const last5 = (ctx) => ctx.sk.some((s) => s.checks.some((c) => c.pills.length >= 5 && c.pills.slice(-5).every((p) => p.ok)));
export const BADGES = [
  { id: 'first', name: 'Primer paso', how: 'Que la app mida una partida tuya', test: (c) => c.games.length >= 1 },
  { id: 'streak3', name: 'Constante', how: '3 días seguidos entrenando o jugando', test: (c) => c.streak.best >= 3 },
  { id: 'streak7', name: 'Imparable', how: '7 días seguidos', test: (c) => c.streak.best >= 7 },
  { id: 'seal', name: 'Primer sello', how: 'Conseguir rango Aprendiz en una disciplina', test: (c) => c.sk.some((s) => s.tier >= 1) },
  { id: 'all', name: 'Completo', how: 'Rango Aprendiz o más en todas tus disciplinas', test: (c) => c.sk.length && c.sk.every((s) => s.tier >= 1) },
  { id: 'master', name: 'Maestro de lo tuyo', how: 'Rango Maestro en una disciplina', test: (c) => c.sk.some((s) => s.tier >= 3) },
  { id: 'perfect', name: 'Partida redonda', how: 'Cumplir todas las comprobaciones de una partida (mínimo 3)', test: (c) => c.games.some((g) => { const ids = Object.keys(g.r); return ids.length >= 3 && ids.every((k) => g.r[k].ok); }) },
  { id: 'five', name: 'Cinco del tirón', how: 'Cumplir la misma comprobación en 5 partidas seguidas', test: last5 },
  { id: 'student', name: 'Estudioso', how: 'Superar 10 lecciones de Fundamentos', test: (c) => c.fund >= 10 },
  { id: 'cards', name: 'Memoria de elefante', how: 'Estudiar 50 tarjetas de repaso', test: (c) => c.cards >= 50 },
  { id: 'lv5', name: 'Nivel 5', how: 'Llegar al nivel 5', test: (c) => c.lv >= 5 },
  { id: 'lv10', name: 'Nivel 10', how: 'Llegar al nivel 10', test: (c) => c.lv >= 10 },
];
