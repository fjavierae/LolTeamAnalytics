// Comparativa de enfriamientos para estudiar el duelo: al preseleccionar o elegir, al cerrar el draft y mientras carga la partida.
// Top, jungla y mid se comparan 1 contra 1. La línea de bot SIEMPRE dúo contra dúo (nunca ADC con ADC ni support con support).
import { S, ROLES, ROLE_NAME, esc, champ, cimg, pname } from './core.js';
import { roleOf, inParty } from './analytics.js';
import { lmLineHtml } from './lmdata.js';
import { abilityIcon } from './abilicon.js';

const data = new Map(); // key -> ficha de Data Dragon (o null mientras llega)
function need(key, rerender) {
  if (data.has(key)) return data.get(key);
  data.set(key, null);
  const c = champ(key);
  if (window.api && window.api.champGet) {
    window.api.champGet(c.id).then((r) => { if (r.ok) { data.set(key, r.data); rerender(); } else data.delete(key); }).catch(() => data.delete(key));
  }
  return null;
}

export const champData = (key, rerender) => need(key, rerender);

// "16/14/12/10/8" -> [16,14,12,10,8]; sin enfriamiento -> []
export const cdList = (s) => { const l = String(s || '').split('/').map(Number).filter((v) => Number.isFinite(v)); return l.some((v) => v > 0) ? l : []; };
const cdText = (s) => (cdList(s).length ? `${esc(s)} s` : '—');
const short = (t, n = 130) => { const s = String(t || ''); return s.length > n ? s.slice(0, s.lastIndexOf(' ', n)) + '…' : s; };

// lo más útil de saber del rival: su definitiva y la habilidad básica que más tarda en volver
export function weakWindow(d) {
  const basic = (d.spells || []).slice(0, 3).map((s) => ({ s, c: cdList(s.cooldown)[0] || 0 })).sort((a, b) => b.c - a.c)[0];
  const ult = d.spells && d.spells[3], u = ult ? cdList(ult.cooldown) : [];
  return { basic: basic && basic.c ? { key: basic.s.key, name: basic.s.name, cd: basic.c } : null, ult: u.length ? { name: ult.name, list: u } : null };
}

// emparejamientos conocidos del draft: ours por jugador, theirs por posición
export function matchups(ours, theirs, mePi) {
  const slotOf = (r) => S.profiles.findIndex((p, i) => ROLES.indexOf(roleOf(i)) === r);
  const myRole = mePi != null && S.profiles[mePi] ? ROLES.indexOf(roleOf(mePi)) : -1;
  const out = [];
  for (let r = 0; r < 3; r++) {
    const pi = slotOf(r), a = pi >= 0 ? ours[pi] : null, b = theirs[r];
    if (a && b) out.push({ duo: false, r, pi, a: [a], b: [b], mine: r === myRole });
  }
  const bot = [3, 4].map((r) => ({ pi: slotOf(r), r }));
  const a = bot.map((x) => (x.pi >= 0 ? ours[x.pi] : null)).filter(Boolean), b = [theirs[3], theirs[4]].filter(Boolean);
  if (a.length && b.length) out.push({ duo: true, r: 3, pi: bot[0].pi, a, b, mine: myRole === 3 || myRole === 4 });
  return out.sort((x, y) => (y.mine ? 1 : 0) - (x.mine ? 1 : 0));
}

