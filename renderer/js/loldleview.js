// LoLdle: pantalla. El reto diario es el mismo para toda la premade; en «Libre» se juega sin límite.
import { S, esc, champ, champIcon, cimg, coachImg, pname } from './core.js';
import { MODES, POOL, COLUMNS, compare, dayKey, dailyTarget, abilityIndex, splashFocus, splashZoom, redact, sentences, loreShown, load, store, newGame, guess, failsOf, stats, shareText } from './loldle.js';

S.loldle = S.loldle || { mode: 'classic', free: false, q: '', msg: '', fresh: 0, detail: {}, asking: {}, failed: {} };
const L = S.loldle;
const repaint = () => { if (S.view === 'loldle' && S.render) S.render(true); };

// la partida que se está viendo (se crea al entrar)
function current(today = dayKey()) {
  const d = load(), id = `${today}|${L.mode}`;
  let game = L.free ? d.free[L.mode] : d.daily[id];
  if (!game || !S.champs[game.t]) {
    const pool = POOL.filter((k) => S.champs[k]);
    game = newGame(L.free ? pool[Math.floor(Math.random() * pool.length)] : dailyTarget(L.mode, today));
    if (L.free) d.free[L.mode] = game; else d.daily[id] = game;
    store(d);
  }
  return { d, id, game, today };
}
function save(c) { if (L.free) c.d.free[L.mode] = c.game; else c.d.daily[c.id] = c.game; store(c.d); }
const seedOf = (c) => (L.free ? `libre:${c.game.t}` : `${c.today}:${c.game.t}`);

// habilidades e historia vienen de la ficha del campeón (se descarga una vez y queda guardada)
function detail(key) {
  if (L.detail[key]) return L.detail[key];
  if (!L.asking[key] && !L.failed[key] && window.api && window.api.champGet) {
    L.asking[key] = true;
    window.api.champGet(champ(key).id).then((r) => { if (r && r.ok) L.detail[key] = r.data; else L.failed[key] = true; }, () => { L.failed[key] = true; }).finally(() => { L.asking[key] = false; repaint(); });
  }
  return null;
}
const waiting = (key) => (L.failed[key] ? '<div class="empty sm">No he podido descargar la pista. Comprueba la conexión.<br><button class="btn" data-ld="retry">Reintentar</button></div>' : '<div class="empty sm">Preparando la pista…</div>');

function clue(c) {
  const { game } = c, over = game.won || game.gave, fails = failsOf(game);
  if (L.mode === 'classic') return '';
  if (L.mode === 'splash') {
    const f = splashFocus(seedOf(c)), z = over ? 1 : splashZoom(fails);
    return `<div class="ld-splash ${over ? 'over' : ''}"><i style="background-image:url(https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${esc(champ(game.t).id)}_0.jpg);transform:scale(${z.toFixed(3)});transform-origin:${f.x}% ${f.y}%"></i></div>`;
  }
  const info = detail(game.t);
  if (!info) return waiting(game.t);
  if (L.mode === 'ability') {
    const i = abilityIndex(seedOf(c)), s = i === 0 ? info.passive : info.spells[i - 1], tag = i === 0 ? 'Pasiva' : info.spells[i - 1].key;
    const color = over || fails >= 5;
    return `<div class="ld-abi ${color ? '' : 'gray'}"><img src="https://ddragon.leagueoflegends.com/cdn/${esc(info.version)}/img/${i === 0 ? 'passive' : 'spell'}/${esc(s.img)}" alt="" draggable="false">${over ? `<p><b>${esc(s.name)}</b> · ${tag}</p>` : `<p class="hint">${color ? 'Ya la ves a color.' : `A color tras ${5 - fails} ${5 - fails === 1 ? 'fallo' : 'fallos'} más.`}</p>`}</div>`;
  }
  const c0 = champ(game.t), all = sentences(over ? info.lore : redact(info.lore, [info.name, c0.nameEn, c0.name, c0.id, info.title]));
  const n = over ? all.length : loreShown(all.length, fails);
  return `<div class="ld-lore">${all.slice(0, n).map((s) => `<p>${esc(s)}</p>`).join('')}${n < all.length ? `<p class="hint">Quedan ${all.length - n} frases.</p>` : ''}</div>`;
}

