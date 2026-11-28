// Ficha rápida de campeón dentro del draft (como el panel lateral de un juego): consejos, habilidades, build y duelos.
// Se abre con un clic en cualquier campeón del draft o con atajos de teclado, y no saca al jugador de la pantalla de draft.
import { S, ROLES, ROLE_NAME, esc, champ, cimg, roleGlyph } from './core.js';
import { buildBlock } from './draftnow.js';
import { advise } from './advisor.js';
import { counterPicks } from './analytics.js';
import { flexRoles } from './draftplan.js';
import { contributes, planName, evaluatePlans, activePlan } from './plans.js';
import { profOf } from './comp.js';

export const CK_TABS = [['tips', 'Consejos'], ['abil', 'Habilidades'], ['build', 'Runas y build'], ['duel', 'Duelo']];
S.ck = S.ck || { open: false, id: null, tab: 'tips', data: {}, loading: false, error: '' };
const TAG_ES = { Tank: 'Tanque', Fighter: 'Luchador', Mage: 'Mago', Assassin: 'Asesino', Marksman: 'Tirador', Support: 'Soporte' };
const pc = (v) => Math.round(v * 100) + '%';

// campeones del draft en orden de recorrido con ← →: los nuestros y luego los rivales
export function ckList() {
  const out = [];
  S.profiles.forEach((_, i) => { if (S.draft.ours[i]) out.push({ id: S.draft.ours[i], side: 'ours', slot: i }); });
  S.draft.theirs.forEach((id, r) => { if (id) out.push({ id, side: 'theirs', slot: r }); });
  return out;
}
const whereIs = (id) => ckList().find((x) => x.id === id) || null;

export function openCk(id, tab) {
  S.ck.open = true; S.ck.id = +id; if (tab) S.ck.tab = tab; S.ck.error = '';
}
export function closeCk() { S.ck.open = false; }
export function cycleCk(dir) {
  const L = ckList();
  if (!L.length) return;
  const k = L.findIndex((x) => x.id === S.ck.id);
  openCk(L[(k + dir + L.length) % L.length].id);
}
// atajo «I»: ficha de mi pick o, si aún no he elegido, del primero que se me sugiere
export function ckForMe(pi, planKey) {
  const mine = S.draft.ours[pi];
  if (mine) return openCk(mine);
  const R = advise(pi, S.draft, { plan: planKey });
  const first = R.ok && R.ranked[0] ? R.ranked[0].id : null;
  if (first) openCk(first);
}

function load(rerender) {
  const c = champ(S.ck.id);
  if (!c || S.ck.data[S.ck.id] || S.ck.loading || S.ck.error || !window.api || !window.api.champGet) return;
  S.ck.loading = true;
  window.api.champGet(c.id).then((r) => { S.ck.loading = false; if (r.ok) S.ck.data[S.ck.id] = r.data; else S.ck.error = r.message || 'No se pudo cargar la ficha.'; rerender(); }).catch((e) => { S.ck.loading = false; S.ck.error = String(e); rerender(); });
}

function tipsTab(d, ctx, plan) {
  const mine = ctx.side === 'ours', ally = (d.allytips || []).map((t) => `<li>${esc(t)}</li>`).join(''), enemy = (d.enemytips || []).map((t) => `<li>${esc(t)}</li>`).join('');
  const box = (t, l, k) => `<div class="ck-box ${k}"><h4>${t}</h4><ul class="ln-ul">${l || '<li>Sin consejos oficiales.</li>'}</ul></div>`;
  const ap = contributes(plan, S.ck.id);
  const fit = `<div class="ck-fit"><b>En tu plan (${esc(planName(plan))}):</b> ${ap.length ? `aporta ${esc(ap.join(', '))}.` : 'no aporta nada claro a este plan.'}</div>`;
  return `${fit}${mine || !ctx.side ? box('Cómo se juega', ally, 'good') + box('Cómo se le gana', enemy, 'warn') : box('Cómo se le gana', enemy, 'warn') + box('Cómo se juega (lo que hará)', ally, 'good')}<p class="hint">Consejos oficiales de Riot: no dependen del parche actual.</p>`;
}
function abilTab(d) {
  const sp = (s) => `<div class="ce-sp"><div class="ce-k">${esc(s.key)}</div><div><b>${esc(s.name)}</b><p>${esc(s.text)}</p></div></div>`;
  return `<div class="ce-sp"><div class="ce-k">P</div><div><b>${esc(d.passive.name)}</b><span class="chip2 mute">Pasiva</span><p>${esc(d.passive.text)}</p></div></div>${(d.spells || []).map(sp).join('')}`;
}
function duelTab(ctx, pi) {
  if (ctx.side === 'theirs') {
    const answers = S.T && S.T.players[pi] ? counterPicks(pi, S.ck.id) : [];
    const role = ROLES[ctx.slot];
    const rows = answers.length ? answers.map((a) => `<div class="hrow">${cimg(a.id, 'sm')}<span>${esc(champ(a.id).name)}</span><b>${pc(a.wr)}</b><em>${a.g} part.</em></div>`).join('') : '<div class="empty sm">Sin historial vuestro contra este campeón.</div>';
    return `<h4 class="sub-h">Tus mejores respuestas contra ${esc(champ(S.ck.id).name)} <small>según tu historial</small></h4>${rows}<p class="hint">Lo juegan en ${ROLE_NAME[role]} en este draft. ${flexRoles(S.ck.id).length >= 2 ? 'Es flex: puede acabar en otra línea.' : ''}</p>`;
  }
  const R = advise(ctx.slot ?? pi, S.draft, {});
  const foe = R.ok ? R.foe : null;
  if (!foe) return '<div class="empty sm">Aún no hay rival en tu línea: añádelo para ver el duelo.</div>';
  const mu = S.T && S.T.matchups.get(`${ctx.slot}:${S.ck.id}|${foe}`), mp = S.PM && S.PM.st.mu.get(`${ROLES.indexOf(R.role)}:${S.ck.id}|${foe}`);
  return `<h4 class="sub-h">Tu línea: ${esc(champ(S.ck.id).name)} contra ${esc(champ(foe).name)}</h4>
    <div class="hrow"><span>Tu historial</span><b>${mu ? `${mu.w}–${mu.g - mu.w}` : '—'}</b><em>${mu ? mu.g + ' part.' : 'sin partidas'}</em></div>
    <div class="hrow"><span>Partidas pro</span><b>${mp && mp.g ? pc(mp.w / mp.g) : '—'}</b><em>${mp ? mp.g + ' part.' : 'sin muestra'}</em></div>`;
}

