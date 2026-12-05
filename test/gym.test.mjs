import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, GAMES, MINION, turretAd, waveOf, champKit } from '../renderer/js/gymsim.js';

const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
const D = await import('../renderer/js/gymdata.js');
const seeded = (n = 7) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const run = (g, secs, each) => { for (let t = 0; t < secs && !g.done; t += 1 / 60) { if (each) each(g); g.step(1 / 60); } return g; };

test('entrenamiento: todos los juegos terminan en los diez niveles y dan resultado', () => {
  for (const id of Object.keys(GAMES)) for (const level of [1, 5, 10]) {
    const g = run(createGame(id, { level, rng: seeded(level + 3) }), 200, id === 'react' ? (s) => { if (s.state === 'go' && s.since > 0.2) s.input({ type: 'key' }); } : null);
    assert.ok(g.done, `${id} ${level}`);
    const r = g.result();
    assert.ok(Number.isFinite(r.score) && r.lines.length, id);
    if (id !== 'react') assert.equal(r.pass, false, `${id} sin tocar nada no se supera`);
  }
});

test('entrenamiento: moverse cancela el básico y rematar cuenta como súbdito', () => {
  const g = createGame('lasthit', { level: 1, rng: seeded() });
  run(g, 1);
  const m = g.minions[0]; Object.assign(m, { x: g.me.x + 200, y: g.me.y, hp: 10, cd: 99 }); g.minions = [m]; g.allies = []; g.queue = [];
  g.input({ type: 'move', x: m.x, y: m.y });
  g.step(1 / 60);
  assert.ok(g.atk.wind > 0);
  g.input({ type: 'move', x: 100, y: 100 });
  assert.equal(g.atk.cancelled, 1);
  g.input({ type: 'move', x: m.x, y: m.y });
  run(g, 1.5);
  assert.equal(g.cs, 1);
});

test('entrenamiento: castigar pronto pierde el objetivo y a tiempo lo roba', () => {
  const g = createGame('smite', { level: 1, rng: seeded() });
  run(g, 1.05);
  g.input({ type: 'key', key: 'd' });
  assert.equal(g.won, 0); assert.equal(g.state, 'wait');
  run(g, 2);
  g.hp = g.smite; g.nextHit = 9; g.step(1 / 60); g.input({ type: 'key', key: 'f' });
  assert.equal(g.won, 1);
});

test('entrenamiento: marcas, nivel propuesto, ranking compartido y rutina', () => {
  assert.equal(champKit({ attackrange: 175 }).ranged, false);
  assert.equal(D.nextLevel([], 'dodge', 'Ana'), 3);
  D.addRun({ p: 'Ana', g: 'dodge', lv: 4, score: 40, pass: true, t: 1 });
  assert.equal(D.addRun({ p: 'Ana', g: 'dodge', lv: 9, score: 5, pass: false, t: 2 }).record, false);
  D.addRun({ p: 'Ana', g: 'react', lv: 1, score: 250, pass: true, t: 3 });
  assert.equal(D.addRun({ p: 'Ana', g: 'react', lv: 1, score: 230, pass: true, t: 4 }).record, true);
  assert.equal(D.nextLevel(D.load().runs, 'dodge', 'Ana'), 5);
  const code = D.shareCode('Ana');
  assert.equal(D.importCode(code, 'Ana').ok, false);
  store.clear();
  D.addRun({ p: 'Bea', g: 'dodge', lv: 2, score: 30, pass: true, t: 5 });
  assert.deepEqual(D.importCode(`mirad: ${code}`, 'Bea'), { ok: true, name: 'Ana' });
  assert.deepEqual(D.ranking(D.load(), 'dodge').map((r) => r.p), ['Ana', 'Bea']);
  assert.equal(D.importCode('PAGYM1:basura!!', 'Bea').ok, false);
  assert.deepEqual(D.routine({ role: 'JUNGLE', csm: 4, deaths: 7, g: 40 }).map((x) => x.g), ['dodge', 'lasthit', 'smite']);
  assert.equal(D.routine(null).length, 3);
});

test('entrenamiento: modelos 3D por nombre de archivo y animaciones de cada campeón', async () => {
  const M = await import('../renderer/js/gym3d.js');
  const champs = { 145: { key: 145, id: 'Kaisa', name: "Kai'Sa", nameEn: "Kai'Sa" }, 62: { key: 62, id: 'MonkeyKing', name: 'Wukong', nameEn: 'Wukong' }, 59: { key: 59, id: 'JarvanIV', name: 'Jarvan IV', nameEn: 'Jarvan IV' } };
  assert.deepEqual(M.matchModels(["kai'sa.glb", 'wukong.glb', 'jarvan_iv.glb', 'otro.glb'], champs), { 145: "kai'sa.glb", 62: 'wukong.glb', 59: 'jarvan_iv.glb' });
  assert.equal(M.pickClip(['Attack1_-90', 'Attack1_0'], 'attack'), 'Attack1_0');
  assert.equal(M.pickClip(['Spell2_To_Run', 'Run_Haste', 'Run.anm'], 'run'), 'Run.anm');
  assert.equal(M.pickClip(['Idle1_In', 'Camille_Idle1.anm', 'Idle_Loop'], 'idle'), 'Idle_Loop');
  assert.equal(M.pickClip(['Spell1_Attack1_To_Idle', 'Spell1_Attack1', 'Attack1_ToIdle'], 'attack'), 'Spell1_Attack1');
});

test('entrenamiento: súbditos, torre y objetivos con los datos oficiales', async () => {
  assert.deepEqual([turretAd(0), turretAd(30), turretAd(90), turretAd(810), turretAd(2000)], [182, 194, 206, 350, 350]);
  assert.equal(waveOf(1).includes('siege'), false); assert.equal(waveOf(3).includes('siege'), true);
  const g = createGame('tower', { rng: seeded() });
  run(g, 1);
  const m = g.minions[0]; Object.assign(m, { x: 700, y: g.turret.y, cd: 999 }); g.minions = [m]; g.queue = [];
  run(g, 2.4); // dos disparos de torre a un cuerpo a cuerpo: le queda el 10 %, tu golpe lo remata
  assert.ok(Math.abs(m.hp - MINION.melee.hp * 0.1) < 0.01, String(m.hp));
  const s = createGame('smite', { rng: seeded() });
  run(s, 1.05); assert.deepEqual([s.obj.id, s.smite, s.max], ['herald', 1000, 11718]);
  const E = (await import('../renderer/js/gym3d.js')).matchElements(['siege_minion_-_chaos.glb', 'ranged_minion_-_order.glb', 'turrets_(4).glb', 'turrets_(3).glb', 'baron.glb', 'rift_herald.glb']);
  assert.deepEqual([E.chaos.siege, E.order.caster, E.turret, E.baron, E.herald], ['siege_minion_-_chaos.glb', 'ranged_minion_-_order.glb', 'turrets_(3).glb', 'baron.glb', 'rift_herald.glb']);
});
