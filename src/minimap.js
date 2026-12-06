'use strict';
// Lee el minimapa de una grabación: cada pocos segundos busca los iconos de los 10 campeones (comparación de plantillas, sin IA),
// ajusta solo la correspondencia píxel↔mapa con las posiciones por minuto de Riot y guarda dónde estaba cada uno y cuándo se le veía.
// Funciona en una ventana oculta de Chromium (que ya sabe decodificar el vídeo). Todo es local: no se envía nada.
const fs = require('fs');
const path = require('path');
const { calibrate, toGame } = require('./minimapfit');

const STEP = 10;        // segundos entre fotogramas analizados
const KEEP = 0.8;       // puntuación mínima para dar por bueno un icono

// código que corre dentro de la página oculta
const PAGE = `(() => {
  const R = 270;                                  // el recuadro del minimapa se normaliza siempre a 270×270 (1080p)
  let V, can, ctx, icons = {}, tpl = {};
  window.mmOpen = (src) => new Promise((ok, no) => {
    V = document.createElement('video'); V.muted = true; V.preload = 'auto'; V.src = src;
    V.onloadedmetadata = async () => {
      if (!Number.isFinite(V.duration)) { V.currentTime = 1e7; await new Promise((r) => V.addEventListener('timeupdate', function f() { V.removeEventListener('timeupdate', f); r(); })); }
      can = document.createElement('canvas'); can.width = R; can.height = R; ctx = can.getContext('2d', { willReadFrequently: true });
      ok({ w: V.videoWidth, h: V.videoHeight, d: V.duration });
    };
    V.onerror = () => no('video');
  });
  const load = (b64) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'data:image/png;base64,' + b64; });
  const make = (img, D) => {
    const c = document.createElement('canvas'); c.width = D; c.height = D; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
    x.save(); x.beginPath(); x.arc(D / 2, D / 2, D / 2, 0, Math.PI * 2); x.clip();
    const cr = img.width * 0.08; x.drawImage(img, cr, cr, img.width - 2 * cr, img.height - 2 * cr, 0, 0, D, D); x.restore();
    const d = x.getImageData(0, 0, D, D).data, offs = [], v = [];
    for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) { const dx = i + 0.5 - D / 2, dy = j + 0.5 - D / 2; if (dx * dx + dy * dy <= (D / 2 - 0.5) ** 2) { const k = (j * D + i) * 4; offs.push([i, j]); v.push(d[k], d[k + 1], d[k + 2]); } }
    let m = 0; for (const q of v) m += q; m /= v.length;
    const z = new Float32Array(v.length); let n = 0; for (let k = 0; k < v.length; k++) { z[k] = v[k] - m; n += z[k] * z[k]; }
    return { D, offs, z, norm: Math.sqrt(n) };
  };
  window.mmIcons = async (map) => { for (const k of Object.keys(map)) { const im = await load(map[k]); if (im) { icons[k] = im; tpl[k] = { full: make(im, 20), half: make(im, 10) }; } } return Object.keys(tpl); };
  // correlación normalizada en una zona; devuelve los mejores sitios
  const scan = (d, W, T, x0, y0, x1, y1, th) => {
    const out = [], n = T.offs.length, o = T.offs.map(([i, j]) => (j * W + i) * 4), z = T.z;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const base = (y * W + x) * 4; let s = 0, s2 = 0, dot = 0;
      for (let k = 0; k < n; k++) { const q = base + o[k], a = d[q], b = d[q + 1], c = d[q + 2]; s += a + b + c; s2 += a * a + b * b + c * c; dot += a * z[3 * k] + b * z[3 * k + 1] + c * z[3 * k + 2]; }
      const m = s / (3 * n), vr = s2 - 3 * n * m * m; if (vr < 1) continue;
      const sc = dot / (T.norm * Math.sqrt(vr)); if (sc > th) out.push([sc, x, y]);
    }
    return out;
  };
  const halve = (d) => { const H = R / 2, o = new Uint8ClampedArray(H * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) for (let c = 0; c < 3; c++) { const i = ((2 * y) * R + 2 * x) * 4 + c; o[(y * H + x) * 4 + c] = (d[i] + d[i + 4] + d[i + R * 4] + d[i + R * 4 + 4]) >> 2; } return o; };
  window.mmFrame = (t, keys) => new Promise((ok) => {
    V.onseeked = () => {
      ctx.drawImage(V, V.videoWidth - R * (V.videoHeight / 1080), V.videoHeight - R * (V.videoHeight / 1080), R * (V.videoHeight / 1080), R * (V.videoHeight / 1080), 0, 0, R, R);
      const full = ctx.getImageData(0, 0, R, R).data, half = halve(full), res = [];
      for (const k of keys) {
        const T = tpl[k]; if (!T) { res.push(null); continue; }
        let peaks = scan(half, R / 2, T.half, 0, 0, R / 2 - T.half.D, R / 2 - T.half.D, 0.5).sort((a, b) => b[0] - a[0]);
        const cand = []; for (const p of peaks) { if (cand.every((q) => Math.hypot(q[1] - p[1], q[2] - p[2]) > 6)) cand.push(p); if (cand.length >= 3) break; }
        let best = null;
        for (const p of cand) {
          const x0 = Math.max(0, p[1] * 2 - 3), y0 = Math.max(0, p[2] * 2 - 3), x1 = Math.min(R - T.full.D, p[1] * 2 + 3), y1 = Math.min(R - T.full.D, p[2] * 2 + 3);
          for (const q of scan(full, R, T.full, x0, y0, x1, y1, 0)) if (!best || q[0] > best[0]) best = q;
        }
        res.push(best ? [+(best[1] + 10).toFixed(1), +(best[2] + 10).toFixed(1), +best[0].toFixed(3)] : null);
      }
      ok(res);
    };
    V.currentTime = t;
  });
})()`;

