// Parches: notas oficiales de Riot, clasificadas y cruzadas con vuestros campeones.
import { S, esc, pct, cimg, splash } from './core.js';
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

const KEYS = [[/^(passive|pasiva)\b/i, 'P'], [/^q\b/i, 'Q'], [/^w\b/i, 'W'], [/^e\b/i, 'E'], [/^r\b/i, 'R']];
const abKey = (g) => { const k = KEYS.find(([re]) => re.test(g || '')); return k ? k[1] : ''; };
const abName = (g) => String(g || '').replace(/^(passive|pasiva|q|w|e|r)\s*[-–:]\s*/i, '');
const ARROW = { up: '▲', down: '▼', mixed: '⇄', adj: '•' };

// Tabla de cambios de una entrada: tecla de la habilidad, estadística, valor antes ⇒ después
function changeTable(b) {
  const rows = b.details.map((d) => {
    const k = abKey(d.group), nm = abName(d.group);
    return d.changes.map((c, i) => {
      const first = i === 0;
      const badge = first ? (k ? '<span class="pn-k">' + k + '</span>' : d.group ? '<span class="pn-k o">·</span>' : '') : '';
      const who = first && d.group ? '<small>' + esc(k ? nm : d.group) + '</small>' : '';
      if (!(c.before || c.label)) return '<tr class="adj"><td class="pn-kb">' + badge + '</td><td colspan="4" class="pn-tx">' + who + esc(c.raw) + '</td></tr>';
      const v = c.before ? '<td class="pn-bf">' + esc(c.before) + '</td><td class="pn-ar">⇒</td><td class="pn-af ' + c.dir + '">' + esc(c.after) + '</td>' : '<td colspan="3" class="pn-af ' + c.dir + '">' + esc(c.after || '') + '</td>';
      return '<tr class="' + c.dir + '"><td class="pn-kb">' + badge + '</td><td class="pn-lb">' + who + esc(c.label) + '</td>' + v + '</tr>';
    }).join('');
  }).join('');
  return '<table class="pn-t"><tbody>' + rows + '</tbody></table>';
}

