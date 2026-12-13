// Sección «Lo que se vio en el minimapa» del análisis de una partida: lee la grabación (si existe) y enseña visión, peleas, objetivos y un mapa reproducible.
import { S, champ, mmss } from './core.js';
import { recForMatch, watchBtn } from './recview.js';
import { minimapInsights, posAt } from './minimapinsights.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cache = {};          // matchId -> análisis | false (no hay) | null (cargando) | undefined (sin cargar)
const errs = {};           // matchId -> mensaje del último fallo
let run = null;            // { recId, matchId, p }
let wired = false;
const V = { id: '', t: 0, timer: null };   // mapa reproducible
const MAPSZ = 520;
const imgs = {};
const img = (url) => { if (!imgs[url]) { const i = new Image(); i.onload = () => drawMap(); i.src = url; imgs[url] = i; } return imgs[url]; };
const KIND = { fight: 'Pelea', obj: 'Objetivo', death: 'Tu muerte' };

const game = (m) => ({ teams: m.participants.map((p) => p.teamId), us: m.us, kills: (m.tl && m.tl.kills) || [], mon: (m.tl && m.tl.mon) || [], me: myIndex(m) });
function myIndex(m) { const x = (m.members || []).find((q) => q.pi === S.me); return x ? m.participants.indexOf(x.p) : null; }
const matchOf = (id) => S.matches.find((x) => x.id === id);

function wire() {
  if (wired || !window.api.onMinimapProgress) return;
  wired = true;
  window.api.onMinimapProgress((e) => { if (run && run.recId === e.recId) { run.p = e.p; paint(); } });
  document.addEventListener('input', (e) => { if (e.target && e.target.id === 'mm-sl') { V.t = +e.target.value; drawMap(); } });
}
function paint() {
  const el = document.getElementById('mm-sec');
  if (el && el.dataset.id) { stop(); el.outerHTML = minimapHtml(matchOf(el.dataset.id), true); setTimeout(drawMap, 0); }
}
function stop() { if (V.timer) { clearInterval(V.timer); V.timer = null; } const b = document.querySelector('[data-mm="play"]'); if (b) b.textContent = '▶'; }

// ---- mapa reproducible ----
function drawMap() {
  const cv = document.getElementById('mm-cv'), m = matchOf(V.id), an = cache[V.id];
  if (!cv || !m || !an) return;
  const x = cv.getContext('2d'), P = m.participants;
  x.clearRect(0, 0, MAPSZ, MAPSZ);
  const bg = img('assets/map_real.jpg'); if (bg.complete && bg.naturalWidth) { x.globalAlpha = 0.9; x.drawImage(bg, 0, 0, MAPSZ, MAPSZ); x.globalAlpha = 1; }
  x.fillStyle = 'rgba(2,8,18,.35)'; x.fillRect(0, 0, MAPSZ, MAPSZ);
  const px = (p) => [(p[0] / 14820) * MAPSZ, MAPSZ - (p[1] / 14820) * MAPSZ];
  P.forEach((p, i) => {
    const mine = p.teamId === m.us, a = posAt(an, i, V.t);
    if (!a || a.age > (mine ? 40 : 15)) return;
    const [cx, cy] = px(a.p), fresh = a.age <= 10;
    x.globalAlpha = fresh ? 1 : 0.45;
    x.save(); x.beginPath(); x.arc(cx, cy, 14, 0, Math.PI * 2); x.clip();
    const im = img(`https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/champion/${champ(p.championId).id}.png`);
    if (im.complete && im.naturalWidth) x.drawImage(im, cx - 14, cy - 14, 28, 28); else { x.fillStyle = mine ? '#2b6cb0' : '#b02b3c'; x.fillRect(cx - 14, cy - 14, 28, 28); }
    x.restore();
    x.lineWidth = 3; x.strokeStyle = mine ? '#38bdf8' : '#f85149'; x.beginPath(); x.arc(cx, cy, 14, 0, Math.PI * 2); x.stroke();
    x.globalAlpha = 1;
  });
  const lab = document.getElementById('mm-tl'); if (lab) lab.textContent = mmss(V.t);
  const vid = document.getElementById('mm-vid'); if (vid) vid.dataset.rc = `watch:${vid.dataset.rc.split(':')[1]}:${Math.max(0, Math.round(V.t + +vid.dataset.off))}`;
  const sl = document.getElementById('mm-sl'); if (sl && +sl.value !== V.t) sl.value = V.t;
}

