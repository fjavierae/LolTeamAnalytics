import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

const { S } = await setup();
const M = await import('../renderer/js/mastery.js');

test('un cruce se aprende con 3 partidas ganando la mitad, o marcándolo', () => {
  assert.equal(M.matchupState(null), 'new');
  assert.equal(M.matchupState({ g: 2, w: 2 }), 'run');
  assert.equal(M.matchupState({ g: 4, w: 2 }), 'ok');
  assert.equal(M.matchupState({ g: 3, w: 1 }), 'run');
  assert.equal(M.matchupState(null, true), 'ok');
});

test('el plan tiene cinco niveles, avanza con las partidas y estima según el ritmo', () => {
  const none = M.buildPlan({ role: 'TOP', games: [], foes: [], key: 1 });
  assert.equal(none.levels.length, 5);
  assert.equal(none.current, 0);
  assert.equal(M.weeksTo(none.levels[1], 0, 3), 4);
  assert.equal(M.weeksTo(none.levels[1], 0, 12), 1);
  const games = Array.from({ length: 4 }, () => ({ m: { win: true }, r: {} }));
  const some = M.buildPlan({ role: 'TOP', games, foes: [], done: { '1:abil': 1, '1:combo': 1 }, key: 1 });
  assert.ok(some.levels[0].ok);
  assert.equal(some.current, 1);
});

test('la pantalla deja elegir campeón y muestra el camino y los cruces', () => {
  localStorage.clear();
  S.me = 0; S.ms = {}; S.lm = { data: {}, asked: {}, tips: {}, tipsAsked: {}, detail: null };
  assert.ok(M.masteryView(() => {}).includes('¿A quién quieres aprender?'));
  const key = S.matches[0].members.find((x) => x.pi === 0).p.championId;
  M.msAction('pick:' + key);
  const html = M.masteryView(() => {});
  assert.ok(html.includes('ms-road') && html.includes('ms-orbit') && html.includes('Tu ritmo') && !/undefined|NaN/.test(html));
  const foe = Number(/data-ms="foe:(\d+)"/.exec(html)[1]);
  M.msAction('foe:' + foe);
  assert.ok(M.masteryView(() => {}).includes('Ya me lo sé'));
  M.msAction('known:' + foe);
  assert.ok(M.masteryView(() => {}).includes('Quitar la marca'));
  M.msAction('change');
  assert.ok(M.masteryView(() => {}).includes('ms-pick'));
});

test('dominio por puntos y dificultad: Garen pide menos que Aphelios y el win rate solo frena', async () => {
  const CL = await import('../renderer/js/champlevel.js');
  const find = (id) => Object.values(S.champs).find((c) => c.id === id) || (S.champs[id === 'Garen' ? 86 : 523] = { id, key: id === 'Garen' ? 86 : 523, name: id, tags: [] });
  const garen = find('Garen'), aph = find('Aphelios');
  assert.ok(CL.needPoints(aph.key) > CL.needPoints(garen.key) * 2);
  S.profiles[0].mastery = [{ championId: garen.key, points: 60000 }, { championId: aph.key, points: 60000 }];
  assert.equal(CL.proficiency(0, garen.key, []).lv, 3);
  assert.ok(CL.proficiency(0, aph.key, []).lv < 3, 'los mismos puntos no dominan a Aphelios');
  const lose = Array.from({ length: 10 }, () => ({ m: { win: false } }));
  const P = CL.proficiency(0, garen.key, lose);
  assert.deepEqual([P.lv, P.weak], [2, true], 'con los puntos pero perdiendo, aún no es dominado');
});
