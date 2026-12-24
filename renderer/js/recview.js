// Grabaciones: captura automática de la partida (como Ascent / Insights Capture), línea de tiempo con marcadores y notas.
import { S, esc, champ, champByName, champLabel, mmss, ago } from './core.js';
import { diagnose } from './diagnosis.js';
import { pickMoments } from './whatif.js';

const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;
S.rc = S.rc || { list: [], status: null, sel: '', filt: { mine: true, obj: true, kills: false, ana: true }, started: false, msg: '' };
let rerender = () => {};

// ---------- captura (MediaRecorder en el renderer; el proceso principal guarda y gestiona los marcadores) ----------
let micMax = -1, micTimer = null, mr = null, stream = null, cur = null, t0 = 0, queue = Promise.resolve(), audioNote = '', usedAudio = 'sin audio', actx = null, micStream = null, rawStreams = [];
async function startCapture(c) {
  try {
    const video = { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: c.sourceId, maxWidth: Math.round(c.height * 16 / 9), maxHeight: c.height, maxFrameRate: c.fps } };
    audioNote = '';
    if (c.audio && c.audio !== 'off') {
      // sonido del sistema (juego + lo que oyes de la call, p. ej. Discord); si falla, se graba solo el vídeo y se avisa
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { mandatory: { chromeMediaSource: 'desktop' } }, video }); }
      catch (e) { audioNote = 'No se pudo capturar el sonido del sistema: ' + String((e && e.message) || e); stream = null; }
    }
    if (!stream) stream = await navigator.mediaDevices.getUserMedia({ audio: false, video });
    if (c.audio === 'mic' && stream.getAudioTracks().length) { // mezcla el micrófono con el sonido del sistema en una sola pista
      try {
        const base = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
        let mic;
        try { mic = await navigator.mediaDevices.getUserMedia({ audio: c.micId ? { ...base, deviceId: { exact: c.micId } } : base }); }
        catch (e2) { mic = await navigator.mediaDevices.getUserMedia({ audio: base }); audioNote = c.micId ? 'El micrófono elegido no está disponible: se usó el predeterminado de Windows. ' : ''; }
        actx = new AudioContext(); await actx.resume().catch(() => {}); const dest = actx.createMediaStreamDestination();
        actx.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(dest);
        const msrc = actx.createMediaStreamSource(mic), gain = actx.createGain(), an = actx.createAnalyser(); gain.gain.value = c.micGain || 1; an.fftSize = 1024;
        msrc.connect(gain); gain.connect(dest); msrc.connect(an);
        micMax = 0; const buf = new Float32Array(an.fftSize);
        micTimer = setInterval(() => { an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; micMax = Math.max(micMax, Math.sqrt(s / buf.length)); }, 250);
        micStream = mic; rawStreams.push(mic, stream); stream = new MediaStream([...stream.getVideoTracks(), ...dest.stream.getAudioTracks()]);
      } catch (e) { audioNote = 'No se pudo usar el micrófono: ' + String((e && e.message) || e); }
    }
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
    const withAudio = stream.getAudioTracks().length > 0;
    mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: c.bps, ...(withAudio ? { audioBitsPerSecond: 128000 } : {}) });
    usedAudio = withAudio ? (c.audio === 'mic' && micStream ? 'sistema + micrófono' : 'sistema') : 'sin audio';
    cur = c.id; t0 = performance.now(); queue = Promise.resolve();
    // los trozos se envían en orden (arrayBuffer() es asíncrono)
    mr.ondataavailable = (e) => { if (e.data && e.data.size) { const d = e.data; queue = queue.then(async () => window.api.recChunk(cur, await d.arrayBuffer())); } };
    mr.start(2000);
  } catch (e) { cleanup(); window.api.recFinalize(c.id, { error: String((e && e.message) || e) }); }
}
function cleanup() { try { clearInterval(micTimer); } catch { /* sin temporizador */ } try { if (stream) stream.getTracks().forEach((t) => t.stop()); rawStreams.forEach((s) => s.getTracks().forEach((t) => t.stop())); if (actx) actx.close(); } catch { /* ya parado */ } stream = null; mr = null; actx = null; micStream = null; rawStreams = []; }
async function stopCapture(id) {
  if (!mr || cur !== id) return;
  const rec = mr, st = stream && stream.getVideoTracks()[0], set = st ? st.getSettings() : {};
  await new Promise((ok) => { rec.onstop = ok; try { rec.stop(); } catch { ok(); } });
  await queue;
  const dur = (performance.now() - t0) / 1000;
  const silent = micMax >= 0 && micMax < 0.003; // el micrófono no captó nada en toda la partida
  cleanup();
  await window.api.recFinalize(id, { durationSec: dur, width: set.width || 0, height: set.height || 0, audio: usedAudio, audioNote: audioNote + (silent ? 'El micrófono no captó señal en toda la grabación: elige otro en Grabaciones → Micrófono y pulsa «Probar micrófono».' : '') });
}

