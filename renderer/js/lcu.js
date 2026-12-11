// Champ select en vivo (opcional, desactivado por defecto): vuelca lo que el cliente muestra en el constructor de draft.
import { musicSync } from './music.js';
import { S, ROLES } from './core.js';
import { ensureDraft, saveDraft } from './draft.js';
import { champ } from './core.js';
import { advise } from './advisor.js';
import { roleCounts } from './roomfit.js';

// Seguimiento del consejo: se anota qué se sugería antes de elegir y qué se eligió; el resultado se une después con la partida jugada
let snap = null;
function watchSuggestions(mePi) {
  try {
    if (mePi == null || S.draft.ours[mePi]) return;
    const R = advise(mePi, S.draft, {});
    if (R && R.ok && R.ranked && R.ranked.length) snap = { pi: mePi, ids: R.ranked.map((x) => x.id), plan: R.plan ? R.plan.key || R.plan.id || '' : '', at: Date.now() };
  } catch { /* sin consejo */ }
}
function logPick(pi) {
  try {
    const picked = S.draft.ours[pi];
    if (!snap || snap.pi !== pi || !picked) return;
    const e = { ts: snap.at, pi, picked, top: snap.ids, rank: snap.ids.indexOf(picked), plan: snap.plan };
    S.sugLog = [...(S.sugLog || []), e].slice(-300);
    window.api.setConfig({ sugLog: S.sugLog });
  } catch { /* sin registro */ } finally { snap = null; }
}

// Traduce la sesión (campeón y posición por casilla) a las casillas del draft: ours[índice de jugador], theirs[línea].
export function mapSession(sess, profiles = S.profiles, roles = (S.draft && S.draft.role) || null, meIdx = S.me) {
  const roleIdx = (pos) => ({ top: 0, jungle: 1, middle: 2, bottom: 3, utility: 4 }[pos] ?? -1);
  const roleOfSlot = (i) => (roles && roles[i]) || profiles[i].role;
  const ours = [null, null, null, null, null], theirs = [null, null, null, null, null];
  let mePi = null;
  const team = sess.myTeam || [], slot = new Map(), taken = new Set(), flexed = {};
  const valid = (i) => Number.isInteger(i) && i >= 0 && i < profiles.length && !taken.has(i);
  const put = (m, i) => { slot.set(m.cell, i); taken.add(i); };
  // 1) los del grupo que se han reconocido por su cuenta, estén en la posición que estén
  for (const m of team) if (valid(m.who)) put(m, m.who);
  // 2) tú, si no se te ha reconocido (otra cuenta): quien hayas dicho que eres
  const mine = team.find((m) => m.cell === sess.me);
  if (mine && !slot.has(mine.cell) && valid(meIdx)) put(mine, meIdx);
  // 3) el resto, por posición entre los huecos libres; y si la suya ya está ocupada, al hueco que quede (nadie se pierde)
  const rest = () => team.filter((m) => !slot.has(m.cell) && roleIdx(m.pos) >= 0);
  for (const m of rest()) {
    const i = profiles.findIndex((p, k) => !taken.has(k) && ROLES.indexOf(roleOfSlot(k)) === roleIdx(m.pos));
    if (i >= 0) put(m, i);
  }
  for (const m of rest()) { const i = profiles.findIndex((p, k) => !taken.has(k)); if (i >= 0) put(m, i); }
  for (const m of team) {
    const pi = slot.get(m.cell), id = m.champ || m.intent;
    if (pi == null) continue;
    const r = roleIdx(m.pos);
    if (r >= 0) flexed[pi] = ROLES[r];
    if (m.cell === sess.me) mePi = pi;
    if (id) ours[pi] = id;
  }
  // con quién juegas de verdad: solo si de todas las casillas se sabe quién es
  let party = null;
  if (team.length && team.every((m) => m.who !== undefined) && team.some((m) => m.who >= 0)) {
    party = [...new Set(team.filter((m) => m.who >= 0).map((m) => m.who).concat(mePi == null ? [] : [mePi]))].sort((x, y) => x - y);
  }
  // El cliente NO dice la posición de los rivales en el champ select: se deduce de dónde se suele jugar cada campeón
  const pending = [];
  for (const m of sess.theirTeam || []) {
    if (!m.champ) continue;
    const r = roleIdx(m.pos);
    if (r >= 0 && !theirs[r]) theirs[r] = m.champ; else pending.push(m.champ);
  }
  assignRoles(pending, theirs).forEach(([id, r]) => { theirs[r] = id; });
  return { ours, theirs, mePi, bans: sess.bans || [], banMine: sess.banMine ?? null, flexed, party };
}

// Nuevas posiciones de cada hueco: primero las que cambiaste a mano, luego las que dice el cliente y el resto como estaban
export function seatRoles(current, seen, lock = {}) {
  const out = [null, null, null, null, null], used = new Set();
  const set = (i, r) => { if (!out[i] && r && !used.has(r)) { out[i] = r; used.add(r); } };
  current.forEach((r, i) => { if (lock[i]) set(i, r); });
  Object.entries(seen).forEach(([i, r]) => set(+i, r));
  current.forEach((r, i) => set(i, r));
  ROLES.forEach((r) => { if (!used.has(r)) set(out.indexOf(null), r); });
  return out;
}

