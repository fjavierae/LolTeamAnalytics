// Pantalla del Wrapped: eliges jugador, bajas el año completo, lo ves como una historia y guardas las láminas.
import { S, esc, champ } from './core.js';
import { computeWrapped, computeTeam } from './wrappedstats.js';
import { slides, W, H } from './wrappedcards.js';

const DD = 'https://ddragon.leagueoflegends.com/cdn';
// en enero todavía se enseña el año que acaba de terminar
export const wrapYear = (now = new Date()) => (now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear());
const U = (S.wr = S.wr || { pi: null, data: {}, busy: null, progress: '', msg: '', story: null });
let rerender = () => {};
const player = () => (U.pi != null && S.profiles[U.pi] ? U.pi : S.me != null ? S.me : 0);

// ---------- imágenes ----------
const imgs = new Map();
function load(src) {
  if (!imgs.has(src)) {
    imgs.set(src, new Promise((ok) => {
      const i = new Image();
      if (!src.startsWith('data:')) i.crossOrigin = 'anonymous'; // sin esto el lienzo no se puede exportar
      i.onload = () => ok(i);
      i.onerror = () => { imgs.delete(src); ok(null); };
      i.src = src;
    }));
  }
  return imgs.get(src);
}
const url = (kind, id) => (kind === 'splash' ? `${DD}/img/champion/splash/${champ(id).id}_0.jpg` : `${DD}/${S.ver}/img/champion/${champ(id).id}.png`);

async function render1(slide) {
  const got = new Map(await Promise.all(slide.arts.map(async ([kind, id]) => [kind + id, await load(url(kind, id))])));
  const coachData = window.api.wrappedCoach ? await window.api.wrappedCoach('hype').catch(() => null) : null;
  const A = { splash: (id) => got.get('splash' + id), square: (id) => got.get('square' + id), coach: coachData ? await load(coachData) : null };
  await Promise.all(['800 40px Cinzel', '900 40px Cinzel', '700 40px Cinzel', '500 20px "Inter Variable"', '700 20px "Inter Variable"'].map((f) => document.fonts.load(f).catch(() => {})));
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  slide.draw(cv.getContext('2d'), A);
  return cv;
}

// ---------- datos ----------
function stats(pi) {
  const d = U.data[pi];
  if (!d) return null;
  const friends = S.profiles.map((p) => ({ puuid: p.puuid, name: p.gameName }));
  const timelines = new Map(S.matches.filter((m) => m.tl).map((m) => [m.id, m.tl]));
  // las del año completo y, por si acaso, las que la app ya tiene cargadas
  const all = new Map([...S.matches, ...d.matches].map((m) => [m.id, m]));
  const year = wrapYear();
  const w = computeWrapped([...all.values()], S.profiles[pi].puuid, { year, friends, timelines });
  return w && { w, team: computeTeam([...all.values()], friends, year) };
}
function deck(pi) {
  const st = stats(pi);
  return st ? slides({ w: st.w, team: st.team, name: S.profiles[pi].gameName, champName: (id) => champ(id).name }) : [];
}
async function loadData(pi) {
  if (U.data[pi] === undefined && window.api.wrappedLoad && !S.demo) {
    U.data[pi] = null;
    U.data[pi] = await window.api.wrappedLoad(S.profiles[pi].puuid, wrapYear()).catch(() => ({ matches: [], complete: false, missing: null }));
    rerender();
  } else if (U.data[pi] === undefined) { U.data[pi] = { matches: [], complete: false, missing: null }; rerender(); }
}

// ---------- vista ----------
export function wrappedView() {
  const year = wrapYear(), pi = player(), d = U.data[pi];
  const who = `<div class="seg wrap">${S.profiles.map((p, i) => `<button class="${i === pi ? 'on' : ''}" data-wr="pi:${i}">${esc(p.gameName)}</button>`).join('')}</div>`;
  if (!d) return `<section class="wr">${who}<div class="empty big">Preparando tu ${year}…</div></section>`;
  const list = deck(pi);
  if (!list.length) return `<section class="wr">${who}<div class="empty big">No hay partidas de ${year} de este jugador.</div></section>`;
  const busy = U.busy === pi;
  const full = d.complete
    ? `<p class="wr-ok">✔ Año completo descargado.</p>`
    : `<div class="wr-warn"><p><b>Faltan partidas.</b> La app solo guarda las partidas en grupo y las últimas de solo/dúo${d.missing ? ` (quedan ${d.missing} por bajar)` : ''}. Descarga el año completo antes de presumir: puede tardar unos minutos.</p>
      ${busy ? `<p class="wr-prog" id="wr-prog">${esc(U.progress || 'Pidiendo la lista de partidas…')}</p><button class="btn" data-wr="cancel">Parar</button>` : `<button class="btn primary" data-wr="fetch" ${U.busy != null ? 'disabled' : ''}>Descargar mi año completo</button>`}</div>`;
  return `<section class="wr">${who}${full}
    <div class="wr-top"><button class="btn primary wr-play" data-wr="play">▶ Ver mi Wrapped ${year}</button><button class="btn" data-wr="all">Guardar todas las imágenes</button><span class="hint" id="wr-msg">${esc(U.msg)}</span></div>
    <div class="wr-grid">${list.map((s, i) => `<figure class="wr-card"><div class="wr-cv" data-wrs="${i}" data-wr="play:${i}" title="Ver en grande"></div><figcaption><span>${esc(s.label)}</span><button class="lnk" data-wr="copy:${i}">Copiar</button><button class="lnk" data-wr="save:${i}">Guardar</button></figcaption></figure>`).join('')}</div>
    <p class="hint">Solo cuenta partidas de la Grieta del Invocador de ${year} (ni ARAM ni Arena) y deja fuera los remakes. Las imágenes miden 1080 × 1920, el tamaño de una historia, y se guardan en Imágenes › Premade Analytics. Llevan los nombres de tus compañeros de grupo.</p></section>`;
}

