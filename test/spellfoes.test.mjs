import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { foesFrom } = createRequire(import.meta.url)('../src/liveclient.js');

const sp = (raw) => ({ rawDisplayName: `GeneratedTip_SummonerSpell_${raw}_DisplayName` });
const P = (name, team, extra = {}) => ({ riotIdGameName: name, team, rawChampionName: 'game_character_displayname_Kaisa', position: 'BOTTOM', items: [], runes: {}, summonerSpells: { summonerSpellOne: sp('SummonerFlash'), summonerSpellTwo: sp('SummonerHeal') }, ...extra });

test('de los rivales sale posición, hechizos y botas, sin nombres', () => {
  const players = [P('Yo', 'ORDER'), P('Aly', 'ORDER'), P('Enemigo', 'CHAOS', { items: [{ itemID: 3158 }], runes: { secondaryRuneTree: { id: 8300 } }, summonerSpells: { summonerSpellOne: sp('SummonerDot'), summonerSpellTwo: sp('SummonerFlash') } })];
  const f = foesFrom(players, 'Yo');
  assert.equal(f.length, 1);
  assert.deepEqual(f[0], { champ: 'Kaisa', pos: 'BOTTOM', spells: ['ignite', 'flash'], boots: true, insp: true });
  assert.doesNotMatch(JSON.stringify(f), /Enemigo/);
});

test('sin saber quién eres no se devuelve nada, y una posición vacía se queda vacía', () => {
  assert.deepEqual(foesFrom([P('A', 'ORDER')], 'Nadie'), []);
  assert.equal(foesFrom([P('Yo', 'ORDER'), P('B', 'CHAOS', { position: '' })], 'Yo')[0].pos, '');
});
