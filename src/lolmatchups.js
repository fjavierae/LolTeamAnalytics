'use strict';
// Tabla de matchups de lolmatchups.gg (Master+, 30 días). Uso personal: se pide solo la ficha que se mira, despacio,
// se guarda unos días en este equipo y siempre se enlaza a la página original. De cada autor solo se guarda el nombre
// y el rango, para atribuirle su consejo (nada de identificadores ni redes).
const fs = require('fs');
const path = require('path');

const BASE = 'https://lolmatchups.gg';
const TTL = 3 * 86400e3, GAP = 1500;
const urlOf = (id) => `${BASE}/${id}/matchups`;

const decode = (s) => String(s || '').replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const num = (s) => { const n = Number(String(s).replace(/[%,+\s]/g, '').replace('−', '-')); return Number.isFinite(n) ? n : null; };
const clip = (s, n) => (s.length > n ? s.slice(0, s.lastIndexOf(' ', n)) + '…' : s);

// html de la página de un campeón -> { role, patch, rows: [{ foe, diff, wr, gold15, games, tips, take }] }
function parse(html) {
  const a = html.indexOf('<table'), b = html.indexOf('</table>', a);
  if (a < 0 || b < 0) return null;
  const head = decode(html.slice(0, a).replace(/<(script|style)[\s\S]*?<\/\1>/g, ''));
  const m = head.match(/Matchups\s*\S?\s*(Top|Jungle|Mid|Middle|Bot|ADC|Support)\s+Patch\s+([\d.]+)/i);
  // las columnas se buscan por su título: la web las ha cambiado de sitio y ha añadido otras
  const table = html.slice(a, b);
  const cols = [...table.matchAll(/<th(?:\s[^>]*)?>([\s\S]*?)<\/th>/g)].map((c) => decode(c[1]).toLowerCase());
  const at = (name) => cols.findIndex((c) => c.startsWith(name));
  const C = { foe: at('opponent'), diff: at('difficulty'), wr: at('win rate'), games: at('games'), tips: at('tips'), gold: at('gold'), take: at('take') };
  if (C.foe < 0 || C.wr < 0 || C.games < 0) return null;
  const rows = [];
  for (const tr of table.match(/<tr[\s\S]*?<\/tr>/g) || []) {
    const raw = [...tr.matchAll(/<td(?:\s[^>]*)?>([\s\S]*?)<\/td>/g)].map((c) => c[1]);
    if (raw.length < cols.length) continue;
    const cell = (k) => raw[C[k]] || '';
    const rating = cell('diff').match(/rating:\s*([A-Za-z ]+?)\s*\((\d)\/(\d)/);
    const take = decode(cell('take'));
    const tips = cell('tips').match(/(\d+)\s*tips/) || decode(cell('tips')).match(/(\d+)/);
    const row = { foe: decode(cell('foe')), diff: rating ? rating[1] : decode(cell('diff')), ease: rating ? +rating[2] / +rating[3] : null, wr: num(decode(cell('wr'))), gold15: C.gold < 0 ? null : num(decode(cell('gold'))), games: num(decode(cell('games'))), tips: tips ? +tips[1] : 0, take: /^Click to view/i.test(take) ? '' : clip(take, 220) };
    if (row.foe && row.wr != null && row.games != null) rows.push(row);
  }
  if (!rows.length) return null;
  const out = { role: m ? m[1] : '', patch: m ? m[2] : '', rows };
  // la página trae además, incrustados, los datos de línea de cada cruce y la build del campeón
  const list = embedded(html, '__INITIAL_MATCHUPS__');
  if (Array.isArray(list)) {
    const key = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''), by = new Map();
    for (const e of list) { by.set(key(e.translatedName), e); by.set(key(e.SK), e); }
    for (const r of rows) { const e = by.get(key(r.foe)); if (e) { r.sk = String(e.SK || ''); r.cs15 = round1(e.average_csdiff_at_15); if (e.average_golddiff_at_15 != null) r.gold15 = Math.round(e.average_golddiff_at_15); r.xp15 = Math.round(e.average_xpdiff_at_15 || 0); } }
  }
  const base = embedded(html, '__BASE_BUILD_DATA__');
  if (base && base.roles) out.builds = Object.fromEntries(Object.entries(base.roles).map(([k, v]) => [k, slimBuild(v)]));
  return out;
}
const round1 = (v) => Math.round((Number(v) || 0) * 10) / 10;
// lee el JSON asignado a window.NOMBRE (cuenta llaves respetando las cadenas)
function embedded(html, name) {
  let i = html.indexOf(`window.${name}`);
  if (i < 0) return null;
  i = html.indexOf('=', i) + 1;
  while (/\s/.test(html[i] || '')) i++;
  if (html[i] !== '{' && html[i] !== '[') return null;
  let depth = 0, str = false;
  for (let k = i; k < html.length; k++) {
    const c = html[k];
    if (str) { if (c === '\\') k++; else if (c === '"') str = false; continue; }
    if (c === '"') str = true; else if (c === '{' || c === '[') depth++; else if (c === '}' || c === ']') { depth--; if (!depth) { try { return JSON.parse(html.slice(i, k + 1)); } catch { return null; } } }
  }
  return null;
}
const pickN = (l, n) => (Array.isArray(l) ? l.slice(0, n) : []);
const item = (e) => ({ id: String(e.itemId), pick: e.pickrate, wr: e.winrate });
function slimBuild(v) {
  const first = pickN(v.firstItems, 4).map(item);
  const tree = {};
  for (const f of first.slice(0, 4)) { const t = v.buildTree && v.buildTree[f.id]; if (t) tree[f.id] = { boots: pickN(t.boots, 1).map(item), cores: pickN(t.cores, 2).map((c) => ({ ...item(c), next: c.next && c.next[0] ? c.next[0].items.map(String) : [] })) }; }
  const start = pickN(v.startingItems, 1).map((s) => ({ ids: (s.items || []).map(String), pick: s.pickrate }))[0] || null;
  const ks = pickN(v.keystones, 3).map((k) => { const set = k.sets && [...k.sets].sort((a, b) => b.games - a.games)[0]; return { id: String(k.keystone), pick: k.pickrate, wr: k.winrate, runes: set ? [...(set.primaryPerks || []), ...(set.secondaryPerks || [])].map(String) : [] }; });
  const vs = {};
  const charts = v.matchupCharts || {};
  for (const [foe, d] of Object.entries(charts.vs || {})) if (d.fights) vs[foe] = { won: d.fights.won, lost: d.fights.lost };
  return {
    games: +v.games || 0, wr: v.winrate, cohort: v.cohort, first, tree, start,
    keystones: ks, skills: pickN(v.skills, 1).map((s) => ({ max: s.maxOrder, order: s.skillOrder, pick: s.pickrate, wr: s.winrate })),
    spells: pickN(v.summonerSpells, 1).map((s) => ({ ids: s.spells, pick: s.pickrate })), buckets: charts.fightBuckets || [], vs,
  };
}

