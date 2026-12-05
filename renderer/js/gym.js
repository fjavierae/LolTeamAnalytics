// Entrenamiento: menú de minijuegos, rutina recomendada, ranking del grupo y la partida a pantalla completa.
import { S, esc, champ, champIcon, cimg, coachImg, ago, pname } from './core.js';
import { GAMES, W, H, MINIMAP, MINION, TURRET, turretAd, createGame, champKit } from './gymsim.js';
import { createStage, matchModels, matchElements, SIN, COS, HEIGHT } from './gym3d.js';
import { load, addRun, bestOf, nextLevel, ranking, shareCode, importCode, routine } from './gymdata.js';

S.gym = S.gym || { sel: 'dodge', lv: {}, champ: null, msg: '' };
const G = S.gym;
// qué campeones tienen modelo 3D en la carpeta local
function models() {
  if (!G.models && !G.asking && window.api && window.api.modelList) { G.asking = true; window.api.modelList().then((f) => { G.models = matchModels(f || [], S.champs); G.elements = matchElements(f || []); G.asking = false; repaint(); }).catch(() => { G.models = {}; G.asking = false; }); }
  return G.models || {};
}
export const gymPlayer = () => (S.me != null && S.profiles[S.me] ? pname(S.me) : 'Yo');
const mine = () => (S.me != null && S.T && S.T.players ? S.T.players[S.me] : null);
const scoreText = (g, r) => (g === 'lasthit' || g === 'tower' ? `${r.score}%` : g === 'react' ? `${r.score} ms` : g === 'smite' ? `${r.score}/8` : `${r.score} ${GAMES[g].unit}`);
const markText = (g, r) => (GAMES[g].flat ? scoreText(g, r) : `Nivel ${r.lv}${r.pass ? ' superado' : ''} · ${scoreText(g, r)}`);
const statsOf = (id) => (champ(id) && champ(id).stats) || null;

