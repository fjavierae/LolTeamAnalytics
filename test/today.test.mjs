import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

const env = await setup();
const { S } = env;
const { HABIT_LESSONS, lessonForCheck } = await import('../renderer/js/lessons.js');
const MG = await import('../renderer/js/matchgoals.js');
const T = await import('../renderer/js/today.js');

test('las seis lecciones están completas y apuntan a comprobaciones que existen', () => {
  assert.equal(HABIT_LESSONS.length, 6);
  for (const l of HABIT_LESSONS) {
    assert.ok(l.checks.every((c) => MG.checkOf(c)), l.id);
    assert.equal(l.quiz.length, 2);
    for (const q of l.quiz) assert.ok(q.options.length === 3 && q.options[q.ok] && q.explain);
  }
  assert.equal(lessonForCheck('wards').id, 'vision');
  assert.equal(lessonForCheck('kp'), null);
});

test('el ciclo: lección, preguntas, diez partidas y veredicto', () => {
  localStorage.clear();
  S.me = 0; S.party = [0, 1, 2, 3, 4]; S.td = null;
  const l = HABIT_LESSONS.find((q) => q.id === 'early10');
  const mine = S.matches.filter((m) => m.members && m.tl && m.members.some((x) => x.pi === 0 && (!x.p.pos || x.p.pos === S.profiles[0].role))).sort((a, b) => a.start - b.start);
  assert.ok(mine.length >= 16);
  // muere pronto en todas las de antes y en ninguna de las diez últimas
  mine.forEach((m, k) => {
    const x = m.members.find((q) => q.pi === 0), pid = m.participants.indexOf(x.p) + 1;
    m.tl.kills = m.tl.kills.filter((e) => e[2] !== pid);
    if (k < mine.length - 10) for (let j = 0; j < 4; j++) m.tl.kills.push([200 + j, 1, pid, 0, 1, 1]);
  });
  T.todayAction('open:early10');
  let html = T.todayView();
  assert.ok(html.includes(l.title) && html.includes('Acierta las dos preguntas') && !html.includes('data-today="start:'));
  l.quiz.forEach((q, k) => T.todayAction(`ans:${k}:${q.ok}`));
  assert.ok(T.todayView().includes('data-today="start:early10"'));
  const start = mine[mine.length - 11].start;
  assert.equal(T.startPractice(0, 'early10', start), true);
  assert.ok(MG.chosen(0).ids.includes('early10'), 'queda como objetivo en Mi plan');
  const P = T.practice(0, 'early10');
  assert.deepEqual([P.after.length, P.done, P.verdict, P.rate], [10, true, 'better', 1]);
  S.td = null;
  html = T.todayView();
  assert.ok(html.includes('Mejorado') && !/undefined|NaN/.test(html));
  T.todayAction('close:early10');
  assert.equal(T.lessonState(0, 'early10').passed, true);
  assert.ok(!T.recommend(0) || T.recommend(0).l.id !== 'early10');
  assert.ok(!/undefined|NaN/.test(T.todayView()));
  // recién empezada: sin partidas posteriores no hay veredicto
  T.startPractice(0, 'objDeath', Date.now() + 1000);
  assert.deepEqual([T.practice(0, 'objDeath').after.length, T.practice(0, 'objDeath').verdict], [0, null]);
  assert.ok(T.todayView().includes('0 de 10'));
  S.me = null;
  assert.ok(T.todayView().includes('Elige quién eres'));
});