export function patchesView() {
  const P = S.pt;
  const sel = P.list ? '<select id="ptSel" class="pn-sel" title="Todos los parches">' + P.list.map((x) => '<option value="' + x.version + '" ' + (x.version === P.sel ? 'selected' : '') + '>' + x.version + '</option>').join('') + '</select>' : '';
  const pills = P.list ? P.list.slice(0, 6).map((x) => '<button class="' + (x.version === P.sel ? 'on' : '') + '" data-pv="' + x.version + '">' + x.version + '</button>').join('') : '';
  const top = (v, date) => '<header class="pn-top"><div><h1>Parche ' + esc(v) + (date ? '<small>' + esc(date) + '</small>' : '') + '</h1></div><div class="pn-pp">' + pills + sel + '</div></header>';
  if (P.loading && !P.list) return panel('Parches', 'Notas oficiales de Riot', '<div class="empty">Cargando el listado de parches…</div>');
  if (P.error && !P.list) return panel('Parches', 'Notas oficiales de Riot', '<div class="empty">No se pudieron cargar los parches: ' + esc(P.error) + '<br>Necesitan conexión a Internet la primera vez; después quedan guardados.</div><button class="btn" data-pt="retry">Reintentar</button>');
  const D = P.data[P.sel];
  if (!D) return (P.list ? top(P.sel, '') : '') + panel('Parches', '', '<div class="empty">' + (P.loading ? 'Leyendo el parche…' : esc(P.error || 'Selecciona un parche.')) + '</div>');
  const all = D[P.kind] || [];
  const rel = all.map((b) => { const key = P.kind === 'champions' ? patchChampId(b) : null; return { b, key, rel: relation(key) }; });
  const isMine = (r) => r.rel.group.g >= 2 || (r.rel.me && r.rel.me.g >= 2) || (r.rel.mas && r.rel.mas.points >= 30000);
  const isMe = (r) => (r.rel.me && r.rel.me.g >= 2) || (r.rel.mas && r.rel.mas.points >= 30000);
  const champs = P.kind === 'champions';
  const shown = rel.filter((r) => !champs || P.scope === 'all' || (P.scope === 'group' ? r.rel.group.g >= 2 : isMe(r)));
  const mine = champs ? shown.filter(isMine) : [], rest = champs ? shown.filter((r) => !isMine(r)) : shown;
  const cnt = (d) => all.filter((b) => b.dir === d).length;
  const nMine = champs ? rel.filter(isMine).length : 0;
  const sum = '<div class="pn-sum"><div><b>' + all.length + '</b><small>Cambios</small></div><div><b class="up">' + cnt('up') + '</b><small>Mejoras</small></div><div><b class="dn">' + cnt('down') + '</b><small>Empeoran</small></div><div><b class="mx">' + (cnt('mixed') + cnt('adj')) + '</b><small>Mixtos / ajustes</small></div>' + (champs ? '<div><b class="up">' + nMine + '</b><small>De vuestro grupo</small></div>' : '') + '</div>';
  const uid = new Map(shown.map((r, i) => [r, i]));
  const entry = (r) => {
    const { b, key, rel: x } = r;
    const [dl, dc] = DIR[b.dir] || DIR.adj;
    const me = x.me && x.me.g ? '<span class="pn-c ok" title="Tus partidas con él">Tú: ' + x.me.g + ' part. · ' + pct(x.me.wr) + '</span>' : (x.mas && x.mas.points >= 30000 ? '<span class="pn-c">Tu maestría: ' + Math.round(x.mas.points / 1000) + 'k</span>' : '');
    const sh = champs && key != null ? shiftFor(key, P.sel) : null;
    const pro = sh && sh.cur.g ? '<span class="pn-c" title="Partidas pro: presencia = picks entre partidas del parche">Pro: ' + (sh.prev ? pct(sh.prev.presence) + ' → ' : '') + pct(sh.cur.presence) + ' presencia' + (Number.isNaN(sh.cur.wr) ? '' : ' · ' + pct(sh.cur.wr) + ' WR') + (sh.low ? ' · pocas partidas' : '') + '</span>' : '';
    const grp = x.group.g ? '<span class="pn-c ok" title="Partidas del grupo con él">Grupo: ' + x.group.g + ' part. · ' + pct(x.group.w / x.group.g) + '</span>' : '';
    const art = key != null ? '<div class="pn-p ' + b.dir + '" style="--a:url(' + splash(key, 'loading') + ')"><span>' + ARROW[b.dir] + ' ' + dl.replace(/^\S+\s/, '') + '</span></div>' : '';
    return '<article class="pt-card pn-e ' + b.dir + (art ? '' : ' noart') + '" id="pn-' + uid.get(r) + '">' + art + '<div class="pn-b"><div class="pn-h"><h3>' + esc(b.name) + '</h3></div><div class="pn-ch"><span class="pn-c dir ' + dc + '">' + dl + '</span>' + me + grp + pro + '</div>' + (b.context ? '<p class="pn-x">' + esc(b.context) + '</p>' : '') + changeTable(b) + '</div></article>';
  };
  const sec = (t, list) => (list.length ? '<h2 class="pn-sh">' + t + '</h2>' + list.map(entry).join('') : '');
  const empty = !shown.length ? '<div class="empty">' + (champs && P.scope !== 'all' ? 'Ningún campeón que juguéis tiene cambios en este parche. Cambia el filtro a «Todos» para verlos todos.' : 'Este parche no trae cambios de esta categoría (o el formato de la página no se reconoce).') + '</div>' : '';
  const body = champs ? sec('Vuestros campeones', mine) + sec(P.scope === 'all' ? 'El resto del parche' : 'Cambios', rest) : sec(P.kind === 'items' ? 'Objetos' : 'Runas', rest);
  // índice lateral: por tipo de cambio, con estrella en los vuestros
  const grpIx = (dir, lab, cls) => { const l = shown.filter((r) => r.b.dir === dir || (dir === 'mixed' && r.b.dir === 'adj')); return l.length ? '<h6 class="' + cls + '">' + lab + ' · ' + l.length + '</h6><div class="pn-ix">' + l.map((r) => '<button class="' + cls + (champs && isMine(r) ? ' st' : '') + '" data-pa="pn-' + uid.get(r) + '">' + (r.key != null ? cimg(r.key, 'xs') : '') + '<span>' + esc(r.b.name) + '</span><em>' + ARROW[r.b.dir] + '</em></button>').join('') + '</div>' : ''; };
  const rail = '<aside class="pn-rail"><h6>VER</h6><div class="seg pn-seg">' + [['champions', 'Campeones'], ['items', 'Objetos'], ['runes', 'Runas']].map(([k, l]) => '<button class="' + (P.kind === k ? 'on' : '') + '" data-pt="kind:' + k + '">' + l + '</button>').join('') + '</div>'
    + (champs ? '<h6>DE QUIÉN</h6><div class="seg pn-seg">' + [['all', 'Todos'], ['group', 'Grupo'], ...(S.me != null ? [['me', 'Míos']] : [])].map(([k, l]) => '<button class="' + (P.scope === k ? 'on' : '') + '" data-pt="scope:' + k + '">' + l + '</button>').join('') + '</div>' : '')
    + '<h6>ÍNDICE <em>' + shown.length + ' cambios</em></h6>' + grpIx('up', '▲ Mejoras', 'up') + grpIx('down', '▼ Empeoran', 'dn') + grpIx('mixed', '⇄ Mixtos', 'mx') + '</aside>';
  return top(D.version || P.sel, D.date || '') + '<div class="pnl">' + rail + '<div class="pn-art">' + sum
    + '<p class="hint">Fuente: notas oficiales de Riot, leídas de su sitio. «Mejora/Empeora» es una clasificación automática (más daño o menos enfriamiento = mejora): puede equivocarse con cambios compuestos; lo que manda es el texto original. Los cambios de objetos y runas no se cruzan con vuestro historial.</p>'
    + body + empty + (champs ? moversPanel(P.sel) : '') + '</div></div>';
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
