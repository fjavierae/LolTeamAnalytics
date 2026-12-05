// Planes de composición: qué estilo de equipo quieres jugar, cuánto encaja con lo ya elegido y cómo se lleva con el estilo del rival.
// Prioridad del draft: 1) la composición (plan) 2) el nivel de cada jugador con sus campeones 3) la fase de líneas.
// Las reglas de encaje y la matriz de enfrentamientos son conocimiento general del juego (ver «Aprender»), no estadísticas ajustadas.
import { S, champ } from './core.js';
import { profOf, compProfile } from './comp.js';
import { LESSONS, MATRIX } from './learn.js';
import { womboOf } from './wombo.js';
import { ENCHANTERS, idKey } from './compsets.js';
import { compIcon } from './compicons.js';
import { functionsOf, strategyOf, FUNCS } from './champroles.js';

// planes que se pueden elegir; el resto de estilos (escalado, wombo, sustain) se usan para reconocer al rival
export const PLAN_KEYS = ['engage', 'poke', 'protect', 'pick', 'dive', 'split'];
const lesson = (k) => LESSONS.find((l) => l.id === k);
export const planName = (k) => (lesson(k) ? lesson(k).name : k);
export const planIcon = (k) => compIcon(k);

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
let exSets = null;
function classic(k) { // campeones clásicos de cada estilo (los de la sección Aprender) como señal adicional
  if (!exSets) { exSets = {}; for (const l of LESSONS) exSets[l.id] = new Set((l.ex || []).map(norm)); }
  return exSets[k] || new Set();
}

// rasgos de un campeón: salen de la tabla de funciones (champroles.js) con su nivel: 1 principal, 0,5 secundaria, 0,25 condicionada
let trCache = new Map(), trFor = null;
export function traits(id) {
  if (trFor !== S.prof) { trCache = new Map(); trFor = S.prof; }
  if (trCache.has(id)) return trCache.get(id);
  const t = traitsRaw(id);
  trCache.set(id, t);
  return t;
}
// campeón que aún no está en la tabla (nuevo): solo se le da cobertura condicionada según su etiqueta, nunca principal
function unknownFunctions(tag) {
  const by = { Tank: ['front', 'engage'], Fighter: ['front', 'dive'], Assassin: ['burst', 'pick'], Mage: ['burst', 'poke'], Marksman: ['dps'], Support: ['utility', 'peel'] }[tag] || [];
  return Object.fromEntries(by.map((k) => [k, 0.25]));
}
function traitsRaw(id) {
  const p = profOf(id), c = champ(id), nm = norm(c.nameEn || c.name || c.id), idn = norm(c.id), ck = idKey(c);
  const known = functionsOf(ck), f = known || unknownFunctions(p.tag);
  const lv = (k) => f[k] || 0;
  // la afinidad de composición de cada campeón (revisada) sustituye a las listas cortas de «clásicos»; sustain sigue con las de Aprender
  const st = strategyOf(ck), aff = new Set(st.affinity);
  const sig = (k) => (k === 'wombo' ? st.wombo >= 1 : k === 'sustain' ? classic(k).has(nm) || classic(k).has(idn) : aff.has(k));
  const marksman = p.tag === 'Marksman';
  return {
    f, lv, known: !!known, strat: st,
    eng: lv('engage') >= 1, front: lv('front') >= 0.5, peel: lv('peel') >= 0.5, mob: lv('dive') >= 0.5 || p.m >= 3, cc: p.c,
    ranged: lv('poke') >= 0.5 || ((marksman || p.tag === 'Mage') && lv('front') < 0.5), marksman, mage: p.tag === 'Mage', assassin: p.tag === 'Assassin',
    // el carry al que se protege: su función central es el DPS sostenido y no es de entrar
    carry: marksman && lv('dps') >= 1 && lv('dive') < 1, enchanter: ENCHANTERS.has(ck), protector: lv('peel') >= 0.5 && !ENCHANTERS.has(ck), burst: lv('burst') >= 1,
    sig: Object.fromEntries(['engage', 'poke', 'protect', 'pick', 'dive', 'split', 'scale', 'wombo', 'sustain'].map((k) => [k, sig(k)])),
  };
}

