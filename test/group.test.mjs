import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { nights, slotGrid, byGameNumber, stopAdvice, pairMatrix, partners, absLp, lpName, lpSeries, lpPace } from '../renderer/js/groupstats.js';

const require = createRequire(import.meta.url);
const { nextSnapshots } = require('../src/lphist.js');
const H = 3600e3, mk = (start, win, pis = [0, 1], extra = {}) => ({ start, dur: 1800, win, n: pis.length, queue: 440, members: pis.map((pi) => ({ pi, p: { win, k: 5, d: 3, a: 4 } })), ...extra });

test('las partidas separadas más de 90 min son noches distintas', () => {
  const t = Date.UTC(2026, 5, 1, 20);
  const ns = nights([mk(t, true), mk(t + 40 * 60e3, false), mk(t + 3 * H, true), mk(t, true, [0])]);
  assert.equal(ns.length, 2);
  assert.equal(ns[0].games.length, 2);
  assert.equal(ns[0].w, 1);
  assert.deepEqual(ns[0].who, [0, 1]);
});

test('el mapa de huecos cuenta las partidas por día y franja', () => {
  const t = new Date(2026, 5, 1, 21).getTime(); // lunes por la noche
  const c = slotGrid([mk(t, true), mk(t + 1e3, false)]);
  assert.equal(c[0][2].g, 2);
  assert.equal(c[0][2].wr, 0.5);
  assert.equal(c[1][2].g, 0);
});

test('detecta cuándo parar si las últimas partidas de la noche se hunden', () => {
  const ns = [];
  for (let n = 0; n < 14; n++) {
    const base = 1e12 + n * 24 * H, games = [];
    for (let i = 0; i < 5; i++) games.push(mk(base + i * 40 * 60e3, i < 3 ? n % 4 !== 0 : n % 5 === 0));
    ns.push({ games, w: 0 });
  }
  const a = stopAdvice(ns);
  assert.ok(a && a.after === 3, 'debería recomendar parar tras la 3.ª');
  assert.ok(a.early > a.late + 0.1);
  assert.equal(stopAdvice(ns.map((n) => ({ games: n.games.map((m) => ({ ...m, win: true })) }))), null);
  assert.equal(byGameNumber(ns)[0].g, 14);
});

test('la matriz de pares mide el efecto de jugar juntos', () => {
  const ms = [];
  for (let i = 0; i < 8; i++) ms.push(mk(i * H * 5, i < 7, [0, 1])); // juntos: 7-1
  for (let i = 0; i < 6; i++) ms.push(mk(1e10 + i, i < 2, [0]), mk(2e10 + i, i < 2, [1])); // solos: 2-4
  const M = pairMatrix(ms, 2);
  assert.ok(M[0][1].ok && M[0][1] === M[1][0]);
  assert.ok(M[0][1].lift > 0.4, `efecto ${M[0][1].lift}`);
  const P = partners(ms, 2);
  assert.equal(P[0].best.j, 1);
  assert.ok(isFinite(P[0].best.kdaWith));
});

test('LP: escalera absoluta y nombres', () => {
  assert.equal(absLp({ tier: 'GOLD', rank: 'II', lp: 47 }), 3 * 400 + 200 + 47);
  assert.equal(absLp({ tier: 'MASTER', lp: 120 }), 2920);
  assert.equal(lpName(absLp({ tier: 'EMERALD', rank: 'IV', lp: 63 })), 'Esmeralda IV · 63 LP');
  assert.ok(Number.isNaN(absLp(null)));
});

test('LP: las fotos reales mandan y la estimación va hacia atrás desde ellas', () => {
  const prof = { ranks: [{ queue: 'RANKED_SOLO_5x5', tier: 'GOLD', rank: 'II', lp: 50 }], lpHist: [{ t: 1000, queue: 'RANKED_SOLO_5x5', tier: 'GOLD', rank: 'II', lp: 50 }] };
  const ms = [mk(500, true, [0], { queue: 420 }), mk(400, false, [0], { queue: 420 }), mk(2000, true, [0], { queue: 420 })];
  const s = lpSeries(prof, ms, 0);
  assert.equal(s.filter((x) => x.real).length, 1);
  assert.equal(s.length, 3, 'una real y dos estimadas anteriores a ella');
  assert.ok(s[0].t < s[1].t && s[1].t < s[2].t);
  assert.equal(s[1].v, s[2].v - 22 + 0, 'la victoria de t=500 dio +22: antes de ella había 22 menos');
});

test('LP: ritmo y proyección', () => {
  const prof = { ranks: [{ queue: 'RANKED_SOLO_5x5', tier: 'GOLD', rank: 'II', lp: 50 }] };
  const ms = Array.from({ length: 20 }, (_, i) => mk(i * 1e6, i % 4 !== 0, [0], { queue: 420 }));
  const p = lpPace(prof, ms, 0);
  assert.ok(p.wr === 0.75 && p.perGame > 0 && p.eta.dir === 'up' && p.eta.games >= 1);
  assert.equal(lpPace(prof, ms.slice(0, 3), 0).wr, undefined);
});

test('las fotos del rango solo se guardan si algo cambia', () => {
  const r = [{ queue: 'RANKED_SOLO_5x5', tier: 'GOLD', rank: 'II', lp: 50 }];
  let h = nextSnapshots([], r, 1);
  assert.equal(h.length, 1);
  assert.equal(nextSnapshots(h, r, 2).length, 1);
  h = nextSnapshots(h, [{ ...r[0], lp: 72 }], 3);
  assert.equal(h.length, 2);
  assert.equal(nextSnapshots(h, [{ queue: 'RANKED_TFT', tier: 'GOLD', rank: 'I', lp: 1 }], 4).length, 2);
});
