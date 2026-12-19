// «Maestría»: eliges un campeón para aprenderlo y la app te traza el camino en cinco niveles, con los cruces de línea
// aprendidos o pendientes según tus partidas, y una estimación de cuánto te queda al ritmo que elijas.
import { S, esc, champ, cimg, champIcon, splash, pct } from './core.js';
import { gameResults } from './matchgoals.js';
import { lmGet, lmRow } from './lmdata.js';
import { CHAMP_VIDEOS } from './champvideos.js';
import { CHAMP_COMBOS } from './champcombos.js';
import { proficiency, kpts } from './champlevel.js';

const KEY = 'mastery_v1';
const loadAll = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const who = () => (S.me != null ? S.me : 'x');
export const msState = () => ({ champ: null, pace: 6, done: {}, known: {}, ...(loadAll()[who()] || {}) });
const save = (v) => { const d = loadAll(); d[who()] = v; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin guardar */ } };

export const PACES = [[3, 'Con calma'], [6, 'Constante'], [12, 'A fondo']];
// qué se mide en cada posición para el nivel «Línea»
const ROLE_CHECKS = {
  TOP: ['cs10', 'gd15'], MIDDLE: ['cs10', 'gd15'], BOTTOM: ['cs10', 'gd15'],
  JUNGLE: ['cs10', 'kp'], UTILITY: ['wards', 'kp'],
};
const CHECK_NAME = { early10: 'Pocas muertes antes del minuto 10', cs10: 'Meta de súbditos al minuto 10', gd15: 'No ir por detrás al minuto 15', kp: 'Estar en las peleas', wards: 'Visión puesta' };

// ¿este cruce está aprendido? Lo marcas tú, o lo dicen tus partidas: 3 o más y ganando al menos la mitad
export function matchupState(rec, known) {
  if (known || (rec && rec.g >= 3 && rec.w * 2 >= rec.g)) return 'ok';
  return rec && rec.g ? 'run' : 'new';
}

// tus partidas con este campeón y tu registro contra cada rival de línea
export function champGames(pi, key) {
  const list = [], vs = new Map();
  for (const m of [...(S.matches || [])].sort((a, b) => b.start - a.start)) {
    const x = m.members && m.members.find((q) => q.pi === pi);
    if (!x || x.p.championId !== key) continue;
    list.push({ m, x, r: gameResults(m, pi) || {} });
    if (x.opp) { const o = vs.get(x.opp.championId) || { g: 0, w: 0 }; o.g++; if (m.win) o.w++; vs.set(x.opp.championId, o); }
  }
  return { list, vs };
}

// rivales a preparar: los más habituales según lolmatchups y los que ya te han salido
export function rivals(key, data, vs, known = {}) {
  const out = new Map();
  if (data && data.rows) {
    const byKey = Object.values(S.champs).map((c) => [c.key, lmRow(data, c.key)]).filter((x) => x[1]).sort((a, b) => b[1].games - a[1].games).slice(0, 18);
    for (const [k, row] of byKey) out.set(k, { key: k, row });
  }
  for (const k of vs.keys()) if (!out.has(k)) out.set(k, { key: k, row: data && data.rows ? lmRow(data, k) : null });
  return [...out.values()].map((x) => { const rec = vs.get(x.key) || null; return { ...x, rec, state: matchupState(rec, known[`${key}:${x.key}`]) }; });
}

const mission = (label, have, need, extra = {}) => ({ label, have: Math.min(have, need), need, ok: have >= need, ...extra });

