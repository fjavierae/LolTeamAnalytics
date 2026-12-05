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

test('funciones: las correcciones de la metodología se cumplen', async () => {
  const { functionsOf } = await import('../renderer/js/champroles.js');
  for (const k of ['evelynn', 'xayah', 'kassadin', 'vex', 'samira']) assert.ok(!(functionsOf(k).front >= 0.5), k + ' no es frontline');
  assert.equal(functionsOf('caitlyn').engage, undefined);
  assert.equal(functionsOf('vayne').engage, undefined);
  assert.equal(functionsOf('vayne').dps, 1);
  assert.equal(functionsOf('ziggs').engage, undefined);
  assert.ok(!(functionsOf('taric').engage >= 1));
  assert.equal(functionsOf('noexiste'), null);
});

test('funciones: cada campeón de la tabla usa solo funciones definidas y no se repiten', async () => {
  const { TABLE, FUNCS } = await import('../renderer/js/champroles.js');
  for (const [k, row] of Object.entries(TABLE)) {
    assert.equal(row.split('|').length, 3, k);
    const letters = row.replaceAll('|', '').split('');
    assert.ok(letters.every((l) => FUNCS[l]), k);
    assert.equal(new Set(letters).size, letters.length, k + ' repite función');
  }
});

test('wombo-combo: es una cadena entre campeones, no sumar daño en área', async () => {
  const { womboOf } = await import('../renderer/js/wombo.js');
  const ids = ['Malphite', 'Yasuo', 'Brand', 'Ziggs', 'Karthus', 'Amumu', 'MissFortune', 'Orianna', 'MonkeyKing'];
  ids.forEach((n, i) => mk(500 + i, n, ['Mage']));
  const k = (n) => 500 + ids.indexOf(n);
  assert.equal(womboOf([k('Brand'), k('Ziggs'), k('Karthus')]).level, 'no', 'tres con área no son un wombo');
  assert.equal(womboOf([k('Malphite')]).level, 'no', 'uno solo no garantiza nada');
  const a = womboOf([k('Malphite'), k('Yasuo'), k('Brand')]);
  assert.equal(a.level, 'real'); assert.ok(a.chains[0].direct);
  assert.equal(womboOf([k('Amumu'), k('MissFortune')]).level, 'possible', 'sin daño posterior no está completo');
  assert.ok(womboOf([k('MonkeyKing'), k('Orianna'), k('Ziggs')]).chains[0].direct);
});

test('sugerencias: se premia al campeón que completa un combo y se propone banear el que completa el suyo', async () => {
  const { comboGain } = await import('../renderer/js/wombo.js');
  mk(600, 'Malphite', ['Tank']); mk(601, 'Yasuo', ['Fighter']); mk(602, 'Ziggs', ['Mage']); mk(603, 'Amumu', ['Tank']);
  const g = comboGain([600], 601);
  assert.equal(g.gain, 1); assert.match(g.text, /combo directo con Malphite/);
  assert.equal(comboGain([600], 602).gain, 0);
  assert.equal(comboGain([], 601).gain, 0, 'sin compañeros no hay combo');
  assert.ok(comboGain([600, 601, 602], 603).gain < 0.5, 'con un combo claro ya montado, otro aporta poco');
});

test('wombo-combo: tríos y datos auditados', async () => {
  const { womboOf, comboGain, SETUP } = await import('../renderer/js/wombo.js');
  assert.ok(SETUP.neeko.includes('air'), 'la definitiva de Neeko levanta');
  mk(700, 'JarvanIV', ['Tank']); mk(701, 'Orianna', ['Mage']); mk(702, 'MissFortune', ['Marksman']); mk(703, 'Malphite', ['Tank']); mk(704, 'Rumble', ['Mage']);
  const w = womboOf([700, 701, 702]);
  assert.equal(w.level, 'real'); assert.ok(w.trio);
  assert.match(comboGain([700, 701], 702).text, /combo de tres/);
  assert.ok(womboOf([703, 704]).chains.length, 'un levantamiento en área también sirve a quien pide inmovilizados');
});

