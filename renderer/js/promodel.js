// Modelo de draft calibrado con partidas profesionales reales (Leaguepedia).
// Se estiman tres señales a partir de resultados históricos y una ventaja de lado, y se mide su fiabilidad
// en partidas posteriores que el modelo no ha visto. No usa ningún dato personal.
import { S, ROLES } from './core.js';

export const PAIRS = [[1, 2], [3, 4], [0, 1], [2, 3], [2, 4]]; // jungla-mid, adc-support, top-jungla, mid-adc, mid-support
export const PAIR_NAME = ['Jungla + Mid', 'ADC + Support', 'Top + Jungla', 'Mid + ADC', 'Mid + Support'];
const K_CHAMP = 20, K_LANE = 12, K_SYN = 12;
const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');

export function mapGames(raw) {
  const byEn = {};
  Object.values(S.champs).forEach((c) => { byEn[norm(c.nameEn)] = c.key; byEn[norm(c.name)] = c.key; });
  return (raw || []).map((g) => ({ d: g.d, w: g.w, a: (g.p1 || []).map((n) => byEn[norm(n)]), b: (g.p2 || []).map((n) => byEn[norm(n)]) }))
    .filter((g) => g.a.length === 5 && g.b.length === 5 && g.a.every(Boolean) && g.b.every(Boolean))
    .sort((x, y) => String(x.d).localeCompare(String(y.d)));
}

function build(set) {
  const cr = new Map(), mu = new Map(), sy = new Map(), du = new Map();
  const add = (m, k, win) => { const o = m.get(k) || { g: 0, w: 0 }; o.g++; if (win) o.w++; m.set(k, o); };
  for (const g of set) {
    const w1 = g.w === 1;
    for (let r = 0; r < 5; r++) { add(cr, `${r}:${g.a[r]}`, w1); add(cr, `${r}:${g.b[r]}`, !w1); add(mu, `${r}:${g.a[r]}|${g.b[r]}`, w1); add(mu, `${r}:${g.b[r]}|${g.a[r]}`, !w1); }
    add(du, `${g.a[3]}+${g.a[4]}|${g.b[3]}+${g.b[4]}`, w1); add(du, `${g.b[3]}+${g.b[4]}|${g.a[3]}+${g.a[4]}`, !w1); // línea de bot: dúo contra dúo
    PAIRS.forEach(([x, y], pi) => { add(sy, `${pi}:${g.a[x]}|${g.a[y]}`, w1); add(sy, `${pi}:${g.b[x]}|${g.b[y]}`, !w1); });
  }
  return { cr, mu, sy, du };
}
const sm = (m, k, K) => { const o = m.get(k); return o ? (o.w + K * 0.5) / (o.g + K) : 0.5; };

// señales de un draft (completo o parcial). Son aditivas: cada pick suma su parte.
function signals(st, a, b) {
  let champ = 0, lane = 0, syn = 0;
  for (let r = 0; r < 5; r++) {
    if (a[r]) champ += sm(st.cr, `${r}:${a[r]}`, K_CHAMP) - 0.5;
    if (b[r]) champ -= sm(st.cr, `${r}:${b[r]}`, K_CHAMP) - 0.5;
    if (a[r] && b[r] && r < 3) lane += sm(st.mu, `${r}:${a[r]}|${b[r]}`, K_LANE) - 0.5;
  }
  if (a[3] && a[4] && b[3] && b[4]) lane += 2 * (sm(st.du, `${a[3]}+${a[4]}|${b[3]}+${b[4]}`, K_LANE) - 0.5); // bot: dúo contra dúo (cuenta como las dos líneas)
  PAIRS.forEach(([x, y], pi) => {
    if (a[x] && a[y]) syn += sm(st.sy, `${pi}:${a[x]}|${a[y]}`, K_SYN) - 0.5;
    if (b[x] && b[y]) syn -= sm(st.sy, `${pi}:${b[x]}|${b[y]}`, K_SYN) - 0.5;
  });
  return [champ / 5, lane / 5, syn / PAIRS.length];
}

function fit(X, y, l2 = 0.5) {
  const d = X[0].length + 1, w = new Array(d).fill(0);
  for (let it = 0; it < 3000; it++) {
    const gr = new Array(d).fill(0);
    X.forEach((x, i) => { const z = w[0] + x.reduce((s, v, j) => s + v * w[j + 1], 0), e = 1 / (1 + Math.exp(-z)) - y[i]; gr[0] += e; x.forEach((v, j) => { gr[j + 1] += e * v; }); });
    for (let j = 0; j < d; j++) w[j] -= 0.5 * (gr[j] / X.length + (j ? (l2 * w[j]) / X.length : 0)) * (j ? 8 : 1);
  }
  return w;
}
const logit = (w, f) => w[0] + f.reduce((s, v, j) => s + v * w[j + 1], 0);
const sig = (z) => 1 / (1 + Math.exp(-z));

