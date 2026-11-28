// Mapa estratégico interactivo + planificador de visión basado en vuestras muertes.
import { S, ROLES, ROLE_NAME, esc, pct, f1, champ, pname, mmss, ago } from './core.js';
import { queueOk, roleFits } from './analytics.js';
import { facts, mean } from './facts.js';
import { wrColor } from './charts.js';

// Valores oficiales (wiki oficial de LoL, página Sight/Ward): vision de wards 900; visión de campeones 1350.
const MAP = 14870, SZ = 760, R_WARD = 900, R_CHAMP = 1350;
const BARON = [5007, 10471], DRAGON = [9866, 4414];
const CROSS = (src) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = src; return i; };

S.board = S.board || {
  items: [], undo: [], redo: [], tool: 'select', color: '#3b82f6', size: 4, side: 'ally', ward: 'stealth', fog: false,
  view: { x: 0, y: 0, k: 1 }, layers: { deaths: true, heat: false, suggest: false, kills: false, brush: true, real: true }, filter: { pi: 'all', phase: 'all', pre: false, match: 'all' },
  armed: null, sel: null, route: null, rolePick: 'TOP', q: '', n: 6, brR: 400, sym: true,
};
const B = S.board;
// Arbustos: no existe una fuente oficial de sus posiciones, así que se trazan sobre el mapa (círculos) y se guardan en el equipo.
const BK = 'lta_brush_v1';
let BR = [];
try { BR = JSON.parse(localStorage.getItem(BK) || '[]').filter((b) => Array.isArray(b.p) && b.r > 0); } catch { BR = []; }
const saveBR = () => { try { localStorage.setItem(BK, JSON.stringify(BR)); } catch { /* ignore */ } };
const inCircle = (b, u) => (u[0] - b.p[0]) ** 2 + (u[1] - b.p[1]) ** 2 <= b.r * b.r;
const brushesAt = (u) => BR.filter((b) => inCircle(b, u));
const hasAlly = (b) => B.items.some((a) => a.side === 'ally' && (a.t === 'ward' || a.t === 'champ') && inCircle(b, a.p));
function addBrush(u) {
  snap(); BR.push({ p: [Math.round(u[0]), Math.round(u[1])], r: B.brR });
  if (B.sym) BR.push({ p: [Math.round(MAP - u[0]), Math.round(MAP - u[1])], r: B.brR });
  saveBR();
}
let realImg = (() => { const i = new Image(); i.src = 'assets/map_real.jpg'; i.onload = () => draw(); return i; })();
let canvas, ctx, root, mapImg, terrain = null, deaths = [], suggestions = [], fogCv, space = false, drag = null;
const iconCache = new Map();

// ---------- utilidades ----------
const W2 = (u) => [(u[0] / MAP) * SZ, (1 - u[1] / MAP) * SZ];
const U2 = (w) => [(w[0] / SZ) * MAP, (1 - w[1] / SZ) * MAP];
const toWorld = (e) => { const r = canvas.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * SZ, sy = ((e.clientY - r.top) / r.height) * SZ; return [(sx - B.view.x) / B.view.k, (sy - B.view.y) / B.view.k]; };
const snap = () => { B.undo.push(JSON.stringify(B.items)); if (B.undo.length > 60) B.undo.shift(); B.redo = []; };
const icon = (id) => { if (!iconCache.has(id)) { const i = CROSS(`https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/champion/${champ(id).id}.png`); i.onload = draw; iconCache.set(id, i); } return iconCache.get(id); };

export function zoneName(x, y) {
  const d = (a) => Math.hypot(x - a[0], y - a[1]);
  if (d(BARON) < 2200) return 'Zona del Barón';
  if (d(DRAGON) < 2200) return 'Zona del Dragón';
  const s = x + y - MAP;
  if (x + y < 3600) return 'Base azul';
  if (x + y > 2 * MAP - 3600) return 'Base roja';
  if (Math.abs(s) < 1800) return y > x ? 'Río superior' : 'Río inferior';
  if (Math.abs(x - y) < 1400) return 'Línea media';
  if ((x < 2700 || y > MAP - 2700) && y > x) return 'Línea superior';
  if ((y < 2700 || x > MAP - 2700) && y < x) return 'Línea inferior';
  return `Jungla ${s < 0 ? 'azul' : 'roja'} ${y > x ? 'superior' : 'inferior'}`;
}

// ---------- datos de muertes ----------
function collectDeaths() {
  const out = [];
  const f = B.filter;
  for (const m of S.matches) {
    if (!m.tl || (m.tl.v || 1) < 2 || m.n < 2 || !queueOk(m)) continue;
    if (f.match !== 'all' && m.id !== f.match) continue;
    const F = facts(m), enemyBig = F.mon.filter((e) => e[1] !== m.us && ['DRAGON', 'BARON_NASHOR', 'ELDER_DRAGON', 'RIFTHERALD'].includes(e[2]));
    for (const x of m.members) {
      if (f.pi !== 'all' && x.pi !== +f.pi) continue;
      const id = m.participants.indexOf(x.p) + 1;
      for (const k of m.tl.kills) {
        if (k[2] !== id || k[4] == null) continue;
        const ph = k[0] < 600 ? 0 : k[0] < 1200 ? 1 : 2;
        if (f.phase !== 'all' && ph !== +f.phase) continue;
        const pre = enemyBig.some((e) => k[0] >= e[0] - 45 && k[0] <= e[0] + 5);
        if (f.pre && !pre) continue;
        out.push({ x: k[4], y: k[5], t: k[0], ph, pre, pi: x.pi, m: m.id, w: (ph === 0 ? 1.5 : 1) * (pre ? 2 : 1) });
      }
    }
  }
  return out;
}
function collectKills() {
  const out = [];
  for (const m of S.matches) {
    if (!m.tl || (m.tl.v || 1) < 2 || m.n < 2 || !queueOk(m)) continue;
    if (B.filter.match !== 'all' && m.id !== B.filter.match) continue;
    const F = facts(m);
    for (const k of F.theirDeaths) if (k[4] != null) out.push({ x: k[4], y: k[5], t: k[0] });
  }
  return out;
}