export function ckPanel(rerender) {
  const O = S.ck;
  if (!O.open || !O.id || !champ(O.id)) return '';
  load(rerender);
  const c = champ(O.id), d = O.data[O.id], ctx = whereIs(O.id) || { side: null, slot: 0 };
  const pi = S.me != null ? S.me : 0, members = S.party && S.party.length ? S.party : [pi];
  const plan = activePlan(evaluatePlans(S.draft.ours, S.draft.theirs, members)).cur.key;
  const role = ctx.side === 'theirs' ? ROLES[ctx.slot] : ctx.side === 'ours' ? ((S.draft.role && S.draft.role[ctx.slot]) || S.profiles[ctx.slot].role) : S.profiles[pi].role;
  const P = profOf(O.id), fl = flexRoles(O.id);
  const meter = (l, v) => `<span class="ck-m"><small>${l}</small><b><i style="width:${Math.round(v / 3 * 100)}%"></i></b></span>`;
  let body;
  if (!d && !O.error) body = '<div class="empty sm">Cargando la ficha…</div>';
  else if (O.error) body = `<div class="empty sm">${esc(O.error)}</div>`;
  else if (O.tab === 'abil') body = abilTab(d);
  else if (O.tab === 'build') {
    const R = advise(ctx.side === 'ours' ? ctx.slot : pi, S.draft, {});
    body = buildBlock(ctx.side === 'ours' ? ctx.slot : pi, { ...R, ok: true, role, foe: ctx.side === 'ours' && R.ok ? R.foe : null }, O.id);
  } else if (O.tab === 'duel') body = duelTab(ctx, pi);
  else body = tipsTab(d, ctx, plan);
  const tabs = CK_TABS.map(([k, t], n) => `<button class="${O.tab === k ? 'on' : ''}" data-ck="tab:${k}"><kbd>${n + 1}</kbd> ${t}</button>`).join('');
  return `<aside class="ckdock" role="dialog" aria-label="Ficha de ${esc(c.name)}">
    <div class="ck-hero" style="background-image:linear-gradient(180deg,rgba(1,10,19,.25),#0a1428 96%),url(https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${esc(c.id)}_0.jpg)">
      <button class="ck-x" data-ck="close" title="Cerrar (Esc)">×</button>
      <div class="ck-id"><h3>${esc(c.name)}</h3><p>${esc((d && d.title) || c.title || '')}</p>
        <div class="chips">${(c.tags || []).map((t) => `<span class="chip2 mute">${TAG_ES[t] || t}</span>`).join('')}${ctx.side ? `<span class="chip2 ${ctx.side === 'ours' ? 'ok' : 'warn'}">${ctx.side === 'ours' ? 'Tu equipo' : 'Rival'} · ${roleGlyph(role)} ${ROLE_NAME[role]}</span>` : ''}${fl.length >= 2 ? `<span class="chip2 ok">Flex: ${fl.map((r) => ROLE_NAME[r]).join(' / ')}</span>` : ''}</div></div>
      <div class="ck-ms">${meter('Daño', P.d)}${meter('Aguante', P.u)}${meter('Control', P.c)}${meter('Movilidad', P.m)}${meter('Utilidad', P.ut)}</div></div>
    <nav class="ck-tabs">${tabs}</nav>
    <div class="ck-body">${body}</div>
    <footer class="ck-keys"><kbd>←</kbd><kbd>→</kbd> campeón · <kbd>1</kbd>-<kbd>4</kbd> pestaña · <kbd>Esc</kbd> cerrar</footer>
  </aside>`;
}
