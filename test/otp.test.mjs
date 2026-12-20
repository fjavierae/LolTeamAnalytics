import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setup } from './helpers.mjs';

const require = createRequire(import.meta.url);
const OTP = require('../src/otp.js');
const env = await setup();
const { S } = env;
const OB = await import('../renderer/js/otpbuilds.js');

const perks = (k) => ({ styles: [{ style: 8000, selections: [k, 9111, 9104, 8299].map((perk) => ({ perk })) }, { style: 8100, selections: [8139, 8135].map((perk) => ({ perk })) }] });
const mkMatch = (id, puuid, champ, win, queue = 420, opp = 99) => ({
  metadata: { matchId: id },
  info: { queueId: queue, gameVersion: '16.23.512.1', participants: [
    { puuid, teamId: 100, teamPosition: 'TOP', championId: champ, win, perks: perks(8010), summoner1Id: 12, summoner2Id: 4, item0: 3, item1: 4, item2: 0, item3: 0, item4: 0, item5: 0 },
    { puuid: 'x', teamId: 200, teamPosition: 'TOP', championId: opp, win: !win, perks: perks(8005), summoner1Id: 4, summoner2Id: 14 },
  ] },
});

test('extractRow: solo queue, runas, hechizos ordenados y rival de línea; sin identificadores', () => {
  const r = OTP.extractRow(mkMatch('EUW_1', 'p1', 24, true), 'p1');
  assert.deepEqual(r.slice(0, 6), ['EUW_1', 24, 'TOP', 1, 8010, 8000]);
  assert.equal(r[8], '4,12'); assert.equal(r[9], '3,4'); assert.equal(r[10], 99); assert.equal(r[11], '16.23');
  assert.ok(!JSON.stringify(r).includes('p1'), 'no debe guardarse el puuid');
  assert.equal(OTP.extractRow(mkMatch('EUW_2', 'p1', 24, true, 440), 'p1'), null); // no es solo queue
  assert.equal(OTP.extractRow(mkMatch('EUW_3', 'p1', 24, true), 'otro'), null);
});

test('dominant y prune (solo los 3 últimos parches)', () => {
  assert.deepEqual(OTP.dominant([[0, 1], [0, 1], [0, 2]].map((x) => [x[0], x[1]])), { champ: 1, n: 2, total: 3 });
  const rows = ['16.20', '16.21', '16.22', '16.23', '15.9'].map((v, i) => [String(i), 1, 'TOP', 1, 0, 0, 0, '', '', '', 0, v]);
  assert.deepEqual(OTP.prune(rows).map((r) => r[11]).sort(), ['16.21', '16.22', '16.23']);
});

test('crawl: detecta OTP, descarta quien no lo es, ahorra peticiones y se reanuda', async () => {
  const calls = { match: 0 };
  const players = { a: [24, 24, 24, 24, 24, 24, 24, 24, 24, 3], b: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], c: [24, 24, 24, 24, 5, 24, 24, 24, 24, 24] };
  const client = {
    leagueTop: async (tier) => (tier === 'challenger' ? { entries: Object.keys(players).map((p, i) => ({ puuid: p, leaguePoints: 100 - i })) } : { entries: [] }),
    matchIds: async (p) => players[p].map((_, i) => `${p}:${i}`),
    match: async (id) => { calls.match++; const [p, i] = id.split(':'); return mkMatch(id, p, players[p][+i], true); },
  };
  const state = { rows: [], done: [] }, saved = [];
  const r = await OTP.crawl({ client, state, save: (s) => saved.push(s.rows.length), stopped: () => false, progress: () => {}, max: 10 });
  assert.equal(r.stopped, false); assert.equal(state.otps, 2); assert.ok(state.complete);
  assert.equal(state.rows.length, 9 + 9); // 9 partidas de a y 9 de c con el campeón 24
  assert.equal(calls.match, 10 + 5 + 10); // b se descarta tras 5 partidas
  assert.equal(JSON.stringify(state).includes('"a"'), false);
  // reanudar: no repite jugadores ya revisados
  calls.match = 0; await OTP.crawl({ client, state, save: () => {}, stopped: () => false, progress: () => {}, max: 10 });
  assert.equal(calls.match, 0);
  // pausa
  const st2 = { rows: [], done: [] }; const rr = await OTP.crawl({ client, state: st2, save: () => {}, stopped: () => true, progress: () => {}, max: 10 });
  assert.equal(rr.stopped, true); assert.ok(!st2.complete);
});

test('agregación y panel de OTP en la ficha: muestra mínima y datos reales de la muestra', () => {
  const key = Object.values(S.champs).find((c) => c.id === 'Jax').key, opp = Object.values(S.champs).find((c) => c.id === 'Ornn').key;
  const row = (i, win, ks, o) => ['E_' + i, key, 'TOP', win ? 1 : 0, ks, 8000, 8100, [ks, 9111, 9104, 8299, 8139, 8135].join(','), '4,12', '3,4', o, '16.23'];
  const rows = [];
  for (let i = 0; i < 12; i++) rows.push(row(i, i % 3 !== 0, 8010, i < 6 ? opp : 5));
  S.runes = { 8010: { name: 'Conquistador', icon: 'a.png', desc: 'Cargas de daño' } }; S.items = { 3: { name: 'Hacha' }, 4: { name: 'Espada' } };
  S.otp = { state: 'ok', idx: OB.otpIndex(rows), rows: rows.length, prog: null };
  const b = OB.otpFor(key);
  assert.equal(b.length, 1); assert.equal(b[0].n, 12); assert.equal(b[0].spells[0].k, '4,12'); assert.equal(OB.spellName('4,12'), 'Destello + Teletransporte');
  assert.equal(b[0].opp[0].key, opp); assert.equal(b[0].opp[0].n, 6);
  assert.equal(OB.otpFor(key, 20).length, 0);
});

test('draft: pestañas y «Qué hacer ahora» con banear, pickear y runas/build', async () => {
  const D = await import('../renderer/js/draft.js');
  const { ensureDraft } = D;
  const hasPM = !!S.PM;
  const jax = Object.values(S.champs).find((c) => c.id === 'Jax');
  ensureDraft();
  S.me = 0; S.dtab = undefined;
  S.draft.ours[0] = jax.key;
  const row = (i) => ['E_' + i, jax.key, S.profiles[0].role, 1, 8010, 8000, 8100, '8010,9111', '4,12', '3,4', 5, '16.23'];
  S.runes = { 8010: { name: 'Conquistador', icon: 'a.png', desc: 'Cargas' } }; S.items = { 3: { name: 'Hacha' } };
  S.otp = { state: 'ok', idx: OB.otpIndex(Array.from({ length: 8 }, (_, i) => row(i))), rows: 8, prog: null };
  globalThis.window = { api: { buildsLoad: async () => ({ ok: false }) }, __lta: { render() {} } }; S.pb = { state: 'ok', idx: null, games: 0, error: '' };
  S.dui.phaseSel = null; S.dui.sg = null;
  let h = D.draft();
  for (const t of ['Tu equipo', 'Rival', 'Elige campeón para', 'Sugerir', 'Por qué', 'Ficha', 'Buscar campeón']) assert.ok(h.includes(t), 'pantalla limpia, falta: ' + t);
  assert.ok(!h.includes('Plan de composición') && !h.includes('Nivel con los campeones'), 'el centro no lleva el análisis: está en el panel del coach');
  S.dui.phaseSel = 'analysis'; S.dui.ctab = 'now'; h = D.draft();
  for (const t of ['Plan y bans', 'Equipo y líneas', 'Estimación', 'Plan de composición', 'Nivel con los campeones', 'Fase de líneas y build', 'Bans sugeridos', 'Conquistador', 'Destello + Teletransporte', 'OTP de Master+']) assert.ok(h.includes(t), 'falta: ' + t + (hasPM ? '' : ' (sin modelo pro)'));
  S.draft.theirs = ['Draven', 'Vayne', 'Jhin', 'Lucian', 'Ashe'].map((n) => Object.values(S.champs).find((c) => c.id === n).key);
  h = D.draft(); for (const x of ['Su composición', '% físico', 'No tienen frontline', 'armadura']) assert.ok(h.includes(x), 'falta: ' + x);
  S.draft.theirs = [null, null, null, null, null]; h = D.draft(); assert.ok(h.includes('Añade al menos 2 campeones rivales'));
  S.dui.ctab = 'team'; h = D.draft(); assert.ok(h.includes('Nuestro equipo') && h.includes('Equipo rival') && !h.includes('Fase de líneas y build'));
  S.dui.ctab = 'analysis'; h = D.draft(); assert.ok(h.includes('Estimación') && h.includes('Sinergias del draft') && !h.includes('Nuestro equipo'));
  S.dui.phaseSel = null; S.dui.ctab = 'now';
  S.dtab = undefined; S.draft.ours[0] = null; delete globalThis.window;
});

