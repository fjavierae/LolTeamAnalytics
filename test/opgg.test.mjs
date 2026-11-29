import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { parseCompact } = require('../src/opgg.js');
const OPC = require('../src/opggcache.js');

const SAMPLE = `class LolGetChampionAnalysis: data
class Data: summary,strong_counters,core_items,runes
class Summary: average_stats
class AverageStats: win_rate,pick_rate,ban_rate,kda,tier
class StrongCounter: champion_name,play,win_rate
class CoreItems: ids,ids_names,play,win,pick_rate
class Runes: id,primary_page_name,primary_rune_names,play,win,pick_rate

LolGetChampionAnalysis(Data(Summary(AverageStats(0.51,0.04,0.01,2.43,2)),[StrongCounter("Cho'Gath",1151,0.59),StrongCounter("Ryze",139,0.6)],CoreItems([3068,3075],["Égida de fuego solar","Malla de espinas"],2016,1219,0.05),Runes(8437,"Valor",["Garras","Demoler"],22202,11296,0.28)))`;

test('lector del formato compacto de OP.GG: clases, listas, textos con comillas y números', () => {
  const r = parseCompact(SAMPLE);
  assert.equal(r.data.summary.average_stats.win_rate, 0.51);
  assert.equal(r.data.summary.average_stats.tier, 2);
  assert.deepEqual(r.data.strong_counters.map((c) => c.champion_name), ["Cho'Gath", 'Ryze']);
  assert.equal(r.data.strong_counters[1].win_rate, 0.6);
  assert.deepEqual(r.data.core_items.ids, [3068, 3075]);
  assert.equal(r.data.core_items.ids_names[0], 'Égida de fuego solar');
  assert.equal(r.data.runes.primary_rune_names[1], 'Demoler');
  assert.equal(parseCompact('sin datos'), null);
});

const champs = { 516: { key: 516, id: 'Ornn', name: 'Ornn', nameEn: 'Ornn' }, 24: { key: 24, id: 'Jax', name: 'Jax', nameEn: 'Jax' } };
const mkClient = (log) => ({
  lane: async (role) => { log.push('lane:' + role); return role === 'TOP' ? [{ champion: 'Ornn', pick_rate: 0.04, win_rate: 0.51, ban_rate: 0.01, tier: 1 }, { champion: 'Jax', pick_rate: 0.05, win_rate: 0.5, ban_rate: 0.03, tier: 2 }, { champion: 'Teemo', pick_rate: 0.001, win_rate: 0.5, ban_rate: 0, tier: 5 }] : []; },
  champion: async (name, role, tier) => { log.push(`champ:${name}:${role}:${tier}`); return { summary: { average_stats: { win_rate: 0.51, tier: 1 } }, tier }; },
  matchup: async (a, b, role) => { log.push(`mu:${a}:${b}:${role}`); return { summary_junk: 1, summoner_spells: [{ ids: [4, 12] }, { ids: [4, 14] }, { ids: [3, 4] }], core_items: [{ ids: [1] }, { ids: [2] }, { ids: [3] }, { ids: [4] }], runes: [{ id: 1 }, { id: 2 }] }; },
});

test('descarga de OP.GG: una vez por parche, guardada en disco, reanudable y sin repetir', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lta-opgg-')), file = path.join(dir, 'opgg.json');
  const log = [], prog = [];
  const r1 = await OPC.sync({ client: mkClient(log), file, version: '26.23.1', champions: champs, stopped: () => false, progress: (p) => prog.push(p) });
  assert.ok(!r1.stopped && r1.st.complete && r1.st.ver === '26.23');
  assert.equal(Object.keys(r1.st.champs).length, 2, 'solo lo que se juega (Teemo, con 0,1 % de pick, no)');
  assert.ok(r1.st.champs['516:TOP'].all && r1.st.champs['516:TOP'].mp, 'Ornn: todos los rangos y alto elo');
  assert.equal(r1.st.champs['516:TOP'].mp.tier, 'master_plus');
  assert.ok(log.some((l) => l.startsWith('champ:ORNN:TOP:all')) && log.some((l) => l === 'champ:JAX:TOP:master_plus') );
  assert.ok(prog.length >= 2);
  // se ha guardado en disco y no se vuelve a pedir
  const n1 = log.length; const r2 = await OPC.sync({ client: mkClient(log), file, version: '26.23.4', champions: champs, stopped: () => false, progress: () => {} });
  assert.ok(r2.skipped && log.length === n1, 'mismo parche: no pide nada');
  // parche nuevo: empieza de cero
  const log3 = []; await OPC.sync({ client: mkClient(log3), file, version: '26.24.1', champions: champs, stopped: () => false, progress: () => {} });
  assert.ok(log3.some((l) => l.startsWith('lane:')) && OPC.load(file).ver === '26.24');
  // pausa y reanudación: no repite lo ya descargado
  const file2 = path.join(dir, 'b.json'), logA = [];
  let calls = 0; const r4 = await OPC.sync({ client: mkClient(logA), file: file2, version: '26.23.1', champions: champs, stopped: () => ++calls > 4, progress: () => {} });
  assert.ok(r4.stopped && !OPC.load(file2).complete);
  const logB = []; const r5 = await OPC.sync({ client: mkClient(logB), file: file2, version: '26.23.1', champions: champs, stopped: () => false, progress: () => {} });
  assert.ok(r5.st.complete && !logB.some((l) => l.startsWith('lane:TOP')), 'reanuda sin repetir las listas ya hechas');
  // duelo bajo demanda: se guarda recortado y se reutiliza
  const logM = []; const my = champs[516], foe = champs[24];
  const m1 = await OPC.matchup({ client: mkClient(logM), file, version: '26.24.1', my, foe, role: 'TOP' });
  assert.equal(m1.spells.length, 2); assert.equal(m1.core.length, 3); assert.ok(!('summary_junk' in m1));
  const m2 = await OPC.matchup({ client: mkClient(logM), file, version: '26.24.1', my, foe, role: 'TOP' });
  assert.deepEqual(m2, m1); assert.equal(logM.length, 1, 'el duelo no se vuelve a pedir');
  fs.rmSync(dir, { recursive: true, force: true });
});
