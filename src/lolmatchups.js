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
  const rows = [];
  for (const tr of html.slice(a, b).match(/<tr[\s\S]*?<\/tr>/g) || []) {
    const cells = [...tr.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)];
    if (cells.length < 8) continue;
    const raw = cells.map((c) => c[2]);
    const rating = raw[1].match(/rating:\s*([A-Za-z ]+?)\s*\((\d)\/(\d)/);
    const take = decode(raw[7]);
    const row = { foe: decode(raw[0]), diff: rating ? rating[1] : decode(raw[1]), ease: rating ? +rating[2] / +rating[3] : null, wr: num(decode(raw[2])), gold15: num(decode(raw[3])), games: num(decode(raw[4])), tips: num(decode(raw[6]).match(/\d+/)?.[0] || 0), take: /^Click to view/i.test(take) ? '' : clip(take, 220) };
    if (row.foe && row.wr != null && row.games != null) rows.push(row);
  }
  return rows.length ? { role: m ? m[1] : '', patch: m ? m[2] : '', rows } : null;
}

let last = 0, chain = Promise.resolve();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// una petición cada vez y espaciada
function polite(fn) { const p = chain.then(async () => { const d = last + GAP - Date.now(); if (d > 0) await wait(d); try { return await fn(); } finally { last = Date.now(); } }); chain = p.catch(() => {}); return p; }

async function champion({ dir, id, fetcher = fetch, now = Date.now }) {
  if (!/^[A-Za-z]{2,20}$/.test(String(id))) return { ok: false, message: 'campeón no válido' };
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${id}.json`);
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

// ---------- consejos completos de cada enfrentamiento ----------
const tipsUrl = (id) => `${BASE}/bulk-tips/${id}?full=1&languageCode=es`;
// texto enriquecido de la web -> bloques simples { li, parts: [[texto, negrita]] }; de las imágenes se queda solo su nombre
function blocksOf(doc) {
  const out = [];
  const inline = (n, parts) => {
    if (!n) return;
    if (n.type === 'text') { if (n.text) parts.push([String(n.text), !!(n.marks || []).some((m) => m.type === 'bold')]); return; }
    if (n.type === 'image') { const alt = n.attrs && n.attrs.alt; if (alt) parts.push([`[${String(alt).slice(0, 40)}] `, false]); return; }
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
  const file = path.join(dir, `${id}.tips.json`);
  let old = null;
  try { old = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* sin caché */ }
  if (old && now() - old.at < TTL) return { ok: true, data: old };
  try {
    const r = await polite(() => fetcher(tipsUrl(id), { headers: { 'User-Agent': 'PremadeAnalytics (uso personal)' }, signal: AbortSignal.timeout(30000) }));
    if (!r.ok) throw new Error(`la web responde ${r.status}`);
    const data = parseTips(await r.json());
    if (!data) throw new Error('los consejos no vienen en el formato esperado');
    Object.assign(data, { at: now(), url: urlOf(id) });
    fs.writeFileSync(file, JSON.stringify(data));
    return { ok: true, data };
  } catch (e) {
    if (old) return { ok: true, data: old, stale: true };
    return { ok: false, message: String(e.message || e), url: urlOf(id) };
  }
}

module.exports = { champion, parse, urlOf, tips, parseTips, tipsUrl };