export function suggestions(q) {
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const n = norm(q);
  if (!n) return [];
  const used = new Set(current().game.g), hits = [];
  for (const k of POOL) {
    const x = S.champs[k];
    if (!x || used.has(k)) continue;
    const names = [norm(x.name), norm(x.nameEn)];
    const rank = names.some((v) => v.startsWith(n)) ? 0 : names.some((v) => v.includes(n)) ? 1 : -1;
    if (rank >= 0) hits.push([rank, x.name, k]);
  }
  return hits.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1], 'es')).slice(0, 8).map((h) => h[2]);
}
const sugHtml = () => suggestions(L.q).map((k, i) => `<button class="${i ? '' : 'first'}" data-ld="guess:${k}">${cimg(k, 'sm')}<span>${esc(champ(k).name)}</span></button>`).join('');

function classicTable(game) {
  if (!game.g.length) return '';
  const head = `<div class="ld-row head"><span>Campeón</span>${COLUMNS.map(([, label]) => `<span>${label}</span>`).join('')}</div>`;
  const rows = [...game.g].reverse().map((k, i) => `<div class="ld-row ${i === 0 && L.fresh === k ? 'new' : ''}"><span class="ld-who">${cimg(k, 'md')}<small>${esc(champ(k).name)}</small></span>${compare(k, game.t).map((x, j) => `<span class="ld-cell ${x.state}" style="animation-delay:${j * 0.18}s">${esc(x.text)}${x.dir ? `<em title="El escondido salió ${x.dir > 0 ? 'después' : 'antes'}">${x.dir > 0 ? '▲' : '▼'}</em>` : ''}</span>`).join('')}</div>`).join('');
  return `<div class="ld-table">${head}${rows}</div><p class="hint ld-legend"><i class="ok"></i>Igual <i class="part"></i>Coincide en parte <i class="no"></i>Distinto · ▲ salió más tarde · ▼ salió antes</p>`;
}
const iconRow = (game) => (game.g.length ? `<div class="ld-tries">${[...game.g].reverse().map((k) => `<span class="${k === game.t ? 'ok' : 'no'} ${L.fresh === k ? 'new' : ''}">${cimg(k, 'md')}<small>${esc(champ(k).name)}</small></span>`).join('')}</div>` : '');

function result(c) {
  const { game } = c, x = champ(game.t);
  const nextMode = Object.keys(MODES).find((m) => { const g = c.d.daily[`${c.today}|${m}`]; return m !== L.mode && !(g && (g.won || g.gave)); });
  const next = L.free ? '<button class="btn primary" data-ld="again">Otro campeón</button>' : nextMode ? `<button class="btn primary" data-ld="mode:${nextMode}">Siguiente: ${MODES[nextMode].name}</button>` : '<button class="btn primary" data-ld="free:1">Seguir en modo libre</button>';
  return `<section class="panel ld-result ${game.won ? 'won' : 'lost'}"><img src="${champIcon(game.t)}" alt=""><div><small>${game.won ? `¡Acertado en ${game.g.length} ${game.g.length === 1 ? 'intento' : 'intentos'}!` : 'Era…'}</small><h2>${esc(x.name)}</h2><p>${esc(x.title || '')}</p></div>
    <div class="btns">${next}${L.free ? '' : '<button class="btn" data-ld="share">Copiar resultado</button>'}<button class="btn" data-gs="champ:${game.t}">Ver ficha</button></div></section>`;
}

function coachLine(c) {
  const { game } = c, n = game.g.length;
  if (game.won) return ['laugh', n === 1 ? '¡A la primera! Eso ha sido suerte… o has mirado.' : n <= 4 ? 'Muy fino. Copia el resultado y pícalos en Discord.' : 'Ha costado, pero ha salido.'];
  if (game.gave) return ['smug', 'Apúntatelo: mañana no te pillan con este.'];
  if (!n) return ['hype', MODES[L.mode].ask];
  const last = L.mode === 'classic' ? compare(game.g[n - 1], game.t).filter((x) => x.state === 'ok').length : 0;
  if (last >= 4) return ['shock', `¡Muy cerca! ${last} datos clavados.`];
  return ['think', n >= 6 ? 'Piensa en los que casi nunca ves en vuestras partidas.' : 'Fíjate en lo que sale en verde y descarta el resto.'];
}

