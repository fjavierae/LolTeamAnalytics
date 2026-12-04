// ¿Le queda sitio a un equipo para un campeón? Sirve para no banear (ni proponer banear) lo que el rival ya no puede jugar.
import { S, ROLES } from './core.js';
import { roleFits } from './analytics.js';

// ¿juega este campeón esta posición de verdad? (parte apreciable de sus partidas pro ahí; sin datos, por sus etiquetas)
export function canPlay(id, r) {
  const cr = S.PM && S.PM.st.cr;
  const g = ROLES.map((_, k) => ((cr && cr.get(`${k}:${id}`)) || { g: 0 }).g), tot = g.reduce((s, v) => s + v, 0);
  return tot >= 8 ? g[r] >= Math.max(5, 0.12 * tot) : roleFits(id, ROLES[r]);
}
// team: picks por posición. Cuenta los flex: sus campeones pueden cambiar de línea si la juegan.
// Banear un tirador cuando el rival ya tiene el suyo no sirve de nada.
export function hasRoomFor(team, id) {
  const roles = (c, own) => ROLES.map((_, r) => r).filter((r) => r === own || canPlay(c, r));
  const all = [...team.map((c, i) => (c ? { roles: roles(c, i) } : null)).filter(Boolean), { roles: roles(id, -1) }];
  all.sort((a, b) => a.roles.length - b.roles.length);
  const used = new Set();
  const place = (k) => k === all.length || all[k].roles.some((r) => { if (used.has(r)) return false; used.add(r); const ok = place(k + 1); used.delete(r); return ok; });
  return place(0);
}
