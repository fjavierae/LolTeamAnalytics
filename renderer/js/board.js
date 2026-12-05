// Mapa estratégico: pizarra táctica (dibujo, campeones, wards, visión con paredes, ruta con tiempo) y repaso de UNA partida.
// Interfaz: barra arriba, herramientas a la izquierda, mapa en el centro y a la derecha solo lo que pide la herramienta elegida.
import { playsRole } from './roomfit.js';
import { S, ROLES, ROLE_NAME, esc, f1, champ, pname, mmss, ago } from './core.js';
import { queueOk } from './analytics.js';
import { watchBtn } from './recview.js';

// Radios oficiales (wiki de LoL, página Sight): ward 900; campeón y torre 1350.
const MAP = 14870, SZ = 1000, R_WARD = 900, R_CHAMP = 1350;
// torres de la Grieta (equipo, x, y)
const TURRETS = [
  [100, 981, 10441], [100, 1512, 6699], [100, 1169, 4287], [100, 5846, 6396], [100, 5048, 4812], [100, 3651, 3696], [100, 10504, 1029], [100, 6919, 1483], [100, 4281, 1253], [100, 1748, 2270], [100, 2177, 1807],
  [200, 4318, 13875], [200, 7943, 13411], [200, 10481, 13650], [200, 8955, 8510], [200, 9767, 10113], [200, 11134, 11207], [200, 13866, 4505], [200, 13327, 8226], [200, 13624, 10572], [200, 12611, 13084], [200, 13052, 12612],
];
const OBJ = { dragon: ['D', '#f59e0b', 'Dragón', [9866, 4414]], baron: ['B', '#a855f7', 'Barón', [5007, 10471]], herald: ['H', '#38bdf8', 'Heraldo', [5007, 10471]], grubs: ['L', '#22c55e', 'Larvas', [4700, 10200]] };
const COLORS = ['#d4ec2a', '#f8f8f2', '#000000', '#5bc0eb', '#3b82f6', '#ef4444', '#10b981', '#a855f7', '#f59e0b'];
const SIZES = [['S', 3], ['M', 5], ['L', 8], ['XL', 13]];
// duración aproximada de cada ward (las de control duran hasta que las rompen)
const WARD = { YELLOW_TRINKET: ['Amuleto', 120], SIGHT_WARD: ['Sigilosa', 150], CONTROL_WARD: ['Control', 300], BLUE_TRINKET: ['Visión lejana', 90] };

const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  select: I('<path d="M5 3l6 17 2.5-7L21 10.5z"/>'), hand: I('<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'),
  pen: I('<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>'), arrow: I('<path d="M6 18L18 6M9 6h9v9"/>'), text: I('<path d="M5 6V4h14v2M12 4v16M9 20h6"/>'),
  ward: I('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'), danger: I('<path d="M12 3L2 20h20zM12 10v4M12 17h.01"/>'),
  path: I('<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 000-7H9a3.5 3.5 0 010-7h7"/>'), erase: I('<path d="M8 20h12M4 15l9-10 7 7-8 8H8z"/>'),
  undo: I('<path d="M9 7L4 12l5 5M4 12h11a5 5 0 015 5"/>'), redo: I('<path d="M15 7l5 5-5 5M20 12H9a5 5 0 00-5 5"/>'), trash: I('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  save: I('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'), zin: I('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M11 8v6M8 11h6"/>'), zout: I('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6"/>'), fit: I('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
};
const TOOLS = [['select', 'Seleccionar y mover piezas (V)', 'v'], ['hand', 'Mover el mapa (H)', 'h'], ['pen', 'Lápiz (P)', 'p'], ['arrow', 'Flecha (A)', 'a'], ['text', 'Texto (T)', 't'], ['ward', 'Ward (W)', 'w'], ['danger', 'Zona de peligro (D)', 'd'], ['path', 'Ruta con tiempo (G)', 'g'], ['erase', 'Borrador (E)', 'e']];

S.board = S.board || {};
const B = S.board;
const IK = 'lta_board_items_v1', BK = 'lta_brush_v1', FK = 'lta_wardfix_v1';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin espacio */ } };
if (!B.ready) {
  Object.assign(B, {
    ready: true, items: read(IK, []).filter((q) => q && q.t), undo: [], redo: [], tool: 'select', color: COLORS[0], size: 5, side: 'ally', ward: 'stealth', fog: false, fogSide: 'ally',
    walls: true, turrets: true, bushes: false, guess: false, tab: 'champs', role: 'ALL', q: '', armed: null, sel: null, pathA: null, view: { x: 0, y: 0, k: 1 }, replay: null, fixing: null,
    ms: { base: 335, boots: 0, pct: 0, slow: 0, home: 'none' },
  });
}
const BR = read(BK, []).filter((b) => Array.isArray(b.p) && b.r > 0); // arbustos que ya estaban trazados
const FIX = read(FK, {}); // posiciones de wards que has fijado, por partida

let canvas, ctx, root, mapImg, realImg, terrain = null, fogCv, drag = null, space = false, saveT = null, rpTimer = null, lastWards = '';
const iconCache = new Map(), polyCache = new Map();
const icon = (id) => { if (!iconCache.has(id)) { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => draw(); i.src = `https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/champion/${champ(id).id}.png`; iconCache.set(id, i); } return iconCache.get(id); };
const cimgUrl = (id) => `https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/champion/${champ(id).id}.png`;
const W2 = (u) => [(u[0] / MAP) * SZ, (1 - u[1] / MAP) * SZ];
const U2 = (w) => [(w[0] / SZ) * MAP, (1 - w[1] / SZ) * MAP];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const snap = () => { B.undo.push(JSON.stringify(B.items)); if (B.undo.length > 60) B.undo.shift(); B.redo = []; };
const saveItems = () => { clearTimeout(saveT); saveT = setTimeout(() => write(IK, B.items), 400); };