export function startRecorder(cb) {
  rerender = cb;
  if (window.__recInit) return;
  window.__recInit = true;
  window.api.onRecCmd((c) => { if (c.cmd === 'start') startCapture(c); else if (c.cmd === 'stop') stopCapture(c.id); });
  window.api.onRecDone(() => { refresh().then(() => { if (S.view === 'rec') rerender(); }); });
}

// ---------- datos ----------
// Une cada grabación con su partida de Riot (por la hora de inicio) para poder abrir el análisis
function link() {
  for (const r of S.rc.list) {
    if (r.matchId || r.test || !S.matches) continue;
    const m = S.matches.find((x) => Math.abs(x.start - r.gameStart) <= 150000 && (S.me == null || x.members.some((y) => y.pi === S.me)));
    if (m) { r.matchId = m.id; window.api.recSet(r.id, { matchId: m.id }); }
  }
}
export async function refresh() {
  const [list, st] = await Promise.all([window.api.recList().catch(() => []), window.api.recStatus().catch(() => null)]);
  S.rc.list = list || []; S.rc.status = st; link(); S.rc.loaded = true;
}
let poll = null;
// micrófonos disponibles (las etiquetas salen cuando la app ya tiene permiso)
export async function loadMics() {
  try { const d = await navigator.mediaDevices.enumerateDevices(); S.rc.mics = d.filter((x) => x.kind === 'audioinput' && x.deviceId !== 'communications').map((x) => ({ id: x.deviceId, label: (x.label || 'Micrófono').replace(/^Default - /, 'Predeterminado de Windows · ') })); } catch { S.rc.mics = []; }
}
export function enterRec() {
  if (!S.rc.mics) loadMics().then(() => { if (S.view === 'rec') rerender(); });
  if (!S.rc.started) { S.rc.started = true; refresh().then(() => { if (S.view === 'rec') rerender(); }); }
  if (!poll) poll = setInterval(() => { if (S.view !== 'rec' || document.hidden) return; window.api.recStatus().then((st) => { const was = S.rc.status && S.rc.status.state.phase; S.rc.status = st; if (st && st.state.phase !== was) rerender(); else updateChip(); }).catch(() => {}); }, 2500);
}
function updateChip() { const el = document.getElementById('rc-chip'); if (el) el.outerHTML = chip(); }

