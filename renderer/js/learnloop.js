// Lo que hace volver: repaso espaciado (5 tarjetas al día), una misión por semana y un nivel por competencia.
// Regla: solo puntúa cambiar una conducta o recordar lo aprendido; nunca ganar ni jugar mucho.
import { S, esc, champ, champLabel, ago, mmss } from './core.js';
import { HABIT_LESSONS, habitLesson } from './lessons.js';
import { gameResults, appliesTo, checkOf } from './matchgoals.js';
import { diagnose, habitHits, HABITS } from './diagnosis.js';
import { lessonById } from './fundamentals.js';
import { CASES } from './fundcases.js';
import { caseMap } from './fundmap.js';

export const DAILY = 5;
const WAIT = [1, 3, 7, 16, 35]; // días hasta volver a ver una tarjeta según las veces seguidas que la aciertas
const RECENT = 21 * 864e5;

const load = (key) => { try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { return {}; } };
const store = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* sin guardar */ } };
const day = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const applies = (lesson, pi) => lesson.checks.some((c) => appliesTo(checkOf(c), S.profiles[pi].role));
const mine = (pi) => S.matches.filter((m) => m.members && m.tl && m.members.some((x) => x.pi === pi));

// ---------- tarjetas ----------
const cardsData = () => load('cards_v1');
const state = (pi) => cardsData()[pi] || { seen: {}, today: null, streak: null };
const saveState = (pi, v) => { const d = cardsData(); d[pi] = v; store('cards_v1', d); };

// momentos propios de las tres últimas semanas: un error concreto en una partida concreta (sin contar partidas ya perdidas)
function moments(pi, now) {
  const out = [];
  for (const m of mine(pi).filter((q) => q.start >= now - RECENT && q.tl.kills).sort((a, b) => b.start - a.start)) {
    const x = m.members.find((q) => q.pi === pi), i = m.participants.indexOf(x.p);
    if (i < 0) continue;
    for (const kind of Object.keys(HABITS)) {
      const f = habitHits(m, i, kind)[0];
      if (f) out.push({ id: `m|${m.id}|${kind}`, type: 'moment', m, i, kind, t: f.t });
    }
    if (out.length >= 12) break;
  }
  return out;
}
// situaciones de Fundamentos que fallaste a la primera: vuelven mañana y luego cada vez más tarde
export function seedCase(pi, lessonId, k, now = Date.now()) {
  if (pi == null || !CASES[lessonId] || !CASES[lessonId][k]) return;
  const st = state(pi), id = `c|${lessonId}|${k}`;
  if (st.seen[id]) return;
  st.seen[id] = { box: 0, fails: 1, due: day(addDays(now, 1)) };
  saveState(pi, st);
}
const caseCards = (pi) => Object.keys(state(pi).seen).filter((id) => id.startsWith('c|')).map((id) => {
  const [, lessonId, k] = id.split('|'), lesson = lessonById(lessonId), q = CASES[lessonId] && CASES[lessonId][+k];
  return lesson && q ? { id, type: 'case', lesson, q: { ...q, ok: 0 } } : null;
}).filter(Boolean);
export function deck(pi, now = Date.now()) {
  const quiz = HABIT_LESSONS.filter((l) => applies(l, pi)).flatMap((l) => [...l.quiz, ...l.cards].map((q, k) => ({ id: `q|${l.id}|${k}`, type: 'quiz', lesson: l, q })));
  return [...moments(pi, now), ...caseCards(pi), ...quiz];
}
// las de hoy: primero las que tocan repasar, luego como mucho dos momentos nuevos y el resto preguntas de lecciones estudiadas
export function session(pi, now = Date.now(), studied = () => false) {
  const st = state(pi), today = day(now), left = DAILY - (st.today && st.today.date === today ? st.today.done : 0);
  if (left <= 0) return [];
  const all = deck(pi, now);
  const due = all.filter((c) => st.seen[c.id] && st.seen[c.id].due <= today).sort((a, b) => (st.seen[a.id].due < st.seen[b.id].due ? -1 : 1));
  const fresh = all.filter((c) => !st.seen[c.id]);
  const moms = fresh.filter((c) => c.type === 'moment').slice(0, 2);
  // una pregunta de cada lección por vuelta, empezando por las que ya has estudiado
  const qs = fresh.filter((c) => c.type === 'quiz').map((c, k) => ({ c, k, n: +c.id.split('|')[2], s: studied(c.lesson.id) ? 0 : 1 }))
    .sort((a, b) => a.s - b.s || a.n - b.n || a.k - b.k).map((x) => x.c);
  return [...due, ...moms, ...qs].slice(0, left);
}
export function grade(pi, id, ok, now = Date.now()) {
  const st = state(pi), today = day(now), prev = st.seen[id] || { box: 0, fails: 0 };
  const box = ok ? Math.min(prev.box + 1, WAIT.length) : 0;
  st.seen[id] = { box, fails: prev.fails + (ok ? 0 : 1), due: day(addDays(now, ok ? WAIT[box - 1] : 1)) };
  st.today = st.today && st.today.date === today ? { date: today, done: st.today.done + 1 } : { date: today, done: 1 };
  saveState(pi, st);
}
// la racha cuenta días seguidos en los que terminas el repaso
export function finishSession(pi, now = Date.now()) {
  const st = state(pi), today = day(now), s = st.streak;
  if (s && s.last === today) return;
  st.streak = { last: today, n: s && s.last === day(addDays(now, -1)) ? s.n + 1 : 1 };
  saveState(pi, st);
}
export const seenCards = (pi) => Object.keys(state(pi).seen || {});
export function reviewStreak(pi, now = Date.now()) {
  const s = state(pi).streak;
  return s && (s.last === day(now) || s.last === day(addDays(now, -1))) ? s.n : 0;
}

