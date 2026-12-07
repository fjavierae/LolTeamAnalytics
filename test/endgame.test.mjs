import test from 'node:test';
import assert from 'node:assert/strict';

const kill = (t, rel, label = 'x') => ({ type: 'kill', rel, t, label });

test('qué harías aquí: primero las muertes que costaron un objetivo, sin momentos pegados', async () => {
  const { pickMoments } = await import('../renderer/js/whatif.js');
  const rec = { g0: 10, durationSec: 1800, markers: [kill(20, 'death'), kill(300, 'death'), kill(320, 'death'), kill(600, 'death'), kill(700, 'kill'), kill(900, 'death'), kill(1100, 'death'), kill(1300, 'death'), kill(1500, 'death', 'Yone te mata'), { type: 'baron', good: false, t: 1540, label: 'El rival toma el barón' }, { type: 'dragon', good: true, t: 400, label: 'Tomáis el dragón' }] };
  const out = pickMoments(rec);
  assert.equal(out.length, 5);
  assert.ok(out.some((x) => x.what.includes('Yone te mata') && x.what.includes('barón')), 'la muerte cara entra aunque sea la última');
  assert.ok(!out.some((x) => x.t === 20), 'antes de los primeros 30 s de vídeo no');
  for (let i = 1; i < out.length; i++) assert.ok(out[i].t - out[i - 1].t >= 60);
  for (const x of out) assert.ok(x.from < x.stop && x.stop < x.vt && x.vt < x.until, 'el vídeo se para antes de lo que pasa');
});

test('qué harías aquí: rivales visibles en el minimapa justo antes', async () => {
  const { enemiesSeen } = await import('../renderer/js/whatif.js');
  const m = { us: 100, participants: Array.from({ length: 10 }, (_, i) => ({ teamId: i < 5 ? 100 : 200 })) };
  const at = (seen) => Array.from({ length: 10 }, (_, i) => (seen.includes(i) ? [1, 1, 90] : null));
  const an = { samples: [[100, at([5, 6, 7, 0])], [120, at([8])]] };
  assert.equal(enemiesSeen(an, m, 105), 3);
  assert.equal(enemiesSeen(an, m, 125), 1);
  assert.equal(enemiesSeen(null, m, 125), null);
});

test('fin de partida: un remake o una prueba no abren la pantalla', async () => {
  const { worthShowing, recSummary } = await import('../renderer/js/endgame.js');
  assert.equal(worthShowing({ durationSec: 200 }), false);
  assert.equal(worthShowing({ durationSec: 2000, test: true }), false);
  assert.equal(worthShowing({ durationSec: 2000 }), true);
  assert.deepEqual(recSummary({ result: 'Lose', markers: [kill(1, 'kill'), kill(2, 'death'), kill(3, 'death'), kill(4, 'assist'), kill(5, '')] }), { k: 1, d: 2, a: 1, win: false });
});
