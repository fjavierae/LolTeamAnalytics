// «¿Qué harías aquí?»: la grabación se para antes de un momento que acabó mal, eliges qué harías y luego se ve lo que pasó.
// No hay respuesta «correcta»: se enseñan los hechos (a quién se veía, qué dijo el diagnóstico) y decides tú.
import { S, esc, mmss, champLabel } from './core.js';
import { diagnose } from './diagnosis.js';
import { posAt } from './minimapinsights.js';

export const OPTIONS = ['Retroceder y jugar seguro', 'Pelear', 'Rotar o ir a por un objetivo', 'Seguir farmeando o empujando', 'Poner visión y esperar'];
const BIG = ['dragon', 'herald', 'baron'];
const MAX = 5;

// momentos que merece la pena repensar: primero las muertes que le costaron un objetivo al equipo; ninguno adelanta lo que va a pasar
export function pickMoments(rec) {
  const g0 = rec.g0 || 0, dur = rec.durationSec || 0;
  const lost = (rec.markers || []).filter((m) => BIG.includes(m.type) && m.good === false);
  const out = [];
  for (const m of rec.markers || []) {
    if (m.type !== 'kill' || m.rel !== 'death') continue;
    const costly = lost.find((o) => o.t >= m.t && o.t - m.t <= 60);
    out.push({ t: m.t, vt: m.t - g0, w: costly ? 3 : 2, what: costly ? `${m.label}. Después: ${costly.label.toLowerCase()}.` : `${m.label}.`, lead: 7 });
  }
  for (const o of lost) out.push({ t: o.t, vt: o.t - g0, w: 1, what: `${o.label}.`, lead: 22 });
  const chosen = [];
  for (const x of out.filter((q) => q.vt >= 30 && (!dur || q.vt <= dur)).sort((a, b) => b.w - a.w || a.t - b.t)) {
    if (chosen.length < MAX && !chosen.some((y) => Math.abs(y.t - x.t) < 60)) chosen.push(x);
  }
  return chosen.sort((a, b) => a.t - b.t).map((x) => ({ ...x, from: Math.max(0, x.vt - x.lead - 18), stop: Math.max(1, x.vt - x.lead), until: x.vt + 6 }));
}

// rivales que se veían en el minimapa en los últimos 8 s antes de ese segundo de partida
export function enemiesSeen(an, m, t) {
  if (!an || !an.samples || !an.samples.length || !m || !m.participants) return null;
  const theirs = m.participants.map((p, i) => (p.teamId === m.us ? -1 : i)).filter((i) => i >= 0);
  return theirs.filter((i) => { const x = posAt(an, i, t); return x && x.age <= 8; }).length;
}

let W = null; // { rec, list, i, step, choice, other, an, match }
const root = () => document.querySelector('#modal .whatif');
const video = () => document.getElementById('wi-v');

export function whatifOpen(recId) {
  const rec = ((S.rc && S.rc.list) || []).find((r) => r.id === recId);
  if (!rec) return;
  const list = pickMoments(rec);
  const m = document.querySelector('#modal');
  m.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch { /* ya parado */ } });
  m.innerHTML = `<div class="modal-card wide whatif"><header><h3>¿Qué harías aquí?</h3><button class="x" data-act="close-modal" aria-label="Cerrar">×</button></header>
    ${list.length ? `<div data-draw="wi:${esc(rec.id)}"><video id="wi-v" src="lta-video://rec/${esc(rec.id)}" preload="auto"></video></div><div id="wi-panel" aria-live="polite"></div>` : '<div class="empty">En esta grabación no hay muertes tuyas ni objetivos rivales que repensar. ¡Buena partida!</div>'}</div>`;
  m.classList.add('on');
  if (!list.length) return;
  W = { rec, list, i: 0, step: 'watch', choice: -1, other: 0, an: null, match: rec.matchId ? S.matches.find((x) => x.id === rec.matchId) : null };
  const me = W;
  if (rec.matchId && window.api.minimapGet) window.api.minimapGet(rec.matchId).then((an) => { me.an = an; }).catch(() => {});
  const v = video();
  // los WebM de MediaRecorder no traen duración: hay que ir al final una vez para poder saltar
  v.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(v.duration)) { play(); return; }
    v.addEventListener('timeupdate', function f() { v.removeEventListener('timeupdate', f); play(); });
    v.currentTime = 1e7;
  }, { once: true });
  v.addEventListener('error', () => panel('<div class="empty">No se puede abrir el vídeo de esta grabación (¿se ha borrado o movido?).</div>'));
  v.addEventListener('timeupdate', () => {
    if (W !== me || !root()) return;
    const q = me.list[me.i];
    if (me.step === 'watch' && v.currentTime >= q.stop && v.currentTime < q.until + 30) { v.pause(); me.step = 'ask'; draw(); }
    else if (me.step === 'reveal' && !me.paused && v.currentTime >= q.until) { me.paused = true; v.pause(); }
  });
  draw();
}

