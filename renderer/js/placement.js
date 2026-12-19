// Prueba de nivel por disciplina: separa el fallo de concepto (no sabes qué hacer) del de ejecución (lo sabes y no lo haces).
// Usa una situación de cada lección de Fundamentos de la disciplina; con una sola fallada se da el concepto por dominado.
import { S, rankOf } from './core.js';
import { CASES } from './fundcases.js';

const KEY = 'place_v1';
const loadAll = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
export const placementOf = (pi, disc) => (loadAll()[pi] || {})[disc] || null;
export function savePlacement(pi, disc, results, now = Date.now()) {
  const d = loadAll(); (d[pi] ||= {})[disc] = { total: results.length, ok: results.filter((r) => r.ok).length, at: now, right: results.filter((r) => r.ok).map((r) => r.lesson), miss: results.filter((r) => !r.ok).map((r) => r.lesson) };
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin guardar */ }
  return d[pi][disc];
}
// las preguntas: la primera situación de cada lección que tenga
export const placementQs = (fundIds) => fundIds.filter((id) => CASES[id] && CASES[id][0]).map((id) => ({ lesson: id, k: 0, q: CASES[id][0] }));

// 'known': concepto dominado (prueba o buen rendimiento) · 'gap': hay huecos · 'unknown': aún no se sabe
export function concept(pi, disc, tier = 0) {
  const p = placementOf(pi, disc);
  if (p) return p.total - p.ok <= 1 ? 'known' : 'gap';
  return tier >= 2 ? 'known' : 'unknown';
}
// lecciones de Fundamentos que ya se han demostrado en una prueba: no hace falta estudiarlas
export const placedKnown = (pi, lessonId) => Object.values(loadAll()[pi] || {}).some((p) => (p.right || []).includes(lessonId));

// un jugador con recorrido no empieza por la base: rango de plata o más, o muchas partidas guardadas
const TIER = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
export function experience(pi) {
  const r = rankOf(S.profiles[pi] || {}), games = (S.matches || []).filter((m) => m.members && m.members.some((x) => x.pi === pi)).length;
  const t = r ? TIER.indexOf(r.tier) : -1;
  return { tier: r ? r.tier : null, games, veteran: t >= 2 || games >= 60 };
}