let last = 0, chain = Promise.resolve();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// una petición cada vez y espaciada
function polite(fn) { const p = chain.then(async () => { const d = last + GAP - Date.now(); if (d > 0) await wait(d); try { return await fn(); } finally { last = Date.now(); } }); chain = p.catch(() => {}); return p; }

async function champion({ dir, id, fetcher = fetch, now = Date.now }) {
  if (!/^[A-Za-z]{2,20}$/.test(String(id))) return { ok: false, message: 'campeón no válido' };
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${id}.v3.json`);
  let old = null;
  try { old = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* sin caché */ }
  if (old && now() - old.at < TTL) return { ok: true, data: old };
  try {
    const r = await polite(() => fetcher(urlOf(id), { headers: { 'User-Agent': 'PremadeAnalytics (uso personal)' }, signal: AbortSignal.timeout(20000) }));
    if (!r.ok) throw new Error(`la web responde ${r.status}`);
    const data = parse(await r.text());
    if (!data) throw new Error('no se ha encontrado la tabla (puede que la web haya cambiado)');
    Object.assign(data, { at: now(), url: urlOf(id) });
    fs.writeFileSync(file, JSON.stringify(data));
    return { ok: true, data };
  } catch (e) {
    if (old) return { ok: true, data: old, stale: true };
    return { ok: false, message: String(e.message || e), url: urlOf(id) };
  }
}

// ---------- build contra un rival concreto ----------
// la web la carga aparte, de un fichero por cruce; si de ese cruce no lo tiene, se recuerda igual unos días
const vsUrl = (id, foe) => `${BASE}/data/builds/vs/${id}/${foe}.json`;
function parseVs(json) {
  const roles = json && json.roles;
  if (!roles || typeof roles !== 'object') return null;
  return { patch: String(json.patch || ''), roles: Object.fromEntries(Object.entries(roles).map(([k, v]) => [k, slimBuild(v)])) };
}
async function versus({ dir, id, foe, fetcher = fetch, now = Date.now }) {
  if (![id, foe].every((x) => /^[A-Za-z]{2,20}$/.test(String(x)))) return { ok: false, message: 'campeón no válido' };
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${id}.vs.${foe}.json`);
  let old = null;
  try { old = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* sin caché */ }
  if (old && now() - old.at < TTL) return { ok: true, data: old };
  try {
    const r = await polite(() => fetcher(vsUrl(id, foe), { headers: { 'User-Agent': 'PremadeAnalytics (uso personal)' }, signal: AbortSignal.timeout(20000) }));
    let data = { none: true };
    if (r.status !== 404) {
      if (!r.ok) throw new Error(`la web responde ${r.status}`);
      data = parseVs(await r.json());
      if (!data) throw new Error('la build del cruce no viene en el formato esperado');
    }
    data.at = now();
    fs.writeFileSync(file, JSON.stringify(data));
    return { ok: true, data };
  } catch (e) {
    if (old) return { ok: true, data: old, stale: true };
    return { ok: false, message: String(e.message || e) };
  }
}

