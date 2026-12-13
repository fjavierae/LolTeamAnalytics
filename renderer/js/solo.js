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

export function soloPanel() {
  const pi = S.me;
  if (pi == null) return panel('Entrenamiento individual', '', '<div class="empty">Elige quién eres (arriba a la izquierda) para ver tu entrenamiento.</div><button class="btn primary" data-act="session">Elegir quién eres</button>');
  const D = soloData(pi), name = esc(meName()), goals = loadGoals().filter((g) => g.pi === pi && g.metric.startsWith('h_') && !g.closed);
  const wr = (a) => (a.length ? a.filter(({ x }) => x.p.win).length / a.length : NaN);
  const tl = S.tl || {};
  const form = D.list.slice(0, 10).map(({ x }) => `<i class="fm ${x.p.win ? 'w' : 'l'}"></i>`).join('');
  const cover = `${D.withTl.length} de ${D.list.length} partidas con análisis${tl.running ? ` · descargando (${tl.done}/${tl.total})` : ''}`;
  const intro = isSolo() ? `Hoy juegas <b>solo</b>: aquí tienes tu entrenamiento individual, sin depender del grupo.` : `Tu entrenamiento individual: lo que depende de ti, juegues con el grupo o en solo.`;
  const habits = D.H.habits.length ? D.H.habits.slice(0, 3).map((h, k) => {
    const planned = goals.some((g) => g.metric === 'h_' + h.kind);
    return `<div class="hb"><div class="hb-h"><span class="hb-n">${k + 1}</span><b>${esc(h.title)}</b><span class="hb-f">${h.n} de ${h.g} partidas (${pct(h.freq)})</span></div>
      <p class="hb-a"><b>Regla:</b> ${esc(h.action)}</p>${planned ? '<small class="dim">Ya está en tu plan</small>' : `<button class="btn" data-plan="habit:${pi}:${h.kind}">Entrenar esto (añadir al plan)</button>`}</div>`;
  }).join('') : `<div class="empty sm">${D.withTl.length < 6 ? 'Aún no hay suficientes partidas con análisis (hacen falta 6). Se descargan en segundo plano, empezando por las tuyas.' : 'Ningún hábito aparece claramente más en tus derrotas que en tus victorias.'}</div>`;
  const rev = D.rev.length ? D.rev.map((r) => `<div class="rv-m" data-match="${r.m.id}"><div class="chs">${cimg(r.m.members.find((x) => x.pi === pi).p.championId, 'sm')}</div><div><b class="${r.m.win ? 'up' : 'dn'}">${r.m.win ? 'Victoria' : 'Derrota'}</b> · ${ago(r.m.start)} · ${m1(r.m)}<p class="hb-a">${mmss(r.top.t)} · <b>${esc(r.top.title)}</b>. <b>Regla:</b> ${esc(r.top.action)}</p></div><button class="btn">Analizar</button></div>`).join('') : '<div class="empty sm">Sin partidas con errores propios claros que repasar todavía.</div>';
  const SP = splitInsights(pi);
  const sp = (arr, f) => (arr.length ? arr.map(f).join('') : '');
  const spHtml = SP.ready.length || SP.work.length ? `<div class="grid g2"><div><h4 class="sub-h">Listos para llevar al grupo</h4>${sp(SP.ready, (r) => `<div class="hrow">${cimg(r.id, 'sm')}<span>${esc(champ(r.id).name)}</span><b>${pct(r.solo.wr)}</b><em>${r.solo.g} en solo</em></div>`) || '<div class="empty sm">Ninguno todavía.</div>'}</div><div><h4 class="sub-h">Mejor practicar en solo antes</h4>${sp(SP.work, (r) => `<div class="hrow">${cimg(r.id, 'sm')}<span>${esc(champ(r.id).name)}</span><b>${pct(r.prem.wr)}</b><em>${r.prem.g} en grupo</em></div>`) || '<div class="empty sm">Ninguno.</div>'}</div></div>` : '<div class="empty sm">Cuando tengas partidas en solo y en grupo con los mismos campeones, aquí verás cuáles están listos para llevar al grupo.</div>';
  return `${panel('Entrenamiento individual · ' + name, ROLE_NAME[S.profiles[pi].role], `<p class="hint" style="margin-top:0">${intro}</p>
      <div class="tiles2"><div class="tile"><small>Partidas analizadas</small><b>${D.list.length}</b></div><div class="tile"><small>En solo (sin grupo)</small><b>${D.soloQ.length}</b><small>${D.soloQ.length ? pct(wr(D.soloQ)) + ' WR' : ''}</small></div><div class="tile"><small>Últimas 10</small><b class="fms">${form || '–'}</b></div></div>
      <p class="hint">${cover}.</p>
      <div class="btns"><button class="btn primary" data-view="draft">Qué jugar ahora (asesor)</button><button class="btn" data-view="plan">Mi plan</button>${isSolo() ? '' : ''}</div>`)}
    ${panel('Tus hábitos a corregir', 'Calculados con tus propias partidas', `<div class="hbs">${habits}</div>`)}
    ${panel('Tus partidas para repasar', 'Las que más enseñan de lo que depende de ti', `<div class="rvm">${rev}</div>`)}
    ${panel('Solo frente a grupo', 'Qué campeones trabajar y cuáles llevar', spHtml)}`;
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
