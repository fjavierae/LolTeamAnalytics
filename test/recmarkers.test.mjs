import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setup } from './helpers.mjs';

await setup();
const LC = createRequire(import.meta.url)('../src/liveclient.js');
const RV = await import('../renderer/js/recview.js');

test('kills, muertes y asistencias propias se distinguen aunque el nombre venga con #TAG', () => {
  const ctx = { me: 'Yo', myTeam: 'ORDER', teamOf: { Yo: 'ORDER', Ali: 'ORDER', Rival: 'CHAOS', Otro: 'CHAOS' }, champOf: { Yo: 'Ahri', Ali: 'Lux', Rival: 'Zed', Otro: 'Vi' } };
  const ev = [
    { EventID: 1, EventName: 'ChampionKill', EventTime: 100, KillerName: 'Yo#EUW', VictimName: 'Rival', Assisters: [] },
    { EventID: 2, EventName: 'ChampionKill', EventTime: 200, KillerName: 'Rival', VictimName: 'Yo#EUW', Assisters: ['Otro'] },
    { EventID: 3, EventName: 'ChampionKill', EventTime: 300, KillerName: 'Ali', VictimName: 'Otro', Assisters: ['Yo#EUW'] },
    { EventID: 4, EventName: 'ChampionKill', EventTime: 310, KillerName: 'Ali', VictimName: 'Rival', Assisters: ['Yo'] },
  ];
  assert.deepEqual(LC.toMarkers(ev, ctx).map((m) => m.rel), ['kill', 'death', 'assist', 'assist']);
});

test('los marcadores seguidos se apilan en filas y ninguno queda tapado', () => {
  const ms = Array.from({ length: 6 }, (_, i) => ({ vt: 1500 + i * 4 })); // una pelea de 20 s en una partida de 30 min
  const st = RV.stack(ms, 1800);
  assert.equal(new Set(st.map((x) => x.row)).size, 6, 'cada marcador en su fila');
  const apart = RV.stack([{ vt: 100 }, { vt: 900 }, { vt: 1500 }], 1800);
  assert.ok(apart.every((x) => x.row === 0), 'los lejanos comparten fila');
});
