// Objetivos por partida: comprobaciones pequeñas que se miran solas al terminar cada partida (con la línea de tiempo) y que
// se pueden seguir una a una. Las metas numéricas son referencias de juego propias, no datos de Riot, y se pueden discutir.
import { S, esc, ROLE_NAME } from './core.js';

const OBJ = ['DRAGON', 'BARON_NASHOR', 'ELDER_DRAGON', 'RIFTHERALD'];
// foso del dragón y del Barón/Heraldo en coordenadas del mapa (14 800 × 14 800); se compara con las posiciones de cada minuto
const PIT = { DRAGON: [9866, 4414], ELDER_DRAGON: [9866, 4414], BARON_NASHOR: [5007, 10471], RIFTHERALD: [5007, 10471] };
const CS10 = { TOP: 65, JUNGLE: 55, MIDDLE: 68, BOTTOM: 72 };
export const MAX_GOALS = 2;

const member = (m, pi) => { const x = m.members && m.members.find((y) => y.pi === pi); return x && (!x.p.pos || x.p.pos === S.profiles[pi].role) ? x : null; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;

// Cada comprobación devuelve { ok, text } o null si no se puede saber con los datos de esa partida.
// c = { m, x, i (índice del jugador en la partida), pid (i + 1), mins, tl, role }
export const CHECKS = [
  { id: 'early10', title: 'Sin morir antes del minuto 10', rule: 'Hasta el 10:00 no regales kills: si no ves al jungla, retrocede.', run: (c) => { const k = c.tl.kills.filter((e) => e[2] === c.pid && e[0] < 600).length; return { ok: k === 0, text: k ? n(k, 'muerte', 'muertes') + ' antes del 10:00' : 'sin muertes antes del 10:00' }; } },
  { id: 'cs10', title: 'Farmeo a los 10 minutos', rule: 'Llega a los 10:00 con la referencia de súbditos de tu línea.', roles: Object.keys(CS10), run: (c) => { const row = c.tl.c && c.tl.c[10]; if (!row) return null; const t = CS10[c.role]; return { ok: row[c.i] >= t, text: `${row[c.i]} súbditos a los 10:00 (referencia ${t})` }; } },
  { id: 'gd15', title: 'No ir por debajo de tu rival a los 15', rule: 'A los 15:00 no estés más de 300 de oro por debajo de tu rival de línea.', roles: ['TOP', 'MIDDLE', 'BOTTOM'], run: (c) => { const o = c.x.opp && c.m.participants.indexOf(c.x.opp), row = c.tl.g && c.tl.g[15]; if (!row || o == null || o < 0) return null; const d = row[c.i] - row[o]; return { ok: d >= -300, text: `${d >= 0 ? '+' : '−'}${Math.abs(Math.round(d))} de oro frente a tu rival a los 15:00` }; } },
  { id: 'midDeaths', mid: true, title: 'Mid game con pocas muertes', rule: 'Entre el 14:00 y el 25:00, como mucho 2 muertes: ahí se deciden las partidas.', min: 16, run: (c) => { const k = c.tl.kills.filter((e) => e[2] === c.pid && e[0] >= 840 && e[0] < 1500).length; return { ok: k <= 2, text: `${n(k, 'muerte', 'muertes')} entre el 14:00 y el 25:00` }; } },
  { id: 'objDeath', mid: true, title: 'No morir justo antes de un objetivo', rule: 'En el minuto anterior a un dragón, Heraldo o Barón rival, no te dejes cazar.', run: (c) => { const ev = c.tl.mon.filter((e) => e[1] !== c.m.us && OBJ.includes(e[2])); if (!ev.length) return null; const bad = ev.filter((e) => c.tl.kills.some((k) => k[2] === c.pid && k[0] >= e[0] - 60 && k[0] <= e[0] + 5)).length; return { ok: bad === 0, text: bad ? `moriste antes de ${n(bad, 'objetivo rival', 'objetivos rivales')}` : ev.length === 1 ? 'ninguna muerte antes del único objetivo rival' : `ninguna muerte antes de los ${ev.length} objetivos rivales` }; } },
  { id: 'objPresence', mid: true, needPos: true, title: 'Estar en los objetivos del mid game', rule: 'A partir del 14:00, estate cerca del foso cuando cae un dragón, Heraldo o Barón (aunque lo tome el rival).', run: (c) => { const ev = c.tl.mon.filter((e) => e[0] >= 840 && OBJ.includes(e[2])); if (!ev.length) return null; const near = ev.filter((e) => [Math.floor(e[0] / 60), Math.ceil(e[0] / 60)].some((f) => { const p = c.tl.pos[f] && c.tl.pos[f][c.i]; return p && dist(p, PIT[e[2]]) <= 4500; })).length; return { ok: near / ev.length >= 0.6, text: `cerca de ${near} de ${n(ev.length, 'objetivo', 'objetivos')} (posición cada minuto)` }; } },
  { id: 'ctrlWards', title: 'Control wards compradas', rule: 'Compra una control ward cada ~10 minutos (cada ~7 si juegas jungla o support).', run: (c) => { const need = Math.max(1, Math.floor(c.mins / (c.role === 'UTILITY' || c.role === 'JUNGLE' ? 7 : 10))); return { ok: c.x.p.cwards >= need, text: `${c.x.p.cwards || 0} control wards (meta ${need})` }; } },
  { id: 'wards', title: 'Visión puesta', rule: 'Pon visión de forma constante, sobre todo antes de los objetivos.', roles: ['UTILITY', 'JUNGLE'], run: (c) => { const need = Math.round(c.mins * (c.role === 'UTILITY' ? 0.8 : 0.4)); return { ok: (c.x.p.wards || 0) >= need, text: `${c.x.p.wards || 0} wards puestas (meta ${need})` }; } },
  { id: 'kp', title: 'Estar en las peleas', rule: 'Participa en al menos la mitad de las kills de tu equipo.', run: (c) => ({ ok: c.x.p.kp >= 0.5, text: `participación en kills del ${Math.round(c.x.p.kp * 100)}%` }) },
];
const BY_ID = Object.fromEntries(CHECKS.map((q) => [q.id, q]));
export const checkOf = (id) => BY_ID[id] || null;
export const appliesTo = (q, role) => !q.roles || q.roles.includes(role);

// resultado de una partida para un jugador: { id: { ok, text } } solo con lo que se puede saber
export function gameResults(m, pi) {
  const x = member(m, pi);
  if (!x || !m.tl || !m.tl.kills) return null;
  const role = S.profiles[pi].role, c = { m, x, i: m.participants.indexOf(x.p), pid: m.participants.indexOf(x.p) + 1, mins: m.mins || m.dur / 60, tl: m.tl, role };
  if (c.i < 0) return null;
  const out = {};
  for (const q of CHECKS) {
    if (!appliesTo(q, role) || (q.min && c.mins < q.min) || (q.needPos && !(m.tl.pos && m.tl.pos.length))) continue;
    try { const r = q.run(c); if (r) out[q.id] = r; } catch { /* esa partida no se puede medir */ }
  }
  return out;
}
// partidas medibles del jugador, de la más reciente a la más antigua
export function games(pi, limit = 14) {
  return S.matches.filter((m) => m.members && m.tl && member(m, pi)).sort((a, b) => b.start - a.start).slice(0, limit).map((m) => ({ m, r: gameResults(m, pi) })).filter((g) => g.r && Object.keys(g.r).length);
}
// últimas marcas de una comprobación: de la más antigua a la más reciente
export function marks(pi, id, take = 8) {
  return games(pi, 24).filter((g) => g.r[id]).slice(0, take).reverse().map((g) => ({ ok: g.r[id].ok, text: g.r[id].text, m: g.m }));
}
export const mastered = (list) => { const l = list.slice(-5); return l.length >= 5 && l.filter((x) => x.ok).length >= 4; };
export function streak(list) { let k = 0; for (let i = list.length - 1; i >= 0 && list[i].ok; i--) k++; return k; }

// qué trabajar: lo que más se falla en las últimas partidas (con más peso lo del mid game) y aún no dominado
export function suggest(pi) {
  const G = games(pi, 12), out = [];
  for (const q of CHECKS) {
    if (!appliesTo(q, S.profiles[pi].role)) continue;
    const l = G.filter((g) => g.r[q.id]).map((g) => ({ ok: g.r[q.id].ok })).reverse();
    if (l.length < 4 || mastered(l)) continue;
    const fail = l.filter((x) => !x.ok).length / l.length;
    if (fail >= 0.3) out.push({ id: q.id, fail, n: l.length, score: fail * (q.mid ? 1.25 : 1) });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, MAX_GOALS);
}

// ---------- elección guardada ----------
const KEY = 'plan_mg_v1';
const loadAll = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const saveAll = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin guardar */ } };
export function chosen(pi) {
  const s = loadAll()[pi];
  if (s && Array.isArray(s.ids)) { const ids = s.ids.filter((id) => BY_ID[id] && appliesTo(BY_ID[id], S.profiles[pi].role)).slice(0, MAX_GOALS); if (ids.length) return { ids, manual: true, why: {} }; }
  const sg = suggest(pi);
  return { ids: sg.map((x) => x.id), manual: false, why: Object.fromEntries(sg.map((x) => [x.id, x])) };
}
export function toggleGoal(pi, id) {
  if (!BY_ID[id]) return;
  const cur = chosen(pi).ids, all = loadAll();
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-MAX_GOALS);
  all[pi] = { ids: next, at: Date.now() }; saveAll(all);
}
export function resetGoals(pi) { const all = loadAll(); delete all[pi]; saveAll(all); }

