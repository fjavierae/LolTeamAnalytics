// Puntería: entrenador de ratón (precisión, rapidez y elegir objetivo). No imita el juego: solo entrena la mano y el ojo.
import { S, esc, champIcon } from './core.js';

export const AIM_MODES = {
  precision: { name: 'Precisión', about: 'Objetivos quietos del tamaño de un campeón. Importa no fallar.', life: 2.2 },
  rastreo: { name: 'En movimiento', about: 'Se mueven y cambian de dirección, como un rival que intenta que no le des.', life: 2.6 },
  objetivo: { name: 'Elegir objetivo', about: 'Salen varios campeones: pulsa solo el del aro rojo, como al buscar al tirador en una pelea.', life: 2.4 },
};
export const AIM_SECONDS = 30;
export const AIM_LEVELS = 10;
const KEY = 'aim_hist_v1', STARS = 'aim_stars_v1';

// cada nivel aprieta: objetivos más pequeños, duran menos, se mueven más y hay más señuelos
export function levelCfg(mode, level) {
  const k = (level - 1) / (AIM_LEVELS - 1), base = AIM_MODES[mode].life;
  const goal = Math.round((14 + level) * (mode === 'precision' ? 1 : mode === 'rastreo' ? 0.85 : 0.8));
  return {
    r: Math.round(34 - 16 * k), life: +(base * (1 - 0.45 * k)).toFixed(2),
    speed: mode === 'rastreo' ? Math.round(90 + 230 * k) : 0,
    decoys: mode === 'objetivo' ? 2 + Math.round(5 * k) : 0,
    stars: [{ hits: goal, acc: 0.6 }, { hits: Math.round(goal * 1.25), acc: 0.75 }, { hits: Math.round(goal * 1.5), acc: 0.88 }],
  };
}
export const starsFor = (mode, level, sum) => levelCfg(mode, level).stars.filter((s) => sum.hits >= s.hits && sum.acc >= s.acc).length;
// se abre un nivel cuando el anterior tiene al menos una estrella
export function unlocked(stars, mode) {
  let n = 1;
  while (n < AIM_LEVELS && (stars[mode + n] || 0) > 0) n++;
  return n;
}
const loadStars = () => { try { return JSON.parse(localStorage.getItem(STARS) || '{}'); } catch { return {}; } };
const saveStars = (v) => { try { localStorage.setItem(STARS, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const starRow = (n) => [1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('');

export const hit = (t, x, y) => Math.hypot(x - t.x, y - t.y) <= t.r;
// puntos: cada acierto vale más cuanto antes llega; los fallos y los escapados restan
export function score(g) {
  const fast = g.times.reduce((a, t) => a + Math.max(0, 1 - t / 1.5), 0);
  return Math.max(0, Math.round(g.times.length * 100 + fast * 100 - (g.miss + g.lost) * 60));
}
export const summary = (g) => ({
  hits: g.times.length, miss: g.miss, lost: g.lost,
  acc: g.times.length + g.miss ? g.times.length / (g.times.length + g.miss) : 0,
  avg: g.times.length ? g.times.reduce((a, b) => a + b, 0) / g.times.length : 0,
  score: score(g),
});

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const store = (h) => { try { localStorage.setItem(KEY, JSON.stringify(h.slice(-200))); } catch { /* sin almacenamiento */ } };
export const best = (hist, mode, level) => hist.filter((h) => h.mode === mode && (level == null || (h.level || 1) === level)).reduce((a, h) => (!a || h.score > a.score ? h : a), null);

const st = () => (S.aim ||= { mode: 'precision', game: null, last: null, raf: 0, level: {} });
const levelOf = (A, stars) => Math.min(A.level[A.mode] || unlocked(stars, A.mode), unlocked(stars, A.mode));

export function aimView() {
  const A = st(), hist = load(), stars = loadStars(), lv = levelOf(A, stars), open = unlocked(stars, A.mode), cfg = levelCfg(A.mode, lv);
  const mine = hist.filter((h) => h.mode === A.mode), rec = best(hist, A.mode, lv);
  const total = Object.keys(AIM_MODES).reduce((a, m) => a + Array.from({ length: AIM_LEVELS }, (_, i) => stars[m + (i + 1)] || 0).reduce((x, y) => x + y, 0), 0);
  const levels = Array.from({ length: AIM_LEVELS }, (_, i) => i + 1).map((n) => `<button class="${n === lv ? 'on' : ''}" data-aim="level:${n}" ${n > open ? 'disabled title="Consigue una estrella en el nivel anterior"' : ''}><b>${n > open ? '🔒' : n}</b><span>${starRow(stars[A.mode + n] || 0)}</span></button>`).join('');
  const goals = cfg.stars.map((s, i) => `<span><em>${'★'.repeat(i + 1)}</em> ${s.hits} aciertos con ${Math.round(s.acc * 100)}%</span>`).join('');
  const modes = Object.entries(AIM_MODES).map(([k, m]) => `<button class="${A.mode === k ? 'on' : ''}" data-aim="mode:${k}"><b>${m.name}</b><small>${esc(m.about)}</small></button>`).join('');
  const L = A.last;
  const fig = (v, l, col = '') => `<div><b style="color:${col}">${v}</b><small>${l}</small></div>`;
  const result = L ? `<div class="aim-stars">${starRow(L.stars)}</div><div class="aim-res">${fig(L.score, L.record ? '¡récord!' : 'puntos', L.record ? 'var(--gold2)' : '')}${fig(Math.round(L.acc * 100) + '%', 'precisión')}${fig(L.avg ? Math.round(L.avg * 1000) + ' ms' : '–', 'por objetivo')}${fig(L.hits, 'aciertos', 'var(--win)')}${fig(L.miss + L.lost, 'fallos y escapados', 'var(--loss)')}</div>` : '';
  const rows = mine.slice(-10).reverse().map((h) => `<tr><td>${new Date(h.at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</td><td>${h.level || 1}</td><td class="aim-st">${starRow(h.stars || 0)}</td><td><b>${h.score}</b></td><td>${Math.round(h.acc * 100)}%</td><td>${h.avg ? Math.round(h.avg * 1000) + ' ms' : '–'}</td></tr>`).join('');
  return `<div class="aim"><div class="aim-modes">${modes}</div>
    <div class="aim-lv-h"><b>Niveles</b><span class="aim-total">★ ${total} de ${Object.keys(AIM_MODES).length * AIM_LEVELS * 3}</span></div><div class="aim-lv">${levels}</div>
    <div class="aim-goals">${goals}</div>
    <div class="aim-hud"><span id="aim-time">${AIM_SECONDS} s</span><span id="aim-score">0 puntos</span><span class="aim-rec">${rec ? `Tu récord en el nivel ${lv}: <b>${rec.score}</b>` : `Nivel ${lv} sin récord todavía`}</span></div>
    <div class="aim-stage"><canvas id="aim-cv"></canvas>
      <div class="aim-over" id="aim-over" ${A.game ? 'style="display:none"' : ''}>${result}<div class="btns"><button class="btn ${L && L.stars && lv < open ? '' : 'primary'}" data-aim="start">${L ? 'Repetir' : 'Empezar'} nivel ${lv}</button>${L && L.stars && lv < open ? `<button class="btn primary" data-aim="level:${lv + 1}">Siguiente nivel ▸</button>` : ''}</div>${L && !L.stars ? '<p>Sin estrella todavía: mira el objetivo de arriba.</p>' : ''}<p>${AIM_SECONDS} segundos · clic derecho (como para atacar) o izquierdo · Esc para parar</p></div></div>
    ${rows ? `<table class="tbl dense aim-hist"><thead><tr><th>Día</th><th>Nivel</th><th>Estrellas</th><th>Puntos</th><th>Precisión</th><th>Por objetivo</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
    <p class="hint">Entrena la mano y el ojo, no una mecánica del juego: el kiteo y el último golpe se practican mejor en la Herramienta de práctica.</p></div>`;
}

const pool = () => Object.keys(S.champs || {});
const faces = new Map();
const face = (id) => { let i = faces.get(id); if (!i) { i = new Image(); i.src = champIcon(id); faces.set(id, i); } return i; };
const rnd = (a, b) => a + Math.random() * (b - a);

function spawn(g, w, h) {
  const m = levelCfg(g.mode, g.level), keys = pool(), r = m.r;
  const make = (good) => {
    const sp = m.speed ? m.speed * rnd(0.75, 1.25) : 0, an = rnd(0, Math.PI * 2);
    return { x: rnd(r + 8, w - r - 8), y: rnd(r + 8, h - r - 8), r, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, turn: rnd(0.3, 0.9), good, id: keys.length ? keys[(Math.random() * keys.length) | 0] : null };
  };
  const list = [make(true)];
  if (g.mode === 'objetivo') {
    for (let i = 0; i < 80 && list.length < m.decoys + 1; i++) { const t = make(false); if (list.every((o) => Math.hypot(o.x - t.x, o.y - t.y) > r * 2.2)) list.push(t); }
  }
  g.targets = list; g.age = 0; g.life = m.life;
}

function draw(cv, g) {
  const c = cv.getContext('2d'), k = window.devicePixelRatio || 1;
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, cv.clientWidth, cv.clientHeight);
  if (!g) return;
  for (const t of g.targets) {
    const img = t.id && face(t.id);
    c.save(); c.beginPath(); c.arc(t.x, t.y, t.r, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#1b2a3a'; c.fillRect(t.x - t.r, t.y - t.r, t.r * 2, t.r * 2);
    if (img && img.complete && img.naturalWidth) c.drawImage(img, t.x - t.r, t.y - t.r, t.r * 2, t.r * 2);
    c.restore();
    c.lineWidth = 4; c.strokeStyle = g.mode !== 'objetivo' || t.good ? '#e84057' : '#5b6b80';
    c.beginPath(); c.arc(t.x, t.y, t.r, 0, Math.PI * 2); c.stroke();
    // lo que le queda antes de escaparse
    if (t.good) { c.lineWidth = 3; c.strokeStyle = '#c8aa6e'; c.beginPath(); c.arc(t.x, t.y, t.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, 1 - g.age / g.life)); c.stroke(); }
  }
  for (const f of g.fx) { c.globalAlpha = Math.max(0, 1 - f.t / 0.35); c.lineWidth = 3; c.strokeStyle = f.ok ? '#0ac8b9' : '#e84057'; c.beginPath(); c.arc(f.x, f.y, 6 + f.t * 70, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; }
}

function stop(done) {
  const A = st(), g = A.game;
  cancelAnimationFrame(A.raf); A.game = null;
  if (g && done) {
    const sum = summary(g), hist = load(), prev = best(hist, g.mode, g.level);
    const stars = starsFor(g.mode, g.level, sum), saved = loadStars();
    sum.stars = stars;
    if (stars > (saved[g.mode + g.level] || 0)) saveStars({ ...saved, [g.mode + g.level]: stars });
    A.last = { ...sum, record: sum.score > 0 && (!prev || sum.score > prev.score) };
    store([...hist, { at: Date.now(), mode: g.mode, level: g.level, ...sum }]);
  }
}

// después de pintar la pantalla: enlaza botones y ratón, y sigue la ronda si la app se ha repintado a mitad
export function aimAfter(rerender) {
  const A = st(), cv = document.getElementById('aim-cv');
  if (!cv) return;
  const k = window.devicePixelRatio || 1;
  cv.width = Math.round(cv.clientWidth * k); cv.height = Math.round(cv.clientHeight * k);
  pool().forEach((id) => face(id));

  const loop = (now) => {
    const g = A.game;
    if (!g) return;
    if (!cv.isConnected) { if (!document.getElementById('aim-cv')) stop(false); return; } // se ha salido de la pantalla
    const dt = Math.min(0.05, (now - g.prev) / 1000); g.prev = now;
    g.left -= dt; g.age += dt;
    const w = cv.clientWidth, h = cv.clientHeight;
    for (const t of g.targets) {
      t.turn -= dt;
      if (g.mode === 'rastreo' && t.turn <= 0) { const sp = Math.hypot(t.vx, t.vy), an = rnd(0, Math.PI * 2); t.vx = Math.cos(an) * sp; t.vy = Math.sin(an) * sp; t.turn = rnd(0.3, 0.9); }
      t.x += t.vx * dt; t.y += t.vy * dt;
      if (t.x < t.r || t.x > w - t.r) { t.vx *= -1; t.x = Math.max(t.r, Math.min(w - t.r, t.x)); }
      if (t.y < t.r || t.y > h - t.r) { t.vy *= -1; t.y = Math.max(t.r, Math.min(h - t.r, t.y)); }
    }
    g.fx = g.fx.filter((f) => (f.t += dt) < 0.35);
    if (g.age >= g.life) { g.lost++; spawn(g, w, h); }
    draw(cv, g);
    const tm = document.getElementById('aim-time'), sc = document.getElementById('aim-score');
    if (tm) tm.textContent = `${Math.max(0, Math.ceil(g.left))} s`;
    if (sc) sc.textContent = `${score(g)} puntos`;
    if (g.left <= 0) { stop(true); rerender(); return; }
    A.raf = requestAnimationFrame(loop);
  };
  const run = () => { cancelAnimationFrame(A.raf); A.game.prev = performance.now(); A.raf = requestAnimationFrame(loop); };

  cv.onpointerdown = (e) => {
    const g = A.game;
    if (!g || (e.button !== 0 && e.button !== 2)) return;
    e.preventDefault();
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const t = g.targets.find((o) => hit(o, x, y));
    const ok = !!(t && t.good);
    g.fx.push({ x, y, ok, t: 0 });
    if (ok) { g.times.push(g.age); spawn(g, cv.clientWidth, cv.clientHeight); } else g.miss++;
  };
  cv.oncontextmenu = (e) => e.preventDefault();

  document.querySelectorAll('[data-aim]').forEach((el) => {
    el.onclick = () => {
      const [act, v] = el.dataset.aim.split(':');
      if (act === 'mode') { stop(false); A.mode = v; A.last = null; rerender(); return; }
      if (act === 'level') { stop(false); A.level[A.mode] = +v; A.last = null; rerender(); return; }
      A.level[A.mode] = levelOf(A, loadStars()); // al acabar se queda en este nivel y ofrece el siguiente
      A.game = { mode: A.mode, level: A.level[A.mode], left: AIM_SECONDS, age: 0, life: 1, miss: 0, lost: 0, times: [], fx: [], targets: [], prev: 0 };
      document.getElementById('aim-over').style.display = 'none';
      spawn(A.game, cv.clientWidth, cv.clientHeight); run();
    };
  });
  document.onkeyup = (e) => { if (e.key === 'Escape' && A.game) { stop(false); rerender(); } };
  if (A.game) run();
}
