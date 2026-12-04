import test from 'node:test';
import assert from 'node:assert';

globalThis.window = globalThis.window || { api: {} };
const { cdList, weakWindow, matchups } = await import('../renderer/js/cooldowns.js');
const { S } = await import('../renderer/js/core.js');

test('enfriamientos: lectura de rangos y ventana del rival', () => {
  assert.deepEqual(cdList('16/14/12'), [16, 14, 12]);
  assert.deepEqual(cdList('0'), []);
  const w = weakWindow({ spells: [{ key: 'Q', name: 'a', cooldown: '8' }, { key: 'W', name: 'b', cooldown: '18/16' }, { key: 'E', name: 'c', cooldown: '12' }, { name: 'R', cooldown: '120/100/80' }] });
  assert.equal(w.basic.key, 'W');
  assert.deepEqual(w.ult.list, [120, 100, 80]);
});

test('enfriamientos: top 1 contra 1 y la bot siempre dúo contra dúo', () => {
  S.profiles = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'].map((role, i) => ({ role, gameName: 'p' + i }));
  S.draft = null;
  const m = matchups([1, null, null, 4, 5], [11, null, null, 14, 15], 4);
  assert.equal(m[0].duo, true); // la tuya primero
  assert.deepEqual(m[0].a, [4, 5]); assert.deepEqual(m[0].b, [14, 15]);
  assert.equal(m.filter((x) => !x.duo).length, 1);
  assert.ok(m.every((x) => x.duo || x.r < 3));
});
