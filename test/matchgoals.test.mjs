import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setup } from './helpers.mjs';

const env = await setup();
const { S } = env;
const MG = await import('../renderer/js/matchgoals.js');
const { slimTimeline } = createRequire(import.meta.url)('../src/riot.js');

test('las timelines nuevas guardan la posición de los diez jugadores cada minuto', () => {
  const frame = (t, d) => ({ timestamp: t * 1000, participantFrames: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, { totalGold: 500, xp: 0, minionsKilled: 0, jungleMinionsKilled: 0, position: i === 9 ? undefined : { x: 1000 * d + i, y: 2000 } }])), events: [] });
  const t = slimTimeline({ info: { frames: [frame(0, 0), frame(60, 1)] } });
  assert.equal(t.v, 3);
  assert.deepEqual(t.pos[1][0], [1000, 2000]);
  assert.equal(t.pos[1][9], null);
  assert.equal(t.pos.length, t.g.length);
});

// una partida a medida para el jugador 0
function game(over = {}) {
  const base = S.matches.find((m) => m.members && m.members.some((x) => x.pi === 0) && m.tl);
  const m = JSON.parse(JSON.stringify(base)); m.members = base.members.map((x) => ({ ...x, p: m.participants[base.participants.indexOf(x.p)], opp: x.opp ? m.participants[base.participants.indexOf(x.opp)] : null }));
  return Object.assign(m, over);
}

test('objetivos por partida: cada comprobación se calcula con la timeline y los datos de la partida', () => {
  const m = game(), x = m.members.find((q) => q.pi === 0), i = m.participants.indexOf(x.p), pid = i + 1;
  m.mins = 30; m.dur = 1800;
  const role = S.profiles[0].role, t = MG.targets(role);
  // una muerte temprana más de las que admite la meta del puesto y una más de las del mid game
  m.tl.kills = [...Array.from({ length: t.early + 1 }, (_, k) => [300 + k, 6, pid, 1, 1, 1]), [850, 6, pid, 1, 1, 1], [900, 6, pid, 1, 1, 1], [1000, 6, pid, 1, 1, 1], [1200, 6, pid, 1, 1, 1]];
  m.tl.mon = [[1230, m.us === 100 ? 200 : 100, 'DRAGON', ''], [1500, m.us, 'BARON_NASHOR', '']];
  x.p.cwards = 0; x.p.kp = 0.3;
  m.tl.pos = Array.from({ length: 32 }, () => m.participants.map(() => [100, 100]));
  m.tl.pos[20][i] = [9800, 4400]; m.tl.pos[25][i] = [12000, 2000];
  const r = MG.gameResults(m, 0);
  assert.equal(r.early10.ok, false);
  assert.equal(r.midDeaths.ok, false, 'tres muertes entre el 14 y el 25');
  assert.equal(r.objDeath.ok, false, 'murió 30 s antes del dragón rival');
  assert.equal(r.ctrlWards.ok, false);
  assert.equal(r.kp.ok, false);
  assert.equal(r.objPresence.ok, false, 'estuvo en el dragón pero no en el Barón: 1 de 2 no llega al 60%');
  m.tl.pos[25][i] = [5000, 10400];
  assert.equal(MG.gameResults(m, 0).objPresence.ok, true);
  // sin posiciones (timelines antiguas) esa comprobación no aparece y no cuenta
  delete m.tl.pos;
  assert.ok(!('objPresence' in MG.gameResults(m, 0)));
  m.tl.kills = [];
  assert.equal(MG.gameResults(m, 0).early10.ok, true);
});