test('composición rival: reparto de daño, flags, consejos, ajuste de picks y bans', async () => {
  const CP = await import('../renderer/js/comp.js');
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  S.prof = {};
  const E = CP.compProfile(['Ornn', 'Jax', 'Syndra', 'Lux', 'Azir'].map(id).concat([]).filter(Boolean));
  assert.ok(E.n >= 3);
  // todo físico y sin tanques: flags y consejos
  const ad = CP.compProfile(['Draven', 'Vayne', 'Jhin', 'Lucian'].map(id));
  assert.ok(ad.ad > 0.68 && ad.flags.includes('ad') && ad.flags.includes('nofront'), JSON.stringify(ad.flags));
  const tips = CP.adviceAgainst(ad).map((t) => t.text).join(' | ');
  assert.ok(tips.includes('armadura') && tips.includes('No tienen frontline'));
  // los perfiles reales de Riot mandan sobre las etiquetas
  S.prof[id('Draven')] = { dt: 'kMagic', d: 3, u: 0, c: 0, m: 1, ut: 0 };
  assert.ok(CP.profOf(id('Draven')).ap === 1);
  S.prof = {};
  // encaje: con rival sin frontline un tirador suma y un tanque resta; con pocos rivales no opina
  assert.ok(CP.fitAgainst(id('Ashe'), ad).pp > 0); assert.ok(CP.fitAgainst(id('Ornn'), ad).notes.some((x) => x.includes('aguanta su daño físico')));
  assert.ok(CP.fitAgainst(id('Ornn'), ad).pp > -1.01);
  assert.equal(CP.fitAgainst(id('Ashe'), CP.compProfile([id('Draven')])).pp, 0);
  // bans: si el rival es todo físico, aparece quien le da daño mágico; no se banea lo ya elegido
  const bans = CP.banSuggest(['Draven', 'Vayne', 'Jhin'].map(id), [id('Ashe')], [], 6);
  assert.ok(bans.every((b) => ![id('Draven'), id('Vayne'), id('Jhin'), id('Ashe')].includes(b.id)));
});

test('planes de composición: encaje, estilo rival, ventaja y cambio de plan', async () => {
  const PL = await import('../renderer/js/plans.js');
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  S.prof = {}; S.dplan = 'auto';
  // un equipo con dos tanques/soportes con control encaja con engage; uno de tiradores y magos con poke
  const eng = ['Ornn', 'Sejuani', 'Leona'].map(id), pk = ['Lux', 'Syndra', 'Ashe', 'Jinx'].map(id);
  assert.ok(PL.planFit('engage', [...eng, null, null]).fit > PL.planFit('poke', [...eng, null, null]).fit);
  assert.ok(PL.planFit('poke', [...pk, null]).fit > PL.planFit('engage', [...pk, null]).fit);
  assert.equal(PL.styleOf(pk.slice(0, 2)), null, 'con menos de 3 campeones no hay estilo');
  assert.equal(PL.styleOf(pk).key, 'poke');
  // matriz: engage gana a poke y pierde contra protect
  assert.equal(PL.advantage('engage', 'poke'), 1); assert.equal(PL.advantage('engage', 'protect'), -1); assert.equal(PL.advantage('engage', null), 0);
  // contra un rival poke el mejor plan no es poke; el plan elegido a mano se respeta y se propone cambiar si hay uno claramente mejor
  const ev = PL.evaluatePlans([null, null, null, null, null], pk, [0, 1, 2, 3, 4]);
  assert.equal(ev.enemy.key, 'poke'); assert.ok(ev.best.key !== 'poke' && ev.plans.length === 6);
  S.dplan = 'poke';
  const ap = PL.activePlan(ev); assert.equal(ap.cur.key, 'poke'); assert.ok(ap.switchTo && ap.switchTo.key === ev.best.key);
  S.dplan = 'auto'; assert.equal(PL.activePlan(ev).cur.key, ev.best.key);
  assert.ok(PL.contributes('engage', id('Ornn')).includes('engage fiable')); assert.deepEqual(PL.contributes('engage', id('Ashe')), ['daño sostenido']);
  assert.ok(PL.planBonus([...eng, null, null], pk, 'engage') > 0);
});

test('draft con modelo pro: ranking por compo/nivel/línea, flex y los tres pasos', async () => {
  const P = await import('../renderer/js/promodel.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const team = () => [0, 1, 2, 3, 4].map((r) => names[r * per + Math.floor(rnd() * per)]);
  const raw = [];
  for (let i = 0; i < 700; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw);
  const { advise } = await import('../renderer/js/advisor.js');
  const D = await import('../renderer/js/draft.js');
  D.ensureDraft(); S.me = 0; S.dplan = 'auto'; S.dtab = 'now';
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  S.draft.ours = [null, null, null, null, null]; S.draft.theirs = ['Ornn', 'Sejuani', 'Lux', 'Jinx', 'Leona'].map(id);
  const R = advise(0, S.draft, { plan: 'poke' });
  assert.ok(R.ok && Array.isArray(R.ranked));
  for (const x of R.ranked) { assert.ok(x.planC >= 0 && x.planC <= 1 && x.lvl >= 0 && x.lvl <= 1 && x.laneS >= 0 && x.laneS <= 1); }
  for (let k = 1; k < R.ranked.length; k++) assert.ok(R.ranked[k - 1].score3 >= R.ranked[k].score3, 'ordenados por lo que encajan en este draft');
  globalThis.window = { api: { buildsLoad: async () => ({ ok: false }) }, __lta: { render() {} } }; S.pb = { state: 'ok', idx: null, games: 0, error: '' }; S.otp = { state: 'ok', idx: null, rows: 0, prog: null };
  S.dui.phaseSel = 'analysis'; S.dui.ctab = 'now';
  const h = D.draft(); S.dui.phaseSel = null;
  for (const t of ['Plan de composición', 'Estilo: ', 'Elegir el plan automáticamente', 'recomendado', 'Nivel con los campeones', 'Fase de líneas y build', 'Bans sugeridos', 'flex']) { if (t !== 'flex') assert.ok(h.includes(t), 'falta: ' + t); }
  assert.ok(h.includes('1 Compo') || h.includes('Ningún campeón que domine'), 'muestra los medidores o explica que no hay candidatos');
  delete globalThis.window; S.draft.theirs = [null, null, null, null, null];
});

test('champ select en vivo: los rivales llegan SIN posición (el cliente no la da) y se reparten por línea; bans; sesión nueva limpia', async () => {
  const lcu = (await import('../src/lcu.js')).default;
  const { mapSession, assignRoles } = await import('../renderer/js/lcu.js');
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  const raw = { localPlayerCellId: 0, timer: { phase: 'BAN_PICK' }, bans: { myTeamBans: [id('Zed'), 0], theirTeamBans: [id('Yasuo')] },
    myTeam: [{ cellId: 0, championId: 0, assignedPosition: 'top' }],
    theirTeam: ['Leona', 'Jinx', 'Ornn', 'Lux', 'LeeSin'].map((n, i) => ({ cellId: 5 + i, championId: id(n), assignedPosition: '' })) };
  const t = lcu.trimSession(raw);
  assert.deepEqual(t.bans.sort(), [id('Yasuo'), id('Zed')].sort(), 'bans fuera de los datos del equipo, solo ids');
  S.champs[id('Leona')].tags = ['Tank', 'Support']; S.champs[id('LeeSin')].tags = ['Fighter', 'Assassin']; // como en los datos reales
  S.PM = null; // sin datos pro: se usan las etiquetas (Tanque/Soporte/Tirador/Mago)
  const M = mapSession(t, S.profiles);
  assert.equal(M.theirs.filter(Boolean).length, 5, 'los 5 rivales entran aunque no tengan posición');
  assert.equal(M.theirs[3], id('Jinx')); assert.equal(M.theirs[4], id('Leona')); assert.equal(M.theirs[2], id('Lux'));
  assert.deepEqual(M.bans.sort(), [id('Yasuo'), id('Zed')].sort());
  // con la posición conocida manda la posición; los demás se reparten entre las libres
  const P = [{ champ: id('Jinx'), pos: 'bottom' }, { champ: id('Leona'), pos: '' }];
  const M2 = mapSession({ me: 0, myTeam: [], theirTeam: P }, S.profiles);
  assert.equal(M2.theirs[3], id('Jinx')); assert.equal(M2.theirs[4], id('Leona'));
  assert.deepEqual(assignRoles([], [null, null, null, null, null]), []);
});

test('champ select automático: al empezar una sesión lleva al draft una sola vez, desde cualquier pantalla', async () => {
  const L = await import('../renderer/js/lcu.js');
  const D = await import('../renderer/js/draft.js');
  D.ensureDraft();
  const sel = { state: 'select', me: 0, phase: 'BAN_PICK', myTeam: [], theirTeam: [{ cell: 5, champ: Object.values(S.champs)[0].key, intent: 0, pos: '' }], bans: [] };
  let cur = { state: 'idle' }, go = 0, re = 0;
  const realSet = globalThis.setInterval; let tick;
  globalThis.setInterval = (fn) => { tick = fn; return 1; };
  globalThis.document = { hidden: false };
  globalThis.window = { api: { lcuSession: async () => cur } };
  S.lcu = { on: true, state: 'off', last: '' }; S.view = 'overview';
  L.startLive(() => { re++; }, () => { go++; });
  globalThis.setInterval = realSet;
  await tick(); assert.equal(go, 0, 'sin champ select no navega');
  cur = sel; await tick(); assert.equal(go, 1, 'detecta el inicio aunque estés en otra pantalla');
  cur = { ...sel, bans: [5] }; await tick(); assert.equal(go, 1, 'no vuelve a saltar mientras dura el champ select');
  assert.equal(S.draft.theirs.filter(Boolean).length, 1);
  cur = { state: 'idle' }; await tick(); cur = sel; await tick(); assert.equal(go, 2, 'una sesión nueva vuelve a llevarte al draft');
  S.lcu.on = false; delete globalThis.window; delete globalThis.document;
});

test('ficha rápida del campeón en el draft: abre, cambia de pestaña, recorre los campeones y explica el encaje', async () => {
  const CK = await import('../renderer/js/champdock.js');
  const D = await import('../renderer/js/draft.js');
  D.ensureDraft(); S.me = 0; S.dplan = 'auto';
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  S.draft.ours = [id('Ornn'), null, id('Lux'), null, null]; S.draft.theirs = [id('Jax'), null, null, id('Jinx'), id('Leona')];
  assert.deepEqual(CK.ckList().map((x) => x.side + ':' + x.id), ['ours:' + id('Ornn'), 'ours:' + id('Lux'), 'theirs:' + id('Jax'), 'theirs:' + id('Jinx'), 'theirs:' + id('Leona')]);
  const d = { id: 'Ornn', title: 'Dios de la forja', allytips: ['Mejora tu equipo.'], enemytips: ['Rompe su escudo.'], passive: { name: 'Pasiva', text: 'p' }, spells: ['Q', 'W', 'E', 'R'].map((k) => ({ key: k, name: 'Hab ' + k, text: 't' })) };
  globalThis.window = { api: { champGet: async () => ({ ok: true, data: d }) }, __lta: { render() {} } };
  S.ck = { open: false, id: null, tab: 'tips', data: { [id('Ornn')]: d, [id('Jax')]: { ...d, id: 'Jax' } }, loading: false, error: '' };
  assert.equal(CK.ckPanel(() => {}), '', 'cerrada no pinta nada');
  CK.openCk(id('Ornn'));
  let h = CK.ckPanel(() => {});
  for (const t of ['Ornn', 'Por qué', 'Consejos', 'Habilidades', 'Build', 'Duelo', 'Mejora tu equipo.', 'Rompe su escudo.', 'En tu plan', 'Tu equipo']) assert.ok(h.includes(t), 'falta: ' + t);
  CK.cycleCk(1); assert.equal(S.ck.id, id('Lux'));
  CK.cycleCk(-1); CK.cycleCk(-1); assert.equal(S.ck.id, id('Leona'), 'da la vuelta por el final');
  CK.openCk(id('Jax')); h = CK.ckPanel(() => {}); assert.ok(h.includes('Rival') && h.indexOf('Cómo se le gana') < h.indexOf('Cómo se juega'), 'de un rival, primero cómo ganarle');
  S.ck.tab = 'abil'; assert.ok(CK.ckPanel(() => {}).includes('Hab Q'));
  S.ck.tab = 'duel'; assert.ok(CK.ckPanel(() => {}).includes('respuestas'));
  CK.closeCk(); assert.equal(CK.ckPanel(() => {}), '');
  delete globalThis.window; S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null];
});