// ---------- terreno: paredes sacadas de la imagen del mapa ----------
function buildTerrain() {
  if (terrain || !mapImg || !mapImg.complete || !mapImg.naturalWidth) return;
  try {
    const N = 128, c = document.createElement('canvas'); c.width = N; c.height = N;
    const g = c.getContext('2d'); g.drawImage(mapImg, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data, m = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) m[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3 > 38 ? 1 : 0;
    terrain = { N, m }; polyCache.clear();
  } catch { terrain = null; }
}
const walkable = (ux, uy) => { if (!terrain) return true; const N = terrain.N, i = Math.min(N - 1, Math.max(0, Math.floor((ux / MAP) * N))), j = Math.min(N - 1, Math.max(0, Math.floor((1 - uy / MAP) * N))); return terrain.m[j * N + i] === 1; };
const CELL = () => (terrain ? MAP / terrain.N : 120);
function losClear(a, b) {
  if (!terrain) return true;
  const n = Math.ceil(dist(a, b) / (CELL() * 0.7));
  for (let i = 2; i < n; i++) { const f = i / n; if (!walkable(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)) return false; }
  return true;
}
function visPoly(c, R) {
  const key = `${Math.round(c[0] / 40)},${Math.round(c[1] / 40)},${R},${B.walls}`;
  let pts = polyCache.get(key); if (pts) return pts;
  pts = []; const step = CELL() * 0.6, RAYS = 110;
  for (let k = 0; k < RAYS; k++) {
    const a = (k / RAYS) * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
    let r = R;
    if (B.walls && terrain) for (r = step * 2; r < R; r += step) if (!walkable(c[0] + cx * r, c[1] + cy * r)) break;
    r = Math.min(r, R); pts.push([c[0] + cx * r, c[1] + cy * r]);
  }
  if (polyCache.size > 800) polyCache.clear();
  polyCache.set(key, pts); return pts;
}

// ---------- ruta y tiempo ----------
export function findPath(a, b) {
  if (!terrain) return [a, b];
  const N = terrain.N, cell = MAP / N, id = (i, j) => j * N + i;
  const cellOf = (u) => [Math.min(N - 1, Math.max(0, Math.floor(u[0] / cell))), Math.min(N - 1, Math.max(0, Math.floor(u[1] / cell)))];
  const ok = (i, j) => i >= 0 && j >= 0 && i < N && j < N && walkable((i + 0.5) * cell, (j + 0.5) * cell);
  const near = (c) => { if (ok(c[0], c[1])) return c; for (let r = 1; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (ok(c[0] + di, c[1] + dj)) return [c[0] + di, c[1] + dj]; return c; };
  const s = near(cellOf(a)), g = near(cellOf(b));
  const open = [[0, s[0], s[1]]], came = new Map(), cost = new Map([[id(s[0], s[1]), 0]]), done = new Set();
  const h = (i, j) => { const dx = Math.abs(i - g[0]), dy = Math.abs(j - g[1]); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  let found = false;
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
    const [, ci, cj] = open.splice(bi, 1)[0], ck = id(ci, cj);
    if (done.has(ck)) continue; done.add(ck);
    if (ci === g[0] && cj === g[1]) { found = true; break; }
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const ni = ci + di, nj = cj + dj;
      if (!ok(ni, nj) || (di && dj && (!ok(ci + di, cj) || !ok(ci, cj + dj)))) continue;
      const nk = id(ni, nj), c2 = cost.get(ck) + (di && dj ? 1.414 : 1);
      if (c2 < (cost.get(nk) ?? 1e9)) { cost.set(nk, c2); came.set(nk, ck); open.push([c2 + h(ni, nj), ni, nj]); }
    }
  }
  if (!found) return [a, b];
  const cells = []; let k = id(g[0], g[1]);
  while (k !== undefined) { cells.push([((k % N) + 0.5) * cell, (Math.floor(k / N) + 0.5) * cell]); k = came.get(k); }
  cells.reverse(); cells[0] = a; cells[cells.length - 1] = b;
  const out = [cells[0]]; let at = 0;
  while (at < cells.length - 1) { let nx = cells.length - 1; while (nx > at + 1 && !losClear(cells[at], cells[nx])) nx--; out.push(cells[nx]); at = nx; }
  return out;
}
export const pathLen = (pts) => pts.reduce((s, p, i) => (i ? s + dist(p, pts[i - 1]) : 0), 0);
// tope blando de velocidad del juego y bonus al salir de la fuente (primeros 4 s)
export const softcap = (v) => (v > 490 ? 475 + (v - 490) * 0.5 : v > 415 ? 415 + (v - 415) * 0.8 : v < 220 ? 110 + v * 0.5 : v);
export function travelTime(len, s) {
  let d = 0, t = 0; const dt = 0.02;
  while (d < len && t < 600) {
    let pct = +s.pct || 0;
    if (s.home === 'early') pct += 80 - 40 * Math.min(1, t / 4); else if (s.home === 'late') pct += 150 - 85 * Math.min(1, t / 4);
    const v = Math.max(1, softcap(((+s.base || 0) + (+s.boots || 0)) * (1 + pct / 100) * (1 - Math.min(99, +s.slow || 0) / 100)));
    if (d + v * dt >= len) return t + (len - d) / v;
    d += v * dt; t += dt;
  }
  return t;
}

// ---------- repaso de una partida ----------
function posAt(R, i, t) {
  const F = R.frames; let k = 0; while (k < F.length - 1 && F[k + 1][0] <= t) k++;
  const a = F[k], b = F[Math.min(F.length - 1, k + 1)], u = a[1][i], v = b[1][i] || u;
  if (!u) return null;
  const f = b[0] > a[0] ? Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))) : 0;
  return [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f];
}
// Riot NO guarda dónde se coloca una ward: se estima por dónde estaba quien la puso (fotogramas cada minuto y sus muertes, exactas)
export function guessWard(R, ts, creator) {
  const i = creator - 1, anchors = R.frames.filter((f) => f[1][i]).map((f) => [f[0], f[1][i]]);
  for (const k of (R.m.tl && R.m.tl.kills) || []) if (k[4] != null && k[2] === creator) anchors.push([k[0], [k[4], k[5]]]);
  if (!anchors.length) return null;
  anchors.sort((a, b) => a[0] - b[0]);
  let a = anchors[0], b = anchors[anchors.length - 1];
  for (const x of anchors) { if (x[0] <= ts) a = x; if (x[0] >= ts) { b = x; break; } }
  const f = b[0] > a[0] ? Math.max(0, Math.min(1, (ts - a[0]) / (b[0] - a[0]))) : 0;
  return { p: [a[1][0] + (b[1][0] - a[1][0]) * f, a[1][1] + (b[1][1] - a[1][1]) * f], err: Math.min(Math.abs(ts - a[0]), Math.abs(b[0] - ts)) };
}
// wards que siguen puestas en el instante t (cada jugador mantiene como mucho 3 sigilosas y 1 de control)
export function activeWards(R, t, fixes = FIX) {
  const by = new Map();
  for (const [ts, who, type] of R.wards || []) {
    const w = WARD[type];
    if (!w || !who || ts > t || t - ts > w[1]) continue;
    const key = `${who}:${type === 'CONTROL_WARD' ? 'c' : 's'}`, list = by.get(key) || [];
    list.push({ ts, who, type }); by.set(key, list);
  }
  const out = [];
  for (const [key, list] of by) out.push(...list.slice(key.endsWith(':c') ? -1 : -3));
  const fx = fixes[R.id] || {};
  return out.sort((a, b) => b.ts - a.ts).map((w) => {
    const key = `${w.ts}:${w.who}`, p = R.m.participants[w.who - 1], fixed = fx[key], g = fixed ? null : guessWard(R, w.ts, w.who);
    return { ...w, key, name: WARD[w.type][0], champ: p && p.championId, side: p && p.teamId === R.m.us ? 'ally' : 'enemy', p: fixed || (g && g.p), sure: !!fixed, err: g ? g.err : 0 };
  }).filter((w) => w.p);
}
const sideOfTeam = (team) => { const R = B.replay; return R ? (team === R.m.us ? 'ally' : 'enemy') : (team === 100 ? 'ally' : 'enemy'); };
function liveTurrets() {
  const R = B.replay, dead = R ? (R.towers || []).filter((x) => x[0] <= R.t) : [];
  return TURRETS.filter(([team, x, y]) => !dead.some((d) => d[1] === team && Math.hypot(d[2] - x, d[3] - y) < 900)).map(([team, x, y]) => ({ t: 'turret', side: sideOfTeam(team), p: [x, y] }));
}
function replayPieces() {
  const R = B.replay; if (!R) return [];
  return R.m.participants.map((p, i) => { const u = posAt(R, i, R.t); return u ? { t: 'champ', rp: true, id: p.championId, side: p.teamId === R.m.us ? 'ally' : 'enemy', p: u } : null; }).filter(Boolean);
}
const replayWards = () => (B.replay ? activeWards(B.replay, B.replay.t).map((w) => ({ t: 'ward', rp: true, w, kind: w.type === 'CONTROL_WARD' ? 'control' : 'stealth', side: w.side, p: w.p, guess: !w.sure })) : []);

