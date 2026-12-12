import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, GAMES } from '../renderer/js/gymsim.js';

const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
const D = await import('../renderer/js/gymdata.js');
const seeded = (n = 7) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const run = (g, secs, each) => { for (let t = 0; t < secs && !g.done; t += 1 / 60) { if (each) each(g); g.step(1 / 60); } return g; };

test('entrenamiento: solo queda el Castigo, que termina en los diez niveles y no se supera sin tocar nada', () => {
  assert.deepEqual(Object.keys(GAMES), ['smite']);
  for (const level of [1, 5, 10]) {
    const g = run(createGame('smite', { level, rng: seeded(level + 3) }), 400);
    assert.ok(g.done, `nivel ${level}`);
    const r = g.result();
    assert.ok(Number.isFinite(r.score) && r.lines.length);
    assert.equal(r.pass, false);
  }
});

test('entrenamiento: castigar pronto pierde el objetivo y a tiempo lo roba', () => {
  const g = createGame('smite', { level: 1, rng: seeded() });
  run(g, 1.05);
  assert.deepEqual([g.obj.id, g.smite, g.max], ['herald', 1000, 11718]);
  g.hp = g.smite * 3; g.nextHit = 9; g.input({ type: 'key', key: 'd' });
  assert.equal(g.won, 0, 'demasiado pronto: no se roba');
  const h = createGame('smite', { level: 1, rng: seeded() });
  run(h, 1.05);
  h.hp = h.smite; h.nextHit = 9; h.step(1 / 60); h.input({ type: 'key', key: 'f' });
  assert.equal(h.won, 1);
});

test('entrenamiento: marcas, nivel propuesto, ranking compartido y rutina; las marcas de juegos quitados se ignoran', () => {
  assert.equal(D.nextLevel([], 'smite', 'Ana'), 3);
  D.addRun({ p: 'Ana', g: 'smite', lv: 4, score: 5, pass: false, t: 1 });
  D.addRun({ p: 'Ana', g: 'smite', lv: 3, score: 6, pass: true, t: 2 });
  assert.equal(D.addRun({ p: 'Ana', g: 'smite', lv: 2, score: 7, pass: true, t: 3 }).record, false);
  assert.equal(D.nextLevel(D.load().runs, 'smite', 'Ana'), 4);
  const code = D.shareCode('Ana');
  assert.equal(D.importCode(code, 'Ana').ok, false);
  store.clear();
  D.addRun({ p: 'Bea', g: 'smite', lv: 2, score: 6, pass: true, t: 5 });
  assert.deepEqual(D.importCode(`mirad: ${code}`, 'Bea'), { ok: true, name: 'Ana' });
  assert.deepEqual(D.ranking(D.load(), 'smite').map((r) => r.p), ['Ana', 'Bea']);
  assert.equal(D.importCode('PAGYM1:basura!!', 'Bea').ok, false);
  assert.deepEqual(D.routine({ role: 'JUNGLE' }).map((x) => x.g), ['smite']);
  store.set('lta_gym_v1', JSON.stringify({ runs: [{ p: 'Ana', g: 'dodge', lv: 4, score: 9, pass: true, t: 1 }, { p: 'Ana', g: 'smite', lv: 1, score: 6, pass: true, t: 2 }], friends: { Cai: { react: { lv: 1, score: 250, pass: true }, smite: { lv: 2, score: 6, pass: true } } } }));
  const l = D.load();
  assert.equal(l.runs.length, 1);
  assert.deepEqual(Object.keys(l.friends.Cai), ['smite']);
});

test('entrenamiento: modelos 3D de los objetivos por nombre de archivo', async () => {
  const M = await import('../renderer/js/gym3d.js');
  const E = M.matchElements(['siege_minion_-_chaos.glb', 'turrets_(3).glb', 'baron.glb', 'rift_herald.glb']);
  assert.deepEqual([E.baron, E.herald], ['baron.glb', 'rift_herald.glb']);
});
