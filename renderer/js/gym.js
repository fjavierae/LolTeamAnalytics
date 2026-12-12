// Entrenamiento: menú de minijuegos, rutina recomendada, ranking del grupo y la partida a pantalla completa.
import { S, esc, champ, champIcon, cimg, coachImg, ago, pname } from './core.js';
import { GAMES, W, H, createGame } from './gymsim.js';
import { createStage, matchModels, matchElements, SIN, COS, HEIGHT } from './gym3d.js';
import { load, addRun, bestOf, nextLevel, ranking, shareCode, importCode, routine } from './gymdata.js';

S.gym = S.gym || { sel: 'smite', lv: {}, champ: null, msg: '' };
const G = S.gym;
if (!GAMES[G.sel]) G.sel = 'smite'; // el juego elegido pudo ser uno de los que ya no existen
// qué campeones tienen modelo 3D en la carpeta local
function models() {
  if (!G.models && !G.asking && window.api && window.api.modelList) { G.asking = true; window.api.modelList().then((f) => { G.models = matchModels(f || [], S.champs); G.elements = matchElements(f || []); G.asking = false; repaint(); }).catch(() => { G.models = {}; G.asking = false; }); }
  return G.models || {};
}
export const gymPlayer = () => (S.me != null && S.profiles[S.me] ? pname(S.me) : 'Yo');
const mine = () => (S.me != null && S.T && S.T.players ? S.T.players[S.me] : null);
const scoreText = (g, r) => (g === 'smite' ? `${r.score}/8` : `${r.score} ${GAMES[g].unit}`);
const markText = (g, r) => (GAMES[g].flat ? scoreText(g, r) : `Nivel ${r.lv}${r.pass ? ' superado' : ''} · ${scoreText(g, r)}`);

const levelFor = (g, runs) => (GAMES[g].flat ? 1 : G.lv[g] || nextLevel(runs, g, gymPlayer()));

function profile() {
  const p = mine();
  return p && p.a ? { role: S.profiles[S.me].role, csm: p.a.csm, deaths: p.a.deaths, g: p.a.g } : null;
}

export function gymView() {
  const d = load(), me = gymPlayer(), sel = G.sel, game = GAMES[sel], lv = levelFor(sel, d.runs);
  const today = new Date().toDateString(), doneToday = new Set(d.runs.filter((r) => r.p === me && new Date(r.t).toDateString() === today).map((r) => r.g));
  const rt = routine(profile());
  const left = rt.filter((x) => !doneToday.has(x.g)).length;
  const coach = `<section class="stage mini"><div class="st-fig"><img src="${coachImg(left ? 'hype' : 'laugh')}" alt="Coach"></div><div class="st-main"><div class="bubble big">${S.me == null ? 'Dime quién eres (arriba a la derecha) y te preparo la rutina con tus partidas. Mientras, aquí va una general.' : left ? `<b>${esc(me)}</b>, tu rutina de hoy: ${left === 1 ? 'te queda un ejercicio' : `te quedan ${left} ejercicios`}.` : `Rutina de hoy completa, <b>${esc(me)}</b>. Si quieres más, sube de nivel.`}</div>
    <div class="gy-rt">${rt.map((x, i) => `<button class="${doneToday.has(x.g) ? 'done' : ''}" data-gym="go:${x.g}"><i>${doneToday.has(x.g) ? '✔' : i + 1}</i><span><b>${GAMES[x.g].name}</b><small>${esc(x.why)}</small></span></button>`).join('')}</div></div></section>`;
  const cards = Object.entries(GAMES).map(([id, g]) => {
    const b = bestOf(d.runs, id, me);
    return `<button class="gy-card ${sel === id ? 'on' : ''}" data-gym="sel:${id}"><small>${g.skill}</small><b>${g.name}</b><span>${g.short}</span><em>${b ? markText(id, b) : 'Sin marca'}</em></button>`;
  }).join('');
  const levels = game.flat ? '' : `<h4 class="sub-h">Nivel</h4><div class="seg wrap">${Array.from({ length: 10 }, (_, i) => `<button class="${lv === i + 1 ? 'on' : ''}" data-gym="lv:${i + 1}">${i + 1}</button>`).join('')}</div>`;
  const hist = d.runs.filter((r) => r.p === me && r.g === sel).slice(-8).reverse();
  const setup = `<section class="panel gy-setup"><header><h3>${game.name}</h3><span>${game.short}</span></header>${levels}<p class="hint"><b>Controles:</b> ${game.keys} · Esc: salir · R: repetir</p><button class="btn primary big" data-gym="play">Jugar</button>
    ${hist.length ? `<h4 class="sub-h">Tus últimos intentos</h4><table class="tbl dense"><tbody>${hist.map((r) => `<tr><td>${ago(r.t)}</td><td>${GAMES[sel].flat ? '' : `Nivel ${r.lv}`}</td><td>${scoreText(sel, r)}</td><td class="${r.pass ? 'up' : 'dn'}">${r.pass ? 'Superado' : 'No superado'}</td></tr>`).join('')}</tbody></table>` : ''}</section>`;
  const rk = ranking(d, sel);
  const rows = rk.map((r, i) => `<tr class="${r.p === me ? 'me' : ''}"><td>${i + 1}</td><td><b>${esc(r.p)}</b>${r.shared ? ' <small>(por código)</small>' : ''}</td><td>${markText(sel, r)}</td></tr>`).join('');
  const board = `<section class="panel"><header><h3>Ranking del grupo</h3><span>${game.name}</span></header>${rows ? `<table class="tbl dense"><tbody>${rows}</tbody></table>` : '<div class="empty sm">Todavía no hay marcas en este juego.</div>'}
    <p class="hint">No hay servidor: cada uno copia su código, lo pega en Discord y los demás lo importan aquí.</p><div class="btns"><button class="btn" data-gym="copy">Copiar mis marcas</button></div>
    <div class="gy-imp"><input class="sel" id="gy-code" placeholder="Pega aquí el código de un compañero" autocomplete="off"><button class="btn" data-gym="import">Importar</button></div>${G.msg ? `<p class="hint">${esc(G.msg)}</p>` : ''}</section>`;
  return `${coach}<div class="gy-cards">${cards}</div><div class="grid g2">${setup}${board}</div>`;
}