function play() {
  const v = video();
  if (!v || !W) return;
  v.controls = false;
  v.currentTime = W.list[W.i].from;
  v.play().catch(() => {});
}
function panel(html) { const p = document.getElementById('wi-panel'); if (p) p.innerHTML = html; }

function facts() {
  const q = W.list[W.i], at = q.t - q.lead, out = [];
  const n = enemiesSeen(W.an, W.match, at);
  if (n != null) out.push(`En el minimapa se veía a <b>${n} de 5</b> rivales cuando se paró el vídeo.`);
  if (W.match) {
    const D = diagnose(W.match, champLabel(W.match));
    const f = D.ok && D.findings.find((x) => Math.abs(x.t - q.t) <= 45);
    if (f) out.push(`<b>${esc(f.title)}.</b> ${esc(f.action)}`);
  }
  return out;
}

function draw() {
  if (!W) return;
  const q = W.list[W.i], head = `<div class="wi-n">Momento ${W.i + 1} de ${W.list.length} · minuto ${mmss(q.t)}</div>`;
  if (W.step === 'watch') panel(`${head}<p class="wi-q">Mira con atención: el vídeo se parará solo.</p>`);
  else if (W.step === 'ask') panel(`${head}<p class="wi-q">¿Qué harías ahora?</p><div class="wi-opts">${OPTIONS.map((o, k) => `<button class="btn" data-wi="pick:${k}">${o}</button>`).join('')}</div>`);
  else if (W.step === 'reveal') {
    const fx = facts();
    panel(`${head}<p class="wi-q">Elegiste: <b>${OPTIONS[W.choice]}</b></p><p class="wi-what">Lo que pasó: ${esc(q.what)}</p>${fx.map((x) => `<p class="wi-fact">${x}</p>`).join('')}
      <p class="wi-q">Lo que hiciste en la partida, ¿lo repetirías?</p><div class="wi-opts"><button class="btn" data-wi="rate:same">Sí, lo repetiría</button><button class="btn primary" data-wi="rate:other">No, haría otra cosa</button></div>`);
  } else if (W.step === 'done') {
    panel(`<p class="wi-q">${W.other ? `En <b>${W.other}</b> de ${W.list.length} momentos harías otra cosa. Los he guardado como notas en la grabación y en tu Cuaderno.` : `Repetirías los ${W.list.length}. Si el resultado no te gustó, quizá el problema venga de antes: mira el análisis.`}</p>
      <div class="wi-opts"><button class="btn primary" data-act="close-modal">Terminar</button>${W.match ? `<button class="btn" data-match="${esc(W.match.id)}">Ver el análisis</button>` : ''}</div>`);
  }
}

export async function whatifAction(a) {
  if (!W || !root()) return;
  const [k, v] = a.split(':'), el = video();
  if (k === 'pick' && W.step === 'ask') {
    W.choice = +v; W.step = 'reveal'; W.paused = false; draw();
    if (el) { el.controls = true; el.play().catch(() => {}); }
  } else if (k === 'rate' && W.step === 'reveal') {
    const q = W.list[W.i];
    if (v === 'other') {
      W.other++;
      const r = W.rec;
      r.notes = [...(r.notes || []), { id: 'w' + Date.now().toString(36), t: Math.round(q.stop), text: `¿Qué harías aquí? ${OPTIONS[W.choice]}. (${q.what})`, at: Date.now() }];
      await window.api.recSetNotes(r.id, r.notes);
    }
    if (W.i + 1 < W.list.length) { W.i++; W.step = 'watch'; draw(); play(); }
    else { W.step = 'done'; if (el) el.pause(); draw(); }
  }
}
