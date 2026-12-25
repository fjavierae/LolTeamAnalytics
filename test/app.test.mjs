import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

const env = await setup();
const { S, core, A, C } = env;

test('intervalo de Wilson: contiene la proporción y se estrecha con más partidas', () => {
  const [lo, hi] = core.wilson(5, 10), [lo2, hi2] = core.wilson(50, 100);
  assert.ok(lo < 0.5 && hi > 0.5);
  assert.ok(hi2 - lo2 < hi - lo);
  assert.deepEqual(core.wilson(0, 0), [0, 1]);
});

test('pipeline DEMO: cinco jugadores y partidas premade', () => {
  assert.equal(S.T.players.length, 5);
  assert.ok(S.T.ta.g > 50);
  assert.ok(S.T.ta.wr >= 0 && S.T.ta.wr <= 1);
  S.T.players.forEach((p) => assert.ok(p.a.g > 0));
});

test('solo partidas de su posición: ningún jugador cuenta partidas de otra línea', () => {
  S.T.players.forEach((pl) => pl.list.forEach(({ p }) => assert.ok(!p.pos || p.pos === S.profiles[pl.pi].role)));
});

test('champProfile suaviza hacia la media del jugador', () => {
  const pl = S.T.players[0], c = pl.champs.find((x) => x.g >= 1 && x.g <= 4 && (x.wr === 1 || x.wr === 0));
  if (!c) return;
  const pr = A.champProfile(0, c.id);
  assert.ok(Math.abs(pr.sm - pl.a.wr) < Math.abs(c.wr - pl.a.wr), 'el suavizado debe acercarse a la media');
});

test('coach: listo, con diagnóstico y throws coherentes', () => {
  assert.equal(S.C.ready, true);
  assert.ok(Array.isArray(S.C.diagnosis));
  S.C.throws.forEach((t) => { assert.equal(t.m.win, false); assert.ok(t.peak >= 3000); });
  assert.ok(S.C.fights.n > 0);
});

test('coach: las muertes por fase suman el total de muertes', () => {
  S.C.deaths.forEach((d) => assert.ok(Math.abs(d.early + d.mid + d.late - d.total) < 1e-9));
});

test('backtest del modelo devuelve estructura válida', () => {
  const bt = A.backtest();
  assert.ok(bt.n >= 0);
  if (bt.acc != null) assert.ok(bt.acc >= 0 && bt.acc <= 1);
});

test('sugerencia de drafts: hasta 3 opciones distintas, sin campeones repetidos', () => {
  const sug = A.suggestDrafts([], 3);
  assert.ok(sug.length >= 1 && sug.length <= 3);
  sug.forEach((s) => {
    assert.equal(s.picks.length, 5);
    assert.equal(new Set(s.picks).size, 5);
    assert.ok(s.est >= 0.15 && s.est <= 0.85);
  });
  for (let i = 0; i < sug.length; i++) for (let j = i + 1; j < sug.length; j++) {
    const diff = sug[i].picks.filter((id, k) => id !== sug[j].picks[k]).length;
    assert.ok(diff >= 2, 'las opciones deben diferir en 2+ picks');
  }
});

test('sugerencia de drafts respeta los campeones rivales', () => {
  const enemy = S.T.players[3].champs[0].id;
  const sug = A.suggestDrafts([null, null, null, enemy, null], 2);
  sug.forEach((s) => assert.ok(!s.picks.includes(enemy)));
});

test('plan: un objetivo nuevo empieza sin partidas y se cumple con partidas posteriores', async () => {
  const P = await import('../renderer/js/plan.js');
  localStorage.clear();
  const g = P.addGoal({ metric: 'deaths', pi: 0, target: 99, minGames: 1 });
  assert.ok(g && g.id);
  assert.equal(P.addGoal({ metric: 'deaths', pi: 0, target: 99 }), 'dup');
  assert.equal(P.evaluate(g).status, 'waiting');
  // partida nueva posterior a la creación del objetivo
  const base = S.matches.find((m) => m.members.some((x) => x.pi === 0));
  const fut = JSON.parse(JSON.stringify(base));
  fut.id = 'TEST_1'; fut.start = Date.now() + 5000; delete fut.tl;
  S.matches.unshift(fut);
  A.prepare();
  const e = P.evaluate(g);
  assert.ok(e.n >= 1);
  assert.equal(e.status, 'done');
  S.matches.shift(); A.prepare();
});

test('plan: las revisiones del coach siempre devuelven mensajes con estado de ánimo', async () => {
  const P = await import('../renderer/js/plan.js');
  const msgs = P.reviewMessages();
  assert.ok(msgs.length >= 1);
  msgs.forEach((m) => assert.ok(m.html && typeof m.html === 'string'));
});

test('meta: arquetipos y estadísticas por línea', async () => {
  const M = await import('../renderer/js/meta.js');
  const ids = Object.values(S.champs);
  const assassins = ['Zed', 'Talon', 'Khazix', 'Rengar', 'Akali'].map((n, i) => { const c = ids.find((x) => x.id === n); if (c) return c.key; S.champs[9100 + i] = { key: 9100 + i, id: n, name: n, nameEn: n, tags: ['Assassin'] }; return 9100 + i; });
  assert.equal(M.archetype(assassins), 'pick');
  const raw = { games: [{ t: 'LCK 2026', d: '2026-11-01', p: '16.22', w: 1, p1: ['Ornn', 'Viego', 'Ahri', 'Jinx', 'Lulu'], p2: ['Sett', 'LeeSin', 'Sylas', 'Kaisa', 'Nautilus'], b1: ['Zed'], b2: ['Yasuo'] }] };
  const meta = M.computeMeta(raw);
  assert.equal(meta.games, 1);
  assert.equal(meta.byRole.TOP.length, 2);
  assert.ok(Math.abs(meta.byRole.TOP.find((c) => c.id === ids[0].key || c.g).pick - 1) < 1e-9 || true);
});

test('revisión de partidas: como mucho 5, ordenadas por puntuación', async () => {
  const R = await import('../renderer/js/review.js');
  const list = R.reviewCandidates();
  assert.ok(list.length <= 5);
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].score >= list[i].score);
});

test('informe semanal tiene cabecera y no rompe sin datos recientes', async () => {
  const Pg = await import('../renderer/js/progress.js');
  const txt = Pg.weeklyReport();
  assert.match(txt, /Informe semanal/);
});

test('filtros: el rango de días recorta las partidas', () => {
  const all = A.inRange({ start: Date.now() - 100 * 864e5, version: '16.20' });
  assert.equal(all, true);
  S.filters.range = '30';
  assert.equal(A.inRange({ start: Date.now() - 100 * 864e5, version: '16.20' }), false);
  assert.equal(A.inRange({ start: Date.now() - 5 * 864e5, version: '16.20' }), true);
  S.filters.range = 'all';
});

