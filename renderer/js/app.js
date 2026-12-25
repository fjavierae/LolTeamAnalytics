import { S, esc, palette, ago } from './core.js';
import { prepare, compute, roleOf as roleOfSlot } from './analytics.js';
import { makeDemo } from './demo.js';
import * as V from './views.js';
import { draft, ensureDraft, saveDraft, pickerShell, pickerGrid } from './draft.js';
import { coachTeam, meta } from './coachview.js';
import { coachView, coachAction } from './mycoach.js';
import { touch } from './training.js';
import { arts } from './ui.js';
import { computeCoach } from './coach.js';
import { computeMeta } from './meta.js';
import { buildModel } from './promodel.js';
import { renderDock, dockAction, stageAction, celebrate } from './voice.js';
import { coachImg, COACH_MOODS, splash } from './core.js';
import { mgAction } from './matchgoals.js';
import { todayView, todayAction } from './today.js';
import { fundView, fundAction, playerHtml } from './fundview.js';
import { masteryView, msAction } from './mastery.js';
import { ytPlayerHtml } from './videos.js';
import { decideView, decideAction } from './decisions.js';
import { watchDraw } from './draw.js';
import { mmAction } from './minimapview.js';
import { compsView, compsAction } from './compsview.js';
import { goalModal, METRICS, habitRule, addGoal, removeGoal, reviewMessages, toggleFocus, rtToggle } from './plan.js';
import { progressView, weeklyReport } from './progress.js';
import { setNote, toggleDone } from './review.js';
import { startLive, startSim, stopSim, clearDraft } from './lcu.js';
import { teamView, teamAction } from './team.js';
import { openCk, closeCk, cycleCk, ckForMe, CK_TABS } from './champdock.js';
import { duiAction, speak } from './lolpick.js';
import { loadOg } from './opggdata.js';
import { lmOpen, lmClose } from './lmdata.js';
import { loAction, syncHover, myChamp } from './loadout.js';
import { mountCharts } from './gfx.js';
import { evaluatePlans, activePlan } from './plans.js';
import { patchesView, startPatches, selectPatch } from './patchview.js';
import { learnView } from './learn.js';
import { keyboardSupport } from './keyboard.js';
import { whatifOpen, whatifAction } from './whatif.js';
import { endHtml, worthShowing } from './endgame.js';
import { countUp, initTilt } from './motion.js';
import { groupView } from './groupview.js';
import { musicSync, musicVolume, musicTest, musicInfo } from './music.js';
import { wrappedView, wrappedAfter, wrappedAction, wrappedProgress, closeStory, wrapYear } from './wrappedview.js';
import { notesView, addNote, delNote, setGoalNote } from './notesview.js';
import { encycView } from './champview.js';
import { ensureBuilds } from './probuilds.js';
import { recView, recAction, recCfg, enterRec, initRecView, startRecorder, refresh as refreshRec } from './recview.js';
import { loadMe, setMe, setLineup, setMainRole, toggleParty, setSlotRole, suggestRoleSwaps, sessionModal, meChip } from './me.js';
import { saveCurrentDraft, loadSavedDraft, deleteSavedDraft } from './draft.js';
import { say } from './voice.js';
import { matchModal } from './matchview.js';
import { overviewDeep, synergyDeep, threatsPanel, macroDeep } from './teamdeep.js';
import { playerDeepHtml } from './playerdeep.js';
import { matchesView, mlAction } from './matchlist.js';
import { boardView, initBoard } from './board.js';
import { duelView, duelAction, duelInput } from './duel.js';
import { loldleView, loldleAction, loldleInput, loldleEnter, loldleAfter } from './loldleview.js';
import { aimView, aimAfter } from './aimview.js';
import { dodgeView, dodgeAfter } from './dodgeview.js';

const $ = (s) => document.querySelector(s);
window.__lta = { S, showEnd: (id) => showEnd(id), go: (v) => { S.view = v; render(); }, render: (f) => render(f), closeModal: () => closeModal() }; // para las pruebas automáticas
let cfg = null;
let notice = null; // {kind, text}

// Estructura de la app por cosas (partidas, equipo, campeones, mapa…). Draft es el botón grande.
// Al pasar el ratón por una sección se despliegan todas sus pantallas, así no hay que adivinar dónde está cada una.
const SECTIONS = [
  { id: 'home', label: 'Inicio', icon: 'star', tabs: [['today', 'Hoy']] },
  { id: 'play', label: 'Draft', icon: 'swords', tabs: [['draft', 'Draft en vivo'], ['duel', 'Duelo contra IA'], ['comps', 'Composiciones']] },
  { id: 'train', label: 'Entrenar', icon: 'target', tabs: [['mastery', 'Maestría'], ['coach', 'Coach'], ['basics', 'Fundamentos'], ['decide', '¿Qué harías?'], ['learn', 'Guía de comps'], ['loldle', 'LoLdle'], ['aim', 'Puntería'], ['dodge', 'Esquivar']] },
  { id: 'games', label: 'Partidas', icon: 'clock', tabs: [['matches', 'Historial'], ['rec', 'Grabaciones']] },
  { id: 'squad', label: 'Equipo', icon: 'users', tabs: [['overview', 'Resumen'], ['players', 'Jugadores'], ['progress', 'Progreso'], ['synergy', 'Sinergias'], ['group', 'Noches y LP'], ['macro', 'Macro'], ['analysis', 'Análisis'], ['wrapped', `Wrapped ${wrapYear()}`]] },
  { id: 'bible', label: 'Campeones', icon: 'skull', tabs: [['champions', 'Tus campeones'], ['team', 'Tier list'], ['encyc', 'Enciclopedia'], ['meta', 'Meta pro'], ['patches', 'Parches']] },
  { id: 'maps', label: 'Mapa', icon: 'map', tabs: [['board', 'Mapa']] },
  { id: 'settings', label: 'Ajustes', icon: 'sliders', tabs: [['settings', 'Ajustes']] },
];
// qué hay en cada pantalla, en pocas palabras (se lee en el desplegable del menú)
const MENU_HINT = {
  today: 'Qué aprender o practicar ahora', draft: 'Qué coger y qué banear', duel: 'Practica el draft', comps: 'Alineaciones para vosotros cinco',
  mastery: 'Aprende un campeón paso a paso', coach: 'Tu plan: qué mejorar, cómo y si funciona', analysis: 'Dónde se pierden vuestras partidas', basics: 'Lecciones desde cero', decide: 'Decide en momentos de tus partidas', learn: 'Cómo se juega cada composición', loldle: 'Adivina el campeón del día', aim: 'Entrena el ratón', dodge: 'Modo dopamina',
  matches: 'Todas vuestras partidas', rec: 'Vídeos de tus partidas', notes: 'Vuestras notas',
  overview: 'Cómo vais como equipo', players: 'Estadísticas de cada uno', progress: 'Cómo habéis cambiado', synergy: 'Con quién ganáis más', group: 'Rango, horarios y rachas', macro: 'Dragones, barones y torres', wrapped: 'Vuestro año en imágenes',
  champions: 'Cuáles jugar y cuáles evitar', team: 'Comodidad de cada jugador', encyc: 'Habilidades, builds y matchups', meta: 'Lo que juegan los profesionales', patches: 'Buffs y nerfs',
  board: 'Dibuja jugadas y mira wards',
};
const NAV_ICON = { dodge: 'target', aim: 'target', mastery: 'star', loldle: 'star', team: 'users', draft: 'swords', duel: 'target', rec: 'eye', coach: 'user', analysis: 'bars', notes: 'calendar', decide: 'target', basics: 'star', today: 'star', overview: 'grid', matches: 'clock', players: 'users', progress: 'bars', board: 'map', synergy: 'link', group: 'users', macro: 'tower', meta: 'flame', patches: 'refresh', encyc: 'skull', champions: 'star', learn: 'target', settings: 'sliders' };
const sectionOf = (v) => SECTIONS.find((x) => x.tabs.some((t) => t[0] === v)) || SECTIONS[0];
S.sub = S.sub || {};
const TITLES = {
  dodge: ['Esquivar', 'Aguanta sin que te den'],
  aim: ['Puntería', 'Precisión, rapidez y elegir objetivo con el ratón'],
  loldle: ['LoLdle', 'Adivina el campeón: el reto de hoy es el mismo para los cinco'],
  board: ['Mapa estratégico', 'Dibuja jugadas, simula visión y descubre dónde poner wards'], duel: ['Duelo de draft', 'Drafta contra una IA y mira quién saca la mejor composición'],
  progress: ['Progreso', 'Evolución, sesiones y visión'],
  decide: ['¿Qué harías?', 'Momentos de tus partidas: decide antes de ver cómo acabaron'],
  mastery: ['Maestría', 'El campeón que quieres aprender, nivel a nivel'],
  basics: ['Fundamentos', 'El juego desde abajo, en orden y a tu ritmo'],
  today: ['Hoy', 'Una cosa que aprender o practicar ahora'],
  overview: ['Resumen del equipo', 'Visión global de vuestro premade'], players: ['Jugadores', 'Estadísticas individuales y pool de campeones'],
  synergy: ['Sinergias', 'Qué combinaciones os hacen ganar'], champions: ['Campeones', 'Qué jugar, qué evitar y qué banear'], draft: ['Draft', 'Simula una composición y mide cómo la sabéis jugar'], coach: ['Coach', 'Tu plan individual: qué mejorar, cómo hacerlo y si funciona'], analysis: ['Análisis del equipo', 'Dónde se pierden las partidas, dónde flojeáis y qué mejorar'], meta: ['Meta profesional', 'Composiciones que dominan en competición y cómo contestarlas'],
  team: ['Equipo', 'Tier list de cada jugador por posición, cómo repartiros y cómo ampliar la champion pool'],
  comps: ['Composiciones', 'Drafts y posiciones recomendados según la champion pool de los cinco'],
  notes: ['Cuaderno', 'Tus notas de entrenamiento, partidas y grabaciones en un solo sitio'], encyc: ['Enciclopedia', 'Aprende cada campeón: habilidades, build, matchups, composición y parches'], rec: ['Grabaciones', 'Graba tus partidas automáticamente y revísalas con los momentos importantes'], patches: ['Parches', 'Notas oficiales de Riot y cómo afectan a vuestros campeones'], learn: ['Aprender', 'Composiciones: cómo se juegan, contra qué pierden y cómo se contrarrestan'],
  group: ['Noches y LP', 'Cuándo jugáis, cuándo parar y cómo va el rango'],
  wrapped: ['Wrapped', 'Vuestro año en la Grieta, en imágenes para subir a historias'],
  matches: ['Partidas', 'Historial de partidas premade'], macro: ['Macro', 'Objetivos y ritmo de partida'], settings: ['Ajustes', 'API, región y datos'],
};
const RF = [['all', 'Todo'], ['30', '30 días'], ['90', '90 días'], ['180', '6 meses']];
const QF = [['all', 'Todas'], ['440', 'Flex'], ['420', 'Solo/Dúo'], ['normal', 'Normales'], ['700', 'Clash']];