// segundos que el vídeo va por delante del reloj de Riot en esa partida (medido al calibrar; 15 si aún no se ha analizado)
export const videoOffset = (id) => (cache[id] && cache[id].cal && cache[id].cal.offset) || 15;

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
    return wrap(`${msg}<p class="hint">Se lee el minimapa de la grabación (en tu ordenador, sin enviar nada) para contarte si veíais a los rivales antes de cada pelea, si llegasteis juntos a los objetivos y de dónde te vinieron las muertes. Además queda un mapa reproducible con la posición de todos cada 10 segundos.</p><div class="btns"><button class="btn" data-mm="run:${esc(rec ? rec.id : '')}:${esc(m.id)}">Analizar el minimapa</button></div>`);
  }
  const R = minimapInsights(an, game(m));
  if (!R) return '';
  if (V.id !== m.id) { V.id = m.id; V.t = Math.min(R.end, 300); }
  const P = m.participants;
  setTimeout(drawMap, 60); // el mapa se dibuja cuando la sección ya está en la página
  const off = (an.cal && an.cal.offset) || 15; // el vídeo va unos segundos por delante del reloj de Riot: se ajusta con lo que midió la calibración
  const watch = (t, label) => (rec ? watchBtn(m.id, t + off, label) : '');

  // resumen en una frase y cuatro cifras
  const parts = [];
  if (R.nFights) parts.push(R.blind ? `De ${R.nFights} peleas, ${R.blind} empezaron sin tener a los rivales a la vista` : `Las ${R.nFights} peleas empezaron con los rivales localizados`);
  if (R.late) parts.push(`en ${R.late} objetivo${R.late > 1 ? 's' : ''} del rival llegasteis tarde`);
  if (R.myDeaths) parts.push(`${R.fogDeaths} de tus ${R.myDeaths} muertes vinieron desde la niebla`);
  const sum = parts.length ? parts.join('; ') + '.' : 'No hay peleas ni objetivos con datos suficientes para sacar conclusiones.';
  const tile = (l, v, bad) => `<div class="tile ${bad ? 'bad' : ''}"><small>${l}</small><b>${v}</b></div>`;
  const tiles = `<div class="mm-vis">${tile('Peleas a ciegas', `${R.blind} <small>de ${R.nFights}</small>`, R.blind > R.nFights / 2)}${tile('Objetivos rivales sin llegar', R.late, R.late > 0)}${tile('Tus muertes desde la niebla', `${R.fogDeaths} <small>de ${R.myDeaths}</small>`, R.myDeaths && R.fogDeaths / R.myDeaths > 0.5)}${R.vision.map((v) => tile('A la vista · ' + esc(v.label), `${v.avg} <small>de 5</small>`, v.avg < 1.5)).join('')}</div>`;

  // franja de visión: una barra por fotograma (altura = rivales a la vista), con las peleas y objetivos marcados
  const end = R.end || 1;
  const strip = `<div class="mm-strip" title="Cada barra es un fotograma; su altura, cuántos rivales se veían.">${R.strip.map(([t, n]) => `<button class="mm-b n${n}" style="height:${Math.max(6, n * 20)}%" data-mm="seek:${t}" title="${esc(mmss(t))} · ${n} de 5 rivales a la vista"></button>`).join('')}${R.marks.map((k) => `<i class="mm-mk ${k.tone} ${k.kind}" style="left:${Math.min(99, (k.t / end) * 100)}%" title="${esc(KIND[k.kind])} ${esc(mmss(k.t))}"></i>`).join('')}</div>
    <div class="mm-ax"><span>0:00</span><span>${esc(mmss(end / 2))}</span><span>${esc(mmss(end))}</span></div>
    <p class="hint mm-lg"><i class="mm-sw n0"></i> ninguno a la vista <i class="mm-sw n3"></i> 3 <i class="mm-sw n5"></i> los 5 · marcas arriba: <i class="mm-mk bad"></i> mal <i class="mm-mk good"></i> bien <i class="mm-mk warn"></i> dudoso. Pulsa una barra para ver ese momento en el mapa.</p>`;

  // quién se veía más y menos
  const row = (e) => `<div class="mm-en"><img src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/champion/${champ(P[e.i].championId).id}.png" alt=""><span>${esc(champ(P[e.i].championId).name)}</span><div class="mm-pb"><i style="width:${e.pct}%"></i></div><em>${e.pct} %</em></div>`;
  const enemies = `<div class="mm-ens"><h5>A quién se veía</h5>${R.enemies.map(row).join('')}<p class="hint">Porcentaje de fotogramas en que ese rival estaba a la vista. Al que menos se ve es al que más sorprende.</p></div>`;

  const map = `<div class="mm-map"><div><div data-draw="mm:${esc(m.id)}"><canvas id="mm-cv" width="${MAPSZ}" height="${MAPSZ}"></canvas></div>
    <div class="mm-ctl"><button class="btn" data-mm="step:-10">‹ 10 s</button><button class="btn" data-mm="play">▶</button><button class="btn" data-mm="step:10">10 s ›</button><input id="mm-sl" type="range" min="0" max="${end}" step="1" value="${V.t}"><b id="mm-tl">${mmss(V.t)}</b>${rec ? `<button class="lnk rv-go" id="mm-vid" data-rc="watch:${esc(rec.id)}:${Math.max(0, Math.round(V.t + off - (rec.g0 || 0)))}" data-off="${off - (rec.g0 || 0)}" title="Abre la grabación en este momento del mapa">▶ ver este momento en el vídeo</button>` : ''}</div></div>${enemies}</div>`;

  // momentos clave
  const cards = R.items.length ? `<div class="mm-it">${R.items.map((i) => `<div class="mm-i ${i.tone}"><small>${esc(KIND[i.kind])} · ${esc(mmss(i.t))}</small><p>${esc(i.text)}</p><div><button class="btn" data-mm="seek:${Math.max(0, i.t - 20)}">Ver en el mapa</button> ${watch(i.t, '▶ vídeo')}</div></div>`).join('')}</div>` : '<p class="hint">No hay momentos claros que corregir: ninguna pelea a ciegas ni objetivo al que llegarais tarde.</p>';

  return wrap(`<p class="mm-sum">${esc(sum)}</p>${tiles}<h5 class="mm-h">Rivales a la vista durante la partida</h5>${strip}<h5 class="mm-h">Mapa de la partida</h5>${map}<h5 class="mm-h">Momentos clave</h5>${cards}
    <p class="hint">Se ve lo que muestra el minimapa: un rival que no aparece puede estar en la niebla o no haberse reconocido (se reconoce el ${Math.round(R.coverage * 100)} % de iconos por fotograma). Solo se comenta lo que se sale de lo normal. <a class="lnk" data-mm="rerun:${esc(rec ? rec.id : '')}:${esc(m.id)}">Volver a analizar</a></p>`);
}

export async function mmAction(a) {
  const [k, recId, matchId] = a.split(':');
  if (k === 'cancel') { window.api.minimapCancel(); return; }
  if (k === 'seek') { stop(); V.t = Math.max(0, +recId); drawMap(); const cv = document.getElementById('mm-cv'); if (cv) cv.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
  if (k === 'step') { V.t = Math.max(0, V.t + (+recId)); drawMap(); return; }
  if (k === 'play') {
    if (V.timer) { stop(); return; }
    const b = document.querySelector('[data-mm="play"]'); if (b) b.textContent = '⏸';
    V.timer = setInterval(() => { const sl = document.getElementById('mm-sl'); if (!sl || V.t >= +sl.max) { stop(); return; } V.t += 2; drawMap(); }, 100);
    return;
  }
  if ((k === 'run' || k === 'rerun') && recId) {
    wire(); run = { recId, matchId, p: 0 }; errs[matchId] = ''; paint();
    const r = await window.api.minimapRun(recId).catch((e) => ({ ok: false, message: String(e) }));
    run = null;
    if (r && r.ok) cache[matchId] = r.data; else errs[matchId] = (r && r.message) || 'No se pudo analizar.';
    paint();
  }
}