export function gymAction(a) {
  const [k, v] = a.split(':');
  if (k === 'sel') { G.sel = v; G.msg = ''; }
  else if (k === 'go') { G.sel = v; delete G.lv[v]; startPlay(); }
  else if (k === 'lv') G.lv[G.sel] = +v;
  else if (k === 'play') startPlay();
  else if (k === 'copy') {
    const code = shareCode(gymPlayer());
    if (!code) G.msg = 'Aún no tienes marcas que compartir.';
    else navigator.clipboard.writeText(code).then(() => { G.msg = 'Código copiado. Pégalo en vuestro Discord.'; repaint(); }, () => { G.msg = 'No se pudo copiar al portapapeles.'; repaint(); });
  } else if (k === 'import') {
    const i = document.getElementById('gy-code'), r = importCode(i && i.value, gymPlayer());
    G.msg = r.ok ? `Marcas de ${r.name} añadidas al ranking.` : r.message;
  }
}
export function gymChange() { /* sin ajustes por campeón */ }
const repaint = () => { if (S.view === 'gym' && S.render) S.render(true); };

// ---------- partida ----------
let P = null;
const img = (src) => { const i = new Image(); i.src = src; return i; };

export function startPlay() {
  stopPlay();
  const id = G.sel, d = load(), lv = levelFor(id, d.runs), cid = null;
  const el = document.createElement('div');
  el.className = 'gy-ov';
  el.innerHTML = `<header><b>${GAMES[id].name}</b><span>${GAMES[id].flat ? '' : `Nivel ${lv}`}${cid ? ` · ${esc(champ(cid).name)}` : ''}</span><small>${GAMES[id].keys}</small><button class="btn" data-x="quit">Salir (Esc)</button></header><div class="gy-stage"><div class="gy-field"><canvas class="gy-3d" width="${W}" height="${H}" hidden></canvas><canvas class="gy-2d" width="${W}" height="${H}"></canvas></div><div class="gy-end" hidden></div></div>`;
  document.body.appendChild(el);
  const canvas = el.querySelector('.gy-2d'), field = el.querySelector('.gy-field'), box = el.querySelector('.gy-stage');
  const fit = () => { const w = Math.min(box.clientWidth - 20, ((box.clientHeight - 20) * W) / H); field.style.width = `${w}px`; field.style.height = `${(w * H) / W}px`; };
  fit(); window.addEventListener('resize', fit);
  P = { id, lv, cid, el, canvas, x: canvas.getContext('2d'), sim: createGame(id, { level: lv }), face: null, count: 3, last: null, saved: false, held: false, goAt: null, raf: 0, fit, stage: null, prev: new Map() };
  setup3d(el.querySelector('.gy-3d'));
  const at = (e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
  const live = () => P && P.count <= 0 && !P.sim.done;
  const send = (ev) => { if (!live()) return; P.sim.input(ev); };
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => { e.preventDefault(); const p = at(e); P.sim.mouse = p; });
  canvas.addEventListener('mousemove', (e) => { if (!P) return; P.sim.mouse = at(e); if (P.held && !(e.buttons & 2)) P.held = false; if (P.held) send({ type: 'move', ...P.sim.mouse }); });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-x]'); e.stopPropagation(); if (!b) return;
    if (b.dataset.x === 'quit') stopPlay(); else if (b.dataset.x === 'again') startPlay(); else { G.lv[P.id] = P.lv + 1; startPlay(); }
  });
  P.key = (e) => {
    if (!P) return;
    e.preventDefault(); e.stopPropagation();
    const k = e.key.toLowerCase();
    if (k === 'escape') { stopPlay(); return; }
    if (e.repeat) return;
    if (k === 'r') { startPlay(); return; }
    send({ type: 'key', key: k });
  };
  window.addEventListener('keydown', P.key, true);
  const frame = (now) => {
    if (!P || P.el !== el) return;
    const dt = P.last == null ? 0 : Math.min(0.05, (now - P.last) / 1000); P.last = now;
    if (!document.hidden && document.hasFocus()) { // con la ventana en segundo plano se queda en pausa
      if (P.count > 0) { if (!P.loading) P.count -= dt; }
      else if (!P.sim.done) { P.sim.step(dt); if (P.click) { P.click.t -= dt; if (P.click.t <= 0) P.click = null; } }
    }
    actors(document.hasFocus() ? dt : 0);
    draw();
    if (P.sim.done && !P.saved) finish();
    P.raf = requestAnimationFrame(frame);
  };
  P.raf = requestAnimationFrame(frame);
}
export function stopPlay() {
  if (!P) return;
  cancelAnimationFrame(P.raf); window.removeEventListener('keydown', P.key, true); window.removeEventListener('resize', P.fit);
  if (P.stage) P.stage.dispose(); P.el.remove(); P = null; repaint();
}
function finish() {
  P.saved = true;
  const r = P.sim.result(), me = gymPlayer(), run = { p: me, g: P.id, lv: P.lv, score: r.score, pass: r.pass, t: Date.now(), champ: P.cid };
  const added = addRun(run), record = added.record && (added.prev || r.pass); // un primer intento fallido no es una «mejor marca»
  delete G.lv[P.id]; if (!r.pass) G.lv[P.id] = P.lv;
  const end = P.el.querySelector('.gy-end');
  end.hidden = false;
  end.innerHTML = `<img src="${coachImg(r.pass ? 'hype' : 'think')}" alt="Coach"><div><h2>${r.pass ? '¡Superado!' : 'No superado'}</h2>${record ? '<p class="gy-rec">Nueva mejor marca</p>' : ''}<ul>${r.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul><div class="btns"><button class="btn primary" data-x="again">Repetir (R)</button>${r.pass && !GAMES[P.id].flat && P.lv < 10 ? `<button class="btn" data-x="up">Nivel ${P.lv + 1}</button>` : ''}<button class="btn" data-x="quit">Salir</button></div></div>`;
}

