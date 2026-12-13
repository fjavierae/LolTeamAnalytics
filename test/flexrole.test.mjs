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

const five = [{ role: 'TOP' }, { role: 'JUNGLE' }, { role: 'MIDDLE' }, { role: 'BOTTOM' }, { role: 'UTILITY' }];
const POS = ['top', 'jungle', 'middle', 'bottom', 'utility'];

test('cada miembro del grupo se sigue a la posición en la que esté', async () => {
  const { mapSession, seatRoles } = await import('../renderer/js/lcu.js');
  // el top juega mid, el mid juega top y en el apoyo hay alguien de fuera
  const who = [2, 1, 0, 3, -1];
  const M = mapSession({ me: 0, myTeam: POS.map((pos, c) => ({ cell: c, pos, champ: 10 + c, who: who[c] })), theirTeam: [] }, five, null, 0);
  assert.equal(M.mePi, 2, 'la cuenta del cliente manda sobre quién dijiste ser');
  assert.deepEqual(M.ours, [12, 11, 10, 13, 14]);
  assert.deepEqual(seatRoles(five.map((p) => p.role), M.flexed), ['MIDDLE', 'JUNGLE', 'TOP', 'BOTTOM', 'UTILITY']);
  assert.deepEqual(M.party, [0, 1, 2, 3]);
});

test('al intercambiar posiciones no se queda el campeón en el hueco viejo', async () => {
  const { S } = await import('../renderer/js/core.js');
  const { applyState } = await import('../renderer/js/lcu.js');
  S.profiles = five; S.champs = {}; S.me = 0; S.party = [0, 1, 2, 3, 4];
  const sess = (positions, champs) => ({ state: 'select', me: 0, bans: [], theirTeam: [], myTeam: positions.map((pos, c) => ({ cell: c, pos, champ: champs[c] || 0, intent: 0 })) });
  S.lcu.state = 'idle';
  applyState(sess(POS, [86]));
  assert.equal(S.draft.ours[0], 86);
  applyState(sess(['jungle', 'top', 'middle', 'bottom', 'utility'], [86, 64]));
  assert.equal(S.draft.role[0], 'JUNGLE');
  assert.equal(S.draft.role[1], 'TOP');
  assert.deepEqual(S.draft.ours.filter(Boolean).sort(), [64, 86], 'sin duplicados ni compañeros perdidos');
});

test('quién es quién sale del cliente sin que viajen nombres ni PUUID', async () => {
  const { createRequire } = await import('node:module');
  const { identify, trimSession } = createRequire(import.meta.url)('../src/lcu.js');
  const group = [{ gameName: 'Uno', tagLine: 'EUW' }, { gameName: 'TURUTA GALÁCTICA', tagLine: 'EUW' }];
  const raw = { localPlayerCellId: 0, theirTeam: [], myTeam: [
    { cellId: 0, puuid: 'a' },
    { cellId: 1, puuid: 'b', assignedPosition: 'top' },
    { cellId: 2, puuid: 'c', nameVisibilityType: 'HIDDEN' },
  ] };
  const asked = [];
  const who = await identify(raw, group, async (url) => {
    asked.push(url);
    return { status: 200, body: JSON.stringify(url.includes('current') ? { gameName: 'turuta galáctica', tagLine: 'euw' } : { gameName: 'Uno', tagLine: 'EUW' }) };
  });
  assert.deepEqual([...who], [[0, 1], [1, 0], [2, -1]]);
  assert.ok(!asked.some((u) => u.endsWith('/c')), 'a quien va oculto no se le consulta');
  const t = trimSession(raw, who);
  assert.deepEqual(t.myTeam.map((m) => m.who), [1, 0, -1]);
  assert.doesNotMatch(JSON.stringify(t), /puuid|Uno|turuta/i);
});

test('un mago que en bot es elección habitual cuenta como jugable aunque sea poco para él', async () => {
  const { S } = await import('../renderer/js/core.js');
  const { canPlay } = await import('../renderer/js/roomfit.js');
  const before = S.og;
  const e = (play, pick_rate) => ({ id: 9001, play, pick_rate, win_rate: 0.55 });
  S.og = { data: { champs: { x: {} }, meta: { TOP: [], JUNGLE: [], MIDDLE: [e(1191, 0.04)], BOTTOM: [e(219, 0.01)], UTILITY: [e(1108, 0.03)] } } };
  assert.ok(canPlay(9001, 3));
  S.og.data.meta.BOTTOM = [e(40, 0.002)];
  assert.ok(!canPlay(9001, 3));
  S.og = before;
});
