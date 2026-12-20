'use strict';
const { app, BrowserWindow, ipcMain, shell, Menu, desktopCapturer, protocol, dialog, clipboard, nativeImage, net } = require('electron');
const RECMAIN = require('./src/recmain');
const { nextSnapshots } = require('./src/lphist');
const { seat } = require('./src/lineup');
if (process.env.LTA_FAKEMIC) { app.commandLine.appendSwitch('use-fake-device-for-media-stream'); app.commandLine.appendSwitch('use-fake-ui-for-media-stream'); } // pruebas: micrófono falso que emite pitidos
RECMAIN.registerScheme(protocol); // debe hacerse antes de que la app esté lista
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { RiotClient, RiotError, slimMatch, slimTimeline } = require('./src/riot');

const DEFAULT_CONFIG = {
  apiKey: process.env.RIOT_API_KEY || '', // se guarda en Ajustes (config.json en tu equipo)
  platform: 'euw1',
  maxShared: 1000,      // partidas compartidas máximas a descargar
  maxHistory: 1000,     // partidas del historial de Riot a revisar por jugador (máx. 1000)
  individual: 100,      // partidas ranked solo recientes por jugador (máx. 100)
  bench: [],            // suplentes: { gameName, tagLine }
  lineup: [],           // por puesto, «nombre#tag» del suplente que juega hoy (vacío = titular)
  players: [
    { role: 'TOP', gameName: 'AhogandoPenas', tagLine: 'TOP' },
    { role: 'JUNGLE', gameName: 'ReportaMiVida', tagLine: 'Solo' },
    { role: 'MIDDLE', gameName: 'Thairy', tagLine: 'EUW' },
    { role: 'UTILITY', gameName: 'Ondoo89', tagLine: 'EUW' },
    { role: 'BOTTOM', gameName: 'TURUTA GALÁCTICA', tagLine: 'EUW' },
  ],
};

let win;
let lastNs = null;
const udata = () => app.getPath('userData');
const cfgFile = () => path.join(udata(), 'config.json');

function readJSON(f, fb) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fb; } }
// Clave incluida en el programa (solo en las versiones que se reparten entre amigos). La clave que el usuario guarde en Ajustes tiene prioridad.
let EMBEDDED = '';
try { EMBEDDED = String(require('./src/embedded.json').apiKey || ''); } catch { EMBEDDED = ''; }
function loadConfig() {
  const c = { ...DEFAULT_CONFIG, ...readJSON(cfgFile(), {}) };
  if (!c.autoV) { // primera vez con esta versión: grabar la partida y leer el champ select pasan a ser automáticos (se pueden desactivar en Ajustes)
    c.autoV = 1; c.recEnabled = true; c.lcuEnabled = true;
    try { saveConfig(c); } catch { /* sin permisos: se aplicará en memoria */ }
  }
  if (!c.apiKey && EMBEDDED) { c.apiKey = EMBEDDED; c.embeddedKey = true; }
  return c;
}
function saveConfig(c) {
  const out = { ...c }; delete out.embeddedKey;
  if (EMBEDDED && out.apiKey === EMBEDDED) out.apiKey = ''; // la clave incluida no se copia al archivo del usuario
  fs.mkdirSync(udata(), { recursive: true }); fs.writeFileSync(cfgFile(), JSON.stringify(out, null, 2));
}

// solo páginas web: shell.openExternal también abriría archivos y otros protocolos del sistema
const openWeb = (url) => (/^https?:\/\//i.test(String(url)) ? shell.openExternal(url) : null);

function createWindow() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: +(process.env.LTA_W || 1520), height: +(process.env.LTA_H || 950), minWidth: 1180, minHeight: 740,
    backgroundColor: '#05080f',
    title: 'Premade Analytics',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#070b14', symbolColor: '#c8aa6e', height: 40 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  // El reproductor de YouTube exige saber qué aplicación lo incrusta (una página local no manda Referer y da «error 153»)
  win.webContents.session.webRequest.onBeforeSendHeaders({ urls: ['https://www.youtube-nocookie.com/*'] }, (d, done) => {
    done({ requestHeaders: { ...d.requestHeaders, Referer: 'https://com.premade.analytics/' } });
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // el zoom se guarda por ruta en el perfil de Chromium: si alguna vez quedó pequeño (pruebas, Ctrl+rueda), vuelve a 100 % al abrir
  if (!process.env.LTA_ZOOM) win.webContents.on('did-finish-load', () => { try { if (win.webContents.getZoomFactor() !== 1) win.webContents.setZoomFactor(1); } catch { /* sin ventana */ } });
  win.webContents.setWindowOpenHandler(({ url }) => { openWeb(url); return { action: 'deny' }; });
  // se bloquea cualquier navegación excepto recargar la propia página (los cambios de posición/alineación recargan la app)
  win.webContents.on('will-navigate', (e, url) => { if (url !== win.webContents.getURL()) e.preventDefault(); });
}

// ---------- Data Dragon ----------
async function loadDDragon() {
  const dir = udata();
  fs.mkdirSync(dir, { recursive: true });
  try {
    const versions = await (await fetch('https://ddragon.leagueoflegends.com/api/versions.json')).json();
    const version = versions[0];
    const f = path.join(dir, `ddragon7-${version}.json`);
    let data = readJSON(f, null);
    if (!data) {
      const j = await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/es_ES/champion.json`)).json();
      const en = await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`)).json();
      const runesJ = await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/es_ES/runesReforged.json`)).json();
      const itemJ = await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/es_ES/item.json`)).json();
      const runesEn = await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/runesReforged.json`)).json();
      const itemEn = await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/item.json`)).json();
      data = { version, champions: {}, runes: {}, items: {}, runeEn: {}, itemEn: {} };
      for (const tree of runesEn) { data.runeEn[tree.name] = tree.id; for (const slot of tree.slots) for (const r of slot.runes) data.runeEn[r.name] = r.id; }
      for (const [id, it] of Object.entries(itemEn.data)) data.itemEn[it.name] = id;
      for (const tree of runesJ) { data.runes[tree.id] = { name: tree.name, icon: tree.icon }; for (const slot of tree.slots) for (const r of slot.runes) data.runes[r.id] = { name: r.name, icon: r.icon, tree: tree.id, desc: String(r.shortDesc || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() }; }
      for (const [id, it] of Object.entries(itemJ.data)) data.items[id] = { name: it.name };
      for (const c of Object.values(j.data)) data.champions[c.key] = { key: +c.key, id: c.id, name: c.name, nameEn: en.data[c.id]?.name || c.name, title: c.title, tags: c.tags, diff: c.info?.difficulty || 0, stats: { attackrange: c.stats?.attackrange, attackspeed: c.stats?.attackspeed, movespeed: c.stats?.movespeed, attackdamage: c.stats?.attackdamage } };
      fs.writeFileSync(f, JSON.stringify(data));
    }
    return data;
  } catch (e) {
    const cached = fs.readdirSync(dir).filter((x) => /^ddragon[456]-/.test(x)).sort().pop();
    if (cached) return readJSON(path.join(dir, cached), null);
    throw e;
  }
}

// ---------- Carga del equipo ----------
const send = (ch, payload) => { if (win && !win.isDestroyed()) win.webContents.send(ch, payload); };

// Carga del equipo: perfiles + historial profundo (hasta maxHistory partidas por jugador, con paginación incremental).
// Devuelve al instante lo que haya en caché y sigue descargando el resto en segundo plano.
let syncToken = 0;
const matchNum = (id) => +String(id).split('_')[1];

