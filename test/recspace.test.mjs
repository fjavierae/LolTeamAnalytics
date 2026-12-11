import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { planPrune } = createRequire(import.meta.url)('../src/recordings.js');

const GB = 1e9, DAY = 864e5, NOW = Date.UTC(2026, 11, 10);
const rec = (id, daysAgo, gb, extra = {}) => ({ id, startedAt: NOW - daysAgo * DAY, size: gb * GB, notes: [], ...extra });

test('al pasar el espacio máximo se borran primero las más antiguas', () => {
  const list = [rec('a', 1, 4), rec('b', 5, 4), rec('c', 9, 4), rec('d', 20, 4)];
  const p = planPrune(list, { maxBytes: 10 * GB, now: NOW });
  assert.deepEqual(p.drop.map((r) => r.id).sort(), ['c', 'd']);
  assert.equal(p.over, 0);
});

test('no se borra lo marcado, lo que tiene notas ni la última grabada', () => {
  const list = [rec('nueva', 0, 6), rec('fija', 30, 6, { keep: true }), rec('notas', 20, 6, { notes: [{ id: 'n' }] }), rec('vieja', 40, 6)];
  const p = planPrune(list, { maxBytes: 5 * GB, now: NOW });
  assert.deepEqual(p.drop.map((r) => r.id), ['vieja']);
  assert.ok(p.over > 0, 'avisa de que sigue pasándose por lo que no se puede borrar');
});

test('días y espacio se suman, y sin límites no se borra nada', () => {
  const list = [rec('a', 1, 1), rec('b', 10, 1), rec('c', 50, 1)];
  assert.deepEqual(planPrune(list, { days: 30, now: NOW }).drop.map((r) => r.id), ['c']);
  assert.deepEqual(planPrune(list, { days: 30, maxBytes: 1 * GB, now: NOW }).drop.map((r) => r.id).sort(), ['b', 'c']);
  assert.equal(planPrune(list, { now: NOW }).drop.length, 0);
});