// los cinco niveles con sus misiones; cada una sale de tus partidas salvo las que se marcan a mano
export function buildPlan({ role, games, foes, done = {}, key, prof = null }) {
  const n = games.length, last = games.slice(0, 10);
  const hits = (id) => last.filter((g) => g.r[id] && g.r[id].ok).length;
  const learned = foes.filter((f) => f.state === 'ok').length;
  const manual = (id, label) => mission(label, done[`${key}:${id}`] ? 1 : 0, 1, { manual: id });
  const recent = games.slice(0, 20), wr = recent.length ? recent.filter((g) => g.m.win).length / recent.length : 0;
  // los puntos de maestría se miden contra la dificultad del campeón (Garen necesita menos que Aphelios)
  const pts = (frac, label) => (prof ? [mission(label, prof.points, Math.round(prof.need * frac), { pts: true })] : []);
  const levels = [
    { id: 'know', name: 'Conocerlo', idea: 'Qué hace cada habilidad y cómo se encadenan.', missions: [manual('abil', 'Ver sus habilidades explicadas'), manual('combo', 'Ver sus combos y probarlos en el campo de tiro'), mission('Partidas con él', n, 3, { games: true })] },
    { id: 'play', name: 'Manejarlo', idea: 'Jugarlo sin pensar en los botones y sin regalarte.', missions: [mission('Partidas con él', n, 10, { games: true }), ...pts(0.25, 'Puntos de maestría'), mission(`${CHECK_NAME.early10} (de tus 10 últimas)`, hits('early10'), 6)] },
    { id: 'lane', name: 'La línea', idea: 'Salir de la fase de líneas en condiciones de decidir la partida.', missions: (ROLE_CHECKS[role] || ROLE_CHECKS.MIDDLE).map((id) => mission(`${CHECK_NAME[id]} (de tus 10 últimas)`, hits(id), 6)) },
    { id: 'vs', name: 'Los cruces', idea: 'Saber qué hacer contra quien te suele salir.', missions: [mission('Cruces aprendidos', learned, 6), mission('Partidas con él', n, 20, { games: true }), ...pts(0.6, 'Puntos de maestría')] },
    { id: 'master', name: 'Dominarlo', idea: 'Ganar con él de forma estable, contra casi cualquiera.', missions: [mission('Partidas con él', n, 40, { games: true }), ...pts(1, 'Puntos de maestría para dominarlo'), mission('Cruces aprendidos', learned, 12), mission('Victorias de cada 10 en tus últimas 20', recent.length >= 20 ? Math.floor(wr * 10) : 0, 5)] },
  ];
  for (const l of levels) { l.progress = l.missions.reduce((a, m) => a + m.have / m.need, 0) / l.missions.length; l.ok = l.missions.every((m) => m.ok); }
  const current = levels.findIndex((l) => !l.ok);
  return { levels, current: current < 0 ? levels.length - 1 : current, finished: current < 0, learned };
}

// semanas que faltan para completar un nivel al ritmo elegido (por las partidas que pide)
export function weeksTo(level, played, pace) {
  const need = Math.max(0, ...level.missions.filter((m) => m.games).map((m) => m.need - played), level.ok ? 0 : 1);
  return Math.ceil(need / pace);
}
const eta = (weeks) => (weeks <= 0 ? 'hecho' : weeks === 1 ? 'esta semana' : `unas ${weeks} semanas`);

export function msAction(a) {
  const [kind, x] = a.split(':');
  const st = msState();
  S.ms ||= {};
  if (kind === 'pick') { st.champ = +x; S.ms = {}; }
  else if (kind === 'change') { st.champ = null; S.ms = {}; }
  else if (kind === 'pace') st.pace = +x;
  else if (kind === 'level') { S.ms.level = +x; return; }
  else if (kind === 'foe') { S.ms.foe = S.ms.foe === +x ? null : +x; return; }
  else if (kind === 'done') { const k = `${st.champ}:${x}`; if (st.done[k]) delete st.done[k]; else st.done[k] = Date.now(); }
  else if (kind === 'known') { const k = `${st.champ}:${x}`; if (st.known[k]) delete st.known[k]; else st.known[k] = Date.now(); }
  save(st);
}

// ---------- pantalla ----------
function picker() {
  const pi = S.me, mine = new Map();
  for (const m of S.matches || []) { const x = m.members && m.members.find((q) => q.pi === pi); if (x) mine.set(x.p.championId, (mine.get(x.p.championId) || 0) + 1); }
  const all = Object.values(S.champs).sort((a, b) => (mine.get(b.key) || 0) - (mine.get(a.key) || 0) || a.name.localeCompare(b.name, 'es'));
  return `<div class="ms"><div class="ms-ask"><small>Nuevo reto</small><h2>¿A quién quieres aprender?</h2><p>Elige un campeón. Tendrás un camino de cinco niveles, sus cruces y un plan a tu ritmo.</p>
    <input id="msq" type="search" placeholder="Escribe su nombre…" autocomplete="off"></div>
    <div class="ms-pick">${all.map((c) => `<button data-ms="pick:${c.key}" data-name="${esc(c.name.toLowerCase())}"><img loading="lazy" src="${champIcon(c.key)}" alt=""><b>${esc(c.name)}</b>${mine.get(c.key) ? `<small>${mine.get(c.key)} partidas</small>` : ''}</button>`).join('')}</div></div>`;
}

