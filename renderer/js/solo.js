// Entrenamiento individual: lo que el coach te dice a ti, tanto jugando con el grupo como en solo.
import { S, esc, pct, champ, cimg, ago, mmss, ROLE_NAME } from './core.js';
import { diag, playerHabits } from './diagnosis.js';
import { splitInsights } from './analytics.js';
import { loadGoals } from './plan.js';
import { isSolo, meName } from './me.js';

const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;

// Partidas del jugador (todas las colas del filtro, también las jugadas en solo) y su análisis
export function soloData(pi) {
  const list = S.T.players[pi].list.map(({ m }) => ({ m, x: m.members.find((y) => y.pi === pi) })).filter((e) => e.x);
  const withTl = list.filter(({ m }) => m.tl && m.tl.kills);
  const soloQ = list.filter(({ m }) => m.n === 1);
  const H = playerHabits(withTl);
  // partidas más instructivas: las que suman más gravedad en errores propios
  const rev = withTl.slice(0, 30).map(({ m, x }) => {
    const i = m.participants.indexOf(x.p), D = diag(m), mine = D.ok ? D.findings.filter((f) => f.who.includes(i)) : [];
    return { m, score: mine.reduce((s, f) => s + f.sev, 0), top: mine[0] || null };
  }).filter((r) => r.top).sort((a, b) => b.score - a.score).slice(0, 3);
  return { list, withTl, soloQ, H, rev };
}

// Partidas tuyas para repasar: las que más enseñan de lo que depende de ti
export function reviewMine(pi) {
  const D = soloData(pi);
  const rows = D.rev.length ? D.rev.map((r) => `<div class="rv-m" data-match="${r.m.id}"><div class="chs">${cimg(r.m.members.find((x) => x.pi === pi).p.championId, 'sm')}</div><div><b class="${r.m.win ? 'up' : 'dn'}">${r.m.win ? 'Victoria' : 'Derrota'}</b> · ${ago(r.m.start)} · ${m1(r.m)}<p class="hb-a">${mmss(r.top.t)} · <b>${esc(r.top.title)}</b>. <b>Regla:</b> ${esc(r.top.action)}</p></div><button class="btn">Analizar</button></div>`).join('')
    : `<div class="empty sm">${D.withTl.length < 6 ? 'Aún no hay suficientes partidas con análisis (hacen falta 6). Se descargan en segundo plano, empezando por las tuyas.' : 'Sin partidas con errores propios claros que repasar todavía.'}</div>`;
  return panel('Tus partidas para repasar', 'Las que más enseñan de lo que depende de ti', `<div class="rvm">${rows}</div>`);
}

// Qué campeones llevar al grupo y cuáles practicar antes en solo
export function splitPanel(pi) {
  const SP = splitInsights(pi), sp = (arr, f) => (arr.length ? arr.map(f).join('') : '');
  const body = SP.ready.length || SP.work.length ? `<div class="grid g2"><div><h4 class="sub-h">Listos para llevar al grupo</h4>${sp(SP.ready, (r) => `<div class="hrow">${cimg(r.id, 'sm')}<span>${esc(champ(r.id).name)}</span><b>${pct(r.solo.wr)}</b><em>${r.solo.g} en solo</em></div>`) || '<div class="empty sm">Ninguno todavía.</div>'}</div><div><h4 class="sub-h">Mejor practicar en solo antes</h4>${sp(SP.work, (r) => `<div class="hrow">${cimg(r.id, 'sm')}<span>${esc(champ(r.id).name)}</span><b>${pct(r.prem.wr)}</b><em>${r.prem.g} en grupo</em></div>`) || '<div class="empty sm">Ninguno.</div>'}</div></div>` : '<div class="empty sm">Cuando tengas partidas en solo y en grupo con los mismos campeones, aquí verás cuáles están listos para llevar al grupo.</div>';
  return panel('Solo frente a grupo', 'Qué campeones trabajar y cuáles llevar', body);
}
const m1 = (m) => `${Math.round(m.mins)} min`;

// Resumen «para ti» al principio de la pestaña Resumen
export function meOverview() {
  const pi = S.me;
  if (pi == null) return '';
  const D = soloData(pi), goals = loadGoals().filter((g) => g.pi === pi || (S.T && g.pi == null)), top = D.H.habits[0];
  const form = D.list.slice(0, 10).map(({ x }) => `<i class="fm ${x.p.win ? 'w' : 'l'}"></i>`).join('');
  const body = `<div class="tiles2"><div class="tile"><small>Tus últimas 10</small><b class="fms">${form || '–'}</b></div><div class="tile"><small>Tus objetivos activos</small><b>${goals.length}</b></div><div class="tile"><small>Hábito principal</small><b style="font-size:13px">${top ? esc(top.title) : 'Sin hábitos repetidos'}</b></div></div>
    <div class="btns"><button class="btn primary" data-view="coach">Mi entrenamiento</button><button class="btn" data-view="draft">Qué jugar ahora</button><button class="btn" data-view="plan">Mi plan</button></div>`;
  return panel('Para ti, ' + esc(meName()), isSolo() ? 'Hoy juegas solo' : 'Tu foco dentro del grupo', body);
}
