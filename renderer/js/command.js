// Sala de mando del inicio: qué hacer en la próxima partida, cómo fue la última y con qué campeón te va mejor ahora.
import { S, ROLE_NAME, esc, pct, champ, cimg, pname, mmss, ago } from './core.js';
import { chosen, checkOf, games, marks, MAX_GOALS } from './matchgoals.js';

const DAY = 86400000, K = 4; // K partidas «neutras» para que 2 de 2 no gane a 14 de 20

// el campeón con mejor resultado reciente en su posición (últimos 45 días, mínimo 3 partidas)
export function hotPick(matches, pi, role, now = Date.now(), days = 45) {
  const by = new Map();
  for (const m of matches) {
    if (m.start < now - days * DAY) continue;
    const x = m.members && m.members.find((y) => y.pi === pi);
    if (!x || (x.p.pos && x.p.pos !== role)) continue;
    const c = by.get(x.p.championId) || { id: x.p.championId, g: 0, w: 0 };
    c.g++; if (m.win) c.w++;
    by.set(c.id, c);
  }
  const score = (c) => (c.w + K * 0.5) / (c.g + K);
  return [...by.values()].filter((c) => c.g >= 3).sort((a, b) => score(b) - score(a) || b.g - a.g)[0] || null;
}

// las líneas de tiempo llegan unos segundos después de abrir: mientras, no se puede afirmar nada
const loading = () => !S.tl || S.tl.running;
const waiting = (title) => `<div class="sala-col"><small>${title}</small><p class="sala-wait">Leyendo tus partidas…</p></div>`;

function goalsCol(pi) {
  const ids = chosen(pi).ids;
  const measured = games(pi, 1).length > 0;
  if (!ids.length && !measured && loading()) return waiting('En tu próxima partida');
  const rows = ids.map((id) => {
    const l = marks(pi, id, 5);
    return `<li><b>${esc(checkOf(id).title)}</b><span>${l.map((x) => `<i class="${x.ok ? 'ok' : 'no'}" title="${esc(x.text)}"></i>`).join('')}</span></li>`;
  }).join('');
  return `<div class="sala-col"><small>En tu próxima partida</small>${rows ? `<ul class="sala-goals">${rows}</ul>` : `<p>${measured ? `No veo nada que se te escape de forma clara. Elige tú hasta ${MAX_GOALS} cosas.` : 'Tus objetivos aparecerán cuando haya partidas con línea de tiempo.'}</p>`}<button class="sala-go" data-view="plan">Mi plan</button></div>`;
}

function lastCol(pi) {
  const g = games(pi, 1)[0];
  if (!g && loading()) return waiting('Tu última partida');
  if (!g) return '<div class="sala-col"><small>Tu última partida</small><p>Aparecerá cuando se descargue la línea de tiempo de una partida.</p></div>';
  const x = g.m.members.find((y) => y.pi === pi), ids = Object.keys(g.r), met = ids.filter((id) => g.r[id].ok).length;
  return `<div class="sala-col"><small>Tu última partida · ${ago(g.m.start)}</small>
    <div class="sala-line">${cimg(x.p.championId, 'md')}<div><b class="${g.m.win ? 'up' : 'dn'}">${g.m.win ? 'Victoria' : 'Derrota'}</b><span>${x.p.k} / ${x.p.d} / ${x.p.a} · ${mmss(g.m.dur)}</span></div><strong>${met}<em>/${ids.length}</em><small>cumplidos</small></strong></div>
    <button class="sala-go" data-match="${esc(g.m.id)}">Ver el análisis</button></div>`;
}

function pickCol(pi) {
  const role = S.profiles[pi].role, c = hotPick(S.matches, pi, role);
  const body = c
    ? `<div class="sala-line">${cimg(c.id, 'md')}<div><b>${esc(champ(c.id).name)}</b><span>${c.w} de ${c.g} ganadas en 45 días</span></div><strong class="${c.w * 2 >= c.g ? 'up' : 'dn'}">${pct(c.w / c.g)}<small>${ROLE_NAME[role]}</small></strong></div>`
    : '<p>Aún no hay un campeón con 3 partidas recientes en tu posición.</p>';
  return `<div class="sala-col"><small>Tu mejor pick ahora</small>${body}<button class="sala-go" data-view="draft">Ir al draft</button></div>`;
}

export function commandHtml() {
  const pi = S.me;
  if (pi == null || !S.profiles[pi] || !S.matches) return '';
  return `<section class="sala" aria-label="Sala de mando de ${esc(pname(pi))}">${goalsCol(pi)}${lastCol(pi)}${pickCol(pi)}</section>`;
}