// el camino: una línea que sube por los cinco niveles
const NODES = [[70, 150], [285, 95], [500, 135], [715, 75], [930, 105]];
function road(plan, sel) {
  const d = NODES.map(([x, y], i) => (i ? `C${NODES[i - 1][0] + 110},${NODES[i - 1][1]} ${x - 110},${y} ${x},${y}` : `M${x},${y}`)).join(' ');
  const done = plan.finished ? 1 : (plan.current + plan.levels[plan.current].progress * 0.9) / (plan.levels.length - 1);
  return `<svg class="ms-road" viewBox="0 0 1000 225" role="group" aria-label="Camino de niveles"><path d="${d}" class="base" pathLength="100"/><path d="${d}" class="lit" pathLength="100" stroke-dasharray="${Math.min(100, done * 100).toFixed(1)} 100"/>
    ${plan.levels.map((l, i) => { const [x, y] = NODES[i], c = 2 * Math.PI * 27; return `<g class="ms-node ${l.ok ? 'ok' : i === plan.current ? 'now' : ''} ${i === sel ? 'sel' : ''}" data-ms="level:${i}" tabindex="0"><circle cx="${x}" cy="${y}" r="34" class="halo"/><circle cx="${x}" cy="${y}" r="27" class="disc"/><circle cx="${x}" cy="${y}" r="27" class="arc" stroke-dasharray="${(c * l.progress).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${x} ${y})"/><text x="${x}" y="${y + 7}" class="num">${l.ok ? '✔' : i + 1}</text><text x="${x}" y="${y + 60}" class="name">${esc(l.name)}</text></g>`; }).join('')}</svg>`;
}

// los cruces en órbita: cuanto más dentro, mejor aprendido
function orbit(key, foes, sel) {
  const rings = { ok: 20, run: 32, new: 45 };
  const groups = { ok: [], run: [], new: [] };
  for (const f of foes) groups[f.state].push(f);
  const dots = Object.entries(groups).flatMap(([state, list], gi) => list.map((f, i) => {
    const a = (i / list.length) * 2 * Math.PI + gi * 0.55 - Math.PI / 2, r = rings[state];
    return `<button class="ms-foe ${state} ${sel === f.key ? 'sel' : ''}" style="left:${(50 + r * Math.cos(a)).toFixed(2)}%;top:${(50 + r * Math.sin(a)).toFixed(2)}%" data-ms="foe:${f.key}" title="${esc(champ(f.key).name)}">${cimg(f.key)}</button>`;
  })).join('');
  return `<div class="ms-orbit"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="20" class="ok"/><circle cx="50" cy="50" r="32" class="run"/><circle cx="50" cy="50" r="45" class="new"/></svg>
    <img class="ms-me" src="${champIcon(key)}" alt="">${dots}</div>`;
}

function foePanel(key, f) {
  const name = esc(champ(f.key).name), rec = f.rec, row = f.row;
  const manual = msState().known[`${key}:${f.key}`];
  return `<div class="ms-vs"><div class="ms-vs-h">${cimg(f.key, 'lg')}<div><small>Contra</small><h3>${name}</h3></div></div>
    <p class="ms-state ${f.state}">${f.state === 'ok' ? 'Aprendido' : f.state === 'run' ? 'En proceso' : 'Sin jugar'}</p>
    <dl><div><dt>Tus partidas</dt><dd>${rec ? `${rec.w} ganadas de ${rec.g}` : 'ninguna'}</dd></div>${row ? `<div><dt>Win rate Master+</dt><dd>${row.wr.toLocaleString('es-ES')}%</dd></div><div><dt>Oro al 15</dt><dd>${row.gold15 == null ? '—' : `${row.gold15 > 0 ? '+' : ''}${row.gold15}`}</dd></div>` : ''}</dl>
    <p class="ms-how">${f.state === 'ok' ? (manual ? 'Lo has marcado como sabido.' : 'Lo dicen tus partidas.') : 'Se da por aprendido con 3 partidas y al menos la mitad ganadas, o si lo marcas tú.'}</p>
    <div class="ms-acts"><button class="ms-link" data-lm="open:${key}:${f.key}">Estudiar el cruce →</button><button class="ms-link" data-ms="known:${f.key}">${manual ? 'Quitar la marca' : 'Ya me lo sé'}</button></div></div>`;
}

