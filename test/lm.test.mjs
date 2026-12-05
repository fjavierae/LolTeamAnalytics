import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const LM = createRequire(import.meta.url)('../src/lolmatchups.js');
const row = (n, d, wr, g, games, take) => `<tr><td><span><img src="x" alt=""/><span>${n}</span></span></td><td><span title="Author&#x27;s rating: ${d} (6/6, more filled = easier)"><span>${d}</span></span></td><td>${wr}<!-- -->%</td><td>${g}</td><td>${games}</td><td><span>�</span></td><td><span><span>1</span></span></td><td>${take}</td></tr>`;
const HTML = `<h1>Renekton Matchups</h1><span>Top</span> <span>Patch 16.23</span><table><thead><tr><th>Opponent</th></tr></thead><tbody>${row('Ambessa', 'Easy', '54.4', '+586', '2,807', 'Avoid her &amp; punish')}${row('Xin Zhao', 'Hard', '40', '-1,032', '52', 'Click to view cooldowns, build &amp; add the first tip')}</tbody></table>`;

test('lolmatchups: se lee la tabla de la página', () => {
  const d = LM.parse(HTML);
  assert.equal(d.role, 'Top'); assert.equal(d.patch, '16.23'); assert.equal(d.rows.length, 2);
  assert.deepEqual([d.rows[0].foe, d.rows[0].wr, d.rows[0].gold15, d.rows[0].games, d.rows[0].diff, d.rows[0].take], ['Ambessa', 54.4, 586, 2807, 'Easy', 'Avoid her & punish']);
  assert.equal(d.rows[1].gold15, -1032); assert.equal(d.rows[1].take, '');
  assert.equal(LM.parse('<p>nada</p>'), null);
});

test('lolmatchups: se guarda unos días, no se vuelve a pedir y un fallo usa lo guardado', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-'));
  let calls = 0;
  const ok = async () => { calls++; return { ok: true, text: async () => HTML }; };
  assert.ok((await LM.champion({ dir, id: 'Renekton', fetcher: ok })).ok);
  assert.ok((await LM.champion({ dir, id: 'Renekton', fetcher: ok })).ok);
  assert.equal(calls, 1);
  const later = await LM.champion({ dir, id: 'Renekton', fetcher: async () => ({ ok: false, status: 500 }), now: () => Date.now() + 10 * 86400e3 });
  assert.ok(later.ok && later.stale);
  assert.equal((await LM.champion({ dir, id: '../x', fetcher: ok })).ok, false);
  fs.rmSync(dir, { recursive: true, force: true });
});
