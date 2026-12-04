import test from 'node:test';
import assert from 'node:assert';

globalThis.window = globalThis.window || { api: {} };
const { activeWards, guessWard, travelTime, softcap, pathLen } = await import('../renderer/js/board.js');

const R = { id: 'x', frames: [[0, [[0, 0]]], [60, [[600, 0]]], [120, [[600, 600]]]], m: { us: 100, participants: [{ teamId: 100, championId: 1 }], tl: { kills: [[90, 2, 1, 0, 5000, 5000]] } } };

test('mapa: posición estimada de una ward entre fotogramas y muertes', () => {
  assert.deepEqual(guessWard(R, 30, 1).p, [300, 0]);
  assert.deepEqual(guessWard(R, 90, 1).p, [5000, 5000]); // su muerte da la posición exacta
});

test('mapa: wards activas con caducidad, límite por jugador y posición fijada', () => {
  const w = { ...R, wards: [[1, 1, 'YELLOW_TRINKET'], [100, 1, 'SIGHT_WARD'], [101, 1, 'SIGHT_WARD'], [102, 1, 'SIGHT_WARD'], [103, 1, 'SIGHT_WARD'], [104, 1, 'CONTROL_WARD'], [105, 1, 'CONTROL_WARD'], [106, 1, 'UNDEFINED']] };
  const a = activeWards(w, 130, {});
  assert.equal(a.filter((q) => q.type !== 'CONTROL_WARD').length, 3);
  assert.equal(a.filter((q) => q.type === 'CONTROL_WARD').length, 1);
  assert.ok(a.every((q) => !q.sure));
  const f = activeWards(w, 130, { x: { '103:1': [10, 20] } }).find((q) => q.key === '103:1');
  assert.ok(f.sure); assert.deepEqual(f.p, [10, 20]);
});

test('mapa: tiempo de viaje y tope blando de velocidad', () => {
  assert.ok(Math.abs(travelTime(3350, { base: 335, boots: 0, pct: 0, slow: 0, home: 'none' }) - 10) < 0.05);
  assert.equal(softcap(500), 480);
  assert.ok(travelTime(3350, { base: 335, boots: 45, pct: 0, slow: 0, home: 'none' }) < 10);
  assert.equal(pathLen([[0, 0], [3, 4], [3, 8]]), 9);
});
