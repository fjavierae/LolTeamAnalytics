// Matchups de lolmatchups.gg: tabla en la ficha del campeón y el cruce de tu línea en el informe previo, siempre con enlace al original.
import { S, ROLES, esc, champ, cimg } from './core.js';
import { matchupHtml } from './matchup.js';

S.lm = S.lm || { data: {}, asked: {}, tips: {}, tipsAsked: {}, detail: null };
const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const ROLE_OF = { top: 'TOP', jungle: 'JUNGLE', mid: 'MIDDLE', middle: 'MIDDLE', bot: 'BOTTOM', adc: 'BOTTOM', support: 'UTILITY' };
const DIFF = { 'very easy': ['Muy fácil', 'good'], easy: ['Fácil', 'good'], favored: ['A favor', 'ok'], even: ['Igualado', 'mute'], 'not favored': ['En contra', 'warn'], hard: ['Difícil', 'bad'], 'very hard': ['Muy difícil', 'bad'], skill: ['De habilidad', 'mute'] };
export const lmUrl = (key) => `https://lolmatchups.gg/${champ(key).id}/matchups`;
const link = (key, text = 'Ver en lolmatchups.gg ›') => `<a class="btn" href="${esc(lmUrl(key))}" target="_blank" rel="noreferrer">${text}</a>`;

export function lmGet(key, rerender) {
  const L = S.lm;
  if (L.data[key] || L.asked[key] || typeof window === 'undefined' || !window.api || !window.api.lmChampion) return L.data[key] || null;
  L.asked[key] = true;
  window.api.lmChampion(champ(key).id).then((r) => { L.data[key] = r.ok ? r.data : { error: r.message }; rerender(); }).catch((e) => { L.data[key] = { error: String(e) }; rerender(); });
  return null;
}
// build de ese cruce concreto; el nombre del rival es el que usa la propia web
export function lmVs(key, foeKey, rerender) {
  const L = S.lm, k = `${key}:${foeKey}`;
  L.vs = L.vs || {};
  if (L.vs[k] !== undefined || typeof window === 'undefined' || !window.api || !window.api.lmVersus) return L.vs[k] || null;
  const d = lmGet(key, rerender);
  if (!d) return null; // hace falta la tabla para saber cómo llama la web al rival
  const row = d.error ? null : lmRow(d, foeKey);
  L.vs[k] = null;
  window.api.lmVersus(champ(key).id, (row && row.sk) || champ(foeKey).id).then((r) => { L.vs[k] = r.ok ? r.data : { error: r.message }; rerender(); }).catch((e) => { L.vs[k] = { error: String(e) }; rerender(); });
  return null;
}
const byName = () => new Map(Object.values(S.champs).flatMap((c) => [[norm(c.nameEn), c.key], [norm(c.id), c.key], [norm(c.name), c.key]]));
export const lmRole = (d) => ROLE_OF[String((d && d.role) || '').toLowerCase()] || null;
// mi cruce contra un rival: la fila de la tabla, o null
export function lmRow(d, foeKey) {
  if (!d || !d.rows) return null;
  const m = byName();
  return d.rows.find((r) => m.get(norm(r.foe)) === foeKey) || null;
}

const chip = (r) => { const [t, c] = DIFF[String(r.diff).toLowerCase()] || [r.diff, 'mute']; return `<span class="chip2 ${c}">${esc(t)}</span>`; };
const wrb = (v) => `<b style="color:${v >= 52 ? 'var(--win)' : v <= 48 ? 'var(--loss)' : 'var(--gold2)'}">${v.toLocaleString('es-ES')}%</b>`;
const gold = (v) => (v == null ? '—' : `<span class="${v > 150 ? 'up' : v < -150 ? 'dn' : ''}">${v > 0 ? '+' : ''}${v.toLocaleString('es-ES')}</span>`);

