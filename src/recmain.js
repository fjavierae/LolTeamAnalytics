'use strict';
// Grabación de partidas (proceso principal): detecta la partida con la Live Client Data API, ordena empezar/parar la captura
// (que hace el renderer con MediaRecorder), guarda el vídeo por trozos, recoge los eventos como marcadores y sirve el vídeo al reproductor.
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const LC = require('./liveclient');
const R = require('./recordings');

function registerScheme(protocol) {
  protocol.registerSchemesAsPrivileged([{ scheme: 'lta-video', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
}

function init({ app, ipcMain, desktopCapturer, protocol, getWin, loadConfig, shell, dialog, globalShortcut }) {
  const idxFile = () => path.join(app.getPath('userData'), 'recordings.json');
  const defDir = () => path.join(app.getPath('videos'), 'Premade Analytics');
  const cfg = () => {
    const c = loadConfig();
    return {
      enabled: !!c.recEnabled, dir: c.recDir || defDir(), fps: [30, 60].includes(c.recFps) ? c.recFps : 30, height: [720, 1080, 1440].includes(c.recHeight) ? c.recHeight : 1080,
      mbps: Math.min(20, Math.max(1, +c.recMbps || 4)), keepDays: Math.max(0, +c.recKeepDays || 0), maxGb: Math.min(5000, Math.max(0, +c.recMaxGb || 0)), marks: c.recMarks !== false, spells: !!c.spellTimers, source: c.recSource === 'screen' ? 'screen' : 'window', micId: typeof c.recMicId === 'string' ? c.recMicId.slice(0, 200) : '', micGain: [1, 1.5, 2, 3].includes(+c.recMicGain) ? +c.recMicGain : 1.5, audio: ['off', 'system', 'mic'].includes(c.recAudio) ? c.recAudio : 'mic', // por defecto: sonido del ordenador + tu micrófono
    };
  };
  let list = R.loadIndex(idxFile());
  const persist = () => R.saveIndex(idxFile(), list);
  let S = null, starting = false, finTimer = null;
  let skipGame = false, skipping = false; // «no grabar esta partida»: vale solo para la partida en curso o la próxima
  let state = { phase: 'off' };
  const send = (ch, p) => { const w = getWin(); if (w && !w.isDestroyed()) w.webContents.send(ch, p); };

  async function pickSource(kind, own) {
    const srcs = await desktopCapturer.getSources({ types: ['window', 'screen'], thumbnailSize: { width: 0, height: 0 } });
    if (own) { const w = srcs.find((s) => /Premade Analytics/i.test(s.name) && s.id.startsWith('window:')); if (w) return { id: w.id, name: w.name, kind: 'window' }; }
    else if (kind === 'window') { const w = srcs.find((s) => /^League of Legends \(TM\) Client/i.test(s.name)); if (w) return { id: w.id, name: w.name, kind: 'window' }; }
    const scr = srcs.find((s) => s.id.startsWith('screen:'));
    return scr ? { id: scr.id, name: scr.name, kind: 'screen' } : null;
  }

  async function begin({ test, gameTime, roster }) {
    const c = cfg();
    try { fs.mkdirSync(c.dir, { recursive: true }); } catch (e) { state = { phase: 'error', message: 'No se puede crear la carpeta de grabaciones: ' + e.message }; return; }
    const src = await pickSource(c.source, !!test);
    if (!src) { state = { phase: 'error', message: 'No hay ninguna ventana ni pantalla que capturar.' }; return; }
    const id = R.newId(), stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
    const champ = (roster && roster.champion) || (test ? 'prueba' : 'partida');
    const file = path.join(c.dir, `${stamp}_${champ.replace(/[^A-Za-z0-9]/g, '')}_${id}.webm`);
    S = { id, file, stream: fs.createWriteStream(file), markers: [], seen: new Set(), startedAt: Date.now(), g0: gameTime || 0, roster: roster || null, test: !!test, endAt: 0, stopSent: false, miss: 0, src, cfg: c };
    state = { phase: 'recording', id, since: S.startedAt, test: !!test, source: src.name };
    send('rec-cmd', { cmd: 'start', id, sourceId: src.id, height: c.height, fps: c.fps, bps: Math.round(c.mbps * 1e6), audio: c.audio, micId: c.micId, micGain: c.micGain });
  }

  // Atajos: solo existen mientras hay una partida en marcha (fuera de ella no le quitan teclas a nadie). Nada se dibuja en el juego.
  // Guardan la marca en el vídeo (si se graba) y avisan a la ventana de la app, donde se ven los tiempos (pantalla aparte).
  let keys = [], clock = null, lastFoes = '';
  const gameClock = () => (clock && Date.now() - clock.at < 15000 ? Math.round((clock.g + (Date.now() - clock.at) / 1000) * 10) / 10 : null);
  function addMark(kind, role) {
    const c = cfg(), t = gameClock() ?? (S ? Math.round((S.g0 + (Date.now() - S.startedAt) / 1000) * 10) / 10 : null);
    if (t == null) return;
    if (S && !S.stopSent && !S.test && c.marks) { const m = R.makeMark(kind, role, t); if (m && !S.markers.some((x) => x.id === m.id)) S.markers.push(m); }
    if (c.spells && kind !== 'review') send('spell-mark', { kind, role, g: t });
  }
  function syncKeys(want) {
    if (want && !keys.length && globalShortcut) {
      for (const k of R.markKeys()) { try { if (globalShortcut.register(k.accel, () => addMark(k.kind, k.role))) keys.push(k.accel); } catch { /* tecla ocupada: se omite */ } }
    } else if (!want && keys.length) unregisterMarks();
  }
  function unregisterMarks() { for (const a of keys) { try { globalShortcut.unregister(a); } catch { /* ya libre */ } } keys = []; }

  function stop() {
    if (!S || S.stopSent) return;
    S.stopSent = true;
    send('rec-cmd', { cmd: 'stop', id: S.id });
    const id = S.id, t0 = S.startedAt;
    clearTimeout(finTimer);
    finTimer = setTimeout(() => finalize(id, { durationSec: (Date.now() - t0) / 1000 }), 20000); // por si el renderer no responde
  }

  function finalize(id, meta) {
    if (!S || S.id !== id) return Promise.resolve(null);
    clearTimeout(finTimer);
    const s = S; S = null;
    state = { phase: cfg().enabled ? 'waiting' : 'off' };
    return new Promise((resolve) => {
      s.stream.end(() => {
        let size = 0; try { size = fs.statSync(s.file).size; } catch { /* no existe */ }
        if (meta && meta.error) { try { fs.unlinkSync(s.file); } catch { /* ya borrado */ } state = { phase: 'error', message: 'La captura falló: ' + meta.error }; return resolve(null); }
        if (size < 20000) { try { fs.unlinkSync(s.file); } catch { /* ya borrado */ } state = { phase: 'error', message: 'La grabación salió vacía (la ventana no se pudo capturar).' }; return resolve(null); }
        const end = s.markers.find((m) => m.type === 'end');
        const entry = {
          id: s.id, file: s.file, startedAt: s.startedAt, gameStart: s.startedAt - s.g0 * 1000, g0: s.g0, durationSec: Math.round((meta && meta.durationSec) || (Date.now() - s.startedAt) / 1000), size,
          width: (meta && meta.width) || 0, height: (meta && meta.height) || 0, champion: (s.roster && s.roster.champion) || '', me: (s.roster && s.roster.me) || '', myTeam: (s.roster && s.roster.myTeam) || '',
          result: end ? (end.good ? 'Win' : 'Lose') : '', markers: s.markers, notes: [], matchId: null, test: s.test, source: s.src.kind,
          audio: String((meta && meta.audio) || 'sin audio').slice(0, 30), audioNote: String((meta && meta.audioNote) || '').slice(0, 300),
        };
        list.unshift(entry);
        prune();
        persist();
        send('rec-done', { id: entry.id });
        resolve(entry);
      });
    });
  }

  // Borra lo que sobra por días o por espacio (ver planPrune). Si un archivo no se puede borrar (en uso), se deja y se reintenta otro día.
  function prune() {
    const c = cfg(), plan = R.planPrune(list, { days: c.keepDays, maxBytes: c.maxGb * 1e9 });
    const gone = plan.drop.filter((d) => { try { fs.unlinkSync(d.file); return true; } catch (e) { return e.code === 'ENOENT'; } });
    if (gone.length) { list = list.filter((x) => !gone.includes(x)); persist(); }
    return { n: gone.length, bytes: gone.reduce((s, d) => s + (d.size || 0), 0) };
  }

  async function tick() {
    const c = cfg();
    if (S && S.test) { if (Date.now() >= S.endAt) stop(); return; }
    const keysWanted = (c.marks && c.enabled) || c.spells;
    if (!c.enabled && !S && !keysWanted) { syncKeys(false); if (state.phase !== 'off' && state.phase !== 'error') state = { phase: 'off' }; return; }
    const snap = await LC.snapshot();
    if (snap.state === 'ingame') clock = { g: snap.gameTime, at: Date.now() };
    syncKeys(keysWanted && snap.state === 'ingame');
    // los hechizos y botas de los rivales rellenan solos la pantalla «Hechizos rivales» (solo si se ha activado); se envía cuando cambian
    if (snap.state !== 'ingame') lastFoes = '';
    else if (c.spells) { const f = await LC.foes(), key = JSON.stringify(f); if (f.length && key !== lastFoes) { lastFoes = key; send('spell-foes', f); } }
    if (!c.enabled && !S) { if (state.phase !== 'off' && state.phase !== 'error') state = { phase: 'off' }; return; }
    if (snap.state === 'ingame') {
      if (!S && !starting && c.enabled && skipGame) { skipping = true; state = { phase: 'skipped' }; }
      else if (!S && !starting && c.enabled) {
        starting = true;
        try { await begin({ gameTime: snap.gameTime, roster: await LC.roster() }); } finally { starting = false; }
      } else if (S) {
        S.miss = 0; if (!S.ended) S.endAt = 0; // la partida sigue: se cancela un fin provocado por fallos de lectura
        if (!S.roster) S.roster = await LC.roster();
        const fresh = (await LC.events()).filter((e) => !S.seen.has(e.EventID));
        fresh.forEach((e) => S.seen.add(e.EventID));
        const ms = LC.toMarkers(fresh, S.roster || { me: '', myTeam: '', teamOf: {}, champOf: {} });
        S.markers.push(...ms);
        if (ms.some((m) => m.type === 'end')) { S.ended = true; S.endAt = Date.now() + 8000; }
      }
    } else if (skipping) { // terminó la partida que no se quería grabar: la siguiente vuelve a grabarse
      skipping = false; skipGame = false; state = { phase: c.enabled ? 'waiting' : 'off' };
    } else if (S) {
      S.miss += 1;
      if (S.miss >= 3 && !S.endAt) S.endAt = Date.now() + 3000;
    } else if (state.phase !== 'error') state = { phase: c.enabled ? 'waiting' : 'off' };
    if (S && S.endAt && Date.now() >= S.endAt) stop();
  }
  if (!process.env.LTA_SHOT) { // en las capturas de prueba nunca se graba ni se borra (comparten el índice del perfil real)
    setInterval(() => { tick().catch(() => {}); }, 2500);
    setTimeout(prune, 10000); setInterval(prune, 6 * 3600e3);
  }

  // ---- IPC ----
  ipcMain.handle('rec:skipGame', (_e, v) => { skipGame = !!v; if (!v && !skipping) skipping = false; return skipGame; });
  ipcMain.handle('rec:status', () => { const c = cfg(); return { skipGame, state, cfg: c, clock: gameClock(), count: list.length, bytes: list.reduce((s, r) => s + (r.size || 0), 0), over: R.planPrune(list, { days: c.keepDays, maxBytes: c.maxGb * 1e9 }).over }; });
  // qué se borraría con otro ajuste (para pedir confirmación antes de guardarlo) y borrado real
  ipcMain.handle('rec:pruneCheck', (_e, p) => {
    const c = cfg(), v = (k, d) => (p && p[k] !== undefined ? Math.max(0, +p[k] || 0) : d);
    const plan = R.planPrune(list, { days: v('recKeepDays', c.keepDays), maxBytes: v('recMaxGb', c.maxGb) * 1e9 });
    return { n: plan.drop.length, bytes: plan.drop.reduce((s, d) => s + (d.size || 0), 0) };
  });
  ipcMain.handle('rec:prune', () => prune());
  ipcMain.handle('rec:list', () => list);
  ipcMain.on('rec:chunk', (_e, id, buf) => { if (S && S.id === id) S.stream.write(Buffer.from(buf)); });
  ipcMain.handle('rec:finalize', (_e, id, meta) => finalize(id, meta || {}).then((e) => (e ? e.id : null)));
  ipcMain.handle('rec:test', async () => {
    if (S) return { ok: false, message: 'Ya hay una grabación en curso.' };
    await begin({ test: true });
    if (!S) return { ok: false, message: state.message || 'No se pudo iniciar la captura.' };
    S.endAt = Date.now() + 6000;
    return { ok: true };
  });
  ipcMain.handle('rec:setNotes', (_e, id, notes) => {
    const e = list.find((x) => x.id === id);
    if (!e || !Array.isArray(notes)) return false;
    e.notes = notes.slice(0, 500).map((n) => ({ id: String(n.id || ''), t: Math.max(0, +n.t || 0), text: String(n.text || '').slice(0, 2000), at: +n.at || Date.now() }));
    persist(); return true;
  });
  ipcMain.handle('rec:set', (_e, id, patch) => {
    const e = list.find((x) => x.id === id);
    if (!e || !patch) return false;
    if ('matchId' in patch) e.matchId = patch.matchId ? String(patch.matchId).slice(0, 40) : null;
    if ('keep' in patch) e.keep = !!patch.keep;
    persist(); return true;
  });
  ipcMain.handle('rec:delete', (_e, id) => {
    const e = list.find((x) => x.id === id);
    if (!e) return false;
    try { fs.unlinkSync(e.file); } catch { /* ya borrado */ }
    list = list.filter((x) => x !== e); persist(); return true;
  });
  ipcMain.handle('rec:openDir', () => { const d = cfg().dir; fs.mkdirSync(d, { recursive: true }); return shell.openPath(d); });
  ipcMain.handle('rec:pickDir', async () => {
    const r = await dialog.showOpenDialog(getWin(), { properties: ['openDirectory', 'createDirectory'], title: 'Carpeta de grabaciones' });
    return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
  });

  // ---- reproductor: solo sirve archivos del índice, con soporte de Range para poder saltar ----
  protocol.handle('lta-video', async (request) => {
    const id = decodeURIComponent(new URL(request.url).pathname.replace(/^\//, ''));
    const e = R.validId(id) ? list.find((x) => x.id === id) : null;
    if (!e || !fs.existsSync(e.file)) return new Response('no encontrado', { status: 404 });
    const size = fs.statSync(e.file).size, rg = R.parseRange(request.headers.get('range'), size);
    const base = { 'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes' };
    if (rg) return new Response(Readable.toWeb(fs.createReadStream(e.file, { start: rg.start, end: rg.end })), { status: 206, headers: { ...base, 'Content-Range': `bytes ${rg.start}-${rg.end}/${size}`, 'Content-Length': String(rg.end - rg.start + 1) } });
    return new Response(Readable.toWeb(fs.createReadStream(e.file)), { status: 200, headers: { ...base, 'Content-Length': String(size) } });
  });

  // al cerrar la app a mitad de partida se conserva lo grabado
  app.on('before-quit', () => {
    unregisterMarks();
    if (!S) return;
    const s = S; S = null;
    try { s.stream.end(); } catch { /* ignorar */ }
    try {
      const size = fs.statSync(s.file).size;
      if (size > 20000) { list.unshift({ id: s.id, file: s.file, startedAt: s.startedAt, gameStart: s.startedAt - s.g0 * 1000, g0: s.g0, durationSec: Math.round((Date.now() - s.startedAt) / 1000), size, width: 0, height: 0, champion: (s.roster && s.roster.champion) || '', me: (s.roster && s.roster.me) || '', myTeam: (s.roster && s.roster.myTeam) || '', result: '', markers: s.markers, notes: [], matchId: null, test: s.test, source: s.src.kind }); persist(); }
    } catch { /* ignorar */ }
  });
}
module.exports = { init, registerScheme };
