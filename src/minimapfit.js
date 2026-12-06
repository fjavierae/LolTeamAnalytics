'use strict';
// Calibración automática del minimapa de una grabación.
// Entrada: iconos detectados en fotogramas del vídeo (píxeles del recuadro del minimapa, normalizado a 270×270) y las posiciones por minuto que da Riot.
// Salida: el desfase vídeo↔partida y la recta píxel↔mapa de cada eje. No hay que decir dónde está el minimapa ni cuánto mide.

const MAP = 14820; // lado del mapa en unidades de juego (aprox.)

// generador pseudoaleatorio fijo para que el ajuste dé siempre lo mismo con los mismos datos
function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

// posición de cada jugador a un segundo de partida, interpolando entre los minutos de Riot
function atTime(frames, t) {
  if (!frames.length || t < frames[0][0] - 30) return null;
  let i = 0;
  while (i < frames.length - 1 && frames[i + 1][0] <= t) i++;
  const a = frames[i], b = frames[Math.min(i + 1, frames.length - 1)];
  if (t > a[0] + 90) return null;
  const k = b[0] === a[0] ? 0 : Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  return a[1].map((p, j) => { const q = b[1][j]; return p && q ? [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k] : (p || q || null); });
}

// recta v = a·u + b robusta a falsos positivos: 2 puntos al azar, se cuentan los que encajan, y luego mínimos cuadrados con ellos
function ransac(pts, tol, rnd) {
  let best = null;
  if (pts.length < 6) return null;
  for (let it = 0; it < 1500; it++) {
    const p = pts[Math.floor(rnd() * pts.length)], q = pts[Math.floor(rnd() * pts.length)];
    if (Math.abs(p[0] - q[0]) < 3000) continue;
    const a = (q[1] - p[1]) / (q[0] - p[0]), b = p[1] - a * p[0];
    let inl = 0; for (const r of pts) if (Math.abs(r[1] - (a * r[0] + b)) < tol) inl++;
    if (!best || inl > best.inl) best = { a, b, inl };
  }
  if (!best) return null;
  const I = pts.filter((r) => Math.abs(r[1] - (best.a * r[0] + best.b)) < tol), n = I.length;
  if (n < 6) return null;
  const mu = I.reduce((s, r) => s + r[0], 0) / n, mv = I.reduce((s, r) => s + r[1], 0) / n;
  let s = 0, q = 0; for (const r of I) { s += (r[0] - mu) * (r[1] - mv); q += (r[0] - mu) ** 2; }
  if (!q) return null;
  const a = s / q;
  return { a, b: mv - a * mu, inl: n };
}

// samples: [{ t: segundo del vídeo, dets: [[px, py, puntuación] | null] × 10 }]   frames: [[segundo Riot, [[x,y]|null ×10]]]
function calibrate(samples, frames, opts = {}) {
  const minScore = opts.minScore || 0.8, tol = opts.tol || 12;
  const centre = opts.centre != null ? opts.centre : 15, offsets = opts.offsets || [-10, -5, 0, 5, 10, 15, 20, 25, 30, 35, 40];
  let best = null;
  for (const dx of offsets) {
    const o = centre + (dx - 15);
    const X = [], Y = [];
    for (const s of samples) {
      const exp = atTime(frames, s.t - o);
      if (!exp) continue;
      s.dets.forEach((d, i) => { if (d && d[2] >= minScore && exp[i]) { X.push([exp[i][0], d[0]]); Y.push([exp[i][1], d[1]]); } });
    }
    if (X.length > 260) { const k = X.length / 260, ix = Array.from({ length: 260 }, (_, j) => Math.floor(j * k)); const X2 = ix.map((j) => X[j]), Y2 = ix.map((j) => Y[j]); X.length = 0; Y.length = 0; X.push(...X2); Y.push(...Y2); } // pocos puntos bastan y el ajuste es mucho más rápido
    const fx = ransac(X, tol, lcg(7)), fy = ransac(Y, tol, lcg(11));
    if (!fx || !fy) continue;
    // el mapa es cuadrado: una sola escala para los dos ejes (el eje vertical crece hacia abajo), y solo se ajustan los desplazamientos
    const s = (Math.abs(fx.a) * fx.inl + Math.abs(fy.a) * fy.inl) / (fx.inl + fy.inl);
    const med = (arr) => { const v = arr.slice().sort((p, q) => p - q); return v[v.length >> 1]; };
    const bx = med(X.filter((r) => Math.abs(r[1] - (fx.a * r[0] + fx.b)) < tol).map((r) => r[1] - s * r[0]));
    const by = med(Y.filter((r) => Math.abs(r[1] - (fy.a * r[0] + fy.b)) < tol).map((r) => r[1] + s * r[0]));
    const fit = (arr, a, b) => arr.filter((r) => Math.abs(r[1] - (a * r[0] + b)) < tol).length;
    const inl = Math.min(fit(X, s, bx), fit(Y, -s, by));
    if (!best || inl > best.inl) best = { offset: o, ax: s, bx, ay: -s, by, inl, n: X.length };
  }
  if (!best) return { ok: false, reason: 'pocas detecciones para ajustar' };
  const scaleOk = Math.abs(best.ax) * MAP > 180 && Math.abs(best.ax) * MAP < 300 && Math.abs(best.ay) * MAP > 180 && Math.abs(best.ay) * MAP < 300;
  if (best.inl < 10 || !scaleOk) return { ok: false, reason: 'el ajuste no es fiable', ...best };
  return { ok: true, ...best };
}

const toGame = (cal, px, py) => [Math.round((px - cal.bx) / cal.ax), Math.round((py - cal.by) / cal.ay)];

module.exports = { calibrate, toGame, atTime, MAP };
