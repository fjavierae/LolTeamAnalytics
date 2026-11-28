// Cómo se movió el meta profesional entre parches: presencia (picks sobre partidas) y win rate por campeón y parche.
import { S } from './core.js';

const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
let memo = null, memoKey = '';

// Map parche → { games, c: Map(campeón → { g, w }) }  (cada partida cuenta a los 10 picks)
export function patchStats() {
  const raw = S.proGames || [];
  const key = raw.length + ':' + Object.keys(S.champs).length;
  if (memo && memoKey === key) return memo;
  const byEn = {};
  Object.values(S.champs).forEach((c) => { byEn[norm(c.nameEn)] = c.key; byEn[norm(c.name)] = c.key; });
  const out = new Map();
  for (const g of raw) {
    const p = String(g.p || '');
    if (!/^\d+\.\d+$/.test(p) || !g.p1 || !g.p2) continue;
    const e = out.get(p) || { games: 0, c: new Map() };
    e.games++;
    [[g.p1, g.w === 1], [g.p2, g.w === 2]].forEach(([picks, win]) => picks.forEach((n) => {
      const k = byEn[norm(n)];
      if (!k) return;
      const o = e.c.get(k) || { g: 0, w: 0 }; o.g++; if (win) o.w++; e.c.set(k, o);
    }));
    out.set(p, e);
  }
  memo = out; memoKey = key;
  return out;
}
export const patchOrder = () => [...patchStats().keys()].sort((a, b) => parseFloat(b) - parseFloat(a) || +b.split('.')[1] - +a.split('.')[1]);
const sortKey = (v) => { const [a, b] = v.split('.').map(Number); return a * 1000 + b; };

// El parche anterior con partidas pro respecto a «v»
export function prevPatch(v) {
  const L = [...patchStats().keys()].sort((a, b) => sortKey(b) - sortKey(a));
  return L.find((x) => sortKey(x) < sortKey(v)) || null;
}

const stat = (e, key) => { if (!e) return null; const o = e.c.get(key) || { g: 0, w: 0 }; return { games: e.games, g: o.g, presence: e.games ? o.g / e.games : 0, wr: o.g ? o.w / o.g : NaN }; };

// Cambio de un campeón entre «v» y su parche anterior. low=true si hay pocas partidas pro para fiarse
export function shiftFor(key, v) {
  const P = patchStats(), pv = prevPatch(v), cur = stat(P.get(v), key), prev = pv ? stat(P.get(pv), key) : null;
  if (!cur) return null;
  return { v, pv, cur, prev, low: cur.games < 30 || !prev || prev.games < 30 };
}

// Campeones que más suben y bajan de presencia en «v» frente al parche anterior (mínimo de picks para evitar ruido)
export function movers(v, minPicks = 6, n = 5) {
  const P = patchStats(), pv = prevPatch(v), A = P.get(v), B = pv && P.get(pv);
  if (!A || !B || A.games < 30 || B.games < 30) return { ok: false, pv, games: A ? A.games : 0 };
  const rows = [];
  for (const k of new Set([...A.c.keys(), ...B.c.keys()])) {
    const a = stat(A, k), b = stat(B, k);
    if (a.g + b.g < minPicks) continue;
    rows.push({ key: k, a, b, d: a.presence - b.presence });
  }
  rows.sort((x, y) => y.d - x.d);
  return { ok: true, pv, games: A.games, prevGames: B.games, up: rows.slice(0, n).filter((r) => r.d > 0), down: rows.slice(-n).reverse().filter((r) => r.d < 0) };
}
