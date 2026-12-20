// Foco personal: quién eres, con quién juegas hoy, posiciones del equipo y recomendación de cambios de rol.
import { S, ROLES, ROLE_NAME, esc, pimg, rankOf, rankLabel, roleGlyph, champ } from './core.js';
import { roleData, champProfile, roleOf } from './analytics.js';

const KM = 'lta_me_v1', KP = 'lta_party_v1';

// ---------- estado persistente ----------
export function loadMe() {
  const N = S.profiles.length;
  try { const m = localStorage.getItem(KM); S.me = m === null || m === '' ? null : +m; } catch { S.me = null; }
  if (S.me != null && !(S.me >= 0 && S.me < N)) S.me = null;
  let p = null;
  try { p = JSON.parse(localStorage.getItem(KP) || 'null'); } catch { p = null; }
  S.party = Array.isArray(p) ? [...new Set(p.filter((i) => Number.isInteger(i) && i >= 0 && i < N))] : null;
  if (!S.party || !S.party.length) S.party = S.profiles.map((_, i) => i);
  if (S.me != null && !S.party.includes(S.me)) S.party.push(S.me);
  S.party.sort((a, b) => a - b);
  if (S.me != null) focusOn(S.me);
}
function focusOn(i) {
  S.player = i; S.adv = { pi: i }; S.role = S.profiles[i].role;
}
const saveMe = () => { try { localStorage.setItem(KM, S.me == null ? '' : String(S.me)); localStorage.setItem(KP, JSON.stringify(S.party)); } catch { /* ignore */ } };
export function setMe(i) {
  S.me = i;
  if (!S.party.includes(i)) S.party.push(i);
  S.party.sort((a, b) => a - b);
  focusOn(i); saveMe();
}
export function toggleParty(i) {
  if (i === S.me) return;
  S.party = S.party.includes(i) ? S.party.filter((x) => x !== i) : [...S.party, i].sort((a, b) => a - b);
  saveMe();
}
export const isSolo = () => !S.party || S.party.length <= 1;
export const meName = () => (S.me != null && S.profiles[S.me] ? S.profiles[S.me].gameName : '');

// ---------- posiciones del draft ----------
export function ensureRoles() {
  if (!S.draft) return;
  if (!Array.isArray(S.draft.role) || S.draft.role.length !== 5 || new Set(S.draft.role).size !== 5) S.draft.role = S.profiles.map((p) => p.role);
}
// El hueco i pasa a la posición «role»; quien la tuviera se queda con la que dejas (siempre hay una persona por posición)
export function setSlotRole(i, role) {
  ensureRoles();
  if (!ROLES.includes(role)) return;
  const j = S.draft.role.findIndex((r, k) => k !== i && r === role), old = S.draft.role[i];
  S.draft.role[i] = role;
  if (j >= 0) S.draft.role[j] = old;
}

// ---------- cambios de posición recomendados (solo entre quienes jugáis juntos) ----------
function perms(a) {
  if (a.length <= 1) return [a];
  const out = [];
  a.forEach((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).forEach((p) => out.push([x, ...p])));
  return out;
}
const K_PRO = 20;
export function suggestRoleSwaps(draft = S.draft, { max = 2, minGames = 5, minGain = 1.0 } = {}) {
  const PM = S.PM;
  if (!PM) return { ok: false, reason: 'Cargando las partidas pro…' };
  if (!S.T) return { ok: false, reason: 'Sin datos del equipo.' };
  ensureRoles();
  const movers = (S.party || []).filter((i) => draft.ours[i]);
  if (movers.length < 2) return { ok: true, list: [], note: 'Hacen falta al menos 2 jugadores del grupo con campeón elegido para valorar un cambio de posición.' };
  const slotRole = (i, assign) => (assign && assign[i]) || roleOf(i);
  const arr = (assign) => { const a = [null, null, null, null, null]; draft.ours.forEach((id, i) => { if (id) a[ROLES.indexOf(slotRole(i, assign))] = id; }); return a; };
  const b = draft.theirs;
  const cur = PM.predict(arr(null), b).logit, curRoles = movers.map((i) => roleOf(i));
  const proSm = (r, id) => { const o = PM.st.cr.get(`${r}:${id}`) || { g: 0, w: 0 }; return { g: o.g, wr: (o.w + K_PRO * 0.5) / (o.g + K_PRO) }; };
  const out = [];
  for (const p of perms(curRoles)) {
    if (p.every((r, k) => r === curRoles[k])) continue;
    const assign = {}; movers.forEach((i, k) => { assign[i] = p[k]; });
    const moved = movers.filter((i) => assign[i] !== roleOf(i));
    if (moved.some((i) => roleData(i, assign[i]).g < minGames)) continue; // nadie cambia a una posición que no ha jugado
    const pro = 25 * (PM.predict(arr(assign), b).logit - cur);
    const moves = moved.map((i) => {
      const id = draft.ours[i], from = roleOf(i), to = assign[i], rdN = roleData(i, to), rdO = roleData(i, from);
      const pN = champProfile(i, id, to), pO = champProfile(i, id, from);
      return { i, id, from, to, gNew: rdN.g, wrNew: rdN.wr, gOld: rdO.g, wrOld: rdO.wr, smNew: pN.sm, smOld: pO.sm, champG: pN.g, proNew: proSm(ROLES.indexOf(to), id), proOld: proSm(ROLES.indexOf(from), id) };
    });
    const pers = moves.reduce((s, m) => s + 100 * (m.smNew - m.smOld), 0);
    const total = pro + 0.5 * pers;
    if (total >= minGain) out.push({ moves, pro, pers, total });
  }
  out.sort((x, y) => y.total - x.total);
  return { ok: true, list: out.slice(0, max), note: out.length ? '' : 'No hay ningún cambio de posición que mejore el draft con evidencia suficiente (se exigen 5+ partidas del jugador en la nueva posición).' };
}

