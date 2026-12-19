// Pantalla «Fundamentos»: la ruta (con tu avance), las lecciones por línea y etapa, y cada lección con su explicación corta y vídeos.
import { S, esc, pct, roleIconUrl } from './core.js';
import { LEVELS, LESSONS, LINES, PHASES, lessonById } from './fundamentals.js';
import { VIDEOS } from './fundvideos.js';
import { gameResults, appliesTo, checkOf, goalText } from './matchgoals.js';
import { lessonForCheck } from './lessons.js';
import { riftMap, caseMap } from './fundmap.js';
import { CASES, orderOf } from './fundcases.js';
import { seedCase } from './learnloop.js';
import { placedKnown } from './placement.js';

const KEY = 'fund_v1';
const loadAll = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const who = () => (S.me != null ? S.me : 'x');
export const fundStateOf = (pi) => ({ passed: {}, ...(loadAll()[pi] || {}) });
export const fundState = () => ({ passed: {}, videos: {}, ...(loadAll()[who()] || {}) });
const saveState = (v) => { const d = loadAll(); d[who()] = v; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin guardar */ } };

// tu posición principal (las lecciones de las demás líneas se pueden leer, pero no cuentan en tu ruta)
export const myRole = () => (S.me != null && S.profiles && S.profiles[S.me] ? S.profiles[S.me].role : null);
export const routeLessons = () => LESSONS.filter((l) => !l.role || l.role === myRole());