// requisitos de cada plan: [lo que se necesita, peso, cuánto aporta un campeón (0-1), cobertura necesaria]
const F = (k) => (t) => t.lv(k);
const REQ = {
  engage: [['engage fiable', 2.5, F('engage'), 1.5], ['follow-up', 1.5, F('follow'), 2], ['frontline', 1.5, F('front'), 1.5], ['daño sostenido', 0.5, F('dps'), 1]],
  poke: [['poke', 2.5, F('poke'), 2.5], ['asedio', 1.5, F('siege'), 1.5], ['disengage o control de zona', 1, (t) => Math.max(t.lv('disengage'), t.lv('zone')), 1]],
  protect: [['un carry de daño sostenido al que proteger', 2, (t) => (t.carry ? 1 : 0), 1], ['una enchanter de soporte (peel y escudos)', 2.5, (t) => (t.enchanter ? 1 : 0), 1], ['protectores en otras líneas (tipo Galio o Shen)', 1.5, (t) => (t.enchanter ? 0 : t.lv('peel')), 0.5], ['frontline', 1, F('front'), 1]],
  pick: [['capacidad de pick', 2.5, F('pick'), 2], ['burst para rematar', 1.5, F('burst'), 1.5], ['control de zona o utilidad', 0.5, (t) => Math.max(t.lv('zone'), t.lv('utility')), 1]],
  dive: [['acceso a la retaguardia (dive)', 2.5, F('dive'), 2.5], ['engage o follow-up', 1.5, (t) => Math.max(t.lv('engage'), t.lv('follow')), 2], ['burst', 1, F('burst'), 1]],
  split: [['presión lateral (split push)', 2.5, F('split'), 1], ['disengage o control de zona para aguantar 4 contra 5', 1.5, (t) => Math.max(t.lv('disengage'), t.lv('zone')), 1.5], ['asedio', 0.5, F('siege'), 1]],
};
// lo que va EN CONTRA de un plan
const PEN = {
  protect: [['varios que entran a la retaguardia: nadie se queda protegiendo', 2, (t) => t.lv('dive') >= 1, 1]],
  poke: [['demasiados que quieren entrar', 1.5, (t) => t.lv('dive') >= 1, 2]],
};
// imprescindibles: sin cobertura PRINCIPAL suficiente el equipo no es de ese estilo
const MUST = {
  protect: [[(t) => t.carry, 1], [(t) => t.enchanter, 1], [(t) => t.lv('peel') >= 0.5, 2]], // peel imprescindible: la enchanter y al menos otro que proteja
  engage: [[(t) => t.lv('engage') >= 1, 1]],
  poke: [[(t) => t.lv('poke') >= 1, 1], [(t) => t.lv('poke') >= 0.5, 3]],
  dive: [[(t) => t.lv('dive') >= 1, 2]],
  pick: [[(t) => t.lv('pick') >= 1, 2]],
  split: [[(t) => t.lv('split') >= 1, 1]],
};
const EMPTY_CREDIT = 0.35; // un hueco libre cuenta como probable de rellenar el requisito

// ids: campeones elegidos (nulos = hueco libre). Devuelve el encaje 0-1 y lo que aún falta
export function planFit(plan, ids) {
  const picked = ids.filter(Boolean), empties = ids.length - picked.length, T = picked.map(traits);
  let got = 0, tot = 0;
  const missing = [];
  for (const [label, w, score, need] of REQ[plan] || []) {
    const have = T.reduce((s, t) => s + score(t), 0);
    const eff = Math.min(1, (have + EMPTY_CREDIT * empties) / need);
    got += w * eff; tot += w;
    if (have < need) missing.push({ label, need: Math.ceil(need - have) });
  }
  let pen = 0;
  for (const [, w, test, max] of PEN[plan] || []) { const c = T.filter((t) => test(t)).length; if (c > max) pen += w * Math.min(1, (c - max) / 2); }
  const bonus = Math.min(0.1, T.filter((t) => t.sig[plan]).length * 0.04);
  const broken = (MUST[plan] || []).some(([test, need]) => T.filter((t) => test(t)).length + empties < need); // ni rellenando los huecos libres se cumple
  const fit = Math.max(0, Math.min(1, (got - pen) / (tot || 1) + bonus));
  return { fit: broken ? Math.min(fit, 0.3) : fit, missing };
}