// el orden de las respuestas cambia de un día a otro para que no se aprenda por la posición
export function order(id, n, now = Date.now()) {
  let h = [...`${id}${day(now)}`].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  const a = Array.from({ length: n }, (_, k) => k);
  for (let k = n - 1; k > 0; k--) { h = (h * 1103515245 + 12345) >>> 0; const j = (h >>> 16) % (k + 1); [a[k], a[j]] = [a[j], a[k]]; }
  return a;
}

export function cardsPanel(pi, studied) {
  const n = session(pi, Date.now(), studied).length, streak = reviewStreak(pi);
  const body = n ? `<p>${n === 1 ? 'Te queda <b>1</b> tarjeta' : `Te quedan <b>${n}</b> tarjetas`} de hoy: preguntas y momentos tuyos.</p><button class="btn" data-today="rev">Repasar</button>`
    : '<p>Hecho por hoy. Mañana volverán las que toque.</p>';
  return `<section class="panel td-side"><small class="td-kick">Repaso${streak ? ` · racha de ${streak} ${streak === 1 ? 'día' : 'días'}` : ''}</small>${body}</section>`;
}

// R = { queue, i, pick, shown }
export function sessionView(R) {
  const c = R.queue[R.i], total = R.queue.length;
  const wrap = (body) => `<section class="panel td-main"><small class="td-kick">Repaso · ${Math.min(R.i + 1, total)} de ${total}</small>${body}</section>`;
  if (!c) return wrap(`<h2>Repaso terminado</h2><p>Has acertado <b>${R.ok}</b> de ${total}. Las falladas vuelven mañana; las acertadas, cada vez más tarde.</p><div class="btns"><button class="btn primary" data-today="back">Volver</button></div>`);
  const next = `<div class="btns"><button class="btn primary" data-today="next">${R.i + 1 < total ? 'Siguiente' : 'Terminar'}</button></div>`;
  const quit = '<div class="btns"><button class="btn" data-today="back">← Dejarlo para luego</button></div>';
  if (c.type === 'case') {
    const done = R.pick != null, right = done && R.pick === 0;
    const opts = order(c.id, 3).map((j) => `<button class="${done && j === 0 ? 'ok' : done && j === R.pick ? 'no' : ''}" data-today="pick:${j}">${esc(c.q.opts[j].text)}</button>`).join('');
    return wrap(`<p class="dim">Situación de Fundamentos · ${esc(c.lesson.title)}</p><div class="td-q fu-case ${c.q.map ? 'map' : ''}">${c.q.map ? caseMap(c.q.map) : ''}<div><b>${esc(c.q.q)}</b><div class="td-opts">${opts}</div>${done ? `<p class="${right ? 'up' : 'dn'}">${right ? 'Correcto.' : 'No.'} ${esc(c.q.opts[right ? 0 : R.pick].why)}${right ? '' : ` La mejor: ${esc(c.q.opts[0].text)}. ${esc(c.q.opts[0].why)}`}</p>` : ''}</div></div>${done ? next : quit}`);
  }
  if (c.type === 'quiz') {
    const done = R.pick != null, right = done && R.pick === c.q.ok;
    const opts = order(c.id, c.q.options.length).map((j) => `<button class="${done && j === c.q.ok ? 'ok' : done && j === R.pick ? 'no' : ''}" data-today="pick:${j}">${esc(c.q.options[j])}</button>`).join('');
    return wrap(`<p class="dim">${esc(c.lesson.title)}</p><div class="td-q"><b>${esc(c.q.q)}</b><div class="td-opts">${opts}</div>${done ? `<p class="${right ? 'up' : 'dn'}">${right ? 'Correcto.' : 'No.'} ${esc(c.q.explain)}</p>` : ''}</div>${done ? next : quit}`);
  }
  const x = c.m.members.find((q) => c.m.participants[c.i] === q.p) || { p: c.m.participants[c.i] };
  const f = diagnose(c.m, champLabel(c.m)).findings.find((q) => q.kind === c.kind && q.t === c.t && q.who.includes(c.i));
  const front = `<p class="dim">Tu partida con ${esc(champ(x.p.championId).name)} · ${ago(c.m.start)} · ${c.m.win ? 'victoria' : 'derrota'}</p><h2>${mmss(c.t)} · ${esc(f ? f.title : HABITS[c.kind])}</h2><p>${esc(f ? f.evidence : '')}</p>`;
  if (!R.shown) return wrap(`${front}<p class="td-rule">Antes de mirar: ¿qué harías distinto?</p><div class="btns"><button class="btn primary" data-today="show">Ver la respuesta</button><button class="btn" data-match="${c.m.id}">Mirar la partida</button></div>${quit}`);
  const after = R.pick == null ? '<p><b>¿Coincide con lo que habías pensado?</b></p><div class="btns"><button class="btn primary" data-today="grade:1">Sí, lo tenía</button><button class="btn" data-today="grade:0">No lo había pensado</button></div>' : next;
  return wrap(`${front}<p class="td-bad"><b>Qué hacer:</b> ${esc(f ? f.action : '')}</p>${after}`);
}