test('IA del duelo: solo los combos fuertes son amenaza, y más contra quien no tiene disengage', async () => {
  const AI = await import('../renderer/js/duelai.js');
  mk(800, 'Malphite', ['Tank']); mk(801, 'Yasuo', ['Fighter']); mk(802, 'Ziggs', ['Mage']); mk(803, 'Renekton', ['Fighter']); mk(804, 'Janna', ['Support']); mk(805, 'Braum', ['Support']);
  assert.ok(AI.comboThreat([800], [803], 801).v > 0, 'Yasuo completa el combo de Malphite');
  assert.equal(AI.comboThreat([800], [803], 802).v, 0);
  assert.equal(AI.comboThreat([], [803], 801).v, 0, 'sin compañero no hay amenaza');
  assert.ok(AI.comboThreat([800], [803], 801).v > AI.comboThreat([800], [804, 805], 801).v, 'con disengage preocupa menos');
});

test('proteger al carry: la enchanter sola no basta, hace falta otro que haga peel', () => {
  mk(900, 'Rumble', ['Fighter']); mk(901, 'Zac', ['Tank']); mk(902, 'Vayne', ['Marksman']); mk(903, 'Draven', ['Marksman']); mk(904, 'Sona', ['Support']); mk(905, 'Braum', ['Support', 'Tank']);
  assert.notEqual((styleOf([900, 901, 902, 903, 904]) || {}).key, 'protect');
  assert.ok(planFit('protect', [900, 901, 902, 903, 904]).fit <= 0.3);
  assert.ok(planFit('protect', [900, 905, 902, 903, 904]).fit > 0.62);
});

test('composiciones sin sentido: no siempre hay que clasificar', async () => {
  const { nonsenseOf } = await import('../renderer/js/plans.js');
  mk(950, 'Veigar', ['Mage']); mk(951, 'Syndra', ['Mage']); mk(952, 'Annie', ['Mage']); mk(953, 'Ziggs', ['Mage']); mk(954, 'Xerath', ['Mage']);
  S.prof = { ...S.prof, ...Object.fromEntries([950, 951, 952, 953, 954].map((k) => [k, { dt: 'kMagic', d: 3, u: 0, c: 2, m: 1, ut: 1 }])) };
  mk(955, 'Ornn', ['Tank']); mk(956, 'JarvanIV', ['Tank']); mk(957, 'Orianna', ['Mage']); mk(958, 'Jinx', ['Marksman']); mk(959, 'Lulu', ['Support']);
  const bad = nonsenseOf([950, 951, 952, 953, 954]);
  assert.ok(bad && bad.length >= 2, String(bad));
  assert.equal(nonsenseOf([955, 956, 957, 958, 959]), null);
  assert.equal(nonsenseOf([950, 951, null, null, null]), null, 'con el draft a medias no se juzga');
});

test('ficha de campeón: funciones, perfil estratégico y combos', async () => {
  const { champTacticHtml, champCombos } = await import('../renderer/js/champtactic.js');
  mk(970, 'Malphite', ['Tank']); mk(971, 'Yasuo', ['Fighter']);
  const h = champTacticHtml(970);
  assert.match(h, /Principales/); assert.match(h, /Teamfight/); assert.match(h, /Sinergias directas/);
  assert.ok(champCombos(970).direct.some((d) => d.b === 971));
});

test('IA del duelo: no banea para una posición que el rival ya tiene cubierta', async () => {
  const AI = await import('../renderer/js/duelai.js');
  mk(980, 'Ashe', ['Marksman']); mk(981, 'MissFortune', ['Marksman']); mk(982, 'Seraphine', ['Support']); mk(983, 'Jayce', ['Fighter']); mk(984, 'Ornn', ['Tank']);
  const row = (g) => new Map(g);
  S.PM = { st: { cr: row([['3:980', { g: 100, w: 50 }], ['3:981', { g: 100, w: 50 }], ['4:982', { g: 60, w: 30 }], ['2:983', { g: 60, w: 30 }], ['0:983', { g: 60, w: 30 }], ['0:984', { g: 90, w: 45 }]]), mu: new Map(), sy: new Map(), du: new Map() } };
  const team = [null, null, 983, 980, 982];
  assert.equal(AI.hasRoomFor(team, 981), false, 'ya tienen tirador');
  assert.equal(AI.hasRoomFor(team, 984), true, 'el top está libre');
  assert.equal(AI.hasRoomFor([983, null, null, 980, 982], 984), true, 'Jayce es flex: se puede mover al mid y dejar sitio');
});

