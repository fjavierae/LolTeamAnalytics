// Parches: notas oficiales de Riot, clasificadas y cruzadas con vuestros campeones.
import { S, esc, pct, cimg } from './core.js';
import { shiftFor, movers } from './metashift.js';

const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const DIR = { up: ['↑ Mejora', 'good'], down: ['↓ Empeora', 'bad'], mixed: ['⇄ Mixto', 'warn'], adj: ['• Ajuste', 'mute'] };

S.pt = S.pt || { started: false, list: null, sel: '', data: {}, error: '', loading: false, scope: 'group', kind: 'champions' };

export function patchChampId(block) {
  const a = norm(block.alias), n = norm(block.name);
  const c = Object.values(S.champs).find((x) => norm(x.id) === a || norm(x.name) === n || norm(x.nameEn) === n);
  return c ? c.key : null;
}
// Relación del equipo con el campeón del parche (partidas y victorias del grupo y del jugador)
function relation(key) {
  if (key == null || !S.T) return { me: null, group: { g: 0, w: 0 } };
  const mine = S.me != null ? S.T.players[S.me].champs.find((c) => c.id === key) || null : null;
  const grp = S.T.players.reduce((a, pl) => { const c = pl.champs.find((x) => x.id === key); return c ? { g: a.g + c.g, w: a.w + c.w } : a; }, { g: 0, w: 0 });
  const mas = S.me != null ? (S.profiles[S.me].mastery || []).find((m) => m.championId === key) : null;
  return { me: mine, mas, group: grp };
}

export async function startPatches(rerender) {
  const P = S.pt;
  if (P.started) return;
  P.started = true; P.loading = true; P.error = '';
  const r = await window.api.patchList().catch((e) => ({ ok: false, message: String(e) }));
  if (!r.ok) { P.loading = false; P.error = r.message || 'No se pudo cargar el listado de parches.'; rerender(); return; }
  P.list = r.list.filter((x) => x.sort >= 26000 || x.sort >= 25000).slice(0, 40);
  await selectPatch(P.list[0] && P.list[0].version, rerender);
}
export async function selectPatch(v, rerender) {
  const P = S.pt;
  if (!v) { P.loading = false; rerender(); return; }
  P.sel = v;
  if (!P.data[v]) {
    P.loading = true; rerender();
    const r = await window.api.patchGet(v).catch((e) => ({ ok: false, message: String(e) }));
    if (r.ok) { P.data[v] = r.data; P.error = ''; } else P.error = r.message || 'No se pudo leer este parche.';
  }
  P.loading = false; rerender();
}

function changeList(b) {
  return b.details.map((d) => `${d.group ? `<h5 class="pt-g">${esc(d.group)}</h5>` : ''}<ul class="pt-ul">${d.changes.map((c) => c.before || c.label ? `<li class="${c.dir}"><b>${esc(c.label)}</b>${c.before ? `: <span class="pt-b">${esc(c.before)}</span> ⇒ <span class="pt-a">${esc(c.after)}</span>` : c.after ? `: ${esc(c.after)}` : ''}</li>` : `<li class="adj">${esc(c.raw)}</li>`).join('')}</ul>`).join('');
}

function moversPanel(v) {
  const M = movers(v);
  if (!M.ok) return panel('Meta pro tras este parche', '', `<div class="empty sm">${M.games ? `Aún hay pocas partidas pro con el parche ${esc(v)} (${M.games}) para comparar con el anterior.` : `No hay partidas pro con el parche ${esc(v)} en los datos cargados (se leen los últimos 12 meses de las ligas mayores).`}</div>`);
  const row = (r) => `<div class="hrow">${cimg(r.key, 'sm')}<span>${esc(S.champs[r.key] ? S.champs[r.key].name : r.key)}</span><b>${pct(r.b.presence)} → ${pct(r.a.presence)}</b><em>${r.b.g + r.a.g} picks</em></div>`;
  return panel('Meta pro tras este parche', `${M.games} partidas del ${esc(v)} frente a ${M.prevGames} del ${esc(M.pv)}`, `<div class="grid g2"><div><h4 class="sub-h">Suben en presencia</h4>${M.up.map(row).join('') || '<div class="empty sm">Ninguno.</div>'}</div><div><h4 class="sub-h">Bajan en presencia</h4>${M.down.map(row).join('') || '<div class="empty sm">Ninguno.</div>'}</div></div><p class="hint">Presencia = picks del campeón entre las partidas del parche, en ligas mayores (Leaguepedia). Un cambio de parche no es la única causa de un cambio de presencia: también pesan la fase del torneo y los equipos.</p>`);
}

