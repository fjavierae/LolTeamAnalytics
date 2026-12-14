import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

const { S } = await setup();
const T = await import('../renderer/js/team.js');
const reset = () => { localStorage.clear(); S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} }; };
const id = (name) => Object.values(S.champs).find((c) => c.id === name).key;

test('tier list por posición: cada lista es independiente y la antigua pasa a la habitual', () => {
  reset();
  const main = T.mainRole(0), key = `${S.profiles[0].gameName}#${S.profiles[0].tagLine}`.toLowerCase();
  localStorage.setItem('lta_team_v1', JSON.stringify({ [key]: { tier: { [id('Jax')]: 'A' }, flex: { [id('Jax')]: ['MIDDLE'] } } }));
  assert.equal(T.tierOf(0, id('Jax'), main), 'A');
  assert.equal(T.tierOf(0, id('Jax'), 'MIDDLE'), 'A');
  T.setTier(0, id('Ahri'), 'S', 'MIDDLE');
  assert.equal(T.tierOf(0, id('Ahri'), main === 'MIDDLE' ? 'TOP' : main), null);
  assert.equal(T.tierOf(0, id('Ahri')), 'S');
});

test('repartos: sin posiciones repetidas, incluyen el habitual y aprovechan las listas', () => {
  reset();
  const party = S.profiles.map((_, i) => i);
  // los dos primeros se apuntan la posición del otro
  const [a, b] = [T.mainRole(0), T.mainRole(1)];
  for (const n of ['Ahri', 'Zed', 'Lux']) { T.setTier(0, id(n), 'S', b); T.setTier(1, id(n), 'S', a); }
  assert.ok(T.canFill(0, b) && T.canFill(1, a));
  const list = T.lineups(party);
  assert.ok(list.length > 1);
  for (const l of list) assert.equal(new Set(l.slots.map((x) => x.role)).size, party.length);
  assert.ok(list.some((l) => !l.moved), 'siempre aparece el reparto habitual');
  assert.ok(list.some((l) => l.moved >= 2));
  const h = T.teamView();
  assert.ok(h.includes('Cómo repartiros las posiciones') && !/undefined|NaN/.test(h));
});

test('cambiar la posición habitual intercambia con quien la tenía, sin reordenar a nadie', async () => {
  const { swapMainRole } = await import('../renderer/js/me.js');
  const players = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'].map((role, i) => ({ role, gameName: 'p' + i }));
  const out = swapMainRole(players, 4, 'BOTTOM');
  assert.deepEqual(out.map((p) => p.gameName), ['p0', 'p1', 'p2', 'p3', 'p4']);
  assert.deepEqual(out.map((p) => p.role), ['TOP', 'JUNGLE', 'MIDDLE', 'UTILITY', 'BOTTOM']);
  assert.equal(swapMainRole(players, 4, 'UTILITY'), null);
  assert.equal(swapMainRole(players, 4, 'NOPE'), null);
});
