import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { markKeys, makeMark } = createRequire(import.meta.url)('../src/recordings.js');

test('los atajos son únicos y cubren las cinco posiciones', () => {
  const k = markKeys();
  assert.equal(new Set(k.map((x) => x.accel)).size, k.length);
  assert.equal(k.filter((x) => x.kind === 'flash').length, 5);
  assert.equal(k.filter((x) => x.kind === 'spell').length, 5);
  assert.ok(k.some((x) => x.kind === 'review'));
});

test('la marca guarda la hora y la posición, nunca nombres', () => {
  const m = makeMark('flash', 'MIDDLE', 754.3);
  assert.deepEqual({ type: m.type, spell: m.spell, foe: m.foe, t: m.t }, { type: 'spell', spell: 'flash', foe: 'MIDDLE', t: 754.3 });
  assert.match(m.label, /Flash del rival \(mid\)/);
  assert.equal(makeMark('flash', 'NADA', 1), null);
  assert.equal(makeMark('review', '', 5).type, 'review');
});