function column(key, other, side, rerender) {
  const d = need(key, rerender);
  const head = `<div class="cdh ${side}">${cimg(key, 'md')}<div><b>${esc(champ(key).name)}</b><small>${side === 'me' ? 'Vosotros' : 'Rival'}${d ? ` · alcance ${d.stats.attackrange} · vel. ${d.stats.movespeed}` : ''}</small></div></div>`;
  if (!d) return `<div class="cdc">${head}<div class="empty sm">Cargando habilidades…</div></div>`;
  const o = other ? data.get(other) : null;
  const rows = d.spells.map((s, i) => {
    const mine = cdList(s.cooldown)[0], his = o && o.spells[i] ? cdList(o.spells[i].cooldown)[0] : null;
    const cls = o && mine && his ? (mine < his ? 'less' : mine > his ? 'more' : '') : '';
    return `<div class="cdr" title="${esc(s.text)}">${abilityIcon(d, s)}<div><b>${esc(s.name)}</b><small>${esc(short(s.text))}</small></div><em class="${cls}">${cdText(s.cooldown)}</em></div>`;
  }).join('');
  return `<div class="cdc">${head}${rows}<div class="cdr pas" title="${esc(d.passive.text)}">${abilityIcon(d, d.passive)}<div><b>${esc(d.passive.name)}</b><small>${esc(short(d.passive.text))}</small></div><em></em></div></div>`;
}

function tip(m, rerender) {
  return m.b.map((k) => {
    const d = need(k, rerender);
    if (!d) return '';
    const w = weakWindow(d);
    return `<li><b>${esc(champ(k).name)}:</b> ${w.basic ? `cuando gaste <b>${w.basic.key} · ${esc(w.basic.name)}</b> tienes ${w.basic.cd} s a nivel 1 sin ella.` : ''} ${w.ult ? `Definitiva cada <b>${w.ult.list.join(' / ')} s</b>.` : ''}</li>`;
  }).join('');
}

function block(m, rerender) {
  const title = m.duo ? 'Línea de bot · dúo contra dúo' : `${ROLE_NAME[ROLES[m.r]]} · 1 contra 1`;
  const who = !m.duo && m.pi >= 0 && inParty(m.pi) ? ` · ${esc(pname(m.pi))}` : '';
  const cols = m.duo
    ? `<div class="cdg duo"><div>${m.a.map((k) => column(k, null, 'me', rerender)).join('')}</div><div>${m.b.map((k) => column(k, null, 'foe', rerender)).join('')}</div></div>`
    : `<div class="cdg">${column(m.a[0], m.b[0], 'me', rerender)}${column(m.b[0], m.a[0], 'foe', rerender)}</div>`;
  return `<h4 class="sub-h">${title}${who}</h4>${m.duo || !m.mine ? '' : lmLineHtml(m.a[0], m.b[0], m.r, rerender)}${cols}<ul class="cdt">${tip(m, rerender)}</ul>`;
}

// html del panel; «loading» = el champ select ha terminado y la partida está cargando
export function cooldownPanel({ ours, theirs, mePi, loading = false, rerender }) {
  const list = matchups(ours, theirs, mePi);
  const mineKey = mePi != null ? ours[mePi] : null;
  if (!list.length && !mineKey) return '';
  const first = list.find((x) => x.mine), rest = list.filter((x) => x !== first);
  const wait = mineKey && !first ? `<div class="cdg">${column(mineKey, null, 'me', rerender)}<div class="cdc"><div class="empty sm">Aún no se conoce el rival de tu línea.</div></div></div>` : '';
  const others = rest.length ? `<details class="dmore"><summary>Ver las otras líneas (${rest.length})</summary>${rest.map((m) => block(m, rerender)).join('')}</details>` : '';
  return `<section class="panel cd ${loading ? 'loading' : ''}"><header><h3>${loading ? 'Mientras carga: estudia tu duelo' : 'Enfriamientos de tu duelo'}</h3><span>Segundos por rango de habilidad</span></header>
    ${first ? block(first, rerender) : wait}${others}
    <p class="hint">En verde la habilidad que vuelve antes que la del rival en la misma tecla (a rango 1); en rojo, la que tarda más. Sin objetos ni runas que reducen enfriamiento. La posición del rival se deduce del campeón: si no coincide, cámbiala en el draft. Fuente: Data Dragon.</p>
    ${loading ? '<div class="btns"><button class="btn" data-act="cd-close">Cerrar</button></div>' : ''}</section>`;
}
