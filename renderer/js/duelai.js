// Motor del duelo de draft. Los picks, los bans, las pistas y la revisión salen del evaluador único (drafteval.js).
// El modelo de partidas profesionales (promodel.js) solo da la estimación orientativa de victoria y desempata líneas.
import { S, ROLES, ROLE_NAME, champ } from './core.js';
import { roleFits } from './analytics.js';
import { PAIR_NAME } from './promodel.js';
import { evaluatePlans, styleOf, advantage, planFit, PLAN_KEYS } from './plans.js';
import { canPlay, roleCounts } from './roomfit.js';
import { lanes, soloQ, rankPicks, rankBans, pickValue, explain, discarded } from './drafteval.js';
export { canPlay, hasRoomFor, seatPick } from './roomfit.js';
export { soloQ } from './drafteval.js';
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

export const fits = (id, role) => canPlay(id, ROLES.indexOf(role));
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
// Cada equipo puede empezar con un estilo inicial (la IA lo elige al azar y no se enseña hasta el final); con 2 o más picks se adapta
// al estilo que realmente está formando y al del rival.
const bestPlan = (team, foe) => evaluatePlans(team, foe, []).best;
export const INITIAL_PICKS = 3;
export function currentPlan(team, foe, initial) {
  const n = team.filter(Boolean).length;
  if (initial && n < INITIAL_PICKS) {
    // se mantiene el estilo inicial salvo que el rival ya enseñe uno que le gana: entonces se adapta antes de comprometerse
    const E = styleOf(foe);
    return E && advantage(initial, E.key) < 0 ? bestPlan(team, foe).key : initial;
  }
  if (n < 2) return initial || null;
  const ev = evaluatePlans(team, foe, []);
  if (!initial) return ev.best.key;
  // una vez comprometida, solo cambia de estilo si otro encaja claramente mejor con lo que ya tiene, o si el suyo pierde contra el rival
  const E = styleOf(foe), keep = planFit(initial, team).fit >= planFit(ev.best.key, team).fit - 0.2 && !(E && advantage(initial, E.key) < 0);
  return keep ? initial : ev.best.key;
}
// estilos que ganan a otro según la matriz general: lo que perjudica a ese plan
export const counterStyles = (plan) => Object.keys(MATRIX).filter((k) => MATRIX[k].gana.includes(plan));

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

// ---------- picks y bans ----------
const unavailableSet = (st) => new Set([...st.bans, ...st.picks.blue.filter(Boolean), ...st.picks.red.filter(Boolean)]);
const other_ = (s) => (s === 'blue' ? 'red' : 'blue');
const openRoles = (team) => ROLES.map((r, i) => (team[i] ? -1 : i)).filter((i) => i >= 0);
// plan con el que se valora cada lado: la IA, el suyo (oculto); tú, el que hayas marcado
function planFor(st, side, initial) {
  const me = st.picks[side], foe = st.picks[other_(side)];
  if (side === st.humanSide) return initial || st.myPlan || null;
  return currentPlan(me, foe, initial || st.aiPlan);
}
export function pickOptions(st, side, opts = {}) {
  return rankPicks(st, side, { roles: opts.roles, deny: opts.deny, plan: planFor(st, side, opts.initial), limit: Math.max(45, opts.limit || 0) });
}