export function patchesView() {
  const P = S.pt;
  const head = P.list ? `<div class="pt-bar"><label class="fld" style="margin:0"><span>Parche</span><select id="ptSel">${P.list.map((x) => `<option value="${x.version}" ${x.version === P.sel ? 'selected' : ''}>${x.version}</option>`).join('')}</select></label>
    <div class="seg">${[['champions', 'Campeones'], ['items', 'Objetos'], ['runes', 'Runas']].map(([k, l]) => `<button class="${P.kind === k ? 'on' : ''}" data-pt="kind:${k}">${l}</button>`).join('')}</div>
    ${P.kind === 'champions' ? `<div class="seg">${[['all', 'Todos'], ['group', 'Del grupo'], ...(S.me != null ? [['me', 'Míos']] : [])].map(([k, l]) => `<button class="${P.scope === k ? 'on' : ''}" data-pt="scope:${k}">${l}</button>`).join('')}</div>` : ''}</div>` : '';
  if (P.loading && !P.list) return panel('Parches', 'Notas oficiales de Riot', '<div class="empty">Cargando el listado de parches…</div>');
  if (P.error && !P.list) return panel('Parches', 'Notas oficiales de Riot', `<div class="empty">No se pudieron cargar los parches: ${esc(P.error)}<br>Necesitan conexión a Internet la primera vez; después quedan guardados.</div><button class="btn" data-pt="retry">Reintentar</button>`);
  const D = P.data[P.sel];
  if (!D) return head + panel('Parches', '', `<div class="empty">${P.loading ? 'Leyendo el parche…' : esc(P.error || 'Selecciona un parche.')}</div>`);
  const all = D[P.kind] || [];
  const rows = all.map((b) => ({ b, key: P.kind === 'champions' ? patchChampId(b) : null }));
  const rel = rows.map((r) => ({ ...r, rel: relation(r.key) }));
  const shown = rel.filter((r) => P.kind !== 'champions' || P.scope === 'all' || (P.scope === 'group' ? r.rel.group.g >= 2 : (r.rel.me && r.rel.me.g >= 2) || (r.rel.mas && r.rel.mas.points >= 30000)));
  const cnt = (d) => all.filter((b) => b.dir === d).length;
  const tiles = `<div class="tiles2"><div class="tile"><small>Cambios</small><b>${all.length}</b></div><div class="tile"><small>Mejoras</small><b class="up">${cnt('up')}</b></div><div class="tile"><small>Empeoran</small><b class="dn">${cnt('down')}</b></div><div class="tile"><small>Mixtos / ajustes</small><b>${cnt('mixed') + cnt('adj')}</b></div></div>`;
  const cards = shown.map(({ b, key, rel: r }) => {
    const [dl, dc] = DIR[b.dir] || DIR.adj;
    const mine = r.me && r.me.g ? `<span class="chip2 ok" title="Tus partidas con él">Tú: ${r.me.g} part. · ${pct(r.me.wr)}</span>` : (r.mas && r.mas.points >= 30000 ? `<span class="chip2 mute">Tu maestría: ${Math.round(r.mas.points / 1000)}k</span>` : '');
    const sh = P.kind === 'champions' && key != null ? shiftFor(key, P.sel) : null;
    const proChip = sh && sh.cur.g ? `<span class="chip2 ${sh.low ? 'mute' : sh.prev && sh.cur.presence > sh.prev.presence ? 'ok' : 'mute'}" title="Partidas pro: presencia = picks entre partidas del parche">Pro: ${sh.prev ? pct(sh.prev.presence) + ' → ' : ''}${pct(sh.cur.presence)} presencia${Number.isNaN(sh.cur.wr) ? '' : ' · ' + pct(sh.cur.wr) + ' WR'}${sh.low ? ' · pocas partidas' : ''}</span>` : '';
    const grp = r.group.g ? `<span class="chip2 mute" title="Partidas del grupo con él">Grupo: ${r.group.g} part. · ${pct(r.group.w / r.group.g)}</span>` : '';
    return `<div class="pt-card"><div class="pt-h">${key != null ? cimg(key, 'md') : ''}<div class="pt-n"><b>${esc(b.name)}</b><div class="chs2"><span class="chip2 ${dc}">${dl}</span>${mine}${grp}${proChip}</div></div></div>
      ${b.context ? `<p class="pt-ctx">${esc(b.context)}</p>` : ''}${changeList(b)}</div>`;
  }).join('');
  const empty = !shown.length ? `<div class="empty">${P.kind === 'champions' && P.scope !== 'all' ? 'Ningún campeón que juguéis tiene cambios en este parche. Cambia el filtro a «Todos» para verlos todos.' : 'Este parche no trae cambios de esta categoría (o el formato de la página no se reconoce).'}</div>` : '';
  return `${head}${panel(`Parche ${esc(D.version || P.sel)}`, esc(D.date || ''), `${tiles}<p class="hint">Fuente: notas oficiales de Riot, leídas de su sitio. «Mejora/Empeora» es una clasificación automática (más daño o menos enfriamiento = mejora): puede equivocarse con cambios compuestos; lo que manda es el texto original. Los cambios de objetos y runas no se cruzan con vuestro historial.</p>`)}
    ${P.kind === 'champions' ? moversPanel(P.sel) : ''}<div class="pt-grid">${cards}</div>${empty}`;
}


// Carga en segundo plano los últimos parches (para el historial de cambios de cada campeón) sin cambiar el parche seleccionado
export async function ensurePatches(n, rerender) {
  const P = S.pt;
  if (P.histLoading || P.histDone) return;
  P.histLoading = true;
  try {
    if (!P.list) { const r = await window.api.patchList(); if (!r.ok) return; P.list = r.list.filter((x) => x.sort >= 25000).slice(0, 40); }
    for (const x of P.list.slice(0, n)) { if (!P.data[x.version]) { const r = await window.api.patchGet(x.version); if (r.ok) { P.data[x.version] = r.data; rerender(); } } }
  } catch { /* sin conexión: se muestra lo que haya */ } finally { P.histLoading = false; P.histDone = true; rerender(); }
}