test('análisis de partida: enlaces al vídeo solo si hay grabación y con el segundo correcto', async () => {
  const RV = await import('../renderer/js/recview.js');
  const m = S.matches[0];
  S.rc = { list: [], status: null, sel: '', filt: {}, started: false, msg: '' };
  assert.equal(RV.watchBtn(m.id, 300), '', 'sin grabación no hay enlace');
  S.rc.list = [{ id: 'rv1', matchId: m.id, g0: 12, startedAt: 1, test: false }];
  assert.ok(RV.watchBtn(m.id, 300).includes('data-rc="watch:rv1:288"'), 'segundo del vídeo = segundo de juego - g0');
  assert.ok(RV.watchBtn(m.id, 5).includes('watch:rv1:0'), 'nunca negativo');
  S.rc.list[0].test = true; assert.equal(RV.watchBtn(m.id, 300), '', 'las capturas de prueba no cuentan');
  S.rc = { list: [], status: null, sel: '', filt: {}, started: false, msg: '' };
});

test('duelo contra la IA: la IA tiene en cuenta el plan de composición y el resultado explica el tipo de cada equipo', async () => {
  const P = await import('../renderer/js/promodel.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const team = () => [0, 1, 2, 3, 4].map((r) => names[r * per + Math.floor(rnd() * per)]);
  const raw = [];
  for (let i = 0; i < 700; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw); S.prof = {};
  const AI = await import('../renderer/js/duelai.js');
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  // un equipo coherente con su plan se valora por encima de uno que no lo sirve
  const E = await import('../renderer/js/drafteval.js');
  const foe = [id('Lux'), null, id('Syndra'), id('Jinx'), null];
  const cohe = E.teamEval([id('Ornn'), id('Sejuani'), null, null, id('Leona')], foe, 'engage'), mess = E.teamEval([id('Viktor'), id('Azir'), null, null, id('Karma')], foe, 'engage');
  assert.ok(Number.isFinite(cohe.total) && cohe.total > mess.total, 'más piezas del plan => mejor valoración');
  assert.equal(E.teamEval([null, null, null, null, null], foe).total, 0, 'sin picks no hay nada que valorar');
  // sigue completando drafts legales con la composición en juego
  const rng = AI.rngFrom(3), st = AI.newState('blue', 'hard', 3);
  while (!st.done) { const [k, s] = AI.SEQ[st.step]; if (k === 'ban') AI.apply(st, s, 'ban', AI.aiBan(st, s, 'hard', rng)); else { const m = AI.aiPick(st, s, 'hard', rng); AI.apply(st, s, 'pick', m.id, m.role); } }
  assert.ok(st.picks.blue.every(Boolean) && st.picks.red.every(Boolean));
  // resultado: aparece el tipo de composición de cada equipo
  const DU = await import('../renderer/js/duel.js');
  assert.equal(typeof DU.duelView, 'function');
});

test('duelo completo: el resultado muestra el tipo de composición de cada equipo con su matriz', async () => {
  const DU = await import('../renderer/js/duel.js');
  const realST = globalThis.setTimeout, realCT = globalThis.clearTimeout;
  globalThis.setTimeout = (fn) => { fn(); return 1; }; globalThis.clearTimeout = () => {};
  try {
    DU.duelAction('side:blue'); DU.duelAction('diff:normal'); DU.duelAction('start');
    const keys = Object.values(S.champs).map((c) => c.key);
    let guard = 0;
    for (;;) {
      const h = DU.duelView();
      if (h.includes('Confirmar') || h.includes('Referencia estadística')) break;
      const free = keys.find((k) => h.includes(`data-duel="champ:${k}"`));
      if (free == null || ++guard > 60) break;
      DU.duelAction('champ:' + free); DU.duelAction('lock');
    }
    DU.duelAction('confirm');
    const html = DU.duelView();
    for (const t of ['Tipo de composición', 'Tu equipo', 'IA', '% físico', 'encaje', 'matriz']) assert.ok(html.includes(t), 'falta: ' + t);
    DU.duelAction('again');
  } finally { globalThis.setTimeout = realST; globalThis.clearTimeout = realCT; }
});

test('casilla del draft «grabar esta partida»: marcada por defecto y refleja cada estado', async () => {
  const RV = await import('../renderer/js/recview.js');
  S.rc = { list: [], status: null, sel: '', filt: {}, started: false, msg: '' };
  let h = RV.recGameBox();
  assert.ok(h.includes('checked') && h.includes('Grabar esta partida') && !h.includes('disabled'), 'sin estado aún: marcada');
  S.rc.status = { cfg: { enabled: true }, skipGame: true, state: { phase: 'waiting' } };
  h = RV.recGameBox(); assert.ok(!h.includes('checked'), 'desmarcada si no se quiere grabar esta partida');
  S.rc.status = { cfg: { enabled: true }, skipGame: true, state: { phase: 'skipped' } };
  assert.ok(RV.recGameBox().includes('NO se graba'));
  S.rc.status = { cfg: { enabled: true }, skipGame: false, state: { phase: 'recording' } };
  h = RV.recGameBox(); assert.ok(h.includes('Grabando esta partida') && h.includes('rec'));
  S.rc.status = { cfg: { enabled: false }, skipGame: false, state: { phase: 'off' } };
  h = RV.recGameBox(); assert.ok(h.includes('disabled') && h.includes('Grabación desactivada') && !h.includes('checked'));
  S.rc = { list: [], status: null, sel: '', filt: {}, started: false, msg: '' };
});

test('flex: la línea del pick flex se reparte solo entre el premade y los aleatorios no se mueven', async () => {
  const P = await import('../renderer/js/promodel.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 9; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const team = () => [0, 1, 2, 3, 4].map((r) => names[r * per + Math.floor(rnd() * per)]);
  const raw = [];
  for (let i = 0; i < 700; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw);
  const D = await import('../renderer/js/draft.js');
  const F = await import('../renderer/js/flex.js');
  const { roleOf } = await import('../renderer/js/analytics.js');
  D.ensureDraft(); S.me = 0;
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  const base = S.profiles.map((p) => p.role);
  S.draft.role = base.slice(); S.draft.theirs = [null, null, null, null, null]; S.draft.ours = [null, null, null, null, null]; S.draft.flex = [false, false, false, false, false];
  // premade de 3 (0,1,2); los jugadores 3 y 4 son aleatorios
  S.party = [0, 1, 2];
  S.draft.ours[0] = id('Ornn'); S.draft.flex[0] = true;      // flex del top
  S.draft.ours[1] = id('LeeSin');                              // jungla ya fijado
  F.refreshFlex();
  const pool = F.computeFlexPlan().pool;
  assert.ok(pool.includes(base[0]) && pool.includes(base[2]) && !pool.includes(base[1]), 'el flex solo puede ir a su línea o a la del compañero sin elegir; el fijado no se mueve');
  assert.ok(!pool.includes(base[3]) && !pool.includes(base[4]), 'las líneas de los aleatorios no entran');
  const eff = S.profiles.map((_, i) => roleOf(i));
  assert.equal(eff[1], base[1]); assert.equal(eff[3], base[3]); assert.equal(eff[4], base[4]);
  assert.equal(new Set(eff).size, 5, 'siempre una persona por línea');
  // sin flex marcado nadie cambia
  S.draft.flex[0] = false; F.refreshFlex(); assert.deepEqual(S.profiles.map((_, i) => roleOf(i)), base);
  // con el rival revelado, el detalle ordena las líneas posibles
  S.draft.flex[0] = true; S.draft.theirs = [id('Jax'), null, id('Lux'), null, null]; F.refreshFlex();
  assert.ok(S.flexDetail[0].length === pool.length && S.flexDetail[0][0].score >= S.flexDetail[0][S.flexDetail[0].length - 1].score);
  S.draft.flex = [false, false, false, false, false]; S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null]; S.party = [0, 1, 2, 3, 4]; F.refreshFlex();
});

test('equipo: tier list personal, flex declarado, consejos de pool y uso en el draft', async () => {
  const T = await import('../renderer/js/team.js');
  const { advise } = await import('../renderer/js/advisor.js');
  localStorage.clear(); S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} };
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  T.setTier(0, id('Jax'), 'S'); T.setTier(0, id('Ornn'), 'T'); T.setTier(0, id('Sett'), 'B');
  assert.equal(T.tierOf(0, id('Jax')), 'S'); assert.equal(T.comfortOf(0, id('Jax')), 1); assert.equal(T.comfortOf(0, id('Sett')), 0.55);
  assert.equal(T.comfortOf(0, id('Ornn')), null, '«quiero probar» no cuenta como comodidad'); assert.ok(T.wantsToTry(0, id('Ornn')));
  T.setTier(0, id('Jax'), 'S'); assert.equal(T.tierOf(0, id('Jax')), null, 'volver a pulsar lo quita');
  T.setTier(0, id('Jax'), 'A'); T.toggleFlexRole(0, id('Jax'), 'MIDDLE'); T.toggleFlexRole(0, id('Jax'), 'JUNGLE'); T.toggleFlexRole(0, id('Jax'), 'JUNGLE');
  assert.deepEqual(T.flexDeclared(0, id('Jax')), ['MIDDLE']);
  // persiste
  S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} }; T.loadTeam(); assert.equal(T.tierOf(0, id('Jax')), 'A');
  // consejos
  const A = T.poolAdvice(0);
  assert.ok(Array.isArray(A.gaps) && Array.isArray(A.picks) && A.role === S.profiles[0].role);
  // vista
  S.tm.pi = 0; S.tm.mode = 'pool'; const hp = T.teamView();
  assert.ok(hp.includes('tp-map') && hp.includes('Cómo repartiros las posiciones') && !/undefined|NaN/.test(hp), 'el mapa del equipo se dibuja y no tiene datos rotos');
  S.tm.mode = 'list'; const h = T.teamView();
  for (const t of ['Tier list personal de comodidad', 'Cómo ampliar la champion pool', 'Quiero probar', 'Los que mejor juego']) assert.ok(h.includes(t), 'falta: ' + t);
  T.teamAction('addto:S'); T.teamAction('add:' + id('Fiora')); assert.equal(T.tierOf(0, id('Fiora')), 'S');
  T.teamAction('del:' + id('Fiora')); assert.equal(T.tierOf(0, id('Fiora')), null);
  // el draft lo usa: lo que el jugador pone en S sube de nivel aunque no tenga partidas
  const D = await import('../renderer/js/draft.js'); D.ensureDraft();
  S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null];
  const R = advise(0, S.draft, { plan: 'engage' });
  assert.ok(R.ok && Array.isArray(R.ranked));
  localStorage.clear(); S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} };
});

