import test from 'node:test';
import assert from 'node:assert/strict';
import { minimapInsights } from '../renderer/js/minimapinsights.js';

const teams = [100, 100, 100, 100, 100, 200, 200, 200, 200, 200];
const mk = (t, seenEnemies, allyPos) => [t, teams.map((_, i) => (i < 5 ? (allyPos ? [...allyPos[i]] .concat(90) : null) : (seenEnemies.includes(i) ? [7000, 7000, 90] : null)))];

test('pelea a ciegas perdida y pelea con visión ganada', () => {
  const samples = [];
  for (let t = 60; t <= 700; t += 10) samples.push(mk(t, t >= 400 && t < 440 ? [5, 6, 7, 8] : []));
  const g = { teams, us: 100, mon: [], kills: [[200, 6, 1, 0, 3000, 3000], [210, 7, 2, 0, 3100, 3100], [420, 1, 6, 0, 8000, 8000], [430, 2, 7, 0, 8100, 8000]] };
  const r = minimapInsights({ samples }, g);
  const blind = r.items.find((x) => x.t === 200), clear = r.items.find((x) => x.t === 420);
  assert.equal(blind.tone, 'bad');
  assert.match(blind.text, /ningún rival/);
  assert.equal(clear.tone, 'good');
});

test('objetivo rival con el equipo lejos del foso', () => {
  const far = [[1000, 1000], [1200, 1000], [1000, 1200], [1500, 1500], [9800, 4400]];
  const samples = []; for (let t = 600; t <= 760; t += 10) samples.push(mk(t, [], far));
  const r = minimapInsights({ samples }, { teams, us: 100, kills: [], mon: [[780, 200, 'DRAGON', 'FIRE_DRAGON']] });
  assert.equal(r.items.length, 1);
  assert.match(r.items[0].text, /solo 1 de vuestros 5/);
});

test('sin análisis no hay nada que contar', () => {
  assert.equal(minimapInsights(null, { teams, us: 100 }), null);
});
