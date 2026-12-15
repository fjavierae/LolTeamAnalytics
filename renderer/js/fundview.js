// Pantalla «Fundamentos»: ruta en tres niveles, cada lección con su explicación corta y vídeos.
import { S, esc, pct } from './core.js';
import { LEVELS, LESSONS, LINES, PHASES, lessonById } from './fundamentals.js';
import { VIDEOS } from './fundvideos.js';
import { gameResults, appliesTo, checkOf, goalText } from './matchgoals.js';
import { lessonForCheck } from './lessons.js';

const KEY = 'fund_v1';
const loadAll = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const who = () => (S.me != null ? S.me : 'x');
export const fundState = () => ({ passed: {}, videos: {}, ...(loadAll()[who()] || {}) });
const saveState = (v) => { const d = loadAll(); d[who()] = v; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin guardar */ } };

// tu posición principal (las lecciones de las demás líneas se pueden leer, pero no cuentan en tu ruta)
export const myRole = () => (S.me != null && S.profiles && S.profiles[S.me] ? S.profiles[S.me].role : null);
export const routeLessons = () => LESSONS.filter((l) => !l.role || l.role === myRole());

// la siguiente lección sin marcar como aprendida, en el orden de la ruta
export function nextLesson(st = fundState()) {
  return routeLessons().find((l) => !st.passed[l.id]) || null;
}

// vídeos que alguien ha marcado como que no sirven, en texto para pasarlo y cambiarlos
export function badVideos(st = fundState()) {
  return LESSONS.flatMap((l) => (VIDEOS[l.id] || []).filter((v) => st.videos[v[0]] === 'bad').map((v) => `${l.title}: «${v[2]}» (${v[1]}) https://youtu.be/${v[0]}`)).join('\n');
}

// reproductor en una ventana de la app (fuera de la lección, para que no se corte si la pantalla se repinta)
export function playerHtml(id) {
  const v = Object.values(VIDEOS).flat().find((x) => x[0] === id);
  if (!v) return '';
  return `<div class="modal-card wide fu-player"><header><h3>${esc(v[2])} · ${esc(v[1])}</h3><button class="btn" data-act="close-modal">Cerrar</button></header>
    <iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&hl=es" title="${esc(v[2])}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>
    <p class="hint">¿No se reproduce? <a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noreferrer">Ábrelo en YouTube</a></p></div>`;
}

// botones de la pantalla (data-fu="accion:…")
export function fundAction(a) {
  const [kind, x, y] = a.split(':');
  S.fu ||= { open: null };
  if (kind === 'open') S.fu = { open: x, role: S.fu.role };
  else if (kind === 'back') S.fu = { open: null, role: S.fu.role };
  else if (kind === 'role') S.fu.role = x;
  else if (kind === 'done') {
    const st = fundState();
    if (st.passed[x]) delete st.passed[x]; else st.passed[x] = Date.now();
    saveState(st);
  } else if (kind === 'v') {
    const st = fundState();
    if (st.videos[y] === x) delete st.videos[y]; else st.videos[y] = x;
    saveState(st);
  } else if (kind === 'copy') {
    navigator.clipboard?.writeText(badVideos()).catch(() => {});
    S.fu.copied = true;
  }
}

function videosView(l, st) {
  const cards = (VIDEOS[l.id] || []).map(([id, by, title, note]) => {
    const v = st.videos[id];
    return `<div class="fu-vid ${v || ''}"><button class="fu-play" data-fu="play:${id}" title="Ver aquí"><span><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy"></span><b>${esc(title)}</b><small>${esc(by)}</small></button>
      ${note ? `<p class="dim">${note}.</p>` : ''}<div class="btns"><button class="btn ${v === 'ok' ? 'primary' : ''}" data-fu="v:ok:${id}">Me sirve</button><button class="btn ${v === 'bad' ? 'primary' : ''}" data-fu="v:bad:${id}">No me sirve</button></div></div>`;
  }).join('');
  return cards ? `<h4>Míralo explicado</h4><div class="fu-vids">${cards}</div>` : '';
}