test('posiciones: manda la solo queue (OP.GG) sobre el competitivo', async () => {
  const { canPlay, roleCounts } = await import('../renderer/js/roomfit.js');
  mk(990, 'MissFortune', ['Marksman']);
  S.PM = { st: { cr: new Map([['4:990', { g: 50, w: 25 }]]), mu: new Map(), sy: new Map(), du: new Map() } };
  S.og = { data: { champs: {}, meta: { BOTTOM: [{ id: 990, play: 90000 }], UTILITY: [{ id: 990, play: 1000 }] } } };
  assert.equal(roleCounts(990).src, 'og');
  assert.equal(canPlay(990, 3), true); assert.equal(canPlay(990, 4), false);
  S.og = { data: null };
  assert.equal(canPlay(990, 4), true, 'sin OP.GG se usa el competitivo');
});

test('bot: la pareja se puntúa por sinergia, no por separado', async () => {
  const { botSynergy } = await import('../renderer/js/botsyn.js');
  mk(1001, 'Jinx', ['Marksman']); mk(1002, 'Lulu', ['Support']); mk(1003, 'Samira', ['Marksman']); mk(1004, 'Rell', ['Tank', 'Support']); mk(1005, 'Pyke', ['Support']);
  S.og = { data: null };
  assert.ok(botSynergy(1001, 1002).v > botSynergy(1001, 1005).v, 'Jinx quiere peel');
  assert.ok(botSynergy(1003, 1004).v > botSynergy(1003, 1002).v, 'Samira quiere a alguien que entre');
  assert.ok(botSynergy(1003, 1004).why);
});

test('IA: primero encaja en la composición y entre esos gana la mejor línea', async () => {
  const AI = await import('../renderer/js/duelai.js');
  mk(1101, 'Ornn', ['Tank']); mk(1102, 'Malphite', ['Tank']); mk(1103, 'Teemo', ['Marksman']); mk(1104, 'Renekton', ['Fighter']);
  const meta = [1101, 1102, 1103].map((id) => ({ id, play: 50000, win_rate: 0.5, pick_rate: 0.08, tier: 2 }));
  S.og = { data: { champs: { '1101:TOP': { all: { strong_counters: [{ champion_name: 'Renekton', win_rate: 0.58, play: 500 }], weak_counters: [] } }, '1103:TOP': { all: { strong_counters: [{ champion_name: 'Renekton', win_rate: 0.7, play: 500 }], weak_counters: [] } } }, meta: { TOP: meta, BOTTOM: [{ id: 1, play: 1, win_rate: 0.5, pick_rate: 0.1, tier: 3 }] } }, byName: new Map([['renekton', 1104]]) };
  S.PM = { st: { cr: new Map(), mu: new Map(), sy: new Map(), du: new Map() }, predict: () => ({ logit: 0 }) };
  const st = { picks: { blue: [null, null, null, null, null], red: [1104, null, null, null, null] }, bans: [], aiPlan: 'engage' };
  const list = AI.compShortlist(st, 'blue', 0, 'engage').map((x) => x.e.id);
  assert.ok(list.includes(1101) && !list.includes(1103), 'Teemo no pasa el filtro de una composición de pelea, aunque gane la línea: ' + list);
  const best = AI.pickOptions(st, 'blue', { sanity: true, roles: [0], initial: 'engage' })[0];
  assert.equal(best.id, 1101, 'entre los que encajan, el de mejor línea');
});

test('IA: mantiene su estilo inicial salvo que el rival ya enseñe uno que le gana', async () => {
  const AI = await import('../renderer/js/duelai.js'), PL = await import('../renderer/js/plans.js');
  S.prof = {}; S.og = { data: null };
  mk(1201, 'Jayce', ['Fighter']); mk(1202, 'Ziggs', ['Mage']); mk(1203, 'Varus', ['Marksman']); mk(1204, 'Xerath', ['Mage']);
  const poke = [1201, null, 1202, 1203, null];
  assert.equal(PL.styleOf(poke).key, 'poke');
  assert.equal(AI.currentPlan([null, null, null, null, null], [null, null, null, null, null], 'poke'), 'poke');
  assert.notEqual(AI.currentPlan([null, null, null, null, null], poke, 'poke') , undefined);
  const against = AI.currentPlan([null, null, null, null, null], poke, 'protect'); // el poke gana a proteger al carry
  assert.notEqual(against, 'protect');
});
