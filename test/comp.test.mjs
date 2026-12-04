import test from 'node:test';
import assert from 'node:assert';

globalThis.window = globalThis.window || { api: {} };
const { styleOf, planFit, traits } = await import('../renderer/js/plans.js');
const { archetype } = await import('../renderer/js/meta.js');
const { S } = await import('../renderer/js/core.js');

const mk = (key, id, tags) => { S.champs[key] = { key, id, name: id, nameEn: id, tags }; };
mk(1, 'Ornn', ['Tank']); mk(2, 'JarvanIV', ['Tank', 'Fighter']); mk(3, 'Orianna', ['Mage']); mk(4, 'Samira', ['Marksman']); mk(5, 'Rell', ['Tank', 'Support']);
mk(6, 'Jinx', ['Marksman']); mk(7, 'Lulu', ['Support', 'Mage']); mk(8, 'Shen', ['Tank']);
const P = (d, u, c, m, ut) => ({ dt: 'kPhysical', d, u, c, m, ut });
S.prof = { 1: P(2, 3, 3, 1, 1), 2: P(2, 2, 3, 2, 1), 3: P(3, 0, 2, 0, 2), 4: P(3, 0, 1, 2, 0), 5: P(1, 2, 3, 2, 2), 6: P(3, 0, 1, 0, 0), 7: P(1, 0, 2, 1, 3), 8: P(2, 3, 2, 1, 2) };

test('composiciones: Rell + Samira no es proteger al carry', () => {
  assert.equal(traits(5).enchanter, false);
  assert.equal(traits(4).carry, false);
  const team = [1, 2, 3, 4, 5];
  assert.ok(planFit('protect', team).fit <= 0.3);
  assert.notEqual((styleOf(team) || {}).key, 'protect');
  assert.notEqual(archetype(team), 'protect');
});

test('composiciones: tirador + enchanter + protector sí es proteger al carry', () => {
  const team = [8, 2, 3, 6, 7];
  assert.ok(planFit('protect', team).fit >= 0.62);
});

test('composiciones: Renekton, Lee Sin, Galio, Samira y Rell es de pelea, no de caza', () => {
  mk(9, 'Renekton', ['Fighter', 'Tank']); mk(10, 'LeeSin', ['Fighter', 'Assassin']); mk(11, 'Galio', ['Tank', 'Mage']);
  S.prof = { ...S.prof, 9: P(2, 2, 2, 2, 0), 10: P(2, 2, 2, 3, 1), 11: P(2, 2, 3, 2, 2) };
  const s = styleOf([9, 10, 11, 4, 5]);
  assert.ok(s && ['engage', 'dive'].includes(s.key), JSON.stringify(s));
});
