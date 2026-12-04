// Planes de composición: qué estilo de equipo quieres jugar, cuánto encaja con lo ya elegido y cómo se lleva con el estilo del rival.
// Prioridad del draft: 1) la composición (plan) 2) el nivel de cada jugador con sus campeones 3) la fase de líneas.
// Las reglas de encaje y la matriz de enfrentamientos son conocimiento general del juego (ver «Aprender»), no estadísticas ajustadas.
import { S, champ } from './core.js';
import { profOf } from './comp.js';
import { LESSONS, MATRIX } from './learn.js';
import { ENCHANTERS, PROTECTORS, DIVE_MARKSMEN, ENGAGERS, idKey } from './compsets.js';

// planes que se pueden elegir; el resto de estilos (escalado, wombo, sustain) se usan para reconocer al rival
export const PLAN_KEYS = ['engage', 'poke', 'protect', 'pick', 'dive', 'split'];
const lesson = (k) => LESSONS.find((l) => l.id === k);
export const planName = (k) => (lesson(k) ? lesson(k).name : k);
export const planIcon = (k) => (lesson(k) ? lesson(k).icon : '');

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
let exSets = null;
function classic(k) { // campeones clásicos de cada estilo (los de la sección Aprender) como señal adicional
  if (!exSets) { exSets = {}; for (const l of LESSONS) exSets[l.id] = new Set((l.ex || []).map(norm)); }
  return exSets[k] || new Set();
}

// rasgos de un campeón relevantes para componer
// peel = utilidad alta y poco daño propio (un mago con escudo no es un enchanter)
let trCache = new Map(), trFor = null;
export function traits(id) {
  if (trFor !== S.prof) { trCache = new Map(); trFor = S.prof; }
  if (trCache.has(id)) return trCache.get(id);
  const t = traitsRaw(id);
  trCache.set(id, t);
  return t;
}
function traitsRaw(id) {
  const p = profOf(id), c = champ(id), nm = norm(c.nameEn || c.name || c.id), idn = norm(c.id);
  const ck = idKey(c), ench = ENCHANTERS.has(ck), prot = PROTECTORS.has(ck), diver = DIVE_MARKSMEN.has(ck);
  const starter = ENGAGERS.has(ck);
  const sig = (k) => (k === 'dive' && diver) || (k === 'engage' && starter) || classic(k).has(nm) || classic(k).has(idn);
  return {
    eng: starter || (p.c >= 2 && (p.u >= 2 || p.m >= 2)), assassin: p.tag === 'Assassin', front: p.u >= 2, ranged: (p.tag === 'Marksman' || p.tag === 'Mage') && p.u <= 1,
    marksman: p.tag === 'Marksman', carry: p.tag === 'Marksman' && !diver, mage: p.tag === 'Mage', peel: ench || prot || (p.ut >= 2 && p.d <= 2), enchanter: ench, protector: prot || (p.ut >= 2 && p.d <= 2 && !(c.tags || []).includes('Support')), burst: p.tag === 'Assassin' || (p.m >= 3 && p.d >= 3), mob: p.m >= 2, cc: p.c,
    sig: Object.fromEntries(['engage', 'poke', 'protect', 'pick', 'dive', 'split', 'scale', 'wombo', 'sustain'].map((k) => [k, sig(k)])),
  };
}

