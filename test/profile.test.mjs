import test from 'node:test';
import assert from 'node:assert';
import { setup } from './helpers.mjs';

const { S } = await setup();
const P = await import('../renderer/js/profile.js');
const R = await import('../renderer/js/regions.js');

test('perfil en el equipo: cada jugador tiene un rasgo fuerte y uno flojo, medidos contra sus compañeros', () => {
  const all = P.teamProfiles();
  assert.equal(Object.keys(all).length, 5);
  for (const pr of Object.values(all)) {
    assert.notEqual(pr.best, pr.worst);
    assert.ok(pr.title && pr.why);
    assert.ok(pr.score[pr.best] >= pr.score[pr.worst]);
  }
  assert.equal(new Set(Object.values(all).map((p) => p.title)).size, 5);
  for (const t of Object.values(P.TITLES)) assert.deepEqual(Object.keys(t), P.TRAITS.map((x) => x.id));
  P.TRAITS.forEach((_, i) => assert.ok(Math.abs(Object.values(all).reduce((s, p) => s + p.score[i], 0)) < 1e-9));
});

test('región: gana la que suma más partidas y los campeones sin región no cuentan', () => {
  const r = R.homeRegion([{ id: 'Ashe', g: 3 }, { id: 'Garen', g: 2 }, { id: 'Lux', g: 2 }, { id: 'Desconocido', g: 50 }]);
  assert.equal(r.id, 'demacia');
  assert.equal(r.g, 4);
  assert.equal(R.homeRegion([]), null);
});

test('la portada sigue saliendo con los datos de demo', async () => {
  S.me = 0; S.lm = { data: {} };
  const html = (await import('../renderer/js/today.js')).todayView();
  assert.ok(html.includes('lb-coach') && html.includes('del equipo') && html.includes('--land:url('));
});
