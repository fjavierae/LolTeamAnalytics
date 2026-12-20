import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

const { S } = await setup();
const T = await import('../renderer/js/training.js');
const MC = await import('../renderer/js/mycoach.js');
const MG = await import('../renderer/js/matchgoals.js');

test('cada disciplina mide cosas que existen y cada puesto tiene al menos tres', () => {
  for (const d of T.DISCIPLINES) { assert.ok(d.checks.every((c) => MG.checkOf(c)), d.id); assert.ok(d.why && d.drills.all.length >= 3); }
  for (const pi of [0, 1, 2, 3, 4]) assert.ok(T.disciplinesFor(pi).length >= 3, S.profiles[pi].role);
  assert.ok(!T.disciplinesFor(S.profiles.findIndex((p) => p.role === 'UTILITY')).some((d) => d.id === 'farm'), 'el support no se mide en farmeo');
});

test('las comprobaciones nuevas miden farmeo y visión por minuto', () => {
  localStorage.clear(); S.me = 0;
  const m = S.matches.find((q) => q.members && q.tl && q.members.some((x) => x.pi === 0));
  const r = MG.gameResults(m, 0);
  assert.ok(r.vspm && /por minuto/.test(r.vspm.text));
  if (S.profiles[0].role !== 'UTILITY') assert.ok(r.csm && /súbditos por minuto/.test(r.csm.text));
});

test('rangos, experiencia y nivel salen de lo medido y no se suman dos veces', () => {
  localStorage.clear(); S.me = 0;
  const a = T.profile(0), b = T.profile(0);
  assert.equal(a.xp, b.xp, 'calcular dos veces da lo mismo');
  assert.ok(a.xp >= 0 && a.lv >= 1 && a.into >= 0 && a.into < a.span);
  assert.equal(T.levelOf(0), 1); assert.equal(T.levelOf(T.xpAt(5)), 5);
  assert.ok(a.sk.every((s) => s.tier >= 0 && s.tier <= 3));
  assert.equal(a.quests.length, 3);
  assert.ok(a.badges.length >= 10);
});

test('estudiar suma experiencia y la racha cuenta días seguidos', () => {
  localStorage.clear(); S.me = 0;
  const before = T.profile(0).xp;
  const DAY = 86400000, now = Date.now();
  T.touch(0, now); T.touch(0, now - DAY); T.touch(0, now - 2 * DAY);
  assert.ok(T.streakOf(0, [], now).n >= 3);
  const P = T.profile(0);
  assert.ok(P.badges.find((x) => x.id === 'streak3').ok);
  localStorage.setItem('lessons_v1', JSON.stringify({ 0: { early10: { check: 'early10', quizAt: now, startedAt: now, passed: true, passedAt: now } } }));
  assert.ok(T.profile(0).xp >= before + 90, 'lección aprendida, practicada y superada');
});

test('la pantalla del coach enseña nivel, misiones, disciplinas e insignias y abre el detalle', () => {
  localStorage.clear(); S.me = 0; S.ct = 'plan'; S.cd = null; S.td = null; S.skipTest = true;
  let html = MC.coachView();
  for (const t of ['Misiones de la semana', 'kz-map', 'Insignias', 'coach-disc:lane']) assert.ok(html.includes(t), t);
  assert.ok(!/undefined|NaN/.test(html));
  S.cd = 'vision'; html = MC.coachView();
  assert.ok(html.includes('Por qué importa') && html.includes('Ejercicios para tu puesto') && !/undefined|NaN/.test(html));
  S.cd = null;
});

test('prueba de nivel: con casi todo acertado el concepto queda dominado y se salta la teoría; con fallos hay huecos', async () => {
  const PL = await import('../renderer/js/placement.js');
  localStorage.clear(); S.me = 0; S.ct = 'plan'; S.cd = null; S.td = null; S.skipTest = false; S.ptest = null;
  assert.ok(MC.coachView().includes('qué sabes ya') && MC.coachView().includes('coach-test:all'), 'sin prueba, el plan empieza por ella');
  assert.equal(T.profile(0).sk.find((s) => s.d.id === 'lane').concept, 'unknown');
  const run = (picks) => { MC.coachAction('coach-test:lane'); picks.forEach((j) => { MC.coachAction(`coach-pick:${j}`); MC.coachAction('coach-next'); }); };
  assert.ok(MC.coachView().length > 0);
  run([0, 0, 0, 0]);
  assert.equal(S.ptest.saved[0].r.ok, 4);
  assert.ok(MC.coachView().includes('Concepto dominado'));
  MC.coachAction('coach-test:');
  assert.equal(T.profile(0).sk.find((s) => s.d.id === 'lane').concept, 'known');
  assert.ok(PL.placedKnown(0, 'death'), 'lo demostrado no se vuelve a estudiar');
  run([1, 2, 1, 0]);
  assert.equal(T.profile(0).sk.find((s) => s.d.id === 'lane').concept, 'gap');
  assert.ok(MC.coachView().includes('Hay huecos: primero estudiar'));
  MC.coachAction('coach-test:');
  assert.ok(!/undefined|NaN/.test(MC.coachView()));
});

test('la prueba de nivel no pisa el estado de la sección Parches (S.pt)', () => {
  localStorage.clear(); S.me = 0; S.ct = 'plan'; S.cd = null; S.td = null; S.ptest = null; S.skipTest = true;
  S.pt = { started: false, list: null, sel: '', data: {}, error: '', loading: false, scope: 'group', kind: 'champions' };
  const html = MC.coachView();
  assert.ok(html.includes('kz-map') && !/Error|undefined/.test(html));
  assert.equal(S.pt.kind, 'champions');
});

test('la prueba de nivel completa recorre todas las disciplinas y fija el mapa de nivel', () => {
  localStorage.clear(); S.me = 0; S.ct = 'plan'; S.cd = null; S.td = null; S.ptest = null; S.skipTest = false;
  MC.coachAction('coach-test:all');
  const n = S.ptest.items.length, ds = T.disciplinesFor(0).length;
  assert.equal(n, ds * 3);
  for (let i = 0; i < n; i++) { MC.coachView(); MC.coachAction('coach-pick:' + (i % 2 ? 0 : 1)); MC.coachAction('coach-next'); }
  assert.equal(S.ptest.saved.length, ds);
  const html = MC.coachView();
  assert.ok(html.includes('Tu mapa de nivel') && !/undefined|NaN/.test(html));
  MC.coachAction('coach-test:');
  const plan = MC.coachView();
  assert.ok(plan.includes('kz-map') && !/undefined|NaN/.test(plan) && !plan.includes('qué sabes ya'));
  assert.ok(T.profile(0).sk.every((s) => s.concept !== 'unknown'));
});

test('el Coach dibuja el mapa y las runas con las mismas disciplinas', () => {
  S.me = 0; S.ct = 'plan'; S.cd = null; S.td = null; S.ptest = null; S.skipTest = true;
  MC.coachAction('coach-view:map');
  const a = MC.coachView(), n = T.disciplinesFor(0).length;
  assert.ok(a.includes('kz-map') && (a.match(/data-act="coach-disc:/g) || []).length >= n && !/undefined|NaN/.test(a));
  MC.coachAction('coach-view:runes');
  const b = MC.coachView();
  assert.ok(b.includes('kz-runes') && (b.match(/data-act="coach-disc:/g) || []).length >= n && !/undefined|NaN/.test(b));
  MC.coachAction('coach-view:map');
});