// Reparte campeones sin posición conocida entre las posiciones libres, maximizando lo habitual en pro (y las etiquetas como respaldo)
const TAG_ROLE = { Support: [[4], 0.3], Marksman: [[3], 0.3], Mage: [[2], 0.2], Assassin: [[2, 1], 0.15], Tank: [[0, 1], 0.15], Fighter: [[0, 1], 0.15] };
function roleScore(id, r) {
  const { g, tot } = roleCounts(id); // la posición del rival se deduce de la solo queue (OP.GG); sin datos, de las partidas pro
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
let lastMe = null;
let timer = null, liveRerender = () => {}, liveGo = null, simTimer = null;
// vacía el draft y lo que dependía de él (para que no se mezcle una partida con la siguiente)
export function clearDraft() {
  ensureDraft();
  if (S.load) { S.load.open = false; S.load.foe = null; S.load.opt = null; S.load.msg = null; }
  S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null]; S.draft.flex = [false, false, false, false, false]; S.draft.bans = []; S.draft.banMine = null; S.draft.planChosen = false;
  S.dplan = 'auto';
  S.held = null; S.preview = false; S.draft.roleLock = {}; S.draft.live = [];
  if (S.partyBefore) { S.party = S.partyBefore; S.partyBefore = null; } // vuelve tu «¿con quién juegas?»
  if (S.dui) { S.dui.sg = null; S.dui.coach = false; S.dui.side = null; S.dui.i = null; S.dui.dismiss = []; S.dui.phaseSel = null; S.dui.q = ''; }
  saveDraft();
}
// aplica una sesión de champ select (real o simulada) al draft
export function applyState(r) {
  const was = S.lcu.state;
  S.lcu.state = r.state;
  musicSync(r.state === 'select'); // música de fondo mientras dura el champ select
  if (S.lcu.sim && S.lcu.sim.on) S.lcu.endsAt = r.state === 'select' ? Date.now() + 30000 : 0;
  S.lcu.ph = r.state === 'select' ? r.ph || null : null;
  if (r.state === 'select') {
    ensureDraft();
    if (was !== 'select') { // empieza un champ select nuevo: se limpia lo anterior y te lleva a la pantalla de draft
      clearDraft();
      // las posiciones de la partida anterior no valen para esta
      if ((r.myTeam || []).some((m) => m.pos)) S.draft.role = S.profiles.map((p) => p.role);
      if (liveGo) liveGo();
    }
    const M = mapSession(r);
    if (was !== 'select') snap = null;
    if (M.mePi != null) lastMe = M.mePi;
    S.lcu.mePi = M.mePi; S.lcu.locked = !!r.locked;
    if (!(S.lcu.sim && S.lcu.sim.on)) watchSuggestions(M.mePi); // lo que se sugería con lo que había ANTES de tu pick
    // las posiciones del cliente se siguen solas, salvo las que hayas cambiado a mano en esta selección
    if (Array.isArray(S.draft.role) && S.draft.role.length === 5) S.draft.role = seatRoles(S.draft.role, M.flexed, S.draft.roleLock || {});
    if (M.party) { if (!S.partyBefore) S.partyBefore = S.party; S.party = M.party; }
    // si alguien cambia de casilla o de campeón, el anterior no se queda puesto
    const was5 = S.draft.live || [], placed = new Set(M.ours.filter(Boolean));
    S.draft.ours.forEach((id, i) => { if (!M.ours[i] && id && (id === was5[i] || placed.has(id))) S.draft.ours[i] = null; });
    M.ours.forEach((id, i) => { if (id) S.draft.ours[i] = id; });
    S.draft.live = M.ours.slice();
    S.draft.theirs = M.theirs.slice(); // el rival se lee entero de cada sesión (así no quedan picks de una partida anterior)
    S.draft.bans = M.bans; S.draft.banMine = M.banMine;
    if (M.mePi != null) S.adv = { pi: M.mePi };
    saveDraft();
  } else if (was === 'select' && !(S.lcu.sim && S.lcu.sim.on)) endSelect();
  liveRerender();
}
// Termina el champ select. Si tenías campeón, el draft y tu matchup se quedan en pantalla para consultarlos jugando, hasta que
// empiece otra selección o los cierres. Sin campeón (alguien salió antes) se vacía todo.
function endSelect() {
  const pi = lastMe; lastMe = null;
  if (pi != null) logPick(pi);
  if (pi == null || !S.draft.ours[pi]) { clearDraft(); return; }
  S.held = { mePi: pi };
  const L = S.load;
  if (L) { if (!L.open) { L.open = true; L.tab = 'matchup'; L.foe = null; L.sy = 0; } L.msg = null; }
  if (S.dui) { S.dui.sg = null; S.dui.coach = false; S.dui.phaseSel = null; }
  if (liveGo) liveGo();
}
// segundos que quedan en la fase actual del champ select, según el cliente (o la simulación)
export const timeLeft = () => (S.lcu && S.lcu.state === 'select' && S.lcu.endsAt ? Math.max(0, Math.ceil((S.lcu.endsAt - Date.now()) / 1000)) : null);
if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  const iv = setInterval(() => { const n = document.getElementById('lv-time'); const v = timeLeft(); if (n && v != null) { n.textContent = v; n.parentElement.classList.toggle('low', v <= 5); } }, 500);
  if (iv && iv.unref) iv.unref();
}
export function startLive(rerender, goDraft) {
  liveRerender = rerender; liveGo = goDraft;
  if (timer) return;
  timer = setInterval(async () => {
    if (!S.lcu.on || !window.api.lcuSession || (S.lcu.sim && S.lcu.sim.on)) return; // se vigila desde cualquier pantalla
    const r = await window.api.lcuSession().catch(() => ({ state: 'noclient' }));
    const { left, ...rest } = r; // el tiempo cambia en cada lectura: no obliga a repintar
    S.lcu.endsAt = r.state === 'select' && left ? Date.now() + left * 1000 : 0;
    const key = JSON.stringify(rest);
    if (key === S.lcu.last) return;
    S.lcu.last = key;
    applyState(r);
  }, 2500);
}