// ---------- dibujo ----------
const SIDE = { ally: '#4aa8ff', enemy: '#f2555a' };
export function draw() {
  if (!ctx) return;
  saveItems();
  const k = B.view.k, vs = B.fogSide;
  const turrets = B.turrets ? liveTurrets() : [];
  const pieces = B.items.concat(replayPieces(), replayWards());
  const viewers = pieces.concat(turrets).filter((q) => q.side === vs && (q.t === 'champ' || q.t === 'turret' || (q.t === 'ward' && (!q.guess || B.guess))));
  const radius = (q) => (q.t === 'ward' ? R_WARD : R_CHAMP);
  const sees = (q) => {
    if (!B.fog || q.side === vs || !q.side) return true;
    const bush = BR.filter((b) => dist(q.p, b.p) <= b.r);
    if (bush.length) return viewers.some((a) => bush.some((b) => dist(a.p, b.p) <= b.r));
    return viewers.some((a) => dist(a.p, q.p) <= radius(a) && (!B.walls || losClear(a.p, q.p)));
  };
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, SZ, SZ);
  ctx.setTransform(k, 0, 0, k, B.view.x, B.view.y);
  const bg = realImg && realImg.complete && realImg.naturalWidth ? realImg : mapImg && mapImg.complete && mapImg.naturalWidth ? mapImg : null;
  if (bg) ctx.drawImage(bg, 0, 0, SZ, SZ); else { ctx.fillStyle = '#0b1510'; ctx.fillRect(0, 0, SZ, SZ); }
  const poly = (g, pts) => { g.beginPath(); pts.forEach((u, i) => { const [x, y] = W2(u); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
  if (B.fog) {
    if (!fogCv) { fogCv = document.createElement('canvas'); fogCv.width = SZ; fogCv.height = SZ; }
    const g = fogCv.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, SZ, SZ);
    g.fillStyle = 'rgba(2,6,10,.76)'; g.fillRect(0, 0, SZ, SZ); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    for (const a of viewers) { poly(g, visPoly(a.p, radius(a))); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    for (const b of BR) if (!viewers.some((a) => dist(a.p, b.p) <= b.r)) { const [x, y] = W2(b.p); g.fillStyle = 'rgba(2,6,10,.76)'; g.beginPath(); g.arc(x, y, (b.r / MAP) * SZ, 0, 7); g.fill(); }
    ctx.drawImage(fogCv, 0, 0);
    ctx.lineWidth = 1.2 / k; ctx.strokeStyle = vs === 'ally' ? 'rgba(120,190,255,.38)' : 'rgba(255,130,130,.38)'; ctx.fillStyle = vs === 'ally' ? 'rgba(90,170,255,.07)' : 'rgba(255,100,100,.07)';
    for (const a of viewers) { poly(ctx, visPoly(a.p, radius(a))); ctx.fill(); ctx.stroke(); }
  }
  if (B.bushes) for (const b of BR) { const [x, y] = W2(b.p); ctx.fillStyle = 'rgba(34,197,94,.25)'; ctx.beginPath(); ctx.arc(x, y, (b.r / MAP) * SZ, 0, 7); ctx.fill(); }
  const circle = (x, y, r, fill, stroke, w = 2) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = w / k; ctx.stroke(); } };
  const label = (s, x, y, size = 13) => { ctx.font = `700 ${size / Math.sqrt(k)}px Inter,sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 3.5 / k; ctx.strokeStyle = '#060a0e'; ctx.strokeText(s, x, y); ctx.fillStyle = '#fff'; ctx.fillText(s, x, y); };
  for (const q of turrets) { const [x, y] = W2(q.p); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = SIDE[q.side]; ctx.strokeStyle = '#060a0e'; ctx.lineWidth = 2 / k; ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14); ctx.restore(); }
  const head = (a, b, c, w) => { const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = (12 + w * 1.5) / k; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - L * Math.cos(ang - 0.45), b[1] - L * Math.sin(ang - 0.45)); ctx.lineTo(b[0] - L * Math.cos(ang + 0.45), b[1] - L * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fill(); };
  const line = (pts, c, w, dash) => { ctx.strokeStyle = c; ctx.lineWidth = w / k; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash(dash ? [9 / k, 7 / k] : []); ctx.beginPath(); pts.forEach((u, i) => { const [x, y] = W2(u); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]); };
  for (const q of B.items) {
    if (q.t === 'danger') { const [x, y] = W2(q.p); circle(x, y, (q.r / MAP) * SZ, 'rgba(248,81,73,.2)', '#f2555a'); }
    if (q.t === 'pen' || q.t === 'route') line(q.pts, q.c, q.w);
    if (q.t === 'arrow') { line([q.a, q.b], q.c, q.w); head(W2(q.a), W2(q.b), q.c, q.w); }
    if (q.t === 'path') { line(q.pts, q.c, q.w, true); if (q.pts.length > 1) head(W2(q.pts[q.pts.length - 2]), W2(q.pts[q.pts.length - 1]), q.c, q.w); const m = W2(q.pts[Math.floor(q.pts.length / 2)]); label(`${f1(travelTime(pathLen(q.pts), B.ms), 1)} s`, m[0], m[1] - 10 / k, 15); }
  }
  for (const q of pieces) {
    if (!q.p || !sees(q)) continue;
    const [x, y] = W2(q.p);
    if (q.t === 'champ') { const im = icon(q.id), r = 17 / Math.sqrt(k); ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip(); if (im.complete && im.naturalWidth) ctx.drawImage(im, x - r, y - r, r * 2, r * 2); else { ctx.fillStyle = '#222'; ctx.fillRect(x - r, y - r, r * 2, r * 2); } ctx.restore(); circle(x, y, r, null, SIDE[q.side], 3.5); }
    if (q.t === 'ward') {
      const r = 8 / Math.sqrt(k), col = q.kind === 'control' ? '#ec4899' : '#facc15';
      if (q.guess) { ctx.setLineDash([3 / k, 3 / k]); circle(x, y, r + 3 / k, 'rgba(6,10,14,.65)', col, 1.8); ctx.setLineDash([]); label('?', x, y + 4 / k, 11); }
      else { circle(x, y, r, col, SIDE[q.side], 2.5); circle(x, y, r / 3, '#060a0e'); if (!B.fog) circle(x, y, (R_WARD / MAP) * SZ, null, q.side === 'ally' ? 'rgba(74,168,255,.35)' : 'rgba(242,85,90,.35)', 1); }
      if (B.fixing && q.w && q.w.key === B.fixing) circle(x, y, 18 / k, null, '#fff', 2);
    }
    if (q.t === 'obj') { const o = OBJ[q.k] || OBJ.dragon; circle(x, y, 15 / Math.sqrt(k), o[1], SIDE[q.side], 3); ctx.fillStyle = '#060a0e'; ctx.font = `800 ${15 / Math.sqrt(k)}px Inter,sans-serif`; ctx.textAlign = 'center'; ctx.fillText(o[0], x, y + 5 / Math.sqrt(k)); }
    if (q.t === 'text') { ctx.font = `700 ${16 / Math.sqrt(k)}px Inter,sans-serif`; ctx.textAlign = 'left'; ctx.lineWidth = 4 / k; ctx.strokeStyle = '#060a0e'; ctx.strokeText(q.s, x, y); ctx.fillStyle = q.c; ctx.fillText(q.s, x, y); }
  }
  if (B.replay && B.replay.m.tl) for (const kk of B.replay.m.tl.kills) if (kk[4] != null && Math.abs(kk[0] - B.replay.t) <= 12) { const [x, y] = W2([kk[4], kk[5]]), s = 9 / Math.sqrt(k); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5 / k; ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s); ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s); ctx.stroke(); }
  if (B.pathA) { const [x, y] = W2(B.pathA); circle(x, y, 8 / k, B.color, '#060a0e'); label('A', x, y - 12 / k); }
  if (B.sel && B.items.includes(B.sel)) { const q = B.sel, [x, y] = W2(q.p || q.a || q.pts[0]); ctx.setLineDash([4 / k, 3 / k]); circle(x, y, 24 / Math.sqrt(k), null, '#fff', 1.5); ctx.setLineDash([]); }
  replayLabel();
}

// ---------- panel derecho: solo lo que pide la herramienta ----------
const seg = (name, cur, opts) => `<div class="mp-seg">${opts.map(([v, l, c]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" data-mp="${name}:${v}">${c ? `<i style="background:${c}"></i>` : ''}${l}</button>`).join('')}</div>`;
const sw = (name, on, text) => `<label class="mp-sw"><span>${text}</span><input type="checkbox" data-mp="${name}" ${on ? 'checked' : ''}><i></i></label>`;
function champGrid() {
  const q = B.q.toLowerCase(), mine = S.T ? S.T.players.map((p) => p.main) : [];
  let ids = Object.values(S.champs).filter((c) => (!q || c.name.toLowerCase().includes(q)) && (q || B.role === 'ALL' || B.role === 'MINE' || playsRole(c.key, B.role))).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  if (B.role === 'MINE' && !q) ids = mine.map((id) => S.champs[id]).filter(Boolean);
  return ids.map((c) => `<button class="${B.armed === c.key ? 'on' : ''}" draggable="true" data-mp="champ:${c.key}" title="${esc(c.name)}"><img loading="lazy" crossorigin="anonymous" src="${cimgUrl(c.key)}" alt="${esc(c.name)}"></button>`).join('');
}
function boardPanel() {
  const t = B.tool, draws = t === 'pen' || t === 'arrow' || t === 'text';
  const lastPath = B.sel && B.sel.t === 'path' ? B.sel : [...B.items].reverse().find((q) => q.t === 'path');
  let ctxHtml = '';
  if (draws) ctxHtml = `<h5>Color</h5><div class="mp-col">${COLORS.map((c) => `<button class="${B.color === c ? 'on' : ''}" data-mp="color:${c}" style="background:${c}"></button>`).join('')}</div><h5>Grosor</h5>${seg('size', B.size, SIZES.map(([l, v]) => [v, l]))}`;
  if (t === 'ward') ctxHtml = `<h5>Tipo de ward</h5>${seg('ward', B.ward, [['stealth', 'Sigilosa', '#facc15'], ['control', 'Control', '#ec4899']])}`;
  if (t === 'path') {
    const len = lastPath ? pathLen(lastPath.pts) : 0;
    const sel = (id, l, v, opts) => `<label>${l}<select data-ms="${id}">${opts.map(([o, n]) => `<option value="${o}" ${String(v) === String(o) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    const num = (id, l, v) => `<label>${l}<input type="number" data-ms="${id}" value="${v}"></label>`;
    ctxHtml = `<h5>Ruta con tiempo</h5>${lastPath ? `<div class="mp-stats"><div><b>${f1(travelTime(len, B.ms), 1)} s</b><span>tiempo</span></div><div><b>${Math.round(len)}</b><span>distancia</span></div><div><b>${Math.round(softcap((+B.ms.base + +B.ms.boots) * (1 + B.ms.pct / 100)))}</b><span>velocidad</span></div></div>` : '<p class="mp-p">Haz clic en el origen y en el destino.</p>'}
      <div class="mp-form">${num('base', 'Vel. base', B.ms.base)}${sel('boots', 'Botas', B.ms.boots, [[0, 'Sin botas'], [25, '+25'], [45, '+45'], [60, '+60']])}${num('pct', '% extra', B.ms.pct)}${num('slow', '% ralentizado', B.ms.slow)}${sel('home', 'Sale de la fuente', B.ms.home, [['none', 'No'], ['early', 'Sí, early'], ['late', 'Sí, late']])}</div>`;
  }
  const tab = B.tab === 'map'
    ? `${sw('walls', B.walls, 'Las paredes cortan la visión')}${sw('turrets', B.turrets, 'Torres')}${sw('bushes', B.bushes, 'Ver arbustos')}<h5>Objetivos</h5><div class="mp-objs">${Object.entries(OBJ).map(([k, o]) => `<button data-mp="obj:${k}"><i style="background:${o[1]}">${o[0]}</i>${o[2]}</button>`).join('')}</div>`
    : `<input type="search" class="mp-q" placeholder="Buscar campeón…" value="${esc(B.q)}"><div class="mp-roles">${[['ALL', 'Todos'], ...ROLES.map((r) => [r, ROLE_NAME[r]]), ['MINE', 'Vuestros']].map(([r, l]) => `<button class="${B.role === r ? 'on' : ''}" data-mp="role:${r}">${l}</button>`).join('')}</div><div class="mp-grid">${champGrid()}</div>`;
  return `${seg('side', B.side, [['ally', 'Aliado', SIDE.ally], ['enemy', 'Enemigo', SIDE.enemy]])}${ctxHtml}${seg('tab', B.tab, [['champs', 'Campeones'], ['map', 'Mapa']])}${tab}`;
}
function wardList() {
  const R = B.replay, ws = activeWards(R, R.t);
  const col = (side, title) => { const l = ws.filter((w) => w.side === side); return `<h5>${title} <small>${l.length}</small></h5>${l.length ? l.map((w) => `<button class="mp-w ${B.fixing === w.key ? 'on' : ''}" data-mp="fix:${w.key}"><img src="${cimgUrl(w.champ)}" alt=""><span><b>${w.name}</b><small>puesta ${mmss(w.ts)}</small></span><em class="${w.sure ? 'ok' : ''}">${B.fixing === w.key ? 'clic en el mapa' : w.sure ? 'fijada' : 'fijar'}</em></button>`).join('') : '<p class="mp-p">Ninguna.</p>'}`; };
  return col('ally', 'Wards de tu equipo') + col('enemy', 'Wards del rival');
}
function replayPanel() {
  const R = B.replay;
  return `<h5>Ver lo que veía</h5>${seg('fside', B.fogSide, [['ally', 'Tu equipo', SIDE.ally], ['enemy', 'El rival', SIDE.enemy]])}
    ${sw('guess', B.guess, 'Contar también las wards con ?')}
    <p class="mp-p">Riot no guarda <b>dónde</b> se pone cada ward, solo quién y cuándo. Las marcadas con <b>?</b> están estimadas por dónde estaba el jugador. Para fijar una, pulsa «fijar» y haz clic en su sitio; se guarda. ${watchBtn(R.id, R.t, '▶ Mirarlo en el vídeo')}</p>
    <div class="mp-wards" id="mp-wards">${wardList()}</div>`;
}
function matchOptions() {
  const ms = (S.matches || []).filter((m) => m.tl && (m.tl.v || 1) >= 2 && queueOk(m)).slice(0, 60);
  return `<option value="">Pizarra libre</option>${ms.map((m) => { const x = m.members[0]; return `<option value="${m.id}" ${B.replay && B.replay.id === m.id ? 'selected' : ''}>Repasar: ${m.win ? 'Victoria' : 'Derrota'} · ${ago(m.start)} · ${mmss(m.dur)}${x ? ` · ${esc(pname(x.pi))} (${esc(champ(x.p.championId).name)})` : ''}</option>`; }).join('')}`;
}
function timelineBar() {
  const R = B.replay; if (!R) return '';
  const marks = ((R.m.tl && R.m.tl.kills) || []).map((k) => { const v = R.m.participants[k[2] - 1], ours = v && v.teamId === R.m.us; return `<i class="${ours ? 'bad' : 'good'}" style="left:${(k[0] / R.maxT) * 100}%" title="${mmss(k[0])} · muere ${esc(champ(v && v.championId).name)}" data-mp="jump:${Math.max(0, k[0] - 3)}"></i>`; }).join('');
  return `<button class="mp-play" data-mp="play">${R.playing ? '⏸' : '▶'}</button><div class="mp-range"><div class="mp-marks">${marks}</div><input type="range" id="mp-t" min="0" max="${R.maxT}" value="${Math.round(R.t)}"></div><b id="mp-lab"></b>`;
}
function replayLabel() {
  const R = B.replay; if (!R || !root) return;
  const lab = root.querySelector('#mp-lab'), sl = root.querySelector('#mp-t'); if (!lab) return;
  const kills = ((R.m.tl && R.m.tl.kills) || []).filter((q) => q[0] <= R.t && q[1] > 0), ka = kills.filter((q) => R.m.participants[q[1] - 1].teamId === R.m.us).length;
  lab.textContent = `${mmss(R.t)}  ·  ${ka}–${kills.length - ka}`;
  if (sl && +sl.value !== Math.round(R.t)) sl.value = Math.round(R.t);
}
const fogSeg = () => (B.fog && !B.replay ? seg('fside', B.fogSide, [['ally', 'Aliado'], ['enemy', 'Enemigo']]) : '');

export function boardView() {
  const tb = (a, ic, t) => `<button class="mp-ib" data-mp="${a}" title="${t}">${ICON[ic]}</button>`;
  return `<div id="mproot" class="mp">
    <div class="mp-top"><select class="mp-match" id="mp-match">${matchOptions()}</select>
      ${tb('undo', 'undo', 'Deshacer (Ctrl+Z)')}${tb('redo', 'redo', 'Rehacer (Ctrl+Y)')}${tb('clear', 'trash', 'Vaciar el lienzo')}${tb('export', 'save', 'Guardar como imagen')}
      <span class="mp-sep"></span>${tb('zout', 'zout', 'Alejar')}${tb('zin', 'zin', 'Acercar')}${tb('fit', 'fit', 'Ver el mapa entero')}
      <span class="mp-sep"></span>${sw('fog', B.fog, 'Niebla')}<span id="mp-fs">${fogSeg()}</span><span id="mp-msg"></span></div>
    <nav class="mp-tools">${TOOLS.map(([k, t]) => `<button class="mp-ib ${B.tool === k ? 'on' : ''}" data-mp="tool:${k}" title="${t}">${ICON[k]}</button>`).join('')}</nav>
    <div class="mp-center"><div class="mp-stage ${B.replay ? 'rp' : ''}"><canvas id="bd" width="${SZ}" height="${SZ}" tabindex="0"></canvas></div>${B.replay ? `<div class="mp-time">${timelineBar()}</div>` : ''}</div>
    <aside class="mp-side" id="mp-side">${B.replay ? replayPanel() : boardPanel()}</aside></div>`;
}

// ---------- interacción ----------
const toWorld = (e) => { const r = canvas.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * SZ, sy = ((e.clientY - r.top) / r.height) * SZ; return [(sx - B.view.x) / B.view.k, (sy - B.view.y) / B.view.k]; };
function hit(w) {
  const thr = 20 / B.view.k;
  for (let i = B.items.length - 1; i >= 0; i--) {
    const q = B.items[i];
    if (q.p && dist(W2(q.p), w) < (q.t === 'danger' ? (q.r / MAP) * SZ : thr)) return q;
    const segs = q.t === 'arrow' ? [q.a, q.b] : q.pts;
    if (segs) for (let j = 1; j < segs.length; j++) { const a = W2(segs[j - 1]), b = W2(segs[j]), l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((w[0] - a[0]) * (b[0] - a[0]) + (w[1] - a[1]) * (b[1] - a[1])) / l2)); if (dist([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], w) < thr) return q; }
  }
  return null;
}
const side = () => { const el = root && root.querySelector('#mp-side'); if (el) el.innerHTML = B.replay ? replayPanel() : boardPanel(); };
function setTool(t) { B.tool = t; B.armed = null; B.pathA = null; root.querySelectorAll('.mp-tools .mp-ib').forEach((b) => b.classList.toggle('on', b.dataset.mp === 'tool:' + t)); side(); draw(); }
function fixWard(key, u) {
  const R = B.replay; if (!R) return;
  (FIX[R.id] = FIX[R.id] || {})[key] = [Math.round(u[0]), Math.round(u[1])]; write(FK, FIX);
}
function place(u) { snap(); B.items.push({ t: 'champ', p: u, id: B.armed, side: B.side }); B.armed = null; side(); draw(); }
function addText(w) {
  const r = canvas.getBoundingClientRect(), host = canvas.parentElement.getBoundingClientRect(), inp = document.createElement('input');
  inp.className = 'mp-txt'; inp.style.left = r.left - host.left + ((B.view.x + w[0] * B.view.k) / SZ) * r.width + 'px'; inp.style.top = r.top - host.top + ((B.view.y + w[1] * B.view.k) / SZ) * r.height + 'px';
  canvas.parentElement.appendChild(inp); setTimeout(() => inp.focus(), 0);
  let closed = false;
  const done = (ok) => { if (closed) return; closed = true; if (ok && inp.value.trim()) { snap(); B.items.push({ t: 'text', p: U2(w), s: inp.value.trim(), c: B.color }); } inp.remove(); draw(); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); else if (e.key === 'Escape') done(false); });
  inp.addEventListener('blur', () => done(true));
}
function onDown(e) {
  canvas.focus();
  const w = toWorld(e), u = U2(w), pan = () => { drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: B.view.x, vy: B.view.y }; };
  if (e.button === 2 || e.button === 1 || space || B.tool === 'hand') return pan();
  if (B.fixing) { fixWard(B.fixing, u); B.fixing = null; side(); return draw(); }
  if (B.armed) return place(u);
  if (B.tool === 'select') {
    if (B.replay) { const rw = replayWards().find((q) => dist(W2(q.p), w) < 20 / B.view.k); if (rw) { drag = { mode: 'ward', key: rw.w.key }; return undefined; } }
    const q = hit(w); B.sel = q; if (q) { snap(); drag = { mode: 'move', q, u0: u, orig: JSON.stringify(q) }; } else pan(); return draw();
  }
  if (B.tool === 'pen') { snap(); const q = { t: 'pen', pts: [u], c: B.color, w: B.size }; B.items.push(q); drag = { mode: 'pen', q }; return draw(); }
  if (B.tool === 'arrow') { snap(); const q = { t: 'arrow', a: u, b: u, c: B.color, w: B.size }; B.items.push(q); drag = { mode: 'arrow', q }; return draw(); }
  if (B.tool === 'text') return addText(w);
  if (B.tool === 'ward') { snap(); B.items.push({ t: 'ward', p: u, kind: B.ward, side: B.side }); return draw(); }
  if (B.tool === 'danger') { snap(); B.items.push({ t: 'danger', p: u, r: 1100 }); return draw(); }
  if (B.tool === 'path') { if (!B.pathA) B.pathA = u; else { snap(); const q = { t: 'path', pts: findPath(B.pathA, u), c: B.color, w: 4 }; B.items.push(q); B.sel = null; B.pathA = null; side(); } return draw(); }
  if (B.tool === 'erase') { drag = { mode: 'erase' }; const q = hit(w); if (q) { snap(); B.items = B.items.filter((x) => x !== q); } return draw(); }
  return undefined;
}
function onMove(e) {
  if (!drag || !canvas || !canvas.isConnected) return undefined;
  if (drag.mode === 'pan') { const r = canvas.getBoundingClientRect(); B.view.x = drag.vx + ((e.clientX - drag.sx) / r.width) * SZ; B.view.y = drag.vy + ((e.clientY - drag.sy) / r.height) * SZ; return draw(); }
  const w = toWorld(e), u = U2(w);
  if (drag.mode === 'pen') drag.q.pts.push(u);
  else if (drag.mode === 'arrow') drag.q.b = u;
  else if (drag.mode === 'ward') fixWard(drag.key, u);
  else if (drag.mode === 'erase') { const q = hit(w); if (q) { snap(); B.items = B.items.filter((x) => x !== q); } }
  else if (drag.mode === 'move') { const o = JSON.parse(drag.orig), dx = u[0] - drag.u0[0], dy = u[1] - drag.u0[1], q = drag.q, m = (p) => [p[0] + dx, p[1] + dy]; if (o.p) q.p = m(o.p); if (o.a) { q.a = m(o.a); q.b = m(o.b); } if (o.pts) q.pts = o.pts.map(m); }
  return draw();
}
function onUp() { const d = drag; drag = null; if (d && d.mode === 'ward') side(); }
function zoom(f, sx = SZ / 2, sy = SZ / 2) {
  const k0 = B.view.k, k1 = Math.max(1, Math.min(6, k0 * f));
  B.view.x = sx - ((sx - B.view.x) / k0) * k1; B.view.y = sy - ((sy - B.view.y) / k0) * k1; B.view.k = k1;
  if (k1 === 1) { B.view.x = 0; B.view.y = 0; }
  draw();
}
function rpStop() { clearInterval(rpTimer); rpTimer = null; if (B.replay) B.replay.playing = false; const b = root && root.querySelector('.mp-play'); if (b) b.textContent = '▶'; }
function seek(t) {
  const R = B.replay; if (!R) return;
  R.t = Math.max(0, Math.min(R.maxT, t)); draw();
  const sig = activeWards(R, R.t).map((w) => w.key + (w.sure ? 1 : 0)).join();
  if (sig !== lastWards) { lastWards = sig; const el = root.querySelector('#mp-wards'); if (el) el.innerHTML = wardList(); }
}
function remount() { const host = root && root.parentElement; if (!host) return; root.outerHTML = boardView(); initBoard(); }
export function loadReplay(m, data, t = 0) {
  B.replay = { id: m.id, m, frames: data.frames, wards: data.wards || [], towers: data.towers || [], t, maxT: data.frames[data.frames.length - 1][0], playing: false };
  B.fog = true; B.fogSide = 'ally'; B.tool = 'select'; B.armed = null; B.fixing = null;
}
async function openMatch(id) {
  rpStop(); B.fixing = null;
  if (!id) { B.replay = null; B.fog = false; return remount(); }
  const m = S.matches.find((q) => q.id === id), msg = root.querySelector('#mp-msg');
  if (!m || !window.api.timelinePos) return undefined;
  if (msg) msg.textContent = 'Descargando la partida…';
  const r = await window.api.timelinePos(id).catch((e) => ({ ok: false, message: String(e) }));
  if (!r.ok) { if (msg) msg.textContent = r.message || 'No se pudo cargar.'; return undefined; }
  loadReplay(m, r.data);
  return remount();
}
function exportPng() { draw(); canvas.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'mapa.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); }
function history(from, to) { if (!from.length) return; to.push(JSON.stringify(B.items)); B.items = JSON.parse(from.pop()); B.sel = null; draw(); side(); }
function onClick(e) {
  const t = e.target.closest('[data-mp]'); if (!t || t.tagName === 'INPUT') return;
  const [a, ...rest] = t.dataset.mp.split(':'), v = rest.join(':');
  if (a === 'tool') setTool(v);
  else if (a === 'side') { B.side = v; side(); }
  else if (a === 'fside') { B.fogSide = v; t.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === t)); draw(); }
  else if (a === 'color') { B.color = v; side(); draw(); }
  else if (a === 'size') { B.size = +v; side(); }
  else if (a === 'ward') { B.ward = v; side(); }
  else if (a === 'tab') { B.tab = v; side(); }
  else if (a === 'role') { B.role = v; B.q = ''; side(); }
  else if (a === 'champ') { B.armed = B.armed === +v ? null : +v; root.querySelector('.mp-grid').innerHTML = champGrid(); }
  else if (a === 'obj') { const o = OBJ[v]; if (o) { snap(); B.items.push({ t: 'obj', k: v, p: [...o[3]], side: B.side }); draw(); } }
  else if (a === 'undo') history(B.undo, B.redo); else if (a === 'redo') history(B.redo, B.undo);
  else if (a === 'clear') { if (B.items.length && window.confirm('¿Vaciar el lienzo? Se borran dibujos, campeones y wards puestos a mano. Se puede deshacer.')) { snap(); B.items = []; B.sel = null; draw(); side(); } }
  else if (a === 'export') exportPng();
  else if (a === 'zin') zoom(1.3); else if (a === 'zout') zoom(1 / 1.3); else if (a === 'fit') zoom(0.01);
  else if (a === 'fix') { B.fixing = B.fixing === v ? null : v; side(); draw(); }
  else if (a === 'jump') seek(+v);
  else if (a === 'play') {
    const R = B.replay; if (!R) return;
    if (R.playing) { rpStop(); return; }
    R.playing = true; t.textContent = '⏸';
    rpTimer = setInterval(() => { if (!B.replay || !root.isConnected) { rpStop(); return; } seek(B.replay.t + 2); if (B.replay.t >= B.replay.maxT) rpStop(); }, 100);
  }
}