// esquema de la línea: tu torre a la izquierda, la suya a la derecha y la oleada donde toca
function laneSvg(pos) {
  const x = 40 + (pos / 100) * 420;
  const dots = (dx, cls) => [-16, 0, 16].map((dy) => `<circle cx="${x + dx}" cy="${45 + dy}" r="6" class="${cls}"/>`).join('');
  return `<svg class="fu-lane" viewBox="0 0 500 90" role="img" aria-label="Esquema de la línea con la oleada"><line x1="40" y1="45" x2="460" y2="45"/>
    <rect x="22" y="30" width="18" height="30" class="ours"/><rect x="460" y="30" width="18" height="30" class="theirs"/>${dots(-9, 'ours')}${dots(9, 'theirs')}
    <text x="31" y="80">Tu torre</text><text x="469" y="80">Su torre</text></svg>`;
}

// tu dato real, cuando la idea se puede medir
function yourData(l, pi) {
  if (!l.check || pi == null || !S.profiles[pi] || !appliesTo(checkOf(l.check), S.profiles[pi].role)) return '';
  const list = [];
  for (const m of S.matches.filter((q) => q.members && q.tl).sort((a, b) => b.start - a.start)) {
    const r = gameResults(m, pi);
    if (r && r[l.check]) list.push(r[l.check].ok);
    if (list.length >= 20) break;
  }
  if (list.length < 4) return '';
  const h = lessonForCheck(l.check), meta = goalText(l.check, S.profiles[pi].role);
  return `<div class="fu-you"><small>En tus partidas</small><p>Lo has cumplido el <b>${pct(list.filter(Boolean).length / list.length)}</b> de las últimas ${list.length}.${meta ? ` Meta: ${esc(meta)}.` : ''}</p>${h ? `<button class="btn" data-today="open:${h.id}">Practicarlo en partidas</button>` : ''}</div>`;
}

const lineName = (id) => (LINES.find((x) => x.id === id) || {}).name || id;
const phaseName = (id) => (PHASES.find((x) => x.id === id) || {}).name || id;
// las otras etapas de la misma línea, para pasar de una a otra
function sameLine(l, st) {
  const btn = (x) => `<button class="td-les ${x.id === l.id ? 'run' : st.passed[x.id] ? 'ok' : ''}" data-fu="open:${x.id}"><b>${esc(phaseName(x.phase))}</b><small>${x.id === l.id ? 'Estás aquí' : st.passed[x.id] ? '✔ Aprendida' : 'Pendiente'}</small></button>`;
  return `<h4>Las etapas de ${esc(lineName(l.role))}</h4><div class="td-list">${LESSONS.filter((x) => x.role === l.role).map(btn).join('')}</div>`;
}

function lessonView(l) {
  const st = fundState(), level = LEVELS.find((x) => x.id === l.level), peers = LESSONS.filter((x) => x.level === l.level && x.role === l.role);
  const done = st.passed[l.id], next = nextLesson(st);
  const foot = `<div class="btns"><button class="btn ${done ? '' : 'primary'}" data-fu="done:${l.id}">${done ? '✔ Aprendida (quitar la marca)' : 'Marcar como aprendida'}</button>${done && next ? `<button class="btn primary" data-fu="open:${next.id}">Siguiente: ${esc(next.title)}</button>` : ''}<button class="btn" data-fu="back">Ver la ruta</button></div>`;
  return `<section class="panel td-main"><small class="td-kick">${l.role ? `${esc(lineName(l.role))} · ${esc(phaseName(l.phase))}` : `${level.name} · ${peers.indexOf(l) + 1} de ${peers.length}`}</small><h2>${esc(l.title)}</h2><p class="fu-idea">${esc(l.idea)}</p>
    ${l.lane != null ? laneSvg(l.lane) : ''}<ul>${l.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul><p class="td-bad"><b>El error típico:</b> ${esc(l.mistake)}</p>
    ${l.role ? sameLine(l, st) : ''}${videosView(l, st)}${yourData(l, S.me)}${['wave', 'push', 'freeze', 'objprep', 'cross'].includes(l.id) ? '<div class="btns"><button class="btn" data-view="decide">Practicarlo con momentos de tus partidas</button></div>' : ''}${foot}</section>`;
}