// ---------- probador: simula un champ select para ver cómo se comporta el draft sin estar en partida ----------
const POS = ['top', 'jungle', 'middle', 'bottom', 'utility'];
export function simSteps(seedIn) {
  let seed = seedIn >>> 0; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const keys = Object.values(S.champs).map((c) => c.key), used = new Set();
  const pickFor = (r) => {
    let pool = [];
    if (S.PM) for (const [k, o] of S.PM.st.cr.entries()) { const [rr, id] = k.split(':'); if (+rr === r && o.g >= 15 && !used.has(+id) && S.champs[id]) pool.push(+id); }
    if (!pool.length) pool = keys.filter((x) => !used.has(x));
    const id = pool[Math.floor(rnd() * pool.length)]; used.add(id); return id;
  };
  const ours = ROLES.map((_, r) => pickFor(r)), theirs = ROLES.map((_, r) => pickFor(r));
  const bans = Array.from({ length: 6 }, () => pickFor(Math.floor(rnd() * 5)));
  const meRole = ROLES.indexOf(S.profiles[S.me != null ? S.me : 0].role);
  const order = [['t', 0], ['o', 0], ['o', 1], ['t', 1], ['t', 2], ['o', 2], ['o', 3], ['t', 3], ['t', 4], ['o', 4]];
  const steps = [];
  const o = [0, 0, 0, 0, 0], t = [0, 0, 0, 0, 0];
  const snap = (nb, first) => ({ state: 'select', ph: nb < 6 || first ? 'ban' : 'pick', me: meRole, phase: 'BAN_PICK', bans: bans.slice(0, nb), myTeam: ROLES.map((_, r) => ({ cell: r, champ: o[r], intent: 0, pos: POS[r] })), theirTeam: ROLES.map((_, r) => ({ cell: 5 + r, champ: t[r], intent: 0, pos: '' })) });
  steps.push(snap(0)); steps.push(snap(2)); steps.push(snap(4)); steps.push(snap(6));
  for (const [side, r] of order) { if (side === 'o') o[r] = ours[r]; else t[r] = theirs[r]; steps.push(snap(6)); }
  return steps;
}
export function startSim() {
  stopSim();
  const steps = simSteps((Date.now() ^ 0x5bd1e995) >>> 0);
  S.lcu.sim = { on: true, k: 0, n: steps.length }; S.lcu.state = 'off';
  const tick = () => { const s = S.lcu.sim; if (!s || !s.on) return; applyState(steps[s.k]); s.k++; if (s.k >= steps.length) { clearInterval(simTimer); simTimer = null; s.done = true; liveRerender(); } };
  tick(); simTimer = setInterval(tick, 2400);
}
export function stopSim() {
  const was = !!(S.lcu.sim && S.lcu.sim.on);
  if (simTimer) clearInterval(simTimer); simTimer = null;
  if (S.lcu.sim) S.lcu.sim.on = false;
  S.lcu.last = ''; S.lcu.state = 'idle';
  musicSync(false);
  if (was) { clearDraft(); liveRerender(); } // al parar la simulación el draft vuelve a vacío
}
export const liveBadge = () => {
  if (!S.lcu.on) return '';
  const m = { select: ['good', 'Champ select detectado: se actualiza solo'], idle: ['mute', 'Cliente abierto, sin champ select'], noclient: ['warn', 'No encuentro el cliente de League (¿carpeta no estándar?)'], off: ['mute', 'Buscando el cliente…'] }[S.lcu.state] || ['mute', ''];
  return `<span class="chip2 ${m[0]}">● En vivo · ${m[1]}</span>`;
};