// ---------- vista ----------
const GB = (b) => (b / 1e9).toFixed(b > 1e10 ? 0 : 1) + ' GB';
function chip() {
  const st = S.rc.status && S.rc.status.state, ph = st ? st.phase : 'off';
  const m = { off: ['mute', 'Desactivada'], waiting: ['ok', 'Esperando una partida'], recording: ['bad', st && st.test ? 'Grabando la prueba…' : 'Grabando · ' + mmss(Math.round((Date.now() - st.since) / 1000))], error: ['warn', (st && st.message) || 'Error'], skipped: ['warn', 'Esta partida no se graba'] }[ph] || ['mute', ph];
  return `<span id="rc-chip" class="chip2 ${m[0]}">● ${esc(m[1])}</span>`;
}
// lo único que hace falta a mano: activar, el estado y la carpeta
function recBar() {
  const st = S.rc.status, c = st && st.cfg;
  if (!c) return '';
  return `<div class="rc-bar"><label class="bd-ck"><input type="checkbox" data-rc="toggle" ${c.enabled ? 'checked' : ''}> Grabar mis partidas automáticamente</label>${chip()}<span class="rc-sp"></span><small>${st.count} grabaciones · ${GB(st.bytes)}</small><button class="btn" data-rc="open">Abrir carpeta</button></div>${S.rc.msg ? `<p class="hint"><b>${esc(S.rc.msg)}</b></p>` : ''}${st.over > 0 ? `<p class="hint"><b>Pasas el límite en ${GB(st.over)}:</b> lo que sobra está marcado «conservar» o tiene notas, y eso no se borra solo.</p>` : ''}`;
}