// ---------- pantallas ----------
const pill = (r) => `<i class="mg-p ${r.ok ? 'ok' : 'no'}" title="${esc(r.text)}">${r.ok ? '✔' : '✘'}</i>`;
const S_MG = (S.mg = S.mg || { pi: null, pick: false });
export const mgPlayer = () => (S_MG.pi != null && S.profiles[S_MG.pi] ? S_MG.pi : S.me != null ? S.me : 0);

export function mgPanel(pi) {
  const cur = chosen(pi), G = games(pi, 24);
  const tabs = S.party && S.party.length > 1 ? `<div class="seg wrap">${S.profiles.map((p, i) => (S.party.includes(i) ? `<button class="${i === pi ? 'on' : ''}" data-plan="mgpi:${i}">${esc(p.gameName)} · ${ROLE_NAME[p.role]}</button>` : '')).join('')}</div>` : '';
  const head = `<header><h3>Tu próxima partida</h3><span>${MAX_GOALS} objetivos pequeños como mucho · se marcan solos al terminar cada partida</span></header>`;
  if (!G.length) return `<section class="panel mg">${head}${tabs}<div class="empty">Todavía no hay partidas con línea de tiempo para medir objetivos. Se descargan en segundo plano tras sincronizar.</div></section>`;
  const card = (id) => {
    const q = BY_ID[id], l = marks(pi, id, 8), last5 = l.slice(-5), ok5 = last5.filter((x) => x.ok).length, w = cur.why[id], done = mastered(l);
    const reason = w ? `<span class="mg-why">El coach lo propone: lo has fallado en ${Math.round(w.fail * w.n)} de tus últimas ${w.n} partidas.</span>` : '';
    const pend = `<i class="mg-p next" title="Tu próxima partida">?</i>`;
    return `<div class="mg-g ${done ? 'done' : ''}"><div class="mg-t"><b>${esc(q.title)}</b>${q.mid ? '<em>mid game</em>' : ''}<small>${esc(q.rule)}</small>${reason}</div>
      <div class="mg-h">${l.map(pill).join('')}${pend}</div>
      <p class="mg-s">${l.length ? `Cumplido en <b>${ok5} de las últimas ${last5.length}</b> · racha de <b>${streak(l)}</b>` : 'Aún sin partidas medidas.'}${done ? ' · <b class="up">¡Dominado! Ya puedes pasar a otro.</b>' : ''}</p></div>`;
  };
  const list = cur.ids.length ? cur.ids.map(card).join('') : '<div class="empty">No veo nada que se te escape de forma clara. Elige tú qué trabajar abajo.</div>';
  const picker = S_MG.pick ? `<div class="mg-pick"><small>Elige hasta ${MAX_GOALS} (los demás se quitan solos):</small><div>${CHECKS.filter((q) => appliesTo(q, S.profiles[pi].role)).map((q) => `<button class="${cur.ids.includes(q.id) ? 'on' : ''}" data-plan="mgtoggle:${q.id}"><b>${esc(q.title)}</b>${q.mid ? ' <em>mid</em>' : ''}${q.needPos && !G.some((g) => g.r[q.id]) ? '<small>necesita las partidas nuevas (con posiciones)</small>' : ''}</button>`).join('')}</div></div>` : '';
  return `<section class="panel mg">${head}${tabs}<div class="mg-gs">${list}</div>
    <div class="btns"><button class="btn" data-plan="mgpick">${S_MG.pick ? 'Listo' : 'Cambiar objetivos'}</button>${cur.manual ? '<button class="btn" data-plan="mgauto">Que los elija el coach</button>' : ''}</div>${picker}</section>`;
}

