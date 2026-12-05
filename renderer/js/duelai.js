// Motor del duelo de draft. La evaluación usa un modelo calibrado con partidas profesionales reales (promodel.js),
// igual para los dos equipos y sin datos personales. La IA elige y banea maximizando ese mismo modelo.
import { S, ROLES, ROLE_NAME, champ } from './core.js';
import { roleFits } from './analytics.js';
import { PAIRS, PAIR_NAME } from './promodel.js';
import { evaluatePlans, planContribution, planFit, styleOf, advantage, coverage, PLAN_KEYS } from './plans.js';
import { comboGain } from './wombo.js';
import { hasRoomFor, canPlay, roleCounts } from './roomfit.js';
import { ogShares, ogLaneList, ogLane } from './opggdata.js';
import { botSynergy } from './botsyn.js';
export { canPlay, hasRoomFor } from './roomfit.js';
import { MATRIX, LESSONS } from './learn.js';
const LESSONS_BY = Object.fromEntries(LESSONS.map((l) => [l.id, l.name]));

export const SEQ = [
  ['ban', 'blue'], ['ban', 'red'], ['ban', 'blue'], ['ban', 'red'], ['ban', 'blue'], ['ban', 'red'],
  ['pick', 'blue'], ['pick', 'red'], ['pick', 'red'], ['pick', 'blue'], ['pick', 'blue'], ['pick', 'red'],
  ['ban', 'red'], ['ban', 'blue'], ['ban', 'red'], ['ban', 'blue'],
  ['pick', 'red'], ['pick', 'blue'], ['pick', 'blue'], ['pick', 'red'],
];
export const other = (s) => (s === 'blue' ? 'red' : 'blue');
export const modelReady = () => !!S.PM;