// ---------- posición habitual ----------
// Cambia la de un titular; quien tuviera la nueva se queda con la que deja. El orden de los jugadores no cambia.
export function swapMainRole(players, i, role) {
  const old = players[i] && players[i].role;
  if (!ROLES.includes(role) || !old || old === role) return null;
  return players.map((p, k) => (k === i ? { ...p, role } : p.role === role ? { ...p, role: old } : p));
}
export async function setMainRole(i, role) {
  const players = swapMainRole((await window.api.getConfig()).players, i, role);
  if (!players) return;
  const r = await window.api.setConfig({ players });
  if (r && r.ok === false) { window.alert('No se ha podido guardar la posición: ' + r.error); return; }
  window.location.reload();
}

// ---------- alineación: qué suplente ocupa cada puesto hoy ----------
const keyOf = (p) => `${p.gameName}#${p.tagLine}`.toLowerCase();
// cambia un puesto, lo guarda y recarga: toda la app (historial, draft, coach) pasa a la nueva alineación
export async function setLineup(seat, key) {
  const lineup = S.profiles.map((p, i) => (i === seat ? key : p.sub ? keyOf(p) : '')).map((k, i) => (i !== seat && k && k === key ? '' : k));
  // «quién eres» va por puesto: si tú cambias de sitio o sales, se recoloca
  const mine = S.me != null && S.profiles[S.me] ? keyOf(S.profiles[S.me]) : null;
  const next = lineup.map((k, i) => k || keyOf(S.roster.filter((p) => !p.bench)[i]));
  const at = mine ? next.indexOf(mine) : -1;
  try { localStorage.setItem(KM, at < 0 ? '' : String(at)); localStorage.removeItem(KP); } catch { /* ignore */ }
  await window.api.setConfig({ lineup });
  window.location.reload();
}
function lineupHtml() {
  const all = S.roster || [], bench = all.filter((p) => p.bench), starters = all.filter((p) => !p.bench);
  if (!bench.length || S.demo) return '';
  const rows = S.profiles.map((p, i) => `<div class="me-line">${roleGlyph(p.role, 'sm')}<span>${ROLE_NAME[p.role]}</span><select class="sel" data-lineup="${i}"><option value="">${esc(starters[i].gameName)}</option>${bench.map((b) => `<option value="${esc(keyOf(b))}" ${p.sub && keyOf(p) === keyOf(b) ? 'selected' : ''}>${esc(b.gameName)} (suplente)</option>`).join('')}</select></div>`).join('');
  return `<h4 class="sub-h" style="margin-top:14px">Alineación de hoy</h4>${rows}<p class="hint">Al cambiar un puesto la app se recarga con esa alineación.</p>`;
}

// ---------- ventana «quién eres» ----------
export function sessionModal() {
  const cards = S.profiles.map((p, i) => {
    const r = rankOf(p);
    return `<button class="me-c ${S.me === i ? 'on' : ''}" data-act="me:${i}">${pimg(i, 'md')}<span><b>${esc(p.gameName)}</b><small>${ROLE_NAME[p.role]}${r ? ' · ' + esc(rankLabel(r)) : ''}</small></span></button>`;
  }).join('');
  const others = S.profiles.map((p, i) => (i === S.me ? '' : `<label class="bd-ck"><input type="checkbox" data-act="party:${i}" ${S.party.includes(i) ? 'checked' : ''}> ${roleGlyph(p.role, 'sm')} ${esc(p.gameName)} <small>(${ROLE_NAME[p.role]})</small></label>`)).join('');
  const who = S.me != null ? `<h4 class="sub-h" style="margin-top:14px">¿Con quién juegas hoy?</h4>${others}<p class="hint">Quienes no marques cuentan como jugadores aleatorios. Si juegas solo, el coach se centra en entrenarte a ti en solo.</p>` : '<p class="hint">Elige quién eres para que la app se centre en ti: tus picks, tus hábitos y tu plan.</p>';
  return `<div class="modal-card"><header><h3>${S.me == null ? '¿Quién eres?' : 'Tu sesión'}</h3><button class="x" data-act="close-modal">×</button></header>
    <div class="me-g">${cards}</div>${who}${lineupHtml()}
    <div class="btns" style="margin-top:14px"><button class="btn primary" data-act="session-ok" ${S.me == null ? 'disabled' : ''}>Listo</button>${S.me == null ? '<button class="btn" data-act="close-modal">Ahora no</button>' : ''}</div></div>`;
}
export function meChip() {
  if (S.me == null) return '<button class="me-chip" data-act="session"><span>¿Quién eres?</span></button>';
  return `<button class="me-chip" data-act="session" title="Cambiar quién eres y con quién juegas">${pimg(S.me, 'sm')}<span><b>${esc(meName())}</b><small>${isSolo() ? 'Jugando solo' : 'Con ' + (S.party.length - 1) + ' del grupo'}</small></span></button>`;
}
export { champ };