// la siguiente lección sin marcar como aprendida, en el orden de la ruta
export function nextLesson(st = fundState()) {
  return routeLessons().find((l) => !st.passed[l.id] && !(S.me != null && placedKnown(S.me, l.id))) || null; // lo demostrado en una prueba de nivel no se vuelve a estudiar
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
  else if (kind === 'ans') {
    // cada situación admite probar otra vez hasta acertar; con todas acertadas la lección queda aprendida
    const id = S.fu.open, cases = CASES[id];
    if (!cases) return;
    const first = (S.fu.ans ||= [])[+x] == null;
    S.fu.ans[+x] = +y;
    if (first && +y !== 0) seedCase(S.me, id, +x);
    const st = fundState();
    if (!st.passed[id] && cases.every((q, k) => S.fu.ans[k] === 0)) { st.passed[id] = Date.now(); saveState(st); }
  } else if (kind === 'retry') S.fu.ans = [];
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

const lineName = (id) => (LINES.find((x) => x.id === id) || {}).name || id;
const phaseName = (id) => (PHASES.find((x) => x.id === id) || {}).name || id;
const ICON = { ok: '✔', run: '▶' };
// arte de campeón (Data Dragon) para las cabeceras: uno por bloque y uno por línea
const ART = { base: 'Garen', mid: 'Orianna', line: 'Jinx', adv: 'Zed', TOP: 'Ornn', JUNGLE: 'LeeSin', MIDDLE: 'Ahri', BOTTOM: 'Jinx', UTILITY: 'Thresh' };
const splash = (k) => `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${ART[k] || 'Garen'}_0.jpg`;

// anillo de avance
function ring(done, total) {
  const r = 38, c = 2 * Math.PI * r, f = total ? done / total : 0;
  return `<svg class="fu-ring" viewBox="0 0 96 96" role="img" aria-label="${done} de ${total} lecciones"><circle cx="48" cy="48" r="${r}" class="bg"/><circle cx="48" cy="48" r="${r}" class="fg" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 48 48)"/><text x="48" y="46" class="n">${done}</text><text x="48" y="62" class="t">de ${total}</text></svg>`;
}

// esquema de la línea: tu torre a la izquierda, la suya a la derecha y la oleada donde toca
function laneSvg(pos) {
  const x = 40 + (pos / 100) * 420;
  const dots = (dx, cls) => [-16, 0, 16].map((dy) => `<circle cx="${x + dx}" cy="${45 + dy}" r="6" class="${cls}"/>`).join('');
  return `<svg class="fu-lane" viewBox="0 0 500 90" role="img" aria-label="Esquema de la línea con la oleada"><line x1="40" y1="45" x2="460" y2="45"/>
    <rect x="22" y="30" width="18" height="30" class="ours"/><rect x="460" y="30" width="18" height="30" class="theirs"/>${dots(-9, 'ours')}${dots(9, 'theirs')}
    <text x="31" y="80">Tu torre</text><text x="469" y="80">Su torre</text></svg>`;
}

// ---------- una lección ----------
function videosView(l, st) {
  const cards = (VIDEOS[l.id] || []).map(([id, by, title, note]) => {
    const v = st.videos[id];
    return `<div class="fu-vid ${v || ''}"><button class="fu-play" data-fu="play:${id}" title="Ver aquí"><span><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy"></span><b>${esc(title)}</b><small>${esc(by)}</small></button>
      ${note ? `<p class="dim">${note}.</p>` : ''}<div class="btns"><button class="btn ${v === 'ok' ? 'primary' : ''}" data-fu="v:ok:${id}">Me sirve</button><button class="btn ${v === 'bad' ? 'primary' : ''}" data-fu="v:bad:${id}">No me sirve</button></div></div>`;
  }).join('');
  return cards ? `<h4 class="fu-h">Míralo explicado</h4><div class="fu-vids">${cards}</div>` : '';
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

// las situaciones de la lección: eliges y se explica por qué esa opción es buena o mala
function casesView(l) {
  const cases = CASES[l.id] || [], ans = (S.fu && S.fu.ans) || [];
  const items = cases.map((q, k) => {
    const a = ans[k], opts = orderOf(l.id, k).map((j) => `<button class="${a === j ? (j === 0 ? 'ok' : 'no') : ''}" data-fu="ans:${k}:${j}">${esc(q.opts[j].text)}</button>`).join('');
    const why = a == null ? '' : `<p class="fu-why ${a === 0 ? 'up' : 'dn'}"><b>${a === 0 ? 'Bien.' : 'No es la mejor.'}</b> ${esc(q.opts[a].why)}${a === 0 ? '' : ' Prueba otra.'}</p>`;
    return `<div class="fu-case ${q.map ? 'map' : ''}">${q.map ? caseMap(q.map) : ''}<div><b>${k + 1}. ${esc(q.q)}</b><div class="td-opts">${opts}</div>${why}</div></div>`;
  }).join('');
  const right = cases.filter((q, k) => ans[k] === 0).length;
  return `<h4 class="fu-h">Ponlo a prueba <small>${right} de ${cases.length}</small></h4>${items}${ans.length ? '<div class="btns"><button class="btn" data-fu="retry">Empezar de nuevo</button></div>' : ''}`;
}

// las tres etapas de la línea como pasos: la actual resaltada, las otras con su estado
function stepper(l, st) {
  const steps = LESSONS.filter((x) => x.role === l.role).map((x, i) => `<button class="fu-stp ${x.id === l.id ? 'on' : ''} ${st.passed[x.id] ? 'ok' : ''}" data-fu="open:${x.id}"><i>${st.passed[x.id] ? '✔' : i + 1}</i><b>${esc(phaseName(x.phase))}</b><small>${x.id === l.id ? 'Estás aquí' : st.passed[x.id] ? 'Aprendida' : 'Pendiente'}</small></button>`);
  return `<h4 class="fu-h">Las etapas de ${esc(lineName(l.role))}</h4><div class="fu-steps">${steps.join('<span class="fu-arr">›</span>')}</div>`;
}

function lessonView(l) {
  const st = fundState(), level = LEVELS.find((x) => x.id === l.level), next = nextLesson(st);
  const order = routeLessons().some((x) => x.id === l.id) ? routeLessons() : LESSONS.filter((x) => x.role === l.role);
  const at = order.findIndex((x) => x.id === l.id), prev = order[at - 1], after = order[at + 1], done = st.passed[l.id];
  const kick = esc(level.name);
  const nav = `<div class="fu-nav"><button class="btn" data-fu="back">‹ La ruta</button><span>Lección ${at + 1} de ${order.length}</span><div>${prev ? `<button class="btn" data-fu="open:${prev.id}" title="${esc(prev.title)}">‹ Anterior</button>` : ''}${after ? `<button class="btn" data-fu="open:${after.id}" title="${esc(after.title)}">Siguiente ›</button>` : ''}</div></div>`;
  const foot = `<div class="fu-foot">${done ? `<button class="btn" data-fu="done:${l.id}">✔ Aprendida (quitar la marca)</button>` : '<span class="dim">Se marca como aprendida al acertar las situaciones.</span>'}${done && next ? `<button class="btn primary" data-fu="open:${next.id}">Siguiente en tu ruta: ${esc(next.title)}</button>` : ''}</div>`;
  const practice = ['wave', 'push', 'freeze', 'objprep', 'cross'].includes(l.id) ? '<div class="btns"><button class="btn" data-view="decide">Practicarlo con momentos de tus partidas</button></div>' : '';
  return `<section class="panel td-main fu-les">${nav}<div class="fu-hd" style="--art:url('${splash(l.role || l.level)}')"><div><small class="td-kick">${kick}${done ? ' · ✔ aprendida' : ''}</small><h2>${esc(l.title)}</h2>
    <blockquote class="fu-idea">${esc(l.idea)}</blockquote></div>${l.role ? `<figure class="fu-mapf">${riftMap(l.role, l.phase, 190)}<figcaption>${esc(phaseName(l.phase))}</figcaption></figure>` : ''}</div>
    ${l.lane != null ? `<figure class="fu-fig">${laneSvg(l.lane)}<figcaption>Tu torre a la izquierda, la suya a la derecha: así se ve la oleada.</figcaption></figure>` : ''}
    <h4 class="fu-h">Lo que tienes que saber</h4><ol class="fu-pts">${l.points.map((p, i) => `<li><i>${i + 1}</i><span>${esc(p)}</span></li>`).join('')}</ol>
    <div class="fu-bad"><b>El error típico</b><p>${esc(l.mistake)}</p></div>
    ${casesView(l)}${l.role ? stepper(l, st) : ''}${videosView(l, st)}${yourData(l, S.me)}${practice}${foot}</section>`;
}

// ---------- la ruta ----------
const tagsOf = (l) => {
  const t = [];
  if (l.check) t.push('<span class="fu-tag me" title="Se mide en tus partidas">Mide tus partidas</span>');
  if (l.lane != null) t.push('<span class="fu-tag">Con esquema</span>');
  const n = (VIDEOS[l.id] || []).length;
  if (n) t.push(`<span class="fu-tag">▶ ${n}</span>`);
  return t.join('');
};

function stepCard(x, st, next, n) {
  const state = st.passed[x.id] ? 'ok' : next && next.id === x.id ? 'run' : '';
  return `<button class="fu-card ${state}" data-fu="open:${x.id}"><i class="fu-dot">${ICON[state] || n}</i><span class="fu-ct"><b>${esc(x.title)}</b><small>${esc(x.idea)}</small><span class="fu-tags">${tagsOf(x)}</span></span></button>`;
}

// una línea cada vez, con sus tres etapas; empieza por la tuya
function linesPanel(lv, st, next) {
  const sel = S.fu.role || myRole() || 'TOP', line = LINES.find((x) => x.id === sel) || LINES[0], mine = myRole();
  const tabs = LINES.map((x) => {
    const n = LESSONS.filter((q) => q.role === x.id && st.passed[q.id]).length;
    return `<button class="fu-rtab ${x.id === line.id ? 'on' : ''}" data-fu="role:${x.id}"><img src="${roleIconUrl(x.id)}" alt="" width="22" height="22"><b>${esc(x.name)}</b><small>${x.id === mine ? 'la tuya · ' : ''}${n} de ${PHASES.length}</small></button>`;
  }).join('');
  const cols = PHASES.map((p, i) => {
    const l = LESSONS.find((x) => x.role === line.id && x.phase === p.id);
    const state = !l ? '' : st.passed[l.id] ? 'ok' : next && next.id === l.id ? 'run' : '';
    return `<button class="fu-ph p${i + 1} ${state}" data-fu="open:${l ? l.id : ''}"><small>Etapa ${i + 1}</small><b>${esc(p.name)}</b><em>${esc(p.about)}</em><span class="fu-ph-l"><i class="fu-dot">${ICON[state] || i + 1}</i>${l ? esc(l.title) : ''}</span><span class="fu-ph-s">${state === 'ok' ? 'Aprendida' : state === 'run' ? 'Siguiente en tu ruta' : 'Pendiente'}</span></button>`;
  }).join('<span class="fu-arr">›</span>');
  return `<section class="fu-level l-line fu-lines"><header style="--art:url('${splash('line')}')"><div><h3>${lv.name}</h3><p>${esc(lv.about)}</p></div></header><div class="fu-rtabs">${tabs}</div>
    <div class="fu-linebox"><div class="fu-mapw">${riftMap(line.id, null, 300)}<small><b class="b">■</b> tu base abajo a la izquierda · <b class="r">■</b> la rival arriba a la derecha</small></div><div><p class="fu-line-about">${esc(line.about)}</p><div class="fu-phases">${cols}</div></div></div></section>`;
}

function levelPanel(lv, st, next) {
  const ls = LESSONS.filter((x) => x.level === lv.id), n = ls.filter((x) => st.passed[x.id]).length;
  return `<section class="fu-level l-${lv.id}"><header style="--art:url('${splash(lv.id)}')"><div><h3>${lv.name}</h3><p>${esc(lv.about)}</p></div><span class="fu-cnt"><b>${n}</b> de ${ls.length}</span></header><div class="fu-prog"><i style="width:${(n / ls.length) * 100}%"></i></div>
    <div class="fu-cards">${ls.map((x, i) => stepCard(x, st, next, i + 1)).join('')}</div></section>`;
}

export function fundView() {
  S.fu ||= { open: null };
  const l = S.fu.open && lessonById(S.fu.open);
  if (l) return `<div class="td fu">${lessonView(l)}</div>`;
  const st = fundState(), next = nextLesson(st), route = routeLessons(), done = route.filter((x) => st.passed[x.id]).length;
  const bad = badVideos(st).split('\n').filter(Boolean).length;
  const lv = next && LEVELS.find((x) => x.id === next.level);
  const hero = `<section class="panel td-main fu-hero">${ring(done, route.length)}<div class="fu-hero-t"><small class="td-kick">Tu ruta${next && next.role ? ` · ${esc(lineName(next.role))}` : lv ? ` · ${esc(lv.name)}` : ''}</small>
    ${next ? `<h2>${esc(next.title)}</h2><p>${esc(next.idea)}</p>` : '<h2>Ruta completada</h2><p>Has marcado todas las lecciones de tu ruta como aprendidas.</p>'}
    <div class="btns">${next ? `<button class="btn primary" data-fu="open:${next.id}">${done ? 'Seguir con esta lección' : 'Empezar'}</button>` : ''}${bad ? `<button class="btn" data-fu="copy">${S.fu.copied ? 'Copiados' : `Copiar los vídeos que no sirven (${bad})`}</button>` : ''}</div></div><img class="fu-coach" src="assets/coach/${next ? 'talk' : 'hype'}.png" alt=""></section>`;
  const levels = LEVELS.map((lv2) => (lv2.id === 'line' ? linesPanel(lv2, st, next) : levelPanel(lv2, st, next))).join('');
  return `<div class="td fu">${hero}${levels}</div>`;
}
