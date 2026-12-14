import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const LM = createRequire(import.meta.url)('../src/lolmatchups.js');
const row = (n, d, wr, g, games, take) => `<tr><td><span><img src="x" alt=""/><span>${n}</span></span></td><td><span title="Author&#x27;s rating: ${d} (6/6, more filled = easier)"><span>${d}</span></span></td><td>${wr}<!-- -->%</td><td>${g}</td><td>${games}</td><td><span>�</span></td><td><span><span>1</span></span></td><td>${take}</td></tr>`;
const HTML = `<h1>Renekton Matchups</h1><span>Top</span> <span>Patch 16.23</span><table><thead><tr>${['Opponent', 'Difficulty', 'Win Rate', 'Gold', 'Games', 'Setup', 'Tips', 'Take'].map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${row('Ambessa', 'Easy', '54.4', '+586', '2,807', 'Avoid her &amp; punish')}${row('Xin Zhao', 'Hard', '40', '-1,032', '52', 'Click to view cooldowns, build &amp; add the first tip')}</tbody></table>`;

test('lolmatchups: se lee la tabla de la página', () => {
  const d = LM.parse(HTML);
  assert.equal(d.role, 'Top'); assert.equal(d.patch, '16.23'); assert.equal(d.rows.length, 2);
  assert.deepEqual([d.rows[0].foe, d.rows[0].wr, d.rows[0].gold15, d.rows[0].games, d.rows[0].diff, d.rows[0].take], ['Ambessa', 54.4, 586, 2807, 'Easy', 'Avoid her & punish']);
  assert.equal(d.rows[1].gold15, -1032); assert.equal(d.rows[1].take, '');
  assert.equal(LM.parse('<p>nada</p>'), null);
});

