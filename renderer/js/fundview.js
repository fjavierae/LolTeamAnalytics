// Pantalla «Fundamentos»: ruta en tres niveles, lecciones con dos preguntas y un test que dice por dónde empezar.
import { S, esc, pct } from './core.js';
import { LEVELS, LESSONS, TEST, lessonById } from './fundamentals.js';
import { order } from './learnloop.js';
import { gameResults, appliesTo, checkOf, goalText } from './matchgoals.js';
import { lessonForCheck } from './lessons.js';

const KEY = 'fund_v1';
const loadAll = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const who = () => (S.me != null ? S.me : 'x');
export const fundState = () => ({ passed: {}, test: null, ...(loadAll()[who()] || {}) });
const saveState = (v) => { const d = loadAll(); d[who()] = v; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin guardar */ } };

// por dónde empezar: el primer nivel en el que el test no llega a 4 de 5
export function startLevel(test) {
  if (!test) return 'base';
  const l = LEVELS.find((x) => (test.score[x.id] || 0) < 4);
  return l ? l.id : 'adv';
}
// la siguiente lección sin superar, empezando por el nivel que marcó el test
export function nextLesson(st = fundState()) {
  const from = LEVELS.findIndex((l) => l.id === startLevel(st.test));
  const ids = [...LEVELS.slice(from), ...LEVELS.slice(0, from)].map((l) => l.id);
  for (const id of ids) { const l = LESSONS.find((x) => x.level === id && !st.passed[x.id]); if (l) return l; }
  return null;
}

const testList = () => LEVELS.flatMap((l) => TEST[l.id].map((q, k) => ({ q, level: l.id, id: `t|${l.id}|${k}` })));

// botones de la pantalla (data-fu="accion:…")
export function fundAction(a) {
  const [kind, x, y] = a.split(':');
  S.fu ||= { open: null, ans: [], test: null };
  if (kind === 'open') S.fu = { open: x, ans: [], test: null };
  else if (kind === 'back') S.fu = { open: null, ans: [], test: null };
  else if (kind === 'ans') {
    S.fu.ans[+x] = +y;
    const l = lessonById(S.fu.open), st = fundState();
    if (l && !st.passed[l.id] && l.quiz.every((q, k) => S.fu.ans[k] === q.ok)) saveState({ ...st, passed: { ...st.passed, [l.id]: Date.now() } });
  } else if (kind === 'test') S.fu = { open: null, ans: [], test: { i: 0, picks: [] } };
  else if (kind === 't' && S.fu.test) {
    const T = S.fu.test, list = testList();
    T.picks[T.i] = +x; T.i++;
    if (T.i < list.length) return;
    const score = Object.fromEntries(LEVELS.map((l) => [l.id, list.filter((c, k) => c.level === l.id && T.picks[k] === c.q.ok).length]));
    saveState({ ...fundState(), test: { at: Date.now(), score } });
  }
}

const options = (id, q, chosen, act, reveal) => `<div class="td-opts">${order(id, q.options.length).map((j) => `<button class="${reveal && chosen === j ? (j === q.ok ? 'ok' : 'no') : ''}" data-fu="${act}:${j}">${esc(q.options[j])}</button>`).join('')}</div>`;

// esquema de la línea: tu torre a la izquierda, la suya a la derecha y la oleada donde toca
function laneSvg(pos) {
  const x = 40 + (pos / 100) * 420;
  const dots = (dx, cls) => [-16, 0, 16].map((dy) => `<circle cx="${x + dx}" cy="${45 + dy}" r="6" class="${cls}"/>`).join('');
  return `<svg class="fu-lane" viewBox="0 0 500 90" role="img" aria-label="Esquema de la línea con la oleada"><line x1="40" y1="45" x2="460" y2="45"/>
    <rect x="22" y="30" width="18" height="30" class="ours"/><rect x="460" y="30" width="18" height="30" class="theirs"/>${dots(-9, 'ours')}${dots(9, 'theirs')}
    <text x="31" y="80">Tu torre</text><text x="469" y="80">Su torre</text></svg>`;
}

// tu dato real, cuando la idea se puede medir
function yourData(l, pi) {
  if (!l.check || pi == null || !S.profiles[pi] || !appliesTo(checkOf(l.check), S.profiles[pi].role)) return '';
  const list = [];
  for (const m of S.matches.filter((q) => q.members && q.tl).sort((a, b) => b.start - a.start)) {
    const r = gameResults(m, pi);
    if (r && r[l.check]) list.push(r[l.check].ok);
    if (list.length >= 20) break;
  }
  if (list.length < 4) return '';
  const h = lessonForCheck(l.check), meta = goalText(l.check, S.profiles[pi].role);
  return `<div class="fu-you"><small>En tus partidas</small><p>Lo has cumplido el <b>${pct(list.filter(Boolean).length / list.length)}</b> de las últimas ${list.length}.${meta ? ` Meta: ${esc(meta)}.` : ''}</p>${h ? `<button class="btn" data-today="open:${h.id}">Practicarlo en partidas</button>` : ''}</div>`;
}