async function loadTeam({ force } = {}) {
  const cfg = loadConfig();
  const client = new RiotClient(cfg);
  client.onWait = (ms) => send('progress', { msg: `Límite de la API: esperando ${Math.ceil(ms / 1000)} s…`, wait: true });
  const progress = (msg, pct) => send('progress', { msg, pct });
  const token = ++syncToken; // una sola sincronización activa

  progress('Localizando invocadores…', 2);
  const profiles = [];
  // titulares y suplentes: se descargan todos; un suplente mal escrito no impide cargar el equipo
  const errors = [], everyone = [...cfg.players, ...(cfg.bench || []).map((p) => ({ ...p, bench: true }))];
  for (const p of everyone) {
    const acc = await client.account(p.gameName, p.tagLine);
    if (!acc && p.bench) { errors.push(`No existe el suplente ${p.gameName}#${p.tagLine}`); continue; }
    if (!acc) throw new RiotError('NOTFOUND', `No existe ${p.gameName}#${p.tagLine}`, 404);
    profiles.push({ ...p, puuid: acc.puuid, gameName: acc.gameName || p.gameName, tagLine: acc.tagLine || p.tagLine });
  }
  const ns = crypto.createHash('sha1').update(profiles[0].puuid).digest('hex').slice(0, 10);
  lastNs = ns;
  const cdir = path.join(udata(), 'cache', ns);
  fs.mkdirSync(cdir, { recursive: true });

  progress('Leyendo perfiles, rangos y maestrías…', 6);
  for (const p of profiles) {
    const [sum, lg, mas] = await Promise.all([client.summoner(p.puuid), client.leagues(p.puuid), client.mastery(p.puuid, 10)]);
    p.level = sum?.summonerLevel || 0;
    p.iconId = sum?.profileIconId || 29;
    p.ranks = (lg || []).map((e) => ({ queue: e.queueType, tier: e.tier, rank: e.rank, lp: e.leaguePoints, wins: e.wins, losses: e.losses }));
    p.mastery = (mas || []).map((m) => ({ championId: m.championId, level: m.championLevel, points: m.championPoints }));
  }
  // fotos del rango (solo se añade una cuando algo cambia) para dibujar la evolución de LP
  try {
    const lpFile = path.join(cdir, 'lphist.json'), lp = readJSON(lpFile, {});
    for (const p of profiles) { if (p.ranks.length) lp[p.puuid] = nextSnapshots(lp[p.puuid], p.ranks); p.lpHist = lp[p.puuid] || []; }
    fs.writeFileSync(lpFile, JSON.stringify(lp));
  } catch { /* sin historial de LP no pasa nada */ }

  // Identificadores de partidas: paginación hasta maxHistory; si ya hay índice en caché solo se piden las páginas nuevas
  const MAXH = Math.min(cfg.maxHistory || 1000, 1000);
  const idsFile = path.join(cdir, 'ids.json');
  const idCache = force ? {} : readJSON(idsFile, {});
  const lists = [];
  for (let k = 0; k < profiles.length; k++) {
    const p = profiles[k];
    progress(`Buscando historial de ${p.gameName}…`, 8 + Math.round((k / profiles.length) * 8));
    const cachedAll = (idCache[p.puuid] && idCache[p.puuid].all) || [];
    const known = new Set(cachedAll);
    let all = [], start = 0, allKnown = false;
    while (start < MAXH) {
      const page = (await client.matchIds(p.puuid, { start, count: 100 })) || [];
      all.push(...page);
      if (page.length < 100) break;
      if (known.size && page.every((id) => known.has(id))) { allKnown = true; break; }
      start += 100;
    }
    if (allKnown) { const seen = new Set(all); for (const id of cachedAll) if (!seen.has(id)) all.push(id); }
    all = all.slice(0, MAXH);
    const nInd = Math.min(100, cfg.individual);
    // Solo Q y también normales (reclutamiento 400 y a ciegas 430): sus estadísticas cuentan para los campeones
    const solo = [...((await client.matchIds(p.puuid, { queue: 420, count: nInd })) || []), ...((await client.matchIds(p.puuid, { queue: 400, count: nInd })) || []), ...((await client.matchIds(p.puuid, { queue: 430, count: nInd })) || [])];
    lists.push({ all, solo });
    idCache[p.puuid] = { all, at: Date.now() };
  }
  fs.writeFileSync(idsFile, JSON.stringify(idCache));

  // Partidas a analizar: las compartidas (2+ del equipo) y las de Solo Q individuales, de más reciente a más antigua
  const seen = new Map();
  lists.forEach((l) => l.all.forEach((id) => seen.set(id, (seen.get(id) || 0) + 1)));
  const shared = [...seen.entries()].filter(([, n]) => n >= 2).map(([id]) => id).sort((a, b) => matchNum(b) - matchNum(a)).slice(0, cfg.maxShared);
  const wanted = [...new Set([...shared, ...lists.flatMap((l) => l.solo)])].sort((a, b) => matchNum(b) - matchNum(a));

  // Lo que ya está en caché se devuelve al instante
  const matches = [], toFetch = [];
  for (const id of wanted) {
    const m = force ? null : readJSON(path.join(cdir, `${id}.json`), null);
    if (m) { if (!m.skip) matches.push(m); } else toFetch.push(id);
  }

  const fetchOne = async (id) => {
    const f = path.join(cdir, `${id}.json`);
    try {
      const raw = await client.match(id);
      const m = raw ? slimMatch(raw) : { skip: true };
      fs.writeFileSync(f, JSON.stringify(m));
      return m && !m.skip ? m : null;
    } catch (e) { if (e.code === 'AUTH') throw e; return null; }
  };

  // Si hay poco en caché, se descargan primero unas cuantas para que la app tenga algo que enseñar
  const FIRST = 40;
  let rest = toFetch;
  if (matches.length < FIRST && toFetch.length) {
    const first = toFetch.slice(0, FIRST - matches.length);
    rest = toFetch.slice(first.length);
    let n = 0;
    for (const id of first) {
      const m = await fetchOne(id);
      if (m) matches.push(m);
      n++;
      if (n % 3 === 0 || n === first.length) progress(`Descargando primeras partidas… ${n}/${first.length}`, 20 + Math.round((n / first.length) * 75));
    }
  }
  matches.sort((a, b) => b.start - a.start);

  // El resto se sincroniza en segundo plano y se envía a trozos
  client.onWait = () => {}; // en segundo plano no se muestra la pantalla de carga
  if (rest.length) {
    setTimeout(async () => {
      let done = 0, chunk = [];
      try {
        for (const id of rest) {
          if (token !== syncToken) return; // otra sincronización ha tomado el relevo
          const m = await fetchOne(id);
          if (m) chunk.push(m);
          done++;
          if (chunk.length >= 12 || done === rest.length) { send('sync', { matches: chunk, done, total: rest.length }); chunk = []; }
          else if (done % 5 === 0) send('sync', { matches: [], done, total: rest.length });
        }
        send('sync-done', { ok: true });
      } catch (e) { send('sync-done', { ok: false, error: e.code || 'ERR' }); }
    }, 600);
  }
  // los cinco que juegan hoy (la alineación se elige en la app); «roster» son todos, con su banquillo
  const starters = profiles.filter((p) => !p.bench), bench = profiles.filter((p) => p.bench);
  return { profiles: seat(starters, bench, cfg.lineup), roster: profiles, matches, fetchedAt: Date.now(), errors, platform: cfg.platform, sync: { total: rest.length, history: MAXH } };
}