// ---------- consejos completos de cada enfrentamiento ----------
const tipsUrl = (id, lang = 'es') => `${BASE}/bulk-tips/${id}?full=1&languageCode=${lang}`;
// los de español primero; de cada rival sin ninguno en español, los de inglés (casi todos están en inglés)
function mergeTips(es, en) {
  const opponents = {};
  for (const foe of new Set([...Object.keys(es.opponents), ...Object.keys(en.opponents)])) {
    const a = (es.opponents[foe] || []).map((x) => ({ ...x, lang: 'es' })), b = (en.opponents[foe] || []).map((x) => ({ ...x, lang: 'en' }));
    opponents[foe] = [...a, ...b];
  }
  return { opponents };
}
// texto enriquecido de la web -> bloques simples { li, parts: [[texto, negrita]] }; los iconos se omiten
function blocksOf(doc) {
  const out = [];
  const inline = (n, parts) => {
    if (!n) return;
    if (n.type === 'text') { if (n.text) parts.push([String(n.text), !!(n.marks || []).some((m) => m.type === 'bold')]); return; }
    if (n.type === 'image') return; // el texto ya nombra la habilidad u objeto que ilustra
    if (n.type === 'hardBreak') { parts.push([' ', false]); return; }
    for (const c of n.content || []) inline(c, parts);
  };
  const walk = (n, li) => {
    if (!n) return;
    if (n.type === 'paragraph' || n.type === 'heading') { const parts = []; inline(n, parts); if (parts.some((p) => p[0].trim())) out.push({ li, parts }); return; }
    for (const c of n.content || []) walk(c, li || n.type === 'listItem');
  };
  walk(doc, false);
  return out;
}
function parseTips(json) {
  const src = json && json.tipsByOpponent;
  if (!src || typeof src !== 'object') return null;
  const opponents = {};
  for (const [foe, list] of Object.entries(src)) {
    const tips = (Array.isArray(list) ? list : []).filter((e) => e && typeof e === 'object' && e.tips).map((e) => ({
      author: String(e.gameName || e.username || 'Anónimo').slice(0, 40), tier: String(e.tier || '').slice(0, 20), rating: String(e.threatLevel || '').slice(0, 30),
      score: Number(e.netScore) || 0, date: String(e.createdAt || '').slice(0, 10), blocks: blocksOf(e.tips),
    })).filter((e) => e.blocks.length).sort((a, b) => b.score - a.score);
    if (tips.length) opponents[foe] = tips;
  }
  return { opponents };
}
async function tips({ dir, id, fetcher = fetch, now = Date.now }) {
  if (!/^[A-Za-z]{2,20}$/.test(String(id))) return { ok: false, message: 'campeón no válido' };
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${id}.tips3.json`);
  let old = null;
  try { old = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* sin caché */ }
  if (old && now() - old.at < TTL) return { ok: true, data: old };
  try {
    const get = async (lang) => {
      const r = await polite(() => fetcher(tipsUrl(id, lang), { headers: { 'User-Agent': 'PremadeAnalytics (uso personal)' }, signal: AbortSignal.timeout(30000) }));
      if (!r.ok) throw new Error(`la web responde ${r.status}`);
      const d = parseTips(await r.json());
      if (!d) throw new Error('los consejos no vienen en el formato esperado');
      return d;
    };
    const data = mergeTips(await get('es'), await get('en'));
    Object.assign(data, { at: now(), url: urlOf(id) });
    fs.writeFileSync(file, JSON.stringify(data));
    return { ok: true, data };
  } catch (e) {
    if (old) return { ok: true, data: old, stale: true };
    return { ok: false, message: String(e.message || e), url: urlOf(id) };
  }
}

module.exports = { champion, versus, parseVs, vsUrl, parse, urlOf, tips, parseTips, mergeTips, tipsUrl, embedded };