export function buildModel(raw) {
  const games = mapGames(raw);
  if (games.length < 300) return null;
  const n = games.length, i1 = Math.floor(n * 0.5), i2 = Math.floor(n * 0.7);
  const S1 = games.slice(0, i1), FIT = games.slice(i1, i2), TEST = games.slice(i2);
  const st1 = build(S1);
  const w = fit(FIT.map((g) => signals(st1, g.a, g.b)), FIT.map((g) => (g.w === 1 ? 1 : 0)));
  // fiabilidad en partidas posteriores (estadísticas con S1+FIT, nunca con TEST)
  const st2 = build([...S1, ...FIT]);
  const base = TEST.filter((g) => g.w === 1).length / TEST.length;
  let hit = 0, hitSide = 0, brier = 0, brier0 = 0;
  const bins = [[], [], []];
  const preds = TEST.map((g) => { const p = sig(logit(w, signals(st2, g.a, g.b))), win = g.w === 1; return { p, win }; });
  preds.forEach(({ p, win }) => { if ((p > 0.5) === win) hit++; if ((base > 0.5) === win) hitSide++; brier += (p - (win ? 1 : 0)) ** 2; brier0 += (base - (win ? 1 : 0)) ** 2; });
  const sorted = [...preds].sort((x, y) => Math.abs(y.p - 0.5) - Math.abs(x.p - 0.5)), t = Math.floor(sorted.length / 3);
  [sorted.slice(0, t), sorted.slice(t, 2 * t), sorted.slice(2 * t)].forEach((arr, i) => { bins[i] = { n: arr.length, acc: arr.filter((q) => (q.p > 0.5) === q.win).length / arr.length, p: arr.reduce((s, q) => s + Math.max(q.p, 1 - q.p), 0) / arr.length }; });
  const nt = TEST.length;
  const report = { n: nt, acc: hit / nt, accSide: hitSide / nt, blueWr: base, brier: brier / nt, brier0: brier0 / nt, bins, trainN: S1.length + FIT.length, from: games[0].d.slice(0, 10), to: games[n - 1].d.slice(0, 10), se: Math.sqrt(0.25 / nt) };
  const st = build(games); // modelo final con todos los datos
  return { w, st, report, n, predict: (a, b) => predict(w, st, a, b), details: (a, b) => details(st, a, b), delta: (side, a, b, a2) => 0, signals: (a, b) => signals(st, a, b) };
}

// probabilidad de que gane el equipo "a" (azul) frente a "b" (rojo) y aportación de cada señal.
// El lado del mapa NO cuenta aquí (el ajuste lo aprende para no confundirlo con los campeones, pero un draft se juzga por el draft)
function predict(w, st, a, b) {
  const f = signals(st, a, b), z = [0, f[0] * w[1], f[1] * w[2], f[2] * w[3]];
  const p1 = sig(z[1]), p2 = sig(z[1] + z[2]), p3 = sig(z[1] + z[2] + z[3]);
  return { p: p3, logit: z[1] + z[2] + z[3], f, z, steps: [{ k: 'champ', pp: p1 - 0.5, p: p1 }, { k: 'lane', pp: p2 - p1 }, { k: 'syn', pp: p3 - p2 }] };
}

function details(st, a, b) {
  const g = (m, k) => m.get(k) || { g: 0, w: 0 };
  const roles = ROLES.map((role, r) => {
    const A = a[r] ? g(st.cr, `${r}:${a[r]}`) : null, B = b[r] ? g(st.cr, `${r}:${b[r]}`) : null, L = a[r] && b[r] ? g(st.mu, `${r}:${a[r]}|${b[r]}`) : null;
    return { r, role, a: a[r] || null, b: b[r] || null, ca: A, cb: B, lane: L, smA: A ? (A.w + K_CHAMP * 0.5) / (A.g + K_CHAMP) : null, smB: B ? (B.w + K_CHAMP * 0.5) / (B.g + K_CHAMP) : null, smL: L ? (L.w + K_LANE * 0.5) / (L.g + K_LANE) : null };
  });
  const pairs = PAIRS.map(([x, y], pi) => ({ pi, name: PAIR_NAME[pi], a: a[x] && a[y] ? { x: a[x], y: a[y], ...g(st.sy, `${pi}:${a[x]}|${a[y]}`) } : null, b: b[x] && b[y] ? { x: b[x], y: b[y], ...g(st.sy, `${pi}:${b[x]}|${b[y]}`) } : null }));
  return { roles, pairs };
}
export const dataInfo = (m, role, id) => { const o = m.st.cr.get(`${role}:${id}`); return o || { g: 0, w: 0 }; };
export { sig };
