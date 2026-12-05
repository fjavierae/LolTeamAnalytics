// Matchups de lolmatchups.gg: tabla en la ficha del campeón y el cruce de tu línea en el informe previo, siempre con enlace al original.
import { S, ROLES, esc, champ, cimg } from './core.js';

S.lm = S.lm || { data: {}, asked: {} };
const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const ROLE_OF = { top: 'TOP', jungle: 'JUNGLE', mid: 'MIDDLE', middle: 'MIDDLE', bot: 'BOTTOM', adc: 'BOTTOM', support: 'UTILITY' };
const DIFF = { 'very easy': ['Muy fácil', 'good'], easy: ['Fácil', 'good'], favored: ['A favor', 'ok'], even: ['Igualado', 'mute'], 'not favored': ['En contra', 'warn'], hard: ['Difícil', 'bad'], 'very hard': ['Muy difícil', 'bad'], skill: ['De habilidad', 'mute'] };
export const lmUrl = (key) => `https://lolmatchups.gg/${champ(key).id}/matchups`;
const link = (key, text = 'Ver en lolmatchups.gg ›') => `<a class="btn" href="${esc(lmUrl(key))}" target="_blank" rel="noreferrer">${text}</a>`;

export function lmGet(key, rerender) {
  const L = S.lm;
  if (L.data[key] || L.asked[key] || !window.api || !window.api.lmChampion) return L.data[key] || null;
  L.asked[key] = true;
  window.api.lmChampion(champ(key).id).then((r) => { L.data[key] = r.ok ? r.data : { error: r.message }; rerender(); }).catch((e) => { L.data[key] = { error: String(e) }; rerender(); });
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

export function lmPanelHtml(key, rerender) {
  const d = lmGet(key, rerender);
  const wrap = (sub, body) => `<section class="panel"><header><h3>Matchups en alto elo</h3><span>${sub}</span></header>${body}<div class="btns" style="margin-top:12px">${link(key)}</div></section>`;
  if (!d) return wrap('lolmatchups.gg', '<div class="empty sm">Cargando la tabla…</div>');
  if (d.error) return wrap('lolmatchups.gg', `<div class="empty sm">No se ha podido leer la tabla: ${esc(d.error)}</div>`);
  const m = byName(), rows = [...d.rows].sort((a, b) => b.games - a.games);
  const tr = (r) => { const k = m.get(norm(r.foe)); return `<tr><td><div class="pg-t">${k ? cimg(k, 'sm') : ''}<b>${esc(k ? champ(k).name : r.foe)}</b></div></td><td>${chip(r)}</td><td>${wrb(r.wr)}</td><td>${gold(r.gold15)}</td><td>${r.games.toLocaleString('es-ES')}</td><td class="lm-take">${r.take ? esc(r.take) : '<span class="dim">—</span>'}</td></tr>`; };
  const table = (list) => `<table class="tbl dense"><thead><tr><th>Rival</th><th>Dificultad</th><th>Win rate</th><th>Oro al 15</th><th>Partidas</th><th>Consejo destacado (en inglés)</th></tr></thead><tbody>${list.map(tr).join('')}</tbody></table>`;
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
  return `<div class="lm-line">${chip(r)} <span>${wrb(r.wr)} de victorias</span> <span>${gold(r.gold15)} de oro al 15</span> <small>${r.games.toLocaleString('es-ES')} partidas Master+</small> ${link(myKey, 'Abrir ›')}${r.take ? `<p>${esc(r.take)}</p>` : ''}</div>`;
}