function setLoading(on, msg, pct) {
  const l = $('#loading');
  l.classList.toggle('on', on);
  if (msg != null) $('#load-msg').textContent = msg;
  if (pct != null) $('#load-bar').style.width = pct + '%';
}

// interruptor de la grabación automática, siempre a mano en la barra de arriba (activado por defecto)
function recToggle() {
  const st = S.rc && S.rc.status, on = st && st.cfg ? !!st.cfg.enabled : true, ph = st && st.state ? st.state.phase : '';
  const lab = ph === 'recording' ? '● Grabando…' : on ? 'Grabar mis partidas' : 'Grabación desactivada';
  return `<label class="ng-tog ${on ? 'on' : ''} ${ph === 'recording' ? 'rec' : ''}" title="Graba la partida automáticamente cuando empieza y la guarda con sus momentos clave"><input type="checkbox" data-rc="toggle" ${on ? 'checked' : ''}><span class="sw"></span><span>${lab}</span></label>`;
}
function nav() {
  const cur = sectionOf(S.view);
  S.sub[cur.id] = S.view;
  // barra superior como la del cliente: secciones arriba y sus pestañas debajo; Draft es el botón grande
  const menu = (x) => `<div class="nvm">${x.tabs.map(([v, l]) => `<button class="nvi ${S.view === v ? 'on' : ''}" data-view="${v}"><b>${l}</b><small>${MENU_HINT[v]}</small></button>`).join('')}</div>`;
  $('#nav').innerHTML = SECTIONS.filter((x) => x.id !== 'play' && x.id !== 'settings').map((x) => `<div class="nvw"><button class="nv ${cur === x ? 'on' : ''}" data-view="${S.sub[x.id] || x.tabs[0][0]}">${x.label}</button>${x.tabs.length > 1 ? menu(x) : ''}</div>`).join('');
  const play = $('#hx-play');
  if (play) {
    play.classList.toggle('on', cur.id === 'play');
    $('#hx-menu').innerHTML = menu(SECTIONS.find((x) => x.id === 'play'));
  }
  const sub = $('#subnav');
  if (sub) sub.innerHTML = cur.tabs.length > 1 ? cur.tabs.map(([v, l]) => `<button class="${S.view === v ? 'on' : ''}" data-view="${v}">${l}</button>`).join('') : '';
  const rt = $('#rectog');
  if (rt) rt.innerHTML = recToggle();
  // fondo: el splash de tu campeón principal
  const sp = $('#splash'), pl = S.T && S.T.players && S.T.players[S.me != null ? S.me : 0];
  if (sp && pl && pl.main && S.champs[pl.main]) sp.style.backgroundImage = `url(https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${S.champs[pl.main].id}_0.jpg)`;
  const sy = S.sync && S.sync.running && S.sync.total ? `<div class="sy"><div class="sy-b"><i style="width:${Math.round((S.sync.done / S.sync.total) * 100)}%"></i></div><small>Sincronizando historial · ${S.sync.done}/${S.sync.total}</small></div>` : '';
  $('#status').innerHTML = meChip() + `<button class="icon-btn ${S.view === 'settings' ? 'on' : ''}" data-view="settings" title="Ajustes">${V.icon('sliders')}</button><i class="dot ${S.demo ? 'demo' : 'live'}"></i><div><b>${S.demo ? 'Modo DEMO' : 'Datos en vivo'}</b><small>${S.demo ? 'Datos sintéticos' : 'Riot API · ' + esc(S.platform.toUpperCase())}</small>${sy}</div>`;
}