// ---------- personajes en 3D ----------
const TALL = { melee: 90, caster: 85, siege: 110, turret: 340, baron: 380, herald: 280 };
function setup3d(canvas) {
  const E = G.elements;
  if (!window.LTA3 || !(P.id === 'smite' && E && (E.baron || E.herald))) return;
  try { P.stage = createStage(canvas); } catch (e) { console.warn('sin 3D', e.message); return; }
  canvas.hidden = false;
  const run = P; P.loading = true;
  P.stage.preload([E.baron, E.herald].filter(Boolean)).then(() => { run.loading = false; });
}
function actors(dt) {
  if (!P.stage) return;
  const s = P.sim, E = G.elements || {};
  if (P.id === 'smite') {
    const o = s.obj || { id: 'herald' }, file = E[o.id];
    P.stage.sync(file ? [{ key: o.id, file, x: W / 2, y: H / 2 + 210, h: TALL[o.id], state: s.state === 'fight' ? 'attack' : 'idle', dur: 1.4 }] : [], dt);
    if (s.state === 'fight') P.stage.loop(o.id);
    return;
  }
}
const solid = (key) => !!(P.stage && key && P.stage.ready(key));
const top = HEIGHT * COS; // cuánto sube en pantalla la cabeza de un personaje
function ring(x, c, r, color, lw = 3) { x.beginPath(); x.ellipse(c.x, c.y, r, r * SIN, 0, 0, Math.PI * 2); x.strokeStyle = color; x.lineWidth = lw; x.stroke(); }