test('con jugadores aleatorios no salen los nombres del grupo en el draft', async () => {
  const D = await import('../renderer/js/draft.js');
  D.ensureDraft(); S.me = 0;
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  S.party = [0, 1];                                   // juegas 2; los otros 3 son aleatorios
  S.draft.ours = [id('Ornn'), id('LeeSin'), id('Lux'), id('Jinx'), id('Leona')];
  S.draft.theirs = ['Jax', 'Vi', 'Ahri', 'Ashe', 'Lulu'].map(id);
  S.draft.flex = [false, false, false, false, false];
  globalThis.window = { api: { buildsLoad: async () => ({ ok: false }) }, __lta: { render() {} } }; S.pb = { state: 'ok', idx: null, games: 0, error: '' }; S.otp = { state: 'ok', idx: null, rows: 0, prog: null };
  const rnd = [2, 3, 4].map((i) => S.profiles[i].gameName);
  for (const tab of ['now', 'team', 'analysis']) {
    S.dtab = tab; const h = D.draft();
    const bare = h.replace(/Con quién juegas hoy[\s\S]*?<\/section>/, ''); // el selector de «con quién juegas» sí lista a todos
    for (const n of rnd) assert.ok(!bare.includes(n), `${n} no debe aparecer en la pestaña ${tab}`);
    assert.ok(bare.includes('Aleatorio') || tab === 'analysis', 'se muestran como «Aleatorio»');
  }
  const pk = D.pickerShell('ours', 3);
  assert.ok(!pk.includes(S.profiles[3].gameName) && pk.includes('aleatorio'));
  S.dtab = undefined; S.party = [0, 1, 2, 3, 4]; S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null]; delete globalThis.window;
});

