// Picks «flex»: un campeón elegido cuya línea se decide después. Se reparte entre las líneas de QUIENES JUEGAN CONTIGO (el premade),
// nunca con las de los jugadores aleatorios: ellos se quedan en su línea.
// La línea propuesta tiene en cuenta: dónde se juega el campeón en pro, el duelo contra el rival de esa línea si ya se conoce y la experiencia del jugador.
import { S, ROLES, ROLE_NAME, champ } from './core.js';
import { roleData } from './analytics.js';

const K = 12;
const sm = (o) => (o ? (o.w + K * 0.5) / (o.g + K) : 0.5);
const baseRole = (i) => (S.draft.role && S.draft.role[i]) || S.profiles[i].role;
const permutations = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));

// puntuación (en puntos aproximados) de que el jugador i juegue su campeón en la línea r
export function roleScore(i, id, r, theirs) {
  const PM = S.PM, role = ROLES[r], why = [];
  let s = 0;
  if (PM) {
    const cr = PM.st.cr.get(`${r}:${id}`) || { g: 0, w: 0 }, tot = ROLES.reduce((t, _, k) => t + (PM.st.cr.get(`${k}:${id}`) || { g: 0 }).g, 0);
    if (cr.g >= 5) { s += 100 * (sm(cr) - 0.5) + 2 * Math.log(1 + cr.g); why.push(`${Math.round(sm(cr) * 100)}% en pro como ${ROLE_NAME[role]} (${cr.g} partidas)`); }
    else { s -= 6; why.push(`casi no se juega en pro como ${ROLE_NAME[role]}`); }
    if (tot && cr.g / tot >= 0.2) s += 2;
    const foe = theirs[r];
    if (foe && r < 3) { const mu = PM.st.mu.get(`${r}:${id}|${foe}`); if (mu && mu.g >= 3) { s += 50 * (sm(mu) - 0.5); why.push(`contra ${champ(foe).name}: ${Math.round(sm(mu) * 100)}% en pro (${mu.g})`); } }
  }
  const rd = roleData(i, role);
  if (rd.g >= 10) { s += 1; why.push(`${rd.g} partidas tuyas en ${ROLE_NAME[role]}`); } else if (rd.g < 5) { s -= 4; why.push(`pocas partidas tuyas en ${ROLE_NAME[role]} (${rd.g})`); }
  return { s, why };
}

// Devuelve { map: {slot: línea}, detail: {slot: [{role, score, why[]}] ordenado} } para los picks marcados como flex
export function computeFlexPlan() {
  const d = S.draft;
  const party = (S.party && S.party.length ? S.party : S.profiles.map((_, i) => i));
  const flex = party.filter((i) => d.flex && d.flex[i] && d.ours[i]);
  if (!flex.length) return { map: {}, detail: {}, pool: [] };
  // pueden moverse los flex y quienes aún no han elegido; quien ya fijó su campeón (sin flex) mantiene su línea
  const movable = party.filter((i) => flex.includes(i) || !d.ours[i]);
  const roles = movable.map((i) => ROLES.indexOf(baseRole(i)));
  const theirs = d.theirs || [];
  const sc = new Map();
  const score = (i, r) => {
    const k = i + ':' + r;
    if (sc.has(k)) return sc.get(k);
    let v;
    if (flex.includes(i)) v = roleScore(i, d.ours[i], r, theirs);
    else { const rd = roleData(i, ROLES[r]); v = { s: r === ROLES.indexOf(baseRole(i)) ? 0 : rd.g >= 5 ? -2 : -6, why: [] }; }
    sc.set(k, v); return v;
  };
  let best = null;
  for (const p of permutations(roles)) {
    const total = movable.reduce((t, i, k) => t + score(i, p[k]).s, 0);
    if (!best || total > best.total) best = { total, p };
  }
  const map = {};
  movable.forEach((i, k) => { map[i] = ROLES[best.p[k]]; });
  const detail = {};
  flex.forEach((i) => { detail[i] = roles.map((r) => ({ role: ROLES[r], score: score(i, r).s, why: score(i, r).why })).sort((a, b) => b.score - a.score); });
  return { map, detail, pool: roles.map((r) => ROLES[r]) };
}

// memoria: se recalcula solo cuando cambia algo relevante del draft
let lastKey = '', last = { map: {}, detail: {}, pool: [] };
export function refreshFlex() {
  const d = S.draft;
  if (!d) { S.flexMap = {}; return last; }
  const key = JSON.stringify([d.ours, d.theirs, d.flex, d.role, S.party, S.PM ? 1 : 0, S.matches.length, S.filters.range, S.filters.patch]);
  if (key !== lastKey) { lastKey = key; last = computeFlexPlan(); }
  S.flexMap = last.map; S.flexDetail = last.detail;
  return last;
}
export const isFlex = (i) => !!(S.draft && S.draft.flex && S.draft.flex[i]);
