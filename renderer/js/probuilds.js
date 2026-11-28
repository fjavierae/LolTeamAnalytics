// Builds de partidas profesionales (Leaguepedia, CC BY-SA 3.0): runas, hechizos y objetos por campeón y posición, y por enfrentamiento.
// Son decisiones de profesionales (no de jugadores de solo queue): sirven de referencia, no de receta. Se informa siempre de la muestra.
import { S, ROLES } from './core.js';

const R_MAP = { Top: 0, Jungle: 1, Mid: 2, Bot: 3, Support: 4 };
const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
S.pb = S.pb || { state: 'idle', idx: null, games: 0, error: '' };

const bump = (m, k, w) => { if (!k) return; const o = m.get(k) || { n: 0, w: 0 }; o.n++; if (w) o.w++; m.set(k, o); };
const top = (m, n, total) => [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, n).map(([k, o]) => ({ k, n: o.n, share: total ? o.n / total : 0, wr: o.n ? o.w / o.n : NaN }));

// rows: [GameId, Team, Role, Champion, Win, Keystone, Tree1, Tree2, Runes, Spells, Items]
export function buildIndex(rows, champs = S.champs) {
  const byEn = {};
  Object.values(champs).forEach((c) => { byEn[norm(c.nameEn)] = c.key; byEn[norm(c.name)] = c.key; });
  const pairs = new Map(), idx = new Map(), games = new Set();
  for (const r of rows) { games.add(r[0]); const k = `${r[0]}|${r[2]}`; (pairs.get(k) || pairs.set(k, []).get(k)).push(r); }
  const entry = (key, ro) => { const k = `${key}:${ro}`; let e = idx.get(k); if (!e) { e = { n: 0, w: 0, ks: new Map(), trees: new Map(), pages: new Map(), spells: new Map(), items: new Map(), opp: new Map() }; idx.set(k, e); } return e; };
  for (const r of rows) {
    const key = byEn[norm(r[3])], ro = R_MAP[r[2]];
    if (key == null || ro == null) continue;
    const e = entry(key, ro), win = r[4] === 1;
    e.n++; if (win) e.w++;
    bump(e.ks, r[5], win); bump(e.trees, r[6] && r[7] ? `${r[6]}|${r[7]}` : '', win); bump(e.pages, r[8], win);
    bump(e.spells, String(r[9]).split(',').map((x) => x.trim()).filter(Boolean).sort().join(' + '), win);
    for (const it of new Set(String(r[10]).split(';').map((x) => x.trim()).filter(Boolean))) bump(e.items, it, win);
    const rival = (pairs.get(`${r[0]}|${r[2]}`) || []).find((x) => x[1] !== r[1]);
    const ok = rival && byEn[norm(rival[3])];
    if (ok != null) { const o = e.opp.get(ok) || { n: 0, w: 0, ks: new Map(), spells: new Map() }; o.n++; if (win) o.w++; bump(o.ks, r[5], win); bump(o.spells, String(r[9]).split(',').map((x) => x.trim()).filter(Boolean).sort().join(' + '), win); e.opp.set(ok, o); }
  }
  return { idx, games: games.size };
}

// Resumen por posición para un campeón (solo posiciones con 8+ partidas)
export function buildsFor(key, minN = 8) {
  const I = S.pb.idx;
  if (!I) return [];
  const out = [];
  for (let ro = 0; ro < 5; ro++) {
    const e = I.idx.get(`${key}:${ro}`);
    if (!e || e.n < minN) continue;
    const pg = top(e.pages, 1, e.n)[0];
    out.push({
      role: ROLES[ro], r: ro, n: e.n, wr: e.w / e.n,
      keystones: top(e.ks, 3, e.n), trees: top(e.trees, 2, e.n).map((t) => ({ ...t, a: t.k.split('|')[0], b: t.k.split('|')[1] })),
      page: pg ? { runes: pg.k.split(',').map((x) => x.trim()).filter(Boolean), share: pg.share, n: pg.n } : null,
      spells: top(e.spells, 3, e.n), items: top(e.items, 8, e.n),
      opp: [...e.opp.entries()].filter(([, o]) => o.n >= 4).sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([k, o]) => ({ key: k, n: o.n, wr: o.w / o.n, ks: top(o.ks, 1, o.n)[0], spells: top(o.spells, 1, o.n)[0] })),
    });
  }
  return out.sort((a, b) => b.n - a.n);
}

export function ensureBuilds(rerender) {
  const P = S.pb;
  if (P.state !== 'idle') return;
  P.state = 'loading'; P.error = ''; P.rows = 0;
  if (window.api.onBuildsProgress && !window.__pbProg) { window.__pbProg = true; window.api.onBuildsProgress((p) => { S.pb.rows = p.rows; const el = document.getElementById('pb-prog'); if (el) el.textContent = p.rows.toLocaleString('es-ES') + ' filas'; }); }
  window.api.buildsLoad().then((r) => {
    if (r.ok) { const b = buildIndex(r.data.rows); P.idx = b; P.games = b.games; P.state = 'ok'; P.at = r.data.at; P.partial = !!r.partial || r.data.complete === false; P.note = r.message || '';
      if (P.partial) setTimeout(() => { if (S.pb.state === 'ok' && S.pb.partial) { S.pb.state = 'idle'; ensureBuilds(rerender); } }, 5 * 60 * 1000); // reanuda la descarga más tarde
    } else { P.state = 'error'; P.error = r.message || 'No se pudieron cargar las builds.'; }
    rerender();
  }).catch((e) => { P.state = 'error'; P.error = String(e); rerender(); });
}

// Icono y descripción de una runa o un objeto a partir del nombre en inglés de Leaguepedia (sin distinguir mayúsculas)
const lowerMap = (obj) => { const m = new Map(); for (const [k, v] of Object.entries(obj || {})) m.set(String(k).toLowerCase(), v); return m; };
let rm = null, rmSrc = null, im = null, imSrc = null;
export const runeOf = (name) => { if (rmSrc !== S.runeEn) { rm = lowerMap(S.runeEn); rmSrc = S.runeEn; } const id = rm.get(String(name).toLowerCase()); return id ? { id, ...(S.runes[id] || {}) } : null; };
export const itemOf = (name) => { if (imSrc !== S.itemEn) { im = lowerMap(S.itemEn); imSrc = S.itemEn; } const id = im.get(String(name).toLowerCase()); return id ? { id, name: (S.items[id] && S.items[id].name) || name } : null; };
