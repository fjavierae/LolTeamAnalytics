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