export function masteryView(rerender) {
  if (S.me == null || !S.profiles[S.me]) return '<div class="ms"><div class="ms-ask"><h2>Primero dinos quién eres</h2><p>Elige tu jugador arriba para que el plan salga de tus partidas.</p></div></div>';
  const st = msState(), key = st.champ;
  if (!key || !S.champs[key]) return picker();
  S.ms ||= {};
  const role = S.profiles[S.me].role, { list, vs } = champGames(S.me, key);
  const data = lmGet(key, rerender), foes = rivals(key, data && !data.error ? data : null, vs, st.known);
  const prof = proficiency(S.me, key, list), plan = buildPlan({ role, games: list, foes, done: st.done, key, prof });
  const sel = S.ms.level != null ? S.ms.level : plan.current, level = plan.levels[sel];
  const wins = list.filter((g) => g.m.win).length;
  const video = { abil: CHAMP_VIDEOS[champ(key).id], combo: CHAMP_COMBOS[champ(key).id] };
  const rows = level.missions.map((m) => `<li class="${m.ok ? 'ok' : ''}"><span class="t">${esc(m.label)}${m.manual && video[m.manual] ? ` <button class="ms-link" data-yt="${esc(video[m.manual][0])}" data-ytt="${esc(video[m.manual][2])}">▶ ver</button>` : ''}</span>
    <span class="bar"><i style="width:${(m.have / m.need) * 100}%"></i></span>${m.manual ? `<button class="ms-link n" data-ms="done:${m.manual}">${m.ok ? '✔ hecho' : 'marcar'}</button>` : `<span class="n">${m.pts ? `${kpts(m.have)}/${kpts(m.need)}` : `${m.have}/${m.need}`}</span>`}</li>`).join('');
  const paces = PACES.map(([v, t]) => `<button class="${st.pace === v ? 'on' : ''}" data-ms="pace:${v}"><b>${t}</b><small>${v} partidas por semana</small></button>`).join('');
  const timeline = plan.levels.map((l, i) => `<li class="${l.ok ? 'ok' : i === plan.current ? 'now' : ''}"><b>${esc(l.name)}</b><span>${eta(weeksTo(l, list.length, st.pace))}</span></li>`).join('');
  const todo = plan.levels[plan.current].missions.filter((m) => !m.ok)[0];
  const foe = foes.find((f) => f.key === S.ms.foe), count = (s) => foes.filter((f) => f.state === s).length;
  return `<div class="ms">
    <section class="ms-hero" style="--art:url('${splash(key)}')"><small>Aprendiendo · nivel ${plan.current + 1} de 5</small><h2>${esc(champ(key).name)}</h2>
      <p>${plan.finished ? 'Camino completado.' : `${esc(plan.levels[plan.current].name)}. ${todo ? `Lo siguiente: ${esc(todo.label.toLowerCase())}.` : ''}`}</p>
      <div class="ms-prof"><b>${esc(prof.state)}</b><span class="ms-pbar"><i style="width:${Math.min(100, Math.round(prof.ratio * 100))}%"></i></span><small>${kpts(prof.points)} de ${kpts(prof.need)} puntos${prof.est ? ' (estimado)' : ''} · dificultad ${prof.diff}/10</small></div>
      ${prof.weak ? `<p class="ms-how">Tienes los puntos, pero rindes por debajo de lo esperado (${pct(prof.wr)} en tus últimas partidas): aún no cuenta como dominado.</p>` : ''}
      <div class="ms-nums"><span><b>${list.length}</b> partidas</span><span><b>${list.length ? pct(wins / list.length) : '–'}</b> victorias</span><span><b>${plan.learned}</b> cruces aprendidos</span></div>
      <button class="ms-link" data-ms="change">Cambiar de campeón</button></section>
    ${road(plan, sel)}
    <section class="ms-level"><div><small>Nivel ${sel + 1}</small><h3>${esc(level.name)}</h3><p>${esc(level.idea)}</p></div><ul>${rows}</ul></section>
    <section class="ms-plan"><h3>Tu ritmo</h3><div class="ms-paces">${paces}</div><ol class="ms-time">${timeline}</ol><p class="ms-how">Es una estimación por el número de partidas que pide cada nivel; las metas de juego pueden llevar más. Solo cuentan las partidas que la app tiene guardadas.</p></section>
    <section class="ms-foes"><div class="ms-foes-t"><h3>Cruces</h3><p><span class="k ok">${count('ok')} aprendidos</span><span class="k run">${count('run')} en proceso</span><span class="k new">${count('new')} sin jugar</span></p>
      ${foe ? foePanel(key, foe) : '<p class="ms-how">Cada círculo es un rival. Cuanto más cerca del centro, mejor lo tienes. Pulsa uno para ver el cruce.</p>'}</div>
      ${foes.length ? orbit(key, foes, S.ms.foe) : `<p class="ms-how">${data && data.error ? 'No se han podido leer los rivales habituales. Aparecerán según juegues.' : 'Cargando los rivales habituales…'}</p>`}</section>
  </div>`;
}