// ---------- misión semanal ----------
const monday = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
// se cumple con al menos 3 partidas y 2 de cada 3 con la meta conseguida: cuenta hacerlo bien, no jugar mucho
export function missionProgress(pi, check, from) {
  const to = addDays(from, 7);
  const list = mine(pi).filter((m) => m.start >= from && m.start < to).sort((a, b) => a.start - b.start).map((m) => gameResults(m, pi)).filter((r) => r && r[check]).map((r) => r[check]);
  const ok = list.filter((r) => r.ok).length;
  return { list, ok, n: list.length, done: list.length >= 3 && ok * 3 >= list.length * 2 };
}
// la de esta semana; se fija la primera vez que se puede elegir y no cambia hasta el lunes
export function mission(pi, pick, now = Date.now()) {
  const all = load('mission_v1'), week = monday(now);
  let cur = all[pi] || { history: [] };
  if (cur.week !== week) {
    const history = cur.week ? [...cur.history, { week: cur.week, done: missionProgress(pi, cur.check, cur.week).done }].slice(-26) : cur.history;
    const next = pick();
    if (!next) return null;
    cur = { week, check: next.check, lesson: next.lesson, history };
    all[pi] = cur; store('mission_v1', all);
  }
  return { ...cur, ...missionProgress(pi, cur.check, week), completed: cur.history.filter((h) => h.done).length };
}
export function missionPanel(pi, pick) {
  const M = mission(pi, pick);
  if (!M) return '<section class="panel td-side"><small class="td-kick">Misión de la semana</small><p>Sin fallo claro que convertir en misión todavía.</p></section>';
  const l = habitLesson(M.lesson), pills = M.list.slice(-10).map((r) => `<i class="mg-p ${r.ok ? 'ok' : 'no'}" title="${esc(r.text)}">${r.ok ? '✔' : '✘'}</i>`).join('');
  const status = !M.n ? 'Juega: se apunta sola.' : M.done ? '<b class="up">Vas cumpliéndola.</b>' : M.n < 3 ? `${M.ok} de ${M.n}; hacen falta al menos 3 partidas.` : `${M.ok} de ${M.n}: te faltan aciertos para llegar a 2 de cada 3.`;
  return `<section class="panel td-side"><small class="td-kick">Misión de la semana${M.completed ? ` · ${M.completed} cumplidas` : ''}</small><p><b>${esc(checkOf(M.check).title)}</b> en 2 de cada 3 partidas (mínimo 3).</p><div class="mg-h">${pills}</div><p class="dim">${status}</p>${l ? `<button class="btn" data-today="open:${l.id}">Ver la lección</button>` : ''}</section>`;
}

// ---------- niveles por competencia ----------
export const LEVELS = ['Sin empezar', 'Estudiada', 'Aplicada', 'Consolidada'];
// 1: aciertas sus preguntas · 2: superas la práctica · 3: semanas después sigues cumpliéndola (7 de cada 10, con 10 partidas o más)
export function level(pi, lesson, st) {
  if (!st) return 0;
  if (!st.passed) return st.quizAt || st.startedAt ? 1 : 0;
  const after = mine(pi).filter((m) => m.start > (st.passedAt || Infinity)).sort((a, b) => b.start - a.start).map((m) => gameResults(m, pi)).filter((r) => r && r[st.check]).slice(0, 20);
  return after.length >= 10 && after.filter((r) => r[st.check].ok).length / after.length >= 0.7 ? 3 : 2;
}
