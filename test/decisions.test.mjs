import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

const env = await setup();
const { S } = env;
const D = await import('../renderer/js/decisions.js');

// una partida a medida: el jugador 0 (top) está en línea hasta el minuto 6, se va del 7 al 9 sin conseguir nada y el rival toma un dragón
function game() {
  const base = S.matches.find((m) => m.members && m.tl && m.members.some((x) => x.pi === 0));
  const m = JSON.parse(JSON.stringify(base));
  m.members = base.members.map((x) => ({ ...x, p: m.participants[base.participants.indexOf(x.p)] }));
  const x = m.members.find((q) => q.pi === 0), i = m.participants.indexOf(x.p);
  x.p.pos = 'TOP';
  const enemy = m.us === 100 ? 200 : 100;
  m.tl.pos = Array.from({ length: 16 }, (_, k) => m.participants.map((p, j) => (j === i ? (k >= 7 && k <= 9 ? [8000, 6000] : [1500, 12000]) : [7000, 7000])));
  m.tl.c = Array.from({ length: 16 }, (_, k) => m.participants.map((p, j) => (j === i ? k * 7 - (k > 6 ? Math.min(k - 6, 3) * 7 : 0) : k * 6)));
  m.tl.g = Array.from({ length: 16 }, (_, k) => m.participants.map(() => 500 + k * 300));
  m.tl.kills = []; m.tl.bld = []; m.tl.mon = [[640, enemy, 'DRAGON', '']];
  return { m, i };
}

test('momentos de una partida: salir de la línea y objetivo en juego', () => {
  const { m, i } = game();
  const list = D.momentsOf(m, 0);
  const lane = list.find((c) => c.type === 'lane'), obj = list.find((c) => c.type === 'obj');
  assert.equal(lane.i, i);
  assert.deepEqual([lane.at, lane.until, lane.w.got], [6, 9, false]);
  assert.ok(lane.w.lost >= 8);
  assert.deepEqual([obj.at, obj.kind, obj.t], [9, 'DRAGON', 640]);
  delete m.tl.pos;
  assert.deepEqual(D.momentsOf(m, 0), []);
});

test('se elige antes de ver a los rivales y el momento visto no se repite primero', () => {
  localStorage.clear();
  const { m } = game();
  const real = S.matches;
  try {
    S.matches = [m]; S.me = 0; S.dc = null;
    let html = D.decideView();
    assert.ok(html.includes('¿Qué harías?') && !html.includes('class="theirs"') && !html.includes('Lo que hiciste'));
    D.decideAction('pick:1');
    D.decideAction('pick:2');
    assert.equal(S.dc.pick, 1);
    html = D.decideView();
    assert.ok(html.includes('class="theirs"') && html.includes('Lo que hiciste') && !/undefined|NaN/.test(html));
    const first = S.dc.queue[0].id;
    D.decideAction('next');
    html = D.decideView();
    D.decideAction('pick:0');
    assert.ok(!/undefined|NaN/.test(D.decideView()));
    assert.ok(D.queue(0).every((c) => c.id !== first) || D.queue(0).length === 2);
    S.dc = null; S.matches = [];
    assert.ok(D.decideView().includes('Todavía no hay momentos'));
  } finally { S.matches = real; }
});

test('las opciones y el consejo dependen del puesto, la fase y la situación', async () => {
  const A = await import('../renderer/js/decadvice.js');
  const base = { role: 'TOP', min: 9, phase: 'early', base: false, kind: 'DRAGON', dist: 9000, mine: 5, theirs: 5, oppDead: false, lane: 0, team: 0, drakes: [0, 0], baronRecently: false };
  const labels = (r) => r.options.map((o) => o.label).join(' | ');
  assert.equal(A.advise('obj', base).rec, 'stay');
  assert.match(labels(A.advise('obj', base)), /teletransporte/);
  assert.equal(A.advise('obj', { ...base, role: 'JUNGLE' }).rec, 'go');
  assert.equal(A.advise('obj', { ...base, role: 'JUNGLE', mine: 3 }).rec, 'trade');
  assert.doesNotMatch(labels(A.advise('lane', { ...base, role: 'UTILITY' })), /oleada/);
  assert.equal(A.advise('lane', { ...base, oppDead: true }).rec, 'roam');
  assert.equal(A.advise('fight', { ...base, min: 27, phase: 'late', theirs: 2 }).rec, 'big');
  assert.equal(A.advise('fight', { ...base, min: 27, phase: 'late', mine: 2 }).rec, 'defend');
  for (const role of ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY']) {
    for (const type of ['lane', 'obj', 'fight']) {
      for (const over of [{}, { base: true }, { mine: 2 }, { theirs: 2 }, { min: 30, phase: 'late', kind: 'BARON_NASHOR' }]) {
        const r = A.advise(type, { ...base, role, ...over });
        assert.ok(r.options.some((o) => o.id === r.rec) && r.why.length, `${role} ${type} ${JSON.stringify(over)}`);
      }
    }
  }
});