// una línea cada vez, con sus tres etapas; empieza por la tuya
function linesPanel(lv, st, next) {
  const sel = S.fu.role || myRole() || 'TOP', line = LINES.find((x) => x.id === sel) || LINES[0];
  const mine = myRole();
  const tabs = LINES.map((x) => `<button class="btn ${x.id === line.id ? 'primary' : ''}" data-fu="role:${x.id}">${esc(x.name)}${x.id === mine ? ' · la tuya' : ''}</button>`).join('');
  const phases = PHASES.map((p) => {
    const ls = LESSONS.filter((x) => x.role === line.id && x.phase === p.id);
    const items = ls.map((x) => `<button class="td-les ${st.passed[x.id] ? 'ok' : next && next.id === x.id ? 'run' : ''}" data-fu="open:${x.id}"><b>${esc(x.title)}</b><small>${st.passed[x.id] ? '✔ Aprendida' : next && next.id === x.id ? 'Siguiente' : 'Pendiente'}</small></button>`).join('');
    return `<h4>${esc(p.name)}</h4><p class="hint" style="margin-top:0">${esc(p.about)}</p><div class="td-list">${items}</div>`;
  }).join('');
  const n = LESSONS.filter((x) => x.role === line.id && st.passed[x.id]).length;
  return `<section class="panel"><header><h3>${lv.name}</h3><span>${n} de ${PHASES.length} en ${esc(line.name)}</span></header><p class="hint" style="margin-top:0">${lv.about}</p><div class="btns">${tabs}</div><p class="fu-idea">${esc(line.about)}</p>${phases}</section>`;
}

export function fundView() {
  S.fu ||= { open: null };
  const l = S.fu.open && lessonById(S.fu.open);
  if (l) return `<div class="td">${lessonView(l)}</div>`;
  const st = fundState(), next = nextLesson(st), route = routeLessons(), done = route.filter((x) => st.passed[x.id]).length;
  const bad = badVideos(st).split('\n').filter(Boolean).length;
  const top = `<section class="panel td-main"><small class="td-kick">Tu ruta · ${done} de ${route.length} lecciones</small>
    <div class="fu-bar"><i style="width:${(done / route.length) * 100}%"></i></div>
    ${next ? `<h2>${esc(next.title)}</h2><p>${esc(next.idea)}</p>` : '<h2>Ruta completada</h2><p>Has marcado las tres etapas como aprendidas.</p>'}
    <div class="btns">${next ? `<button class="btn primary" data-fu="open:${next.id}">${done ? 'Seguir' : 'Empezar'}</button>` : ''}${bad ? `<button class="btn" data-fu="copy">${S.fu.copied ? 'Copiados' : `Copiar los vídeos que no sirven (${bad})`}</button>` : ''}</div></section>`;
  const levels = LEVELS.map((lv) => {
    if (lv.id === 'line') return linesPanel(lv, st, next);
    const ls = LESSONS.filter((x) => x.level === lv.id), n = ls.filter((x) => st.passed[x.id]).length;
    const items = ls.map((x) => `<button class="td-les ${st.passed[x.id] ? 'ok' : next && next.id === x.id ? 'run' : ''}" data-fu="open:${x.id}"><b>${esc(x.title)}</b><small>${st.passed[x.id] ? '✔ Aprendida' : next && next.id === x.id ? 'Siguiente' : 'Pendiente'}</small></button>`).join('');
    return `<section class="panel"><header><h3>${lv.name}</h3><span>${n} de ${ls.length}</span></header><p class="hint" style="margin-top:0">${lv.about}</p><div class="td-list">${items}</div></section>`;
  }).join('');
  return `<div class="td">${top}${levels}</div>`;
}
