// ¿Le queda sitio a un equipo para un campeón? Sirve para no banear (ni proponer banear) lo que el rival ya no puede jugar.
import { S, ROLES } from './core.js';
import { roleFits } from './analytics.js';
import { ogShares } from './opggdata.js';

// Dónde se juega cada campeón: manda la solo queue (OP.GG, lo que se ve en vuestros drafts); sin esos datos, las partidas pro.
export function roleCounts(id) {
  const og = ogShares(id);
  const cr = S.PM && S.PM.st.cr;
  const g = og || ROLES.map((_, k) => ((cr && cr.get(`${k}:${id}`)) || { g: 0 }).g);
  return { g, tot: g.reduce((s, v) => s + v, 0), src: og ? 'og' : 'pro' };
}
// ¿juega este campeón esta posición de verdad? (parte apreciable de sus partidas ahí; sin datos, por sus etiquetas)
export function canPlay(id, r) {
  const c = roleCounts(id), og = c.src === 'og';
  return c.tot >= (og ? 200 : 8) ? c.g[r] >= Math.max(og ? 100 : 5, 0.12 * c.tot) : roleFits(id, ROLES[r]);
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