test('el coach propone lo que más se falla, se puede elegir a mano y lo dominado se quita', () => {
  localStorage.clear();
  const base = S.matches.filter((m) => m.members && m.tl && m.members.some((x) => x.pi === 0)).slice(0, 8);
  assert.ok(base.length >= 6);
  // siempre muere pronto y siempre cumple lo demás
  const early = MG.targets(S.profiles[0].role).early;
  base.forEach((m, k) => { const x = m.members.find((q) => q.pi === 0), pid = m.participants.indexOf(x.p) + 1; m.tl.kills = m.tl.kills.filter((e) => e[2] !== pid); for (let j = 0; j <= early; j++) m.tl.kills.push([200 + j, 1, pid, 0, 1, 1]); m.start = Date.now() - k * 1000; });
  const sg = MG.suggest(0);
  assert.ok(sg.length >= 1 && sg.length <= MG.MAX_GOALS);
  assert.equal(sg[0].id === 'early10' || sg[0].fail >= 0.3, true);
  assert.equal(MG.chosen(0).manual, false);
  MG.toggleGoal(0, 'ctrlWards'); MG.toggleGoal(0, 'midDeaths');
  const c = MG.chosen(0);
  assert.deepEqual([c.manual, c.ids.length, c.ids.includes('midDeaths'), c.ids.includes('early10')], [true, 2, true, false], 'como mucho dos, quedan los últimos');
  MG.resetGoals(0); assert.equal(MG.chosen(0).manual, false);
  assert.equal(MG.mastered([{ ok: true }, { ok: true }, { ok: false }, { ok: true }, { ok: true }]), true);
  assert.equal(MG.mastered([{ ok: true }, { ok: false }, { ok: false }, { ok: true }, { ok: true }]), false);
  assert.equal(MG.streak([{ ok: false }, { ok: true }, { ok: true }]), 2);
});

test('el plan se dibuja con los objetivos por partida, la última partida y el análisis de la partida', async () => {
  const P = await import('../renderer/js/plan.js');
  const MV = await import('../renderer/js/matchview.js');
  S.me = 0; S.party = [0, 1, 2, 3, 4]; MG.resetGoals(0);
  const html = P.plan();
  assert.ok(html.includes('Tu próxima partida') && html.includes('Tu última partida') && html.includes('mg-g'));
  assert.ok(!/undefined|NaN/.test(html));
  MG.mgAction('mgpick');
  assert.ok(P.plan().includes('mg-pick'));
  MG.mgAction('mgtoggle:early10'); MG.mgAction('mgauto'); MG.mgAction('mgpick');
  const m = S.matches.find((q) => q.members && q.tl && q.members.some((x) => x.pi === 0));
  const modal = MV.matchModal(m.id);
  assert.ok(modal.includes('Tus objetivos en esta partida') && !/undefined|NaN/.test(modal.split('Tus objetivos')[1].slice(0, 1500)));
});

test('las metas salen de las victorias de cada puesto y nunca se rebajan sin límite', () => {
  const before = S.matches;
  try {
    // 30 victorias en las que el top muere mucho, no farmea y no compra wards: la meta no cae con él
    const base = before.find((m) => m.members && m.tl && m.members.some((x) => x.p.pos === 'TOP'));
    S.matches = Array.from({ length: 30 }, (_, k) => {
      const m = game({ id: 'w' + k }); const src = JSON.parse(JSON.stringify(base));
      Object.assign(m, src, { id: 'w' + k, win: true, mins: 30 });
      const x = src.members.find((y) => y.p.pos === 'TOP'), i = base.participants.indexOf(base.members.find((y) => y.p.pos === 'TOP').p), p = m.participants[i];
      Object.assign(p, { kp: 0.05, cwards: 0 }); m.members = [{ ...x, p }];
      m.tl.kills = Array.from({ length: 6 }, (_, j) => [100 + j, 6, i + 1, 1, 1, 1]); m.tl.c[10][i] = 10;
      return m;
    });
    const t = MG.targets('TOP');
    assert.deepEqual([t.early, t.cs10, t.kp], [2, 50, 0.3]);
    assert.ok(t.cpm >= 1 / 15);
    assert.match(MG.goalText('ctrlWards', 'TOP'), /^2 control wards/);
  } finally { S.matches = before; }
  assert.equal(MG.targets('UTILITY').cs10, null);
});