export function initBoard() {
  root = document.getElementById('mproot');
  if (!root) return;
  rpStop(); lastWards = '';
  canvas = document.getElementById('bd'); ctx = canvas.getContext('2d');
  if (!realImg) { realImg = new Image(); realImg.onload = () => draw(); realImg.src = 'assets/map_real.jpg'; }
  if (!mapImg) { mapImg = new Image(); mapImg.crossOrigin = 'anonymous'; mapImg.src = `https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/map/map11.png`; }
  if (mapImg.complete && mapImg.naturalWidth) buildTerrain(); else mapImg.onload = () => { buildTerrain(); draw(); };
  canvas.addEventListener('pointerdown', onDown);
  if (!B.bound) { B.bound = true; window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); }
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const r = canvas.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, ((e.clientX - r.left) / r.width) * SZ, ((e.clientY - r.top) / r.height) * SZ); }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('dragover', (e) => e.preventDefault());
  canvas.addEventListener('drop', (e) => { e.preventDefault(); const id = +e.dataTransfer.getData('text/champ'); if (id) { B.armed = id; place(U2(toWorld(e))); } });
  canvas.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (e.code === 'Space') { space = true; e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y')) { e.preventDefault(); if (key === 'z') history(B.undo, B.redo); else history(B.redo, B.undo); return; }
    if (key === 'delete' || key === 'backspace') { if (B.sel) { snap(); B.items = B.items.filter((x) => x !== B.sel); B.sel = null; draw(); side(); } return; }
    if (key === 'escape') { B.armed = null; B.pathA = null; B.fixing = null; side(); draw(); return; }
    if (B.replay && (key === 'arrowleft' || key === 'arrowright')) { e.preventDefault(); seek(B.replay.t + (key === 'arrowleft' ? -10 : 10)); return; }
    if (key === 'f') { const c = root.querySelector('input[data-mp="fog"]'); c.click(); return; }
    const tool = TOOLS.find((x) => x[2] === key); if (tool && !e.ctrlKey) setTool(tool[0]);
  });
  canvas.addEventListener('keyup', (e) => { if (e.code === 'Space') space = false; });
  root.addEventListener('click', onClick);
  root.addEventListener('dragstart', (e) => { const t = e.target.closest && e.target.closest('[data-mp^="champ:"]'); if (t) e.dataTransfer.setData('text/champ', t.dataset.mp.split(':')[1]); });
  root.addEventListener('change', (e) => {
    const el = e.target, n = el.dataset.mp;
    if (el.id === 'mp-match') openMatch(el.value);
    else if (el.dataset.ms) { B.ms[el.dataset.ms] = el.dataset.ms === 'home' ? el.value : +el.value; side(); draw(); }
    else if (n === 'fog') { B.fog = el.checked; root.querySelector('#mp-fs').innerHTML = fogSeg(); draw(); }
    else if (n === 'walls' || n === 'turrets' || n === 'bushes' || n === 'guess') { B[n] = el.checked; polyCache.clear(); draw(); }
  });
  root.addEventListener('input', (e) => {
    if (e.target.id === 'mp-t') seek(+e.target.value);
    if (e.target.classList.contains('mp-q')) { B.q = e.target.value; root.querySelector('.mp-grid').innerHTML = champGrid(); }
  });
  draw();
}