// ---------- terreno (máscara de zonas jugables a partir de la imagen del mapa) ----------
function buildTerrain() {
  if (terrain || !mapImg || !mapImg.complete || !mapImg.naturalWidth) return;
  try {
    const N = 96, c = document.createElement('canvas'); c.width = N; c.height = N;
    const g = c.getContext('2d'); g.drawImage(mapImg, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data, m = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) { const l = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; m[i] = l > 38 ? 1 : 0; }
    terrain = { N, m };
  } catch { terrain = null; }
}
const walkable = (ux, uy) => { if (!terrain) return true; const N = terrain.N, i = Math.min(N - 1, Math.floor((ux / MAP) * N)), j = Math.min(N - 1, Math.floor((1 - uy / MAP) * N)); return terrain.m[j * N + i] === 1; };

// ---------- sugerencia de wards: cobertura máxima ponderada ----------
function computeSuggestions() {
  const D = deaths;
  suggestions = [];
  if (D.length < 12) return;
  const C = 40, cell = MAP / C, grid = new Float64Array(C * C);
  for (const d of D) { const i = Math.min(C - 1, Math.floor(d.x / cell)), j = Math.min(C - 1, Math.floor(d.y / cell)); grid[j * C + i] += d.w; }
  const cand = [];
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const x = ((i + 0.5) / 64) * MAP, y = ((j + 0.5) / 64) * MAP; if (walkable(x, y)) cand.push([x, y]); }
  const total = D.reduce((s, d) => s + d.w, 0), r2 = R_WARD * R_WARD;
  for (let n = 0; n < B.n; n++) {
    let best = null, bs = 0;
    for (const [cx, cy] of cand) {
      let sc = 0;
      const i0 = Math.max(0, Math.floor((cx - R_WARD) / cell)), i1 = Math.min(C - 1, Math.floor((cx + R_WARD) / cell)), j0 = Math.max(0, Math.floor((cy - R_WARD) / cell)), j1 = Math.min(C - 1, Math.floor((cy + R_WARD) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = grid[j * C + i]; if (v && (((i + 0.5) * cell - cx) ** 2 + ((j + 0.5) * cell - cy) ** 2) <= r2) sc += v; }
      if (sc > bs) { bs = sc; best = [cx, cy]; }
    }
    if (!best || bs < total * 0.012) break;
    let cnt = 0, early = 0, pre = 0;
    for (const d of D) if ((d.x - best[0]) ** 2 + (d.y - best[1]) ** 2 <= r2) { cnt++; if (d.ph === 0) early++; if (d.pre) pre++; }
    suggestions.push({ x: best[0], y: best[1], w: bs, share: bs / total, cnt, early, pre, zone: zoneName(best[0], best[1]) });
    // descuenta lo cubierto
    const i0 = Math.max(0, Math.floor((best[0] - R_WARD) / cell)), i1 = Math.min(C - 1, Math.floor((best[0] + R_WARD) / cell)), j0 = Math.max(0, Math.floor((best[1] - R_WARD) / cell)), j1 = Math.min(C - 1, Math.floor((best[1] + R_WARD) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if ((((i + 0.5) * cell - best[0]) ** 2 + ((j + 0.5) * cell - best[1]) ** 2) <= r2) grid[j * C + i] = 0;
  }
}

function coverage() {
  const wards = B.items.filter((q) => q.t === 'ward' && q.side === 'ally');
  if (!deaths.length || !wards.length) return null;
  let cov = 0, covPre = 0, pre = 0, nb = 0, nbCov = 0;
  for (const d of deaths) {
    if (d.pre) pre++;
    const bs = brushesAt([d.x, d.y]); // dentro de un arbusto solo ve una ward colocada en ese mismo arbusto
    const seen = bs.length ? wards.some((q) => bs.some((b) => inCircle(b, q.p))) : wards.some((q) => (d.x - q.p[0]) ** 2 + (d.y - q.p[1]) ** 2 <= R_WARD * R_WARD);
    if (bs.length) { nb++; if (seen) nbCov++; }
    if (seen) { cov++; if (d.pre) covPre++; }
  }
  return { n: deaths.length, cov, pre, covPre, wards: wards.length, nb, nbCov };
}

// ---------- dibujo ----------
function draw() {
  if (!ctx) return;
  ctx.clearRect(0, 0, SZ, SZ);
  ctx.save(); ctx.translate(B.view.x, B.view.y); ctx.scale(B.view.k, B.view.k);
  if (B.layers.real && realImg.complete && realImg.naturalWidth) ctx.drawImage(realImg, 0, 0, SZ, SZ);
  else if (mapImg && mapImg.complete) ctx.drawImage(mapImg, 0, 0, SZ, SZ); else { ctx.fillStyle = '#10161f'; ctx.fillRect(0, 0, SZ, SZ); }
  const k = B.view.k;
  // capas de datos
  if (B.layers.heat) for (const d of deaths) { const [x, y] = W2([d.x, d.y]); const g = ctx.createRadialGradient(x, y, 0, x, y, 26); g.addColorStop(0, 'rgba(248,81,73,.16)'); g.addColorStop(1, 'rgba(248,81,73,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fill(); }
  if (B.layers.deaths && !B.layers.heat) for (const d of deaths) { const [x, y] = W2([d.x, d.y]); ctx.fillStyle = d.pre ? 'rgba(255,196,0,.85)' : ['rgba(245,158,11,.7)', 'rgba(248,81,73,.7)', 'rgba(168,85,247,.7)'][d.ph]; ctx.beginPath(); ctx.arc(x, y, 3.2 / Math.sqrt(k), 0, 7); ctx.fill(); }
  if (B.layers.kills) for (const d of collectKills()) { const [x, y] = W2([d.x, d.y]); ctx.fillStyle = 'rgba(45,212,191,.6)'; ctx.beginPath(); ctx.arc(x, y, 2.6 / Math.sqrt(k), 0, 7); ctx.fill(); }
  // arbustos (trazados por el usuario)
  if (B.layers.brush) for (const b of BR) { const [x, y] = W2(b.p), r = (b.r / MAP) * SZ; ctx.fillStyle = 'rgba(34,197,94,.26)'; ctx.strokeStyle = 'rgba(74,222,128,.85)'; ctx.setLineDash([4 / k, 3 / k]); ctx.lineWidth = 1.4 / k; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); }
  // zonas de peligro y visión de wards
  for (const q of B.items) {
    if (q.t === 'danger') { const [x, y] = W2(q.p), r = (q.r / MAP) * SZ; ctx.fillStyle = 'rgba(248,81,73,.22)'; ctx.strokeStyle = 'rgba(248,81,73,.9)'; ctx.lineWidth = 2 / k; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); }
    if (q.t === 'ward') { const [x, y] = W2(q.p), r = (R_WARD / MAP) * SZ; ctx.fillStyle = q.side === 'ally' ? 'rgba(59,130,246,.13)' : 'rgba(248,81,73,.12)'; ctx.strokeStyle = q.side === 'ally' ? 'rgba(59,130,246,.5)' : 'rgba(248,81,73,.5)'; ctx.lineWidth = 1 / k; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); }
  }
  // sugerencias
  if (B.layers.suggest) suggestions.forEach((s, i) => { const [x, y] = W2([s.x, s.y]), r = (R_WARD / MAP) * SZ; ctx.strokeStyle = 'rgba(255,196,0,.9)'; ctx.setLineDash([5 / k, 4 / k]); ctx.lineWidth = 1.5 / k; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#ffc400'; ctx.beginPath(); ctx.arc(x, y, 9 / k, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.font = `700 ${11 / k}px Inter`; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), x, y + 4 / k); });
  // trazos
  const stroke = (q) => { ctx.strokeStyle = q.c; ctx.fillStyle = q.c; ctx.lineWidth = q.w / k; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; };
  const arrowHead = (a, b, c, w) => { const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 12 / k + w / k; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - L * Math.cos(ang - 0.4), b[1] - L * Math.sin(ang - 0.4)); ctx.lineTo(b[0] - L * Math.cos(ang + 0.4), b[1] - L * Math.sin(ang + 0.4)); ctx.closePath(); ctx.fill(); };
  for (const q of B.items) {
    if (q.t === 'pen' || q.t === 'route') { stroke(q); ctx.beginPath(); q.pts.forEach((u, i) => { const [x, y] = W2(u); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); if (q.t === 'route') ctx.setLineDash([8 / k, 6 / k]); ctx.stroke(); ctx.setLineDash([]); if (q.t === 'route' && q.pts.length > 1) arrowHead(W2(q.pts[q.pts.length - 2]), W2(q.pts[q.pts.length - 1]), q.c, q.w); }
    if (q.t === 'arrow') { stroke(q); const a = W2(q.a), b = W2(q.b); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); arrowHead(a, b, q.c, q.w); }
  }
  ctx.restore();
  // niebla de guerra
  if (B.fog) {
    if (!fogCv) { fogCv = document.createElement('canvas'); fogCv.width = SZ; fogCv.height = SZ; }
    const g = fogCv.getContext('2d'); g.clearRect(0, 0, SZ, SZ); g.save(); g.translate(B.view.x, B.view.y); g.scale(B.view.k, B.view.k);
    g.fillStyle = 'rgba(4,8,14,.72)'; g.fillRect(-SZ, -SZ, SZ * 3, SZ * 3); g.globalCompositeOperation = 'destination-out';
    for (const q of B.items) if (q.side === 'ally' && (q.t === 'ward' || q.t === 'champ')) { const [x, y] = W2(q.p), r = ((q.t === 'ward' ? R_WARD : R_CHAMP) / MAP) * SZ; const gr = g.createRadialGradient(x, y, r * 0.6, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    for (const b of BR) if (!hasAlly(b)) { const [x, y] = W2(b.p), r = (b.r / MAP) * SZ; g.fillStyle = 'rgba(4,8,14,.72)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.restore(); ctx.drawImage(fogCv, 0, 0);
  }
  // fichas (se ven siempre, salvo enemigos fuera de visión con niebla)
  ctx.save(); ctx.translate(B.view.x, B.view.y); ctx.scale(B.view.k, B.view.k);
  const seen = (q) => !B.fog || q.side === 'ally' || (() => { const bs = brushesAt(q.p); return bs.length ? bs.some(hasAlly) : B.items.some((a) => a.side === 'ally' && (a.t === 'ward' || a.t === 'champ') && (a.p[0] - q.p[0]) ** 2 + (a.p[1] - q.p[1]) ** 2 <= (a.t === 'ward' ? R_WARD : R_CHAMP) ** 2); })();
  for (const q of B.items) {
    if (q.t === 'champ' && seen(q)) { const [x, y] = W2(q.p), r = 15; const im = icon(q.id); ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip(); if (im.complete && im.naturalWidth) ctx.drawImage(im, x - r, y - r, r * 2, r * 2); else { ctx.fillStyle = '#222'; ctx.fillRect(x - r, y - r, r * 2, r * 2); } ctx.restore(); ctx.strokeStyle = q.side === 'ally' ? '#3b82f6' : '#f85149'; ctx.lineWidth = 3 / Math.sqrt(k); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); }
    if (q.t === 'ward' && seen(q)) { const [x, y] = W2(q.p); ctx.fillStyle = q.kind === 'control' ? '#e11d8a' : '#facc15'; ctx.strokeStyle = '#0b0e14'; ctx.lineWidth = 2 / k; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#0b0e14'; ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill(); }
    if (q.t === 'text') { const [x, y] = W2(q.p); ctx.font = `700 ${14 / Math.sqrt(k)}px Inter`; ctx.textAlign = 'left'; ctx.lineWidth = 3 / k; ctx.strokeStyle = '#0b0e14'; ctx.strokeText(q.s, x, y); ctx.fillStyle = q.c; ctx.fillText(q.s, x, y); }
    if (B.sel === q) { const [x, y] = q.p ? W2(q.p) : q.a ? W2(q.a) : W2(q.pts[0]); ctx.strokeStyle = '#fff'; ctx.setLineDash([4 / k, 3 / k]); ctx.lineWidth = 1.5 / k; ctx.strokeRect(x - 20, y - 20, 40, 40); ctx.setLineDash([]); }
  }
  if (B.route) { ctx.strokeStyle = B.color; ctx.lineWidth = B.size / k; ctx.setLineDash([8 / k, 6 / k]); ctx.beginPath(); B.route.pts.forEach((u, i) => { const [x, y] = W2(u); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]); }
  ctx.restore();
}

// ---------- interacción ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function hit(w) {
  const thr = 16 / B.view.k;
  for (let i = B.items.length - 1; i >= 0; i--) {
    const q = B.items[i];
    if (q.p && dist(W2(q.p), w) < (q.t === 'danger' ? (q.r / MAP) * SZ : thr)) return q;
    if (q.t === 'arrow') { const a = W2(q.a), b = W2(q.b), l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((w[0] - a[0]) * (b[0] - a[0]) + (w[1] - a[1]) * (b[1] - a[1])) / l2)); if (dist([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], w) < thr) return q; }
    if (q.pts && q.pts.some((u) => dist(W2(u), w) < thr)) return q;
  }
  return null;
}
function addTextAt(w) {
  const r = canvas.getBoundingClientRect(), inp = document.createElement('input');
  inp.className = 'bd-txt'; inp.style.left = (B.view.x + w[0] * B.view.k) / SZ * r.width + 'px'; inp.style.top = (B.view.y + w[1] * B.view.k) / SZ * r.height + 'px';
  canvas.parentElement.appendChild(inp); inp.focus();
  const done = (ok) => { if (ok && inp.value.trim()) { snap(); B.items.push({ t: 'text', p: U2(w), s: inp.value.trim(), c: B.color }); draw(); } inp.remove(); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); else if (e.key === 'Escape') done(false); });
  inp.addEventListener('blur', () => done(true));
}
function onDown(e) {
  canvas.focus();
  const w = toWorld(e), u = U2(w);
  if (e.button === 2 || e.button === 1 || space || B.tool === 'hand') { drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: B.view.x, vy: B.view.y }; return; }
  if (B.armed) { snap(); B.items.push({ t: 'champ', p: u, id: B.armed, side: B.side }); draw(); sideUpdate(); return; }
  if (B.tool === 'select') { const q = hit(w); B.sel = q; if (q) { snap(); drag = { mode: 'move', q, w0: w, orig: JSON.stringify(q) }; } draw(); return; }
  if (B.tool === 'pen') { snap(); const q = { t: 'pen', pts: [u], c: B.color, w: B.size }; B.items.push(q); drag = { mode: 'pen', q }; return; }
  if (B.tool === 'arrow') { snap(); const q = { t: 'arrow', a: u, b: u, c: B.color, w: B.size }; B.items.push(q); drag = { mode: 'arrow', q }; return; }
  if (B.tool === 'text') { addTextAt(w); return; }
  if (B.tool === 'ward') { snap(); B.items.push({ t: 'ward', p: u, kind: B.ward, side: B.side }); draw(); sideUpdate(); return; }
  if (B.tool === 'brush') { addBrush(u); draw(); sideUpdate(); return; }
  if (B.tool === 'danger') { snap(); B.items.push({ t: 'danger', p: u, r: 1100 }); draw(); return; }
  if (B.tool === 'route') { if (!B.route) { snap(); B.route = { pts: [u] }; } else B.route.pts.push(u); draw(); return; }
  if (B.tool === 'erase') { const q = hit(w); if (q) { snap(); B.items = B.items.filter((x) => x !== q); draw(); sideUpdate(); } else { const bs = brushesAt(u); if (bs.length) { BR = BR.filter((b) => !bs.includes(b)); saveBR(); draw(); sideUpdate(); } } }
}
function onMove(e) {
  if (!drag) return;
  if (drag.mode === 'pan') { const r = canvas.getBoundingClientRect(); B.view.x = drag.vx + ((e.clientX - drag.sx) / r.width) * SZ; B.view.y = drag.vy + ((e.clientY - drag.sy) / r.height) * SZ; draw(); return; }
  const w = toWorld(e), u = U2(w);
  if (drag.mode === 'pen') drag.q.pts.push(u);
  else if (drag.mode === 'arrow') drag.q.b = u;
  else if (drag.mode === 'move') { const o = JSON.parse(drag.orig), dx = u[0] - U2(drag.w0)[0], dy = u[1] - U2(drag.w0)[1], q = drag.q; if (q.p) q.p = [o.p[0] + dx, o.p[1] + dy]; if (q.a) { q.a = [o.a[0] + dx, o.a[1] + dy]; q.b = [o.b[0] + dx, o.b[1] + dy]; } if (q.pts) q.pts = o.pts.map((p) => [p[0] + dx, p[1] + dy]); }
  draw();
}
function onUp() { if (drag && drag.mode === 'move') sideUpdate(); drag = null; }
function onWheel(e) {
  e.preventDefault();
  const r = canvas.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * SZ, sy = ((e.clientY - r.top) / r.height) * SZ;
  const k0 = B.view.k, k1 = Math.max(1, Math.min(6, k0 * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
  B.view.x = sx - ((sx - B.view.x) / k0) * k1; B.view.y = sy - ((sy - B.view.y) / k0) * k1; B.view.k = k1;
  if (k1 === 1) { B.view.x = 0; B.view.y = 0; }
  draw();
}
function undo() { if (!B.undo.length) return; B.redo.push(JSON.stringify(B.items)); B.items = JSON.parse(B.undo.pop()); B.sel = null; draw(); sideUpdate(); }
function redo() { if (!B.redo.length) return; B.undo.push(JSON.stringify(B.items)); B.items = JSON.parse(B.redo.pop()); draw(); sideUpdate(); }
function exportPng() {
  draw();
  canvas.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'mapa-estrategia.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
}

// ---------- panel lateral ----------
function refreshData() {
  deaths = collectDeaths();
  computeSuggestions();
}
function sideUpdate() {
  const el = root && root.querySelector('#bd-info');
  if (!el) return;
  const cv = coverage();
  const sug = suggestions.length ? suggestions.map((s, i) => `<div class="sg"><span class="sg-n">${i + 1}</span><div><b>${esc(s.zone)}</b><small>Cubre ${pct(s.share)} del peso de muertes · ${s.cnt} muertes${s.early ? ` (${s.early} antes del min 10)` : ''}${s.pre ? ` · ${s.pre} justo antes de un objetivo rival` : ''}</small></div><button class="btn" data-bd="place:${i}">Colocar ward</button></div>`).join('') : '<div class="empty sm">Sin suficientes muertes con posición para sugerir (mínimo 12). Se descargan con las timelines.</div>';
  const ctrl = B.items.filter((q) => q.t === 'ward' && q.side === 'ally' && q.kind === 'control').length;
  const warn = ctrl > 5 ? `<p class="hint" style="color:#d29922">Ojo: el juego limita a <b>1 control ward colocada por jugador</b> (máximo 5 por equipo). Tienes ${ctrl} en el mapa.</p>` : '';
  el.innerHTML = `<div class="bd-sec"><h4>Cobertura de tus wards</h4>${cv ? `<div class="tiles2"><div class="tile"><small>Muertes cubiertas</small><b style="color:${wrColor(cv.cov / cv.n)}">${pct(cv.cov / cv.n)}</b><em>${cv.cov} de ${cv.n}</em></div><div class="tile"><small>Previas a objetivo</small><b style="color:${cv.pre ? wrColor(cv.covPre / cv.pre) : 'var(--mut)'}">${cv.pre ? pct(cv.covPre / cv.pre) : '–'}</b><em>${cv.covPre} de ${cv.pre}</em></div></div><p class="hint">Con ${cv.wards} ward${cv.wards === 1 ? '' : 's'} aliada${cv.wards === 1 ? '' : 's'} colocada${cv.wards === 1 ? '' : 's'} (radio ${R_WARD}).</p>${BR.length ? `<p class="hint">Muertes <b>dentro de un arbusto</b>: ${cv.nb} (${cv.nbCov} con una ward aliada dentro de ese arbusto). Una ward fuera no ve lo que hay dentro.</p>` : ''}` : `<p class="hint">Coloca wards aliadas en el mapa y verás cuántas de vuestras muertes habrían quedado a la vista (${deaths.length} muertes con los filtros actuales).</p>`}</div>
    <div class="bd-sec"><h4>Dónde poner wards para morir menos</h4>${sug}${warn}<p class="hint">Radios usados: <b>900</b> para wards (sigilosa y control) y <b>1.350</b> para campeones, según el wiki oficial. Límites oficiales: 1 control ward colocada por jugador y 2 en el inventario; 3 wards sigilosas colocadas. La niebla de guerra aquí no tiene en cuenta los muros.</p><p class="hint">Calculado con vuestras muertes (más peso a las del early y a las previas a objetivos) sobre las zonas jugables del mapa. Orientativo: no tiene en cuenta los muros ni quién la coloca.</p></div>`;
}
function brushPanel() {
  const el = root && root.querySelector('#bd-brush'); if (!el) return;
  el.innerHTML = `<h4 class="sub-h">Arbustos <small>(${BR.length})</small></h4><div class="seg">${[[250, 'Pequeño'], [400, 'Medio'], [600, 'Grande']].map(([r, l]) => `<button class="${B.brR === r ? 'on' : ''}" data-bd="brR:${r}">${l}</button>`).join('')}</div>
    <label class="bd-ck"><input type="checkbox" data-bd="sym" ${B.sym ? 'checked' : ''}> Simetría (el mapa es simétrico: al poner uno se crea su opuesto)</label>
    <div class="bd-act"><button class="btn ${B.tool === 'brush' ? 'primary' : ''}" data-bd="tool:brush">Pintar arbustos (B)</button><button class="btn" data-bd="brcopy">Copiar</button><button class="btn" data-bd="brpaste">Pegar</button><button class="btn" data-bd="brclear">Borrar todos</button></div>
    <p class="hint">Riot no publica dónde están los arbustos, así que se trazan aquí sobre el mapa y se guardan. Con la niebla activa, un enemigo dentro de un arbusto solo se ve si tienes una ward o un campeón dentro de ese mismo arbusto. «Copiar/Pegar» lleva los arbustos al portapapeles para compartirlos.</p>`;
}
function champList() {
  const q = B.q.toLowerCase();
  const mine = S.T ? S.T.players.map((p) => p.main) : [];
  let ids = Object.values(S.champs).filter((c) => (!q || c.name.toLowerCase().includes(q)) && (q || B.rolePick === 'MINE' ? true : roleFits(c.key, B.rolePick))).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  if (B.rolePick === 'MINE' && !q) ids = mine.map((id) => S.champs[id]).filter(Boolean);
  return ids.slice(0, 80).map((c) => `<button class="pk ${B.armed === c.key ? 'on' : ''}" data-bd="champ:${c.key}" title="${esc(c.name)}"><img class="cimg sm" crossorigin="anonymous" src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/champion/${c.id}.png" alt=""><small>${esc(c.name)}</small></button>`).join('');
}

const TOOLS = [['select', 'Seleccionar (S)', 'S'], ['hand', 'Mover mapa (H)', 'H'], ['pen', 'Lápiz (P)', 'P'], ['arrow', 'Flecha (A)', 'A'], ['route', 'Ruta A→B (R)', 'R'], ['text', 'Texto (T)', 'T'], ['ward', 'Ward (W)', 'W'], ['danger', 'Zona de peligro (D)', 'D'], ['brush', 'Arbusto (B)', 'B'], ['erase', 'Borrador (E)', 'E']];

export function boardView() {
  const matches = S.matches.filter((m) => m.tl && (m.tl.v || 1) >= 2 && m.n >= 2 && queueOk(m)).slice(0, 40);
  const f = B.filter;
  return `<div id="bdroot" class="bdw">
    <aside class="bd-tools">
      <div class="bd-tb">${TOOLS.map(([k, t, l]) => `<button class="tb ${B.tool === k ? 'on' : ''}" data-bd="tool:${k}" title="${t}">${l}</button>`).join('')}</div>
      <div class="bd-row"><label>Color <input type="color" id="bd-color" value="${B.color}"></label><label>Grosor <input type="range" id="bd-size" min="2" max="12" value="${B.size}"></label></div>
      <div class="seg"><button class="${B.side === 'ally' ? 'on' : ''}" data-bd="side:ally">Aliado</button><button class="${B.side === 'enemy' ? 'on' : ''}" data-bd="side:enemy">Enemigo</button></div>
      <div class="seg"><button class="${B.ward === 'stealth' ? 'on' : ''}" data-bd="ward:stealth">Sigilosa</button><button class="${B.ward === 'control' ? 'on' : ''}" data-bd="ward:control">Control (pink)</button></div>
      <div class="seg"><button class="${B.fog ? 'on' : ''}" data-bd="fog:1">Niebla de guerra (F)</button></div>
      <div class="bd-sec" id="bd-brush"></div>
      <div class="bd-act"><button class="btn" data-bd="undo">Deshacer</button><button class="btn" data-bd="redo">Rehacer</button><button class="btn" data-bd="delsel">Borrar selección</button></div>
      <div class="bd-act"><button class="btn" data-bd="clearDraw">Borrar dibujos</button><button class="btn" data-bd="clearAll">Vaciar todo</button><button class="btn primary" data-bd="export">Exportar PNG</button></div>
      <h4 class="sub-h" style="margin-top:12px">Capas con vuestros datos</h4>
      <label class="bd-ck"><input type="checkbox" data-bd="layer:deaths" ${B.layers.deaths ? 'checked' : ''}> Muertes (naranja ≤10 min · rojo 10-20 · morado 20+ · amarillo antes de objetivo)</label>
      <label class="bd-ck"><input type="checkbox" data-bd="layer:real" ${B.layers.real ? 'checked' : ''}> Mapa real (se ven los arbustos)</label>
      <label class="bd-ck"><input type="checkbox" data-bd="layer:heat" ${B.layers.heat ? 'checked' : ''}> Mapa de calor de muertes</label>
      <label class="bd-ck"><input type="checkbox" data-bd="layer:kills" ${B.layers.kills ? 'checked' : ''}> Muertes del rival (kills vuestras)</label>
      <label class="bd-ck"><input type="checkbox" data-bd="layer:brush" ${B.layers.brush ? 'checked' : ''}> Arbustos</label>
      <label class="bd-ck"><input type="checkbox" data-bd="layer:suggest" ${B.layers.suggest ? 'checked' : ''}> Sitios de ward sugeridos</label>
      <div class="bd-flt"><select class="sel" data-bd-sel="pi"><option value="all">Todos los jugadores</option>${S.profiles.map((p, i) => `<option value="${i}" ${String(f.pi) === String(i) ? 'selected' : ''}>${esc(p.gameName)}</option>`).join('')}</select>
        <select class="sel" data-bd-sel="phase"><option value="all">Toda la partida</option><option value="0" ${f.phase === '0' ? 'selected' : ''}>0–10 min</option><option value="1" ${f.phase === '1' ? 'selected' : ''}>10–20 min</option><option value="2" ${f.phase === '2' ? 'selected' : ''}>20+ min</option></select>
        <select class="sel" data-bd-sel="match"><option value="all">Todas las partidas</option>${matches.map((m) => `<option value="${m.id}" ${f.match === m.id ? 'selected' : ''}>${m.win ? 'V' : 'D'} · ${ago(m.start)} · ${mmss(m.dur)}</option>`).join('')}</select>
        <label class="bd-ck"><input type="checkbox" data-bd="pre" ${f.pre ? 'checked' : ''}> Solo muertes previas a objetivos rivales</label></div>
    </aside>
    <div class="bd-canvas"><canvas id="bd" width="${SZ}" height="${SZ}" tabindex="0"></canvas><div class="bd-hint">Rueda: zoom · Espacio+arrastrar o clic derecho: mover · Supr: borrar · Ctrl+Z: deshacer · Enter: terminar ruta</div></div>
    <aside class="bd-side"><div class="bd-sec"><h4>Campeones</h4><div class="seg wrap">${[...ROLES.map((r) => [r, ROLE_NAME[r]]), ['MINE', 'Vuestros']].map(([r, l]) => `<button class="${B.rolePick === r ? 'on' : ''}" data-bd="role:${r}">${l}</button>`).join('')}</div>
      <input class="sel" id="bd-q" type="search" placeholder="Buscar campeón…" value="${esc(B.q)}" style="width:100%;margin:8px 0"><div class="pk-grid bd-pk" id="bd-champs">${champList()}</div><p class="hint">${B.armed ? `Haz clic en el mapa para colocar <b>${esc(champ(B.armed).name)}</b> (${B.side === 'ally' ? 'aliado' : 'enemigo'}). <a href="#" data-bd="disarm">Cancelar</a>` : 'Elige un campeón y haz clic en el mapa para colocarlo.'}</p></div>
      <div id="bd-info"></div></aside></div>${pinksPanel()}`;
}

export function initBoard() {
  root = document.getElementById('bdroot');
  if (!root) return;
  canvas = document.getElementById('bd'); ctx = canvas.getContext('2d');
  if (!mapImg) { mapImg = CROSS(`https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/map/map11.png`); }
  const ready = () => { buildTerrain(); refreshData(); draw(); sideUpdate(); brushPanel(); };
  if (mapImg.complete && mapImg.naturalWidth) ready(); else { mapImg.onload = ready; refreshData(); draw(); sideUpdate(); brushPanel(); }
  canvas.addEventListener('pointerdown', onDown); window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('dblclick', () => { if (B.route) { if (B.route.pts.length > 1) B.items.push({ t: 'route', pts: B.route.pts, c: B.color, w: B.size }); B.route = null; draw(); } });
  canvas.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (e.code === 'Space') { space = true; e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
    if (k === 'delete' || k === 'backspace') { if (B.sel) { snap(); B.items = B.items.filter((x) => x !== B.sel); B.sel = null; draw(); sideUpdate(); } return; }
    if (k === 'enter' && B.route) { if (B.route.pts.length > 1) { snap(); B.items.push({ t: 'route', pts: B.route.pts, c: B.color, w: B.size }); } B.route = null; draw(); return; }
    if (k === 'escape') { B.armed = null; B.route = null; draw(); return; }
    const t = { s: 'select', h: 'hand', p: 'pen', a: 'arrow', r: 'route', t: 'text', w: 'ward', d: 'danger', b: 'brush', e: 'erase' }[k];
    if (t && !e.ctrlKey) { B.tool = t; B.armed = null; root.querySelectorAll('.tb').forEach((b) => b.classList.toggle('on', b.dataset.bd === 'tool:' + t)); }
    if (k === 'f') { B.fog = !B.fog; draw(); }
  });
  canvas.addEventListener('keyup', (e) => { if (e.code === 'Space') space = false; });
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-bd]'); if (!t) return;
    const [a, v] = t.dataset.bd.split(':');
    if (a === 'tool') { B.tool = v; B.armed = null; root.querySelectorAll('.tb').forEach((b) => b.classList.toggle('on', b.dataset.bd === 'tool:' + v)); brushPanel(); }
    else if (a === 'side') { B.side = v; root.querySelectorAll('[data-bd^="side:"]').forEach((b) => b.classList.toggle('on', b.dataset.bd === 'side:' + v)); }
    else if (a === 'ward') { B.ward = v; B.tool = 'ward'; root.querySelectorAll('[data-bd^="ward:"]').forEach((b) => b.classList.toggle('on', b.dataset.bd === 'ward:' + v)); root.querySelectorAll('.tb').forEach((b) => b.classList.toggle('on', b.dataset.bd === 'tool:ward')); }
    else if (a === 'fog') { B.fog = !B.fog; t.classList.toggle('on', B.fog); draw(); }
    else if (a === 'undo') undo(); else if (a === 'redo') redo();
    else if (a === 'delsel') { if (B.sel) { snap(); B.items = B.items.filter((x) => x !== B.sel); B.sel = null; draw(); sideUpdate(); } }
    else if (a === 'clearDraw') { snap(); B.items = B.items.filter((x) => x.t === 'champ'); draw(); sideUpdate(); }
    else if (a === 'clearAll') { if (window.confirm('¿Vaciar el lienzo? Se borrarán campeones, wards y dibujos.')) { snap(); B.items = []; draw(); sideUpdate(); } }
    else if (a === 'export') exportPng();
    else if (a === 'role') { B.rolePick = v; B.q = ''; document.getElementById('bd-champs').innerHTML = champList(); root.querySelectorAll('[data-bd^="role:"]').forEach((b) => b.classList.toggle('on', b.dataset.bd === 'role:' + v)); }
    else if (a === 'champ') { B.armed = +v; B.tool = 'select'; document.getElementById('bd-champs').innerHTML = champList(); }
    else if (a === 'disarm') { e.preventDefault(); B.armed = null; document.getElementById('bd-champs').innerHTML = champList(); }
    else if (a === 'place') { const s = suggestions[+v]; if (s) { snap(); B.items.push({ t: 'ward', p: [s.x, s.y], kind: /Barón|Dragón/.test(s.zone) ? 'control' : 'stealth', side: 'ally' }); draw(); sideUpdate(); } }
    else if (a === 'brR') { B.brR = +v; B.tool = 'brush'; root.querySelectorAll('.tb').forEach((b) => b.classList.toggle('on', b.dataset.bd === 'tool:brush')); brushPanel(); }
    else if (a === 'sym') { B.sym = t.checked; }
    else if (a === 'brclear') { if (BR.length && window.confirm('¿Borrar todos los arbustos?')) { BR = []; saveBR(); draw(); sideUpdate(); brushPanel(); } }
    else if (a === 'brcopy') { navigator.clipboard.writeText(JSON.stringify(BR)).then(() => { t.textContent = '¡Copiado!'; setTimeout(brushPanel, 1200); }).catch(() => {}); }
    else if (a === 'brpaste') { navigator.clipboard.readText().then((tx) => { const j = JSON.parse(tx); if (Array.isArray(j) && j.every((b) => Array.isArray(b.p) && b.r > 0)) { BR = j; saveBR(); draw(); sideUpdate(); brushPanel(); } }).catch(() => {}); }
    else if (a === 'layer') { B.layers[v] = t.checked; draw(); }
    else if (a === 'pre') { B.filter.pre = t.checked; refreshData(); draw(); sideUpdate(); }
  });
  root.addEventListener('change', (e) => {
    const s = e.target.dataset && e.target.dataset.bdSel;
    if (s) { B.filter[s] = e.target.value; refreshData(); draw(); sideUpdate(); }
    if (e.target.id === 'bd-color') B.color = e.target.value;
    if (e.target.id === 'bd-size') B.size = +e.target.value;
  });
  root.addEventListener('input', (e) => {
    if (e.target.id === 'bd-size') B.size = +e.target.value;
    if (e.target.id === 'bd-q') { B.q = e.target.value; document.getElementById('bd-champs').innerHTML = champList(); }
  });
}
export { mean };