async function fetchIcons(champs, version, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const out = {};
  for (const c of champs) {
    const f = path.join(dir, `${c}.png`);
    if (!fs.existsSync(f)) {
      try {
        const res = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${c}.png`, { headers: { 'User-Agent': 'PremadeAnalytics/1.0 (personal project)' } });
        if (!res.ok) continue;
        fs.writeFileSync(f, Buffer.from(await res.arrayBuffer()));
      } catch { continue; }
      await new Promise((r) => setTimeout(r, 300));
    }
    out[c] = fs.readFileSync(f).toString('base64');
  }
  return out;
}

// opts: { BrowserWindow, file, champs: [ddragon id × 10 en orden de participante], version, frames: [[segundo Riot, pos]], durationSec, iconsDir, onProgress, cancelled }
async function analyze(opts) {
  const { BrowserWindow, file, champs, version, frames, durationSec, iconsDir, onProgress = () => {}, cancelled = () => false } = opts;
  if (!fs.existsSync(file)) return { ok: false, reason: 'No se encuentra el vídeo.' };
  const icons = await fetchIcons([...new Set(champs)], version, iconsDir);
  const w = new BrowserWindow({ show: false, width: 800, height: 600, webPreferences: { webSecurity: false, backgroundThrottling: false } });
  try {
    await w.loadURL('about:blank');
    const js = (s) => w.webContents.executeJavaScript(s);
    const src = 'file:///' + file.split(String.fromCharCode(92)).join('/');
    await js(PAGE);
    const meta = await js(`mmOpen(${JSON.stringify(src)})`);
    if (meta.h < 600) return { ok: false, reason: 'El vídeo es demasiado pequeño para leer el minimapa.' };
    const have = await js(`mmIcons(${JSON.stringify(icons)})`);
    if (have.length < 6) return { ok: false, reason: 'No se pudieron descargar los iconos de los campeones.' };
    const dur = Math.min(Number.isFinite(meta.d) ? meta.d : durationSec, durationSec || 1e9);
    const times = []; for (let t = 60; t < dur - 5; t += STEP) times.push(t);
    const samples = [];
    for (let i = 0; i < times.length; i++) {
      if (cancelled()) return { ok: false, reason: 'cancelado' };
      const dets = await js(`mmFrame(${times[i]}, ${JSON.stringify(champs)})`);
      samples.push({ t: times[i], dets });
      if (i % 4 === 0) onProgress(i / times.length);
    }
    const cal = calibrate(samples, frames);
    if (!cal.ok) return { ok: false, reason: 'No se pudo calibrar el minimapa de este vídeo (' + cal.reason + ').' };
    const out = [];
    for (const s of samples) {
      const t = Math.round(s.t - cal.offset);
      out.push([t, s.dets.map((d) => (d && d[2] >= KEEP ? [...toGame(cal, d[0], d[1]), Math.round(d[2] * 100)] : null))]);
    }
    return { ok: true, data: { v: 1, step: STEP, cal: { offset: cal.offset, inl: cal.inl, n: cal.n, scale: +(Math.abs(cal.ax) * 14820).toFixed(1) }, samples: out } };
  } catch (e) {
    return { ok: false, reason: 'Falló el análisis: ' + (e && e.message ? e.message : String(e)) };
  } finally { try { w.destroy(); } catch { /* ya cerrada */ } }
}

module.exports = { analyze, STEP };
