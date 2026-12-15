import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { parseResults, matchupOnly } = createRequire(import.meta.url)('../src/ytsearch.js');
const v = (title, secs = 600, by = 'canal') => ({ id: 'abcdefghijk', title, by, secs });

test('solo valen los vídeos que enfrentan a los dos campeones', () => {
  const ok = [v('Darius vs Garen TOP'), v('GAREN contra DARIUS | guía'), v('Challenger Darius (TOP) vs Garen')];
  const no = [v('Guía de Darius 2026'), v('Darius y Garen: lore'), v('Darius vs Garen', 30), v('Wild Rift Darius vs Garen'), v('Dariuss vs Garenn'), v('Darius Top vs Garen - EUW Challenger Patch 26.16'), v('Darius vs Garen', 600, 'Darius Challenger Replays'), v('How to beat Darius vs Garen'), { ...v('Darius contra Garen'), years: 7 }];
  // primero los que están en español
  assert.deepEqual(matchupOnly([...no, ...ok], 'Darius', 'Garen'), [ok[1], ok[0], ok[2]]);
  assert.equal(matchupOnly([v("Kai'Sa vs Nunu"), v('Lee Sin vs KaiSa')], "Kai'Sa", 'Nunu y Willump').length, 1);
});

test('lee los resultados de la página de búsqueda', () => {
  const data = { a: [{ videoRenderer: { videoId: 'abcdefghijk', title: { runs: [{ text: 'A vs B' }] }, ownerText: { runs: [{ text: 'canal' }] }, lengthText: { simpleText: '1:02:03' } } }] };
  assert.deepEqual(parseResults('<script>var ytInitialData = ' + JSON.stringify(data) + ';</script>'), [{ id: 'abcdefghijk', title: 'A vs B', by: 'canal', secs: 3723, years: 0 }]);
  assert.equal(parseResults('<html></html>'), null);
});

test('cada vídeo de campeón tiene un id de YouTube, canal y título', async () => {
  const { CHAMP_VIDEOS } = await import('../renderer/js/champvideos.js');
  assert.ok(Object.keys(CHAMP_VIDEOS).length >= 170);
  for (const [k, [id, by, title]] of Object.entries(CHAMP_VIDEOS)) assert.ok(/^[\w-]{11}$/.test(id) && by && title, k);
});

test('si falla una de las dos búsquedas, se usa la otra', async () => {
  const { searchMatchup } = createRequire(import.meta.url)('../src/ytsearch.js');
  const page = 'var ytInitialData = ' + JSON.stringify({ a: { videoRenderer: { videoId: 'abcdefghijk', title: { runs: [{ text: 'Darius contra Garen' }] }, lengthText: { simpleText: '5:00' } } } }) + ';</script>';
  const fetcher = async (url) => { if (url.includes('ganar')) throw new Error('bucle'); return { ok: true, text: async () => page }; };
  assert.equal((await searchMatchup('Darius', 'Garen', fetcher)).length, 1);
  await assert.rejects(searchMatchup('Darius', 'Garen', async () => { throw new Error('sin red'); }));
});

test('las partidas de domisumReplay valen aunque sean repeticiones, y van primero', () => {
  const dom = (t) => v(t, 1500, 'domisumReplay: Jinx');
  const l = [v('Jinx vs Caitlyn guía como ganar'), dom('JINX & Lulu vs CAITLYN & Thresh (ADC) | KR Master | 26.13'), dom('JINX vs ASHE (ADC) | EUW Master | 26.2'), dom('JINX & Nami vs CAITLYN & Neeko (ADC) | EUW Master | 26.9')];
  const r = matchupOnly(l, 'Jinx', 'Caitlyn');
  assert.deepEqual(r.map((x) => x.title), [l[1].title, l[3].title, l[0].title]);
  assert.equal(matchupOnly([v('Jinx vs Caitlyn - EUW Master Patch 26.9', 1500, 'otro canal')], 'Jinx', 'Caitlyn').length, 0); // una repetición de otro canal sigue fuera
});

test('vídeos de combos: forma de la lista y todos son de campeones con vídeo de habilidades', async () => {
  const { CHAMP_COMBOS } = await import('../renderer/js/champcombos.js');
  const { CHAMP_VIDEOS } = await import('../renderer/js/champvideos.js');
  const ids = Object.keys(CHAMP_COMBOS);
  assert.ok(ids.length > 100);
  for (const id of ids) { const [yt, by, title] = CHAMP_COMBOS[id]; assert.ok(/^[\w-]{11}$/.test(yt) && by && title, id); assert.ok(CHAMP_VIDEOS[id], id); }
});