// requisitos de cada plan: [descripción de lo que falta, peso, cuenta de campeones que lo cumplen, cuántos hacen falta]
const REQ = {
  engage: [['iniciador con control', 2, (t) => t.eng, 2], ['frontline', 1.5, (t) => t.front, 2], ['daño a distancia', 1, (t) => t.ranged, 1]],
  poke: [['mago o tirador de largo alcance', 2.5, (t) => t.ranged, 3], ['un cierre (engage)', 1, (t) => t.eng, 1], ['algo de peel', 0.5, (t) => t.peel, 1]],
  // proteger al carry = un tirador + una enchanter de soporte + campeones de otras líneas que también protejan (Galio, Shen...) + algo de frontline
  protect: [['un tirador al que proteger', 2, (t) => t.carry, 1], ['una enchanter de soporte (peel y escudos)', 2.5, (t) => t.enchanter, 1], ['protectores en otras líneas (tipo Galio o Shen)', 1.5, (t) => t.protector, 1], ['frontline', 1, (t) => t.front, 1]],
  pick: [['asesino o campeón de caza', 2.5, (t) => t.burst, 2], ['control para atrapar', 1, (t) => t.cc >= 2, 2], ['movilidad', 1, (t) => t.mob, 3]],
  dive: [['campeones de entrada rápida', 2.5, (t) => t.eng || t.burst, 2], ['movilidad', 1, (t) => t.mob, 3], ['una frontline que abra', 1, (t) => t.front, 1]],
  split: [['un campeón de presión en línea (split)', 2.5, (t) => t.sig.split, 1], ['un iniciador para pelear 4v5 en el mapa', 1, (t) => t.eng, 1], ['movilidad', 1, (t) => t.mob, 2]],
};
// lo que va EN CONTRA de un plan: tener más de «max» campeones así lo desmonta (p. ej. dos asesinos no se pueden proteger)
const PEN = {
  protect: [['varios asesinos', 2, (t) => t.burst, 1]],
  poke: [['demasiados tanques', 1.5, (t) => t.front, 2]],
  dive: [['demasiado alcance sin entrada', 1.5, (t) => t.ranged, 2]],
  engage: [['sin tanques ni iniciadores y mucho alcance', 1.5, (t) => t.ranged, 3]],
};
// imprescindibles: sin esto el equipo NO es de ese estilo, por mucho que sume lo demás (Rell + Samira no es «proteger al carry»)
const MUST = {
  protect: [[(t) => t.carry, 1], [(t) => t.enchanter, 1]],
  engage: [[(t) => t.eng, 1]],
  poke: [[(t) => t.ranged, 2]],
  dive: [[(t) => t.eng || t.burst || t.sig.dive, 2]],
  pick: [[(t) => t.sig.pick || t.assassin, 2]], // hace falta caza de verdad: ganchos, lazos o asesinos
  split: [[(t) => t.sig.split, 1]],
};
const EMPTY_CREDIT = 0.35; // un hueco libre cuenta como probable de rellenar el requisito

// ids: campeones elegidos (nulos = hueco libre). Devuelve el encaje 0-1 y lo que aún falta
export function planFit(plan, ids) {
  const picked = ids.filter(Boolean), empties = ids.length - picked.length, T = picked.map(traits);
  let got = 0, tot = 0;
  const missing = [];
  for (const [label, w, test, need] of REQ[plan] || []) {
    const have = T.filter((t) => test(t)).length;
    const eff = Math.min(1, (have + EMPTY_CREDIT * empties) / need);
    got += w * eff; tot += w;
    if (have < need) missing.push({ label, need: need - have });
  }
  let pen = 0;
  for (const [, w, test, max] of PEN[plan] || []) { const c = T.filter((t) => test(t)).length; if (c > max) pen += w * Math.min(1, (c - max) / 2); }
  const sigN = T.filter((t) => t.sig[plan]).length;
  const bonus = Math.min(0.2, sigN * 0.07);
  // tres o más iniciadores reconocidos definen el equipo
  const core = plan === 'engage' && T.filter((t) => t.sig.engage).length >= 2 ? 0.12 : 0;
  const broken = (MUST[plan] || []).some(([test, need]) => T.filter((t) => test(t)).length + empties < need); // ni rellenando los huecos libres se cumple
  const fit = Math.max(0, Math.min(1, (got - pen) / (tot || 1) + bonus + core));
  return { fit: broken ? Math.min(fit, 0.3) : fit, missing };
}

// desempate: si dos planes encajan igual, gana el más específico (un equipo con enchanter + tirador es «proteger», no solo «engage»)
const SPEC = { protect: 0.04, pick: 0.02, poke: 0.02, dive: 0.01, split: 0, engage: 0 };
// estilo reconocible del equipo (para el rival) con al menos 3 campeones: el de mejor encaje, si es suficiente
export function styleOf(ids) {
  if (ids.filter(Boolean).length < 3) return null;
  const all = ['engage', 'poke', 'protect', 'pick', 'dive', 'split'];
  const sc = all.map((k) => [k, planFit(k, ids.filter(Boolean)).fit]).sort((a, b) => b[1] + SPEC[b[0]] - (a[1] + SPEC[a[0]]));
  return sc[0][1] >= 0.62 ? { key: sc[0][0], fit: sc[0][1] } : null;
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
// ¿este campeón aporta a algún requisito del plan? (número de requisitos que cumple)
// etiquetas de los requisitos del plan que cumple el campeón (para explicar por qué encaja)
export function contributes(plan, id) {
  const t = traits(id);
  const out = (REQ[plan] || []).filter(([, , test]) => test(t)).map(([label]) => label);
  if (t.sig[plan]) out.push('campeón clásico de este estilo');
  return out;
}
export function planContribution(plan, id) {
  const t = traits(id);
  return (REQ[plan] || []).filter(([, , test]) => test(t)).length + (t.sig[plan] ? 1 : 0);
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
  return 14 * planFit(plan, ours).fit + 4 * advantage(plan, E && E.key); // la composición pesa lo máximo en «Sugerir draft»
}