// Filtros visibles solo donde afectan a los datos de la pestaña
const FILTER_QUEUE = ['overview', 'progress', 'group', 'coach', 'players', 'synergy', 'champions', 'draft', 'comps', 'matches', 'macro'];
const FILTER_MIN = ['overview', 'coach', 'matches', 'macro'];
const HERO = { play: 'Braum', home: 'Garen', squad: 'Braum', bible: 'Ryze', games: 'Draven', maps: 'Teemo', train: 'LeeSin', settings: 'Heimerdinger' };
const VIEW_ART = {
  overview: 'Garen', players: 'Yasuo', progress: 'Kayle', synergy: 'Rakan', group: 'Soraka', macro: 'Shyvana', champions: 'Jhin', team: 'Ashe', encyc: 'Ryze',
  meta: 'Azir', patches: 'Viktor', matches: 'Draven', rec: 'Jinx', mastery: 'Yone', coach: 'LeeSin', basics: 'Lux', decide: 'Zed', loldle: 'Teemo', aim: 'Caitlyn', comps: 'Orianna', settings: 'Heimerdinger',
};
// la cabecera con arte se encoge al bajar para dejar sitio (solo si hay recorrido de sobra, para que no parpadee)
function onViewScroll() {
  const v = $('#view'), on = document.body.classList.contains('scrolled');
  if (!on && v.scrollTop > 90 && v.scrollHeight - v.clientHeight > 320) document.body.classList.add('scrolled');
  else if (on && v.scrollTop < 8) document.body.classList.remove('scrolled');
}
function topbar() {
  // en el draft y en el duelo la cabecera con filtros sobra: pantalla limpia, como el champ select del juego
  const bare = S.view === 'draft' || S.view === 'duel' || S.view === 'learn' || S.view === 'wrapped' || S.view === 'analysis' || S.view === 'aim' || S.view === 'dodge';
  $('#top').style.display = bare ? 'none' : '';
  if (bare) { $('#top').innerHTML = ''; return; }
  const [t, s] = TITLES[S.view];
  const q = FILTER_QUEUE.includes(S.view), m = FILTER_MIN.includes(S.view);
  const queue = q ? `<div class="seg" title="Tipo de cola">${QF.map(([v, l]) => `<button class="${S.filters.queue === v ? 'on' : ''}" data-queue="${v}">${l}</button>`).join('')}</div>` : '';
  const range = q ? `<div class="seg" title="Periodo">${RF.map(([v, l]) => `<button class="${S.filters.range === v ? 'on' : ''}" data-range="${v}">${l}</button>`).join('')}</div>` : '';
  const pset = [...new Set(S.matches.map((x) => x.version).filter(Boolean))].sort((a, b) => parseFloat(b.replace('.', '')) - parseFloat(a.replace('.', '')));
  const patch = q && pset.length > 1 ? `<select class="sel" id="patchSel" title="Parche"><option value="all">Todos los parches</option>${pset.map((v) => `<option value="${v}" ${S.filters.patch === v ? 'selected' : ''}>Parche ${v}</option>`).join('')}</select>` : '';
  const min = m ? `<div class="seg" title="Mínimo de jugadores del premade en la partida"><span class="seg-l">Premade ≥</span>${[2, 3, 4, 5].map((n) => `<button class="${S.filters.min === n ? 'on' : ''}" data-min="${n}">${n}</button>`).join('')}</div>` : '';
  const refresh = S.view === 'meta' ? '<button class="icon-btn" data-act="reload-meta" title="Actualizar meta">' + V.icon('refresh') + '</button>' : S.view === 'settings' ? '' : '<button class="icon-btn" data-act="refresh" title="Actualizar datos">' + V.icon('refresh') + '</button>';
  const art = VIEW_ART[S.view] || HERO[sectionOf(S.view).id];
  $('#top').style.setProperty('--art', art ? `url(https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${art}_0.jpg)` : 'none');
  const sec = sectionOf(S.view), subtabs = false ? `<div class="subtabs">${sec.tabs.map(([v, l]) => `<button class="${S.view === v ? 'on' : ''}" data-view="${v}">${l}</button>`).join('')}</div>` : '';
  $('#top').innerHTML = `<div class="tt"><small class="kick">${esc(sec.label)}</small><h1>${t}</h1><p>${s}</p></div><div class="filters">${queue}${range}${patch}${min}${refresh}</div>${subtabs}`;
}

function banner() {
  const b = $('#banner');
  if (!notice) { b.className = 'banner'; b.innerHTML = ''; return; }
  b.className = 'banner on ' + notice.kind;
  b.innerHTML = `<span>${notice.text}</span><button data-view="settings">Configurar API key</button><button data-act="dismiss">×</button>`;
}

async function accents() {
  const pl = S.T.players;
  S.accent = await Promise.all(pl.map((p) => palette(p.main)));
}

try { S.dockHidden = localStorage.getItem('dockHidden') === '1'; } catch { /* ignore */ }
COACH_MOODS.forEach((m) => { new Image().src = coachImg(m); }); // precarga de expresiones

export async function render(keep) {
  if (S.view === 'plan') { S.view = 'coach'; S.ct = 'goals'; } // «Mi plan» ahora es una pestaña del Coach
  const prevScroll = $('#view').scrollTop;
  nav(); topbar(); banner();
  const el = $('#view');
  let html = '';
  try {
    if (S.view === 'settings') html = V.settings(cfg);
    else if (S.view === 'patches') html = patchesView();
    else if (S.view === 'learn') html = learnView();
    else if (S.view === 'rec') html = recView();
    else if (S.view === 'loldle') html = loldleView();
    else if (S.view === 'aim') html = aimView();
    else if (S.view === 'dodge') html = dodgeView();
    else if (S.view === 'notes') html = notesView();
    else if (S.view === 'wrapped') html = wrappedView();
    else if (S.view === 'team') html = teamView();
    else if (S.view === 'comps') html = compsView();
    else if (S.view === 'encyc') html = encycView(() => render(true));
    else if (S.view === 'today') html = S.T ? todayView() : '';
    else if (S.view === 'coach') html = S.T ? coachView() : '';
    else if (S.view === 'basics') html = fundView();
    else if (S.view === 'mastery') html = masteryView(() => render(true));
    else if (S.view === 'decide') html = S.T ? decideView() : '';
    else if (!S.T.games.length) html = '<div class="empty big">No hay partidas con este filtro. Prueba con «Todas» o reduce el mínimo de premade.</div>';
    else html = S.view === 'draft' ? draft() : S.view === 'analysis' ? coachTeam() : S.view === 'progress' ? progressView() : S.view === 'group' ? groupView() : S.view === 'matches' ? matchesView() : S.view === 'board' ? boardView() : S.view === 'duel' ? duelView() : S.view === 'meta' ? meta() : V[S.view]();
    if (S.view !== 'settings' && S.view !== 'board' && S.view !== 'duel' && S.view !== 'wrapped' && S.view !== 'today' && S.view !== 'basics' && S.view !== 'decide' && S.T.games.length) html += deepExtra(S.view);
  } catch (e) { console.error(e); html = `<div class="empty big">Error al dibujar la vista: ${esc(e.message)}</div>`; }
  // Un <video> que se quita del DOM sigue sonando: al repintar hay que pararlo y soltarlo, o se oye el audio de un vídeo que ya no se ve
  const oldV = el.querySelector('video');
  if (oldV && S.view === 'rec' && S.rc.sel && keep) S.rc.resume = { t: oldV.currentTime, play: !oldV.paused, id: S.rc.sel }; // al repintar, el vídeo sigue por donde iba
  el.querySelectorAll('video').forEach((v) => { try { v.pause(); v.removeAttribute('src'); v.load(); } catch { /* ya liberado */ } });
  if (S.me == null && S.profiles && S.profiles.length && !S.demo && S.view !== 'board') html = `<div class="me-banner"><span><b>¿Quién eres?</b> Elígelo para que la app se centre en ti: tus picks, tus hábitos y tu plan.</span><button class="btn primary" data-act="session">Elegir</button></div>` + html;
  try {
    // en la ficha de un campeón, las cabeceras llevan el arte de ese campeón (no el de tus campeones más jugados)
    const viewed = S.view === 'encyc' && S.ce && S.ce.sel && S.champs[S.ce.sel] ? splash(S.ce.sel) : null;
    (viewed ? [viewed, viewed, viewed, viewed, viewed, viewed] : arts(S.me != null ? S.me : 0)).forEach((u, i) => el.style.setProperty('--a' + i, `url(${u})`));
  } catch { /* sin ilustraciones */ }
  el.innerHTML = html + `<footer class="legal pg-legal">Premade Analytics is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</footer>`;
  el.classList.remove('in'); if (!keep) { void el.offsetWidth; el.classList.add('in'); }
  document.body.classList.toggle('v-board', S.view === 'board');
  document.body.classList.toggle('v-home', S.view === 'overview');
  document.body.classList.toggle('v-today', S.view === 'today');
  if (S.view === 'board') initBoard();
  mountCharts(el);
  if (!keep) countUp(el);
  if (S.view === 'loldle') loldleAfter();
  if (S.view === 'aim') aimAfter(() => render(true));
  if (S.view === 'dodge') dodgeAfter(() => render(true));
  if (S.view === 'wrapped') wrappedAfter(() => { if (S.view === 'wrapped') render(true); }); else closeStory();
  if (S.view === 'patches') startPatches(() => render(true));
  if (S.view === 'rec') { enterRec(); initRecView(); }
  renderDock();
  el.scrollTop = keep ? prevScroll : 0;
  if (!keep) document.body.classList.remove('scrolled');
  el.onscroll = onViewScroll;
}

