// Pantalla «Hoy»: una sola cosa que hacer. Ciclo lección → 2 preguntas → practicar 10 partidas → veredicto.
// La práctica se mide con las comprobaciones de matchgoals.js, así que no hay que apuntar nada a mano.
import { S, esc, pct, ago, mmss, cimg, pname } from './core.js';
import { HABIT_LESSONS, habitLesson } from './lessons.js';
import { gameResults, appliesTo, checkOf, goalText, chosen, toggleGoal } from './matchgoals.js';
import { playerHabits } from './diagnosis.js';
import { nextLesson } from './fundview.js';
import { reviewCandidates, getState as reviewState } from './review.js';
import { session, grade, finishSession, cardsPanel, sessionView, missionPanel, level, LEVELS } from './learnloop.js';

export const PRACTICE = 10;
const KEY = 'lessons_v1';
const loadAll = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const saveAll = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin guardar */ } };
export const lessonState = (pi, id) => (loadAll()[pi] || {})[id] || null;
const setState = (pi, id, v) => { const d = loadAll(); (d[pi] ||= {})[id] = v; saveAll(d); };

// la comprobación que mide la lección para el puesto de ese jugador (null: la lección no va con su puesto)
export const checkFor = (lesson, pi) => lesson.checks.find((c) => appliesTo(checkOf(c), S.profiles[pi].role)) || null;

// las primeras `max` partidas medibles con esa comprobación, recorriendo la lista en el orden dado
function measured(list, pi, check, max) {
  const out = [];
  for (const m of list) {
    const r = gameResults(m, pi);
    if (r && r[check]) out.push({ m, ok: r[check].ok, text: r[check].text });
    if (out.length >= max) break;
  }
  return out;
}
const mine = (pi) => S.matches.filter((m) => m.members && m.tl && m.members.some((x) => x.pi === pi));
const okRate = (l) => (l.length ? l.filter((g) => g.ok).length / l.length : NaN);

// cómo va una práctica en marcha: antes (20 partidas previas) y después (las 10 siguientes a empezar)
export function practice(pi, id) {
  const st = lessonState(pi, id);
  if (!st || !st.startedAt) return null;
  const all = mine(pi);
  const after = measured(all.filter((m) => m.start > st.startedAt).sort((a, b) => a.start - b.start), pi, st.check, PRACTICE);
  const before = measured(all.filter((m) => m.start <= st.startedAt).sort((a, b) => b.start - a.start), pi, st.check, 20);
  const base = before.length >= 4 ? okRate(before) : NaN, rate = okRate(after), done = after.length >= PRACTICE;
  // mejorado: cumples 8 de 10, o 20 puntos más que antes
  const better = done && (rate >= 0.8 || rate >= base + 0.2);
  return { st, after, base, rate, done, verdict: done ? (better ? 'better' : 'again') : null };
}

const active = (pi) => HABIT_LESSONS.map((l) => ({ l, st: lessonState(pi, l.id) })).filter((x) => x.st && x.st.startedAt && !x.st.passed)
  .sort((a, b) => a.st.startedAt - b.st.startedAt);

// qué lección toca: la que más fallas en tus últimas 20; pesa más si además separa tus victorias de tus derrotas
export function recommend(pi) {
  const all = mine(pi).sort((a, b) => b.start - a.start);
  const pl = S.T && S.T.players && S.T.players[pi];
  const habits = pl ? playerHabits(pl.list.map(({ m }) => ({ m, x: m.members.find((y) => y.pi === pi) })).filter((e) => e.x)).habits : [];
  const out = [];
  for (const l of HABIT_LESSONS) {
    const check = checkFor(l, pi), st = lessonState(pi, l.id);
    if (!check || (st && st.passed)) continue;
    const g = measured(all, pi, check, 20);
    if (g.length < 4) continue;
    const fail = 1 - okRate(g), habit = l.habit ? habits.find((h) => h.kind === l.habit) : null;
    if (fail >= 0.3) out.push({ l, check, fail, n: g.length, habit, score: fail + (habit ? 0.3 : 0) });
  }
  return out.sort((a, b) => b.score - a.score)[0] || null;
}

