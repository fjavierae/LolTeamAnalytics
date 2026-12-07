import test from 'node:test';
import assert from 'node:assert/strict';

test('si te flexean a otra posición, sigues siendo tú (no el que juega esa posición)', async () => {
  const { S } = await import('../renderer/js/core.js');
  const { mapSession } = await import('../renderer/js/lcu.js');
  const profiles = [{ role: 'TOP' }, { role: 'JUNGLE' }, { role: 'MIDDLE' }, { role: 'BOTTOM' }, { role: 'UTILITY' }];
  // el jugador 2 (mid) es el local pero el cliente le asigna top
  const sess = { me: 0, myTeam: [{ cell: 0, pos: 'top', champ: 86 }, { cell: 1, pos: 'jungle', champ: 64 }, { cell: 2, pos: 'middle', champ: 0, intent: 0 }, { cell: 3, pos: 'bottom', champ: 51 }, { cell: 4, pos: 'utility', champ: 412 }], theirTeam: [] };
  const M = mapSession(sess, profiles, null, 2);
  assert.equal(M.mePi, 2);
  assert.equal(M.ours[2], 86);
  assert.equal(M.flexed[2], 'TOP');
  assert.equal(M.ours[1], 64);
  assert.equal(M.ours[0], null, 'nadie ocupa el hueco del top habitual si él no está en la selección');
});

test('sin cuentas en la sesión, el jugador local es quien eres tú', async () => {
  const { mapSession } = await import('../renderer/js/lcu.js');
  const profiles = [{ role: 'TOP' }, { role: 'JUNGLE' }, { role: 'MIDDLE' }, { role: 'BOTTOM' }, { role: 'UTILITY' }];
  const sess = { me: 3, myTeam: [{ cell: 0, pos: 'top' }, { cell: 1, pos: 'jungle' }, { cell: 2, pos: 'middle' }, { cell: 3, pos: 'top', champ: 24 }, { cell: 4, pos: 'utility' }], theirTeam: [] };
  const M = mapSession(sess, profiles, null, 2);
  assert.equal(M.mePi, 2);
  assert.equal(M.ours[2], 24);
});
