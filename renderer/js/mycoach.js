// Coach: tu plan individual, en un solo hilo. Dónde fallas → qué hacer ahora → si funciona.
// Todo sale del mismo motor que «Hoy» (lecciones de hábito medidas partida a partida), sin objetivos paralelos.
import { S, esc, pct, coachImg, ROLE_NAME } from './core.js';
import { HABIT_LESSONS, habitLesson } from './lessons.js';
import { checkOf } from './matchgoals.js';
import { checkFor, lessonState, mine, measured, okRate, active, recommend, practice, mainCard, lessonView, PRACTICE } from './today.js';
import { level, LEVELS, cardsPanel, sessionView } from './learnloop.js';
import { reviewMine, splitPanel } from './solo.js';
import { plan as goalsView } from './plan.js';

export const TABS = [['plan', 'Mi plan'], ['games', 'Mis partidas'], ['goals', 'Objetivos y rutina']];

// una fila por competencia que se mide en tu puesto: cuánto la cumples en tus últimas 20 partidas, de la más floja a la más sólida
export function standing(pi) {
  const all = mine(pi).sort((a, b) => b.start - a.start);
  const key = (x) => (Number.isNaN(x.rate) ? 2 : x.rate);
  return HABIT_LESSONS.map((l) => {
    const check = checkFor(l, pi);
    if (!check) return null;
    const st = lessonState(pi, l.id), g = measured(all, pi, check, 20);
    return { l, check, st, n: g.length, rate: g.length >= 4 ? okRate(g) : NaN, lv: level(pi, l, st), run: !!(st && st.startedAt && !st.passed), passed: !!(st && st.passed) };
  }).filter(Boolean).sort((a, b) => key(a) - key(b));
}

// en qué punto del camino estás: 1 aprenderlo · 2 practicarlo · 3 comprobar si ha funcionado
export function focus(pi) {
  const run = active(pi).map(({ l }) => ({ l, P: practice(pi, l.id) }));
  const cur = run.find((r) => r.P.done) || run[0];
  if (cur) return { l: cur.l, step: cur.P.done ? 3 : 2, P: cur.P };
  const r = recommend(pi);
  return r ? { l: r.l, step: 1, r } : null;
}

const STEPS = [['Aprenderlo', '2 minutos'], ['Practicarlo', `${PRACTICE} partidas`], ['Comprobar', '¿ha funcionado?']];
const stepper = (n) => `<ol class="cp-steps">${STEPS.map(([t, s], i) => `<li class="${i + 1 < n ? 'done' : i + 1 === n ? 'on' : ''}"><i><b>${i + 1 < n ? '✓' : i + 1}</b></i><span>${t}</span><small>${s}</small></li>`).join('')}</ol>`;

function say(pi, f, rows) {
  const has = rows.some((x) => !Number.isNaN(x.rate));
  if (f) {
    const t = esc(f.l.title);
    if (f.step === 1) return ['talk', `Tu punto más flojo ahora es <b>${t}</b>: lo has fallado en <b>${Math.round(f.r.fail * f.r.n)} de tus últimas ${f.r.n}</b> partidas. Empecemos por ahí; lo demás puede esperar.`];
    if (f.step === 2) return ['think', `Estás practicando <b>${t}</b>: <b>${f.P.after.length} de ${PRACTICE}</b> partidas. Juega con eso en la cabeza; se apunta sola.`];
    return f.P.verdict === 'better' ? ['hype', `¡Ha funcionado! <b>${t}</b> mejora en tus ${PRACTICE} partidas. Dala por superada y pasamos a lo siguiente.`] : ['think', `Todavía no: <b>${t}</b> no ha mejorado lo bastante. Repasa la lección y probamos otra ronda.`];
  }
  return has ? ['laugh', 'No veo ningún fallo repetido en tus últimas partidas. Sigue jugando; si aparece uno, será tu siguiente paso.'] : ['think', `Aún no tengo suficientes partidas tuyas medidas como ${esc(ROLE_NAME[S.profiles[pi].role])}. Juega unas cuantas y aquí aparecerá tu plan.`];
}

const state = (x) => (x.run ? 'practicando' : x.passed ? LEVELS[x.lv].toLowerCase() : x.st ? 'estudiada' : 'sin empezar');
const row = (x) => {
  const p = Number.isNaN(x.rate) ? null : Math.round(x.rate * 100), col = p == null ? '' : p >= 70 ? 'ok' : p >= 50 ? 'mid' : 'bad';
  return `<button class="cp-row ${x.run ? 'run' : ''}" data-today="open:${x.l.id}"><b>${esc(x.l.title)}</b>
    <span class="cp-bar ${col}"><i style="width:${p == null ? 0 : p}%"></i></span>
    <em>${p == null ? '—' : `${p} %`}</em><small>${p == null ? `${x.n} partidas medidas` : state(x)}</small></button>`;
};

function planTab(pi) {
  const rows = standing(pi), f = focus(pi), [mood, text] = say(pi, f, rows);
  const next = rows.filter((x) => (!f || x.l.id !== f.l.id) && !x.passed && !x.run && x.rate < 0.7).slice(0, 2);
  const studied = (id) => !!lessonState(pi, id);
  return `<section class="stage mini"><div class="st-fig"><img src="${coachImg(mood)}" alt="Coach"></div><div class="st-main"><div class="bubble big">${text}</div></div></section>
    <h3 class="cp-h"><b>1</b> Lo que toca ahora</h3>
    ${f ? stepper(f.step) : ''}${mainCard(pi)}
    ${next.length ? `<p class="cp-next"><b>Después:</b> ${next.map((x) => `${esc(x.l.title)} (${Math.round(x.rate * 100)} %)`).join(' · ')}</p>` : ''}
    <h3 class="cp-h"><b>2</b> Cómo vas en cada cosa <small>cuánto la cumples en tus últimas 20 partidas</small></h3>
    <div class="cp-rows">${rows.map(row).join('') || '<div class="empty sm">Todavía no hay partidas medidas.</div>'}</div>
    <h3 class="cp-h"><b>3</b> Para no olvidarlo</h3>
    ${cardsPanel(pi, studied)}`;
}

export function coachView() {
  const pi = S.me;
  if (pi == null || !S.profiles[pi]) return '<div class="empty big">Elige quién eres para ver tu plan.</div><div class="btns"><button class="btn primary" data-act="session">Elegir quién eres</button></div>';
  S.td ||= { open: null, ans: [] };
  if (S.td.rev) return `<div class="td cp">${sessionView(S.td.rev)}</div>`;
  const l = S.td.open && habitLesson(S.td.open);
  if (l) return `<div class="td cp">${lessonView(l, pi)}</div>`;
  const tab = TABS.some((t) => t[0] === S.ct) ? S.ct : 'plan';
  const tabs = `<div class="cp-tabs">${TABS.map(([k, t]) => `<button class="${k === tab ? 'on' : ''}" data-act="coach-tab:${k}">${t}</button>`).join('')}</div>`;
  const body = tab === 'games' ? `${reviewMine(pi)}${splitPanel(pi)}` : tab === 'goals' ? goalsView(true) : planTab(pi);
  return `<div class="td cp">${tabs}${body}</div>`;
}
