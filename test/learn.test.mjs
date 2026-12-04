import test from 'node:test';
import assert from 'node:assert';

globalThis.window = globalThis.window || { api: {} };
const { EXAMPLES, WHY, relations } = await import('../renderer/js/learnex.js');
const { MATRIX, LESSONS } = await import('../renderer/js/learn.js');

test('aprender: cada composición tiene draft de ejemplo y cada relación su porqué, sin contradicciones', () => {
  for (const l of LESSONS) {
    assert.equal((EXAMPLES[l.id] || []).length, 5, l.id);
    const r = relations(l.id, MATRIX);
    assert.ok(!r.wins.some((x) => r.loses.includes(x)), `${l.id} gana y pierde contra lo mismo`);
    for (const x of r.wins) assert.ok(WHY[`${l.id}>${x}`], `${l.id}>${x}`);
    for (const x of r.loses) assert.ok(WHY[`${x}>${l.id}`], `${x}>${l.id}`);
  }
});