// cobertura funcional de un equipo, para enseñarla: por función, quién la cubre y con qué fuerza
export const CHECKS = [['engage', 'Engage fiable', 1], ['follow', 'Follow-up', 1.5], ['front', 'Frontline', 1.5], ['peel', 'Peel para los carries', 1], ['dps', 'Daño sostenido', 1.5], ['burst', 'Daño explosivo', 1], ['poke', 'Poke o asedio', 1], ['disengage', 'Disengage', 0.5]];
export function coverage(ids) {
  const picked = ids.filter(Boolean);
  return CHECKS.map(([k, label, need]) => {
    const who = picked.map((id) => ({ id, v: k === 'poke' ? Math.max(traits(id).lv('poke'), traits(id).lv('siege')) : traits(id).lv(k) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    const total = who.reduce((s, x) => s + x.v, 0);
    return { key: k, label, who, total, level: total >= need ? 'ok' : total >= need / 2 ? 'mid' : 'no' };
  });
}
// teamfight y skirmish de un equipo: suma ponderada de niveles (afinidad estimada, no predicción)
export function fightProfile(ids) {
  const T = ids.filter(Boolean).map(traits), sum = (k) => T.reduce((s, t) => s + t.strat[k], 0);
  return { n: T.length, teamfight: sum('teamfight'), skirmish: sum('skirmish') };
}
export const funcName = (key) => (Object.values(FUNCS).find((x) => x[0] === key) || ['', key])[1];

// desempate: si dos planes encajan igual, gana el más específico (un equipo con enchanter + tirador es «proteger», no solo «engage»)
const SPEC = { protect: 0.04, pick: 0.02, poke: 0.02, dive: 0.01, split: 0, engage: 0 };
// estilo reconocible del equipo (para el rival) con al menos 3 campeones: el de mejor encaje, si es suficiente
export function styleOf(ids) {
  if (ids.filter(Boolean).length < 3) return null;
  const all = ['engage', 'poke', 'protect', 'pick', 'dive', 'split'];
  // si varios encajan igual, pesa cuántos tienen como función PRINCIPAL la que define cada estilo
  const T = ids.filter(Boolean).map(traits), core = (k) => 0.012 * T.filter((t) => t.lv(k === 'protect' ? 'peel' : k) >= 1).length;
  const sc = all.map((k) => [k, planFit(k, ids.filter(Boolean)).fit]).sort((a, b) => b[1] + SPEC[b[0]] + core(b[0]) - (a[1] + SPEC[a[0]] + core(a[0])));
  return sc[0][1] >= 0.62 ? { key: sc[0][0], fit: sc[0][1] } : null;
}

// «Sin sentido»: un draft completo que no hay por dónde cogerlo. No siempre hay que clasificar: si le faltan tres piezas básicas,
// o dos y además no forma ningún estilo, se dice tal cual. Devuelve los motivos o null.
export function nonsenseOf(ids) {
  const picked = ids.filter(Boolean);
  if (picked.length < 5) return null;
  const c = Object.fromEntries(coverage(picked).map((x) => [x.key, x.level])), T = picked.map(traits), out = [];
  if (c.front === 'no') out.push('nadie puede aguantar delante');
  if (c.dps === 'no') out.push('no hay daño sostenido');
  if (c.engage === 'no' && c.poke === 'no' && T.reduce((s, t) => s + t.lv('pick'), 0) < 1) out.push('no hay forma de empezar una pelea ni de desgastar');
  const ad = compProfile(picked).ad;
  if (ad >= 0.85 || ad <= 0.15) out.push(`casi todo el daño es ${ad >= 0.5 ? 'físico' : 'mágico'}`);
  if (c.peel === 'no' && c.disengage === 'no') out.push('nadie puede proteger ni frenar una entrada');
  return out.length >= 3 || (out.length >= 2 && !styleOf(picked)) ? out : null;
}

// ventaja del plan frente al estilo rival según la matriz general: +1, 0, -1
export function advantage(plan, enemyStyle) {
  if (!enemyStyle) return 0;
  const m = MATRIX[plan];
  if (!m) return 0;
  return m.gana.includes(enemyStyle) ? 1 : m.pierde.includes(enemyStyle) ? -1 : 0;
}

// ¿tus jugadores tienen campeones que dominan y que sirven a este plan? Fracción de los jugadores sin elegir con al menos uno
function reach(plan, members, ours) {
  let ok = 0, n = 0;
  for (const i of members) {
    if (ours[i]) continue;
    n++;
    const list = (S.T && S.T.players[i] ? S.T.players[i].champs : []).filter((c) => c.g >= 3 && c.wr >= 0.47);
    if (list.some((c) => planContribution(plan, c.id) > 0)) ok++;
  }
  return n ? ok / n : 1;
}
// ¿qué aporta este campeón al plan? (requisitos que cubre al menos de forma secundaria)
export function contributes(plan, id) {
  const t = traits(id);
  const out = (REQ[plan] || []).filter(([, , score]) => score(t) >= 0.5).map(([label]) => label);
  if (t.sig[plan]) out.push('afinidad con este estilo');
  return out;
}
export function planContribution(plan, id) {
  const t = traits(id);
  // continuo (cuenta el nivel de cada función), para no empatar a todos los que «cumplen»
  return (REQ[plan] || []).reduce((s, [, w, score]) => s + score(t) * (w / 2.5), 0) + (t.sig[plan] ? 0.75 : 0);
}

// Evaluación de todos los planes: encaje con lo elegido, ventaja contra el rival y alcance con los campeones de cada jugador
export function evaluatePlans(ours, theirs, members) {
  const E = styleOf(theirs);
  const rows = PLAN_KEYS.map((k) => {
    const F = planFit(k, ours), adv = advantage(k, E && E.key), rc = reach(k, members, ours);
    const score = 0.4 * F.fit + 0.35 * (0.5 + 0.5 * adv) + 0.25 * rc + SPEC[k];
    return { key: k, name: planName(k), icon: planIcon(k), fit: F.fit, missing: F.missing, adv, reach: rc, score };
  }).sort((a, b) => b.score - a.score);
  return { enemy: E, plans: rows, best: rows[0] };
}

// estilos que ganan a un plan según la matriz general: lo que perjudica a ese plan
export const counterStyles = (plan) => Object.keys(MATRIX).filter((k) => MATRIX[k].gana.includes(plan));

// Plan activo: el elegido o, en automático, el recomendado
// Sin premade completo (menos de 5) NO hay plan por defecto: solo cuenta el que se elija a mano (none = true).
export function activePlan(ev) {
  const sel = S.dplan && S.dplan !== 'auto' ? S.dplan : null;
  const chosen = sel ? ev.plans.find((p) => p.key === sel) : null;
  const cur = chosen || ev.best;
  const none = !chosen && !!(S.party && S.party.length < 5);
  const switchTo = chosen && ev.best.key !== chosen.key && ev.best.score - chosen.score >= 0.12 ? ev.best : null;
  return { cur, auto: !chosen, switchTo, none };
}

// Bonus para «Sugerir mejor draft»: encaje del equipo completo con el plan activo y con el rival (pequeño frente a los datos)
export function planBonus(ours, theirs, plan) {
  if (!plan) return 0;
  const E = styleOf(theirs);
  const w = womboOf(ours.filter(Boolean)).level;
  return (w === 'real' ? 5 : w === 'possible' ? 2 : 0) + 14 * planFit(plan, ours).fit + 4 * advantage(plan, E && E.key); // la composición pesa lo máximo en «Sugerir draft»
}