export function rngFrom(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- qué es fuerte en cada línea ----------
// La IA draftea con la solo queue (OP.GG): muchas más partidas y lo que de verdad se juega. El competitivo solo si no hay esos datos.
export const soloQ = () => ogLaneList('BOTTOM').length > 0;
let ixModel = null, ixOg = null, ix = null;
function index() {
  const og = (S.og && S.og.data) || null;
  if (ix && ixModel === S.PM && ixOg === og) return ix;
  let per;
  if (soloQ()) {
    per = ROLES.map((r) => ogLaneList(r).map((e) => ({ id: e.id, g: e.play, sm: (e.wr * e.play + 0.5 * 3000) / (e.play + 3000), pick: e.pick, tier: e.tier })));
    per.forEach((l) => l.sort((a, b) => power(b) - power(a)));
  } else {
    per = ROLES.map(() => []);
    S.PM.st.cr.forEach((o, k) => { const [r, id] = k.split(':'); if (o.g >= 3) per[+r].push({ id: +id, g: o.g, sm: (o.w + 20 * 0.5) / (o.g + 20) }); });
    per.forEach((l) => l.sort((a, b) => b.sm - a.sm));
  }
  ix = per; ixModel = S.PM; ixOg = og;
  return ix;
}
// fuerza de un campeón en su línea en solo queue (unidades de logit): victorias, cuánto se juega y su tier
function power(e) { return 4 * (e.sm - 0.5) + 0.06 * Math.min(1, (e.pick || 0) / 0.1) + 0.025 * (3 - Math.min(5, e.tier || 3)); }
// lo que aporta el dúo de bot; si falta la pareja, cuenta el mejor compañero que aún quedaría libre
function botBonus(team, i, id, un) {
  if (i !== 3 && i !== 4) return 0;
  const mate = team[i === 3 ? 4 : 3], pair = (a, b) => botSynergy(i === 3 ? a : b, i === 3 ? b : a).v;
  if (mate) return 0.16 * pair(id, mate);
  const others = index()[i === 3 ? 4 : 3].filter((c) => !un.has(c.id) && c.id !== id).slice(0, 14);
  return others.length ? 0.04 * Math.max(...others.map((c) => pair(id, c.id))) : 0;
}
export function fits(id, role) {
  if (!S.PM) return roleFits(id, role);
  return index()[ROLES.indexOf(role)].some((e) => e.id === id) || roleFits(id, role);
}
const tagsOf = (id) => champ(id).tags || [];
const isAP = (id) => tagsOf(id).includes('Mage');
const isFront = (id) => { const t = tagsOf(id); return t.includes('Tank') || t[0] === 'Fighter'; };
const isCarry = (id) => ['Marksman', 'Mage'].includes(tagsOf(id)[0]);

// ---------- evaluación ----------
const logitFor = (side, blue, red) => { const z = S.PM.predict(blue, red).logit; return side === 'blue' ? z : -z; };
const ordered = (side, mine, foe) => (side === 'blue' ? [mine, foe] : [foe, mine]);
const scoreLogit = (side, mine, foe) => { const [b, r] = ordered(side, mine, foe); return logitFor(side, b, r); };

// observaciones de composición: NO puntúan (en partidas pro no predicen el resultado)
export function compNotes(team) {
  const ids = team.filter(Boolean), n = ids.length, out = [];
  if (n < 4) return out;
  const front = ids.filter(isFront).length, ap = ids.filter(isAP).length;
  out.push({ t: 'Frontline (tanque o luchador)', ok: front >= 1 });
  out.push({ t: 'Mezcla de daño físico y mágico', ok: ap >= 1 && ap < n });
  out.push({ t: 'Carry de daño (tirador o mago)', ok: ids.some(isCarry) });
  return out;
}
// Composición: la IA también juega a un plan (engage, poke, protect...) y lo adapta al estilo del rival. Es una regla general del juego,
// no una estadística: pesa poco (en unidades de logit; 25 × logit ≈ puntos de probabilidad) y solo entra en las decisiones de la IA.
const bestPlan = (team, foe) => evaluatePlans(team, foe, []).best;
// Cada equipo puede empezar con un estilo inicial (la IA lo elige al azar y no se enseña hasta el final); con 3 o más picks cada uno se adapta
// al estilo que realmente está formando y al del rival.
export const INITIAL_PICKS = 3;
export function currentPlan(team, foe, initial) {
  const n = team.filter(Boolean).length;
  if (initial && n < INITIAL_PICKS) {
    // se mantiene el estilo inicial salvo que el rival ya enseñe uno que le gana: entonces se adapta antes de comprometerse
    const E = styleOf(foe);
    return E && advantage(initial, E.key) < 0 ? bestPlan(team, foe).key : initial;
  }
  return n >= 2 ? bestPlan(team, foe).key : initial || null;
}
// la IA draftea por composición: encaje con su plan, cómo se lleva con el del rival y que no le falten piezas básicas
const NEEDS = { front: 1.2, engage: 1, dps: 1.2, peel: 0.6, burst: 0.5, disengage: 0.4 };
export function balance(team) {
  return coverage(team).reduce((s, c) => s + (NEEDS[c.key] || 0) * (c.level === 'ok' ? 1 : c.level === 'mid' ? 0.5 : 0), 0);
}
export function compBonus(team, foe, initial) {
  const n = team.filter(Boolean).length;
  if (n < 1) return 0;
  const pieces = balance(team) / 25;
  if (initial && n < INITIAL_PICKS) { // aún se juega al estilo inicial, o al que lo sustituye si el rival lo contrarresta
    const plan = currentPlan(team, foe, initial), E = styleOf(foe);
    return (9 * planFit(plan, team).fit + 2.5 * (E ? advantage(plan, E.key) : 0)) / 25 + pieces;
  }
  if (n < 2) return pieces;
  const b = bestPlan(team, foe);
  return (9 * b.fit + 2.5 * b.adv) / 25 + pieces;
}
// ¿cuánto le duele a «mine» un combo rival? Sin disengage o jugando agrupado, mucho más
export function comboVulnerability(mine) {
  const ids = mine.filter(Boolean);
  if (!ids.length) return 1;
  const dis = coverage(ids).find((c) => c.key === 'disengage').level, st = styleOf(ids);
  const spread = st && (st.key === 'poke' || st.key === 'split') ? 0.75 : st && (st.key === 'engage' || st.key === 'dive' || st.key === 'protect') ? 1.2 : 1;
  return (dis === 'ok' ? 0.75 : dis === 'mid' ? 1 : 1.25) * spread;
}
// peligro de que «foe» complete un combo fuerte con este campeón (0 si no es fuerte: no se banea por cualquier combinación)
export function comboThreat(foe, mine, id) {
  const g = comboGain(foe.filter(Boolean), id);
  return g.gain >= 0.7 ? { v: g.gain * comboVulnerability(mine), mate: g.mate, text: g.text } : { v: 0 };
}
// estilos que ganan a otro según la matriz general: lo que perjudica a ese plan
export const counterStyles = (plan) => Object.keys(MATRIX).filter((k) => MATRIX[k].gana.includes(plan));
// sentido común SOLO para la IA (evita drafts degenerados); no entra en el veredicto
function sanity(team) {
  const ids = team.filter(Boolean);
  if (ids.length < 5) return 0;
  const ap = ids.filter(isAP).length;
  const c = Object.fromEntries(coverage(ids).map((x) => [x.key, x.level]));
  return (ap === 0 || ap === 5 ? -0.08 : 0) + (c.front === 'no' ? -0.15 : 0) + (c.dps === 'no' ? -0.12 : 0) + (c.engage === 'no' && c.peel === 'no' ? -0.08 : 0);
}

export function evalDraft(blue, red, ours) {
  const pr = S.PM.predict(blue, red), det = S.PM.details(blue, red);
  const out = { blue: { p: pr.p }, red: { p: 1 - pr.p }, pr, det, report: S.PM.report, notes: { blue: compNotes(blue), red: compNotes(red) } };
  if (ours) {
    const sgn = ours === 'blue' ? 1 : -1;
    out.pWin = ours === 'blue' ? pr.p : 1 - pr.p;
    out.diff = out.pWin - 0.5; // ventaja en puntos de probabilidad
    out.steps = pr.steps.map((s) => ({ k: s.k, pp: s.pp * sgn }));
  }
  return out;
}

// ---------- candidatos ----------
const unavailableSet = (st) => new Set([...st.bans, ...st.picks.blue.filter(Boolean), ...st.picks.red.filter(Boolean)]);
const openRoles = (team) => ROLES.map((r, i) => (team[i] ? -1 : i)).filter((i) => i >= 0);

// La IA elige en dos pasos: 1) de cada línea se queda con los campeones que de verdad sirven a la composición que quiere jugar;
// 2) entre ESOS, gana quien mejor línea tiene contra el rival (la bot, como pareja). La fuerza general solo desempata.
const SHORT = 8;        // como mucho estos por línea pasan el filtro de composición
const WINDOW = 0.14;    // y nunca más lejos que esto del que mejor encaja
// cuánto sirve un campeón a la composición en esa línea
function compScore(team, foe, i, id, un, initial) {
  const t = [...team]; t[i] = id;
  const plan = currentPlan(team, foe, initial);
  return sanity(t) + compBonus(t, foe, initial) - compBonus(team, foe, initial) + (plan ? 0.07 * Math.min(3, planContribution(plan, id)) : 0)
    + botBonus(team, i, id, un) + 0.04 * comboGain(team.filter(Boolean), id).gain; // un combo solo desempata
}
// su línea contra el rival que ya está (0 si aún no hay). En bot no hay duelo 1 contra 1: la pareja ya cuenta en la composición
function laneScore(i, id, foe) {
  if (i > 2 || !foe[i]) return 0;
  if (soloQ()) { const l = ogLane(id, ROLES[i], foe[i]); return l ? l.wr - 0.5 : 0; }
  const o = S.PM.st.mu.get(`${i}:${id}|${foe[i]}`);
  return o && o.g >= 3 ? (o.w + 6 * 0.5) / (o.g + 6) - 0.5 : 0;
}
export function compShortlist(st, side, i, initial) {
  const un = unavailableSet(st), me = st.picks[side], foe = st.picks[other(side)];
  const free = index()[i].filter((c) => !un.has(c.id) && (!ogShares(c.id) || canPlay(c.id, i)) && (c.sm >= 0.47 || !soloQ())); // la línea, según la solo queue; nada claramente flojo
  const scored = free.slice(0, 45).map((e) => ({ e, comp: compScore(me, foe, i, e.id, un, initial) })).sort((a, b) => b.comp - a.comp);
  if (!scored.length) return [];
  const best = scored[0].comp;
  return scored.filter((x) => best - x.comp <= WINDOW).slice(0, SHORT).map((x) => ({ ...x, best }));
}
function aiOptions(st, side, opts) {
  const un = unavailableSet(st), me = st.picks[side], foe = st.picks[other(side)], out = [];
  for (const i of opts.roles || openRoles(me)) {
    for (const x of compShortlist(st, side, i, opts.initial)) {
      // el orden entre líneas lo marca lo que la composición necesita; dentro de la lista manda la línea
      let score = x.best + 0.25 * (x.comp - x.best) + 3 * laneScore(i, x.e.id, foe) + 0.5 * (soloQ() ? power(x.e) : x.e.sm - 0.5);
      if (opts.deny && !foe[i]) score += 0.25 * Math.max(0, (soloQ() ? power(x.e) : x.e.sm - 0.5) + botBonus(foe, i, x.e.id, un));
      out.push({ id: x.e.id, role: i, score, g: x.e.g, comp: x.comp });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}
export function pickOptions(st, side, opts = {}) {
  if (opts.sanity) return aiOptions(st, side, opts);
  const un = unavailableSet(st), me = st.picks[side], foe = st.picks[other(side)];
  const z0 = scoreLogit(side, me, foe), out = [], limit = opts.limit || 22;
  for (const i of opts.roles || openRoles(me)) {
    const free = index()[i].filter((c) => !un.has(c.id) && (!ogShares(c.id) || canPlay(c.id, i)));
    for (const e of free.slice(0, limit)) {
      const t = [...me]; t[i] = e.id;
      const vs = soloQ() && i < 3 && foe[i] ? ogLane(e.id, ROLES[i], foe[i]) : null; // el duelo 1 contra 1 nunca en bot
      const score = soloQ() ? power(e) + (vs ? 2 * (vs.wr - 0.5) : 0) : scoreLogit(side, t, foe) - z0;
      out.push({ id: e.id, role: i, score, g: e.g });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

function choose(scored, diff, rng) {
  if (!scored.length) return null;
  if (diff === 'hard') { // lo mejor, sin ser siempre idéntico: entre opciones prácticamente empatadas elige una
    const val = (x) => (x.score != null ? x.score : x.s), close = scored.filter((x) => val(scored[0]) - val(x) <= 0.05).slice(0, 3);
    return close[Math.floor(rng() * close.length)];
  }
  if (diff === 'easy') return scored[Math.floor(rng() * Math.min(12, scored.length))];
  const top = scored.slice(0, 4), w = top.map((_, i) => Math.exp(-i * 0.9));
  let r = rng() * w.reduce((s, v) => s + v, 0);
  for (let i = 0; i < top.length; i++) { r -= w[i]; if (r <= 0) return top[i]; }
  return top[0];
}
export function aiPick(st, side, diff, rng) {
  const c = choose(pickOptions(st, side, { limit: 18, sanity: true, deny: diff === 'hard', initial: st.aiPlan }), diff, rng);
  return c ? { id: c.id, role: c.role } : null;
}

// interés de un campeón para un equipo: cuánto sube su logit si lo elige en su mejor línea abierta
function desire(st, side, id) {
  let best = 0;
  openRoles(st.picks[side]).forEach((i) => { const e = index()[i].find((c) => c.id === id); if (e) best = Math.max(best, (e.sm - 0.5) * Math.log(1 + e.g)); });
  return best;
}
export function banValue(st, humanSide, id) { return 100 * desire(st, other(humanSide), id); }
export function aiBan(st, side, diff, rng) {
  const un = unavailableSet(st), ids = new Set();
  ROLES.forEach((_, i) => index()[i].slice(0, 28).forEach((e) => { if (!un.has(e.id)) ids.add(e.id); }));
  // Los bans se orientan sobre todo a lo que PERJUDICA a la composición que la IA quiere jugar (su estilo inicial o el que ya forman sus picks):
  // campeones de los estilos que ganan a ese plan. Después pesan un poco lo fuertes que son en pro y lo que ayuda al plan del rival.
  const myPlan = currentPlan(st.picks[side], st.picks[other(side)], st.aiPlan), counters = myPlan ? counterStyles(myPlan) : [];
  // campeones que completarían un combo del rival: entran como candidatos aunque no sean de los más jugados
  if (diff !== 'easy' && st.picks[other(side)].some(Boolean)) index().forEach((l) => l.forEach((e) => { if (!un.has(e.id) && comboThreat(st.picks[other(side)], st.picks[side], e.id).v > 0) ids.add(e.id); }));
  // fuera lo que el rival ya no podría jugar: no le queda hueco en esa posición
  [...ids].forEach((id) => { if (!hasRoomFor(st.picks[other(side)], id)) ids.delete(id); });
  const foePicks = st.picks[other(side)], foePlan = foePicks.filter(Boolean).length >= 2 ? bestPlan(foePicks, st.picks[side]).key : null;
  const raw = [...ids].map((id) => ({
    id, d: desire(st, other(side), id) - 0.4 * desire(st, side, id),
    h: counters.length ? Math.min(1, Math.max(...counters.map((x) => planContribution(x, id))) / 3.5) : 0, // sin tope temprano, para que no empaten
    f: foePlan ? Math.min(1, planContribution(foePlan, id) / 3) : 0,
    c: diff === 'easy' ? 0 : comboThreat(foePicks, st.picks[side], id).v, // combo peligroso contra su composición
  }));
  const dmax = Math.max(...raw.map((x) => x.d)), dmin = Math.min(...raw.map((x) => x.d)), span = dmax - dmin || 1;
  const scored = raw.map((x) => ({ id: x.id, s: 0.35 * ((x.d - dmin) / span) + 1.0 * x.h + 0.25 * x.f + 0.9 * x.c + 0.12 * rng() })).sort((a, b) => b.s - a.s);
  return choose(scored, diff, rng).id;
}
export function banHints(st, humanSide) {
  const mine = st.myPlan ? counterStyles(st.myPlan) : [];
  const un = unavailableSet(st), ids = new Set();
  ROLES.forEach((_, i) => index()[i].slice(0, 12).forEach((e) => { if (!un.has(e.id)) ids.add(e.id); }));
  return [...ids].filter((id) => hasRoomFor(st.picks[other(humanSide)], id)).map((id) => {
    const foe = other(humanSide); let bestI = -1, bv = 0;
    openRoles(st.picks[foe]).forEach((i) => { const e = index()[i].find((c) => c.id === id); if (e) { const v = (e.sm - 0.5) * Math.log(1 + e.g); if (v > bv) { bv = v; bestI = i; } } });
    const e = bestI >= 0 ? index()[bestI].find((c) => c.id === id) : null;
    const th = comboThreat(st.picks[foe], st.picks[humanSide], id);
    if (th.v > 0) return { id, s: bv * 100 + 8 * th.v, why: `Cuidado: ${th.text}` };
    const hurt = mine.length ? mine.map((x) => [x, planContribution(x, id)]).sort((p, q) => q[1] - p[1])[0] : null;
    if (hurt && hurt[1] >= 2) return { id, s: bv * 100 + 2 * hurt[1], why: `Perjudica a tu plan (${planNameOf(st.myPlan)}): encaja con el estilo ${planNameOf(hurt[0])}, que le gana` };
    return { id, s: bv * 100, why: e ? `${Math.round(e.sm * 100)}% de victorias en ${ROLE_NAME[ROLES[bestI]]} (${e.g} partidas pro): le vendría bien al rival` : 'Candidato razonable' };
  }).sort((a, b) => b.s - a.s).slice(0, 4);
}

// por qué es buena una jugada: solo datos del modelo
export function explainPick(st, side, o) {
  const why = [], me = st.picks[side], foe = st.picks[other(side)], r = o.role, m = S.PM.st, nm = ROLE_NAME[ROLES[r]];
  const sq = soloQ() ? index()[r].find((x) => x.id === o.id) : null;
  const c = m.cr.get(`${r}:${o.id}`);
  if (sq) why.push(`${Math.round(sq.sm * 100)}% de victorias como ${nm} en solo queue (${sq.g.toLocaleString('es-ES')} partidas)`);
  else if (c && c.g >= 5) why.push(`${Math.round((100 * c.w) / c.g)}% de victorias como ${nm} en ${c.g} partidas pro`);
  if ((r === 3 || r === 4) && me[r === 3 ? 4 : 3]) { const mate = me[r === 3 ? 4 : 3], syn = botSynergy(r === 3 ? o.id : mate, r === 3 ? mate : o.id); if (syn.why) why.unshift(`Con ${champ(mate).name}: ${syn.why}`); }
  const rival = foe[r];
  if (rival && r < 3 && soloQ()) { const l = ogLane(o.id, ROLES[r], rival); if (l) why.push(`${Math.round(l.wr * 100)}% contra ${champ(rival).name} en línea (solo queue)`); }
  if (rival && r < 3 && !soloQ()) { const l = m.mu.get(`${r}:${o.id}|${rival}`); if (l && l.g >= 3) why.push(`${Math.round((100 * l.w) / l.g)}% contra ${champ(rival).name} en línea (${l.g} partidas)`); }
  const cg = comboGain(me.filter((x) => x && x !== o.id), o.id);
  if (cg.gain >= 0.7) why.unshift(cg.text);
  if (!soloQ()) PAIRS.forEach(([x, y], pi) => {
    const partner = x === r ? me[y] : y === r ? me[x] : null; if (!partner) return;
    const key = x === r ? `${pi}:${o.id}|${partner}` : `${pi}:${partner}|${o.id}`, s = m.sy.get(key);
    if (s && s.g >= 4) why.push(`${PAIR_NAME[pi]} con ${champ(partner).name}: ${Math.round((100 * s.w) / s.g)}% en ${s.g} partidas`);
  });
  return why.length ? why.slice(0, 3) : ['Pocas partidas con este pick: efecto casi neutro'];
}

export function bestRoleFor(st, side, id) {
  const me = st.picks[side], foe = st.picks[other(side)], roles = openRoles(me), z0 = scoreLogit(side, me, foe);
  const real = roles.filter((i) => canPlay(id, i)), fit = real.length ? real : roles.filter((i) => fits(id, ROLES[i]));
  return (fit.length ? fit : roles).map((i) => { const t = [...me]; t[i] = id; return { i, s: scoreLogit(side, t, foe) - z0 }; }).sort((a, b) => b.s - a.s)[0].i;
}
export function scorePick(st, side, id, role) {
  const me = st.picks[side], foe = st.picks[other(side)], t = [...me]; t[role] = id;
  return scoreLogit(side, t, foe) - scoreLogit(side, me, foe);
}

// ---------- asignación de posiciones ----------
const PERMS = (() => { const out = []; const rec = (a, rest) => { if (!rest.length) { out.push(a); return; } rest.forEach((x, i) => rec([...a, x], [...rest.slice(0, i), ...rest.slice(i + 1)])); }; rec([], [0, 1, 2, 3, 4]); return out; })();
// mejor reparto de los 5 campeones en las 5 líneas. blind=true: sin conocer al rival (solo campeón y sinergia propias)
// Manda dónde se juega de verdad cada campeón; el modelo pro solo decide entre repartos posibles (sin datos de un campeón en
// una línea lo da por neutro, y así acababa poniendo a una tiradora en la jungla).
export function bestAssignment(side, team, foe, blind) {
  const ids = team.filter(Boolean);
  if (ids.length < 5) return team;
  const empty = [null, null, null, null, null];
  const seat = new Map(ids.map((id) => {
    const c = roleCounts(id);
    return [id, ROLES.map((_, r) => ({ bad: canPlay(id, r) ? 0 : 1, share: Math.log((c.tot ? c.g[r] / c.tot : roleFits(id, ROLES[r]) ? 0.5 : 0.05) + 0.02) }))];
  }));
  let best = null, bz = -1e9;
  for (const p of PERMS) {
    const t = p.map((k) => ids[k]);
    const where = t.reduce((s, id, r) => { const x = seat.get(id)[r]; return s + 0.5 * x.share - 100 * x.bad; }, 0);
    const z = where + scoreLogit(side, t, blind ? empty : foe);
    if (z > bz) { bz = z; best = t; }
  }
  return best;
}
export const swapRoles = (team, i, j) => { const t = [...team]; [t[i], t[j]] = [t[j], t[i]]; return t; };

export const planNameOf = (k) => (LESSONS_BY[k] || k);
export function newState(humanSide, diff, seed) {
  const rng = rngFrom(seed ^ 0x9e3779b9), aiPlan = PLAN_KEYS[Math.floor(rng() * PLAN_KEYS.length)]; // estilo inicial de la IA (oculto hasta el resultado)
  return { aiPlan, myPlan: null, humanSide, diff, seed, step: 0, bans: [], banLog: { blue: [], red: [] }, picks: { blue: [null, null, null, null, null], red: [null, null, null, null, null] }, history: [], done: false };
}
export function apply(st, side, kind, id, role, meta = {}) {
  const [k, s] = SEQ[st.step] || [];
  if (!k || k !== kind || s !== side) return false;
  if (unavailableSet(st).has(id) && id != null) return false;
  if (kind === 'ban') { if (id != null) st.bans.push(id); st.banLog[side].push(id); } // sin id: se acabó el tiempo y no se banea
  else { if (st.picks[side][role]) return false; st.picks[side][role] = id; }
  st.history.push({ step: st.step, side, kind, id, role, ...meta });
  st.step++;
  if (st.step >= SEQ.length) st.done = true;
  return true;
}
// revisión: pérdida en puntos de probabilidad respecto a la mejor opción de ese turno (≈ 25 × diferencia de logit)
export function review(st) {
  const mine = st.history.filter((h) => h.side === st.humanSide && h.regret != null);
  const bad = mine.filter((h) => h.regret >= 0.6).sort((a, b) => b.regret - a.regret).slice(0, 3);
  const good = mine.filter((h) => h.regret < 0.15).slice(0, 3);
  return { bad, good };
}
export { ROLES };
