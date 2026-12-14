import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { parseResults, matchupOnly } = createRequire(import.meta.url)('../src/ytsearch.js');
const v = (title, secs = 600, by = 'canal') => ({ id: 'abcdefghijk', title, by, secs });

test('solo valen los vídeos que enfrentan a los dos campeones', () => {
  const ok = [v('Darius vs Garen TOP'), v('GAREN contra DARIUS | guía'), v('Challenger Darius (TOP) vs Garen')];
  const no = [v('Guía de Darius 2026'), v('Darius y Garen: lore'), v('Darius vs Garen', 30), v('Wild Rift Darius vs Garen'), v('Dariuss vs Garenn')];
  // primero los que están en español
  assert.deepEqual(matchupOnly([...no, ...ok], 'Darius', 'Garen'), [ok[1], ok[0], ok[2]]);
  assert.equal(matchupOnly([v("Kai'Sa vs Nunu"), v('Lee Sin vs KaiSa')], "Kai'Sa", 'Nunu y Willump').length, 1);
});

test('lee los resultados de la página de búsqueda', () => {
  const data = { a: [{ videoRenderer: { videoId: 'abcdefghijk', title: { runs: [{ text: 'A vs B' }] }, ownerText: { runs: [{ text: 'canal' }] }, lengthText: { simpleText: '1:02:03' } } }] };
  assert.deepEqual(parseResults('<script>var ytInitialData = ' + JSON.stringify(data) + ';</script>'), [{ id: 'abcdefghijk', title: 'A vs B', by: 'canal', secs: 3723 }]);
  assert.equal(parseResults('<html></html>'), null);
});

test('cada vídeo de campeón tiene un id de YouTube, canal y título', async () => {
  const { CHAMP_VIDEOS } = await import('../renderer/js/champvideos.js');
  assert.ok(Object.keys(CHAMP_VIDEOS).length >= 170);
  for (const [k, [id, by, title]] of Object.entries(CHAMP_VIDEOS)) assert.ok(/^[\w-]{11}$/.test(id) && by && title, k);
});