const openBtn = (key, foe, text) => `<button class="btn lm-open" data-lm="open:${key}:${foe}">${text}</button>`;
export const lmOpen = (key, foe, from) => { S.lm.detail = { key, foe, from }; };
export const lmClose = () => { const d = S.lm.detail; S.lm.detail = null; return d; };

function tipsGet(key, rerender) {
  const L = S.lm;
  if (L.tips[key] || L.tipsAsked[key] || typeof window === 'undefined' || !window.api || !window.api.lmTips) return L.tips[key] || null;
  L.tipsAsked[key] = true;
  window.api.lmTips(champ(key).id).then((r) => { L.tips[key] = r.ok ? r.data : { error: r.message }; L.tipsAsked[key] = false; rerender(); }).catch((e) => { L.tips[key] = { error: String(e) }; L.tipsAsked[key] = false; rerender(); });
  return null;
}
export function lmTipsOf(d, foeKey) {
  if (!d || !d.opponents) return [];
  const m = byName(), k = Object.keys(d.opponents).find((n) => m.get(norm(n)) === foeKey);
  return k ? d.opponents[k] : [];
}
const blocksHtml = (blocks) => {
  let out = '', list = false;
  for (const b of blocks) {
    const line = b.parts.map(([s, bold]) => (bold ? `<b>${esc(s)}</b>` : esc(s))).join('');
    if (b.li && !list) { out += '<ul>'; list = true; } else if (!b.li && list) { out += '</ul>'; list = false; }
    out += b.li ? `<li>${line}</li>` : `<p>${line}</p>`;
  }
  return out + (list ? '</ul>' : '');
};

// los consejos escritos de un cruce (con el destacado de la tabla si no hay lista)
export function lmTipsHtml(key, foe, rerender) {
  const stats = lmGet(key, rerender), r = lmRow(stats, foe), d = tipsGet(key, rerender), list = lmTipsOf(d, foe);
  const fallback = r && r.take ? `<article class="lm-tip"><header><b>Consejo destacado</b><span class="chip2 mute">en inglés</span></header><p>${esc(r.take)}</p></article>` : '';
  const body = !d ? '<div class="empty sm">Descargando los consejos…</div>' : d.error ? `<div class="empty sm">No se han podido leer: ${esc(d.error)}</div>` : !list.length ? fallback || '<div class="empty sm">Nadie ha escrito consejos de este cruce: mira la build y la comparativa de habilidades.</div>'
    : list.map((x) => `<article class="lm-tip"><header><b>${esc(x.author)}</b>${x.tier ? `<span class="chip2 mute">${esc(x.tier)}</span>` : ''}${x.rating ? chip({ diff: x.rating }) : ''}${x.lang === 'en' ? '<span class="chip2 mute">en inglés</span>' : ''}<small>${esc(x.date)}</small></header>${blocksHtml(x.blocks)}</article>`).join('');
  return `${body}<p class="hint">Cada consejo es de su autor y se muestra tal como está en lolmatchups.gg. La valoración de dificultad es la suya.</p><div class="btns">${link(key)}</div>`;
}
// página de detalle de un enfrentamiento
export function lmDetailHtml(rerender) {
  const D = S.lm.detail;
  if (!D) return '';
  const { key, foe } = D, stats = lmGet(key, rerender), r = lmRow(stats, foe);
  const stat = (l, v) => `<div class="og-stat"><b>${v}</b><span>${l}</span></div>`;
  const head = `<div class="btns" style="margin-bottom:12px"><button class="btn" data-lm="back">‹ Volver</button></div>
    <section class="panel"><header><h3>${esc(champ(key).name)} contra ${esc(champ(foe).name)}</h3><span>lolmatchups.gg · Master+</span></header>
    <div class="lm-vs">${cimg(key, 'lg')}<b>VS</b>${cimg(foe, 'lg')}<div class="og-stats">${r ? stat('victorias', wrb(r.wr)) + stat('oro al 15', gold(r.gold15)) + stat('partidas', r.games.toLocaleString('es-ES')) + stat('dificultad', chip(r)) : '<span class="mu-g">Sin cifras de este cruce.</span>'}</div></div></section>`;
  return `${head}${matchupHtml(key, foe, rerender)}<section class="panel"><header><h3>Consejos del enfrentamiento</h3><span>Escritos por jugadores</span></header>${lmTipsHtml(key, foe, rerender)}</section>`;
}

