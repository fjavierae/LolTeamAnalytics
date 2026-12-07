import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { computeWrapped, computeTeam } from '../renderer/js/wrappedstats.js';

const require = createRequire(import.meta.url);
const at = (day, hour = 20) => new Date(2026, 0, day, hour).getTime();
const part = (puuid, championId, teamId, win, k = 5, d = 3, a = 7) => ({ puuid, championId, teamId, win, k, d, a, cs: 150, vis: 20, dmg: 15000, wards: 10, pos: 'TOP' });
const game = (n, win, { champ = 1, start = at(n), dur = 1800, k = 5, d = 3 } = {}) => ({ id: 'EUW1_' + n, start, dur, participants: [part('yo', champ, 100, win, k, d), part('amigo', 2, 100, win), part('rival', 99, 200, !win)] });
const friends = [{ puuid: 'yo', name: 'Yo' }, { puuid: 'amigo', name: 'Amigo' }];

test('wrapped: cuenta solo el año, sin remakes, y saca campeón, rachas, dúo y némesis', () => {
  const ms = [...[1, 2, 3].map((n) => game(n, true)), ...[4, 5, 6, 7, 8].map((n) => game(n, false, { champ: 3 })), game(9, true, { k: 20, d: 0 }), game(10, true, { dur: 200 }), game(11, true, { start: new Date(2025, 5, 1).getTime() })];
  const w = computeWrapped(ms, 'yo', { year: 2026, friends });
  assert.equal(w.g, 9);
  assert.equal(w.w, 4);
  assert.equal(w.champs[0].key, 3);
  assert.equal(w.winStreak, 3);
  assert.equal(w.lossStreak, 5);
  assert.equal(w.bestGame.k, 20);
  assert.equal(w.duos[0].name, 'Amigo');
  assert.equal(w.nemesis.key, 99);
  assert.equal(computeWrapped(ms, 'nadie', { year: 2026 }), null);
  assert.equal(computeTeam(ms, friends, 2026).g, 9);
});

test('wrapped: la remontada es la mayor desventaja de oro de una victoria', () => {
  const tl = new Map([['EUW1_1', { g: [[0, 0, 0], [1000, 1000, 9000], [9000, 9000, 1000]] }]]);
  const w = computeWrapped([game(1, true)], 'yo', { year: 2026, timelines: tl });
  assert.deepEqual([w.comeback.gold, w.comeback.min], [7000, 1]);
});

test('wrapped: baja solo lo que falta y guarda solo imágenes PNG con nombre limpio', async () => {
  const { fetchYear, loadYear, saveImages } = require('../src/wrappedmain.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wr-'));
  fs.writeFileSync(path.join(dir, 'EUW1_1.json'), JSON.stringify(game(1, true)));
  const asked = [];
  const client = { matchIds: async (_p, o) => { assert.ok(o.startTime > 0); return ['EUW1_1', 'EUW1_2']; }, match: async (id) => { asked.push(id); return game(2, false); } };
  const r = await fetchYear({ client, slim: (x) => x, dir, puuid: 'yo', year: 2026, progress: () => {}, stopped: () => false });
  assert.equal(r.ok, true);
  assert.deepEqual(asked, ['EUW1_2']);
  const y = loadYear(dir, 'yo', 2026);
  assert.equal(y.matches.length, 2);
  assert.equal(y.complete, true);
  const png = 'data:image/png;base64,' + Buffer.from('x').toString('base64');
  const files = saveImages(path.join(dir, 'out'), [{ name: '../../Yo 2026: portada', data: png }, { name: 'mala', data: 'data:text/html;base64,AA==' }]);
  assert.equal(files.length, 1);
  assert.equal(path.dirname(files[0]), path.join(dir, 'out'));
  fs.rmSync(dir, { recursive: true, force: true });
});
