import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setup } from './helpers.mjs';
const { act, MARK } = createRequire(import.meta.url)('../src/lcu.js');

const session = { localPlayerCellId: 2, myTeam: [{ cellId: 2, spell1Id: 4, spell2Id: 7 }], actions: [[{ id: 3, type: 'ban', actorCellId: 2, completed: false }], [{ id: 9, type: 'pick', actorCellId: 2, completed: false }, { id: 10, type: 'pick', actorCellId: 3, completed: false }]] };
function fake(routes) {
  const log = [];
  const api = async (method, url, body) => { log.push({ method, url, body }); const r = routes[`${method} ${url}`]; return r === undefined ? { status: 204, body: '' } : { status: r.status || 200, body: JSON.stringify(r.body ?? r) }; };
  return { api, log };
}
const SES = 'GET /lol-champ-select/v1/session';

test('cliente: preseleccionar toca solo tu acción de pick y nunca la bloquea', async () => {
  const f = fake({ [SES]: session });
  assert.deepEqual(await act(null, { kind: 'hover', champ: 86 }, f.api), { ok: true });
  assert.deepEqual(f.log[1], { method: 'PATCH', url: '/lol-champ-select/v1/session/actions/9', body: { championId: 86 } });
  assert.ok(!f.log.some((c) => c.url.includes('complete') || (c.body && 'completed' in c.body)));
  const done = fake({ [SES]: { ...session, actions: [[{ id: 9, type: 'pick', actorCellId: 2, completed: true }]] } });
  assert.equal((await act(null, { kind: 'hover', champ: 86 }, done.api)).ok, false);
  assert.equal(done.log.length, 1);
  for (const bad of [{ kind: 'lock', champ: 86 }, { kind: '__proto__' }, { kind: 'hover', champ: '86/../x' }]) assert.equal((await act(null, bad, fake({}).api)).ok, false);
});

test('cliente: Destello se queda en su tecla', async () => {
  const f = fake({ [SES]: session });
  await act(null, { kind: 'spells', ids: [14, 4] }, f.api);
  assert.deepEqual(f.log[1].body, { spell1Id: 4, spell2Id: 14 });
});

test('cliente: la página de la app se reescribe; una tuya solo sin huecos y confirmando', async () => {
  const perks = [8437, 8446, 8429, 8451, 8304, 8345, 5008, 5008, 5001], req = { kind: 'runes', name: 'Ornn', primary: 8400, sub: 8300, perks };
  const mine = { id: 1, name: 'La mía', current: true, isDeletable: true, isEditable: true };
  const own = fake({ 'GET /lol-perks/v1/pages': [mine, { id: 2, name: MARK + 'Jax', isDeletable: true }] });
  assert.equal((await act(null, req, own.api)).ok, true);
  assert.deepEqual(own.log.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.url}`), ['PUT /lol-perks/v1/pages/2', 'PUT /lol-perks/v1/currentpage']);
  const full = { 'GET /lol-perks/v1/pages': [mine], 'POST /lol-perks/v1/pages': { status: 400, body: {} } };
  const a = fake(full), r = await act(null, req, a.api);
  assert.deepEqual(r.full, { id: 1, name: 'La mía' });
  assert.ok(!a.log.some((c) => c.method === 'PUT' || c.method === 'DELETE'));
  const b = fake(full);
  assert.equal((await act(null, { ...req, replace: 1 }, b.api)).ok, true);
  assert.deepEqual(b.log[1].body.selectedPerkIds, perks);
  assert.equal((await act(null, { ...req, replace: 99 }, fake(full).api)).ok, false);
  assert.equal((await act(null, { ...req, perks: perks.slice(1) }, fake({}).api)).ok, false);
});

test('cliente: los sets de objetos del usuario se conservan, y si no se pueden leer no se escribe', async () => {
  const url = '/lol-item-sets/v1/item-sets/77/sets', mine = { title: 'Mi set', associatedChampions: [86] };
  const f = fake({ 'GET /lol-summoner/v1/current-summoner': { summonerId: 77, displayName: 'x' }, ['GET ' + url]: { accountId: 5, itemSets: [mine, { title: MARK + 'viejo', associatedChampions: [86] }, { title: MARK + 'otro', associatedChampions: [1] }] } });
  const r = await act(null, { kind: 'items', champ: 86, name: 'Ornn', blocks: [{ type: 'Inicio', items: [1054, 2003, 2003] }] }, f.api);
  assert.deepEqual(r, { ok: true });
  const put = f.log.at(-1);
  assert.equal(put.method, 'PUT');
  assert.deepEqual(put.body.itemSets.map((s) => s.title), ['Mi set', MARK + 'otro', MARK + 'Ornn']);
  assert.deepEqual(put.body.itemSets[2].blocks[0].items, [{ id: '1054', count: 1 }, { id: '2003', count: 2 }]);
  const broken = fake({ 'GET /lol-summoner/v1/current-summoner': { summonerId: 77 }, ['GET ' + url]: { status: 500, body: {} } });
  assert.equal((await act(null, { kind: 'items', champ: 86, blocks: [{ type: 'a', items: [1] }] }, broken.api)).ok, false);
  assert.ok(!broken.log.some((c) => c.method === 'PUT'));
});

test('draft: página de runas completa, propuesta del cruce y barra del matchup', async () => {
  const { S } = await setup();
  const L = await import('../renderer/js/loadout.js');
  const trees = { 8400: [8437, 8446, 8429, 8451], 8300: [8304, 8345] };
  S.runes = {};
  for (const [t, ids] of Object.entries(trees)) ids.forEach((id) => { S.runes[id] = { name: 'r' + id, icon: 'i.png', tree: +t }; });
  const ids = [8437, 8446, 8429, 8451, 8304, 8345];
  assert.deepEqual(L.runePage(ids, [5005, 5008, 5001]), { primary: 8400, sub: 8300, perks: [...ids, 5005, 5008, 5001], guessed: false });
  assert.equal(L.runePage(ids).guessed, true);
  assert.equal(L.runePage(ids.slice(0, 5)), null);
  const vs = { id: 'lmvs', vs: true, page: {}, games: 8 }, usual = { id: 'og', vs: false, page: {}, games: 9000 };
  assert.equal(L.bestOption([vs, usual]).id, 'og');
  assert.equal(L.bestOption([{ ...vs, games: 80 }, usual]).id, 'lmvs');
  const o = { page: L.runePage(ids), spells: [4, 12], blocks: [{ type: 'Inicio', items: [1] }], vs: false };
  S.lcu = { state: 'off' };
  assert.deepEqual(L.requests('all', 1, 'TOP', null, o).map((r) => r.kind), ['runes', 'items'], 'sin champ select no se toca la selección');
  S.lcu = { state: 'select', mePi: 0 };
  assert.deepEqual(L.requests('all', 1, 'TOP', null, o).map((r) => r.kind), ['hover', 'runes', 'spells', 'items']);
  S.me = 0; S.draft = { ours: [1, null, null, null, null], theirs: [4, null, null, null, null], role: S.profiles.map((p) => p.role) };
  const bar = L.loadBar(() => {});
  assert.ok(bar.includes('data-lo="open:matchup"') && bar.includes('data-lo="open:build"'));
  S.load.open = true; S.load.tab = 'build';
  assert.ok(L.loDrawer(() => {}).includes('Runas y build'));
});
