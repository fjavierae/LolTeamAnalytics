import test from 'node:test';
import assert from 'node:assert/strict';
import { LOLDLE } from '../renderer/js/loldledata.js';
import { POOL, COLUMNS, compare, attrs, dayKey, dailyTarget, redact, sentences, loreShown, splashZoom, newGame, guess, failsOf, stats, shareText } from '../renderer/js/loldle.js';

test('todos los campeones tienen los siete datos completos', () => {
  assert.ok(POOL.length >= 173);
  for (const k of POOL) {
    const a = attrs(k);
    for (const [c] of COLUMNS) assert.ok(c === 'year' ? a.year >= 2009 && a.year <= 2027 : a[c].length && a[c].every(Boolean), `${k} ${c} ${LOLDLE[k]}`);
  }
});

test('la comparación marca igual, en parte, distinto y la dirección del año', () => {
  const same = compare(103, 103); // Ahri
  assert.ok(same.every((x) => x.state === 'ok'));
  const by = (g, t) => Object.fromEntries(compare(g, t).map((x) => [x.k, x]));
  const x = by(103, 222); // Ahri (2011, Mid) frente a Jinx (2013, ADC)
  assert.equal(x.gender.state, 'ok');
  assert.equal(x.pos.state, 'no');
  assert.equal(x.region.state, 'no');
  assert.equal(x.year.dir, 1);
  assert.equal(by(222, 103).year.dir, -1);
  assert.equal(by(86, 102).species.state, 'part'); // Garen (humano) y Shyvana (humana y dragón)
});

test('el reto diario es el mismo para todos y no repite hasta recorrer todos', () => {
  assert.equal(dayKey(new Date(2026, 11, 6, 23, 50)), '2026-12-06');
  assert.equal(dailyTarget('classic', '2026-12-06'), dailyTarget('classic', '2026-12-06'));
  const start = Math.ceil(Math.round(Date.UTC(2027, 0, 1) / 86400000) / POOL.length) * POOL.length, seen = new Set();
  for (let i = 0; i < POOL.length; i++) seen.add(dailyTarget('classic', new Date((start + i) * 86400000).toISOString().slice(0, 10)));
  assert.equal(seen.size, POOL.length);
  const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
  assert.ok(days.some((d) => dailyTarget('classic', d) !== dailyTarget('splash', d)));
});

test('intentos, historia sin nombres y pistas que se abren', () => {
  const g = newGame(222);
  assert.equal(guess(g, 103), true);
  assert.equal(guess(g, 103), false);
  assert.equal(guess(g, 999999), false);
  assert.equal(guess(g, 222), true);
  assert.deepEqual([g.won, failsOf(g), guess(g, 86)], [true, 1, false]);
  const out = redact('Jarvan IV, el ejemplo de Demacia. El príncipe Jarvan lidera. Jarvanismo aparte.', ['Jarvan IV']);
  assert.equal(out, '█████, el ejemplo de Demacia. El príncipe █████ lidera. Jarvanismo aparte.');
  assert.equal(redact('Miss Fortune dispara. La señorita Fortune sonríe.', ['Miss Fortune']), '█████ dispara. La señorita █████ sonríe.');
  assert.equal(redact("Kai'Sa huye.", ["Kai'Sa"]), '█████ huye.');
  assert.equal(sentences('Una. Dos. ¿Tres? Sí.').length, 4);
  assert.deepEqual([loreShown(6, 0), loreShown(6, 2), loreShown(6, 40)], [1, 2, 6]);
  assert.ok(splashZoom(0) > splashZoom(3) && splashZoom(50) === 1.3);
});

test('racha, estadísticas y resultado para compartir sin nombres', () => {
  const won = (n = 1) => ({ t: 1, g: Array(n).fill(1), won: true, gave: false });
  const daily = { '2026-12-01|classic': won(2), '2026-12-02|classic': won(4), '2026-12-04|classic': won(), '2026-12-05|classic': won(), '2026-12-05|splash': won() };
  const s = stats(daily, 'classic', '2026-12-06');
  assert.deepEqual([s.streak, s.best, s.won, s.played, s.avg], [2, 2, 4, 4, 2]);
  assert.equal(stats({ ...daily, '2026-12-06|classic': { t: 1, g: [], won: false, gave: true } }, 'classic', '2026-12-06').streak, 0);
  assert.equal(stats(daily, 'classic', '2026-12-08').streak, 0);
  const text = shareText({ mode: 'classic', day: '2026-12-06', player: 'Javi', game: { t: 222, g: [103, 222], won: true, gave: false } });
  assert.match(text, /06\/12\/2026 · Clásico\nJavi: 2 intentos\n/);
  assert.ok(text.endsWith('🟩'.repeat(7)));
  assert.doesNotMatch(text, /Jinx|Ahri/);
});

test('la pantalla se dibuja en los cuatro modos, sugiere al escribir y no destripa el nombre', async () => {
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear() };
  const info = { version: '16.23.1', name: 'Campeón7', title: 'el Séptimo', lore: 'Campeón7 nació lejos. El Séptimo volvió. Fin del cuento.', passive: { name: 'Pas', img: 'x.png' }, spells: [1, 2, 3, 4].map((i) => ({ key: 'QWER'[i - 1], name: `H${i}`, img: `${i}.png` })) };
  globalThis.window = { api: { champGet: async () => ({ ok: true, data: info }), modelList: async () => [] } };
  const { S } = await import('../renderer/js/core.js');
  S.champs = Object.fromEntries(POOL.map((k) => [k, { key: k, id: `Id${k}`, name: `Campeón${k}`, nameEn: `Champ${k}`, title: 'x', tags: [] }]));
  S.profiles = []; S.me = null; S.ver = '16.23.1';
  const V = await import('../renderer/js/loldleview.js');
  for (const mode of ['classic', 'ability', 'splash', 'lore']) {
    V.loldleAction('free:1'); V.loldleAction(`mode:${mode}`);
    S.loldle.q = 'campeon1';
    const hits = V.suggestions('campeon1');
    assert.ok(hits.length > 0 && hits.length <= 8);
    assert.ok(V.loldleView().includes('id="ld-q"'));
    V.loldleEnter();
    await new Promise((r) => setTimeout(r, 5));
    const html = V.loldleView();
    assert.ok(!/undefined|NaN/.test(html), `${mode}: ${html.match(/.{40}(undefined|NaN).{40}/)}`);
    if (mode === 'lore' && html.includes('ld-input')) assert.ok(html.includes('█████') && !html.split('ld-lore')[1].split('ld-input')[0].includes('Campeón7'));
  }
  V.loldleAction('free:0'); V.loldleAction('mode:classic'); V.loldleAction('giveup');
  assert.ok(V.loldleView().includes('Pulsa otra vez'));
  V.loldleAction('giveup');
  assert.ok(V.loldleView().includes('ld-result lost'));
});
