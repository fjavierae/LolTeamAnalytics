import test from 'node:test';
import assert from 'node:assert/strict';

test('el campeón de una grabación se encuentra por su nombre visible', async () => {
  const { S, champByName } = await import('../renderer/js/core.js');
  const before = S.champs;
  S.champs = { 223: { id: 'TahmKench', name: 'Tahm Kench', key: 223 } };
  assert.equal(champByName('Tahm Kench').id, 'TahmKench');
  assert.equal(champByName('TahmKench').id, 'TahmKench');
  assert.equal(champByName('prueba'), null);
  S.champs = before;
});

test('el informe semanal se pinta sin enseñar el markdown y escapa el HTML', async () => {
  const { reportCard } = await import('../renderer/js/progress.js');
  const html = reportCard('**Informe** (hoy)\n\nPremade: 2 partidas\n- <Ana> (Top): 2 partidas\n\nA trabajar: farmeo');
  assert.ok(html.includes('<b>Informe</b>'));
  assert.ok(html.includes('<li>&lt;Ana&gt; (Top): 2 partidas</li>'));
  assert.ok(!html.includes('**'));
});

test('sala de mando: el mejor pick reciente no lo gana una racha de dos partidas', async () => {
  const { hotPick } = await import('../renderer/js/command.js');
  const now = 1e12, game = (id, win, daysAgo = 1, pos = 'TOP') => ({ start: now - daysAgo * 86400000, win, members: [{ pi: 0, p: { championId: id, pos } }] });
  const ms = [game(1, true), game(1, true), ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => game(2, i <= 6)), game(3, true), game(3, true), game(3, true, 90), game(4, true, 1, 'MIDDLE')];
  assert.equal(hotPick(ms, 0, 'TOP', now).id, 2);
  assert.equal(hotPick([], 0, 'TOP', now), null);
});