// la valoración es siempre la misma; entre opciones parecidas la elección varía con la semilla de la partida (menos en difícil)
function choose(scored, diff, rng, ban = false) {
  if (!scored.length) return null;
  if (diff === 'easy') return scored[Math.floor(rng() * Math.min(12, scored.length))];
  // en los bans suele haber más candidatos casi igual de buenos: se reparte más para no banear siempre a los mismos
  const [gap, max, k] = diff === 'hard' ? (ban ? [0.6, 6, 2] : [0.6, 4, 2.5]) : (ban ? [1.2, 8, 1.2] : [0.9, 5, 1.8]);
  const close = scored.filter((x) => scored[0].score - x.score <= gap).slice(0, max), w = close.map((x) => Math.exp(-(scored[0].score - x.score) * k));
  let r = rng() * w.reduce((s, v) => s + v, 0);
  for (let i = 0; i < close.length; i++) { r -= w[i]; if (r <= 0) return close[i]; }
  return close[0];
}
const log = (...a) => { if (typeof window !== 'undefined' && window.__lta) console.debug('[draft]', ...a); };
const round = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => Math.abs(v) >= 0.05).map(([k, v]) => [k, +v.toFixed(2)]));
export function aiPick(st, side, diff, rng) {
  const options = pickOptions(st, side, { deny: diff === 'hard' }), c = choose(options, diff, rng);
  if (!c) return null;
  const me = st.picks[side], foe = st.picks[other_(side)];
  // alternativas: las mejores opciones de otros campeones
  const seen = new Set([c.id]), alts = options.filter((o) => !seen.has(o.id) && seen.add(o.id));
  const report = { ...explain(c, me, foe), score: c.score, parts: round(c.parts), discarded: discarded(c, alts, 3), plan: planFor(st, side) };
  log('pick', side, champ(c.id).name, ROLES[c.role], report.parts, 'frente a', alts.slice(0, 3).map((o) => `${champ(o.id).name} ${o.score.toFixed(2)}`).join(', '));
  return { id: c.id, role: c.role, report };
}
export function aiBanDetail(st, side, diff, rng) {
  const options = rankBans(st, side, { plan: planFor(st, side) }), c = choose(options, diff, rng, true);
  if (!c) { const free = Object.values(S.champs).find((x) => !st.bans.includes(x.key) && !st.picks.blue.includes(x.key) && !st.picks.red.includes(x.key)); return { id: free.key, why: [], discarded: [] }; }
  log('ban', side, champ(c.id).name, round(c.parts), c.why);
  return { id: c.id, why: c.why, parts: round(c.parts), discarded: options.filter((o) => o.id !== c.id).slice(0, 3).map((o) => ({ id: o.id, diff: c.score - o.score })) };
}
export const aiBan = (st, side, diff, rng) => aiBanDetail(st, side, diff, rng).id;
export function banHints(st, humanSide) {
  return rankBans(st, humanSide, { plan: st.myPlan }).slice(0, 4).map((x) => ({ id: x.id, s: x.score, why: x.why.join('. ') }));
}
export function explainPick(st, side, o) {
  const me = [...st.picks[side]], foe = st.picks[other_(side)];
  me[o.role] = null;
  return explain(pickValue(me, foe, o.id, o.role, { plan: planFor(st, side) }), me, foe).why.slice(0, 3);
}
// explicación de un pick concreto con el draft tal como estaba antes de hacerlo
export function pickReport(st, side, id, role) {
  const me = st.picks[side], foe = st.picks[other_(side)];
  return explain(pickValue(me, foe, id, role, { plan: planFor(st, side) }), me, foe);
}
// mejor de las líneas libres que ese campeón juega; null si ninguna
export function bestRoleFor(st, side, id) {
  const me = st.picks[side], foe = st.picks[other_(side)];
  return openRoles(me).filter((i) => canPlay(id, i)).map((i) => ({ i, s: pickValue(me, foe, id, i, { plan: planFor(st, side) }).score })).sort((a, b) => b.s - a.s)[0]?.i ?? null;
}
// valoración de un pick tuyo, en las mismas unidades que las opciones con las que se compara
export function scorePick(st, side, id, role) {
  return pickValue(st.picks[side], st.picks[other_(side)], id, role, { plan: planFor(st, side) }).score;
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
// revisión: cuántos puntos de valoración estratégica se dejaron respecto a la mejor opción de ese turno (no son probabilidad)
export function review(st) {
  const mine = st.history.filter((h) => h.side === st.humanSide && h.regret != null);
  const bad = mine.filter((h) => h.regret >= 1).sort((a, b) => b.regret - a.regret).slice(0, 3);
  const good = mine.filter((h) => h.regret < 0.35).slice(0, 3);
  return { bad, good };
}
export { ROLES };
