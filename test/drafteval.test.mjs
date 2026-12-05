// Caso obligatorio del evaluador de drafts y estabilidad de sus decisiones. Sin datos de partidas: solo funciones y mecánicas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

const { S } = await setup();
const E = await import('../renderer/js/drafteval.js');
const AI = await import('../renderer/js/duelai.js');

const CASE = { Shen: ['Tank'], MonkeyKing: ['Fighter', 'Tank'], Orianna: ['Mage'], Kaisa: ['Marksman'], Rell: ['Tank', 'Support'], Camille: ['Fighter'], Trundle: ['Fighter', 'Tank'], TwistedFate: ['Mage'], Ashe: ['Marksman', 'Support'], Lux: ['Mage', 'Support'] };
const idOf = (n) => {
  let c = Object.values(S.champs).find((x) => x.id === n);
  if (!c) { const key = 2000 + Object.keys(CASE).indexOf(n); c = S.champs[key] = { key, id: n, name: n, nameEn: n }; }
  c.tags = CASE[n];
  return c.key;
};
const ids = Object.fromEntries(Object.keys(CASE).map((n) => [n, idOf(n)]));
S.PM = null; S.og = null; S.prof = {};
const A = ['Shen', 'MonkeyKing', 'Orianna', 'Kaisa', 'Rell'].map((n) => ids[n]);
const B = ['Camille', 'Trundle', 'TwistedFate', 'Ashe', 'Lux'].map((n) => ids[n]);
const ea = E.teamEval(A, B), eb = E.teamEval(B, A);
const syn = (e, type, ...names) => e.synergies.find((s) => s.type === type && names.every((n) => s.ids.includes(ids[n])));
const threat = (e, key) => e.threats.find((t) => t.key === key);
const win = (e, key) => e.wins.find((w) => w.key === key);

test('caso obligatorio · equipo A: combo, solapamiento, protección global y seguimiento', () => {
  assert.ok(syn(ea, 'combo', 'MonkeyKing', 'Orianna'), 'Wukong + Orianna');
  const r = ea.risks.find((x) => x.key === 'redundant');
  assert.ok(r && r.text.includes('MonkeyKing') && r.text.includes('Rell'), 'Wukong y Rell se solapan en engage');
  assert.match(ea.synergies.find((s) => s.type === 'protección' && s.ids[0] === ids.Shen).text, /cualquier punto del mapa/);
  assert.ok(win(ea, 'global').who.includes(ids.Shen));
  assert.match(syn(ea, 'seguimiento', 'Kaisa').text, /inmovilizaciones/);
  assert.equal(ea.main.key, 'engage');
});

test('caso obligatorio · equipo B: presión global, split, poke, daño sostenido y romper la frontline', () => {
  assert.ok(win(eb, 'global').who.includes(ids.TwistedFate), 'presión global de Twisted Fate');
  assert.ok(syn(eb, 'mapa', 'TwistedFate', 'Camille'));
  assert.ok(win(eb, 'split').who.includes(ids.Camille), 'split de Camille');
  assert.match(syn(eb, 'línea de bot', 'Ashe', 'Lux').text, /poke|desgast/);
  const without = [...B]; without[3] = null;
  assert.ok(E.explain(E.pickValue(without, A, ids.Ashe, 3), without, A).brings.includes('daño sostenido'), 'Ashe aporta el daño sostenido');
  assert.ok(E.risksOf(without, A).some((x) => x.key === 'dps'), 'sin Ashe, B se queda sin daño sostenido');
  assert.ok(threat(eb, 'front').who.includes(ids.Trundle) && syn(eb, 'rompe tanques', 'Trundle'), 'Trundle contra la frontline');
});

test('caso obligatorio · A puede castigar la retaguardia de B, pero B conserva sus propias formas de ganar', () => {
  const back = threat(ea, 'backline');
  assert.ok(back.level > 0.5 && [ids.Ashe, ids.Lux].every((x) => back.from.includes(x)) && back.who.includes(ids.MonkeyKing));
  assert.ok(threat(eb, 'engage').answered < 0.9, 'B no tiene resuelto el engage de A');
  assert.ok(['split', 'pick'].every((k) => win(eb, k)), 'B puede ganar con split y pillajes');
  assert.ok(threat(ea, 'split').level > 0.5 && threat(ea, 'pick').level > 0.5, 'y A tiene que responderlos');
  for (const e of [ea, eb]) assert.ok(!('winrate' in e) && !('p' in e), 'la valoración no se presenta como probabilidad');
});