function deepExtra(v) {
  try {
    if (v === 'overview') return overviewDeep();
    if (v === 'players') return playerDeepHtml(S.player);
    if (v === 'synergy') return synergyDeep();
    if (v === 'champions') return threatsPanel();
    if (v === 'macro') return macroDeep();
  } catch (e) { console.error(e); return '<div class="empty">Error en el análisis ampliado: ' + esc(e.message) + '</div>'; }
  return '';
}

async function recompute() { compute(); S.C = computeCoach(); await accents(); render(); }

async function boot(force) {
  setLoading(true, 'Conectando con Riot…', 3);
  cfg = await window.api.getConfig();
  S.sugLog = cfg.sugLog || [];
  S.cfgLcu = { hover: cfg.lcuHover !== false };
  S.music = { ...S.music, on: cfg.musicOn !== false, vol: typeof cfg.musicVol === 'number' ? cfg.musicVol : 0.35 };
  setTimeout(() => musicInfo().then(() => { if (S.view === 'settings') render(true); }), 3000);
  S.lcu.on = !!cfg.lcuEnabled; startLive(() => { if (S.view === 'draft') render(true); }, () => { closeStory(); if ($('#modal .endg, #modal .whatif')) closeModal(); S.view = 'draft'; S.dtab = 'now'; render(); });
  startRecorder(() => { if (S.view === 'rec') render(true); render(true); });
  refreshRec().then(() => nav()).catch(() => {}); // estado de la grabación para el interruptor del menú
  if (!window.__recNavPoll) window.__recNavPoll = setInterval(() => { if (!document.hidden) refreshRec().then(() => nav()).catch(() => {}); }, 6000);
  if (!S.ver) {
    try {
      const dd = await window.api.ddragon();
      S.ver = dd.version; S.champs = dd.champions; S.runes = dd.runes || {}; S.items = dd.items || {}; S.runeEn = dd.runeEn || {}; S.itemEn = dd.itemEn || {};
    } catch { setLoading(true, 'No se pudo cargar Data Dragon. Comprueba tu conexión a Internet.', 0); return; }
  }
  loadOg(() => { if (['draft', 'encyc', 'settings'].includes(S.view)) render(true); });
  if (!S.prof && window.api.champProfiles) window.api.champProfiles().then((r) => { if (r.ok) { S.prof = r.data; if (S.view === 'draft') render(true); } }).catch(() => {});
  const res = await window.api.loadTeam({ force });
  let data;
  if (res.ok) { data = res.data; S.demo = false; notice = null; }
  else {
    data = makeDemo(); S.demo = true;
    const why = res.code === 'AUTH' ? 'La API key es inválida o ha caducado (las Development Keys duran 24 h).' : res.code === 'NETWORK' ? 'No hay conexión con la API de Riot.' : esc(res.message || 'Error desconocido');
    notice = { kind: 'warn', text: `<b>Modo DEMO.</b> ${why}` };
  }
  S.sync = { running: !S.demo && !!(data.sync && data.sync.total), done: 0, total: (data.sync && data.sync.total) || 0 };
  S.profiles = data.profiles; S.roster = data.roster || data.profiles; S.bench = cfg.bench || []; S.lineup = cfg.lineup || []; S.matches = data.matches;
  if (data.errors && data.errors.length) notice = { kind: 'warn', text: data.errors.map(esc).join(' · ') }; S.platform = data.platform || cfg.platform; S.fetchedAt = data.fetchedAt;
  prepare();
  loadMe();
  compute();
  S.C = computeCoach();
  await accents();
  setLoading(false);
  render();
  S.meAsked = true; // ya no se abre un diálogo que tapa todo: arriba sale una franja para elegir quién eres
  if (!S.sync.running) startExtras();
  else if (!S.M) loadMeta();
}

// Datos que se cargan en segundo plano: meta profesional y timelines de las partidas
let extrasRun = 0;
function loadMeta() {
  S.metaState = 'loading';
  window.api.loadMeta().then((r) => {
    if (r.ok) {
      const all = r.data.games || [], cut = new Date(Date.now() - 60 * 86400e3).toISOString().slice(0, 10);
      const recent = all.filter((g) => String(g.d).slice(0, 10) >= cut);
      S.proGames = all;
      S.M = computeMeta({ ...r.data, games: recent.length >= 100 ? recent : all.slice(0, 600), stale: r.stale });
      S.metaState = 'ok';
      try { S.PM = buildModel(all); } catch { S.PM = null; }
      ensureBuilds(() => { if (S.view === 'encyc') render(true); }); // las builds pro se descargan en segundo plano
    } else S.metaState = 'error';
    if (S.view === 'meta' || S.view === 'duel') render(true);
  }).catch(() => { S.metaState = 'error'; if (S.view === 'meta') render(true); });
}
async function startExtras() {
  const run = ++extrasRun;
  if (!S.M) loadMeta();
  if (S.demo) { S.tl = { done: 0, total: 0, running: false }; S.C = computeCoach(); if (S.view === 'coach') render(true); return; }
  // primero las partidas del propio jugador (también en solo), luego las del grupo
  const mineId = (m) => S.me != null && m.members.some((x) => x.pi === S.me);
  const ids = [...new Set([...S.matches.filter(mineId), ...S.matches.filter((m) => m.n >= 2)].map((m) => m.id))].slice(0, 1000);
  S.tl = { done: 0, total: ids.length, running: true };
  if (S.view === 'coach') render(true);
  const r = await window.api.loadTimelines(ids);
  if (run !== extrasRun) return;
  S.tl.running = false;
  if (tlTimer) clearTimeout(tlTimer);
  applyTl(true);
  if (r.ok) for (const m of S.matches) if (r.data && r.data[m.id]) m.tl = r.data[m.id];
  S.C = computeCoach();
  if (['today', 'decide', 'overview', 'coach', 'analysis', 'progress', 'plan', 'macro'].includes(S.view)) render(true);
  celebrate();
}
// Sincronización del historial en segundo plano: llegan trozos de partidas y se aplican por lotes
let syncBuf = [], syncTimer = null;
async function applySync() {
  syncTimer = null;
  const have = new Set(S.matches.map((m) => m.id));
  const fresh = syncBuf.splice(0).filter((m) => !have.has(m.id));
  if (!fresh.length) return;
  S.matches.push(...fresh);
  prepare(); compute(); S.C = computeCoach();
  await accents();
  render(true);
}
initTilt();
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-yt]'); if (b) { const m = $('#modal'); m.innerHTML = ytPlayerHtml(b.dataset.yt, b.dataset.ytt); m.classList.add('on'); pickCtx = {}; } });
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-mainrole-set]'); if (b) { const [i, role] = b.dataset.mainroleSet.split(':'); setMainRole(+i, role); } });
window.api.onSync((p) => {
  S.sync = { running: true, done: p.done, total: p.total };
  document.body.classList.add('syncing');
  if (p.matches && p.matches.length) { syncBuf.push(...p.matches); if (!syncTimer) syncTimer = setTimeout(applySync, 3000); }
  nav();
});
window.api.onSyncDone(async (p) => {
  S.sync.running = false;
  document.body.classList.remove('syncing');
  if (syncTimer) clearTimeout(syncTimer);
  await applySync();
  nav();
  if (p.ok) startExtras();
  else if (p.error === 'AUTH') { notice = { kind: 'warn', text: '<b>La API key ha dejado de ser válida</b> durante la sincronización. Se muestran las partidas ya descargadas.' }; render(true); }
});
// ---------- fin de partida ----------
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
// pide a Riot las partidas nuevas sin pantalla de carga
async function quietSync() {
  if (S.demo || (S.sync && S.sync.running)) return;
  const res = await window.api.loadTeam({ force: false }).catch(() => null);
  if (!res || !res.ok) return;
  syncBuf.push(...res.data.matches);
  await applySync();
  if (!(res.data.sync && res.data.sync.total)) await startExtras();
}
const recById = (id) => (S.rc.list || []).find((r) => r.id === id);
const ready = (rec) => !!(rec && rec.matchId && S.matches.some((m) => m.id === rec.matchId && m.tl));
function paintEnd(id, waiting) {
  const rec = recById(id), card = $('#modal .endg');
  if (rec && card && card.dataset.rec === id) { $('#modal').innerHTML = endHtml(rec, { waiting }); $('#modal .endg').dataset.rec = id; }
}
export function showEnd(id) {
  const rec = recById(id), m = $('#modal');
  if (!rec || m.classList.contains('on')) return false;
  m.innerHTML = endHtml(rec); m.querySelector('.endg').dataset.rec = id; m.classList.add('on'); pickCtx = {};
  return true;
}
window.api.onRecDone(async (p) => {
  await refreshRec().catch(() => {});
  if (!worthShowing(recById(p.id))) return;
  showEnd(p.id);
  // Riot tarda un poco en publicar la partida: se mira varias veces
  for (const wait of [45e3, 60e3, 90e3, 180e3]) {
    await pause(wait);
    if (ready(recById(p.id))) break;
    await quietSync();
    await refreshRec().catch(() => {});
    paintEnd(p.id, true);
  }
  paintEnd(p.id, false);
  // de paso se lee el minimapa, para que el análisis y el repaso ya lo tengan (nunca mientras se graba otra partida)
  const rec = recById(p.id), st = await window.api.recStatus().catch(() => null);
  if (rec && rec.matchId && st && st.state.phase !== 'recording' && !(await window.api.minimapGet(rec.matchId).catch(() => true))) window.api.minimapRun(rec.id).catch(() => {});
});