// ---------- pinks y visión ----------
const PINK_REF = { UTILITY: 1.3, JUNGLE: 0.8, TOP: 0.6, MIDDLE: 0.6, BOTTOM: 0.6 };
export function pinksPanel() {
  if (!S.T) return '';
  const rows = S.profiles.map((p, pi) => {
    const ls = S.T.players[pi].list;
    if (ls.length < 5) return '';
    const cw = mean(ls.map(({ p: q }) => q.cwards || 0)), per10 = mean(ls.map(({ m, p: q }) => ((q.cwards || 0) / m.mins) * 10)), vs = mean(ls.map(({ m, p: q }) => q.vis / m.mins));
    const ref = PINK_REF[p.role], r = per10 / ref;
    const st = r >= 1.1 ? ['good', 'Por encima'] : r >= 0.8 ? ['ok', 'En rango'] : ['bad', 'Compra pocos'];
    return `<tr><td class="ch"><div><b>${esc(p.gameName)}</b><small>${ROLE_NAME[p.role]} · ${ls.length} part.</small></div></td><td><b>${f1(cw, 1)}</b></td><td><b>${f1(per10, 2)}</b></td><td>${f1(ref, 1)}</td><td>${f1(vs, 2)}</td><td><span class="chip2 ${st[0]}">${st[1]}</span></td></tr>`;
  }).join('');
  return `<section class="panel"><header><h3>Pinks y visión</h3><span>Control wards compradas por jugador</span></header>
    <table class="tbl dense"><thead><tr><th>Jugador</th><th>Pinks por partida</th><th>Pinks cada 10 min</th><th>Referencia</th><th>Visión/min</th><th>Valoración</th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="dim">Hacen falta 5+ partidas por jugador.</td></tr>'}</tbody></table>
    <p class="hint">La referencia <b>no es un dato oficial de Riot</b>: es una pauta habitual de coaching (un support suele comprar ~1 pink por back; el resto, menos). La API de Riot no guarda dónde se colocan las wards, solo cuántas y cuándo: por eso el mapa calcula los sitios útiles a partir de dónde morís.</p></section>
    <section class="panel"><header><h3>Guía rápida de visión</h3><span>Cuándo y dónde wardear</span></header><div class="grid g3">
      <div><h4 class="sub-h">Antes de empezar</h4><ul class="mv-q"><li>Nivel 1: ward sigilosa en el río o en la entrada de jungla rival (según el lado), no en tu propia jungla.</li><li>El support/jungla colocan la primera ward en el arbusto que protege el primer dragón.</li><li>Antes de bajar a línea, mira si el jungla rival empieza en tu lado.</li></ul></div>
      <div><h4 class="sub-h">Antes de cada objetivo</h4><ul class="mv-q"><li>Visión profunda 60-90 s antes de que reaparezca dragón o barón (pauta habitual de coaching, no un valor oficial) y un pink en el acceso.</li><li>Limpiar las wards rivales antes de iniciar: si no, estáis peleando a ciegas.</li><li>Si no tenéis visión en la zona, ceded el objetivo y presionad torres.</li></ul></div>
      <div><h4 class="sub-h">Con ventaja</h4><ul class="mv-q"><li>Usad la ventaja para wardear la jungla rival en profundidad (nunca solo).</li><li>Pinks en los arbustos de las rutas de flanqueo rivales.</li><li>No os separéis sin visión: ahí se tiran las partidas ganadas.</li></ul></div></div></section>`;
}