export function lmPanelHtml(key, rerender) {
  const d = lmGet(key, rerender);
  const wrap = (sub, body) => `<section class="panel"><header><h3>Matchups en alto elo</h3><span>${sub}</span></header>${body}<div class="btns" style="margin-top:12px">${link(key)}</div></section>`;
  if (!d) return wrap('lolmatchups.gg', '<div class="empty sm">Cargando la tabla…</div>');
  if (d.error) return wrap('lolmatchups.gg', `<div class="empty sm">No se ha podido leer la tabla: ${esc(d.error)}</div>`);
  const m = byName(), rows = [...d.rows].sort((a, b) => b.games - a.games);
  const takes = d.rows.some((r) => r.take);
  const tr = (r) => { const k = m.get(norm(r.foe)); return `<tr><td><div class="pg-t">${k ? cimg(k, 'sm') : ''}<b>${esc(k ? champ(k).name : r.foe)}</b></div></td><td>${chip(r)}</td><td>${wrb(r.wr)}</td><td>${gold(r.gold15)}</td><td>${r.games.toLocaleString('es-ES')}</td>${takes ? `<td class="lm-take">${r.take ? esc(r.take) : '<span class="dim">—</span>'}</td>` : ''}<td>${k ? openBtn(key, k, r.tips ? 'Consejos ›' : 'Comparar ›') : ''}</td></tr>`; };
  const table = (list) => `<table class="tbl dense"><thead><tr><th>Rival</th><th>Dificultad</th><th>Win rate</th><th>Oro al 15</th><th>Partidas</th>${takes ? '<th>Consejo destacado (en inglés)</th>' : ''}<th></th></tr></thead><tbody>${list.map(tr).join('')}</tbody></table>`;
  return wrap(`Master+ · 30 días${d.role ? ` · ${esc(d.role)}` : ''}${d.patch ? ` · parche ${esc(d.patch)}` : ''}`, `${table(rows.slice(0, 12))}${rows.length > 12 ? `<details class="dmore"><summary>Ver los otros ${rows.length - 12} rivales</summary>${table(rows.slice(12))}</details>` : ''}<p class="hint">Datos y consejos de lolmatchups.gg; la dificultad es la valoración del autor. Los textos completos y los vídeos están en su web.</p>`);
}

// el cruce de tu línea (solo 1 contra 1: en bot no se compara)
export function lmLineHtml(myKey, foeKey, roleIdx, rerender) {
  if (!myKey || !foeKey || roleIdx > 2) return '';
  const d = lmGet(myKey, rerender);
  if (!d || d.error) return `<p class="hint">${d ? 'Sin datos de lolmatchups.gg ahora mismo.' : 'Buscando el cruce en lolmatchups.gg…'} ${link(myKey)}</p>`;
  if (lmRole(d) && lmRole(d) !== ROLES[roleIdx]) return `<p class="hint">lolmatchups.gg solo tiene a ${esc(champ(myKey).name)} en ${esc(d.role)}. ${link(myKey)}</p>`;
  const r = lmRow(d, foeKey);
  if (!r) return `<p class="hint">lolmatchups.gg no tiene este cruce. ${link(myKey)}</p>`;
  return `<div class="lm-line">${chip(r)} <span>${wrb(r.wr)} de victorias</span> <span>${gold(r.gold15)} de oro al 15</span> <small>${r.games.toLocaleString('es-ES')} partidas Master+</small> ${openBtn(myKey, foeKey, r.tips ? 'Ver consejos ›' : 'Comparar ›')}${r.take ? `<p>${esc(r.take)}</p>` : ''}</div>`;
}
