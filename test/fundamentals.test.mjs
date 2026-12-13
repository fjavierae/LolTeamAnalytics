import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

const env = await setup();
const { S } = env;
const { LEVELS, LESSONS, TEST } = await import('../renderer/js/fundamentals.js');
const F = await import('../renderer/js/fundview.js');
const L = await import('../renderer/js/learnloop.js');
const { checkOf } = await import('../renderer/js/matchgoals.js');

test('las 19 lecciones y el test están completos', () => {
  assert.equal(LESSONS.length, 19);
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, 19);
  for (const l of LESSONS) {
    assert.ok(LEVELS.some((x) => x.id === l.level) && l.idea && l.mistake && l.points.length >= 3, l.id);
    assert.equal(l.quiz.length, 2);
    if (l.check) assert.ok(checkOf(l.check), l.check);
  }
  for (const q of [...LESSONS.flatMap((l) => l.quiz), ...Object.values(TEST).flat()]) assert.equal(new Set(q.options).size, 3, q.q);
  for (const l of LEVELS) assert.equal(TEST[l.id].length, 5);
});

test('ruta: superar una lección avanza y sus preguntas entran en el repaso', () => {
  localStorage.clear();
  S.me = 0; S.fu = null;
  assert.equal(F.nextLesson().id, 'win');
  assert.ok(!L.deck(0).some((c) => c.id.startsWith('f|')));
  F.fundAction('open:win');
  F.fundAction('ans:0:1');
  assert.ok(F.fundView().includes('Piénsalo'));
  F.fundAction('ans:0:0'); F.fundAction('ans:1:0');
  assert.ok(F.fundView().includes('Lección superada'));
  assert.equal(F.nextLesson().id, 'gold');
  assert.equal(L.deck(0).filter((c) => c.id.startsWith('f|win|')).length, 2);
  for (const l of LESSONS) {
    F.fundAction('open:' + l.id);
    const html = F.fundView();
    assert.ok(html.includes(l.title) && !/undefined|NaN/.test(html), l.id);
    if (l.lane != null) assert.ok(html.includes('fu-lane'));
  }
});

test('test de nivel: coloca en el primer nivel sin 4 de 5', () => {
  localStorage.clear();
  S.me = 0; S.fu = null;
  F.fundAction('test');
  for (let k = 0; k < 15; k++) {
    assert.ok(F.fundView().includes(`${k + 1} de 15`));
    F.fundAction(k < 5 ? 't:0' : 't:1'); // base todo bien, lo demás mal
  }
  assert.deepEqual(F.fundState().test.score, { base: 5, mid: 0, adv: 0 });
  const html = F.fundView();
  assert.ok(html.includes('Empieza por intermedio') && html.includes('Lo que has fallado'));
  assert.equal(F.nextLesson().id, 'wave');
  F.fundAction('back');
  assert.ok(F.fundView().includes('Repetir el test'));
});