test('lolmatchups: tabla nueva, con las columnas buscadas por su título', () => {
  const head = ['Opponent', 'Difficulty<!-- --> ', 'Setup', 'Win Rate<!-- --> ', 'Games<!-- --> ', 'Laning<!-- --> <span>0–15</span>', 'Mid Game', 'VODs', 'Tips'].map((h) => `<th title="x">${h}</th>`).join('');
  const cells = ['<span><span>Jax</span></span>', '<span title="Author&#x27;s rating: Favored (5/6, more filled = easier)"><span>Favored</span></span>', '—', '<span>54.6<!-- -->%</span>', '1,678', '<svg></svg>', '<svg></svg>', '…', '<span title="2 tips · x"><img alt="2 tips"/><span>2</span></span>'].map((c) => `<td class="c">${c}</td>`).join('');
  const data = [{ SK: 'Jax', translatedName: 'Jax', average_golddiff_at_15: 192.9, average_csdiff_at_15: 5.34, average_xpdiff_at_15: 324.3 }];
  const d = LM.parse(`<h1>Garen Matchups</h1> Top Patch 16.24<table><thead><tr>${head}</tr></thead><tbody><tr>${cells}</tr></tbody></table><script>window.__INITIAL_MATCHUPS__ = ${JSON.stringify(data)};</script>`);
  const r = d.rows[0];
  assert.deepEqual([r.foe, r.diff, r.wr, r.games, r.tips, r.gold15, r.cs15, r.take], ['Jax', 'Favored', 54.6, 1678, 2, 193, 5.3, '']);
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

test('lolmatchups: la build es la del cruce, y si la web no la tiene se recuerda', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lmvs-'));
  const urls = [];
  const json = { patch: '16.23', roles: { MIDDLE: { games: '714', winrate: 47.2, keystones: [{ keystone: '8005', pickrate: 58.8, sets: [{ games: 64, primaryPerks: ['8005'], secondaryPerks: ['8473'] }] }], firstItems: [{ itemId: '3115', pickrate: 86.8 }], startingItems: [{ items: ['1056'], pickrate: 37.5 }] } } };
  const fetcher = async (u) => { urls.push(u); return u.endsWith('/Ahri.json') ? { ok: true, status: 200, json: async () => json } : { ok: false, status: 404 }; };
  const r = await LM.versus({ dir, id: 'Azir', foe: 'Ahri', fetcher });
  assert.equal(urls[0], 'https://lolmatchups.gg/data/builds/vs/Azir/Ahri.json');
  assert.deepEqual(r.data.roles.MIDDLE.keystones[0].runes, ['8005', '8473']);
  assert.equal(r.data.roles.MIDDLE.games, 714);
  assert.deepEqual(r.data.roles.MIDDLE.start.ids, ['1056']);
  assert.equal((await LM.versus({ dir, id: 'Azir', foe: 'Zed', fetcher })).data.none, true);
  await LM.versus({ dir, id: 'Azir', foe: 'Zed', fetcher });
  assert.equal(urls.length, 2);
  assert.equal((await LM.versus({ dir, id: 'Azir', foe: '../x', fetcher })).ok, false);
});

test('lolmatchups: consejos en bloques simples, atribuidos y sin identificadores del autor', () => {
  const d = LM.parseTips({ tipsByOpponent: { Jayce: [1, { gameName: 'Autor', userId: 'secreto', socials: { x: 'y' }, tier: 'CHALLENGER', threatLevel: 'Not Favored', netScore: 2, createdAt: '2026-11-26T20:00:00Z',
    tips: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hola ' }, { type: 'image', attrs: { alt: 'Q', src: 'z' } }, { type: 'text', marks: [{ type: 'bold' }], text: 'fuerte' }] }, { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'uno' }] }] }] }] } }], Vacio: [0] } });
  const t = d.opponents.Jayce[0];
  assert.equal(t.author, 'Autor'); assert.equal(t.date, '2026-11-26'); assert.equal(t.blocks.length, 2); assert.equal(t.blocks[1].li, true);
  assert.deepEqual(t.blocks[0].parts, [['Hola ', false], ['fuerte', true]]);
  assert.ok(!JSON.stringify(d).includes('secreto') && !JSON.stringify(d).includes('socials'));
  assert.equal(d.opponents.Vacio, undefined);
});

test('lolmatchups: build y datos de línea incrustados en la página', () => {
  const base = { roles: { TOP: { games: 888, winrate: 53.7, cohort: 'x', firstItems: [{ itemId: '6692', pickrate: 51.6, winrate: 56 }], buildTree: { 6692: { boots: [{ itemId: '3047', pickrate: 65 }], cores: [{ itemId: '3053', pickrate: 43, next: [{ items: ['6333', '3065'] }] }] } }, keystones: [{ keystone: '8010', pickrate: 52, sets: [{ games: 3, primaryPerks: ['8010'], secondaryPerks: ['8473'] }] }], skills: [{ maxOrder: 'q-e-w', skillOrder: ['q', 'e'], pickrate: 72 }], summonerSpells: [{ spells: ['12', '4'], pickrate: 57 }], matchupCharts: { fightBuckets: ['0-5'], vs: { Ambessa: { fights: { won: [3], lost: [1] } } } } } } };
  const list = [{ SK: 'Ambessa', translatedName: 'Ambessa', average_csdiff_at_15: 14.66, average_xpdiff_at_15: 440.1 }];
  const h = `<script>window.__INITIAL_MATCHUPS__ = ${JSON.stringify(list)};\nwindow.__BASE_BUILD_DATA__ = ${JSON.stringify(base)};</script>${HTML}`;
  const d = LM.parse(h);
  assert.equal(d.rows[0].cs15, 14.7); assert.equal(d.rows[0].xp15, 440);
  assert.equal(d.builds.TOP.tree['6692'].cores[0].id, '3053'); assert.deepEqual(d.builds.TOP.vs.Ambessa.won, [3]);
  assert.deepEqual(LM.embedded('window.X = {"a":"} \\" {","b":[1]};', 'X'), { a: '} " {', b: [1] });
});