function lessonView(l) {
  const st = fundState(), ans = S.fu.ans, level = LEVELS.find((x) => x.id === l.level), peers = LESSONS.filter((x) => x.level === l.level);
  const quiz = l.quiz.map((q, k) => {
    const a = ans[k], done = a != null;
    return `<div class="td-q"><b>${k + 1}. ${esc(q.q)}</b>${options(`f|${l.id}|${k}`, q, a, `ans:${k}`, done)}${done ? `<p class="${a === q.ok ? 'up' : 'dn'}">${a === q.ok ? `Correcto. ${esc(q.explain)}` : 'No es la mejor. Piénsalo y prueba otra.'}</p>` : ''}</div>`;
  }).join('');
  const next = nextLesson(st);
  const foot = st.passed[l.id]
    ? `<p class="up"><b>Lección superada.</b></p><div class="btns">${next ? `<button class="btn primary" data-fu="open:${next.id}">Siguiente: ${esc(next.title)}</button>` : ''}<button class="btn" data-fu="back">Ver la ruta</button></div>`
    : '<p class="dim">Acierta las dos preguntas para superarla.</p><div class="btns"><button class="btn" data-fu="back">← Ver la ruta</button></div>';
  return `<section class="panel td-main"><small class="td-kick">${level.name} · ${peers.indexOf(l) + 1} de ${peers.length}</small><h2>${esc(l.title)}</h2><p class="fu-idea">${esc(l.idea)}</p>
    ${l.lane != null ? laneSvg(l.lane) : ''}<ul>${l.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul><p class="td-bad"><b>El error típico:</b> ${esc(l.mistake)}</p>
    ${yourData(l, S.me)}${['wave', 'push', 'freeze', 'objprep', 'cross'].includes(l.id) ? '<div class="btns"><button class="btn" data-view="decide">Practicarlo con momentos de tus partidas</button></div>' : ''}<h4>Compruébalo</h4>${quiz}${foot}</section>`;
}

function testView() {
  const T = S.fu.test, list = testList(), c = list[T.i];
  if (c) return `<section class="panel td-main"><small class="td-kick">Test de nivel · ${T.i + 1} de ${list.length}</small><div class="td-q"><b>${esc(c.q.q)}</b>${options(c.id, c.q, null, 't', false)}</div><p class="dim">Contesta lo que harías. Las respuestas se ven al final.</p><div class="btns"><button class="btn" data-fu="back">Salir</button></div></section>`;
  const st = fundState(), start = LEVELS.find((l) => l.id === startLevel(st.test)), next = nextLesson(st);
  const scores = LEVELS.map((l) => `<div><small>${l.name}</small><b class="${st.test.score[l.id] >= 4 ? 'up' : 'dn'}">${st.test.score[l.id]} / 5</b></div>`).join('');
  const wrong = list.filter((x, k) => T.picks[k] !== x.q.ok).map((x) => `<li><b>${esc(x.q.q)}</b><br>${esc(x.q.options[x.q.ok])}. <span class="dim">${esc(x.q.explain)}</span></li>`).join('');
  return `<section class="panel td-main"><small class="td-kick">Resultado del test</small><h2>Empieza por ${start.name.toLowerCase()}</h2><div class="fu-score">${scores}</div>
    ${wrong ? `<h4>Lo que has fallado</h4><ul class="fu-wrong">${wrong}</ul>` : '<p>No has fallado ninguna.</p>'}
    <div class="btns">${next ? `<button class="btn primary" data-fu="open:${next.id}">Ir a «${esc(next.title)}»</button>` : ''}<button class="btn" data-fu="back">Ver la ruta</button></div></section>`;
}

export function fundView() {
  S.fu ||= { open: null, ans: [], test: null };
  if (S.fu.test) return `<div class="td">${testView()}</div>`;
  const l = S.fu.open && lessonById(S.fu.open);
  if (l) return `<div class="td">${lessonView(l)}</div>`;
  const st = fundState(), next = nextLesson(st), done = LESSONS.filter((x) => st.passed[x.id]).length;
  const top = `<section class="panel td-main"><small class="td-kick">Tu ruta · ${done} de ${LESSONS.length} lecciones</small>
    <div class="fu-bar"><i style="width:${(done / LESSONS.length) * 100}%"></i></div>
    ${next ? `<h2>${esc(next.title)}</h2><p>${esc(next.idea)}</p>` : '<h2>Ruta completada</h2><p>Has superado las tres etapas. Las preguntas seguirán saliendo en tu repaso diario.</p>'}
    <div class="btns">${next ? `<button class="btn primary" data-fu="open:${next.id}">${done ? 'Seguir' : 'Empezar'}</button>` : ''}<button class="btn" data-fu="test">${st.test ? 'Repetir el test de nivel' : 'Hacer el test de nivel (15 preguntas)'}</button></div></section>`;
  const levels = LEVELS.map((lv) => {
    const ls = LESSONS.filter((x) => x.level === lv.id), n = ls.filter((x) => st.passed[x.id]).length;
    const items = ls.map((x) => `<button class="td-les ${st.passed[x.id] ? 'ok' : next && next.id === x.id ? 'run' : ''}" data-fu="open:${x.id}"><b>${esc(x.title)}</b><small>${st.passed[x.id] ? '✔ Superada' : next && next.id === x.id ? 'Siguiente' : 'Pendiente'}</small></button>`).join('');
    return `<section class="panel"><header><h3>${lv.name}</h3><span>${n} de ${ls.length}${st.test ? ` · test ${st.test.score[lv.id]}/5` : ''}</span></header><p class="hint" style="margin-top:0">${lv.about}</p><div class="td-list">${items}</div></section>`;
  }).join('');
  return `<div class="td">${top}${levels}</div>`;
}