// después de pintar: carga los datos y dibuja las miniaturas una a una
export async function wrappedAfter(rr) {
  rerender = rr;
  const pi = player();
  if (U.data[pi] === undefined) { loadData(pi); return; }
  const list = deck(pi);
  for (let i = 0; i < list.length; i++) {
    const box = document.querySelector(`[data-wrs="${i}"]`);
    if (!box) return; // se ha cambiado de pantalla
    const cv = await render1(list[i]);
    const now = document.querySelector(`[data-wrs="${i}"]`);
    if (now) now.replaceChildren(cv);
  }
}

// ---------- historia a pantalla completa ----------
const SECONDS = 6;
function stopStory() { if (U.story) clearTimeout(U.story.timer); U.story = null; }
export function closeStory() { stopStory(); const el = document.getElementById('wr-story'); if (el) el.remove(); }
async function showSlide(i) {
  const st = U.story;
  if (!st) return;
  if (i >= st.list.length) { closeStory(); return; }
  st.i = Math.max(0, i);
  clearTimeout(st.timer);
  const el = document.getElementById('wr-story');
  if (!el) { stopStory(); return; }
  el.querySelectorAll('.wr-bars i').forEach((b, k) => { b.className = k < st.i ? 'done' : ''; });
  const cv = await render1(st.list[st.i]);
  if (U.story !== st) return;
  el.querySelector('.wr-stage').replaceChildren(cv);
  const bar = el.querySelectorAll('.wr-bars i')[st.i];
  if (bar) bar.className = 'on';
  st.timer = setTimeout(() => showSlide(st.i + 1), SECONDS * 1000);
}
function play(from) {
  closeStory();
  const list = deck(player());
  if (!list.length) return;
  const el = document.createElement('div');
  el.id = 'wr-story';
  el.innerHTML = `<div class="wr-bars">${list.map(() => '<i></i>').join('')}</div><button class="x" data-wr="close" aria-label="Cerrar">×</button>
    <div class="wr-stage" data-wr="next" title="Pulsa para pasar"></div>
    <div class="wr-ctrl"><button class="btn" data-wr="prev">‹ Anterior</button><button class="btn" data-wr="copycur">Copiar</button><button class="btn" data-wr="savecur">Guardar</button><button class="btn primary" data-wr="next">Siguiente ›</button></div>`;
  document.body.appendChild(el);
  U.story = { list, i: 0, timer: null };
  showSlide(from);
}

// ---------- acciones ----------
const say = (m) => { U.msg = m; const el = document.getElementById('wr-msg'); if (el) el.textContent = m; };
const fileName = (pi, i, s) => `${S.profiles[pi].gameName} ${wrapYear()} ${String(i + 1).padStart(2, '0')} ${s.id}`;
async function exportSlides(indexes) {
  const pi = player(), list = deck(pi), images = [];
  for (const i of indexes) {
    if (!list[i]) continue;
    images.push({ name: fileName(pi, i, list[i]), data: (await render1(list[i])).toDataURL('image/png') });
  }
  const r = await window.api.wrappedSave(images, wrapYear());
  say(r.ok ? `Guardadas ${r.n} en ${r.folder}` : 'No se pudo guardar.');
}
async function copySlide(i) {
  const s = deck(player())[i];
  if (!s) return;
  const ok = await window.api.wrappedCopy((await render1(s)).toDataURL('image/png'));
  say(ok ? 'Copiada: pégala en WhatsApp, Discord o donde quieras.' : 'No se pudo copiar.');
}
function flash(m) { const b = document.querySelector('#wr-story [data-wr="copycur"]'); if (b) { b.textContent = m; setTimeout(() => { b.textContent = 'Copiar'; }, 1600); } }

export async function wrappedAction(a) {
  const [k, v] = a.split(':');
  const pi = player();
  try {
    if (k === 'pi') { U.pi = +v; U.msg = ''; rerender(); }
    else if (k === 'play') play(v ? +v : 0);
    else if (k === 'close') closeStory();
    else if (k === 'next' && U.story) showSlide(U.story.i + 1);
    else if (k === 'prev' && U.story) showSlide(U.story.i - 1);
    else if (k === 'copycur' && U.story) { clearTimeout(U.story.timer); await copySlide(U.story.i); flash('Copiada ✔'); }
    else if (k === 'savecur' && U.story) { clearTimeout(U.story.timer); await exportSlides([U.story.i]); }
    else if (k === 'copy') await copySlide(+v);
    else if (k === 'save') await exportSlides([+v]);
    else if (k === 'all') { say('Dibujando las imágenes…'); await exportSlides(deck(pi).map((_, i) => i)); }
    else if (k === 'cancel') await window.api.wrappedCancel();
    else if (k === 'fetch') {
      U.busy = pi; U.progress = ''; rerender();
      const r = await window.api.wrappedFetch(S.profiles[pi].puuid, wrapYear());
      U.busy = null;
      delete U.data[pi];
      U.msg = r.ok ? '' : r.stopped ? 'Descarga parada: lo bajado se queda guardado.' : r.message || 'No se pudo descargar.';
      if (S.view === 'wrapped') loadData(pi);
    }
  } catch (e) { console.error(e); say('Algo ha fallado: ' + e.message); }
}
export function wrappedProgress(p) {
  U.progress = p.wait ? `Riot pide esperar ${p.wait} s (límite de la API)…` : `Descargando partidas: ${p.done} de ${p.total}`;
  const el = document.getElementById('wr-prog');
  if (el) el.textContent = U.progress;
}
