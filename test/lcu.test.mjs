import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { trimSession } = createRequire(import.meta.url)('../src/lcu.js');

const team = (from) => [0, 1, 2, 3, 4].map((i) => ({ cellId: from + i, championId: 0, assignedPosition: '' }));
const ban = (actorCellId, championId, completed = true) => ({ type: 'ban', actorCellId, championId, completed });

test('champ select: los bans salen de las acciones aunque la lista del cliente venga vacía', () => {
  const t = trimSession({
    localPlayerCellId: 4, myTeam: team(0), theirTeam: team(5), bans: { myTeamBans: [], theirTeamBans: [], numBans: 0 },
    actions: [[ban(0, 555), ban(1, 29), ban(2, -1), ban(3, 35), ban(4, 107)], [ban(5, 122), ban(6, 33), ban(7, 134), ban(8, 360), ban(9, 29)]],
  });
  assert.deepEqual(t.bans, [555, 29, 35, 107, 122, 33, 134, 360, 29]); // un ban saltado no cuenta; ambos equipos pueden banear lo mismo
  assert.equal(t.banMine, 4);
});

test('champ select: un ban sin confirmar no cuenta y la lista del cliente no duplica', () => {
  const t = trimSession({ localPlayerCellId: 0, myTeam: team(0), theirTeam: team(5), bans: { myTeamBans: [10], theirTeamBans: [20] }, actions: [[ban(0, 10), ban(1, 11, false), ban(5, 20)]] });
  assert.deepEqual(t.bans, [10, 20]);
  assert.equal(t.banMine, 1);
});
