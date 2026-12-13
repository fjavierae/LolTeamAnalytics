import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { seat } = createRequire(import.meta.url)('../src/lineup.js');
const five = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'].map((role, i) => ({ role, gameName: `Titular${i}`, tagLine: 'EUW' }));
const bench = [{ gameName: 'Suplente', tagLine: 'EUW' }];

test('banquillo: el suplente ocupa el puesto elegido con esa posición', () => {
  const r = seat(five, bench, ['', '', 'suplente#euw']);
  assert.deepEqual([r[2].gameName, r[2].role, r[2].sub], ['Suplente', 'MIDDLE', true]);
  assert.deepEqual(r.filter((p) => p.sub).length, 1);
  assert.equal(r[0], five[0]);
});

test('banquillo: sin alineación o con un suplente que ya no está juegan los titulares, y nadie ocupa dos puestos', () => {
  assert.deepEqual(seat(five, bench, undefined), five);
  assert.deepEqual(seat(five, [], ['suplente#euw']), five);
  const r = seat(five, bench, ['suplente#euw', 'suplente#euw']);
  assert.equal(r[0].gameName, 'Suplente');
  assert.equal(r[1], five[1]);
});