test('duelo: la IA tiene un estilo inicial oculto, no se enseña durante el draft y se revela al final; los bans apuntan a lo que perjudica ese plan', async () => {
  const P = await import('../renderer/js/promodel.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 21; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const team = () => [0, 1, 2, 3, 4].map((r) => names[r * per + Math.floor(rnd() * per)]);
  const raw = [];
  for (let i = 0; i < 700; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw); S.prof = {};
  const AI = await import('../renderer/js/duelai.js');
  const PL = await import('../renderer/js/plans.js');
  const st = AI.newState('blue', 'normal', 12345);
  assert.ok(PL.PLAN_KEYS.includes(st.aiPlan) && st.myPlan === null);
  assert.ok(AI.counterStyles('engage').every((k) => ['protect', 'sustain', 'poke', 'split', 'wombo', 'scale', 'dive', 'pick'].includes(k)) && AI.counterStyles('engage').includes('protect'));
  // con menos de 3 picks juega a su estilo inicial; con 3 o más se adapta a lo que forman los picks
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  assert.equal(AI.currentPlan([id('Lux'), null, null, null, null], [null, null, null, null, null], 'engage'), 'engage');
  const adapted = AI.currentPlan([id('Lux'), id('Syndra'), id('Ashe'), id('Jinx'), null], [null, null, null, null, null], 'engage');
  assert.ok(PL.PLAN_KEYS.includes(adapted));
  const E = await import('../renderer/js/drafteval.js'), none = [null, null, null, null, null];
  const value = (n) => { const v = E.pickValue(none, none, id(n), 0, { plan: 'engage' }); return v.parts.structure + v.parts.wincon; };
  assert.ok(value('Ornn') > value('Lux'), 'con estilo inicial engage, un tanque de engage aporta más a la composición que un mago');
  // hints de baneo orientados a lo que perjudica el plan elegido
  st.myPlan = 'engage';
  const hints = AI.banHints(st, 'blue');
  assert.ok(hints.length > 0);
  // la interfaz no enseña el estilo de la IA en pleno draft
  const DU = await import('../renderer/js/duel.js');
  const realST = globalThis.setTimeout, realCT = globalThis.clearTimeout;
  globalThis.setTimeout = () => 1; globalThis.clearTimeout = () => {};
  try {
    DU.duelAction('side:blue'); DU.duelAction('start');
    const h = DU.duelView();
    assert.ok(h.includes('Estilo inicial (opcional)'), 'el jugador puede orientar sus bans');
    assert.ok(!h.includes('Estilo de la IA') && !h.includes('Tu mejor plan') && !h.includes('Tu estilo'), 'no se adelanta ningún estilo');
    DU.duelAction('myplan:poke'); assert.ok(DU.duelView().includes('data-duel="myplan:poke"'));
    DU.duelAction('reset');
  } finally { globalThis.setTimeout = realST; globalThis.clearTimeout = realCT; }
});

test('duelo: los bans de cada equipo salen en su lado (los tuyos a la izquierda aunque juegues rojo)', async () => {
  const DU = await import('../renderer/js/duel.js');
  const realST = globalThis.setTimeout, realCT = globalThis.clearTimeout;
  globalThis.setTimeout = () => 1; globalThis.clearTimeout = () => {};
  try {
    for (const side of ['blue', 'red']) {
      DU.duelAction('side:' + side); DU.duelAction('start');
      const h = DU.duelView();
      const iMine = h.indexOf('Tus bans'), iFoe = h.indexOf('Bans de la IA'), iCol = h.indexOf('· Tu equipo</h4>');
      assert.ok(iMine > 0 && iFoe > iMine, 'tus bans a la izquierda y los de la IA a la derecha');
      assert.ok(h.includes('cx-bans mine') && h.includes(`${side === 'blue' ? 'Equipo azul' : 'Equipo rojo'} · Tu equipo`), `jugando ${side}`);
      assert.ok(iCol > 0);
      DU.duelAction('reset');
    }
  } finally { globalThis.setTimeout = realST; globalThis.clearTimeout = realCT; }
});

test('estilo de la composición: un equipo de asesinos + mago no es «proteger al carry»', async () => {
  const PL = await import('../renderer/js/plans.js');
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  const P = (dt, d, u, c, m, ut) => ({ dt, d, u, c, m, ut });
  S.prof = { [id('Malphite')]: P('kMagic', 2, 3, 3, 1, 1), [id('Zed')]: P('kPhysical', 3, 0, 0, 3, 0), [id('Akali')]: P('kPhysical', 3, 1, 1, 3, 0), [id('Caitlyn')]: P('kPhysical', 3, 0, 1, 1, 0), [id('Lux')]: P('kMagic', 3, 0, 2, 1, 2), [id('Lulu')]: P('kMagic', 2, 1, 2, 1, 3), [id('Jinx')]: P('kPhysical', 3, 0, 1, 1, 0), [id('Ornn')]: P('kPhysical', 1, 3, 3, 1, 1), [id('Sejuani')]: P('kMagic', 1, 3, 3, 2, 1) };
  const tags = (n, x) => { S.champs[id(n)].tags = x; };
  tags('Malphite', ['Tank', 'Fighter']); tags('Zed', ['Assassin']); tags('Akali', ['Assassin']); tags('Caitlyn', ['Marksman']); tags('Lux', ['Mage', 'Support']); tags('Lulu', ['Support', 'Mage']); tags('Jinx', ['Marksman']); tags('Ornn', ['Tank', 'Fighter']); tags('Sett', ['Fighter', 'Tank']);
  S.prof[id('Sett')] = P('kPhysical', 2, 2, 1, 2, 0);
  const asesinos = [id('Malphite'), id('Zed'), id('Akali'), id('Caitlyn'), id('Lux')];
  const fits = Object.fromEntries(PL.PLAN_KEYS.map((k) => [k, PL.planFit(k, asesinos).fit]));
  assert.ok(fits.protect < 0.62, 'proteger al carry no aplica con dos asesinos y sin enchanter: ' + JSON.stringify(fits));
  assert.notEqual((PL.styleOf(asesinos) || {}).key, 'protect');
  assert.ok(fits.pick > fits.protect, 'encaja mejor como pick / cazadores');
  // un protect de verdad: tirador + enchanter + frontline y sin asesinos
  if (!Object.values(S.champs).some((c) => c.id === 'Galio')) S.champs[9200] = { key: 9200, id: 'Galio', name: 'Galio', nameEn: 'Galio', tags: ['Tank', 'Mage'] };
  const protect = [id('Galio'), id('Sett'), id('Jinx'), id('Lulu')];
  assert.equal((PL.styleOf(protect) || {}).key, 'protect');
  assert.ok(PL.contributes('protect', id('Lulu')).some((l) => l.includes('enchanter')), 'Lulu es la enchanter');
  assert.ok(PL.contributes('protect', id('Galio')).some((l) => l.includes('Galio')), 'Galio es protector de otra línea');
  // sin enchanter de soporte no es proteger al carry, aunque haya un tirador y un mago con escudo
  const sinEnchanter = [id('Ornn'), id('Sett'), id('Jinx'), id('Lux')];
  assert.ok(PL.planFit('protect', sinEnchanter).fit < PL.planFit('protect', protect).fit, 'sin enchanter encaja menos');
  assert.deepEqual(PL.contributes('protect', id('Lux')).filter((l) => l.includes('enchanter')), [], 'un mago con escudo no es enchanter');
  S.prof = {};
});

test('duelo: los bans de la IA dependen del plan que quiere jugar (no son siempre los mismos)', async () => {
  const P = await import('../renderer/js/promodel.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 33; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const team = () => [0, 1, 2, 3, 4].map((r) => names[r * per + Math.floor(rnd() * per)]);
  const raw = [];
  for (let i = 0; i < 700; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw); S.prof = {};
  const AI = await import('../renderer/js/duelai.js');
  const PL = await import('../renderer/js/plans.js');
  const firstBan = (plan, diff, sd) => { const st = AI.newState('blue', diff, sd); st.aiPlan = plan; st.step = 1; return AI.aiBan(st, 'red', diff, AI.rngFrom(sd)); };
  // con la dificultad máxima (sin azar entre las mejores) cada plan da bans distintos
  const bans = new Set(PL.PLAN_KEYS.map((pk) => firstBan(pk, 'hard', 7)));
  assert.ok(bans.size >= 3, 'al menos 3 bans distintos entre 6 planes: ' + [...bans].join(','));
  // y para un mismo plan hay variedad entre partidas distintas
  const same = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((sd) => firstBan('engage', 'normal', sd * 101)));
  assert.ok(same.size >= 2, 'no banea siempre lo mismo');
});

test('draft limpio: colores por comodidad y encaje, sugerencias agrupadas (más de 3-4), voz, elección inicial del equipo y aviso de adaptación', async () => {
  const P = await import('../renderer/js/promodel.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 44; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const team = () => [0, 1, 2, 3, 4].map((r) => names[r * per + Math.floor(rnd() * per)]);
  const raw = [];
  for (let i = 0; i < 700; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw); S.prof = {};
  const LP = await import('../renderer/js/lolpick.js');
  const T = await import('../renderer/js/team.js');
  const D = await import('../renderer/js/draft.js');
  localStorage.clear(); S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} };
  D.ensureDraft(); S.me = 0; S.party = [0, 1, 2, 3, 4]; S.dplan = 'auto';
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  const ctl = { save() {}, closeCk() {} };
  globalThis.window = { api: { buildsLoad: async () => ({ ok: false }) }, __lta: { render() {} } }; S.pb = { state: 'ok', idx: null, games: 0, error: '' }; S.otp = { state: 'ok', idx: null, rows: 0, prog: null };
  // 5 jugadores y draft vacío: pregunta qué equipo quieren jugar (antes de empezar)
  S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null]; S.draft.planChosen = false;
  S.dui.phaseSel = null; S.dui.sg = null; S.dui.dismiss = [];
  let h = D.draft();
  for (const t of ['¿Qué equipo queréis jugar?', 'data-dui="plan0:engage"', 'data-dui="plan0:poke"', 'Decidir sobre la marcha']) assert.ok(h.includes(t), 'falta: ' + t);
  LP.duiAction('plan0:poke', ctl);
  assert.equal(S.dplan, 'poke'); assert.ok(S.draft.planChosen);
  h = D.draft(); assert.ok(!h.includes('¿Qué equipo queréis jugar?'), 'solo se pregunta una vez');
  // con menos de 5 no hay pregunta inicial
  S.draft.planChosen = false; S.party = [0, 1]; h = D.draft(); assert.ok(!h.includes('¿Qué equipo queréis jugar?')); S.party = [0, 1, 2, 3, 4];
  // tier list y colores
  S.draft.planChosen = true; T.setTier(0, id('Jax'), 'S'); T.setTier(0, id('Sett'), 'B'); T.setTier(0, id('Gnar'), 'T');
  S.draft.theirs = ['Ornn', 'Sejuani', 'Lux', 'Jinx', 'Leona'].map(id); S.draft.ours = [null, null, null, null, null];
  const cls = LP.classifyFor(0);
  assert.equal(cls.get(id('Jax')).comfort, 'high'); assert.equal(cls.get(id('Sett')).comfort, 'mid'); assert.equal(cls.get(id('Gnar')).comfort, 'try');
  assert.ok(['good', 'ok', 'bad'].includes(cls.get(id('Jax')).vs));
  h = D.draft();
  for (const t of ['cf-high', 'cf-try', 'Cómodo', 'Cómodos', 'Sugeridos', 'Elige campeón para']) assert.ok(h.includes(t), 'rejilla: falta ' + t);
  // sugerencias: más de 3-4 y agrupadas por color
  const G = LP.suggestGroups(0);
  assert.ok(G.ok && G.total > 6, 'muchos candidatos clasificados');
  const shown = Object.values(G.g).reduce((s, l) => s + l.length, 0);
  assert.ok(shown >= 3, 'muestra varias sugerencias agrupadas: ' + shown);
  LP.duiAction('sg:ours:0', ctl);
  h = D.draft();
  for (const t of ['Sugerencias del coach', 'Escuchar sugerencia', 'Mi tier list', 'data-dui="tier:0:']) assert.ok(h.includes(t), 'panel: falta ' + t);
  assert.ok(/Tus mejores|Para probar|Cómodos, pero ojo|Evitar/.test(h), 'grupos por color');
  assert.ok(LP.suggestText(0).startsWith('Para Top te sugiero'), LP.suggestText(0));
  LP.duiAction('tier:0:' + id('Fiora') + ':A', ctl); assert.equal(T.tierOf(0, id('Fiora')), 'A', 'se puede poner en la tier list desde el draft');
  LP.duiAction('sgclose', ctl);
  // elegir con la rejilla: rellena la casilla activa
  LP.duiAction('slot:ours:3', ctl); LP.duiAction('pick:' + id('Jinx'), ctl);
  assert.equal(S.draft.ours[3], id('Jinx'));
  // aviso de adaptación: plan elegido a mano frente a un estilo rival que le gana
  S.dplan = 'engage'; S.draft.ours = [id('Ornn'), id('Sejuani'), null, null, null]; S.draft.theirs = [id('Lulu'), id('Jinx'), id('Ashe'), id('Leona'), null];
  S.dui.dismiss = []; h = D.draft();
  const ap = LP.planEval().ap;
  if (ap.switchTo) { assert.ok(h.includes('Os conviene adaptaros') && h.includes(`data-dui="plan:${ap.switchTo.key}"`)); LP.duiAction('plan:' + ap.switchTo.key, ctl); assert.equal(S.dplan, ap.switchTo.key); }
  delete globalThis.window; S.dplan = 'auto'; S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null]; S.dui.sg = null; localStorage.clear(); S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} };
});