// Las timelines llegan por trozos: Coach y Progreso se van rellenando mientras se descargan
let tlBuf = {}, tlTimer = null;
function applyTl(force) {
  tlTimer = null;
  const buf = tlBuf; tlBuf = {};
  let n = 0;
  for (const m of S.matches) if (buf[m.id]) { m.tl = buf[m.id]; n++; }
  if (!n || force) return;
  S.C = computeCoach();
  if (['coach', 'progress'].includes(S.view) || (S.view === 'overview' && document.querySelector('.cl-loading, .sala-wait'))) render(true); // en Inicio solo mientras falte la gráfica
}
window.api.onTlChunk((p) => { Object.assign(tlBuf, p.data); if (!tlTimer) tlTimer = setTimeout(() => applyTl(false), 2000); });
window.api.onTlProgress((p) => { S.tl = { ...(S.tl || {}), done: p.done, total: p.total, running: true }; if (S.view === 'coach' && !(S.C && S.C.ready)) render(true); });

// ---------- buscador del menú: secciones, temas y campeones ----------
const KW = { decide: 'qué harías decisiones momentos oleada rotar objetivo mapa practicar', basics: 'fundamentos aprender básico oleadas congelar empujar visión objetivos vídeos youtube principiante', comps: 'composiciones draft recomendado posiciones champion pool picks orden', loldle: 'loldle adivina campeón wordle reto diario habilidad splash historia', team: 'equipo comodidad tier list flex champion pool campeones probar', overview: 'resumen inicio para ti', coach: 'coach entrenamiento hábitos solo', plan: 'plan objetivos entrenar', draft: 'draft selección picks asesor cambios de rol flex', duel: 'duelo ia draft', notes: 'cuaderno notas', matches: 'partidas análisis diagnóstico', rec: 'grabaciones vídeo captura replay marcadores', players: 'jugadores hábitos', progress: 'progreso evolución', board: 'mapa muertes wards arbustos visión', synergy: 'sinergias dúos', macro: 'macro objetivos horarios', meta: 'meta pro profesional composiciones', patches: 'parches notas buffs nerfs cambios', champions: 'tus campeones qué jugar', encyc: 'enciclopedia campeón habilidades runas builds objetos hechizos consejos', learn: 'aprender composiciones teoría glosario poke engage', settings: 'ajustes api key región' };
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function searchGo(q) {
  const n = norm(q).trim(), out = [];
  if (!n) return out;
  for (const sec of SECTIONS) for (const [v, l] of sec.tabs) if (norm(`${l} ${sec.label} ${KW[v] || ''}`).includes(n)) out.push({ t: l, s: sec.label, view: v });
  for (const c of Object.values(S.champs)) if (out.length < 14 && (norm(c.name).includes(n) || norm(c.nameEn).includes(n))) out.push({ t: c.name, s: 'Campeón · ficha completa', champ: c.key });
  return out.slice(0, 12);
}
function showSearch(q) {
  const el = document.getElementById('gsr');
  if (!el) return;
  const r = searchGo(q);
  el.innerHTML = r.length ? r.map((x) => `<button class="gs-r" data-gs="${x.view ? 'view:' + x.view : 'champ:' + x.champ}"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></button>`).join('') : (q.trim() ? '<div class="gs-e">Sin resultados</div>' : '');
}