// la última partida del jugador, comprobación a comprobación
export function lastGamePanel(pi) {
  const g = games(pi, 1)[0];
  if (!g) return '';
  const sel = chosen(pi).ids, ids = Object.keys(g.r), win = g.m.win;
  const rows = ids.sort((a, b) => sel.includes(b) - sel.includes(a)).map((id) => `<div class="mg-r ${g.r[id].ok ? 'ok' : 'no'} ${sel.includes(id) ? 'sel' : ''}"><i>${g.r[id].ok ? '✔' : '✘'}</i><div><b>${esc(BY_ID[id].title)}</b><small>${esc(g.r[id].text)}</small></div></div>`).join('');
  const met = ids.filter((id) => g.r[id].ok).length;
  return `<section class="panel mg"><header><h3>Tu última partida</h3><span>${win ? 'Victoria' : 'Derrota'} · ${met} de ${ids.length} comprobaciones</span></header><div class="mg-rs">${rows}</div>
    <div class="btns"><button class="btn" data-match="${g.m.id}">Ver el análisis de la partida</button></div></section>`;
}
// dentro del análisis de una partida: solo para ti
export function matchGoalsHtml(m) {
  const pi = S.me;
  if (pi == null || !S.profiles[pi]) return '';
  const r = gameResults(m, pi);
  if (!r || !Object.keys(r).length) return '';
  const sel = chosen(pi).ids;
  return `<section class="mv-sec"><h4>Tus objetivos en esta partida</h4><div class="mg-rs">${Object.keys(r).sort((a, b) => sel.includes(b) - sel.includes(a)).map((id) => `<div class="mg-r ${r[id].ok ? 'ok' : 'no'} ${sel.includes(id) ? 'sel' : ''}"><i>${r[id].ok ? '✔' : '✘'}</i><div><b>${esc(BY_ID[id].title)}</b><small>${esc(r[id].text)}</small></div></div>`).join('')}</div></section>`;
}

export function mgAction(a) {
  const [k, v] = a.split(':');
  if (k === 'mgpi') { S_MG.pi = +v; S_MG.pick = false; }
  else if (k === 'mgpick') S_MG.pick = !S_MG.pick;
  else if (k === 'mgtoggle') toggleGoal(mgPlayer(), v);
  else if (k === 'mgauto') { resetGoals(mgPlayer()); S_MG.pick = false; }
}