export function startPractice(pi, id, now = Date.now()) {
  const l = habitLesson(id), check = l && checkFor(l, pi);
  if (!check) return false;
  const quizAt = (lessonState(pi, id) || {}).quizAt;
  setState(pi, id, { check, startedAt: now, ...(quizAt ? { quizAt } : {}) });
  if (!chosen(pi).ids.includes(check)) toggleGoal(pi, check); // queda también como objetivo en «Mi plan»
  return true;
}

// botones de la pantalla (data-today="accion:…")
export function todayAction(a) {
  const [kind, id, n] = a.split(':'), pi = S.me;
  S.td ||= { open: null, ans: [] };
  const studied = (l) => !!lessonState(pi, l);
  const R = S.td.rev;
  if (kind === 'open') S.td = { open: id, ans: [] };
  else if (kind === 'back') S.td = { open: null, ans: [] };
  else if (kind === 'ans') {
    S.td.ans[+id] = +n;
    const l = habitLesson(S.td.open);
    if (pi != null && l && l.quiz.every((q, k) => S.td.ans[k] === q.ok)) setState(pi, l.id, { ...lessonState(pi, l.id), quizAt: (lessonState(pi, l.id) || {}).quizAt || Date.now() });
  } else if (pi == null) return;
  else if (kind === 'rev') { const queue = session(pi, Date.now(), studied); if (queue.length) S.td = { open: null, ans: [], rev: { queue, i: 0, ok: 0, pick: null, shown: false } }; }
  else if (kind === 'pick' || kind === 'grade') {
    const c = R && R.queue[R.i];
    if (!c || R.pick != null) return; // cada tarjeta se puntúa una sola vez: la primera respuesta
    R.pick = +id;
    const ok = kind === 'grade' ? id === '1' : +id === c.q.ok;
    if (ok) R.ok++;
    grade(pi, c.id, ok);
  } else if (kind === 'show') { if (R) R.shown = true; }
  else if (kind === 'next') { if (R) { R.i++; R.pick = null; R.shown = false; if (R.i >= R.queue.length) finishSession(pi); } }
  else if (kind === 'start' || kind === 'again') { if (startPractice(pi, id)) S.td = { open: null, ans: [] }; }
  else if (kind === 'close') {
    const st = lessonState(pi, id);
    if (!st) return;
    setState(pi, id, { ...st, passed: true, passedAt: Date.now() });
    if (chosen(pi).manual && chosen(pi).ids.includes(st.check)) toggleGoal(pi, st.check);
  }
}

// la misión sale de lo que estés practicando y, si no, de la lección que toca
function missionPick(pi) {
  const a = active(pi)[0];
  if (a) return { check: a.st.check, lesson: a.l.id };
  const r = recommend(pi);
  return r ? { check: r.check, lesson: r.l.id } : null;
}

// ---------- pantalla ----------
const pill = (g) => `<i class="mg-p ${g.ok ? 'ok' : 'no'}" title="${esc(g.text)}">${g.ok ? '✔' : '✘'}</i>`;
const card = (kick, title, body, cls = '') => `<section class="panel td-main ${cls}"><small class="td-kick">${kick}</small><h2>${title}</h2>${body}</section>`;
const metaLine = (check, pi) => { const t = goalText(check, S.profiles[pi].role); return t ? `<p class="td-goal">Meta: ${esc(t)}</p>` : ''; };

