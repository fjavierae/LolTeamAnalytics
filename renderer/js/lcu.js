// Champ select en vivo (opcional, desactivado por defecto): vuelca lo que el cliente muestra en el constructor de draft.
import { S, ROLES } from './core.js';
import { ensureDraft, saveDraft } from './draft.js';
import { champ } from './core.js';

// Traduce la sesión (campeón y posición por casilla) a las casillas del draft: ours[índice de jugador], theirs[línea].
export function mapSession(sess, profiles = S.profiles, roles = (S.draft && S.draft.role) || null) {
  const roleIdx = (pos) => ({ top: 0, jungle: 1, middle: 2, bottom: 3, utility: 4 }[pos] ?? -1);
  const roleOfSlot = (i) => (roles && roles[i]) || profiles[i].role;
  const piOf = (r) => profiles.findIndex((p, i) => ROLES.indexOf(roleOfSlot(i)) === r);
  const ours = [null, null, null, null, null], theirs = [null, null, null, null, null];
  let mePi = null;
  for (const m of sess.myTeam || []) {
    const r = roleIdx(m.pos), id = m.champ || m.intent;
    if (r < 0) continue;
    const pi = piOf(r);
    if (pi < 0) continue;
    if (m.cell === sess.me) mePi = pi;
    if (id) ours[pi] = id;
  }
  // El cliente NO dice la posición de los rivales en el champ select: se deduce de dónde se suele jugar cada campeón
  const pending = [];
  for (const m of sess.theirTeam || []) {
    if (!m.champ) continue;
    const r = roleIdx(m.pos);
    if (r >= 0 && !theirs[r]) theirs[r] = m.champ; else pending.push(m.champ);
  }
  assignRoles(pending, theirs).forEach(([id, r]) => { theirs[r] = id; });
  return { ours, theirs, mePi, bans: sess.bans || [] };
}

// Reparte campeones sin posición conocida entre las posiciones libres, maximizando lo habitual en pro (y las etiquetas como respaldo)
const TAG_ROLE = { Support: [[4], 0.3], Marksman: [[3], 0.3], Mage: [[2], 0.2], Assassin: [[2, 1], 0.15], Tank: [[0, 1], 0.15], Fighter: [[0, 1], 0.15] };
function roleScore(id, r) {
  const PM = S.PM;
  const g = PM ? ROLES.map((_, k) => (PM.st.cr.get(`${k}:${id}`) || { g: 0 }).g) : [0, 0, 0, 0, 0], tot = g.reduce((s, v) => s + v, 0);
  const prior = ((champ(id) || {}).tags || []).reduce((s, t) => s + (TAG_ROLE[t] && TAG_ROLE[t][0].includes(r) ? TAG_ROLE[t][1] : 0), 0);
  return (tot ? g[r] / tot : 0) + prior;
}
export function assignRoles(ids, theirs) {
  const free = [0, 1, 2, 3, 4].filter((r) => !theirs[r]);
  if (!ids.length || !free.length) return [];
  const use = ids.slice(0, free.length);
  let best = null;
  const rec = (k, left, acc, pick) => {
    if (k === use.length) { if (!best || acc > best.acc) best = { acc, pick: pick.slice() }; return; }
    left.forEach((r, i) => { pick[k] = r; rec(k + 1, [...left.slice(0, i), ...left.slice(i + 1)], acc + roleScore(use[k], r), pick); });
  };
  rec(0, free, 0, []);
  return use.map((id, k) => [id, best.pick[k]]);
}

S.lcu = S.lcu || { on: false, state: 'off', last: '' };
let timer = null;
export function startLive(rerender, goDraft) {
  if (timer) return;
  timer = setInterval(async () => {
    if (!S.lcu.on || document.hidden || !window.api.lcuSession) return; // se vigila desde cualquier pantalla
    const r = await window.api.lcuSession().catch(() => ({ state: 'noclient' }));
    const key = JSON.stringify(r);
    if (key === S.lcu.last) return;
    const was = S.lcu.state;
    S.lcu.last = key; S.lcu.state = r.state;
    if (r.state === 'select') {
      ensureDraft();
      if (was !== 'select' && goDraft) goDraft(); // empieza un champ select: te lleva a la pantalla de draft
      const M = mapSession(r);
      M.ours.forEach((id, i) => { if (id) S.draft.ours[i] = id; });
      S.draft.theirs = M.theirs.slice(); // el rival se lee entero de cada sesión (así no quedan picks de una partida anterior)
      S.draft.bans = M.bans;
      if (M.mePi != null) S.adv = { pi: M.mePi };
      saveDraft();
    }
    rerender();
  }, 2500);
}
export const liveBadge = () => {
  if (!S.lcu.on) return '';
  const m = { select: ['good', 'Champ select detectado: se actualiza solo'], idle: ['mute', 'Cliente abierto, sin champ select'], noclient: ['warn', 'No encuentro el cliente de League (¿carpeta no estándar?)'], off: ['mute', 'Buscando el cliente…'] }[S.lcu.state] || ['mute', ''];
  return `<span class="chip2 ${m[0]}">● En vivo · ${m[1]}</span>`;
};
