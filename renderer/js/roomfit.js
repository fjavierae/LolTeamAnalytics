// ¿Le queda sitio a un equipo para un campeón? Sirve para no banear (ni proponer banear) lo que el rival ya no puede jugar.
import { S, ROLES } from './core.js';
import { roleFits } from './analytics.js';
import { ogShares, ogLaneList } from './opggdata.js';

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
  if (c.tot < (og ? 200 : 8)) return roleFits(id, ROLES[r]);
  if (c.g[r] >= Math.max(og ? 100 : 5, 0.12 * c.tot)) return true;
  // un campeón de otra línea que en esta ya es una elección habitual (Xerath, Taliyah o Syndra de ADC): es poco para él, pero mucho para la línea
  return og && ogLaneList(ROLES[r]).some((e) => e.id === id && e.pick >= 0.01 && e.play >= 100);
}
export const playsRole = (id, role) => canPlay(id, ROLES.indexOf(role));
// coloca «id» en un equipo (picks por línea) usando solo líneas que juega; si las suyas están ocupadas, mueve a quien pueda irse a otra
// de las suyas. Devuelve { team, role } o null si no hay forma: entonces ese campeón no se puede elegir.
export function seatPick(team, id) {
  for (let r = 0; r < ROLES.length; r++) {
    if (!canPlay(id, r)) continue;
    const t = [...team], seen = new Set([r]);
    const free = (x) => !t[x] || ROLES.some((_, s) => { if (seen.has(s) || !canPlay(t[x], s)) return false; seen.add(s); if (!free(s)) return false; t[s] = t[x]; t[x] = null; return true; });
    if (free(r)) { t[r] = id; return { team: t, role: r }; }
  }
  return null;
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