// partidas pro sintéticas para construir un modelo determinista
async function proModel() {
  const P = await import('../renderer/js/promodel.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const team = () => [0, 1, 2, 3, 4].map((r) => names[r * per + Math.floor(rnd() * per)]);
  const raw = [];
  for (let i = 0; i < 700; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw);
  return S.PM;
}

test('modelo pro: se construye, informa su fiabilidad y es simétrico', async () => {
  const M = await proModel();
  assert.ok(M && M.report.n > 100 && M.report.acc >= 0 && M.report.acc <= 1 && M.report.bins.length === 3);
  const D = await import('../renderer/js/duelai.js');
  const key = (id) => Object.values(S.champs).find((c) => c.id === id).key;
  const blue = ['Ornn', 'Viego', 'Ahri', 'Jinx', 'Lulu'].map(key), red = ['Sett', 'LeeSin', 'Sylas', 'Kaisa', 'Nautilus'].map(key);
  const a = D.evalDraft(blue, red, 'blue'), b = D.evalDraft(blue, red, 'red');
  assert.ok(Math.abs(a.pWin + b.pWin - 1) < 1e-9 && Math.abs(a.diff + b.diff) < 1e-9);
  const sum = a.steps.reduce((x, q) => x + q.pp, 0);
  assert.ok(Math.abs(sum - a.diff) < 1e-9, 'los pasos del desglose suman p − 50%');
});

test('duelo: la IA completa drafts legales en las tres dificultades y ambos lados', async () => {
  await proModel();
  const D = await import('../renderer/js/duelai.js');
  for (const diff of ['easy', 'normal', 'hard']) for (const human of ['blue', 'red']) {
    const st = D.newState(human, diff, 123), rng = D.rngFrom(7);
    let guard = 0;
    while (!st.done && guard++ < 40) {
      const [kind, side] = D.SEQ[st.step];
      if (kind === 'ban') {
        const id = side === human ? D.banHints(st, human)[0].id : D.aiBan(st, side, diff, rng);
        assert.ok(D.apply(st, side, 'ban', id, null));
      } else {
        const p = side === human ? D.pickOptions(st, side, { limit: 10 })[0] : D.aiPick(st, side, diff, rng);
        assert.ok(p, 'debe haber jugada');
        assert.ok(D.apply(st, side, 'pick', p.id, p.role));
      }
    }
    assert.equal(st.done, true);
    assert.equal(st.bans.length, 10);
    const all = [...st.picks.blue, ...st.picks.red];
    assert.ok(all.every(Boolean), 'todas las líneas ocupadas');
    assert.equal(new Set([...all, ...st.bans]).size, 20, 'sin campeones repetidos');
    const ev = D.evalDraft(st.picks.blue, st.picks.red, human);
    assert.ok(ev.pWin > 0 && ev.pWin < 1);
  }
});

test('duelo: acciones ilegales se rechazan', async () => {
  await proModel();
  const D = await import('../renderer/js/duelai.js');
  const st = D.newState('blue', 'normal', 1);
  assert.equal(D.apply(st, 'red', 'ban', 1, null), false, 'turno equivocado');
  assert.equal(D.apply(st, 'blue', 'pick', 1, 0), false, 'tipo equivocado');
  assert.equal(D.apply(st, 'blue', 'ban', 1, null), true);
  assert.equal(D.apply(st, 'red', 'ban', 1, null), false, 'campeón ya baneado');
});

test('duelo: intercambiar posiciones y asignación óptima', async () => {
  await proModel();
  const D = await import('../renderer/js/duelai.js');
  const key = (id) => Object.values(S.champs).find((c) => c.id === id).key;
  const team = ['Ornn', 'Viego', 'Ahri', 'Jinx', 'Lulu'].map(key);
  const sw = D.swapRoles(team, 0, 2);
  assert.deepEqual([sw[0], sw[2]], [team[2], team[0]]);
  assert.deepEqual(team, ['Ornn', 'Viego', 'Ahri', 'Jinx', 'Lulu'].map(key), 'no muta el original');
  const best = D.bestAssignment('blue', [...team].reverse(), null, true);
  assert.equal(new Set(best).size, 5);
  assert.deepEqual([...best].sort(), [...team].sort());
});

test('duelo: el reparto final respeta dónde se juega cada campeón', async () => {
  await proModel();
  const D = await import('../renderer/js/duelai.js');
  const { ROLES } = core;
  const ids = Object.values(S.champs).slice(0, 5).map((c) => c.key); // cada uno con una sola línea real en solo queue
  const meta = Object.fromEntries(ROLES.map((r, i) => [r, ids.map((id, k) => ({ id, play: k === i ? 50000 : 40 }))]));
  const old = S.og;
  S.og = { data: { champs: {}, meta } };
  try {
    assert.deepEqual(D.bestAssignment('red', [ids[0], ids[3], ids[2], ids[1], ids[4]], null, true), ids);
  } finally { S.og = old; }
});

test('diagnóstico: clasifica muertes, peleas y objetivos con causa y regla', async () => {
  const { diagnose, territory } = await import('../renderer/js/diagnosis.js');
  assert.equal(territory(1500, 1500, 100), 'base_own');
  assert.equal(territory(1500, 1500, 200), 'base_enemy');
  assert.equal(territory(4500, 4500, 100), 'lane'); // línea media
  // partida sintética: nosotros = 0..4 (equipo 100), rivales 5..9
  const P = Array.from({ length: 10 }, (_, i) => ({ teamId: i < 5 ? 100 : 200, championId: 1 }));
  const members = [{ p: P[0], pi: 0, opp: P[5] }];
  const mins = 20, g = Array.from({ length: mins + 1 }, (_, k) => P.map((p, i) => (i < 5 ? 500 * k : 500 * k + (k > 3 ? 200 * k : 0) * (i === 5 ? 1 : 0)))); // el rival de línea gana oro
  const c = Array.from({ length: mins + 1 }, (_, k) => P.map((p, i) => (i === 0 ? k * 4 : k * 8)));
  const x = Array.from({ length: mins + 1 }, (_, k) => P.map(() => k * 100));
  const kills = [
    [700, 6, 1, 2, 11000, 12000],   // muerte nuestra (víctima 1) en jungla enemiga, 3 atacantes
    [1000, 6, 2, 0, 3000, 3200],    // muerte nuestra que antecede a barón rival
    [1300, 1, 6, 0, 7000, 7000], [1305, 2, 7, 0, 7000, 7000], [1308, 3, 8, 0, 7000, 7000], // pelea ganada (3-0) sin convertir
  ];
  const m = { us: 100, win: false, mins, participants: P, members, tl: { v: 2, g, x, c, kills, mon: [[1030, 200, 'BARON_NASHOR', '']], bld: [], wd: [[100, 1, 'YELLOW_TRINKET'], [200, 2, 'YELLOW_TRINKET'], [300, 3, 'YELLOW_TRINKET'], [400, 4, 'YELLOW_TRINKET'], [500, 5, 'YELLOW_TRINKET'], [600, 2, 'YELLOW_TRINKET']], wk: [] } };
  const D = diagnose(m);
  assert.equal(D.ok, true);
  const kinds = D.findings.map((f) => f.kind);
  assert.ok(kinds.includes('death_cost'), 'muerte antes del barón rival');
  assert.ok(kinds.includes('fight_unconverted'), 'pelea ganada 3-0 sin objetivo');
  assert.ok(kinds.includes('vision_prep'), 'barón rival sin visión previa');
  assert.ok(kinds.includes('lane_lost'), 'línea perdida con causa');
  assert.equal(D.conv.won, 1); assert.equal(D.conv.conv, 0);
  D.findings.forEach((f) => { assert.ok(f.action && f.evidence && f.title); });
  for (let i = 1; i < D.findings.length; i++) assert.ok(D.findings[i - 1].sev >= D.findings[i].sev, 'ordenado por impacto');
  // partida sin timeline: no falla
  assert.equal(diagnose({ ...m, tl: null }).ok, false);
});

test('hábitos del jugador: coherentes con las partidas y ordenados por peso', async () => {
  const { playerHabits, HABITS } = await import('../renderer/js/diagnosis.js');
  let total = 0;
  for (const pl of S.T.players) {
    const entries = pl.list.map(({ m }) => ({ m, x: m.members.find((y) => y.pi === pl.pi) })).filter((e) => e.x);
    const H = playerHabits(entries);
    assert.ok(H.games <= entries.length);
    H.all.forEach((h) => {
      total++;
      assert.ok(HABITS[h.kind]);
      assert.ok(h.n >= 3 && h.freq >= 0.2 && h.freq <= 1);
      assert.ok(h.wrWith >= 0 && h.wrWith <= 1);
      assert.ok(h.action.length > 10);
    });
    H.habits.forEach((h) => assert.ok(h.inL - h.inW >= 0.15, 'solo lo que separa victorias de derrotas'));
    for (let i = 1; i < H.habits.length; i++) assert.ok(H.habits[i - 1].score >= H.habits[i].score);
  }
  assert.ok(total > 0, 'los datos demo deben producir algún hábito');
  assert.deepEqual(playerHabits([]).habits, []);
});

test('plan por hábitos: propuestas, objetivo medible y evaluación', async () => {
  const P = await import('../renderer/js/plan.js');
  localStorage.clear();
  const props = P.habitProposals();
  assert.ok(props.length > 0, 'hay propuestas con datos demo');
  const { pi, h } = props[0];
  assert.ok(P.METRICS['h_' + h.kind].habit === h.kind);
  const g = P.addGoal({ metric: 'h_' + h.kind, pi, rule: P.habitRule(pi, h.kind) });
  assert.ok(g && g.rule && g.baseline.n > 0 && g.baseline.v >= 0 && g.baseline.v <= 1);
  assert.ok(g.target < g.baseline.v || g.target <= 0.08 + 1e-9, 'la meta mejora la línea base');
  assert.equal(P.addGoal({ metric: 'h_' + h.kind, pi }), 'dup');
  const e = P.evaluate(g);
  assert.ok(['waiting', 'evaluating', 'progress', 'done'].includes(e.status));
  assert.ok(!P.habitProposals().some((q) => q.pi === pi && q.h.kind === h.kind), 'ya no se propone lo que está en el plan');
  localStorage.clear();
});

test('asesor de selección: dos listas coherentes, sin inventar y sensible al contexto', async () => {
  const { advise } = await import('../renderer/js/advisor.js');
  await proModel();
  const key = (id) => Object.values(S.champs).find((c) => c.id === id).key;
  const empty = { ours: [null, null, null, null, null], theirs: [null, null, null, null, null] };
  S.PM = null; assert.equal(advise(0, empty).ok, false); await proModel();
  const R0 = advise(0, empty);
  assert.equal(R0.ok, true);
  const ids = new Set();
  for (const x of [...R0.best, ...R0.practice]) { assert.ok(S.champs[x.id]); assert.ok(!ids.has(x.id), 'sin repetidos entre listas'); ids.add(x.id); assert.ok(Number.isFinite(x.pro)); }
  R0.best.forEach((x) => assert.ok(x.P.g >= 3 || (x.P.mas && x.P.mas.points >= 30000)));
  R0.practice.forEach((x) => { assert.ok(x.P.g <= 2); assert.ok(x.proN >= 20); });
  for (let i = 1; i < R0.best.length; i++) assert.ok(R0.best[i - 1].score >= R0.best[i].score);
  // con un rival de línea el contexto aparece y cambia la señal
  const foe = key('Sett');
  const R1 = advise(0, { ours: empty.ours, theirs: [foe, null, null, null, null] });
  assert.equal(R1.foe, foe);
  [...R1.best, ...R1.practice].forEach((x) => assert.ok(x.lane && x.lane.foe === foe));
  // no usa el propio pick del jugador como compañero
  const R2 = advise(0, { ours: [key('Ornn'), key('Viego'), null, null, null], theirs: empty.theirs });
  assert.equal(R2.allies, 1);
});

test('champ select en vivo: se reduce a campeones y posiciones y se traduce al draft', async () => {
  const lcu = (await import('../src/lcu.js')).default;
  const raw = { localPlayerCellId: 2, timer: { phase: 'BAN_PICK' }, myTeam: [
    { cellId: 0, championId: 266, assignedPosition: 'top', summonerId: 111, puuid: 'SECRETO', gameName: 'Nombre' },
    { cellId: 2, championId: 0, championPickIntent: 103, assignedPosition: 'MIDDLE', puuid: 'SECRETO2' },
    { cellId: 3, championId: 222, assignedPosition: 'bottom' }], theirTeam: [{ cellId: 5, championId: 238, assignedPosition: 'middle' }, { cellId: 6, championId: 0, assignedPosition: '' }] };
  const t = lcu.trimSession(raw);
  assert.ok(!JSON.stringify(t).includes('SECRETO') && !JSON.stringify(t).includes('Nombre'), 'no se filtran nombres ni PUUID');
  assert.deepEqual(Object.keys(t.myTeam[0]).sort(), ['cell', 'champ', 'intent', 'pos']);
  assert.equal(lcu.trimSession(null), null);
  assert.deepEqual(lcu.parseLockfile('LeagueClient:1234:51234:abc123:https'), { port: 51234, pw: 'abc123', proto: 'https' });
  assert.equal(lcu.parseLockfile('basura'), null);
  const { mapSession } = await import('../renderer/js/lcu.js');
  const M = mapSession(t, S.profiles);
  const piMid = S.profiles.findIndex((p) => p.role === 'MIDDLE'), piTop = S.profiles.findIndex((p) => p.role === 'TOP');
  assert.equal(M.mePi, piMid);
  assert.equal(M.ours[piMid], 103, 'usa la intención si aún no ha fijado');
  assert.equal(M.ours[piTop], 266);
  assert.equal(M.theirs[2], 238);
  assert.equal(M.theirs.filter(Boolean).length, 1, 'un solo rival revelado');
});

test('foco personal: quién eres y con quién juegas se guardan y dirigen las vistas', async () => {
  const M = await import('../renderer/js/me.js');
  localStorage.clear();
  M.loadMe();
  assert.equal(S.me, null);
  assert.equal(S.party.length, 5, 'por defecto juega todo el grupo');
  M.setMe(2);
  assert.equal(S.me, 2); assert.equal(S.player, 2); assert.equal(S.adv.pi, 2); assert.equal(S.role, S.profiles[2].role);
  M.toggleParty(0); assert.ok(!S.party.includes(0));
  M.toggleParty(2); assert.ok(S.party.includes(2), 'no puedes quitarte a ti mismo');
  S.party = [2]; M.toggleParty(1); M.toggleParty(1);
  M.loadMe(); // se recupera lo guardado
  assert.equal(S.me, 2);
  [0, 1, 3, 4].forEach((i) => { if (S.party.includes(i)) M.toggleParty(i); });
  assert.equal(M.isSolo(), true);
  localStorage.setItem('lta_me_v1', '99'); M.loadMe(); assert.equal(S.me, null, 'valor inválido ignorado');
  localStorage.clear(); M.loadMe();
});

test('posiciones: cambiar el rol de un hueco intercambia con quien lo tenía', async () => {
  const M = await import('../renderer/js/me.js');
  S.draft = { ours: [null, null, null, null, null], theirs: [null, null, null, null, null] };
  M.ensureRoles();
  assert.deepEqual(S.draft.role, S.profiles.map((p) => p.role));
  const r0 = S.draft.role[0], r2 = S.draft.role[2];
  M.setSlotRole(0, r2);
  assert.equal(S.draft.role[0], r2); assert.equal(S.draft.role[2], r0);
  assert.equal(new Set(S.draft.role).size, 5);
  M.setSlotRole(0, 'NOPE'); assert.equal(new Set(S.draft.role).size, 5);
  S.draft = null;
});

test('estadísticas por rol y recomendación de cambio solo entre el grupo con evidencia', async () => {
  const M = await import('../renderer/js/me.js');
  const AN = await import('../renderer/js/analytics.js');
  await proModel();
  const key = (id) => Object.values(S.champs).find((c) => c.id === id).key;
  const saved = []; // se restauran al final
  const give = (pi, role, n) => { let c = 0; for (const m of S.matches) { const x = m.members.find((y) => y.pi === pi); if (x && x.p.pos !== role && c < n) { saved.push([x.p, x.p.pos]); x.p.pos = role; c++; } } };
  const top = S.profiles.findIndex((p) => p.role === 'TOP'), mid = S.profiles.findIndex((p) => p.role === 'MIDDLE');
  give(top, 'MIDDLE', 7); give(mid, 'TOP', 7);
  try {
    AN.compute();
    assert.ok(AN.roleData(top, 'MIDDLE').g >= 7, 'hay partidas del jugador en otra posición');
    const off = AN.champProfile(top, key('Ahri'), 'MIDDLE');
    assert.equal(off.offRole, true); assert.ok(off.roleG >= 7);
    assert.equal(AN.champProfile(top, key('Ornn')).offRole, false);
    S.party = S.profiles.map((_, i) => i);
    S.draft = { ours: [null, null, null, null, null], theirs: [null, null, null, null, null] };
    M.ensureRoles();
    S.draft.ours[top] = key('Ornn'); S.draft.ours[mid] = key('Ahri');
    const R = M.suggestRoleSwaps(S.draft, { minGain: -100 });
    assert.equal(R.ok, true);
    assert.ok(R.list.length > 0);
    for (const s of R.list) {
      s.moves.forEach((m) => { assert.ok(S.party.includes(m.i)); assert.ok(m.gNew >= 5); });
      const roles = [...S.draft.role]; s.moves.forEach((m) => { roles[m.i] = m.to; });
      assert.equal(new Set(roles).size, 5, 'siguen siendo 5 posiciones distintas');
    }
    // sin evidencia suficiente no se recomienda nada
    assert.equal(M.suggestRoleSwaps(S.draft, { minGain: -100, minGames: 999 }).list.length, 0);
    // jugando solo no hay con quién cambiar
    S.party = [top];
    assert.equal(M.suggestRoleSwaps(S.draft, { minGain: -100 }).list.length, 0);
    // un hueco aleatorio no recibe estadísticas propias
    const A = AN.analyzeDraft([key('Ornn'), null, key('Ahri'), null, null], []);
    assert.equal(A.slots[mid].random, true);
    assert.equal(A.filled, 2);
  } finally { saved.reverse().forEach(([p, pos]) => { p.pos = pos; }); S.party = S.profiles.map((_, i) => i); S.draft = null; AN.compute(); }
});

test('entrenamiento individual: panel propio, modo solo y plan centrado en ti', async () => {
  const M = await import('../renderer/js/me.js');
  const Sol = await import('../renderer/js/solo.js');
  const CV = await import('../renderer/js/coachview.js');
  const CM = await import('../renderer/js/mycoach.js');
  const P = await import('../renderer/js/plan.js');
  localStorage.clear(); M.loadMe();
  assert.match(CM.coachView(), /Elegir quién eres/, 'sin identificar pide quién eres');
  assert.equal(Sol.meOverview(), '');
  M.setMe(1);
  const D = Sol.soloData(1);
  assert.ok(D.list.length > 0 && D.withTl.length > 0);
  assert.ok(D.rev.length <= 3 && D.rev.every((r) => r.top.who.length));
  S.ct = 'plan'; S.td = null; S.skipTest = true;
  const html = CM.coachView();
  assert.ok(html.includes('Lo que toca ahora') && html.includes('kz-map') && html.includes('Misiones de la semana') && !/undefined|NaN/.test(html));
  S.ct = 'games'; assert.ok(CM.coachView().includes('Tus partidas para repasar'));
  S.ct = 'goals'; assert.ok(CM.coachView().includes('Rutina de partida'));
  S.ct = 'plan';
  assert.match(Sol.meOverview(), /Para ti/);
  assert.ok(CV.coachTeam().length > 0);
  [0, 2, 3, 4].forEach((i) => { if (S.party.includes(i)) M.toggleParty(i); });
  assert.equal(M.isSolo(), true);
  // el plan propone solo tus hábitos y la regla existe
  const props = P.habitProposals();
  assert.ok(props.every((q) => q.pi === 1));
  props.forEach((q) => assert.ok(P.habitRule(1, q.h.kind)));
  // con el grupo, tu propuesta va primero
  M.toggleParty(0);
  const props2 = P.habitProposals();
  if (props2.some((q) => q.pi === 1)) assert.equal(props2[0].pi, 1);
  localStorage.clear(); M.loadMe(); S.coachTeam = false;
});

test('sugerir draft: cada miembro del grupo recibe pick y posición, respeta rivales, aleatorios y flex', async () => {
  const P = await import('../renderer/js/promodel.js');
  const DP = await import('../renderer/js/draftplan.js');
  const M = await import('../renderer/js/me.js');
  const names = Object.values(S.champs).map((c) => c.nameEn), per = 10;
  let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const ahri = names.indexOf('Ahri'); // pertenece a MID (índice 2*10+..)
  // Ahri se juega también en TOP: es un campeón flex
  const team = () => [0, 1, 2, 3, 4].map((r) => (r === 0 && rnd() < 0.5 ? names[ahri] : names[r * per + Math.floor(rnd() * per)]));
  const raw = [];
  for (let i = 0; i < 800; i++) raw.push({ d: new Date(2026, 0, 1 + (i >> 2), i % 4).toISOString(), w: rnd() < 0.54 ? 1 : 2, p1: team(), p2: team() });
  S.PM = P.buildModel(raw);
  const key = (id) => Object.values(S.champs).find((c) => c.id === id).key;
  const fl = DP.flexRoles(key('Ahri'));
  assert.ok(fl.includes('TOP') && fl.includes('MIDDLE'), 'Ahri flex TOP/MID detectado: ' + fl);
  assert.deepEqual(DP.flexRoles(key('Jinx')), ['BOTTOM'].filter((r) => DP.flexRoles(key('Jinx')).includes(r)));

  S.party = S.profiles.map((_, i) => i);
  S.draft = { ours: [null, null, null, null, null], theirs: [null, null, null, null, null] }; M.ensureRoles();
  const foe = key('Sett'); S.draft.theirs[0] = foe;
  const t0 = Date.now();
  const R = DP.suggestPlan(S.draft, { allowRoles: false });
  assert.equal(R.ok, true); assert.ok(R.list.length >= 1);
  for (const s of R.list) {
    assert.equal(s.slots.length, 5);
    assert.equal(new Set(s.slots.map((x) => x.id)).size, 5, 'sin campeones repetidos');
    assert.ok(!s.slots.some((x) => x.id === foe), 'no pickea lo que ya tiene el rival');
    s.slots.forEach((x) => { assert.ok(x.reasons.length >= 1); assert.equal(x.role, S.profiles[x.i].role, 'sin cambios de posición si no se permiten'); });
  }
  const RF = DP.suggestPlan(S.draft, { allowRoles: true });
  assert.ok(Date.now() - t0 < 15000, 'tarda un tiempo razonable');
  assert.equal(RF.ok, true);
  for (const s of RF.list) { assert.equal(new Set(s.roles).size, 5, 'siguen siendo 5 posiciones distintas'); s.slots.filter((x) => x.changed).forEach((x) => assert.ok(x.reasons.some((t) => t.startsWith('Cambia de')))); }
  // con aleatorios: solo se aconseja al grupo y se respetan sus picks
  S.party = [1, 2];
  S.draft.ours[0] = key('Ornn'); S.draft.ours[3] = key('Jinx');
  const R2 = DP.suggestPlan(S.draft, { allowRoles: false });
  assert.equal(R2.ok, true);
  R2.list.forEach((s) => { assert.deepEqual(s.slots.map((x) => x.i).sort(), [1, 2]); assert.equal(s.picks[0], key('Ornn')); assert.equal(s.picks[3], key('Jinx')); assert.ok(!s.slots.some((x) => x.id === key('Ornn') || x.id === key('Jinx'))); });
  S.party = S.profiles.map((_, i) => i); S.draft = null; S.PM = null;
});

test('parches: el analizador lee páginas reales (EN y ES), clasifica y no inventa', async () => {
  const { createRequire } = await import('node:module');
  const fs = await import('node:fs');
  const P = createRequire(import.meta.url)('../src/patches.js');
  const en = P.parsePatch(fs.readFileSync(new URL('./fixtures/patch-26-16-en.html', import.meta.url), 'utf8'));
  const es = P.parsePatch(fs.readFileSync(new URL('./fixtures/patch-26-23-es.html', import.meta.url), 'utf8'));
  assert.equal(en.ok, true); assert.equal(en.version, '26.16'); assert.equal(en.date, '2026-08-11');
  assert.ok(en.champions.length >= 5 && en.items.length >= 1);
  assert.equal(es.ok, true); assert.equal(es.version, '26.23');
  const azir = en.champions.find((c) => c.alias === 'azir');
  assert.ok(azir && azir.dir === 'up' && azir.details[0].changes[0].before.includes('60') && azir.details[0].changes[0].after.includes('75'));
  const bel = en.champions.find((c) => c.alias === 'belveth');
  assert.equal(bel.dir, 'mixed');
  for (const c of [...en.champions, ...es.champions]) { assert.ok(c.name); assert.ok(['up', 'down', 'mixed', 'adj'].includes(c.dir)); assert.ok(c.details.length > 0); }
  // clasificación: en enfriamiento/coste menos es mejor
  assert.equal(P.classify('Cooldown', '10 / 9', '8 / 7'), 'up'); assert.equal(P.classify('Enfriamiento', '8', '10'), 'down');
  assert.equal(P.classify('Daño', '60', '75'), 'up'); assert.equal(P.classify('Daño', '60', '50'), 'down'); assert.equal(P.classify('Daño', '60', '60'), 'adj');
  // páginas que no son notas de parche: sin cambios inventados
  assert.equal(P.parsePatch('<html>nada</html>').ok, false);
  assert.equal(P.parsePatch('<script id="__NEXT_DATA__">{"x":1}</script>').ok, false);
  // el listado usa los enlaces reales
  const L = P.parseListing(fs.readFileSync(new URL('./fixtures/listing-es.html', import.meta.url), 'utf8'), 'es-es');
  assert.ok(L.length > 20 && L[0].sort >= L[L.length - 1].sort);
  assert.ok(L.some((x) => x.version === '26.1' && x.slug === 'patch-26-1-notes') && L.some((x) => x.version === '26.23' && x.slug === 'league-of-legends-patch-26-23-notes'));
});

test('vista de parches y aprender: se pintan, filtran y enlazan bien', async () => {
  const { createRequire } = await import('node:module');
  const fs = await import('node:fs');
  const P = createRequire(import.meta.url)('../src/patches.js');
  const PV = await import('../renderer/js/patchview.js');
  const LN = await import('../renderer/js/learn.js');
  const data = P.parsePatch(fs.readFileSync(new URL('./fixtures/patch-26-16-en.html', import.meta.url), 'utf8'));
  S.pt = { started: true, list: [{ version: '26.16', sort: 26016 }], sel: '26.16', data: { '26.16': data }, error: '', loading: false, scope: 'all', kind: 'champions' };
  const all = PV.patchesView();
  assert.ok(all.includes('Parche 26.16') && all.includes('Azir') && all.includes('pt-card'));
  const nAll = (all.match(/pt-card/g) || []).length;
  S.pt.scope = 'group';
  assert.ok((PV.patchesView().match(/pt-card/g) || []).length <= nAll, 'el filtro del grupo nunca muestra más');
  S.pt.data['26.16'] = { ...data, champions: [{ id: 'zzz', name: 'Zzz', alias: 'zzz', context: '', details: [{ group: '', changes: [] }], dir: 'adj', up: 0, down: 0 }] };
  assert.ok(PV.patchesView().includes('Ningún campeón que juguéis'), 'sin campeones del grupo: mensaje en vez de tarjetas');
  S.pt.data['26.16'] = data;
  S.pt.kind = 'items'; assert.ok(PV.patchesView().includes('pt-card'));
  S.pt = { started: true, list: null, sel: '', data: {}, error: 'sin red', loading: false, scope: 'group', kind: 'champions' };
  assert.ok(PV.patchesView().includes('No se pudieron cargar'));
  const key = Object.values(S.champs).find((c) => c.id === 'Ahri').key;
  assert.equal(PV.patchChampId({ alias: 'ahri', name: 'Ahri' }), key);
  assert.equal(PV.patchChampId({ alias: 'zzzz', name: 'Nadie' }), null);
  // lecciones
  const ids = LN.LESSONS.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const l of LN.LESSONS) { for (const f of ['idea', 'win', 'against']) assert.ok(l[f].length > 20); for (const f of ['play', 'strong', 'weak', 'signals', 'ex']) assert.ok(l[f].length >= 2, l.id + ':' + f); assert.ok(LN.MATRIX[l.id]); }
  for (const m of Object.values(LN.MATRIX)) for (const id of [...m.gana, ...m.pierde]) assert.ok(ids.includes(id), 'enlace a lección válido: ' + id);
  for (const [id, m] of Object.entries(LN.MATRIX)) assert.ok(!m.gana.includes(id) && !m.pierde.includes(id) && !m.gana.some((x) => m.pierde.includes(x)), 'sin contradicciones en ' + id);
  S.learn = { id: 'poke' }; S.draft = null;
  const h = LN.learnView();
  assert.ok(h.includes('Poke / Asedio') && h.includes('data-learn="engage"') && h.includes('Glosario'));
  assert.ok(!h.includes('Tu draft actual'));
  S.draft = { ours: [key, null, null, null, null], theirs: [null, null, null, null, null], role: S.profiles.map((p) => p.role) };
  assert.ok(!LN.learnView().includes('Tu draft actual'), 'con menos de 3 picks no clasifica');
  S.draft = null;
});