// si hay modelos 3D, solo se ofrecen esos campeones; sin carpeta de modelos, todos (con su icono)
function champList(g) {
  const all = Object.values(S.champs).filter((c) => !GAMES[g].ranged || champKit(c.stats).ranged).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const m = models(), with3d = all.filter((c) => m[c.key]);
  return with3d.length ? with3d : all;
}
function champFor(g) {
  const list = champList(g), has = (id) => !!id && list.some((c) => c.key === id), p = mine();
  return [G.champ, p && p.main, 22].find(has) || list[0].key;
}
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
  const cid = game.champ ? champFor(sel) : null;
  const levels = game.flat ? '' : `<h4 class="sub-h">Nivel</h4><div class="seg wrap">${Array.from({ length: 10 }, (_, i) => `<button class="${lv === i + 1 ? 'on' : ''}" data-gym="lv:${i + 1}">${i + 1}</button>`).join('')}</div>`;
  const pickC = cid ? `<h4 class="sub-h">Campeón <small>(usa su alcance, velocidad de movimiento y de ataque reales)</small></h4><div class="gy-ch">${cimg(cid, 'md')}<select class="sel" data-gymsel="champ">${champList(sel).map((c) => `<option value="${c.key}" ${c.key === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>` : '';
  const hist = d.runs.filter((r) => r.p === me && r.g === sel).slice(-8).reverse();
  const setup = `<section class="panel gy-setup"><header><h3>${game.name}</h3><span>${game.short}</span></header>${levels}${pickC}<p class="hint"><b>Controles:</b> ${game.keys} · Esc: salir · R: repetir</p><button class="btn primary big" data-gym="play">Jugar</button>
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
export function gymChange(key, value) { if (key === 'champ') G.champ = +value; }
const repaint = () => { if (S.view === 'gym' && S.render) S.render(true); };

// ---------- partida ----------
let P = null;
const MOVES = new Set(['dodge', 'kite', 'lasthit', 'tower']);
const img = (src) => { const i = new Image(); i.src = src; return i; };

export function startPlay() {
  stopPlay();
  const id = G.sel, d = load(), lv = levelFor(id, d.runs), cid = GAMES[id].champ ? champFor(id) : null;
  const el = document.createElement('div');
  el.className = 'gy-ov';
  el.innerHTML = `<header><b>${GAMES[id].name}</b><span>${GAMES[id].flat ? '' : `Nivel ${lv}`}${cid ? ` · ${esc(champ(cid).name)}` : ''}</span><small>${GAMES[id].keys}</small><button class="btn" data-x="quit">Salir (Esc)</button></header><div class="gy-stage"><div class="gy-field"><canvas class="gy-3d" width="${W}" height="${H}" hidden></canvas><canvas class="gy-2d" width="${W}" height="${H}"></canvas></div><div class="gy-end" hidden></div></div>`;
  document.body.appendChild(el);
  const canvas = el.querySelector('.gy-2d'), field = el.querySelector('.gy-field'), box = el.querySelector('.gy-stage');
  const fit = () => { const w = Math.min(box.clientWidth - 20, ((box.clientHeight - 20) * W) / H); field.style.width = `${w}px`; field.style.height = `${(w * H) / W}px`; };
  fit(); window.addEventListener('resize', fit);
  P = { id, lv, cid, el, canvas, x: canvas.getContext('2d'), sim: createGame(id, { level: lv, stats: cid ? statsOf(cid) : null }), face: cid ? img(champIcon(cid)) : null, count: 3, last: null, saved: false, held: false, goAt: null, raf: 0, fit, stage: null, prev: new Map() };
  setup3d(el.querySelector('.gy-3d'));
  const at = (e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
  const live = () => P && P.count <= 0 && !P.sim.done;
  const send = (ev) => { if (!live()) return; if (P.id === 'react') ev.at = P.goAt != null && P.sim.state === 'go' ? (performance.now() - P.goAt) / 1000 : null; P.sim.input(ev); if (P.id === 'react' && P.sim.state !== 'go') P.goAt = null; };
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => { e.preventDefault(); const p = at(e); P.sim.mouse = p; if (P.id === 'react') send({ type: 'click' }); else if (e.button === 2 && MOVES.has(P.id)) { P.held = true; send({ type: 'move', ...p }); P.click = { ...p, t: 0.35 }; } });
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
    if (k === 'r' && (P.sim.done || (P.id !== 'aim' && P.id !== 'react'))) { startPlay(); return; }
    if (P.id === 'react') send({ type: 'key', key: k });
    else if (MOVES.has(P.id) && k === 'a') send({ type: 'amove', ...P.sim.mouse });
    else if (MOVES.has(P.id) && k === 's') send({ type: 'stop' });
    else send({ type: 'key', key: k });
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
    if (P.id === 'react') { if (P.sim.state === 'go' && P.goAt == null) P.goAt = performance.now(); if (P.sim.state !== 'go') P.goAt = null; }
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
  const m = models(), E = G.elements;
  const champGame = ['dodge', 'kite', 'lasthit', 'tower'].includes(P.id) && !!m[P.cid], objGame = P.id === 'smite' && E && (E.baron || E.herald);
  if (!window.LTA3 || !(champGame || objGame)) return;
  try { P.stage = createStage(canvas); } catch (e) { console.warn('sin 3D', e.message); return; }
  canvas.hidden = false;
  // los que persiguen son modelos cuerpo a cuerpo
  P.foeFiles = Object.entries(m).filter(([k]) => !champKit(statsOf(+k)).ranged).map(([, f]) => f);
  P.myFile = champGame ? m[P.cid] : null; P.foeOf = new WeakMap(); P.foeN = Math.floor(Math.random() * 12);
  const farmGame = P.id === 'lasthit' || P.id === 'tower';
  const files = [P.myFile, ...(P.id === 'kite' ? P.foeFiles : []), ...(farmGame && E ? [...Object.values(E.chaos), ...(P.id === 'tower' ? [E.turret] : Object.values(E.order))] : []), ...(objGame ? [E.baron, E.herald] : [])].filter(Boolean);
  const run = P; P.loading = true;
  P.stage.preload(files).then(() => { run.loading = false; });
}
function motion(key, x, y) {
  const q = P.prev.get(key); P.prev.set(key, { x, y });
  return q ? { dx: x - q.x, dy: y - q.y } : { dx: 0, dy: 0 };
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
  const p = s.me, list = [], mv = motion('me', p.x, p.y), moving = Math.hypot(mv.dx, mv.dy) > 0.5, a = s.atk;
  const aiming = a && a.target && (a.wind > 0 || (!moving && a.cd > 0));
  if (s.minions) {
    for (const u of s.allies.concat(s.minions)) {
      const file = (E[u.team] || {})[u.type], key = `m${u.id}`;
      if (!file) continue;
      const t = u.target, busy = !u.moving && t && (u.wind > 0 || u.cd > 0);
      list.push({ key, file, x: u.x, y: u.y, h: TALL[u.type], fx: t ? t.x : u.x + (u.team === 'order' ? 10 : -10), fy: t ? t.y : u.y, state: u.moving ? 'run' : busy ? 'attack' : 'idle', dur: 1 / MINION[u.type].as });
      u.model = key;
    }
    const T = s.turret;
    if (T && E.turret) { list.push({ key: 'turret', file: E.turret, x: T.x, y: T.y, h: TALL.turret, fx: T.target ? T.target.x : T.x + 10, fy: T.target ? T.target.y : T.y + 6, state: T.target ? 'attack' : 'idle', dur: 1 / TURRET.as }); T.model = 'turret'; }
  }
  list.push({ key: 'me', file: P.myFile, x: p.x, y: p.y, fx: aiming ? a.target.x : moving ? p.x + mv.dx * 10 : null, fy: aiming ? a.target.y : p.y + mv.dy * 10, state: aiming ? 'attack' : moving ? 'run' : 'idle', dur: a ? a.period : 0 });
  if (P.id === 'kite' && P.foeFiles.length) for (const f of s.foes) {
    if (!P.foeOf.has(f)) { const n = P.foeN++; P.foeOf.set(f, { key: `foe${n}`, file: P.foeFiles[n % P.foeFiles.length] }); }
    const o = P.foeOf.get(f), hitting = f.swing > 0;
    list.push({ ...o, x: f.x, y: f.y, fx: p.x, fy: p.y, state: hitting ? 'attack' : 'run', dur: 0.8 });
    f.model = o.key;
  }
  P.stage.sync(list, dt);
  if (s.minions) for (const x of list) if (x.state === 'attack') P.stage.loop(x.key);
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
function drawMe(x, sim) {
  const p = sim.me;
  if (sim.atk) { if (P.stage) ring(x, p, sim.kit.range, '#c8aa6e44', 2); else circle(x, p, sim.kit.range, null, '#c8aa6e2e', 2); }
  if (solid('me')) {
    ring(x, p, p.r + 6, sim.safe > 0 ? '#e0575b' : '#0ac8b9', 4);
    if (sim.atk && sim.atk.wind > 0) bar(x, p.x, p.y - top - 22, 70, 1 - sim.atk.wind / sim.atk.windup, '#e8c86a');
    return;
  }
  x.save(); x.globalAlpha = sim.safe > 0 && Math.floor(sim.t * 12) % 2 ? 0.4 : 1;
  circle(x, p, p.r, '#0ac8b9');
  if (P.face && P.face.complete && P.face.naturalWidth) { x.beginPath(); x.arc(p.x, p.y, p.r - 3, 0, Math.PI * 2); x.clip(); x.drawImage(P.face, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
  x.restore();
  circle(x, p, p.r, null, '#0ac8b9', 3);
  if (sim.atk && sim.atk.wind > 0) { x.beginPath(); x.arc(p.x, p.y, p.r + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - sim.atk.wind / sim.atk.windup)); x.strokeStyle = '#e8c86a'; x.lineWidth = 5; x.stroke(); }
}
const hearts = (x, n) => text(x, '♥'.repeat(Math.max(0, n)) + '♡'.repeat(Math.max(0, 3 - n)), 30, 40, 36, '#e0575b', 'left');
const flashText = (x, sim) => text(x, sim.flashCd > 0 ? `Destello ${Math.ceil(sim.flashCd)} s` : 'Destello listo (D)', 30, H - 34, 24, sim.flashCd > 0 ? '#9aa0ad' : '#e8c86a', 'left');
const clock = (x, sim) => text(x, `${Math.max(0, Math.ceil(sim.DUR - sim.t))} s`, W / 2, 40, 36);

const DRAW = {
  dodge(x, s) {
    for (const q of s.shots) {
      if (q.warn > 0) { const d = Math.hypot(q.vx, q.vy); x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(q.x + (q.vx / d) * 2000, q.y + (q.vy / d) * 2000); x.strokeStyle = '#e0575b33'; x.lineWidth = q.r * 2; x.stroke(); continue; }
      x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(q.x - q.vx * 0.07, q.y - q.vy * 0.07); x.strokeStyle = '#ff7a5c99'; x.lineWidth = q.r * 1.4; x.lineCap = 'round'; x.stroke(); circle(x, q, q.r, '#ff5b4d', '#ffd9a0');
    }
    drawMe(x, s); hearts(x, s.lives); clock(x, s); flashText(x, s); text(x, `Esquivados ${s.dodged}`, W - 30, 40, 30, '#f0e6d2', 'right');
  },
  kite(x, s) {
    for (const f of s.foes) {
      const three = solid(f.model), col = s.atk.target === f ? '#ffd9a0' : '#e0575b';
      if (three) ring(x, f, f.r + 6, col, 4); else circle(x, f, f.r, '#7a1f28', col, 4);
      bar(x, f.x, f.y - (three ? top + 20 : f.r + 18), 80, f.hp / f.max, '#e0575b');
      if (f.swing > 0) ring(x, f, f.r + 10 + f.swing * 40, '#ff7a5c', 3);
    }
    drawMe(x, s); for (const q of s.shots) circle(x, q, 9, '#e8c86a');
    hearts(x, s.lives); clock(x, s); flashText(x, s); text(x, `Básicos ${s.hits} / ${s.goal}`, W - 30, 40, 30, s.hits >= s.goal ? '#5fd38d' : '#f0e6d2', 'right');
  },
  lasthit(x, s) {
    const unit = (m, ally) => {
      const three = solid(m.model), col = s.atk.target === m ? '#ffd9a0' : ally ? '#5b9cf6' : '#e0575b', tall = TALL[m.type] * COS;
      if (three) ring(x, m, m.r * 0.7, `${col}99`, s.atk.target === m ? 5 : 2); else circle(x, m, m.r * 0.65, ally ? '#1f4d7a' : '#7a1f28', col, 4);
      const y = m.y - (three ? tall + 14 : m.r + 12), w = m.type === 'siege' ? 110 : 84;
      bar(x, m.x, y, w, m.hp / m.max, !ally && s.marks && m.hp <= s.ad ? '#e8c86a' : ally ? '#4f8fe0' : '#e0575b');
      if (!ally && s.marks) { x.fillStyle = '#fff'; x.fillRect(m.x - w / 2 + w * Math.min(1, s.ad / m.max), y - 2, 2, 13); }
    };
    const T = s.turret;
    if (T) {
      ring(x, T, TURRET.range + T.r, '#5b9cf633', 3);
      if (!solid(T.model)) circle(x, T, T.r, '#1f3a63', '#5b9cf6', 5);
      bar(x, T.x, T.y - (solid(T.model) ? TALL.turret * COS + 16 : T.r + 20), 190, T.hp / T.max, '#4f8fe0');
      if (T.target) { x.beginPath(); x.moveTo(T.x, T.y - 120); x.lineTo(T.target.x, T.target.y - 20); x.strokeStyle = '#e8c86a33'; x.lineWidth = 3; x.stroke(); }
    }
    for (const m of s.allies) unit(m, true);
    for (const m of s.minions) unit(m, false);
    drawMe(x, s);
    for (const b of s.bolts) circle(x, { x: b.x, y: b.y - 30 }, b.team === 'tower' ? 15 : 7, b.team === 'tower' ? '#ffe9a8' : b.team === 'order' ? '#8cc0ff' : '#ff9a8c');
    for (const q of s.shots) circle(x, { x: q.x, y: q.y - 30 }, 9, '#e8c86a');
    clock(x, s); text(x, `${s.cs} rematados · ${s.rate()}% (objetivo ${s.goal}%)`, W - 30, 40, 30, s.rate() >= s.goal ? '#5fd38d' : '#f0e6d2', 'right');
    text(x, `Oleada ${s.wave} · oro ${s.gold}`, 30, 40, 28, '#f0e6d2', 'left');
    if (T) text(x, `Torre exterior: ${turretAd(30 + s.t)} de daño · un disparo quita 45% a un melé, 70% a un mago y 14% al cañón`, 30, H - 34, 22, '#9aa0ad', 'left');
    else if (s.marks) text(x, 'Niveles 1 a 3: la marca blanca de la barra es tu daño', 30, H - 34, 22, '#9aa0ad', 'left');
  },
  tower(x, s) { DRAW.lasthit(x, s); },
  aim(x, s) {
    for (const t of s.targets) {
      const left = 1 - t.age / t.life, over = Math.hypot(t.x - s.mouse.x, t.y - s.mouse.y) <= t.r;
      circle(x, t, t.r, over ? '#1d4b57' : '#12303a', '#0ac8b955', 3);
      x.beginPath(); x.arc(t.x, t.y, t.r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); x.strokeStyle = left < 0.3 ? '#e0575b' : '#0ac8b9'; x.lineWidth = 6; x.stroke();
      text(x, t.key.toUpperCase(), t.x, t.y, t.r * 0.95);
    }
    const m = MINIMAP;
    x.fillStyle = '#101c18'; x.fillRect(m.x, m.y, m.s, m.s);
    x.strokeStyle = '#1d3d4f'; x.lineWidth = 26; x.beginPath(); x.moveTo(m.x + 40, m.y + 40); x.lineTo(m.x + m.s - 40, m.y + m.s - 40); x.stroke();
    x.strokeStyle = '#3a3f32'; x.lineWidth = 12; x.beginPath(); x.moveTo(m.x + 22, m.y + m.s - 22); x.lineTo(m.x + 22, m.y + 22); x.lineTo(m.x + m.s - 22, m.y + 22); x.lineTo(m.x + m.s - 22, m.y + m.s - 22); x.closePath(); x.stroke();
    x.beginPath(); x.moveTo(m.x + 22, m.y + m.s - 22); x.lineTo(m.x + m.s - 22, m.y + 22); x.stroke();
    x.strokeStyle = '#785a28'; x.lineWidth = 3; x.strokeRect(m.x, m.y, m.s, m.s);
    circle(x, { x: m.x + 70, y: m.y + m.s - 70 }, 8, '#5b9cf6');
    if (s.alert) { const c = { x: m.x + s.alert.x * m.s, y: m.y + s.alert.y * m.s }; circle(x, c, 9, '#e0575b', '#fff', 2); circle(x, c, 12 + (s.alert.age % 0.5) * 36, null, '#e0575b88', 2); }
    clock(x, s); text(x, `Dianas ${s.hits} · minimapa ${s.seen}`, 30, 40, 30, '#f0e6d2', 'left');
  },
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
  react(x, s) {
    x.fillStyle = s.state === 'go' ? '#14532d' : '#4a1520'; x.fillRect(0, 0, W, H);
    text(x, s.state === 'go' ? '¡YA!' : 'Espera al verde…', W / 2, H / 2 - 30, 90);
    text(x, s.msg || 'Clic o cualquier tecla', W / 2, H / 2 + 80, 40, '#d5d9e2'); text(x, `${s.times.length} / ${s.TRIES}`, W / 2, 60, 34);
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