test('estabilidad: el mismo draft da siempre la misma valoración, las mismas opciones y los mismos bans', () => {
  const st = () => ({ bans: [], picks: { blue: [A[0], null, A[2], null, null], red: [B[0], null, B[2], null, null] } });
  const sig = (l) => l.map((x) => `${x.id}:${x.role}:${x.score.toFixed(9)}`).join();
  assert.equal(sig(E.rankPicks(st(), 'blue')), sig(E.rankPicks(st(), 'blue')));
  assert.equal(sig(E.rankBans(st(), 'blue', { plan: 'engage' })), sig(E.rankBans(st(), 'blue', { plan: 'engage' })));
  assert.equal(E.teamEval(A, B).total, ea.total);
  // el orden en que se eligieron los rivales no cambia la valoración
  assert.ok(Math.abs(E.teamEval(A, [...B].reverse()).parts.answers - ea.parts.answers) < 1e-9);
});

test('estabilidad: con la misma semilla la IA repite el draft entero, y cada pick lleva su explicación', () => {
  const run = () => {
    const st = AI.newState('blue', 'hard', 99), rng = AI.rngFrom(99), reports = [];
    while (!st.done) {
      const [k, s] = AI.SEQ[st.step];
      if (k === 'ban') AI.apply(st, s, 'ban', AI.aiBan(st, s, 'hard', rng), null);
      else { const p = AI.aiPick(st, s, 'hard', rng); reports.push(p.report); AI.apply(st, s, 'pick', p.id, p.role); }
    }
    return { line: st.history.map((h) => h.id).join(), reports };
  };
  const x = run();
  assert.equal(x.line, run().line);
  for (const r of x.reports) assert.ok(r.why.length && Array.isArray(r.discarded) && Array.isArray(r.weak));
});

test('la composición manda: con cada plan las primeras opciones son piezas de ese plan', async () => {
  const PL = await import('../renderer/js/plans.js');
  const none = [null, null, null, null, null], all = [...A, ...B];
  for (const plan of PL.PLAN_KEYS) {
    const by = all.map((id) => [id, E.planAffinity(id, plan)]).sort((x, y) => y[1] - x[1]);
    assert.ok(by[0][1] > by[by.length - 1][1], plan);
    const v = (id) => E.pickValue(none, none, id, 0, { plan }).parts.identity;
    assert.ok(v(by[0][0]) > v(by[by.length - 1][0]), `en ${plan} puntúa más quien es pieza del plan`);
  }
  assert.ok(E.planAffinity(ids.Lux, 'poke') > E.planAffinity(ids.Shen, 'poke'));
  assert.ok(E.planAffinity(ids.Camille, 'split') > E.planAffinity(ids.Orianna, 'split'));
  assert.equal(E.pickValue(none, none, ids.Shen, 0).parts.identity, 0, 'sin plan decidido no hay identidad que premiar');
});

test('informe: ocho situaciones de pelea, fases y oro, sin dar por ganador siempre al mismo ni inventar probabilidades', async () => {
  const R = await import('../renderer/js/draftreport.js');
  const r = R.draftReport(A, B);
  assert.equal(r.scenarios.length, 8);
  const by = Object.fromEntries(r.scenarios.map((s) => [s.key, s]));
  assert.equal(by.frontal.win, 1, 'A manda en la pelea frontal');
  assert.equal(by.ambush.win, 2, 'B manda en la emboscada');
  assert.equal(by.afterpoke.win, 2, 'y después del poke');
  assert.ok(by.economy.behindA && by.economy.behindB);
  const score = (i, k) => r.teams[i].scores.find((s) => s.key === k).value;
  assert.ok(score(0, 'frontline') > score(1, 'frontline') && score(1, 'poke') > score(0, 'poke') && score(1, 'split') > score(0, 'split') && score(1, 'pick') > score(0, 'pick'));
  for (const t of r.teams) assert.ok(t.wins.length && t.advantages.length && t.weaknesses.length && t.scores.every((s) => s.value >= 0 && s.value <= 10));
  assert.equal(r.roles[0].target, ids.Ashe, 'el objetivo prioritario de A es la retaguardia de B');
  assert.deepEqual(r.gold.map((g) => g.d), [0, 2000, 3000, 5000]);
  assert.ok(r.gold.every((g) => g.a.length && g.b.length));
  assert.equal(JSON.stringify(R.draftReport(A, B)), JSON.stringify(r), 'mismo draft, mismo informe');
  // visto desde el otro lado, las situaciones simétricas se invierten
  const rev = R.draftReport(B, A);
  assert.equal(rev.scenarios.find((s) => s.key === 'frontal').win, 2);
  const h = R.reportHtml(A, B);
  assert.ok(!/undefined|NaN|probabilidad de (ganar|victoria)/.test(h) && h.includes('no es una probabilidad'));
  assert.equal(R.reportHtml([A[0], null, null, null, null], B), '', 'solo con los diez elegidos');
});