function settingsPanel() {
  const st = S.rc.status, c = st && st.cfg;
  if (!c) return panel('Grabación automática', '', '<div class="empty">Cargando…</div>');
  const sel = (k, opts, val) => `<select data-rcfg="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(val) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const per = (c.mbps * 0.125 + (c.audio === 'off' ? 0 : 0.016)) * 35 * 60 / 1000, est = per.toFixed(1); // MB/s × segundos de una partida media
  const caps = [0, 5, 10, 20, 30, 50, 100], capOpts = (caps.includes(c.maxGb) ? caps : [...caps, c.maxGb].sort((a, b) => a - b)).map((g) => [g, g ? g + ' GB' : 'Sin límite']);
  const fit = c.maxGb ? Math.floor(c.maxGb / per) : 0;
  return `<details class="rc-cfg" ${S.rc.cfgOpen ? 'open' : ''}><summary><b>Grabación automática · ajustes</b><span>${c.height}p · ${c.fps} fps · ${c.mbps} Mb/s · ≈ ${est} GB por partida</span></summary>
    <div class="rc-grid">
      <label class="fld"><span>Calidad</span>${sel('recHeight', [[720, '720p'], [1080, '1080p'], [1440, '1440p']], c.height)}</label>
      <label class="fld"><span>Fotogramas</span>${sel('recFps', [[30, '30 fps'], [60, '60 fps']], c.fps)}</label>
      <label class="fld"><span>Bitrate</span>${sel('recMbps', [[1, '1 Mb/s (muy ligero)'], [2, '2 Mb/s (ligero)'], [3, '3 Mb/s'], [4, '4 Mb/s'], [6, '6 Mb/s'], [8, '8 Mb/s'], [12, '12 Mb/s']], c.mbps)}</label>
      <label class="fld"><span>Qué se graba</span>${sel('recSource', [['window', 'Ventana del juego (o pantalla si no se encuentra)'], ['screen', 'Pantalla completa']], c.source)}</label>
      <label class="fld"><span>Sonido</span>${sel('recAudio', [['system', 'Del ordenador (juego y calls)'], ['mic', 'Del ordenador + mi micrófono'], ['off', 'Sin sonido']], c.audio)}</label>
      <label class="fld"><span>Micrófono</span><select data-rcfg="recMicId"><option value="" ${!c.micId ? 'selected' : ''}>El predeterminado de Windows</option>${(S.rc.mics || []).filter((m) => !/^Predeterminado/.test(m.label)).map((m) => `<option value="${esc(m.id)}" ${c.micId === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}</select></label>
      <label class="fld"><span>Volumen del micrófono</span>${sel('recMicGain', [[1, 'Normal'], [1.5, 'Alto (recomendado)'], [2, 'Muy alto'], [3, 'Máximo']], c.micGain)}</label>
      <label class="fld"><span>Borrar las que pasen de</span>${sel('recKeepDays', [[0, 'Nunca por antigüedad'], [7, '7 días'], [14, '14 días'], [30, '30 días'], [60, '60 días'], [90, '90 días']], c.keepDays)}</label>
      <label class="fld"><span>Espacio máximo de la carpeta</span>${sel('recMaxGb', capOpts, c.maxGb)}</label>
    </div>
    <p class="hint">≈ ${est} GB por partida de 35 min${fit ? ` (con tu límite caben unas ${fit})` : ''} · ${st.count} grabaciones, ${GB(st.bytes)} en total. Al pasar el límite de días o de espacio se borran primero las más antiguas; nunca la última grabada, ni lo que tenga notas o esté marcado como «conservar». Para que pesen menos, baja el bitrate o la calidad.</p>
    <p class="hint"><b>Carpeta:</b> ${esc(c.dir)}</p>
    <div class="btns"><button class="btn" data-rc="open">Abrir carpeta</button><button class="btn" data-rc="pick">Cambiar carpeta</button><button class="btn" data-rc="test">Probar captura (6 s)</button><button class="btn" data-rc="mictest">Probar micrófono</button></div>
    <div id="micmeter" class="micm" style="display:none"><div class="micm-b"><i></i></div><small></small></div>
    
    <p class="hint">Se guarda solo en tu equipo. «Del ordenador» graba todo lo que suena en él: el juego y lo que oyes de tus amigos en la call (Discord, etc.), pero no tu voz; para eso elige «+ mi micrófono». Avisa a quienes estén en la call de que grabas el audio. La partida se detecta y sus eventos se leen con la Live Client Data API oficial de Riot; mientras juegas no se muestra nada. De los demás jugadores solo se guardan los campeones. Si el vídeo sale negro, cambia «Qué se graba» a «Pantalla completa».</p></details>`;
}

const TYPE = { kill: ['⚔', 'Kill'], firstblood: ['✦', 'Primera sangre'], multikill: ['★', 'Multikill'], ace: ['✪', 'Ace'], dragon: ['D', 'Dragón'], herald: ['H', 'Heraldo'], baron: ['B', 'Barón'], grubs: ['L', 'Larvas'], atakhan: ['A', 'Atakhan'], turret: ['T', 'Torre'], inhib: ['I', 'Inhibidor'], end: ['⚑', 'Fin'], analysis: ['⚠', 'Análisis'], note: ['✎', 'Nota'] };
const group = (m) => (m.type === 'analysis' ? 'ana' : m.type === 'note' ? 'note' : (m.type === 'kill' && m.rel) || m.type === 'multikill' || m.type === 'firstblood' ? 'mine' : m.type === 'kill' ? 'kills' : 'obj');

function allMarkers(r) {
  const out = r.markers.map((m) => ({ ...m, vt: Math.max(0, m.t - r.g0) }));
  const mt = r.matchId && S.matches.find((x) => x.id === r.matchId);
  if (mt) { const D = diagnose(mt, champLabel(mt)); if (D.ok) for (const f of D.findings.slice(0, 10)) out.push({ id: 'a' + f.kind + f.t, t: f.t, vt: Math.max(0, f.t - r.g0), type: 'analysis', rel: '', good: false, label: f.title, detail: f.action }); }
  for (const n of r.notes || []) out.push({ id: n.id, t: n.t + r.g0, vt: n.t, type: 'note', rel: '', good: null, label: n.text, note: true });
  return out.sort((a, b) => a.vt - b.vt);
}
// kill, muerte y asistencia tenían el mismo símbolo: no se podían distinguir
const glyph = (m) => (m.type === 'kill' && m.rel === 'death' ? '☠' : m.type === 'kill' && m.rel === 'assist' ? '✚' : TYPE[m.type] ? TYPE[m.type][0] : '•');
// marcadores muy seguidos (una pelea) se apilan en filas en vez de taparse unos a otros
export function stack(ms, dur, gap = 2.6) {
  const ends = [];
  return ms.map((m) => {
    const x = Math.min(99.5, (m.vt / dur) * 100);
    let row = ends.findIndex((e) => x - e >= gap);
    if (row < 0) row = ends.length;
    ends[row] = x;
    return { m, x, row };
  });
}
const cls = (m) => (m.type === 'note' || m.type === 'analysis' ? m.type : (m.rel === 'assist' ? 'assist ' : '') + (m.good === true ? 'good' : m.good === false ? 'bad' : 'neu'));

function detail(r) {
  const dur = Math.max(10, r.durationSec || 0), F = S.rc.filt;
  const all = allMarkers(r), shown = all.filter((m) => { const g = group(m); return g === 'note' || (g === 'mine' && F.mine) || (g === 'obj' && F.obj) || (g === 'kills' && F.kills) || (g === 'ana' && F.ana); });
  const laneRows = {};
  const lane = (g) => { const st = stack(shown.filter((m) => group(m) === g), dur); laneRows[g] = Math.max(1, ...st.map((x) => x.row + 1)); return st.map(({ m, x, row }) => `<button class="rv-mk ${cls(m)}" style="left:${x}%;top:${3 + row * 24}px" data-rc="seek:${m.vt}" title="${esc(mmss(m.vt))} · ${esc(m.label)}">${glyph(m)}</button>`).join(''); };
  const L = Object.fromEntries(['mine', 'obj', 'kills', 'ana', 'note'].map((g) => [g, lane(g)]));
  const row = (g, label) => `<div class="rv-lane" style="height:${(laneRows[g] || 1) * 24 + 4}px"><small>${label}</small><div>${L[g]}</div></div>`;
  const tl = `<div class="rv-tl">${row('mine', 'Tú')}${row('obj', 'Objetivos')}${F.kills ? row('kills', 'Otras kills') : ''}${row('ana', 'Análisis')}${row('note', 'Notas')}<div class="rv-ph" id="rvph"></div></div>`;
  const fb = (k, l) => `<button class="${F[k] ? 'on' : ''}" data-rc="filt:${k}">${l}</button>`;
  const rows = shown.map((m) => `<div class="rv-row ${cls(m)}" data-rc="seek:${m.vt}"><span class="rv-t">${mmss(m.vt)}</span><span class="rv-i">${glyph(m)}</span><div><b>${esc(m.label)}</b>${m.detail ? `<small>${esc(m.detail)}</small>` : ''}</div>${m.note ? `<button class="x sm" data-rc="note-del:${m.id}" title="Borrar la nota">×</button>` : ''}</div>`).join('') || '<div class="empty sm">Sin marcadores con estos filtros.</div>';
  const mt = r.matchId && S.matches.find((x) => x.id === r.matchId);
  const res = r.result === 'Win' ? '<b class="up">Victoria</b>' : r.result === 'Lose' ? '<b class="dn">Derrota</b>' : '';
  return `<div class="btns" style="margin-bottom:12px"><button class="btn" data-rc="back">‹ Todas las grabaciones</button>${pickMoments(r).length ? `<button class="btn primary" data-wi="start:${r.id}">¿Qué harías aquí?</button>` : ''}${mt ? `<button class="btn primary" data-match="${mt.id}">Analizar esta partida</button>` : ''}<button class="btn" data-rc="keep:${r.id}">${r.keep ? '★ Conservada' : '☆ Conservar siempre'}</button><button class="btn" data-rc="del:${r.id}">Borrar</button></div>
    ${panel(`${esc(r.champion || (r.test ? 'Captura de prueba' : 'Partida'))} ${res}`, `${ago(r.startedAt)} · ${mmss(dur)} · ${GB(r.size)}${r.width ? ` · ${r.width}×${r.height}` : ''}${r.audio ? ` · sonido: ${esc(r.audio)}` : ''}`, `${r.audioNote ? `<p class="hint"><b>${esc(r.audioNote)}</b> Se grabó sin esa parte del sonido.</p>` : ''}<div data-draw="rec:${r.id}"><video id="rv" class="rv-video" src="lta-video://rec/${r.id}" controls controlslist="nofullscreen" preload="metadata"></video></div>${tl}
      <div class="seg wrap" style="margin-top:10px">${fb('mine', 'Mis kills, muertes y asistencias')}${fb('obj', 'Objetivos')}${fb('kills', 'Otras kills')}${fb('ana', 'Análisis')}</div>
      <p class="hint">${mt ? 'Partida enlazada con su análisis de Riot: los marcadores ⚠ son los problemas detectados en el diagnóstico.' : 'Sin partida de Riot enlazada todavía (aparece unos minutos después de acabar, al sincronizar).'} Los tiempos están sincronizados con el reloj de la partida.</p>`)}
    ${panel('Notas', 'Se guardan con la grabación', `<div class="rv-note"><textarea id="rv-note" rows="2" placeholder="¿Qué ves en este momento? (se guarda en el minuto actual del vídeo)"></textarea><button class="btn primary" data-rc="note-add">Guardar nota en este minuto</button></div>`)}
    ${panel('Momentos', `${shown.length} marcadores`, `<div class="rv-rows">${rows}</div>`)}`;
}

function list() {
  const L = S.rc.list;
  if (!L.length) return panel('Grabaciones', '', `<div class="empty">Aún no hay grabaciones. Activa «Grabar mis partidas» y juega una partida, o usa «Probar captura» (en los ajustes de abajo) para comprobar que funciona.</div>`);
  return panel('Grabaciones', `${L.length}`, `<div class="rv-list">${L.map((r) => {
    const mt = r.matchId && S.matches.find((x) => x.id === r.matchId), nm = r.markers.filter((m) => m.type === 'kill' && m.rel === 'death').length, nk = r.markers.filter((m) => m.type === 'kill' && m.rel === 'kill').length;
    return `<div class="rv-card" data-rc="sel:${r.id}"><div class="rv-th">${champByName(r.champion) ? `<img class="cimg md" src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/champion/${champByName(r.champion).id}.png" alt="">` : ''}</div>
      <div><b>${esc(r.champion || (r.test ? 'Captura de prueba' : 'Partida'))}</b> ${r.result === 'Win' ? '<span class="up">Victoria</span>' : r.result === 'Lose' ? '<span class="dn">Derrota</span>' : ''}${r.keep ? ' ★' : ''}<small>${ago(r.startedAt)} · ${mmss(r.durationSec)} · ${GB(r.size)}${r.test ? '' : ` · ${nk} kills, ${nm} muertes`}${mt ? ' · con análisis' : ''}${(r.notes || []).length ? ` · ${(r.notes || []).length} notas` : ''}</small></div></div>`;
  }).join('')}</div>`);
}

// casilla del draft: grabar o no ESTA partida (por defecto sí; si la grabación general está desactivada no hace nada)
export function recGameBox() {
  const st = S.rc && S.rc.status, enabled = st && st.cfg ? !!st.cfg.enabled : true, skip = !!(st && st.skipGame), ph = st && st.state ? st.state.phase : '';
  const lab = !enabled ? 'Grabación desactivada (actívala con el interruptor de arriba)' : ph === 'recording' ? '● Grabando esta partida' : ph === 'skipped' ? 'Esta partida NO se graba' : 'Grabar esta partida';
  return `<label class="rec-game ${enabled && !skip ? 'on' : ''} ${ph === 'recording' ? 'rec' : ''}" title="Marcada: la partida que empieces se graba sola. Desmárcala si no quieres grabar esta en concreto (la siguiente vuelve a grabarse)."><input type="checkbox" data-act="rec-game" ${enabled && !skip ? 'checked' : ''} ${enabled ? '' : 'disabled'}><span class="sw"></span><span>${lab}</span></label>`;
}
// ¿hay grabación de esta partida? Enlace directo al momento (segundo de juego t) dentro del vídeo
export const recForMatch = (matchId) => (S.rc.list || []).find((r) => r.matchId === matchId && !r.test) || null;
export function watchBtn(matchId, t, label = '▶ Ver en el vídeo') {
  const r = recForMatch(matchId);
  if (!r) return '';
  const vt = Math.max(0, Math.round(t - (r.g0 || 0)));
  return `<button class="lnk rv-go" data-rc="watch:${r.id}:${vt}" title="Abre la grabación en ese momento (5 s antes)">${label}</button>`;
}
export function recView() {
  const r = S.rc.sel && S.rc.list.find((x) => x.id === S.rc.sel);
  return `${recBar()}${r ? detail(r) : list()}${settingsPanel()}`;
}

// después de pintar: sincroniza la cabeza lectora y arregla la duración de los WebM de MediaRecorder
export function initRecView() {
  const cfg = document.querySelector('.rc-cfg');
  if (cfg) cfg.addEventListener('toggle', () => { S.rc.cfgOpen = cfg.open; });
  const R = S.rc, v = document.getElementById('rv'), ph = document.getElementById('rvph');
  if (!v) return;
  const r = S.rc.list.find((x) => x.id === S.rc.sel), dur = Math.max(10, (r && r.durationSec) || 0);
  const rs = R.resume && R.resume.id === R.sel ? R.resume : null; R.resume = null; // repintado mientras se veía: continúa donde estaba
  const goTo = (R.seek != null) ? Math.max(0, R.seek - 5) : rs ? rs.t : null; // llegada desde un enlace del análisis: salta a ese momento
  const upd = () => { if (ph) ph.style.left = `${Math.min(100, (v.currentTime / dur) * 100)}%`; };
  v.addEventListener('timeupdate', upd);
  const jump = () => { if (goTo != null) { v.currentTime = goTo; if (R.seek != null || (rs && rs.play)) v.play().catch(() => {}); R.seek = null; } };
  v.addEventListener('loadedmetadata', () => { if (!Number.isFinite(v.duration)) { v.currentTime = 1e7; v.addEventListener('timeupdate', function f() { v.removeEventListener('timeupdate', f); v.currentTime = 0; jump(); }); } else jump(); });
}

// medidor en vivo del micrófono elegido: habla y mira si se mueve la barra
async function micTest() {
  const box = document.getElementById('micmeter'); if (!box) return;
  const bar = box.querySelector('i'), txt = box.querySelector('small'), c = S.rc.status && S.rc.status.cfg;
  box.style.display = 'block'; txt.textContent = 'Habla ahora…'; bar.style.width = '0%';
  let st = null, ctx = null;
  try {
    const base = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    st = await navigator.mediaDevices.getUserMedia({ audio: c && c.micId ? { ...base, deviceId: { exact: c.micId } } : base });
    ctx = new AudioContext(); await ctx.resume(); const src = ctx.createMediaStreamSource(st), g = ctx.createGain(), an = ctx.createAnalyser(); g.gain.value = (c && c.micGain) || 1; an.fftSize = 1024; src.connect(g); g.connect(an);
    const d = new Float32Array(an.fftSize); let mx = 0; const t0 = Date.now();
    await new Promise((ok) => { const tick = () => { an.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x; const r = Math.sqrt(s / d.length); mx = Math.max(mx, r); bar.style.width = Math.min(100, Math.round(r * 300)) + '%'; if (Date.now() - t0 < 8000) requestAnimationFrame(tick); else ok(); }; tick(); });
    txt.textContent = mx > 0.02 ? `Se oye tu voz (nivel máximo ${Math.round(mx * 100)}). Este micrófono sirve.` : mx > 0.003 ? 'Llega muy poca señal: sube el volumen del micrófono o acércate.' : 'No llega ninguna señal: elige otro micrófono en la lista.';
  } catch (e) { txt.textContent = 'No se pudo abrir el micrófono: ' + String((e && e.message) || e) + '. Revisa en Windows → Privacidad → Micrófono que las aplicaciones de escritorio pueden usarlo.'; }
  finally { try { if (st) st.getTracks().forEach((t) => t.stop()); if (ctx) ctx.close(); } catch { /* ya cerrado */ } }
}
export async function recAction(a, rr) {
  const R = S.rc, now = () => { const v = document.getElementById('rv'); return v ? v.currentTime : 0; };
  if (a === 'toggle') { await window.api.setConfig({ recEnabled: !(R.status && R.status.cfg ? R.status.cfg.enabled : true) }); R.msg = ''; await refresh(); }
  else if (a === 'open') { window.api.recOpenDir(); return; }
  else if (a === 'pick') { const d = await window.api.recPickDir(); if (d) { await window.api.setConfig({ recDir: d }); await refresh(); } }
  else if (a === 'test') { R.msg = 'Grabando 6 segundos de esta ventana…'; rr(); const t = await window.api.recTest(); if (!t.ok) R.msg = t.message || 'No se pudo iniciar la prueba.'; else R.msg = ''; await refresh(); }
  else if (a === 'mictest') { await micTest(); return; }
  else if (a.startsWith('sel:')) R.sel = a.slice(4);
  else if (a === 'back') R.sel = '';
  else if (a.startsWith('filt:')) R.filt[a.slice(5)] = !R.filt[a.slice(5)];
  else if (a.startsWith('watch:')) { const [, id, vt] = a.split(':'); R.sel = id; R.seek = parseFloat(vt) || 0; S.view = 'rec'; if (window.__lta && window.__lta.closeModal) window.__lta.closeModal(); }
  else if (a.startsWith('seek:')) { const v = document.getElementById('rv'); if (v) { v.currentTime = Math.max(0, parseFloat(a.slice(5)) - 5); v.play().catch(() => {}); } return; }
  else if (a === 'note-add') { const el = document.getElementById('rv-note'), r = R.list.find((x) => x.id === R.sel); if (!r || !el || !el.value.trim()) return; r.notes = [...(r.notes || []), { id: 'n' + Date.now().toString(36), t: Math.round(now()), text: el.value.trim(), at: Date.now() }]; await window.api.recSetNotes(r.id, r.notes); }
  else if (a.startsWith('note-del:')) { const r = R.list.find((x) => x.id === R.sel); if (r) { r.notes = (r.notes || []).filter((n) => n.id !== a.slice(9)); await window.api.recSetNotes(r.id, r.notes); } }
  else if (a.startsWith('keep:')) { const r = R.list.find((x) => x.id === a.slice(5)); if (r) { r.keep = !r.keep; await window.api.recSet(r.id, { keep: r.keep }); } }
  else if (a.startsWith('del:')) { if (window.confirm('¿Borrar esta grabación y su archivo de vídeo?')) { await window.api.recDelete(a.slice(4)); R.sel = ''; await refresh(); } }
  rr();
}
export async function recCfg(key, value) {
  if ((key === 'recKeepDays' || key === 'recMaxGb') && window.api.recPruneCheck) {
    const q = await window.api.recPruneCheck({ [key]: +value || 0 }).catch(() => null);
    if (q && q.n && !window.confirm(`Con este ajuste se borrarán ${q.n} grabaciones antiguas (${GB(q.bytes)}). No se tocan las marcadas «conservar» ni las que tienen notas. ¿Seguir?`)) { await refresh(); rerender(); return; }
  }
  await window.api.setConfig({ [key]: key === 'recSource' ? (value === 'screen' ? 'screen' : 'window') : key === 'recMicId' ? String(value || '') : key === 'recAudio' ? (['off', 'system', 'mic'].includes(value) ? value : 'system') : (+value || 0) }); if ((key === 'recKeepDays' || key === 'recMaxGb') && window.api.recPrune) await window.api.recPrune(); await refresh(); rerender(); }
export { champ };
