'use strict';
// Wrapped: baja el año completo de un jugador (la app normal solo guarda las partidas en grupo y las últimas de solo/dúo),
// lo lee de la caché y guarda o copia las imágenes.
const fs = require('fs');
const path = require('path');

const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const safe = (s) => String(s).replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 80) || 'imagen';
const yearStart = (y) => Math.floor(new Date(y, 0, 1).getTime() / 1000);
const manifest = (dir, puuid, year) => path.join(dir, `year${year}_${String(puuid).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24)}.json`);
const isMatchFile = (f) => /^[A-Z0-9]+_\d+\.json$/.test(f);

// todas las partidas guardadas del año en las que está ese jugador
function loadYear(dir, puuid, year) {
  const out = [];
  let files = [];
  try { files = fs.readdirSync(dir).filter(isMatchFile); } catch { /* sin caché todavía */ }
  for (const f of files) {
    const m = readJSON(path.join(dir, f), null);
    if (m && !m.skip && new Date(m.start).getFullYear() === year && (m.participants || []).some((p) => p.puuid === puuid)) out.push(m);
  }
  const man = readJSON(manifest(dir, puuid, year), null);
  const missing = man ? man.ids.filter((id) => !fs.existsSync(path.join(dir, id + '.json'))).length : null;
  return { matches: out, complete: missing === 0, missing, at: man ? man.at : 0 };
}

// pide la lista de partidas del año y descarga las que faltan
async function fetchYear({ client, slim, dir, puuid, year, progress, stopped }) {
  const ids = [];
  for (let start = 0; start < 5000; start += 100) {
    const page = (await client.matchIds(puuid, { start, count: 100, startTime: yearStart(year) })) || [];
    ids.push(...page);
    if (page.length < 100 || stopped()) break;
  }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(manifest(dir, puuid, year), JSON.stringify({ ids, at: Date.now() }));
  const todo = ids.filter((id) => !fs.existsSync(path.join(dir, id + '.json')));
  let done = 0;
  progress({ done, total: todo.length });
  for (const id of todo) {
    if (stopped()) return { ok: false, stopped: true };
    const raw = await client.match(id);
    fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify(raw ? slim(raw) || { skip: true } : { skip: true }));
    progress({ done: ++done, total: todo.length });
  }
  return { ok: true, total: todo.length };
}

const PNG = 'data:image/png;base64,';
const pngBuffer = (url) => (typeof url === 'string' && url.startsWith(PNG) ? Buffer.from(url.slice(PNG.length), 'base64') : null);

function saveImages(folder, images) {
  fs.mkdirSync(folder, { recursive: true });
  const files = [];
  for (const img of (images || []).slice(0, 20)) {
    const buf = pngBuffer(img && img.data);
    if (!buf) continue;
    const f = path.join(folder, safe(img.name) + '.png');
    fs.writeFileSync(f, buf);
    files.push(f);
  }
  return files;
}

function init({ app, ipcMain, shell, clipboard, nativeImage, send, loadConfig, RiotClient, slimMatch, cacheDir, coachDir }) {
  let job = null;
  ipcMain.handle('wrapped:load', (_e, { puuid, year }) => (cacheDir() && puuid ? loadYear(cacheDir(), String(puuid), +year) : { matches: [], complete: false, missing: null }));
  ipcMain.handle('wrapped:cancel', () => { if (job) job.stop = true; return true; });
  ipcMain.handle('wrapped:fetch', async (_e, { puuid, year }) => {
    if (job) return { ok: false, message: 'Ya hay una descarga en marcha.' };
    if (!cacheDir()) return { ok: false, message: 'Abre primero el equipo para cargar las partidas.' };
    const mine = { stop: false };
    job = mine;
    try {
      const client = new RiotClient(loadConfig());
      client.onWait = (ms) => send('wrapped-progress', { wait: Math.ceil(ms / 1000) });
      return await fetchYear({ client, slim: slimMatch, dir: cacheDir(), puuid: String(puuid), year: +year, progress: (p) => send('wrapped-progress', p), stopped: () => mine.stop });
    } catch (e) {
      return { ok: false, message: e.code === 'AUTH' ? 'La API key es inválida o ha caducado: pon una nueva en Ajustes.' : e.message };
    } finally { job = null; }
  });
  ipcMain.handle('wrapped:save', (_e, { images, year }) => {
    const folder = path.join(app.getPath('pictures'), 'Premade Analytics', `Wrapped ${+year}`);
    const files = saveImages(folder, images);
    if (files.length) shell.showItemInFolder(files[0]);
    return { ok: files.length > 0, folder, n: files.length };
  });
  ipcMain.handle('wrapped:copy', (_e, { data }) => {
    const buf = pngBuffer(data);
    if (buf) clipboard.writeImage(nativeImage.createFromBuffer(buf));
    return !!buf;
  });
  // la mascota va como data: para poder dibujarla en el lienzo y exportarlo
  ipcMain.handle('wrapped:coach', (_e, mood) => { try { return PNG + fs.readFileSync(path.join(coachDir, String(mood).replace(/[^a-z]/g, '') + '.png')).toString('base64'); } catch { return null; } });
}

module.exports = { init, loadYear, fetchYear, saveImages };