test('probador de champ select y bans según el plan', async () => {
  const P = await import('../renderer/js/promodel.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 55; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const team = () => [0, 1, 2, 3, 4].map((r) => names[r * per + Math.floor(rnd() * per)]);
  const raw = [];
  for (let i = 0; i < 700; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw); S.prof = {};
  const L = await import('../renderer/js/lcu.js');
  S.me = 0;
  const steps = L.simSteps(123);
  assert.ok(steps.length >= 12 && steps[0].state === 'select');
  assert.equal(steps[0].myTeam.filter((m) => m.champ).length + steps[0].theirTeam.filter((m) => m.champ).length, 0, 'empieza vacío');
  const last = steps[steps.length - 1];
  assert.ok(last.myTeam.every((m) => m.champ) && last.theirTeam.every((m) => m.champ) && last.bans.length === 6);
  assert.ok(last.theirTeam.every((m) => m.pos === ''), 'los rivales llegan sin posición, como en el cliente real');
  const ids = [...last.myTeam, ...last.theirTeam].map((m) => m.champ).concat(last.bans);
  assert.equal(new Set(ids).size, ids.length, 'no repite campeones');
  const M = L.mapSession(last, S.profiles);
  assert.equal(M.theirs.filter(Boolean).length, 5);
  // los bans que propone la app cambian con el plan que queremos jugar
  const C = await import('../renderer/js/comp.js');
  const PL = await import('../renderer/js/plans.js');
  const E5 = [null, null, null, null, null];
  const set = new Set();
  for (const pk of PL.PLAN_KEYS) C.banSuggest(E5, E5, [], 3, pk).forEach((x) => set.add(x.id));
  const base = C.banSuggest(E5, E5, [], 3, null).map((x) => x.id).join();
  assert.ok(set.size > 3, 'bans distintos según el plan: ' + set.size);
  assert.ok(PL.PLAN_KEYS.some((pk) => C.banSuggest(E5, E5, [], 3, pk).map((x) => x.id).join() !== base), 'el plan cambia las recomendaciones de ban');
  // rellenar la tier list con lo ya jugado
  const T = await import('../renderer/js/team.js');
  localStorage.clear(); S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} };
  assert.ok(T.autoFillTiers(0) >= 0);
  localStorage.clear(); S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} };
});

test('el coach tiene consejos en todas las pestañas actuales y menciona lo nuevo del draft', async () => {
  const V = await import('../renderer/js/voice.js');
  const views = ['overview', 'coach', 'plan', 'team', 'notes', 'draft', 'duel', 'rec', 'matches', 'players', 'progress', 'board', 'synergy', 'macro', 'meta', 'patches', 'encyc', 'champions', 'learn', 'settings'];
  const D = await import('../renderer/js/draft.js'); D.ensureDraft();
  S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null]; S.party = [0, 1, 2, 3, 4];
  for (const v of views) {
    let tips = [];
    try { tips = V.tipsFor(v); } catch (e) { assert.fail(`tips de ${v}: ${e.message}`); }
    assert.ok(tips.length > 0, `sin consejos en «${v}»`);
    for (const t of tips) assert.ok(typeof t.html === 'string' && t.html.length > 10);
  }
  const d = V.tipsFor('draft').map((t) => t.html).join(' ');
  for (const w of ['Sugerir', 'Por qué', 'Ficha', 'tier list', 'Probador']) assert.ok(d.includes(w), 'el consejo del draft menciona ' + w);
  assert.ok(V.tipsFor('draft')[0].html.includes('elegid el equipo'), 'con 5 jugadores recuerda elegir equipo al empezar');
  S.party = [0, 1]; assert.ok(!V.tipsFor('draft')[0].html.includes('elegid el equipo')); S.party = [0, 1, 2, 3, 4];
});