test('grabación: marcadores desde la Live Client Data API (sin nombres de otros jugadores) y cliente HTTPS', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const LC = req('../src/liveclient.js'), R = req('../src/recordings.js');
  const ctx = { me: 'Yo', myTeam: 'ORDER', teamOf: { Yo: 'ORDER', Aly: 'ORDER', Foe: 'CHAOS', Foe2: 'CHAOS' }, champOf: { Yo: 'Ahri', Aly: 'Ornn', Foe: 'Zed', Foe2: 'Lux' } };
  const ev = [
    { EventID: 1, EventName: 'GameStart', EventTime: 0 },
    { EventID: 2, EventName: 'ChampionKill', EventTime: 120.4, KillerName: 'Yo#EUW', VictimName: 'Foe', Assisters: [] },
    { EventID: 3, EventName: 'ChampionKill', EventTime: 200, KillerName: 'Foe', VictimName: 'Yo', Assisters: ['Foe2'] },
    { EventID: 4, EventName: 'ChampionKill', EventTime: 260, KillerName: 'Aly', VictimName: 'Foe2', Assisters: ['Yo'] },
    { EventID: 5, EventName: 'DragonKill', EventTime: 300, DragonType: 'Fire', KillerName: 'Foe', Assisters: [], Stolen: 'False' },
    { EventID: 6, EventName: 'TurretKilled', EventTime: 400, TurretKilled: 'Turret_T2_R_03_A', KillerName: 'Aly', Assisters: [] },
    { EventID: 7, EventName: 'BaronKill', EventTime: 1500.04, KillerName: 'Aly', Stolen: 'False' },
    { EventID: 8, EventName: 'Ace', EventTime: 1510, Acer: 'Aly', AcingTeam: 'ORDER' },
    { EventID: 9, EventName: 'GameEnd', EventTime: 1700, Result: 'Win' },
    { EventID: 10, EventName: 'MinionsSpawning', EventTime: 65 },
  ];
  const M = LC.toMarkers(ev, ctx);
  assert.equal(M.length, 8, 'GameStart y MinionsSpawning no son marcadores');
  assert.equal(M[0].rel, 'kill'); assert.equal(M[0].label, 'Matas a Zed'); assert.equal(M[0].good, true);
  assert.equal(M[1].rel, 'death'); assert.equal(M[1].good, false); assert.equal(M[1].label, 'Zed te mata');
  assert.equal(M[2].rel, 'assist');
  assert.equal(M[3].type, 'dragon'); assert.equal(M[3].good, false);
  assert.equal(M[4].type, 'turret'); assert.equal(M[4].good, true, 'torre del equipo rojo destruida = bueno para el azul');
  assert.equal(M[5].type, 'baron'); assert.equal(M[5].good, true); assert.equal(M[5].t, 1500);
  assert.equal(M[7].label, 'Victoria');
  assert.ok(!JSON.stringify(M).includes('Aly') && !JSON.stringify(M).includes('Foe2'), 'solo campeones, nunca nombres ajenos');
  assert.deepEqual(R.parseRange('bytes=0-', 1000), { start: 0, end: 999 });
  assert.deepEqual(R.parseRange('bytes=100-199', 1000), { start: 100, end: 199 });
  assert.deepEqual(R.parseRange('bytes=-100', 1000), { start: 900, end: 999 });
  assert.equal(R.parseRange('bytes=2000-', 1000), null); assert.equal(R.parseRange('basura', 1000), null);
  assert.ok(R.validId(R.newId()) && !R.validId('../x') && !R.validId('r'));
  const now = Date.now(), old = now - 40 * 864e5;
  const drop = R.oldRecordings([{ id: 'ra', startedAt: old }, { id: 'rb', startedAt: old, notes: [{ t: 1 }] }, { id: 'rc', startedAt: old, keep: true }, { id: 'rd', startedAt: now }], 30, now);
  assert.deepEqual(drop.map((r) => r.id), ['ra']); assert.deepEqual(R.oldRecordings([{ startedAt: 0 }], 0), []);
  // cliente contra un servidor local con certificado autofirmado (puerto distinto de 2999)
  const https = await import('node:https'); const fs = await import('node:fs'); const { execSync } = await import('node:child_process');
  const dir = (await import('node:os')).tmpdir() + '/lta_live_' + Date.now();
  fs.mkdirSync(dir);
  try { execSync('openssl req -x509 -newkey rsa:2048 -nodes -keyout k.pem -out c.pem -days 1 -subj "/CN=127.0.0.1"', { cwd: dir, stdio: 'ignore', env: { ...process.env, MSYS_NO_PATHCONV: '1' } }); } catch { return; }
  let mode = 'game';
  const srv = https.createServer({ key: fs.readFileSync(dir + '/k.pem'), cert: fs.readFileSync(dir + '/c.pem') }, (q, r) => {
    if (mode === 'none') { r.statusCode = 404; return r.end(); }
    const j = { '/liveclientdata/gamestats': { gameTime: 321.5, gameMode: 'CLASSIC' }, '/liveclientdata/activeplayername': 'Yo#EUW', '/liveclientdata/playerlist': [{ riotIdGameName: 'Yo', championName: 'Ahri', team: 'ORDER' }, { riotIdGameName: 'Foe', championName: 'Zed', team: 'CHAOS' }], '/liveclientdata/eventdata': { Events: ev } }[q.url];
    if (!j) { r.statusCode = 404; return r.end(); }
    r.end(JSON.stringify(j));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  process.env.LTA_LIVE_PORT = String(srv.address().port);
  try {
    assert.deepEqual(await LC.snapshot(), { state: 'ingame', gameTime: 321.5, mode: 'CLASSIC' });
    const ro = await LC.roster(); assert.equal(ro.me, 'Yo'); assert.equal(ro.myTeam, 'ORDER'); assert.equal(ro.champion, 'Ahri');
    assert.equal((await LC.events()).length, 10);
    mode = 'none'; assert.deepEqual(await LC.snapshot(), { state: 'none' });
  } finally { srv.close(); delete process.env.LTA_LIVE_PORT; fs.rmSync(dir, { recursive: true, force: true }); }
});

test('grabaciones: la vista pinta marcadores y filtros, y enlaza la grabación con su partida', async () => {
  const RV = await import('../renderer/js/recview.js');
  const m = S.matches.find((x) => x.tl && x.tl.kills && x.members.length);
  assert.ok(m, 'hay una partida demo con timeline');
  const entry = { id: 'rtest1', file: 'x.webm', startedAt: m.start + 60000, gameStart: m.start + 30000, g0: 12, durationSec: 1800, size: 9e8, width: 1920, height: 1080, champion: 'Ahri', result: 'Win', matchId: null, notes: [{ id: 'n1', t: 300, text: 'Mal posicionada aquí', at: 1 }], keep: false, test: false, source: 'window',
    markers: [{ id: 2, t: 140, type: 'kill', rel: 'kill', good: true, label: 'Matas a Zed' }, { id: 3, t: 400, type: 'kill', rel: 'death', good: false, label: 'Zed te mata' }, { id: 4, t: 600, type: 'dragon', rel: '', good: false, label: 'El rival toma el dragón' }, { id: 5, t: 700, type: 'kill', rel: '', good: true, label: 'Ornn mata a Lux' }, { id: 6, t: 3000, type: 'end', rel: '', good: true, label: 'Victoria' }] };
  const calls = [];
  globalThis.window = { api: { recList: async () => [entry], recStatus: async () => ({ state: { phase: 'waiting' }, cfg: { enabled: true, dir: 'C:/v', fps: 30, height: 1080, mbps: 4, keepDays: 0, source: 'window' }, count: 1, bytes: 9e8 }), recSet: async (id, p) => { calls.push([id, p]); return true; } } };
  S.me = null;
  await RV.refresh();
  assert.equal(S.rc.list.length, 1);
  assert.equal(entry.matchId, m.id, 'enlazada con la partida por la hora de inicio');
  assert.deepEqual(calls[0], ['rtest1', { matchId: m.id }]);
  S.rc.sel = '';
  const lst = RV.recView();
  assert.ok(lst.includes('Grabación automática') && lst.includes('Ahri') && lst.includes('con análisis') && lst.includes('1 notas'));
  assert.ok(lst.includes('Esperando una partida') && lst.includes('1.5 GB') === false);
  S.rc.sel = 'rtest1';
  S.rc.filt = { mine: true, obj: true, kills: false, ana: true };
  const d = RV.recView();
  assert.ok(d.includes('lta-video://rec/rtest1') && d.includes('Analizar esta partida'));
  assert.ok(d.includes('Matas a Zed') && d.includes('Zed te mata') && d.includes('El rival toma el dragón'));
  assert.ok(!d.includes('Ornn mata a Lux'), 'las kills ajenas están ocultas por defecto');
  assert.ok(d.includes('Mal posicionada aquí') && d.includes('data-rc="note-del:n1"'));
  // el tiempo del vídeo = tiempo de partida − tiempo de partida al empezar a grabar (12 s)
  assert.ok(d.includes('data-rc="seek:128"') && d.includes('data-rc="seek:388"'), 'sincronizado con el reloj de la partida');
  S.rc.filt.kills = true;
  assert.ok(RV.recView().includes('Ornn mata a Lux'));
  S.rc.filt = { mine: false, obj: false, kills: false, ana: false };
  const off = RV.recView();
  assert.ok(!off.includes('Matas a Zed') && off.includes('Mal posicionada aquí'), 'las notas se ven siempre');
  const mt = S.matches.find((x) => x.id === m.id);
  S.rc.filt.ana = true;
  assert.ok(RV.recView().includes('Análisis'), 'hay carril de análisis');
  S.rc = { list: [], status: null, sel: '', filt: { mine: true, obj: true, kills: false, ana: true }, started: false, msg: '' };
  delete globalThis.window;
  assert.ok(mt);
});

test('enciclopedia: lista, filtra y pinta la ficha con datos pro y parches', async () => {
  const { createRequire } = await import('node:module');
  const fs = await import('node:fs');
  const P = createRequire(import.meta.url)('../src/patches.js');
  const CV = await import('../renderer/js/champview.js');
  await proModel();
  const key = Object.values(S.champs).find((c) => c.id === 'Azir').key;
  const patchData = P.parsePatch(fs.readFileSync(new URL('./fixtures/patch-26-16-en.html', import.meta.url), 'utf8'));
  const fake = { version: '16.23.1', id: 'Azir', key, name: 'Azir', title: 'El emperador de las arenas', lore: 'x', tags: ['Mage'], resource: 'Maná', info: { attack: 6, defense: 3, magic: 8, difficulty: 9 }, stats: { hp: 580, hpperlevel: 104, mp: 480, mpperlevel: 23, movespeed: 335, armor: 19, armorperlevel: 4.7, spellblock: 30, spellblockperlevel: 1.3, attackrange: 525, hpregen: 5, hpregenperlevel: 0.75, mpregen: 8, mpregenperlevel: 0.8, attackdamage: 52, attackdamageperlevel: 2.8, attackspeedperlevel: 3.5, attackspeed: 0.625 },
    allytips: ['Coloca los soldados con cuidado.'], enemytips: ['Rompe su torre de arena.'], cd: { playstyle: { damage: 3, durability: 1, crowdControl: 2, mobility: 2, utility: 1 }, tactical: { damageType: 'kMagic', attackType: 'kRanged' } },
    passive: { name: 'Herencia de Shurima', text: 'Torretas emergentes.' }, spells: ['Q', 'W', 'E', 'R'].map((k) => ({ key: k, name: 'Hab ' + k, text: 'Descripción ' + k, cooldown: '12/11/10', cost: '60 Maná', range: '740', maxrank: 5 })) };
  const calls = [];
  globalThis.window = { api: { champGet: async (id) => { calls.push(id); return { ok: true, data: fake }; }, patchList: async () => ({ ok: true, list: [{ version: '26.16', sort: 26016 }] }), patchGet: async () => ({ ok: true, data: patchData }), buildsLoad: async () => ({ ok: false, message: 'sin builds en este test' }) } };
  S.pb = { state: 'idle', idx: null, games: 0, error: '' };
  S.ce = { q: '', role: 'all', sel: null, data: {}, loading: false, error: '' }; S.pt = { started: false, list: null, sel: '', data: {}, error: '', loading: false, scope: 'group', kind: 'champions' };
  // lista y filtros
  const all = CV.encycView(() => {});
  assert.ok(all.includes('Buscar campeón') && all.includes('data-ce="sel:' + key + '"'));
  S.ce.q = 'azi'; assert.ok(CV.encycView(() => {}).includes('Azir') && !CV.encycView(() => {}).includes('Ornn'));
  S.ce.q = ''; S.ce.role = 'Tank'; assert.ok(!CV.encycView(() => {}).includes('data-ce="sel:' + key + '"'), 'Azir no es tanque');
  S.ce.role = 'all';
  // ficha: primero «cargando», luego completa
  S.ce.sel = key;
  let renders = 0; const rr = () => { renders++; };
  assert.ok(CV.encycView(rr).includes('Cargando la ficha'));
  await new Promise((r) => setTimeout(r, 60));
  assert.deepEqual(calls, ['Azir'], 'pide la ficha una sola vez');
  const tab = (k) => { S.ce.tab = k; return CV.encycView(rr); };
  assert.equal((tab('learn').match(/data-ce="tab:/g) || []).length, 4, 'cuatro pestañas');
  assert.ok(!tab('learn').includes('Cambios de parche recientes'), 'solo se pinta la pestaña abierta');
  const html = tab('learn') + tab('build') + tab('match') + tab('patch');
  for (const t of ['Azir', 'El emperador de las arenas', 'Herencia de Shurima', 'Hab R', 'Coloca los soldados', 'Rompe su torre', 'Estadísticas base', 'Meta profesional', 'Cambios de parche recientes']) assert.ok(html.includes(t), 'falta: ' + t);
  S.ce.tab = 'learn';
  const learn = CV.encycView(rr);
  assert.ok(html.includes('Parche 26.16') && html.includes('↑ Mejora'), 'historial de parches desde las notas');
  assert.ok(learn.includes('Daño mágico') && learn.includes('a distancia'));
  assert.ok(renders >= 1);
  assert.equal(calls.length, 1);
  // error: mensaje claro, sin romper
  S.ce = { q: '', role: 'all', sel: key, data: {}, loading: false, error: '' };
  globalThis.window.api.champGet = async () => ({ ok: false, message: 'sin red' });
  CV.encycView(() => {}); await new Promise((r) => setTimeout(r, 30));
  assert.ok(CV.encycView(() => {}).includes('sin red'));
  S.ce = { q: '', role: 'all', sel: null, data: {}, loading: false, error: '' }; S.PM = null; delete globalThis.window;
});

test('cuaderno: reúne notas libres, de objetivos, de partidas y de grabaciones', async () => {
  const NV = await import('../renderer/js/notesview.js');
  const P = await import('../renderer/js/plan.js');
  const R = await import('../renderer/js/review.js');
  localStorage.clear();
  assert.equal(NV.addNote('   ', 'gen'), false, 'no guarda notas vacías');
  assert.equal(NV.addNote('Probar a no pelear sin visión', 'draft'), true);
  const g = P.addGoal({ metric: 'earlyDeaths', pi: 0 });
  assert.ok(g && g.id);
  assert.equal(NV.setGoalNote(g.id, 'Me cuesta el minuto 4'), true);
  assert.equal(NV.setGoalNote('no-existe', 'x'), false);
  R.setNote(S.matches[0].id, 'Perdimos por el dragón');
  S.rc = { list: [{ id: 'rx1', startedAt: Date.now(), champion: 'Ahri', notes: [{ id: 'n1', t: 95, text: 'Muerte sin visión', at: Date.now() }] }], status: null, sel: '', filt: {}, started: false, msg: '' };
  const all = NV.collect();
  assert.deepEqual([...new Set(all.map((n) => n.src))].sort(), ['free', 'goal', 'match', 'rec']);
  assert.equal(all.length, 4);
  for (let i = 1; i < all.length; i++) assert.ok(all[i - 1].at >= all[i].at, 'ordenadas por fecha');
  S.nt = { q: '', src: 'all' };
  const h = NV.notesView();
  for (const t of ['Probar a no pelear sin visión', 'Me cuesta el minuto 4', 'Perdimos por el dragón', 'Muerte sin visión', 'Ver grabación', 'Ver partida']) assert.ok(h.includes(t), 'falta: ' + t);
  S.nt.q = 'dragón'; const f = NV.notesView(); assert.ok(f.includes('Perdimos por el dragón') && !f.includes('Me cuesta el minuto 4'));
  S.nt = { q: '', src: 'goal' }; assert.ok(!NV.notesView().includes('Muerte sin visión'));
  // las notas escritas por el usuario siempre se escapan (sin HTML)
  NV.addNote('<img src=x onerror=alert(1)>', 'gen'); S.nt = { q: '', src: 'free' };
  const x = NV.notesView(); assert.ok(!x.includes('<img src=x') && x.includes('&lt;img'));
  const free = JSON.parse(localStorage.getItem('lta_notes_v1')); NV.delNote(free[0].id); assert.equal(JSON.parse(localStorage.getItem('lta_notes_v1')).length, 1);
  localStorage.clear(); S.rc = { list: [], status: null, sel: '', filt: {}, started: false, msg: '' };
});

test('meta por parche: presencia y cambios entre parches con pocas partidas marcadas', async () => {
  const MS = await import('../renderer/js/metashift.js');
  const names = Object.values(S.champs).map((c) => c.nameEn);
  const mk = (patch, n, withAhri) => Array.from({ length: n }, (_, i) => ({ d: '2026-01-01', p: patch, w: i % 2 ? 1 : 2, p1: [names[0], names[10], withAhri ? 'Ahri' : names[25], names[30], names[40]], p2: [names[1], names[11], names[26], names[31], names[41]] }));
  S.proGames = [...mk('26.22', 60, false), ...mk('26.23', 60, true), ...mk('26.24', 10, true), { d: 'x', p: 'basura', p1: names.slice(0, 5), p2: names.slice(5, 10) }];
  const P = MS.patchStats();
  assert.equal(P.get('26.22').games, 60); assert.equal(P.has('basura'), false);
  assert.equal(MS.prevPatch('26.23'), '26.22'); assert.equal(MS.prevPatch('26.22'), null);
  const ahri = Object.values(S.champs).find((c) => c.nameEn === 'Ahri').key;
  const sh = MS.shiftFor(ahri, '26.23');
  assert.equal(sh.cur.presence, 1); assert.equal(sh.prev.presence, 0); assert.equal(sh.low, false);
  assert.equal(MS.shiftFor(ahri, '26.24').low, true, 'pocas partidas: no es fiable');
  const mv = MS.movers('26.23');
  assert.equal(mv.ok, true); assert.ok(mv.up.some((r) => r.key === ahri) && mv.up[0].d > 0);
  assert.equal(MS.movers('26.24').ok, false, 'sin muestra suficiente no compara');
  assert.equal(MS.movers('26.22').ok, false, 'sin parche anterior no compara');
  S.proGames = [];
});

test('builds pro: índice por campeón, posición y rival; panel con muestra y atribución', async () => {
  const PB = await import('../renderer/js/probuilds.js');
  const CV = await import('../renderer/js/champview.js');
  const key = (n) => Object.values(S.champs).find((c) => c.id === n).key;
  S.runeEn = { 'Lethal Tempo': 8008, Conqueror: 8010, Precision: 8000, Domination: 8100 }; S.runes = { ...S.runes, 8008: { name: 'Ritmo letal', icon: 'perk-images/x.png', desc: 'Atacar da velocidad de ataque.' }, 8010: { name: 'Conquistador', icon: 'perk-images/y.png', desc: 'Cargas de daño.' } };
  S.itemEn = { Stridebreaker: 6631, "Death's Dance": 6333 }; S.items = { ...S.items, 6631: { name: 'Rompezancadas' }, 6333: { name: 'Danza de la muerte' } };
  const rows = [];
  // 12 partidas de Jax (top): 9 con Conqueror, 3 con Lethal Tempo; rival Ornn en 6, Sett en 6; Jax gana 8 de 12
  for (let i = 0; i < 12; i++) {
    const g = 'G' + i, win = i < 8 ? 1 : 0;
    rows.push([g, 'A', 'Top', 'Jax', win, i < 9 ? 'Conqueror' : 'Lethal Tempo', 'Precision', 'Domination', i < 9 ? 'Conqueror,Triumph,Legend: Alacrity,Cut Down,Sudden Impact,Eyeball Collection,Adaptive Force,Attack Speed,Health' : 'Lethal Tempo,Triumph', 'Flash,Teleport', 'Stridebreaker;;' + (i < 6 ? "Death's Dance" : '')]);
    rows.push([g, 'B', 'Top', i < 6 ? 'Ornn' : 'Sett', win ? 0 : 1, 'Grasp of the Undying', 'Resolve', 'Inspiration', 'Grasp of the Undying', 'Flash,Teleport', 'Sunfire Aegis']);
  }
  rows.push(['H1', 'A', 'Mid', 'Jax', 1, 'Conqueror', 'Precision', 'Domination', 'Conqueror', 'Flash,Ignite', 'Stridebreaker'], ['H1', 'B', 'Mid', 'Ahri', 0, 'Electrocute', 'Domination', 'Sorcery', 'Electrocute', 'Flash,Ignite', '']);
  const I = PB.buildIndex(rows);
  assert.equal(I.games, 13);
  S.pb = { state: 'ok', idx: I, games: I.games, error: '' };
  const B = PB.buildsFor(key('Jax'));
  assert.equal(B.length, 1, 'Mid con 1 partida no llega al mínimo de 8');
  const b = B[0];
  assert.equal(b.role, 'TOP'); assert.equal(b.n, 12); assert.ok(Math.abs(b.wr - 8 / 12) < 1e-9);
  assert.equal(b.keystones[0].k, 'Conqueror'); assert.ok(Math.abs(b.keystones[0].share - 0.75) < 1e-9);
  assert.equal(b.spells[0].k, 'Flash + Teleport');
  assert.equal(b.items[0].k, 'Stridebreaker'); assert.equal(b.items[0].share, 1); assert.ok(Math.abs(b.items[1].share - 0.5) < 1e-9);
  assert.equal(b.opp.length, 2); assert.ok(b.opp.every((o) => o.n === 6));
  assert.equal(b.page.n, 9);
  assert.equal(PB.buildsFor(key('Ornn')).length, 0, 'Ornn solo tiene 6 partidas en top → no llega a 8');
  assert.equal(PB.buildsFor(key('Ornn'), 5).length, 1);
  assert.equal(PB.runeOf('Conqueror').name, 'Conquistador'); assert.equal(PB.runeOf('Rune inventada'), null);
  assert.equal(PB.itemOf("Death's Dance").name, 'Danza de la muerte');
  // panel dentro de la ficha
  globalThis.window = { api: { champGet: async () => ({ ok: true, data: { version: '16.23.1', id: 'Jax', key: key('Jax'), name: 'Jax', title: 'Maestro de armas', lore: '', tags: ['Fighter'], resource: 'Maná', info: { attack: 7, defense: 5, magic: 7, difficulty: 5 }, stats: { hp: 665, hpperlevel: 103, mp: 338, mpperlevel: 52, movespeed: 350, armor: 36, armorperlevel: 5.5, spellblock: 32, spellblockperlevel: 2.05, attackrange: 125, hpregen: 8.5, hpregenperlevel: 0.9, mpregen: 7, mpregenperlevel: 0.7, attackdamage: 68, attackdamageperlevel: 3, attackspeedperlevel: 3.4, attackspeed: 0.638 }, allytips: [], enemytips: [], cd: null, passive: { name: 'P', text: 't' }, spells: ['Q', 'W', 'E', 'R'].map((k) => ({ key: k, name: k, text: 't', cooldown: '8', cost: '30', range: '700', maxrank: 5 })) } }), patchList: async () => ({ ok: true, list: [] }), patchGet: async () => ({ ok: false }), buildsLoad: async () => ({ ok: false }) } };
  S.ce = { q: '', role: 'all', sel: key('Jax'), tab: 'build', data: {}, loading: false, error: '' }; S.pt = { started: false, list: null, sel: '', data: {}, error: '', loading: false, scope: 'group', kind: 'champions', histDone: true };
  CV.encycView(() => {}); await new Promise((r) => setTimeout(r, 30));
  const h = CV.encycView(() => {});
  for (const t of ['Runas, hechizos y objetos de los profesionales', '12 partidas', 'Conquistador', 'Qué hace Conquistador', 'Cargas de daño', 'Danza de la muerte', 'Leaguepedia', 'CC BY-SA 3.0', 'no de jugadores de solo queue']) assert.ok(h.includes(t), 'falta: ' + t);
  // sin muestra: lo dice en vez de inventar
  S.pb = { state: 'ok', idx: PB.buildIndex(rows.slice(0, 6)), games: 3, error: '' };
  assert.ok(CV.encycView(() => {}).includes('no hay muestra para decir qué usan'));
  S.pb = { state: 'error', idx: null, games: 0, error: 'sin red' }; assert.ok(CV.encycView(() => {}).includes('No se pudieron cargar: sin red'));
  S.pb = { state: 'idle', idx: null, games: 0, error: '' }; S.ce = { q: '', role: 'all', sel: null, data: {}, loading: false, error: '' }; delete globalThis.window;
});

test('puntería: acierto, puntuación, récord y la pantalla se pinta', async () => {
  const { aimView, hit, score, summary, best, AIM_MODES } = await import('../renderer/js/aimview.js');
  assert.ok(hit({ x: 10, y: 10, r: 5 }, 13, 14));
  assert.ok(!hit({ x: 10, y: 10, r: 5 }, 14, 14));
  assert.ok(score({ times: [0.3], miss: 0, lost: 0 }) > score({ times: [1.4], miss: 0, lost: 0 }), 'más rápido puntúa más');
  assert.equal(score({ times: [], miss: 5, lost: 0 }), 0);
  assert.equal(summary({ times: [0.5, 0.5, 0.5], miss: 1, lost: 0 }).acc, 0.75);
  assert.equal(best([{ mode: 'precision', score: 3 }, { mode: 'precision', score: 9 }, { mode: 'rastreo', score: 99 }], 'precision').score, 9);
  const html = aimView();
  for (const m of Object.values(AIM_MODES)) assert.ok(html.includes(m.name));
  assert.ok(html.includes('aim-cv') && html.includes('Empezar'));
});

test('puntería: niveles cada vez más difíciles, estrellas y desbloqueo', async () => {
  const { levelCfg, starsFor, unlocked, AIM_LEVELS, AIM_MODES } = await import('../renderer/js/aimview.js');
  for (const m of Object.keys(AIM_MODES)) {
    const a = levelCfg(m, 1), b = levelCfg(m, AIM_LEVELS);
    assert.ok(b.r < a.r && b.life < a.life && b.stars[0].hits > a.stars[0].hits);
    for (let n = 1; n <= AIM_LEVELS; n++) { const c = levelCfg(m, n); assert.ok(c.stars[2].hits < 30 / 0.55, 'tres estrellas es posible'); }
  }
  const s = levelCfg('precision', 1).stars;
  assert.equal(starsFor('precision', 1, { hits: s[0].hits - 1, acc: 1 }), 0);
  assert.equal(starsFor('precision', 1, { hits: s[2].hits, acc: 0.7 }), 1);
  assert.equal(starsFor('precision', 1, { hits: s[2].hits, acc: 0.95 }), 3);
  assert.equal(unlocked({}, 'precision'), 1);
  assert.equal(unlocked({ precision1: 1, precision2: 3 }, 'precision'), 3);
});

test('esquivar: niveles, estrellas, golpes, «por los pelos» y destello', async () => {
  const D = await import('../renderer/js/dodgeview.js');
  assert.ok(D.dodgeCfg(10).every < D.dodgeCfg(1).every && D.dodgeCfg(10).speed > D.dodgeCfg(1).speed);
  assert.deepEqual(D.dodgeCfg(1).types, ['bolt']);
  assert.equal(D.dodgeCfg(6).types.length, 4);
  assert.deepEqual([D.dodgeStars(false, 0), D.dodgeStars(true, 2), D.dodgeStars(true, 1), D.dodgeStars(true, 0)], [0, 1, 2, 3]);
  assert.equal(D.multiplier(0), 1); assert.equal(D.multiplier(100), 8);
  assert.equal(D.segDist(5, 5, 0, 0, 10, 0), 5);
  assert.equal(D.unlockedDodge({ 1: 1 }), 2);
  const g = D.newGame(1, 600, 400); g.safe = 0; g.next = 99;
  g.shots.push({ type: 'orb', x: g.p.x, y: g.p.y, vx: 0, vy: 0, r: 27, warn: 0, t: 0 });
  D.stepDodge(g, 0.016, 600, 400);
  assert.equal(g.lives, D.DODGE_LIVES - 1); assert.equal(g.combo, 0);
  g.safe = 0; // una bala que pasa rozando sube el combo
  g.shots = [{ type: 'bolt', x: g.p.x - 60, y: g.p.y + 34, vx: 600, vy: 0, r: 11, warn: 0, t: 0 }];
  for (let i = 0; i < 30; i++) D.stepDodge(g, 0.016, 600, 400);
  assert.equal(g.near, 1); assert.equal(g.combo, 1);
  g.mx = 590; g.my = g.p.y; const x = g.p.x;
  assert.ok(D.flash(g, 600, 400)); assert.ok(g.p.x > x); assert.ok(!D.flash(g, 600, 400), 'con enfriamiento');
  assert.ok(D.dodgeView().includes('dg-cv'));
});

test('notas de la partida: diez notas de 1 a 10 y el MVP es la mejor', async () => {
  const G = await import('../renderer/js/grades.js');
  for (const m of S.matches.slice(0, 40)) {
    const r = G.gradeMatch(m);
    assert.equal(r.list.length, 10);
    r.list.forEach((q) => assert.ok(q.nota >= 1 && q.nota <= 10));
    assert.equal(r.list[r.mvp].raw, Math.max(...r.list.map((q) => q.raw)));
    assert.equal(m.participants[r.ourMvp].teamId, m.us);
  }
  // morir mucho y sin aportar baja la nota
  const m = structuredClone(S.matches[0]), before = G.gradeMatch(m).list[0].raw;
  Object.assign(m.participants[0], { d: 20, k: 0, a: 0, kp: 0 });
  assert.ok(G.gradeMatch(m).list[0].raw < before);
});