function lessonView(l, pi) {
  const check = checkFor(l, pi), st = lessonState(pi, l.id), ans = (S.td && S.td.ans) || [];
  const quiz = l.quiz.map((q, k) => {
    const a = ans[k], answered = a != null;
    return `<div class="td-q"><b>${k + 1}. ${esc(q.q)}</b><div class="td-opts">${q.options.map((o, j) => `<button class="${answered && j === a ? (j === q.ok ? 'ok' : 'no') : ''}" data-today="ans:${k}:${j}">${esc(o)}</button>`).join('')}</div>
      ${answered ? `<p class="${a === q.ok ? 'up' : 'dn'}">${a === q.ok ? `Correcto. ${esc(q.explain)}` : 'No es la mejor. Piénsalo y prueba otra.'}</p>` : ''}</div>`;
  }).join('');
  const passed = l.quiz.every((q, k) => ans[k] === q.ok);
  const running = st && st.startedAt && !st.passed;
  const foot = !check ? '<p class="dim">Esta lección no se mide en tu puesto.</p>'
    : running ? '<p class="dim">Ya la estás practicando: sigue en «Hoy».</p>'
      : passed ? `${metaLine(check, pi)}<button class="btn primary" data-today="start:${l.id}">Practicarlo en mis próximas ${PRACTICE} partidas</button>`
        : '<p class="dim">Acierta las dos preguntas para empezar a practicarlo.</p>';
  return card('Lección · 2 minutos', esc(l.title), `<p>${esc(l.why)}</p>
    <h4>Qué hacer</h4><ol>${l.how.map((h) => `<li>${esc(h)}</li>`).join('')}</ol>
    <p class="td-bad"><b>El error típico:</b> ${esc(l.mistake)}</p>
    <h4>Compruébalo</h4>${quiz}${foot}<div class="btns"><button class="btn" data-today="back">← Volver</button></div>`, 'td-lesson');
}

function mainCard(pi) {
  const run = active(pi).map(({ l }) => ({ l, P: practice(pi, l.id) }));
  const ready = run.find((r) => r.P.done), cur = ready || run[0];
  if (cur) {
    const { l, P } = cur, pills = `<div class="mg-h">${P.after.map(pill).join('')}${P.done ? '' : '<i class="mg-p next" title="Tu próxima partida">?</i>'}</div>`;
    const was = Number.isNaN(P.base) ? '' : ` Antes lo cumplías el ${pct(P.base)} de las veces.`;
    if (P.verdict === 'better') return card('Resultado de tu práctica', `Mejorado: ${esc(l.title.toLowerCase())}`, `${pills}<p>Lo has cumplido el <b class="up">${pct(P.rate)}</b> de las veces en ${PRACTICE} partidas.${was}</p><button class="btn primary" data-today="close:${l.id}">Darla por superada</button>`, 'td-ok');
    if (P.verdict === 'again') return card('Resultado de tu práctica', `Todavía no: ${esc(l.title.toLowerCase())}`, `${pills}<p>Lo has cumplido el <b class="dn">${pct(P.rate)}</b> de las veces en ${PRACTICE} partidas.${was} Repasa la lección y prueba otra ronda.</p><div class="btns"><button class="btn primary" data-today="again:${l.id}">Otras ${PRACTICE} partidas</button><button class="btn" data-today="open:${l.id}">Releer la lección</button></div>`);
    const last = P.after[P.after.length - 1];
    return card(`Practicando · ${P.after.length} de ${PRACTICE} partidas`, esc(l.title), `<p class="td-rule">${esc(checkOf(P.st.check).rule)}</p>${metaLine(P.st.check, pi)}${pills}
      <p class="dim">${last ? `En la última: ${esc(last.text)}.` : 'Juega tu próxima partida: se apunta sola.'}${was}</p>
      <div class="btns"><button class="btn" data-today="open:${l.id}">Releer la lección</button></div>`);
  }
  const r = recommend(pi);
  if (r) {
    const sep = r.habit ? ` Además, te pasa en el ${pct(r.habit.inL)} de tus derrotas y en el ${pct(r.habit.inW)} de tus victorias.` : '';
    return card('Tu lección de hoy', esc(r.l.title), `<p>Lo has fallado en <b>${Math.round(r.fail * r.n)} de tus últimas ${r.n}</b> partidas.${sep}</p><p class="dim">${esc(r.l.why)}</p><button class="btn primary" data-today="open:${r.l.id}">Empezar (2 min)</button>`);
  }
  if (!mine(pi).length && (!S.tl || S.tl.running)) return card('Un momento', 'Leyendo tus partidas…', '');
  return card('Hoy', 'Nada que se te escape de forma clara', '<p class="dim">No hay ningún fallo repetido con suficientes partidas medidas. Juega y vuelve, o repasa la lección que quieras de abajo.</p>');
}