ipcMain.handle('config:get', () => { const c = loadConfig(); return { ...c, apiKey: c.embeddedKey ? '' : c.apiKey, apiKeyMasked: c.apiKey ? c.apiKey.slice(0, 8) + '…' + c.apiKey.slice(-4) : '' }; });
ipcMain.handle('config:set', (_e, patch) => {
  const c = { ...loadConfig(), ...patch };
  try { saveConfig(c); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  // se vuelve a leer del disco: si no coincide, el archivo no se está guardando de verdad
  const back = readJSON(cfgFile(), null);
  if (patch.players && !(back && JSON.stringify(back.players) === JSON.stringify(patch.players))) return { ok: false, error: 'No se pudo escribir ' + cfgFile() };
  return { ok: true };
});
ipcMain.handle('ddragon', () => loadDDragon());
ipcMain.handle('team:load', async (_e, opts) => {
  if (process.env.LTA_DEMO) return { ok: false, code: 'AUTH', message: 'demo' };
  try { return { ok: true, data: await loadTeam(opts) }; }
  catch (e) { return { ok: false, code: e.code || 'ERR', message: e.message }; }
});
// Datos de UNA partida para repasarla en el mapa: posiciones cada minuto, wards (sin posición: Riot no la da) y torres; se guarda en disco
// copia al portapapeles lo que se ve en un rectángulo de la ventana (la pizarra del repaso, para pegarla en Discord)
ipcMain.handle('shot:copy', async (e, r) => {
  const z = e.sender.getZoomFactor(), n = (v) => Math.round((Number(v) || 0) * z);
  const rect = { x: Math.max(0, n(r && r.x)), y: Math.max(0, n(r && r.y)), width: n(r && r.width), height: n(r && r.height) };
  if (rect.width < 10 || rect.height < 10) return { ok: false };
  try { clipboard.writeImage(await e.sender.capturePage(rect)); return { ok: true }; } catch { return { ok: false }; }
});
ipcMain.handle('timeline:pos', (_e, { id }) => loadPos(id));
async function loadPos(id) {
  if (!lastNs || !/^[A-Z0-9_]+$/i.test(String(id))) return { ok: false, message: 'sin datos' };
  const f = path.join(udata(), 'cache', lastNs, id + '.pos2.json');
  const c = readJSON(f, null);
  if (c && c.frames) return { ok: true, data: c };
  try {
    const raw = await new RiotClient(loadConfig()).timeline(id);
    const fr = raw && raw.info && raw.info.frames;
    if (!fr || !fr.length) return { ok: false, message: 'Esta partida no tiene línea de tiempo.' };
    const frames = [], wards = [], towers = [];
    for (const x of fr) {
      const pf = x.participantFrames || {}, pos = [];
      for (let i = 1; i <= 10; i++) { const p = (pf[i] || pf[String(i)] || {}).position; pos.push(p ? [Math.round(p.x), Math.round(p.y)] : null); }
      frames.push([Math.round(x.timestamp / 1000), pos]);
      for (const e of x.events || []) {
        const ts = Math.round(e.timestamp / 1000);
        if (e.type === 'WARD_PLACED') wards.push([ts, e.creatorId || 0, e.wardType || '']);
        else if (e.type === 'BUILDING_KILL' && e.buildingType === 'TOWER_BUILDING' && e.position) towers.push([ts, e.teamId, e.position.x, e.position.y]);
      }
    }
    const data = { frames, wards, towers };
    fs.writeFileSync(f, JSON.stringify(data));
    return { ok: true, data };
  } catch (e) { return { ok: false, message: e.message || 'No se pudo descargar la partida.' }; }
}

// ---- Vídeos de un matchup (src/ytsearch.js): se guardan dos semanas para no repetir la búsqueda ----
const { searchMatchup } = require('./src/ytsearch');
ipcMain.handle('yt:matchup', async (_e, a, b) => {
  const names = [a, b].map((x) => String(x || '').slice(0, 30).replace(/[^\p{L}\p{N} '.&]/gu, ''));
  if (names.some((x) => !x)) return { ok: false };
  const f = path.join(udata(), 'ytmatchups3.json'), cache = readJSON(f, {}), k = names.join(' vs ');
  if (cache[k] && Date.now() - cache[k].at < 14 * 86400e3) return { ok: true, data: cache[k].list };
  try {
    const list = await searchMatchup(...names, (url, o) => net.fetch(url, o));
    if (!list.partial) { const now = readJSON(f, {}); now[k] = { at: Date.now(), list }; fs.mkdirSync(udata(), { recursive: true }); fs.writeFileSync(f, JSON.stringify(now)); }
    return { ok: true, data: list };
  } catch (e) { return cache[k] ? { ok: true, data: cache[k].list } : { ok: false, message: e.message }; }
});

// ---- Wrapped: el año completo de un jugador y las láminas para subir a historias ----
require('./src/wrappedmain').init({
  app, ipcMain, shell, clipboard, nativeImage, send: (ch, p) => send(ch, p), loadConfig, RiotClient, slimMatch,
  cacheDir: () => (lastNs ? path.join(udata(), 'cache', lastNs) : null), coachDir: path.join(__dirname, 'renderer', 'assets', 'coach'),
});

// ---- Minimapa de las grabaciones: dónde estaba cada uno y a quién se veía, leído del vídeo (src/minimap.js) ----
const MINIMAP = require('./src/minimap');
const mmFile = (matchId) => path.join(udata(), 'minimap', String(matchId).replace(/[^A-Za-z0-9_]/g, '') + '.json');
let mmBusy = null; // { recId, cancel }
ipcMain.handle('minimap:get', (_e, { matchId }) => (matchId ? readJSON(mmFile(matchId), null) : null));
ipcMain.handle('minimap:status', () => ({ busy: mmBusy ? mmBusy.recId : null }));
ipcMain.handle('minimap:cancel', () => { if (mmBusy) mmBusy.cancel = true; return true; });
ipcMain.handle('minimap:run', async (_e, { recId }) => {
  if (mmBusy) return { ok: false, message: 'Ya se está analizando otra grabación.' };
  if (!lastNs) return { ok: false, message: 'Abre primero el equipo para cargar las partidas.' };
  const rec = readJSON(path.join(udata(), 'recordings.json'), []).find((r) => r.id === recId);
  if (!rec || !rec.matchId) return { ok: false, message: 'Esta grabación no está enlazada a una partida.' };
  if (!fs.existsSync(rec.file)) return { ok: false, message: 'No se encuentra el vídeo.' };
  const m = readJSON(path.join(udata(), 'cache', lastNs, rec.matchId + '.json'), null);
  if (!m || !m.participants || m.participants.length !== 10) return { ok: false, message: 'Faltan los datos de la partida.' };
  const job = { recId, cancel: false };
  mmBusy = job;
  try {
    const pos = await loadPos(rec.matchId);
    if (!pos.ok) return { ok: false, message: pos.message };
    const dd = await loadDDragon();
    send('minimap-progress', { recId, p: 0 });
    const r = await MINIMAP.analyze({ BrowserWindow, file: rec.file, champs: m.participants.map((p) => p.champ), version: dd.version, frames: pos.data.frames, durationSec: rec.durationSec, iconsDir: path.join(udata(), 'minimap', 'icons'), onProgress: (p) => send('minimap-progress', { recId, p }), cancelled: () => job.cancel });
    if (!r.ok) return { ok: false, message: r.reason };
    fs.mkdirSync(path.dirname(mmFile(rec.matchId)), { recursive: true });
    fs.writeFileSync(mmFile(rec.matchId), JSON.stringify(r.data));
    return { ok: true, data: r.data };
  } finally { mmBusy = null; send('minimap-progress', { recId, p: 1, done: true }); }
});
// Timelines (throws, fase de líneas, muertes...) — en segundo plano, con caché en disco
ipcMain.handle('timelines:load', async (_e, { ids }) => {
  if (!lastNs) return { ok: false, message: 'sin datos' };
  const cfg = loadConfig();
  const client = new RiotClient(cfg);
  client.onWait = () => {};
  const cdir = path.join(udata(), 'cache', lastNs);
  let chunk = {};
  let done = 0, inChunk = 0;
  for (const id of ids) {
    const f = path.join(cdir, id + '.tl.json');
    let t = readJSON(f, null);
    if (!t || (!t.skip && (t.v || 1) < 2)) {
      try { const raw = await client.timeline(id); t = raw ? slimTimeline(raw) : null; t = t || { skip: true }; fs.writeFileSync(f, JSON.stringify(t)); }
      catch (e) { if (e.code === 'AUTH') break; t = null; } // un fallo transitorio no se guarda: se reintenta la próxima vez
    }
    if (t && !t.skip) { chunk[id] = t; inChunk++; }
    done++;
    if (inChunk >= 20) { send('tl-chunk', { data: chunk }); chunk = {}; inChunk = 0; }
    if (done % 2 === 0 || done === ids.length) send('tl-progress', { done, total: ids.length });
  }
  if (inChunk) send('tl-chunk', { data: chunk });
  return { ok: true, data: {} };
});

// ---- Leaguepedia: las consultas van una detrás de otra y con reintentos (un fallo a mitad no debe dejar datos incompletos) ----
let lpChain = Promise.resolve();
const lpExclusive = (fn) => { const run = lpChain.then(fn, fn); lpChain = run.catch(() => {}); return run; };
async function lpPage(qs) {
  for (let a = 1; a <= 6; a++) {
    try {
      const res = await fetch('https://lol.fandom.com/api.php?' + qs, { headers: { 'User-Agent': 'PremadeAnalytics/1.0 (personal project)' } });
      if (res.ok) { const j = await res.json(); if (!j.error) return (j.cargoquery || []).map((r) => r.title); }
    } catch { /* se reintenta */ }
    await new Promise((ok) => setTimeout(ok, Math.min(120, 30 * a) * 1000)); // límite de peticiones: esperas largas (30, 60, 90, 120 s…)
  }
  throw new Error('Leaguepedia no responde (límite de peticiones); inténtalo más tarde');
}
// Meta profesional (Leaguepedia, API pública Cargo): picks, bans y resultados recientes de ligas mayores
ipcMain.handle('meta:load', () => lpExclusive(async () => {
  const f = path.join(udata(), 'meta.json');
  const cached = readJSON(f, null);
  if (cached && cached.ver === 2 && Date.now() - cached.at < 12 * 3600e3) return { ok: true, data: cached };
  try {
    const since = new Date(Date.now() - 365 * 86400e3).toISOString().slice(0, 10);
    const lg = ['LEC', 'LCK', 'LPL', 'LCS', 'LTA', 'Worlds', 'MSI'].map((l) => `Tournament LIKE '%${l}%'`).join(' OR ');
    const where = `DateTime_UTC > '${since}' AND (${lg}) AND Tournament NOT LIKE '%Challengers%' AND Tournament NOT LIKE '%Academy%' AND Tournament NOT LIKE '%Rising%' AND Tournament NOT LIKE '%Promotion%' AND Tournament NOT LIKE '%Qualifier%'`;
    const games = [];
    for (let offset = 0; offset < 4000; offset += 500) {
      const qs = new URLSearchParams({ action: 'cargoquery', format: 'json', limit: '500', offset: String(offset), tables: 'ScoreboardGames',
        fields: 'Tournament,DateTime_UTC,Team1,Team2,Team1Picks,Team2Picks,Team1Bans,Team2Bans,WinTeam,Patch', where, order_by: 'DateTime_UTC DESC' });
      const rows = await lpPage(qs);
      for (const r of rows) {
        if (!r.Team1Picks || !r.Team2Picks) continue;
        games.push({ t: r.Tournament, d: r['DateTime UTC'], p: r.Patch, w: r.WinTeam === r.Team1 ? 1 : 2,
          p1: r.Team1Picks.split(','), p2: r.Team2Picks.split(','), b1: (r.Team1Bans || '').split(',').filter(Boolean), b2: (r.Team2Bans || '').split(',').filter(Boolean) });
      }
      if (rows.length < 500) break;
      await new Promise((r) => setTimeout(r, 1200));
    }
    const data = { at: Date.now(), ver: 2, since, games };
    fs.writeFileSync(f, JSON.stringify(data));
    return { ok: true, data };
  } catch (e) {
    if (cached) return { ok: true, data: cached, stale: true };
    return { ok: false, message: e.message };
  }
}));

ipcMain.handle('open', (_e, url) => openWeb(url));
// ---- builds de partidas profesionales (Leaguepedia, CC BY-SA 3.0): runas, hechizos y objetos por campeón y posición ----
// Leaguepedia limita las peticiones (hay que esperar ~25 s cada 2-3 páginas), así que: solo los últimos 6 meses, descarga reanudable
// (se guarda lo ya bajado) y, una vez completa, actualización diaria incremental (solo las partidas nuevas).
// fila: [GameId, Team, Role, Champion, Win, Keystone, Tree1, Tree2, Runes, Spells, Items, DateTime]
const BUILD_FIELDS = 'SP.GameId=GameId,SP.Team=Team,SP.Role=Role,SP.Champion=Champion,SP.PlayerWin=Win,SP.KeystoneRune=Keystone,SP.PrimaryTree=Tree1,SP.SecondaryTree=Tree2,SP.Runes=Runes,SP.SummonerSpells=Spells,SP.Items=Items,SG.DateTime_UTC=DT';
const bRow = (r) => [r.GameId, r.Team, r.Role, r.Champion, r.Win === 'Yes' ? 1 : 0, r.Keystone || '', r.Tree1 || '', r.Tree2 || '', r.Runes || '', r.Spells || '', r.Items || '', r.DT || ''];
const bWhere = (afterDt, since) => {
  const lg = ['LEC', 'LCK', 'LPL', 'LCS', 'LTA', 'Worlds', 'MSI'].map((l) => `SG.Tournament LIKE '%${l}%'`).join(' OR ');
  return `SG.DateTime_UTC > '${afterDt || since}' AND (${lg}) AND SG.Tournament NOT LIKE '%Challengers%' AND SG.Tournament NOT LIKE '%Academy%' AND SG.Tournament NOT LIKE '%Rising%' AND SG.Tournament NOT LIKE '%Promotion%' AND SG.Tournament NOT LIKE '%Qualifier%'`;
};
ipcMain.handle('builds:load', () => lpExclusive(async () => {
  const f = path.join(udata(), 'builds.json');
  let c = readJSON(f, null);
  if (c && c.ver !== 2) c = null;
  if (c && c.complete && Date.now() - c.at < 24 * 3600e3) return { ok: true, data: c };
  const since = c && c.since ? c.since : new Date(Date.now() - 180 * 86400e3).toISOString().slice(0, 10);
  const incremental = !!(c && c.complete);
  const keyOf = (r) => `${r[0]}|${r[1]}|${r[2]}`;
  let rows = c ? c.rows : [];
  const seen = new Set(rows.map(keyOf));
  let offset = incremental ? 0 : (c ? c.offset || 0 : 0);
  const afterDt = incremental ? c.lastDt : '';
  const save = (complete) => {
    const lastDt = rows.reduce((m, r) => (r[11] > m ? r[11] : m), '');
    const data = { at: Date.now(), ver: 2, since: new Date(Date.now() - 180 * 86400e3).toISOString().slice(0, 10), complete, offset, lastDt, rows };
    fs.writeFileSync(f, JSON.stringify(data));
    return data;
  };
  try {
    for (; offset < 40000;) {
      const qs = new URLSearchParams({ action: 'cargoquery', format: 'json', limit: '500', offset: String(offset), tables: 'ScoreboardGames=SG,ScoreboardPlayers=SP', join_on: 'SG.GameId=SP.GameId', fields: BUILD_FIELDS, where: bWhere(afterDt, since), order_by: 'SG.DateTime_UTC DESC,SP.GameId,SP.Team,SP.Role' });
      const part = await lpPage(qs);
      const fresh = [];
      for (const r of part) if (r.Champion && r.Role) { const row = bRow(r); if (!seen.has(keyOf(row))) { seen.add(keyOf(row)); fresh.push(row); } }
      rows = incremental ? [...fresh, ...rows] : [...rows, ...fresh];
      offset += 500;
      send('builds-progress', { rows: rows.length });
      if (!incremental && (offset / 500) % 4 === 0) save(false); // se guarda lo bajado para poder reanudar
      if (part.length < 500) break;
      await new Promise((ok) => setTimeout(ok, 4000)); // ritmo suave para no activar el límite
    }
    const cut = new Date(Date.now() - 180 * 86400e3).toISOString().slice(0, 10);
    rows = rows.filter((r) => !r[11] || r[11].slice(0, 10) >= cut);
    return { ok: true, data: save(true) };
  } catch (e) {
    if (rows.length) { const d = save(false); return { ok: true, data: d, partial: true, message: String(e.message || e) }; }
    return { ok: false, message: String(e.message || e) };
  }
}));
// ---- perfiles de campeón (Community Dragon: tipo de daño y valores 0-3 de daño, aguante, control, movilidad, utilidad) ----
ipcMain.handle('champ:profiles', async () => {
  try {
    const dd = await loadDDragon(), f = path.join(udata(), `cdprof-${dd.version}.json`);
    const c = readJSON(f, null);
    if (c && c.n >= Object.keys(dd.champions).length * 0.9) return { ok: true, data: c.p };
    const keys = Object.keys(dd.champions), p = {};
    let i = 0, fails = 0;
    await Promise.all(Array.from({ length: 8 }, async () => {
      while (i < keys.length) {
        const k = keys[i++];
        try {
          const r = await fetch(`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champions/${k}.json`);
          if (!r.ok) { fails++; continue; }
          const x = await r.json(), ps = x.playstyleInfo || {}, ti = x.tacticalInfo || {};
          p[k] = { dt: ti.damageType || '', d: ps.damage || 0, u: ps.durability || 0, c: ps.crowdControl || 0, m: ps.mobility || 0, ut: ps.utility || 0 };
        } catch { fails++; }
      }
    }));
    if (Object.keys(p).length) fs.writeFileSync(f, JSON.stringify({ n: Object.keys(p).length, p }));
    return Object.keys(p).length ? { ok: true, data: p, partial: fails > 0 } : { ok: false };
  } catch (e) { return { ok: false, message: String(e.message || e) }; }
});

// ---- OTP (jugadores Master+ que juegan casi siempre el mismo campeón), solo con la API oficial de Riot ----
const OTP = require('./src/otp');
// ---- datos de solo queue de OP.GG (uso personal): se descargan una vez por parche y se guardan en este equipo ----
const OPGG = require('./src/opgg'), OPC = require('./src/opggcache');
let opRun = null;
const opFile = () => path.join(udata(), 'opgg.json');
async function opStart(auto) {
  if (opRun) return { ok: true, running: true };
  const cfg = loadConfig();
  if (auto && cfg.opggEnabled === false) return { ok: true, off: true };
  const dd = await loadDDragon();
  const client = new OPGG.Opgg({ app: 'PremadeAnalytics/' + app.getVersion() });
  const run = opRun = { stop: false, info: { n: 0, total: 0 } };
  (async () => {
    try {
      const r = await OPC.sync({ client, file: opFile(), version: dd.version, champions: dd.champions, stopped: () => run.stop, progress: (i) => { run.info = i; send('opgg-progress', i); } });
      send('opgg-progress', { finished: true, skipped: !!r.skipped });
    } catch (e) { send('opgg-progress', { error: String(e.message || e) }); }
    finally { opRun = null; }
  })();
  return { ok: true, running: true };
}
ipcMain.handle('opgg:state', async () => { const dd = await loadDDragon().catch(() => null), st = OPC.load(opFile()); return { running: !!opRun, progress: opRun ? opRun.info : null, enabled: loadConfig().opggEnabled !== false, ver: st ? st.ver : '', complete: !!(st && st.complete && dd && st.ver === OPC.patchOf(dd.version)), count: st ? Object.keys(st.champs || {}).length : 0 }; });
ipcMain.handle('opgg:data', async () => { const dd = await loadDDragon().catch(() => null), st = OPC.load(opFile()); return st && dd && st.ver === OPC.patchOf(dd.version) ? st : null; });
ipcMain.handle('opgg:start', () => opStart(false));
ipcMain.handle('opgg:stop', () => { if (opRun) opRun.stop = true; return true; });
ipcMain.handle('opgg:matchup', async (_e, myKey, foeKey, role) => {
  if (loadConfig().opggEnabled === false) return null;
  const dd = await loadDDragon(), my = dd.champions[myKey], foe = dd.champions[foeKey];
  if (!my || !foe) return null;
  try { return await OPC.matchup({ client: new OPGG.Opgg({ app: 'PremadeAnalytics/' + app.getVersion() }), file: opFile(), version: dd.version, my, foe, role }); } catch { return null; }
});
let otpRun = null; // { stop:false, info }
const otpFile = () => path.join(udata(), 'otp.json');
const otpStatus = () => { const c = readJSON(otpFile(), null); return { running: !!otpRun, rows: c ? c.rows.length : 0, players: c ? (c.done || []).length : 0, otps: c ? c.otps || 0 : 0, at: c ? c.at : 0, complete: !!(c && c.complete), progress: otpRun ? otpRun.info : null }; };
ipcMain.handle('otp:status', () => otpStatus());
ipcMain.handle('otp:data', () => { const c = readJSON(otpFile(), null); return c ? { rows: c.rows, at: c.at, complete: !!c.complete } : { rows: [], at: 0, complete: false }; });
ipcMain.handle('otp:stop', () => { if (otpRun) otpRun.stop = true; return true; });
ipcMain.handle('otp:start', async () => {
  if (otpRun) return { ok: true, running: true };
  const cfg = loadConfig();
  if (!cfg.apiKey) return { ok: false, message: 'Falta la API key (Ajustes).' };
  const client = new RiotClient(cfg);
  client.cap = 55; // deja hueco para la sincronización normal
  client.onWait = (ms) => send('otp-progress', { wait: Math.ceil(ms / 1000) });
  let state = readJSON(otpFile(), null) || { rows: [], done: [] };
  if (state.complete && Date.now() - state.at < 7 * 86400e3) return { ok: true, fresh: true };
  if (state.complete) state = { rows: state.rows, done: [], otps: 0 }; // pasada nueva: se conservan las filas y se rehace la lista
  const run = otpRun = { stop: false, info: { players: 0, total: 0, otps: 0, rows: state.rows.length } };
  crawl_();
  return { ok: true, running: true };
  async function crawl_() {
    try {
      await OTP.crawl({ client, state, save: (s) => fs.writeFileSync(otpFile(), JSON.stringify({ ver: 1, ...s })), stopped: () => run.stop, progress: (i) => { run.info = i; send('otp-progress', i); } });
      send('otp-progress', { finished: true });
    } catch (e) { send('otp-progress', { error: String(e.message || e) }); }
    finally { otpRun = null; }
  }
});

// ---- ficha de campeón (Data Dragon + Community Dragon) con caché en disco ----
const clean = (s) => String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
// matchups de lolmatchups.gg (uso personal): solo la ficha que se mira, con caché de unos días
const LM = require('./src/lolmatchups');
ipcMain.handle('lm:champion', (_e, id) => LM.champion({ dir: path.join(udata(), 'lolmatchups'), id: String(id) }));
ipcMain.handle('lm:versus', (_e, id, foe) => LM.versus({ dir: path.join(udata(), 'lolmatchups'), id: String(id), foe: String(foe) }));
ipcMain.handle('lm:tips', (_e, id) => LM.tips({ dir: path.join(udata(), 'lolmatchups'), id: String(id) }));
ipcMain.handle('champ:get', async (_e, id) => {
  if (!/^[A-Za-z0-9]{2,30}$/.test(String(id))) return { ok: false, message: 'campeón no válido' };
  try {
    const dd = await loadDDragon();
    const dir = path.join(udata(), 'champs'); fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, `${dd.version}_${id}.v2.json`), c = readJSON(f, null);
    if (c) return { ok: true, data: c };
    const j = await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${dd.version}/data/es_ES/champion/${id}.json`)).json();
    const ch = j.data && j.data[id];
    if (!ch) return { ok: false, message: 'Data Dragon no tiene este campeón' };
    let cd = null;
    try { const r = await fetch(`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champions/${ch.key}.json`); if (r.ok) { const x = await r.json(); cd = { playstyle: x.playstyleInfo || null, tactical: x.tacticalInfo || null }; } } catch { /* opcional */ }
    const data = {
      version: dd.version, id: ch.id, key: +ch.key, name: ch.name, title: ch.title, lore: clean(ch.lore), tags: ch.tags, resource: ch.partype, info: ch.info, stats: ch.stats,
      allytips: (ch.allytips || []).map(clean), enemytips: (ch.enemytips || []).map(clean), cd,
      passive: { name: ch.passive.name, text: clean(ch.passive.description), img: ch.passive.image && ch.passive.image.full },
      spells: ch.spells.map((sp, i) => ({ key: 'QWER'[i], img: sp.image && sp.image.full, name: sp.name, text: clean(sp.description), cooldown: sp.cooldownBurn, cost: clean(String(sp.costBurn) + ' ' + String(sp.costType || '').replace(/\{\{ abilityresourcename \}\}/g, ch.partype)), range: sp.rangeBurn, maxrank: sp.maxrank })),
    };
    fs.writeFileSync(f, JSON.stringify(data));
    return { ok: true, data };
  } catch (e) { return { ok: false, message: String(e.message || e) }; }
});
// ---- música del champ select: un audio del usuario en la carpeta «musica» (no se descarga ni se distribuye) ----
const musicFile = () => {
  for (const d of [__dirname, udata(), process.env.PORTABLE_EXECUTABLE_DIR].filter(Boolean)) {
    try { const f = fs.readdirSync(path.join(d, 'musica')).filter((x) => /\.(mp3|ogg|m4a|wav|flac|opus)$/i.test(x)).sort()[0]; if (f) return path.join(d, 'musica', f); } catch { /* carpeta que no existe */ }
  }
  return null;
};
ipcMain.handle('music:get', () => { const f = musicFile(); try { return f ? { name: path.basename(f), data: fs.readFileSync(f) } : null; } catch { return null; } });
ipcMain.handle('music:dir', () => { const d = path.join(udata(), 'musica'); fs.mkdirSync(d, { recursive: true }); shell.openPath(d); return d; });
// ---- notas de parche (sitio público de Riot) con caché en disco ----
const PATCHES = require('./src/patches');
const patchDir = () => { const d = path.join(udata(), 'patches'); fs.mkdirSync(d, { recursive: true }); return d; };
ipcMain.handle('patch:list', async () => {
  const f = path.join(patchDir(), 'listing.json'), c = readJSON(f, null);
  if (c && Array.isArray(c.list) && c.list.length && Date.now() - c.at < 6 * 3600e3) return { ok: true, list: c.list };
  try {
    const list = PATCHES.parseListing(await PATCHES.get(`${PATCHES.BASE}/es-es/news/tags/patch-notes/`), 'es-es');
    if (!list.length) throw new Error('No se reconoce el listado de parches');
    fs.writeFileSync(f, JSON.stringify({ at: Date.now(), list }));
    return { ok: true, list };
  } catch (e) { return c && c.list ? { ok: true, list: c.list, stale: true } : { ok: false, message: String(e.message || e) }; }
});
ipcMain.handle('patch:get', async (_e, version) => {
  if (!/^\d{1,2}\.\d{1,2}$/.test(String(version))) return { ok: false, message: 'versión no válida' };
  const f = path.join(patchDir(), `${version}.json`), c = readJSON(f, null);
  if (c && c.ok) return { ok: true, data: c };
  try {
    const listing = readJSON(path.join(patchDir(), 'listing.json'), { list: [] }).list.find((x) => x.version === version);
    if (!listing) return { ok: false, message: 'parche no encontrado en el listado' };
    let data = PATCHES.parsePatch(await PATCHES.get(`${PATCHES.BASE}/es-es/news/game-updates/${listing.slug}/`));
    if (!data.ok) data = PATCHES.parsePatch(await PATCHES.get(`${PATCHES.BASE}/en-us/news/game-updates/${listing.slug}/`));
    if (!data.ok) return { ok: false, message: 'No se reconoció el formato de esta página de notas' };
    fs.writeFileSync(f, JSON.stringify(data));
    return { ok: true, data };
  } catch (e) { return { ok: false, message: String(e.message || e) }; }
});
// champ select en vivo: solo si el usuario lo activó en Ajustes (desactivado por defecto)
ipcMain.handle('lcu:session', async () => { const c = loadConfig(); if (!c.lcuEnabled) return { state: 'off' }; return require('./src/lcu').session(c.lolPath, seat(c.players, c.bench, c.lineup)); });
// escribir en el cliente (preselección, hechizos, runas, objetos): siempre a partir de una acción del usuario
ipcMain.handle('lcu:action', async (_e, req) => { const c = loadConfig(); if (!c.lcuEnabled) return { ok: false, message: 'Activa «Champ select en vivo» en Ajustes.' }; return require('./src/lcu').act(c.lolPath, req); });

// Una sola ventana de la app: dos copias a la vez pelean por la misma caché de Chromium y salen errores «disk_cache ... Critical error found -8»
// las pruebas por capturas también piden el candado: si la app está abierta no arrancan (compartirían datos y podrían grabar la partida)
const GOT_LOCK = process.env.LTA_REC || app.requestSingleInstanceLock();
if (!GOT_LOCK) app.quit();
else app.on('second-instance', () => {
  // abrir la app otra vez mientras la ventana se está cerrando dejaba un objeto destruido y salía «Object has been destroyed»
  if (!win || win.isDestroyed()) { if (app.isReady()) createWindow(); return; }
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
});
app.whenReady().then(() => {
  if (!GOT_LOCK) return;
  createWindow();
  if (!process.env.LTA_SHOT && !process.env.LTA_REC) setTimeout(() => { opStart(true).catch(() => {}); }, 25000); // descarga en segundo plano (si falta o cambió el parche)
  RECMAIN.init({ app, ipcMain, desktopCapturer, protocol, getWin: () => win, loadConfig, shell, dialog });
});
app.on('window-all-closed', () => app.quit());

// ---- Prueba de captura: LTA_REC=<carpeta> graba 6 s de ESTA ventana, la reproduce y comprueba duración, salto y que no sea negra ----
if (process.env.LTA_REC) {
  app.whenReady().then(() => {
    const out = process.env.LTA_REC;
    fs.mkdirSync(out, { recursive: true });
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const log = (o) => fs.appendFileSync(path.join(out, 'rec_result.txt'), JSON.stringify(o) + '\n');
    setTimeout(async () => {
      try {
        const wc = win.webContents;
        wc.on('console-message', (_e, level, msg) => { if (level >= 2) log({ renderer: msg }); });
        const r0 = await wc.executeJavaScript('window.api.recTest()');
        log({ iniciar: r0 });
        await sleep(13000);
        const list = await wc.executeJavaScript('window.api.recList()');
        const st = await wc.executeJavaScript('window.api.recStatus()');
        log({ estado: st.state, grabaciones: list.length, primera: list[0] ? { size: list[0].size, dur: list[0].durationSec, w: list[0].width, h: list[0].height, file: path.basename(list[0].file) } : null });
        if (list[0]) {
          const info = await wc.executeJavaScript(`new Promise((ok) => {
            const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.style.cssText = 'position:fixed;left:0;top:0;width:320px;opacity:0;pointer-events:none';
            document.body.appendChild(v);
            const res = { dur0: null, durFix: null, seekTo: null, bright: null, varc: null, err: null };
            const fail = (m) => { res.err = m; ok(res); };
            setTimeout(() => fail('tiempo agotado'), 20000);
            v.onerror = () => fail('error de vídeo ' + (v.error && v.error.message));
            v.onloadedmetadata = () => {
              res.dur0 = v.duration;
              const go = () => { res.durFix = v.duration; v.currentTime = Math.min(2.5, (v.duration || 3) / 2); };
              if (!Number.isFinite(v.duration)) { v.currentTime = 1e7; v.addEventListener('timeupdate', function f() { v.removeEventListener('timeupdate', f); go(); }); } else go();
            };
            v.onseeked = () => {
              res.seekTo = v.currentTime;
              setTimeout(() => {
                res.ready = v.readyState; res.vw = v.videoWidth; res.vh = v.videoHeight;
                const c = document.createElement('canvas'); c.width = 320; c.height = 200; const g = c.getContext('2d'); g.drawImage(v, 0, 0, 320, 200);
                const d = g.getImageData(0, 0, 320, 200).data; let s = 0, s2 = 0; const n = d.length / 4;
                for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; s += l; s2 += l * l; }
                res.bright = +(s / n).toFixed(1); res.varc = +(s2 / n - (s / n) ** 2).toFixed(1); res.png = c.toDataURL('image/png'); ok(res);
              }, 700);
            };
            v.src = URL.createObjectURL(new Blob([Uint8Array.from(atob('${fs.readFileSync(list[0].file).toString('base64')}'), (ch) => ch.charCodeAt(0))], { type: 'video/webm' }));
          })`);
          if (info.png) { fs.writeFileSync(path.join(out, 'frame.png'), Buffer.from(info.png.split(',')[1], 'base64')); delete info.png; }
          log({ reproduccion: info });
          // nivel de AUDIO del archivo grabado: se reproduce y se mide (con LTA_FAKEMIC el micrófono falso emite pitidos)
          const aud = await wc.executeJavaScript(`new Promise((ok) => {
            const v = document.createElement('video'); v.preload = 'auto'; v.style.cssText = 'position:fixed;left:0;top:0;width:10px;opacity:0;pointer-events:none'; document.body.appendChild(v);
            v.src = URL.createObjectURL(new Blob([Uint8Array.from(atob('${fs.readFileSync(list[0].file).toString('base64')}'), (ch) => ch.charCodeAt(0))], { type: 'video/webm' }));
            const done = (o) => ok(o); setTimeout(() => done({ err: 'tiempo agotado' }), 15000);
            v.onloadedmetadata = async () => {
              try {
                const ctx = new AudioContext(); await ctx.resume(); const src = ctx.createMediaElementSource(v), an = ctx.createAnalyser(); an.fftSize = 2048; src.connect(an); const d = new Float32Array(an.fftSize);
                let mx = 0; const t0 = Date.now(); await v.play();
                const tick = () => { an.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x; mx = Math.max(mx, Math.sqrt(s / d.length)); if (Date.now() - t0 < 4000 && !v.ended) requestAnimationFrame(tick); else done({ rmsMax: +mx.toFixed(4), pistasAudio: !!(v.audioTracks ? v.audioTracks.length : 1) }); };
                tick();
              } catch (e) { done({ err: String(e) }); }
            };
          })`);
          log({ audio: aud });
        }
      } catch (e) { log({ error: String(e && e.message || e) }); }
      app.quit();
    }, 7000);
  });
}

// ---- Modo de pruebas: LTA_SHOT=<carpeta> guarda capturas de cada vista y sale ----
if (process.env.LTA_SHOT) {
  app.whenReady().then(() => {
    const out = process.env.LTA_SHOT;
    fs.mkdirSync(out, { recursive: true });
    const wc = () => win.webContents;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    setTimeout(async () => {
      wc().on('console-message', (_e, level, msg, line, src) => { if (level >= 2) console.log('[renderer]', msg, src + ':' + line); });
      const t0 = Date.now();
      while (Date.now() - t0 < 900000) {
        const on = await wc().executeJavaScript(`(window.__lta && window.__lta.S.T && window.__lta.S.view === 'today' && window.__lta.go('overview'), !document.querySelector('.cl-cards') || !!document.querySelector('#loading.on'))`).catch(() => true);
        if (!on) break;
        await sleep(2000);
      }
      if (process.env.LTA_FULL) { const t2 = Date.now(); while (Date.now() - t2 < 2400000 && await wc().executeJavaScript(`!!(window.__lta && (window.__lta.S.sync.running || (window.__lta.S.tl && window.__lta.S.tl.running)))`).catch(() => true)) await sleep(5000); }
      await sleep(1800);
      if (process.env.LTA_ZOOM) { wc().setZoomFactor(+process.env.LTA_ZOOM); await sleep(600); } // simula una ventana más pequeña (viewport = tamaño / zoom)
      if (process.env.LTA_CLICKTEST) { // clic REAL con el ratón sobre los botones del entrenador
        await wc().executeJavaScript(`(() => { const m = document.querySelector('#modal'); m.className = ''; m.innerHTML = ''; window.__lta.render(true); if (${process.env.LTA_CLICKTEST === '2'}) setInterval(() => window.__lta.render(true), 120); })()`); await sleep(600);
        const probe = () => wc().executeJavaScript(`(() => { const t = document.querySelector('.bub-t'); const b = document.querySelector('[data-dock=next]'); const x = document.querySelector('[data-dock=close]'); const r = (e) => { if (!e) return null; const q = e.getBoundingClientRect(); return [Math.round(q.left + q.width / 2), Math.round(q.top + q.height / 2)]; }; return { txt: t ? t.textContent.slice(0, 40) : null, next: r(b), close: r(x), open: !!document.querySelector('.dk-bub') }; })()`);
        const click = async (pt) => { wc().sendInputEvent({ type: 'mouseMove', x: pt[0], y: pt[1] }); wc().sendInputEvent({ type: 'mouseDown', x: pt[0], y: pt[1], button: 'left', clickCount: 1 }); await sleep(250); wc().sendInputEvent({ type: 'mouseUp', x: pt[0], y: pt[1], button: 'left', clickCount: 1 }); await sleep(500); };
        let s0 = await probe(); console.log('CLICKTEST antes', JSON.stringify(s0));
        if (s0.next) { await click(s0.next); const s1 = await probe(); console.log('CLICKTEST tras Otro', JSON.stringify(s1)); }
        const s2 = await probe(); if (s2.close) { await click(s2.close); const s3 = await probe(); console.log('CLICKTEST tras cerrar', JSON.stringify(s3)); }
      }
      if (process.env.LTA_JS) { await wc().executeJavaScript(process.env.LTA_JS).catch((e) => console.log('LTA_JS', String(e))); await sleep(800); }
      const views = process.env.LTA_VIEW ? process.env.LTA_VIEW.split(',') : ['overview', 'board', 'duel', 'coach', 'plan', 'progress', 'meta', 'players', 'synergy', 'champions', 'draft', 'matches', 'macro', 'settings'];
      if (process.env.LTA_VIEW) {
        await sleep(600);
        fs.writeFileSync(path.join(out, 'session.png'), (await win.capturePage()).toPNG());
        if (process.env.LTA_ME) await wc().executeJavaScript(`document.querySelector('[data-act="me:${+process.env.LTA_ME}"]')?.click()`); await sleep(400); // cambia la sesión guardada: solo si se pide
        fs.writeFileSync(path.join(out, 'session2.png'), (await win.capturePage()).toPNG());
        await wc().executeJavaScript(`document.querySelector('[data-act="session-ok"]')?.click()`); await sleep(500);
      }
      for (const v of views) {
        await wc().executeJavaScript(`window.__lta.go('${v}')`);
        await sleep(1700);
        if (v === 'coach' || v === 'meta' || v === 'progress') { const sel = v === 'coach' ? '.cstrip' : v === 'meta' ? '.archs' : '.mapbox'; const t1 = Date.now(); while (!process.env.LTA_FAST && Date.now() - t1 < Number(process.env.LTA_WAIT || 600000) && !(await wc().executeJavaScript(`!!document.querySelector('${sel}')`))) await sleep(3000); await sleep(800); }
        if (v === 'draft') { await wc().executeJavaScript(`document.querySelector('[data-act="draft-suggest"]').click()`); await sleep(600); await wc().executeJavaScript(`document.querySelector('[data-act="flex-toggle"]')?.click()`); await sleep(2500); fs.writeFileSync(path.join(out, 'draft_flex.png'), (await win.capturePage()).toPNG()); }
        if (v === 'matches') await wc().executeJavaScript(`document.querySelector('.mrow')?.click()`);
        if (v === 'loldle') { // cada modo con dos intentos, y el clásico resuelto
          for (const m of ['classic', 'ability', 'splash', 'lore']) {
            await wc().executeJavaScript(`document.querySelector('[data-ld="free:1"]').click(); document.querySelector('[data-ld="mode:${m}"]').click(); window.__lta.S.loldle.free = true`); await sleep(2500);
            for (const q of ['ahri', 'garen', 'jinx']) { await wc().executeJavaScript(`(() => { const i = document.getElementById('ld-q'); if (!i) return; i.value = '${q}'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`); await sleep(900); }
            await sleep(2500); fs.writeFileSync(path.join(out, `ld_${m}.png`), (await win.capturePage()).toPNG());
          }
          await wc().executeJavaScript(`document.querySelector('[data-ld="giveup"]')?.click(); document.querySelector('[data-ld="giveup"]')?.click()`); await sleep(1500); fs.writeFileSync(path.join(out, 'ld_end.png'), (await win.capturePage()).toPNG());
          await wc().executeJavaScript(`document.querySelector('[data-ld="free:0"]').click(); document.querySelector('[data-ld="mode:classic"]').click(); const i = document.getElementById('ld-q'); if (i) { i.value = 'ma'; i.dispatchEvent(new Event('input', { bubbles: true })); }`); await sleep(900);
        }
        if (process.env.LTA_FIND) await wc().executeJavaScript(`[...document.querySelectorAll('#view h3')].find((e) => e.textContent.includes(${JSON.stringify(process.env.LTA_FIND)}))?.scrollIntoView()`);
        await sleep(process.env.LTA_FIND ? 1200 : 300);
        const img = await win.capturePage();
        fs.writeFileSync(path.join(out, v + '.png'), img.toPNG());
        const clk = async (sel) => { await wc().executeJavaScript(`document.querySelector('${sel}')?.click()`); await sleep(500); };
        if (v === 'coach') { await clk('[data-stage="next"]'); await clk('[data-stage="next"]'); await clk('[data-stage="add"]'); fs.writeFileSync(path.join(out, 'coach2.png'), (await win.capturePage()).toPNG()); }
        if (v === 'plan') { await clk('[data-plan="review"]'); fs.writeFileSync(path.join(out, 'plan2.png'), (await win.capturePage()).toPNG()); await clk('[data-plan="rend"]'); await clk('[data-plan="new"]'); fs.writeFileSync(path.join(out, 'plan3.png'), (await win.capturePage()).toPNG()); await clk('[data-act="close-modal"]'); }
        if (v === 'draft') { await wc().executeJavaScript(`document.querySelector('[data-pick="ours:3"]')?.click()`); await sleep(900); fs.writeFileSync(path.join(out, 'modal.png'), (await win.capturePage()).toPNG()); await wc().executeJavaScript(`document.querySelector('[data-act="close-modal"]')?.click()`); }
        if (v === 'duel') {
          for (let i = 0; i < 40; i++) { if (await wc().executeJavaScript(`!!document.querySelector('[data-duel="start"]:not([disabled])')`)) break; await sleep(1000); }
          await wc().executeJavaScript(`document.querySelector('[data-duel="start"]')?.click()`); await sleep(1200);
          fs.writeFileSync(path.join(out, 'duel_a.png'), (await win.capturePage()).toPNG());
          let hovered = false;
          for (let i = 0; i < 90; i++) {
            if (await wc().executeJavaScript(`!!document.querySelector('.wf2')`)) break;
            if (await wc().executeJavaScript(`!!document.querySelector('[data-duel="confirm"]')`)) { await wc().executeJavaScript(`document.querySelector('[data-duel="swap:0"]').click()`); await sleep(300); await wc().executeJavaScript(`document.querySelector('[data-duel="swap:2"]').click()`); await sleep(500); fs.writeFileSync(path.join(out, 'duel_assign.png'), (await win.capturePage()).toPNG()); await wc().executeJavaScript(`document.querySelector('[data-duel="confirm"]').click()`); await sleep(800); continue; }
            await wc().executeJavaScript(`(() => { const b = [...document.querySelectorAll('.dl-grid .pk')].find((x) => !x.disabled && !x.classList.contains('dead')); if (b) b.click(); })()`);
            if (!hovered && i > 8 && await wc().executeJavaScript(`!!document.querySelector('[data-duel="lock"]:not([disabled])')`)) { hovered = true; await sleep(300); fs.writeFileSync(path.join(out, 'duel_hover.png'), (await win.capturePage()).toPNG()); }
            await wc().executeJavaScript(`document.querySelector('[data-duel="lock"]:not([disabled])')?.click()`);
            await sleep(1100);
            if (i === 9) fs.writeFileSync(path.join(out, 'duel_b.png'), (await win.capturePage()).toPNG());
          }
          await sleep(600);
          fs.writeFileSync(path.join(out, 'duel_result.png'), (await win.capturePage()).toPNG());
          await wc().executeJavaScript(`document.querySelector('#view').scrollTop = 900`); await sleep(300);
          fs.writeFileSync(path.join(out, 'duel_result2.png'), (await win.capturePage()).toPNG());
          await wc().executeJavaScript(`(() => { const d = [...document.querySelectorAll('.why')]; d.slice(0, 2).forEach((x) => { x.open = true; }); if (d[0]) d[0].closest('.panel').scrollIntoView(); })()`); await sleep(400);
          fs.writeFileSync(path.join(out, 'duel_why.png'), (await win.capturePage()).toPNG());
          for (let i = 0; i < 4; i++) { await wc().executeJavaScript(`(() => { const d = document.querySelectorAll('.panel.dr')[${i}]; if (d) { d.querySelectorAll('details').forEach((x, k) => { x.open = k < 2; }); d.scrollIntoView(); } })()`); await sleep(900); fs.writeFileSync(path.join(out, 'duel_report' + i + '.png'), (await win.capturePage()).toPNG()); }
        }
        if (v === 'matches') { for (const y of [700, 1400, 2100]) { await wc().executeJavaScript(`(document.querySelector('#modal .modal-card')||{}).scrollTop = ${y}`); await sleep(350); fs.writeFileSync(path.join(out, 'match_' + y + '.png'), (await win.capturePage()).toPNG()); } await wc().executeJavaScript(`document.querySelector('[data-act="close-modal"]')?.click()`); }
        if (['progress', 'plan', 'draft', 'players', 'champions'].includes(v)) { for (const y of [900, 1800, 2700]) { await wc().executeJavaScript(`document.querySelector('#view').scrollTop = ${y}`); await sleep(350); fs.writeFileSync(path.join(out, v + '_' + y + '.png'), (await win.capturePage()).toPNG()); } await wc().executeJavaScript(`document.querySelector('#view').scrollTop = 0`); }
        if (v === 'encyc') { await wc().executeJavaScript(`(() => { const i = document.getElementById('gs'); i.value = 'runas'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(400); fs.writeFileSync(path.join(out, 'gsearch.png'), (await win.capturePage()).toPNG()); await wc().executeJavaScript(`(() => { const i = document.getElementById('gs'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); }
        if (v === 'encyc') { await wc().executeJavaScript(`(document.querySelector('[data-ce="sel:' + (window.__lta.pick || 126) + '"]') || document.querySelectorAll('.ce-c')[3]).click()`); await sleep(Number(process.env.LTA_WAIT_ENC || 5000)); fs.writeFileSync(path.join(out, 'encyc_detail.png'), (await win.capturePage()).toPNG()); await wc().executeJavaScript(`document.querySelector('#view').scrollTop = Number(${process.env.LTA_SCROLL || 900})`); await sleep(400); fs.writeFileSync(path.join(out, 'encyc_detail2.png'), (await win.capturePage()).toPNG()); }
        if (v === 'players') { await wc().executeJavaScript(`(() => { const h = [...document.querySelectorAll('.panel h3')].find((e) => e.textContent.includes('Hábitos')); if (h) h.scrollIntoView(); })()`); await sleep(500); fs.writeFileSync(path.join(out, 'habits.png'), (await win.capturePage()).toPNG()); }
        if (v === 'players' || v === 'champions') {
          const h = await wc().executeJavaScript(`document.querySelector('#view').scrollHeight`);
          console.log(v, 'scrollHeight', h);
        }
      }
      console.log('SHOTS DONE');
      app.quit();
    }, 1500);
  });
}

if (process.env.LTA_SHOT) {
  app.on('browser-window-created', (_e, w) => w.webContents.on('console-message', (e2) => { const m = e2.message ?? ''; if ((e2.level === 'error' || e2.level === 3 || e2.level === 2) && m) console.log('[early]', m, (e2.sourceId || '') + ':' + (e2.lineNumber || '')); }));
}