// ---------- eventos ----------
// todo lo que reacciona a un clic (lo usa también el teclado)
const CLICKABLE = '[data-ms],[data-view],[data-go],[data-queue],[data-range],[data-min],[data-role],[data-pn],[data-pv],[data-pa],[data-act],[data-toggle],[data-pick],[data-set],[data-clear],[data-use],[data-dock],[data-ck],[data-dui],[data-stage],[data-plan],[data-prog],[data-dload],[data-ddel],[data-match],[data-ml],[data-duel],[data-section],[data-learn],[data-pt],[data-rc],[data-ce],[data-mcp],[data-lm],[data-lo],[data-ld],[data-mm],[data-mvt],[data-cp],[data-tm],[data-nt],[data-gs],[data-wi],[data-wr],[data-today],[data-fu],[data-dc]';
keyboardSupport(CLICKABLE);
watchDraw(); // pizarra sobre los vídeos y mapas de repaso
// al elegir una pantalla en el desplegable, se cierra hasta que se mueve el ratón (si no, se quedaría tapando lo elegido)
document.addEventListener('click', (e) => {
  if (!e.target.closest('.nvm')) return;
  document.activeElement?.blur();
  document.body.classList.add('menu-shut');
  setTimeout(() => document.addEventListener('mousemove', () => document.body.classList.remove('menu-shut'), { once: true }), 300);
}, true);
document.addEventListener('click', async (e) => {
  if (e.target.id === 'modal') return closeModal();
  const t = e.target.closest(CLICKABLE);
  if (!t) return;
  const d = t.dataset;
  if (d.gs) { const [k, v] = d.gs.split(':'); if (k === 'view') S.view = v; else { S.view = 'encyc'; S.ce.sel = +v; S.ce.error = ''; } const g = document.getElementById('gs'); if (g) g.value = ''; showSearch(''); render(); }
  else if (d.section) { const sec = SECTIONS.find((x) => x.id === d.section); S.view = S.sub[d.section] || sec.tabs[0][0]; render(); }
  else if (d.tm) { teamAction(d.tm); render(true); }
  else if (d.nt) {
    const [k, ...r] = d.nt.split(':'), v = r.join(':');
    if (k === 'add') { const ta = $('#nt-text'); if (ta && addNote(ta.value, $('#nt-tag').value)) ta.value = ''; }
    else if (k === 'tpl') { const ta = $('#nt-text'); if (ta) { ta.value = (ta.value ? ta.value.trimEnd() + String.fromCharCode(10, 10) : '') + v + ' '; ta.focus(); } return; }
    else if (k === 'del') delNote(v);
    else if (k === 'src') S.nt.src = v;
    else if (k === 'rec') { S.rc.sel = v; S.view = 'rec'; render(); return; }
    render(true);
  }
  else if (d.ce) { const [k, v] = d.ce.split(':'); if (k === 'tab') S.ce.tab = v; else if (k === 'ab') S.ce.ab = v; else if (k === 'sel') { S.ce.sel = +v; S.ce.error = ''; S.ce.tab = 'learn'; } else if (k === 'back') { S.ce.sel = null; S.ce.error = ''; } else if (k === 'retry') S.ce.error = ''; else if (k === 'role') S.ce.role = v; else if (k === 'otpstart') { S.otp.prog = { players: 0, total: 0, otps: 0, rows: S.otp.rows }; window.api.otpStart().then((r) => { if (!r.ok) { S.otp.prog = { error: r.message }; } else if (r.fresh) S.otp.prog = null; render(true); }); } else if (k === 'otpstop') { window.api.otpStop(); S.otp.prog = null; S.otp.state = 'idle'; } render(k === 'sel' ? false : true); }
  else if (d.wr) wrappedAction(d.wr);
  else if (d.wi) { if (d.wi.startsWith('start:')) whatifOpen(d.wi.slice(6)); else whatifAction(d.wi); }
  else if (d.rc) { recAction(d.rc, () => render(true)); }
  else if (d.learn) { S.learn = { id: d.learn }; render(true); }
  else if (d.pv) { selectPatch(d.pv, () => render(true)); }
  else if (d.pa) { const el = document.getElementById(d.pa); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  else if (d.pt) { const [k, v] = d.pt.split(':'); if (k === 'retry') { S.pt.started = false; S.pt.error = ''; } else S.pt[k] = v; render(true); }
  else if (d.fu && d.fu.startsWith('play:')) { const m = $('#modal'); m.innerHTML = playerHtml(d.fu.slice(5)); m.classList.add('on'); pickCtx = {}; }
  else if (d.ms) { if (S.view === 'coach' && d.ms.startsWith('pick:')) S.view = 'mastery'; msAction(d.ms); render(true); }
  else if (d.fu) { fundAction(d.fu); touch(S.me); const here = S.view === 'basics' && /^(done|v|copy|ans|retry)/.test(d.fu); S.view = 'basics'; render(here); }
  else if (d.dc) { decideAction(d.dc); render(d.dc !== 'next'); }
  else if (d.today) { todayAction(d.today); touch(S.me); const home = S.view === 'coach' ? 'coach' : 'today', here = S.view === home && !/^(open|back|start|again|rev|next)/.test(d.today); S.view = home; render(here); }
  else if (d.view) { S.view = d.view; render(); }
  else if (d.mcp !== undefined) { S.mcPlayer = +d.mcp; render(true); }
  else if (d.lm !== undefined) {
    const [a, k, f] = d.lm.split(':');
    if (a === 'open') { lmOpen(+k, +f, { view: S.view, sel: S.ce.sel }); S.view = 'encyc'; S.ce.sel = +k; if (S.ck) S.ck.open = false; render(); }
    else { const was = lmClose(); if (was && was.from) { S.view = was.from.view; S.ce.sel = was.from.sel; } render(); }
  }
  else if (d.view && S.lm && S.lm.detail) { S.lm.detail = null; S.view = d.view; render(); }
  else if (d.go) { const [v, i] = d.go.split(':'); if (v === 'player') { S.view = 'players'; S.player = +i; render(); } }
  else if (d.range) { S.filters.range = d.range; recompute(); }
  else if (d.queue) { S.filters.queue = d.queue; recompute(); }
  else if (d.min) { S.filters.min = +d.min; recompute(); }
  else if (d.role) { S.role = d.role; render(); }
  else if (d.pn) { (S.pth = S.pth || {})[S.role] = d.pn; render(true); }
  else if (d.duel) duelAction(d.duel);
  else if (d.ml) { mlAction(d.ml); render(true); }
  else if (d.match) { const m = $('#modal'); m.innerHTML = matchModal(d.match); m.classList.add('on'); pickCtx = {}; const card = m.querySelector('.modal-card'); if (card) card.scrollTop = 0; }
  else if (d.prog) { const [k, v] = d.prog.split(':'); if (k === 'lp') S.grp.lp = +v; else S.prog[k] = k === 'pi' ? +v : v; render(true); }
  else if (d.dload !== undefined) { loadSavedDraft(+d.dload); render(true); }
  else if (d.ddel !== undefined) { deleteSavedDraft(+d.ddel); render(true); }
  else if (d.dock) dockAction(d.dock);
  else if (d.ck) {
    if (d.ck === 'close') closeCk();
    else if (d.ck.startsWith('tab:')) S.ck.tab = d.ck.slice(4);
    else if (d.ck.startsWith('why:')) { const sgI = S.dui && S.dui.sg ? S.dui.sg.i : null; openCk(d.ck.slice(4), 'why'); S.ck.forRole = sgI != null ? roleOfSlot(sgI) : null; }
    else { openCk(d.ck, 'tips'); S.ck.forRole = null; }
    render(true);
  }
  else if (d.ld) loldleAction(d.ld);
  else if (d.mm) mmAction(d.mm);
  else if (d.mvt) { S.mvTab = d.mvt; const card = t.closest('.mv'); if (card) { card.dataset.tab = d.mvt; card.querySelectorAll('.mv-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.mvt === d.mvt)); card.scrollTop = 0; } }
  else if (d.cp) compsAction(d.cp);
  else if (d.lo) { ensureDraft(); loAction(d.lo, () => { if (S.view === 'draft') render(true); }); }
  else if (d.dui) { ensureDraft(); const was = myChamp(); duiAction(d.dui, { save: saveDraft, closeCk }); render(true); syncHover(was, () => { if (S.view === 'draft') render(true); }); }
  else if (d.stage) stageAction(d.stage);
  else if (d.plan) planAction(d.plan);
  else if (d.pick) { const [side, i] = d.pick.split(':'); openModal(side, +i); }
  else if (d.act === 'session') openSession();
  else if (d.act && d.act.startsWith('coach-')) { coachAction(d.act); touch(S.me); S.view = 'coach'; render(); }
  else if (d.act && d.act.startsWith('me:')) { setMe(+d.act.slice(3)); refreshSession(); }
  else if (d.act && d.act.startsWith('party:')) { toggleParty(+d.act.slice(6)); refreshSession(); }
  else if (d.act === 'save-bench') {
    const bench = [...document.querySelectorAll('.bench-row')].map((r) => ({ gameName: r.querySelector('.pe-n').value.trim(), tagLine: r.querySelector('.pe-t').value.trim().replace(/^#/, '') })).filter((p) => p.gameName && p.tagLine);
    await window.api.setConfig({ bench }); window.location.reload();
  }
  else if (d.act === 'session-ok') { closeModal(); render(true); if (!S.demo && !(S.sync && S.sync.running)) startExtras(); }
  else if (d.act && d.act.startsWith('swaprole:')) { ensureDraft(); const R = suggestRoleSwaps(S.draft), s = R.ok && R.list[+d.act.slice(9)]; if (s) { s.moves.forEach((m) => { S.draft.role[m.i] = m.to; }); saveDraft(); } render(true); }
  else if (d.act && d.act.startsWith('adv:')) { S.adv = { pi: +d.act.slice(4) }; render(true); }
  else if (d.set) { const [side, i, id] = d.set.split(':'); ensureDraft(); const was = myChamp(); S.draft[side][+i] = +id; saveDraft(); closeModal(); if (S.dui) S.dui.sg = null; render(true); syncHover(was, () => { if (S.view === 'draft') render(true); }); }
  else if (d.clear) { const [side, i] = d.clear.split(':'); ensureDraft(); S.draft[side][+i] = null; saveDraft(); render(true); }
  else if (d.act === 'close-modal') closeModal();
  else if (d.act === 'draft-clear') { ensureDraft(); S.draft.ours = [null, null, null, null, null]; saveDraft(); render(true); }
  else if (d.act === 'draft-clear-enemy') { ensureDraft(); S.draft.theirs = [null, null, null, null, null]; saveDraft(); render(true); }
  else if (d.act === 'rec-game') { const st = S.rc.status, skip = !!(st && st.skipGame); await window.api.recSkipGame(!skip); await refreshRec(); nav(); }
  else if (d.act && d.act.startsWith('flex:')) { ensureDraft(); const i = +d.act.slice(5); S.draft.flex[i] = !S.draft.flex[i]; saveDraft(); render(true); }
  else if (d.act === 'opgg-toggle') { cfg.opggEnabled = cfg.opggEnabled === false; window.api.setConfig({ opggEnabled: cfg.opggEnabled }); if (cfg.opggEnabled) window.api.opggStart(); }
  else if (d.act === 'opgg-start') { S.og.prog = { n: 0, total: 0 }; window.api.opggStart(); }
  else if (d.act === 'opgg-stop') { window.api.opggStop(); S.og.prog = null; S.og.st = 'idle'; }
  else if (d.act === 'cd-close') { S.preview = false; render(true); }
  else if (d.act === 'pre-open') { S.preview = true; render(); }
  else if (d.act === 'draft-clear-all') { clearDraft(); render(true); }
  else if (d.act && d.act.startsWith('dplan:')) { S.dplan = d.act.slice(6); render(true); }
  else if (d.act === 'dplan-auto') { S.dplan = S.dplan && S.dplan !== 'auto' ? 'auto' : (S.dplanLast || 'engage'); render(true); }
  else if (d.act && d.act.startsWith('dtab:')) { S.dtab = d.act.slice(5); render(true); }
  else if (d.act === 'draft-suggest') { ensureDraft(); S.dtab = 'now'; S.sugOn = true; S.sugKey = ''; if (S.dui) { S.dui.phaseSel = 'analysis'; S.dui.ctab = 'now'; S.dui.sg = null; } closeCk(); render(true); }
  else if (d.act === 'sug-off') { S.sugOn = false; render(true); }
  else if (d.act === 'flex-toggle') { S.draftFlex = !S.draftFlex; S.sugKey = ''; try { localStorage.setItem('lta_flex', S.draftFlex ? '1' : ''); } catch { /* ignore */ } render(true); }
  else if (d.use !== undefined) { ensureDraft(); const s = ((S.sugRes && S.sugRes.list) || [])[+d.use]; if (s) { S.draft.ours = [...s.picks]; S.draft.role = [...s.roles]; saveDraft(); render(true); } }
  else if (d.toggle !== undefined) t.classList.toggle('open');
  else if (d.act === 'refresh') boot(false);
  else if (d.act === 'reload-meta') { loadMeta(); render(true); }
  else if (d.act === 'copy-report') { try { await navigator.clipboard.writeText(weeklyReport()); say([{ html: '¡Copiado! Pégalo en vuestro Discord.', mood: 'laugh' }]); } catch { say([{ html: 'No he podido copiarlo; selecciona el texto y cópialo a mano.', mood: 'shock' }]); } }
  else if (d.act === 'draft-save') { const n = $('#dname'); saveCurrentDraft(n ? n.value : ''); render(true); }
  else if (d.act === 'save-players') {
    const players = cfg.players.map((p, i) => ({ ...p, gameName: $('#pn' + i).value.trim() || p.gameName, tagLine: $('#pt' + i).value.trim().replace(/^#/, '') || p.tagLine }));
    const r = await window.api.setConfig({ players });
    if (r && r.ok === false) { window.alert('No se han podido guardar los jugadores: ' + r.error); return; }
    S.view = 'overview'; boot(false);
  }
  else if (d.act === 'rebuild') { if (window.confirm('Se volverá a descargar todo el historial. Con una Development Key puede tardar más de media hora. ¿Continuar?')) { S.view = 'overview'; boot(true); } }
  else if (d.act === 'toggle-dock') { S.dockHidden = !S.dockHidden; try { localStorage.setItem('dockHidden', S.dockHidden ? '1' : ''); } catch { /* ignore */ } renderDock(); render(true); }
  else if (d.act === 'dismiss') { notice = null; banner(); }
  else if (d.act === 'sim-start') { ensureDraft(); S.lcu.on = true; startSim(); S.view = 'draft'; }
  else if (d.act === 'sim-stop') { stopSim(); }
  else if (d.act === 'voice-test') { const ok = speak('Hola, soy tu coach. Para top te sugiero Ornn: encaja con vuestro plan de engage y lo dominas. Evita a Jax contra esta composición.'); if (!ok) notice = { kind: 'warn', text: 'Este equipo no tiene voces de texto a voz instaladas.' }; }
  else if (d.act === 'lcu-hover') { cfg.lcuHover = cfg.lcuHover === false; S.cfgLcu = { hover: cfg.lcuHover }; window.api.setConfig({ lcuHover: cfg.lcuHover }); }
  else if (d.act === 'music-toggle') { S.music.on = !S.music.on; cfg.musicOn = S.music.on; window.api.setConfig({ musicOn: S.music.on }); musicSync(S.lcu.state === 'select'); }
  else if (d.act === 'music-test') { const ok = await musicTest(); notice = ok ? null : { kind: 'warn', text: 'No hay ningún audio en la carpeta «musica».' }; }
  else if (d.act === 'music-dir') { await window.api.musicDir(); }
  else if (d.act === 'lcu-toggle') { S.lcu.on = !S.lcu.on; S.lcu.last = ''; S.lcu.state = 'off'; cfg.lcuEnabled = S.lcu.on; window.api.setConfig({ lcuEnabled: S.lcu.on }); }
  else if (d.act === 'devkey') window.api.open('https://developer.riotgames.com/');
  else if (d.act === 'demo') { S.demo = true; const dm = makeDemo(); S.profiles = dm.profiles; S.matches = dm.matches; prepare(); compute(); S.C = computeCoach(); S.tl = { done: 0, total: 0, running: false }; await accents(); notice = { kind: 'info', text: '<b>Modo DEMO.</b> Estás viendo datos sintéticos.' }; S.view = 'overview'; render(); }
  else if (d.act === 'save') {
    await window.api.setConfig({ apiKey: $('#apikey').value.trim(), platform: $('#platform').value });
    S.view = 'overview'; boot(true);
  }
});

if (window.api.onWrappedProgress) window.api.onWrappedProgress(wrappedProgress);
window.api.onProgress((p) => { if ($('#loading').classList.contains('on')) setLoading(true, p.msg, p.pct ?? null); });
boot(false);

// Imágenes que fallan (p. ej. icono de perfil inexistente)
document.addEventListener('error', (e) => {
  const i = e.target;
  if (i.tagName !== 'IMG' || i.dataset.f) return;
  i.dataset.f = '1';
  if (i.classList.contains('pimg')) i.src = `https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/profileicon/29.png`;
  else i.style.visibility = 'hidden';
}, true);

// ---------- selector de campeones (modal) ----------
let pickCtx = null;
function openModal(side, i) {
  pickCtx = { side, i };
  const m = $('#modal');
  m.innerHTML = pickerShell(side, i);
  m.classList.add('on');
  const q = $('#pq');
  q.addEventListener('input', () => { $('#pgrid').innerHTML = pickerGrid(side, i, q.value); });
  q.focus();
}
function openSession() { const m = $('#modal'); m.innerHTML = sessionModal(); m.classList.add('on'); pickCtx = {}; sessionOpen = true; }
let sessionOpen = false;
function refreshSession() { const m = $('#modal'); if (m.classList.contains('on') && sessionOpen) m.innerHTML = sessionModal(); render(true); }
function closeModal() { sessionOpen = false; pickCtx = null; const m = $('#modal'); m.querySelectorAll('video').forEach((v) => { try { v.pause(); v.removeAttribute('src'); v.load(); } catch { /* ya liberado */ } }); m.classList.remove('on'); m.innerHTML = ''; }
// tier list del equipo: arrastrar campeones entre tiers (también desde la búsqueda) y soltarlos en la papelera para quitarlos
document.addEventListener('dragstart', (e) => {
  const el = e.target.closest && e.target.closest('[data-tmdrag]');
  if (!el) return;
  e.dataTransfer.setData('text/plain', el.dataset.tmdrag); e.dataTransfer.effectAllowed = 'move'; el.classList.add('dragging');
});
document.addEventListener('dragend', (e) => { document.querySelectorAll('.dragging,.over').forEach((x) => x.classList.remove('dragging', 'over')); });
document.addEventListener('dragover', (e) => {
  const z = e.target.closest && e.target.closest('[data-tmdrop]');
  if (!z) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('.over').forEach((x) => { if (x !== z) x.classList.remove('over'); }); z.classList.add('over');
});
document.addEventListener('drop', (e) => {
  const z = e.target.closest && e.target.closest('[data-tmdrop]');
  if (!z) return;
  e.preventDefault();
  const id = (e.dataTransfer.getData('text/plain') || '').trim();
  if (/^\d+$/.test(id)) { teamAction(`drop:${z.dataset.tmdrop}:${id}`); S.tm.q = ''; render(true); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (pickCtx || $('#modal').classList.contains('on'))) { closeModal(); return; }
  if (document.getElementById('wr-story')) { if (e.key === 'Escape') closeStory(); else if (e.key === 'ArrowRight') wrappedAction('next'); else if (e.key === 'ArrowLeft') wrappedAction('prev'); return; }
  if (e.key === 'Enter' && e.target && e.target.id === 'ld-q') { e.preventDefault(); loldleEnter(); return; }
  const tag = (e.target && e.target.tagName) || '';
  if (S.view !== 'draft' || pickCtx || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(tag)) return;
  const k = e.key.toLowerCase();
  if (k === 'escape' && (S.ck.open || (S.load && S.load.open) || (S.dui && (S.dui.sg || S.dui.coach)))) { closeCk(); if (S.load) S.load.open = false; if (S.dui) { S.dui.sg = null; S.dui.coach = false; } render(true); }
  else if (k === 'i') { const pi = S.me != null ? S.me : 0; if (S.ck.open && S.ck.id === S.draft.ours[pi]) closeCk(); else ckForMe(pi, activePlan(evaluatePlans(S.draft.ours, S.draft.theirs, S.party && S.party.length ? S.party : [pi])).cur.key); render(true); }
  else if (S.ck.open && ['1', '2', '3', '4', '5'].includes(k)) { S.ck.tab = CK_TABS[+k - 1][0]; render(true); }
  else if (S.ck.open && (k === 'arrowright' || k === 'arrowleft')) { e.preventDefault(); cycleCk(k === 'arrowright' ? 1 : -1); render(true); }
});

// ---------- plan de entrenamiento ----------
S.render = render;
let goalState = null;
function openGoalModal(st) {
  goalState = st;
  const m = $('#modal');
  m.innerHTML = goalModal(st);
  m.classList.add('on');
  pickCtx = {};
}
function readGoalForm() {
  const metric = $('#g-metric').value, M = METRICS[metric];
  const v = parseFloat($('#g-target').value);
  return { metric, pi: $('#g-pi') ? +$('#g-pi').value : 0, champ: $('#g-champ') ? +$('#g-champ').value : null,
    target: Number.isNaN(v) ? undefined : (M.rate ? v / 100 : v), minGames: parseInt($('#g-min').value, 10) || undefined, days: parseInt($('#g-days').value, 10) || 14 };
}
function planAction(a) {
  if (a === 'new') openGoalModal({ metric: 'earlyDeaths', pi: 0 });
  else if (a === 'save') { const g = readGoalForm(); closeModal(); const r = addGoal(g); if (r === 'dup') notice = { kind: 'info', text: 'Ese objetivo ya está en tu plan.' }; render(true); }
  else if (a.startsWith('habit:')) { const [, pi, kind] = a.split(':'), h = habitRule(+pi, kind); const r = addGoal({ metric: 'h_' + kind, pi: +pi, rule: h }); if (r === 'dup') notice = { kind: 'info', text: 'Ese objetivo ya está en tu plan.' }; render(true); }
  else if (a.startsWith('del:')) { removeGoal(a.slice(4)); render(true); }
  else if (a.startsWith('focus:')) { toggleFocus(a.slice(6)); render(true); }
  else if (a.startsWith('rt:')) { S.rt.role = a.slice(3); render(true); }
  else if (a.startsWith('mg')) { mgAction(a); render(true); }
  else if (a === 'review') { S.review = { i: 0, items: reviewMessages() }; render(true); }
  else if (a === 'rnext') { S.review.i = Math.min(S.review.items.length - 1, S.review.i + 1); render(true); }
  else if (a === 'rprev') { S.review.i = Math.max(0, S.review.i - 1); render(true); }
  else if (a === 'rend') { S.review = null; render(true); }
}
// Al cambiar tipo/jugador en el formulario se recalculan valores por defecto
// buscador de Maestría: filtra sin repintar para no perder el cursor
document.addEventListener('input', (e) => {
  if (e.target.id !== 'msq') return;
  const q = e.target.value.trim().toLowerCase();
  document.querySelectorAll('.ms-pick button').forEach((b) => { b.hidden = !b.dataset.name.includes(q); });
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'dl-q') { duelInput(e.target.value); return; }
  if (e.target.id === 'gs') { showSearch(e.target.value); return; }
  if (e.target.id === 'ld-q') { loldleInput(e.target.value); return; }
  if (e.target.id === 'ceq') { S.ce.q = e.target.value; render(true); const i = $('#ceq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return; }
  if (e.target.id === 'dq') { S.dui.q = e.target.value; render(true); const i = $('#dq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return; }
  if (e.target.id === 'tmq') { S.tm.q = e.target.value; render(true); const i = $('#tmq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return; }
  if (e.target.id === 'ntq') { S.nt.q = e.target.value; render(true); const i = $('#ntq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return; }
  if (e.target.id !== 'mlq') return;
  S.ml.q = e.target.value; S.ml.limit = 40;
  render(true);
  const i = $('#mlq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset && t.dataset.mainrole !== undefined) { setMainRole(+t.dataset.mainrole, t.value); return; }
  if (t.dataset && t.dataset.lineup !== undefined) { setLineup(+t.dataset.lineup, t.value); return; }
  if (t.dataset && t.dataset.music === 'vol') { const v = +t.value; cfg.musicVol = v; window.api.setConfig({ musicVol: v }); musicVolume(v); return; }
  if (t.dataset && t.dataset.gnote) { setGoalNote(t.dataset.gnote, t.value); return; }
  if (t.dataset && t.dataset.rcfg) { recCfg(t.dataset.rcfg, t.value); return; }
  if (t.id === 'ptSel') { selectPatch(t.value, () => render(true)); return; }
  if (t.dataset && t.dataset.drole !== undefined) { ensureDraft(); const before = [...S.draft.role]; setSlotRole(+t.dataset.drole, t.value); const lk = S.draft.roleLock || (S.draft.roleLock = {}); S.draft.role.forEach((r, k) => { if (r !== before[k]) lk[k] = true; }); saveDraft(); render(true); return; }
  if (t.id === 'patchSel') { S.filters.patch = t.value; recompute(); return; }
  if (t.dataset && t.dataset.rev && t.dataset.rev.startsWith('done:')) { toggleDone(t.dataset.rev.slice(5)); render(true); return; }
  if (t.dataset && t.dataset.revNote) { setNote(t.dataset.revNote, t.value); return; }
  if (t.dataset && t.dataset.rt) { rtToggle(t.dataset.rt); render(true); return; }
  if (!['g-metric', 'g-pi', 'g-champ'].includes(e.target.id) || !goalState) return;
  const g = readGoalForm();
  openGoalModal({ metric: g.metric, pi: g.pi, champ: g.champ || (METRICS[g.metric].scope === 'champ' ? goalState.champ : null) });
});
