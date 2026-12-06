// Sección «Lo que se vio en el minimapa» del análisis de una partida: lee la grabación (si existe) y cuenta visión y llegada a objetivos.
import { S } from './core.js';
import { recForMatch } from './recview.js';
import { minimapInsights } from './minimapinsights.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cache = {};          // matchId -> análisis | false (no hay) | undefined (sin cargar)
let run = null;            // { recId, matchId, p }
const errs = {};           // matchId -> mensaje del último fallo
let wired = false;

const game = (m) => ({ teams: m.participants.map((p) => p.teamId), us: m.us, kills: (m.tl && m.tl.kills) || [], mon: (m.tl && m.tl.mon) || [] });
function wire() {
  if (wired || !window.api.onMinimapProgress) return;
  wired = true;
  window.api.onMinimapProgress((e) => { if (run && run.recId === e.recId) { run.p = e.p; paint(); } });
}
function paint() {
  const el = document.getElementById('mm-sec');
  if (el && el.dataset.id) el.outerHTML = minimapHtml(S.matches.find((x) => x.id === el.dataset.id), true);
}

export function minimapHtml(m, noLoad) {
  if (!m || typeof window === 'undefined' || !window.api || !window.api.minimapGet || !m.participants || m.participants.length !== 10) return '';
  const rec = recForMatch(m.id);
  if (!rec && !cache[m.id]) return '';
  wire();
  const wrap = (body) => `<section class="mv-sec mmv" id="mm-sec" data-id="${esc(m.id)}"><h4>Lo que se vio en el minimapa del vídeo</h4>${body}</section>`;
  if (run && run.matchId === m.id) return wrap(`<div class="mm-run"><div class="mm-bar"><i style="width:${Math.round((run.p || 0) * 100)}%"></i></div><small>Leyendo el minimapa de la grabación… ${Math.round((run.p || 0) * 100)} % · tarda unos 30 s por partida y se puede seguir usando la app.</small> <button class="btn" data-mm="cancel">Cancelar</button></div>`);
  if (cache[m.id] === undefined && !noLoad) {
    cache[m.id] = null;
    window.api.minimapGet(m.id).then((a) => { cache[m.id] = a || false; paint(); }).catch(() => { cache[m.id] = false; });
  }
  const an = cache[m.id];
  if (!an) {
    const msg = errs[m.id] ? `<p class="mm-err">${esc(errs[m.id])}</p>` : '';
    return wrap(`${msg}<p class="hint">Se puede leer el minimapa de la grabación para ver si teníais visión de los rivales antes de cada pelea y si llegasteis juntos a los objetivos. Se hace en tu ordenador, sin enviar nada.</p><div class="btns"><button class="btn" data-mm="run:${esc(rec.id)}:${esc(m.id)}">Analizar el minimapa</button></div>`);
  }
  const R = minimapInsights(an, game(m));
  if (!R) return '';
  const vis = R.vision.length ? `<div class="mm-vis">${R.vision.map((v) => `<div class="tile"><small>Rivales a la vista · ${esc(v.label)}</small><b>${v.avg} <small>de 5</small></b></div>`).join('')}</div>` : '';
  const items = R.items.length ? `<div class="mm-it">${R.items.map((i) => `<div class="mm-i ${i.tone}"><b>${esc(i.text)}</b></div>`).join('')}</div>` : '<p class="hint">No se ve nada claro que corregir: ninguna pelea a ciegas ni objetivo al que llegarais tarde.</p>';
  return wrap(`${vis}${items}<p class="hint">Se ve lo que muestra el minimapa: un rival que no aparece puede estar en la niebla o no haberse reconocido (se reconoce el ${Math.round(R.coverage * 100)} % de iconos por fotograma). Solo se comenta lo que se sale de lo normal. <a class="lnk" data-mm="rerun:${esc(rec ? rec.id : '')}:${esc(m.id)}">Volver a analizar</a></p>`);
}

export async function mmAction(a) {
  const [k, recId, matchId] = a.split(':');
  if (k === 'cancel') { window.api.minimapCancel(); return; }
  if ((k === 'run' || k === 'rerun') && recId) {
    wire(); run = { recId, matchId, p: 0 }; errs[matchId] = ''; paint();
    const r = await window.api.minimapRun(recId).catch((e) => ({ ok: false, message: String(e) }));
    run = null;
    if (r && r.ok) cache[matchId] = r.data; else errs[matchId] = (r && r.message) || 'No se pudo analizar.';
    paint();
  }
}
