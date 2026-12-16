import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

const env = await setup();
const { S } = env;
const { LEVELS, LESSONS, LINES, PHASES } = await import('../renderer/js/fundamentals.js');
const F = await import('../renderer/js/fundview.js');
const { VIDEOS } = await import('../renderer/js/fundvideos.js');
const { checkOf } = await import('../renderer/js/matchgoals.js');

test('las lecciones están completas y tienen vídeo', () => {
  assert.equal(LESSONS.length, 45);
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, 45);
  for (const l of LESSONS) {
    assert.ok(LEVELS.some((x) => x.id === l.level) && l.idea && l.mistake && l.points.length >= 3, l.id);
    assert.ok(VIDEOS[l.id].length, l.id);
    for (const [id, by, title] of VIDEOS[l.id]) assert.ok(/^[\w-]{11}$/.test(id) && by && title, id);
    if (l.check) assert.ok(checkOf(l.check), l.check);
  }
});

test('ruta: marcar como aprendida avanza y se puede quitar', () => {
  localStorage.clear();
  S.me = 0; S.fu = null;
  assert.equal(F.nextLesson().id, 'win');
  F.fundAction('done:win');
  assert.equal(F.nextLesson().id, 'phases');
  F.fundAction('done:win');
  assert.equal(F.nextLesson().id, 'win');
  for (const l of LESSONS) {
    F.fundAction('open:' + l.id);
    const html = F.fundView();
    assert.ok(html.includes(l.title) && !/undefined|NaN/.test(html), l.id);
    const id = VIDEOS[l.id][0][0];
    assert.ok(html.includes(`data-fu="play:${id}"`) && F.playerHtml(id).includes(`youtube-nocookie.com/embed/${id}`), l.id);
    if (l.lane != null) assert.ok(html.includes('fu-lane'));
  }
});

test('por línea y etapa: cada posición tiene sus tres etapas y solo la tuya cuenta en la ruta', () => {
  assert.equal(LINES.length, 5); assert.equal(PHASES.length, 3);
  for (const li of LINES) for (const p of PHASES) assert.equal(LESSONS.filter((l) => l.role === li.id && l.phase === p.id).length, 1, li.id + p.id);
  localStorage.clear();
  S.me = 0; S.fu = null; S.profiles = [{ role: 'JUNGLE' }];
  const mine = F.routeLessons().filter((l) => l.role);
  assert.deepEqual(mine.map((l) => l.id), ['jungle-early', 'jungle-mid', 'jungle-late']);
  S.fu = { open: null };
  let html = F.fundView();
  assert.ok(html.includes('Por línea y etapa') && html.includes('Jungla · primeros minutos') && html.includes('la tuya') && !html.includes('Top · fase de líneas'));
  F.fundAction('role:UTILITY');
  html = F.fundView();
  assert.ok(html.includes('Support · fase de líneas') && !html.includes('Jungla · primeros minutos') && !/undefined|NaN/.test(html));
  F.fundAction('open:utility-mid');
  html = F.fundView();
  assert.ok(html.includes('Las etapas de Support') && html.includes('Estás aquí'));
  F.fundAction('back');
  assert.equal(S.fu.role, 'UTILITY');
});

test('vídeos que no sirven: se marcan y salen en la lista para cambiarlos', () => {
  localStorage.clear();
  S.me = 0; S.fu = null;
  const id = VIDEOS.freeze[0][0];
  F.fundAction('v:bad:' + id);
  assert.ok(F.badVideos().includes(`https://youtu.be/${id}`));
  assert.ok(F.fundView().includes('no sirven (1)'));
  F.fundAction('v:ok:' + id);
  assert.equal(F.badVideos(), '');
});

test('cada lección tiene sus situaciones y al acertarlas todas queda aprendida', async () => {
  const { CASES } = await import('../renderer/js/fundcases.js');
  const { PLACES } = await import('../renderer/js/fundmap.js');
  assert.deepEqual(Object.keys(CASES).sort(), LESSONS.map((l) => l.id).sort());
  for (const [id, list] of Object.entries(CASES)) {
    assert.equal(list.length, 2, id);
    for (const q of list) {
      assert.ok(q.q && q.opts.length === 3 && q.opts.every((o) => o.text && o.why), id);
      if (q.map) assert.ok(PLACES[q.map.me] && (!q.map.obj || PLACES[q.map.obj]), id);
    }
  }
  localStorage.clear();
  S.me = 0; S.fu = null;
  F.fundAction('open:recall');
  F.fundAction('ans:0:1');
  let html = F.fundView();
  assert.ok(html.includes('No es la mejor') && html.includes('fu-cmap') && !/undefined|NaN/.test(html));
  F.fundAction('ans:0:0');
  assert.equal(F.fundState().passed.recall, undefined);
  F.fundAction('ans:1:0');
  assert.ok(F.fundState().passed.recall);
  html = F.fundView();
  assert.ok(html.includes('2 de 2'));
});
