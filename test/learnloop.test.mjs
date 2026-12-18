import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

const env = await setup();
const { S } = env;
const L = await import('../renderer/js/learnloop.js');
const T = await import('../renderer/js/today.js');
const { HABIT_LESSONS } = await import('../renderer/js/lessons.js');
const DAY = 864e5, NOW = new Date(2026, 11, 16, 12).getTime(); // miércoles

test('repaso: cinco al día, lo fallado vuelve mañana y lo acertado cada vez más tarde', () => {
  localStorage.clear();
  const first = L.session(0, NOW);
  assert.equal(first.length, L.DAILY);
  L.grade(0, first[0].id, true, NOW);
  L.grade(0, first[1].id, false, NOW);
  assert.equal(L.session(0, NOW).length, 3, 'quedan tres de las cinco de hoy');
  const next = L.session(0, NOW + DAY).map((c) => c.id);
  assert.ok(next.includes(first[0].id) && next.includes(first[1].id));
  L.grade(0, first[0].id, true, NOW + DAY);
  assert.ok(!L.session(0, NOW + 3 * DAY).some((c) => c.id === first[0].id), 'al segundo acierto espera tres días');
  assert.ok(L.session(0, NOW + 4 * DAY).some((c) => c.id === first[0].id));
  L.finishSession(0, NOW); L.finishSession(0, NOW); L.finishSession(0, NOW + DAY);
  assert.equal(L.reviewStreak(0, NOW + DAY), 2);
  assert.equal(L.reviewStreak(0, NOW + 4 * DAY), 0);
  const o = L.order('q|x|0', 3, NOW);
  assert.deepEqual([...o].sort(), [0, 1, 2]);
  assert.deepEqual(o, L.order('q|x|0', 3, NOW));
});

test('repaso desde la pantalla: cada tarjeta puntúa una vez y los momentos propios se enseñan antes de la respuesta', () => {
  localStorage.clear();
  const own = S.matches.filter((m) => m.members && m.tl && m.members.some((x) => x.pi === 0));
  own.forEach((m, k) => { m.start = Date.now() - (k + 1) * 3600000; });
  assert.ok(L.deck(0).some((c) => c.type === 'moment'), 'los datos demo deben dar algún momento');
  S.me = 0; S.td = null;
  assert.ok(T.todayView().includes('data-today="rev"'));
  T.todayAction('rev');
  let guard = 0;
  while (S.td.rev.queue[S.td.rev.i] && guard++ < 10) {
    const c = S.td.rev.queue[S.td.rev.i];
    let html = T.todayView();
    assert.ok(!/undefined|NaN|\bJ[1-9]\b/.test(html), html);
    if (c.type === 'moment') {
      assert.ok(html.includes('qué harías distinto') && !html.includes('Qué hacer:'));
      T.todayAction('show');
      assert.ok(T.todayView().includes('Qué hacer:'));
      T.todayAction('grade:1'); T.todayAction('grade:1');
    } else { T.todayAction(`pick:${c.q.ok}`); T.todayAction(`pick:${(c.q.ok + 1) % 3}`); }
    html = T.todayView();
    assert.ok(html.includes('data-today="next"'));
    T.todayAction('next');
  }
  assert.match(T.todayView(), /Has acertado <b>5<\/b> de 5/);
  assert.equal(L.reviewStreak(0), 1);
  T.todayAction('back');
  assert.ok(T.todayView().includes('Hecho por hoy'));
});

test('misión semanal fija hasta el lunes y nivel que sube al estudiar y aplicar', () => {
  localStorage.clear();
  const pick = () => ({ check: 'early10', lesson: 'early10' });
  const own = S.matches.filter((m) => m.members && m.tl && m.members.some((x) => x.pi === 0 && (!x.p.pos || x.p.pos === S.profiles[0].role)));
  own.forEach((m, k) => {
    m.start = k < 3 ? NOW - DAY + k : NOW - 30 * DAY - k;
    const pid = m.participants.indexOf(m.members.find((q) => q.pi === 0).p) + 1;
    m.tl.kills = m.tl.kills.filter((e) => e[2] !== pid);
  });
  const M = L.mission(0, pick, NOW);
  assert.deepEqual([M.n, M.ok, M.done], [3, 3, true]);
  assert.equal(L.mission(0, () => ({ check: 'cs10', lesson: 'cs10' }), NOW + DAY).check, 'early10');
  const next = L.mission(0, () => ({ check: 'cs10', lesson: 'cs10' }), NOW + 7 * DAY);
  assert.deepEqual([next.check, next.completed, next.n], ['cs10', 1, 0]);

  const l = HABIT_LESSONS.find((q) => q.id === 'early10');
  assert.equal(L.level(0, l, null), 0);
  assert.equal(L.level(0, l, { quizAt: 1 }), 1);
  assert.equal(L.level(0, l, { passed: true, passedAt: Date.now() * 2, check: 'early10' }), 2);
  assert.equal(L.level(0, l, { passed: true, passedAt: 1, check: 'early10' }), own.length >= 10 ? 3 : 2);
  S.me = 0; S.td = null;
  T.todayAction('open:early10'); l.quiz.forEach((q, k) => T.todayAction(`ans:${k}:${q.ok}`));
  assert.ok(T.lessonState(0, 'early10').quizAt);
});

test('una situación de Fundamentos fallada a la primera vuelve al repaso mañana y no antes', async () => {
  localStorage.clear();
  const F = await import('../renderer/js/fundview.js');
  S.me = 0; S.fu = null; S.td = null;
  F.fundAction('open:recall');
  F.fundAction('ans:1:0'); // acertada a la primera: no vuelve
  F.fundAction('ans:0:1'); // fallada: vuelve
  F.fundAction('ans:0:0');
  const now = Date.now();
  assert.ok(!L.session(0, now).some((c) => c.type === 'case'));
  const card = L.session(0, now + DAY).find((c) => c.type === 'case');
  assert.equal(card.id, 'c|recall|0');
  S.td = { open: null, ans: [], rev: { queue: [{ ...card }], i: 0, ok: 0, pick: null, shown: false } };
  let html = T.todayView();
  assert.ok(html.includes('Situación de Fundamentos') && !/undefined|NaN/.test(html));
  T.todayAction('pick:1');
  html = T.todayView();
  assert.ok(html.includes('La mejor:') && html.includes('data-today="next"'));
  S.td = null;
});