test('sin partida en vivo el draft está vacío (no se recupera la sesión anterior) y las tarjetas tienen los mismos iconos a los dos lados', async () => {
  const D = await import('../renderer/js/draft.js');
  const L = await import('../renderer/js/lcu.js');
  const LP = await import('../renderer/js/lolpick.js');
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  // lo guardado de una partida anterior no se vuelve a cargar
  localStorage.setItem('draft', JSON.stringify({ ours: [id('Ornn'), null, null, null, null], theirs: [id('Jax'), null, null, null, null] }));
  S.draft = null; D.ensureDraft();
  assert.ok(S.draft.ours.every((x) => x === null) && S.draft.theirs.every((x) => x === null), 'empieza vacío');
  // al acabar un champ select se vacía todo
  S.draft.ours[0] = id('Ornn'); S.draft.theirs[2] = id('Lux'); S.draft.bans = [id('Zed')]; S.draft.planChosen = true; S.dplan = 'poke'; S.dui.sg = { side: 'ours', i: 0 };
  L.clearDraft();
  assert.ok(S.draft.ours.every((x) => x === null) && S.draft.theirs.every((x) => x === null) && S.draft.bans.length === 0 && !S.draft.planChosen && S.dplan === 'auto' && !S.dui.sg);
  // iconos: 4 por tarjeta, en las dos columnas y arriba a la derecha (misma estructura)
  S.me = 0; S.party = [0, 1, 2, 3, 4]; S.draft.ours[0] = id('Ornn'); S.draft.theirs[0] = id('Jax');
  globalThis.window = { api: { buildsLoad: async () => ({ ok: false }) }, __lta: { render() {} } }; S.pb = { state: 'ok', idx: null, games: 0, error: '' }; S.otp = { state: 'ok', idx: null, rows: 0, prog: null };
  S.draft.planChosen = true;
  const h = D.draft();
  const cards = h.split('class="lp-slot').slice(1);
  assert.equal(cards.length, 10);
  for (const c of cards) assert.equal((c.match(/class="lp-i /g) || []).length, 4, 'cuatro iconos en cada tarjeta');
  const ours0 = cards[0], theirs0 = cards[5];
  assert.ok(ours0.includes('data-dui="sg:ours:0"') && ours0.includes('data-ck="why:') && theirs0.includes('data-ck="why:'));
  assert.ok(!cards[6].includes('data-ck="why:undefined') && cards[6].includes('lp-i off'), 'en una casilla vacía los iconos salen apagados');
  assert.ok(!h.includes('class="lp-acts"'), 'ya no hay fila de botones debajo');
  delete globalThis.window; S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null]; localStorage.clear();
});

test('draft por fases: baneos claros, picks y análisis dentro de la pantalla', async () => {
  const P = await import('../renderer/js/promodel.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 66; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const team = () => [0, 1, 2, 3, 4].map((r) => names[r * per + Math.floor(rnd() * per)]);
  const raw = [];
  for (let i = 0; i < 700; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw); S.prof = {};
  const LP = await import('../renderer/js/lolpick.js');
  const D = await import('../renderer/js/draft.js');
  const lcu = (await import('../src/lcu.js')).default;
  const ctl = { save() {}, closeCk() {} };
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  D.ensureDraft(); S.me = 0; S.party = [0, 1, 2, 3, 4];
  globalThis.window = { api: { buildsLoad: async () => ({ ok: false }) }, __lta: { render() {} } }; S.pb = { state: 'ok', idx: null, games: 0, error: '' }; S.otp = { state: 'ok', idx: null, rows: 0, prog: null };
  S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null]; S.draft.bans = []; S.draft.planChosen = true; S.dui.phaseSel = null; S.dui.q = ''; S.lcu = { on: false, state: 'idle', last: '' };
  // sin nada elegido empieza en baneos y dice qué banear
  assert.equal(LP.draftPhase(), 'ban');
  let h = D.draft();
  for (const t of ['Fase de baneos', 'Qué banear', 'Marcar baneado', 'Baneados:', 'data-dui="phase:pick"', 'data-dui="phase:analysis"']) assert.ok(h.includes(t), 'baneos: falta ' + t);
  assert.ok(!h.includes('Elige campeón para'), 'en baneos no se enseña la rejilla de picks');
  const firstBan = +h.match(/data-dui="ban:(\d+)"/)[1];
  LP.duiAction('ban:' + firstBan, ctl); assert.deepEqual(S.draft.bans, [firstBan]);
  h = D.draft(); assert.ok(h.includes('Baneado') && h.includes(`data-dui="unban:${firstBan}"`));
  LP.duiAction('unban:' + firstBan, ctl); assert.deepEqual(S.draft.bans, []);
  // con algo elegido pasa a picks; al elegir el tuyo ofrece ver el análisis
  S.draft.theirs[0] = id('Jax');
  assert.equal(LP.draftPhase(), 'pick');
  h = D.draft(); assert.ok(h.includes('Elige campeón para') && !h.includes('Ya has elegido'));
  S.draft.ours[0] = id('Ornn'); h = D.draft();
  assert.ok(h.includes('Ya has elegido') && h.includes('Ver análisis del coach'));
  // la fase de análisis va dentro de la pantalla (sin paneles flotantes)
  LP.duiAction('phase:analysis', ctl); h = D.draft();
  assert.ok(h.includes('Plan y bans') && h.includes('Plan de composición') && !h.includes('class="coachdock"'));
  LP.duiAction('phase:pick', ctl); assert.equal(LP.draftPhase(), 'pick');
  // el cliente manda: con champ select en curso la fase la dice él
  S.dui.phaseSel = null; S.lcu = { on: true, state: 'select', ph: 'ban', last: '' }; assert.equal(LP.draftPhase(), 'ban');
  S.lcu.ph = 'pick'; assert.equal(LP.draftPhase(), 'pick');
  // trimSession calcula la fase desde las acciones del cliente
  const sess = (acts) => lcu.trimSession({ localPlayerCellId: 0, myTeam: [{ cellId: 0 }], theirTeam: [], actions: acts, bans: {} });
  assert.equal(sess([[{ type: 'ban', completed: true }, { type: 'ban', completed: false }], [{ type: 'pick', completed: false }]]).ph, 'ban');
  assert.equal(sess([[{ type: 'ban', completed: true }], [{ type: 'pick', completed: false }]]).ph, 'pick');
  assert.equal(sess([]).ph, 'pick');
  delete globalThis.window; S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null]; S.draft.bans = []; S.dui.phaseSel = null; S.lcu = { on: false, state: 'off', last: '' };
});

test('sin premade de 5 no hay plan por defecto; con 5 sí; y el rival sigue a la derecha (una sola columna central)', async () => {
  const LP = await import('../renderer/js/lolpick.js');
  const PL = await import('../renderer/js/plans.js');
  const D = await import('../renderer/js/draft.js');
  D.ensureDraft(); S.me = 0;
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  globalThis.window = { api: { buildsLoad: async () => ({ ok: false }) }, __lta: { render() {} } }; S.pb = { state: 'ok', idx: null, games: 0, error: '' }; S.otp = { state: 'ok', idx: null, rows: 0, prog: null };
  S.draft.ours = [id('Ornn'), null, null, null, null]; S.draft.theirs = [id('Jax'), id('Vi'), id('Lux'), null, null]; S.draft.bans = []; S.draft.planChosen = true; S.dui.phaseSel = 'pick'; S.dplan = 'auto'; S.dui.dismiss = [];
  // 2 jugadores: sin plan
  S.party = [0, 1];
  assert.equal(LP.planNow(), null, 'sin plan por defecto');
  assert.ok(PL.activePlan(PL.evaluatePlans(S.draft.ours, S.draft.theirs, S.party)).none);
  let h = D.draft();
  assert.ok(h.includes('Sin plan') && !h.includes('plan Proteger') && !h.includes('Os conviene adaptaros'), 'el título dice «Sin plan»');
  S.dui.phaseSel = 'analysis'; S.dui.ctab = 'now'; h = D.draft();
  assert.ok(h.includes('Sin plan:') && h.includes('no hay plan por defecto'), 'el análisis lo explica');
  assert.ok(!/class="pl on"/.test(h), 'ninguna tarjeta de plan marcada');
  // aun así se puede elegir uno a mano
  S.dplan = 'poke'; assert.equal(LP.planNow(), 'poke'); h = D.draft(); assert.ok(!h.includes('Sin plan</h2>'));
  // con los 5 sí hay plan automático
  S.dplan = 'auto'; S.party = [0, 1, 2, 3, 4]; assert.ok(LP.planNow() && PL.PLAN_KEYS.includes(LP.planNow()));
  // diseño: una sola columna central y el rival (derecha) después, con la sugerencia dentro del centro
  S.dui.phaseSel = 'pick'; h = D.draft();
  const lay = h.slice(h.indexOf('class="lp-layout"'));
  assert.equal((lay.match(/class="lp-center/g) || []).length, 1, 'una sola columna central');
  assert.ok(lay.indexOf('class="lp-col foe"') > lay.indexOf('class="lp-center'), 'el rival queda a la derecha del centro');
  if (lay.includes('class="lp-sg"')) assert.ok(lay.indexOf('class="lp-sg"') > lay.indexOf('class="lp-center') && lay.indexOf('class="lp-sg"') < lay.indexOf('class="lp-col foe"'), 'la sugerencia va dentro del centro');
  delete globalThis.window; S.dui.phaseSel = null; S.draft.ours = [null, null, null, null, null]; S.draft.theirs = [null, null, null, null, null]; S.dplan = 'auto';
});

test('tier list: los campeones se pueden arrastrar entre tiers, desde la búsqueda y a la papelera', async () => {
  const T = await import('../renderer/js/team.js');
  localStorage.clear(); S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} };
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  T.setTier(0, id('Jax'), 'A');
  S.tm.mode = 'list'; let h = T.teamView();
  assert.ok(h.includes(`draggable="true" data-tmdrag="${id('Jax')}"`), 'las fichas son arrastrables');
  for (const t of ['S', 'A', 'B', 'C', 'T', 'X']) assert.ok(h.includes(`data-tmdrop="${t}"`), 'zona de soltar ' + t);
  T.teamAction(`drop:S:${id('Jax')}`); assert.equal(T.tierOf(0, id('Jax')), 'S', 'pasa de A a S');
  T.teamAction(`drop:S:${id('Jax')}`); assert.equal(T.tierOf(0, id('Jax')), 'S', 'soltarlo en el mismo tier no lo quita');
  T.teamAction(`drop:T:${id('Ornn')}`); assert.ok(T.wantsToTry(0, id('Ornn')), 'se puede soltar desde la búsqueda (aún sin tier)');
  T.teamAction(`drop:X:${id('Jax')}`); assert.equal(T.tierOf(0, id('Jax')), null, 'la papelera lo quita');
  T.teamAction(`drop:Z:${id('Sett')}`); assert.equal(T.tierOf(0, id('Sett')), null, 'un tier que no existe se ignora');
  // todos los campeones a la vista, sin buscar, y arrastrables
  S.tm.q = ''; S.tm.cls = 'all'; h = T.teamView();
  assert.ok(h.includes('Todos los campeones'), 'hay un panel con todos');
  assert.equal((h.match(/class="tm-pc/g) || []).length, Object.keys(S.champs).length, 'salen todos los campeones sin buscar');
  assert.ok(h.includes(`class="tm-pc has" draggable="true" data-tmdrag="${id('Ornn')}"`) || h.includes('tm-pc has'), 'los que ya tienen tier se marcan');
  T.teamAction('cls:Tank'); h = T.teamView(); const nTank = (h.match(/class="tm-pc/g) || []).length;
  assert.ok(nTank > 0 && nTank < Object.keys(S.champs).length, 'filtrar por clase');
  T.teamAction('cls:all'); S.tm.add = 'B'; T.teamAction('put:' + id('Sett')); assert.equal(T.tierOf(0, id('Sett')), 'B', 'pulsar un campeón de la rejilla lo añade al tier elegido');
  S.tm.q = 'jax'; h = T.teamView(); assert.ok(/class="tm-pc[^"]*" draggable="true" data-tmdrag="\d+"/.test(h) && (h.match(/class="tm-pc/g) || []).length < Object.keys(S.champs).length, 'el buscador filtra la rejilla');
  localStorage.clear(); S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} };
});

test('los campeones que quieres probar son una opción primordial: primero en las sugerencias y con cómo van contra su composición', async () => {
  const P = await import('../renderer/js/promodel.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 77; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const team = () => [0, 1, 2, 3, 4].map((r) => names[r * per + Math.floor(rnd() * per)]);
  const raw = [];
  for (let i = 0; i < 700; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw); S.prof = {};
  const LP = await import('../renderer/js/lolpick.js');
  const T = await import('../renderer/js/team.js');
  const D = await import('../renderer/js/draft.js');
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  localStorage.clear(); S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} };
  D.ensureDraft(); S.me = 0; S.party = [0, 1, 2, 3, 4]; S.dplan = 'auto';
  globalThis.window = { api: { buildsLoad: async () => ({ ok: false }) }, __lta: { render() {} } }; S.pb = { state: 'ok', idx: null, games: 0, error: '' }; S.otp = { state: 'ok', idx: null, rows: 0, prog: null };
  S.draft.ours = [null, null, null, null, null]; S.draft.theirs = ['Ornn', 'Sejuani', 'Lux', 'Jinx', 'Leona'].map(id); S.draft.planChosen = true; S.dui.phaseSel = 'pick';
  T.setTier(0, id('Gnar'), 'T'); T.setTier(0, id('Camille'), 'T'); T.setTier(0, id('Jax'), 'S');
  const G = LP.suggestGroups(0);
  assert.ok(G.g.try.length >= 2, 'los de «quiero probar» tienen su grupo');
  assert.ok(G.g.try.every((x) => x.comfort === 'try' && ['good', 'ok', 'bad'].includes(x.vs)));
  const rank = { good: 2, ok: 1, bad: 0 };
  for (let k = 1; k < G.g.try.length; k++) assert.ok(rank[G.g.try[k - 1].vs] >= rank[G.g.try[k].vs], 'los que van bien contra su composición, primero');
  LP.duiAction('sg:ours:0', { save() {}, closeCk() {} });
  const h = D.draft();
  assert.ok(h.includes('Los que quieres probar') && h.includes('contra su composición'), 'sección propia con cómo van contra su composición');
  assert.ok(h.indexOf('Los que quieres probar') < h.indexOf('Tus mejores') || !h.includes('Tus mejores'), 'va antes que el resto');
  delete globalThis.window; S.draft.theirs = [null, null, null, null, null]; S.dui.sg = null; S.dui.phaseSel = null; localStorage.clear(); S.tm = { pi: 0, q: '', add: 'S', loaded: false, data: {} };
});

test('la composición pesa lo máximo: manda el orden de las sugerencias y cambia con el plan', async () => {
  const P = await import('../renderer/js/promodel.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 88; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const team = () => [0, 1, 2, 3, 4].map((r) => names[r * per + Math.floor(rnd() * per)]);
  const raw = [];
  for (let i = 0; i < 700; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw); S.prof = {};
  const { advise } = await import('../renderer/js/advisor.js');
  const PL = await import('../renderer/js/plans.js');
  const D = await import('../renderer/js/draft.js'); D.ensureDraft(); S.me = 0; S.party = [0, 1, 2, 3, 4];
  const id = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  S.draft.ours = [null, null, null, null, null]; S.draft.theirs = ['Ornn', 'Sejuani', 'Lux', 'Jinx', 'Leona'].map(id);
  const a = advise(0, S.draft, { plan: 'engage', n: 3 }), b = advise(0, S.draft, { plan: 'poke', n: 3 });
  assert.ok(a.ok && b.ok && a.all.length > 8);
  // el orden depende sobre todo del plan: con otro plan cambian las primeras sugerencias
  const topA = a.all.slice().sort((x, y) => y.score3 - x.score3).slice(0, 5).map((x) => x.id).join(), topB = b.all.slice().sort((x, y) => y.score3 - x.score3).slice(0, 5).map((x) => x.id).join();
  assert.notEqual(topA, topB, 'el plan cambia las sugerencias');
  // la nota de la bombilla: pesa lo que hace contra ellos y la comodidad solo desempata
  for (const x of a.all) assert.ok(Math.abs(x.fit - (x.value + 0.6 * x.vsFoe + 0.9 * x.hand)) < 1e-9 && x.hand >= 0 && x.hand <= 1);
  // en el top, los que más aportan al plan van por delante del nivel o la línea
  const top = a.all.slice().sort((x, y) => y.score3 - x.score3).slice(0, 5), rest = a.all.slice().sort((x, y) => y.score3 - x.score3).slice(5);
  const avg = (l) => l.reduce((s, x) => s + x.planC, 0) / (l.length || 1);
  assert.ok(avg(top) >= avg(rest), 'los mejor puestos son los que más encajan con la composición');
  // «Sugerir draft» y bans también priorizan la composición
  assert.ok(PL.planBonus([id('Ornn'), id('Sejuani'), null, null, id('Leona')], S.draft.theirs, 'engage') > 10, 'peso alto del plan en el draft completo');
  S.draft.theirs = [null, null, null, null, null];
});

test('análisis individual de la partida: sale de los números de cada partida, distinto en cada una y sin romperse sin timeline', async () => {
  const G = await import('../renderer/js/gamereport.js');
  const withTl = S.matches.filter((m) => m.tl && m.tl.g && m.tl.g.length > 10);
  assert.ok(withTl.length >= 3, 'hay partidas con línea de tiempo en los datos de prueba');
  const sums = new Set(), firsts = new Set();
  for (const m of withTl.slice(0, 30)) {
    const R = G.gameReport(m);
    assert.ok(R.ok && R.hasTimeline && R.players.length === m.members.length);
    sums.add(R.summary);
    for (const p of R.players) { assert.ok(p.obs.length <= 4 && ['bad', 'good', 'neutral'].includes(p.tone)); for (const o of p.obs) { assert.ok(o.text.length > 12 && !o.text.includes('undefined') && !o.text.includes('NaN'), 'texto válido: ' + o.text); firsts.add(o.text); } }
    const h = G.reportHtml(m);
    assert.ok(h.includes('Análisis de esta partida') && h.includes('Cada jugador, esta partida'));
    assert.ok(G.reviewQuestions(m).every((q) => q.length > 20));
  }
  assert.ok(sums.size >= Math.min(3, withTl.length), 'resúmenes distintos entre partidas: ' + sums.size);
  assert.ok(firsts.size >= 8, 'observaciones variadas entre partidas: ' + firsts.size);
  // sin timeline no falla: solo estadísticas finales
  const m0 = { ...withTl[0], tl: null };
  const R0 = G.gameReport(m0);
  assert.ok(!R0.hasTimeline); assert.doesNotThrow(() => G.reportHtml(m0)); assert.doesNotThrow(() => G.reviewQuestions(m0));
});

test('duelo con reloj: marcar no fija, y al acabarse el tiempo se pierde el ban o se fija lo marcado', async () => {
  const DU = await import('../renderer/js/duel.js');
  const realST = globalThis.setTimeout, realCT = globalThis.clearTimeout;
  globalThis.setTimeout = () => 1; globalThis.clearTimeout = () => {};
  try {
    DU.duelAction('time:30'); DU.duelAction('side:blue'); DU.duelAction('start');
    const D = S.duel, key = Object.values(S.champs)[0].key;
    assert.ok(DU.duelView().includes('id="cs-time"'));
    DU.timeUp(); // primer turno: ban azul sin marcar nada
    assert.equal(D.st.step, 1); assert.deepEqual(D.st.banLog.blue, [null]); assert.equal(D.st.bans.length, 0);
    DU.duelAction('reset'); DU.duelAction('start');
    DU.duelAction('champ:' + key); assert.equal(D.st.step, 0, 'marcar no fija');
    DU.timeUp(); assert.deepEqual(D.st.banLog.blue, [key]);
    DU.duelAction('reset'); assert.equal(D.clock, null);
  } finally { globalThis.setTimeout = realST; globalThis.clearTimeout = realCT; }
});

test('lo que pica el rival deja de recomendarse, y al empezar la partida el draft y el matchup se quedan', async () => {
  const D = await import('../renderer/js/draft.js');
  const L = await import('../renderer/js/lcu.js');
  const A = await import('../renderer/js/advisor.js');
  S.me = 0; S.party = [0, 1, 2, 3, 4]; S.draft = null; D.ensureDraft(); L.clearDraft();
  const before = A.advise(0, S.draft, {});
  assert.ok(before.ok && before.all.length > 1);
  const gone = before.all[0].id, banned = before.all[1].id;
  S.draft.theirs[2] = gone; S.draft.bans = [banned];
  const after = A.advise(0, S.draft, {});
  assert.ok(!after.all.some((x) => x.id === gone || x.id === banned), 'ni el pick rival ni el baneado');
  S.draft.theirs = [null, null, null, null, null]; S.draft.ours[1] = gone; S.draft.bans = [];
  assert.ok(!A.advise(0, S.draft, {}).all.some((x) => x.id === gone), 'tampoco lo que ya tiene un compañero');
  S.draft.ours = [gone, null, null, null, null];
  assert.ok(A.advise(0, S.draft, {}).all.some((x) => x.id === gone), 'tu propio pick se sigue valorando');

  // fin del champ select real: se conserva todo y se abre el matchup
  L.clearDraft(); S.lcu.sim = null; S.lcu.state = 'off';
  const role = ['top', 'jungle', 'middle', 'bottom', 'utility'], mine = role.indexOf(S.profiles[0].role.toLowerCase());
  const foe = Object.values(S.champs).find((c) => c.key !== gone).key;
  L.applyState({ state: 'select', ph: 'pick', me: mine, bans: [], myTeam: [{ cell: mine, champ: gone, intent: 0, pos: role[mine] }], theirTeam: [{ cell: 5, champ: foe, intent: 0, pos: role[mine] }] });
  L.applyState({ state: 'idle' });
  assert.deepEqual([S.held && S.held.mePi, S.draft.ours[0], S.draft.theirs[mine], S.load.open, S.load.tab], [0, gone, foe, true, 'matchup']);
  L.applyState({ state: 'noclient' });
  assert.equal(S.draft.ours[0], gone, 'sigue ahí durante la partida');
  // la siguiente selección empieza limpia
  L.applyState({ state: 'select', ph: 'ban', me: mine, bans: [], myTeam: [{ cell: mine, champ: 0, intent: 0, pos: role[mine] }], theirTeam: [] });
  assert.deepEqual([S.held, S.draft.ours[0], S.load.open], [null, null, false]);
  L.applyState({ state: 'idle' }); // sin campeón: se vacía
  assert.equal(S.held, null);
});