// ---------- dibujo ----------
function circle(x, c, r, fill, stroke, lw = 3) {
  x.beginPath(); x.arc(c.x, c.y, r, 0, Math.PI * 2);
  if (fill) { x.fillStyle = fill; x.fill(); }
  if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); }
}
function text(x, s, px, py, size = 28, color = '#f0e6d2', align = 'center') { x.font = `700 ${size}px Inter, "Segoe UI", sans-serif`; x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = color; x.fillText(s, px, py); }
function bar(x, px, py, w, frac, color) { x.fillStyle = '#000a'; x.fillRect(px - w / 2, py, w, 9); x.fillStyle = color; x.fillRect(px - w / 2 + 1, py + 1, (w - 2) * Math.max(0, Math.min(1, frac)), 7); }
const clock = (x, sim) => text(x, `${Math.max(0, Math.ceil(sim.DUR - sim.t))} s`, W / 2, 40, 36);

const DRAW = {
  smite(x, s) {
    const c = { x: W / 2, y: H / 2 + 210 }, o = s.obj;
    if (!o || !solid(o.id)) { circle(x, { x: c.x, y: H / 2 + 60 }, 160, '#2b1840', '#a06bd6', 6); text(x, o ? o.name : 'Objetivo', c.x, H / 2 + 60, 34, '#cdb4ee'); } else ring(x, c, 170, '#a06bd6aa', 5);
    if (s.round) {
      const w = 900, px = W / 2 - w / 2, py = 150;
      x.fillStyle = '#000a'; x.fillRect(px, py, w, 46); x.fillStyle = s.hp <= s.smite ? '#e8c86a' : '#a02f3a'; x.fillRect(px + 3, py + 3, (w - 6) * (s.hp / s.max), 40);
      text(x, `${Math.round(s.hp)} / ${s.max}`, W / 2, py + 23, 26);
      text(x, o.name, W / 2, py - 30, 28, '#cdb4ee');
      if (s.level <= 3) { x.fillStyle = '#fff'; x.fillRect(px + 3 + (w - 6) * (s.smite / s.max), py - 6, 3, 58); }
    }
    if (s.state === 'wait' && s.msg) text(x, s.msg, W / 2, 250, 34, s.ok ? '#5fd38d' : '#e0575b');
    text(x, `Ronda ${Math.max(1, s.round)} / ${s.ROUNDS} · conseguidos ${s.won}`, W / 2, 50, 32); text(x, `Castigo: ${s.smite || 1000} de daño (D o F)`, W / 2, H - 40, 26, '#e8c86a');
  },
};
function draw() {
  const { x, sim } = P;
  x.clearRect(0, 0, W, H);
  if (!P.stage) {
    x.fillStyle = '#0b1220'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#ffffff0a'; x.lineWidth = 1; for (let i = 100; i < W; i += 100) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); } for (let j = 100; j < H; j += 100) { x.beginPath(); x.moveTo(0, j); x.lineTo(W, j); x.stroke(); }
  }
  DRAW[P.id](x, sim);
  if (P.click) circle(x, P.click, 8 + P.click.t * 50, null, '#5fd38d', 3);
  for (const f of sim.fx) { x.globalAlpha = Math.min(1, f.t * 2); text(x, f.text, f.x, f.y - (0.8 - f.t) * 40, 28, f.color); x.globalAlpha = 1; }
  if (P.count > 0) { x.fillStyle = '#0009'; x.fillRect(0, 0, W, H); text(x, P.loading ? 'Cargando personajes…' : String(Math.ceil(P.count)), W / 2, H / 2 - 50, P.loading ? 60 : 150, '#e8c86a'); text(x, GAMES[P.id].keys, W / 2, H / 2 + 90, 30); }
}