export function loldleView() {
  if (!Object.keys(S.champs || {}).length) return '<div class="empty big">Cargando campeones…</div>';
  const c = current(), { game, today } = c, over = game.won || game.gave, [mood, line] = coachLine(c), st = stats(c.d.daily, L.mode, today);
  const tabs = Object.entries(MODES).map(([id, m]) => { const g = c.d.daily[`${today}|${id}`], mark = !L.free && g && (g.won || g.gave) ? (g.won ? ' ✔' : ' ✘') : ''; return `<button class="gy-card ${L.mode === id ? 'on' : ''}" data-ld="mode:${id}"><small>${m.short}</small><b>${m.name}${mark}</b></button>`; }).join('');
  const kind = `<div class="seg"><button class="${L.free ? '' : 'on'}" data-ld="free:0">Reto de hoy</button><button class="${L.free ? 'on' : ''}" data-ld="free:1">Libre</button></div>`;
  const nums = L.free ? '' : `<div class="ld-stats"><span><b>${st.streak}</b>racha</span><span><b>${st.best}</b>mejor racha</span><span><b>${st.won}/${st.played}</b>resueltos</span><span><b>${st.avg ? st.avg.toFixed(1) : '–'}</b>intentos de media</span></div>`;
  const input = over ? '' : `<div class="ld-input"><input class="sel" id="ld-q" placeholder="Escribe un campeón y pulsa Intro" autocomplete="off" spellcheck="false" value="${esc(L.q)}"><div class="ld-sug" id="ld-sug">${sugHtml()}</div></div>
    <div class="ld-sub"><span>${game.g.length} ${game.g.length === 1 ? 'intento' : 'intentos'}</span><button class="btn" data-ld="giveup">${L.confirm === c.id + L.free ? 'Pulsa otra vez para rendirte' : 'Rendirme'}</button></div>`;
  return `<section class="stage mini"><div class="st-fig"><img src="${coachImg(mood)}" alt="Coach"></div><div class="st-main"><div class="bubble big">${esc(line)}</div></div></section>
    <div class="ld-top">${kind}${nums}</div>
    <div class="gy-cards ld-modes">${tabs}</div>
    <div class="ld-play">${over ? result(c) : ''}${clue(c)}${input}${L.msg ? `<p class="hint">${esc(L.msg)}</p>` : ''}${L.mode === 'classic' ? classicTable(game) : iconRow(game)}</div>`;
}

// después de pintar: el cursor vuelve a la caja para encadenar intentos
export function loldleAfter() {
  const i = document.getElementById('ld-q');
  if (i && (!document.activeElement || document.activeElement === document.body)) { i.focus({ preventScroll: true }); i.setSelectionRange(i.value.length, i.value.length); }
  L.fresh = 0;
}
export function loldleInput(value) {
  L.q = value;
  const box = document.getElementById('ld-sug');
  if (box) box.innerHTML = sugHtml();
}
export function loldleEnter() { const k = suggestions(L.q)[0]; if (k) loldleAction(`guess:${k}`); return !!k; }

export function loldleAction(a) {
  const [k, v] = a.split(':');
  const confirm = L.confirm;
  L.msg = ''; L.confirm = null;
  if (k === 'mode') { L.mode = v; L.q = ''; }
  else if (k === 'free') { L.free = v === '1'; L.q = ''; }
  else if (k === 'retry') L.failed = {};
  else if (k === 'again') { const c = current(); delete c.d.free[L.mode]; store(c.d); L.q = ''; }
  else if (k === 'guess') { const c = current(); if (guess(c.game, +v)) { save(c); L.q = ''; L.fresh = +v; } }
  else if (k === 'giveup') {
    const c = current();
    if (confirm === c.id + L.free) { c.game.gave = true; save(c); L.q = ''; } else L.confirm = c.id + L.free;
  } else if (k === 'share') {
    const c = current(), text = shareText({ mode: L.mode, day: c.today, game: c.game, player: S.me != null && S.profiles[S.me] ? pname(S.me) : 'Yo' });
    navigator.clipboard.writeText(text).then(() => { L.msg = 'Resultado copiado, sin nombres para no destripar. Pégalo en vuestro Discord.'; repaint(); }, () => { L.msg = 'No se pudo copiar al portapapeles.'; repaint(); });
  }
  repaint();
}