function sideCards(pi) {
  const out = [];
  const last = mine(pi).sort((a, b) => b.start - a.start).map((m) => ({ m, r: gameResults(m, pi) })).find((g) => g.r && Object.keys(g.r).length);
  if (last) {
    const ids = Object.keys(last.r), ok = ids.filter((id) => last.r[id].ok).length, x = last.m.members.find((q) => q.pi === pi);
    out.push(`<section class="panel td-side"><small class="td-kick">Tu última partida · ${ago(last.m.start)}</small><div class="td-line">${cimg(x.p.championId, 'sm')}<span><b class="${last.m.win ? 'up' : 'dn'}">${last.m.win ? 'Victoria' : 'Derrota'}</b> · ${ok} de ${ids.length} metas cumplidas</span></div><button class="btn" data-match="${last.m.id}">Ver el análisis</button></section>`);
  }
  const rev = reviewCandidates().find((c) => !reviewState(c.m.id).done);
  if (rev) {
    const why = rev.reasons[0];
    out.push(`<section class="panel td-side"><small class="td-kick">Para repasar · ${ago(rev.m.start)}</small><p>Mira desde el <b>${mmss(Math.max(0, why.t - 45))}</b>: ${esc(why.text)}</p><button class="btn" data-match="${rev.m.id}">Analizar partida</button></section>`);
  }
  return out.length ? `<div class="grid g2">${out.join('')}</div>` : '';
}

function basicsCard() {
  const next = nextLesson();
  return next ? `<section class="panel td-side"><small class="td-kick">Fundamentos</small><p>Tu siguiente lección: <b>${esc(next.title)}</b>.</p><button class="btn" data-fu="open:${next.id}">Aprenderla</button></section>` : '';
}

function lessonList(pi) {
  const items = HABIT_LESSONS.filter((l) => checkFor(l, pi)).map((l) => {
    const st = lessonState(pi, l.id), lv = level(pi, l, st), run = st && st.startedAt && !st.passed;
    const pips = [1, 2, 3].map((k) => `<i class="${lv >= k ? 'on' : ''}"></i>`).join('');
    return `<button class="td-les ${run ? 'run' : lv >= 2 ? 'ok' : ''}" data-today="open:${l.id}"><b>${esc(l.title)}</b><span class="td-pips">${pips}</span><small>${LEVELS[lv]}${run ? ' · practicando' : ''}</small></button>`;
  }).join('');
  return `<section class="panel"><header><h3>Tus competencias</h3><span>Estudiada: aciertas · Aplicada: superas la práctica · Consolidada: la mantienes</span></header><div class="td-list">${items}</div></section>`;
}

export function todayView() {
  S.td ||= { open: null, ans: [] };
  const pi = S.me;
  if (pi == null || !S.profiles[pi]) return '<div class="empty big">Elige quién eres (arriba) para ver qué te toca hoy.</div>';
  if (S.td.rev) return `<div class="td">${sessionView(S.td.rev)}</div>`;
  const l = S.td.open && habitLesson(S.td.open);
  if (l) return `<div class="td">${lessonView(l, pi)}</div>`;
  return `<div class="td"><p class="hint">${esc(pname(pi))}, una sola cosa cada vez.</p>${mainCard(pi)}<div class="grid g2">${cardsPanel(pi, (id) => !!lessonState(pi, id))}${missionPanel(pi, () => missionPick(pi))}</div>${sideCards(pi)}${basicsCard()}${lessonList(pi)}</div>`;
}
