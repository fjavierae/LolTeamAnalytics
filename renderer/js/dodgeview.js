// Esquivar, modo dopamina: te mueves a clics entre habilidades que se avisan antes de salir. Es un arcade, no una simulación del juego.
import { S, champIcon } from './core.js';

export const DODGE_LEVELS = 10, DODGE_LIVES = 3;
const KEY = 'dodge_stars_v1', REC = 'dodge_best_v1', MUTE = 'dodge_mute';
const PR = 18, SPEED = 250, FLASH = 120, FLASH_CD = 8, NEAR = 20;

// cada nivel: más a menudo, más rápidas y aparecen tipos nuevos. 0 = sin fin (acelera solo)
export function dodgeCfg(level, t = 0) {
  const k = level ? (level - 1) / (DODGE_LEVELS - 1) : Math.min(1.3, t / 90);
  const lv = level || 1 + Math.floor(t / 10);
  return {
    time: level ? 30 + level * 2 : Infinity,
    every: Math.max(0.22, 0.85 - 0.5 * k), speed: 230 + 190 * k, warn: Math.max(0.35, 0.75 - 0.35 * k),
    types: ['bolt', ...(lv >= 3 ? ['orb'] : []), ...(lv >= 4 ? ['zone'] : []), ...(lv >= 6 ? ['beam'] : [])],
  };
}
// estrellas: sobrevivir, recibir como mucho un golpe y salir sin un rasguño
export const dodgeStars = (survived, hits) => (survived ? (hits === 0 ? 3 : hits === 1 ? 2 : 1) : 0);
export const multiplier = (combo) => Math.min(8, 1 + Math.floor(combo / 3));
// distancia de un punto al segmento (para los rayos)
export function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L)) : 0;
  return Math.hypot(px - x1 - u * dx, py - y1 - u * dy);
}
export function unlockedDodge(stars) { let n = 1; while (n < DODGE_LEVELS && (stars[n] || 0) > 0) n++; return n; }

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const starRow = (n) => [1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('');
const st = () => (S.dg ||= { level: null, game: null, last: null, raf: 0 });
const levelOf = (D, stars) => (D.level === 0 ? 0 : Math.min(D.level || unlockedDodge(stars), unlockedDodge(stars)));

export function dodgeView() {
  const D = st(), stars = read(KEY, {}), best = read(REC, {}), lv = levelOf(D, stars), open = unlockedDodge(stars), L = D.last;
  const total = Array.from({ length: DODGE_LEVELS }, (_, i) => stars[i + 1] || 0).reduce((a, b) => a + b, 0);
  const levels = Array.from({ length: DODGE_LEVELS }, (_, i) => i + 1).map((n) => `<button class="${n === lv ? 'on' : ''}" data-dg="level:${n}" ${n > open ? 'disabled title="Consigue una estrella en el nivel anterior"' : ''}><b>${n > open ? '🔒' : n}</b><span>${starRow(stars[n] || 0)}</span></button>`).join('');
  const fig = (v, l, col = '') => `<div><b style="color:${col}">${v}</b><small>${l}</small></div>`;
  const result = L ? `${L.level ? `<div class="aim-stars">${starRow(L.stars)}</div>` : ''}<h3 class="dg-t">${L.level ? (L.stars ? '¡Superado!' : 'Te han cazado') : `Has aguantado ${L.secs} s`}</h3><div class="aim-res">${fig(L.score, L.record ? '¡récord!' : 'puntos', 'var(--gold2)')}${fig(L.near, 'por los pelos', 'var(--teal)')}${fig('×' + multiplier(L.maxCombo), 'mejor multiplicador')}${fig(L.hits, 'golpes recibidos', 'var(--loss)')}</div>` : '';
  const next = L && L.stars && lv && lv < open;
  return `<div class="aim esq"><div class="aim-lv-h"><b>Niveles</b><span class="aim-total">★ ${total} de ${DODGE_LEVELS * 3}</span></div>
    <div class="aim-lv dg-lv">${levels}<button class="${lv === 0 ? 'on' : ''}" data-dg="level:0"><b>∞</b><span>Sin fin</span></button></div>
    <div class="aim-goals">${lv ? `<span><em>★</em> aguanta ${dodgeCfg(lv).time} s</span><span><em>★★</em> con 1 golpe como mucho</span><span><em>★★★</em> sin que te den</span>` : '<span>Cada vez más rápido. A ver cuánto aguantas.</span>'}<span class="aim-rec">${best[lv] ? `Tu récord: <b>${best[lv]}</b>` : 'Sin récord todavía'}</span></div>
    <div class="aim-stage dg-stage"><canvas id="dg-cv"></canvas>
      <div class="aim-over" ${D.game ? 'style="display:none"' : ''} id="dg-over">${result}<div class="btns"><button class="btn ${next ? '' : 'primary'}" data-dg="start">${L ? 'Repetir' : 'Jugar'} ${lv ? 'nivel ' + lv : 'sin fin'}</button>${next ? `<button class="btn primary" data-dg="level:${lv + 1}">Siguiente nivel ▸</button>` : ''}<button class="btn" data-dg="mute">${read(MUTE, false) ? '🔇 Sin sonido' : '🔊 Sonido'}</button></div>
        <p><b>Clic derecho</b> para moverte (mantenlo para seguir el ratón) · <b>F</b> o <b>D</b> destello · <b>Esc</b> salir. Rozar una habilidad sin comértela sube el multiplicador.</p></div></div></div>`;
}

// ---------- sonido: tonos cortos sintetizados ----------
let ac = null;
function beep(freq, dur = 0.08, type = 'triangle', vol = 0.07, to = null) {
  if (read(MUTE, false)) return;
  try {
    ac ||= new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  } catch { /* sin audio */ }
}

const rnd = (a, b) => a + Math.random() * (b - a);
const COLORS = { bolt: '#ff5468', orb: '#b06cff', zone: '#ffb020', beam: '#4fd8ff' };

function spawn(g, w, h, cfg) {
  const type = cfg.types[(Math.random() * cfg.types.length) | 0], p = g.p;
  const side = (Math.random() * 4) | 0;
  const x = side === 0 ? 0 : side === 1 ? w : rnd(0, w), y = side === 2 ? 0 : side === 3 ? h : rnd(0, h);
  const ang = Math.atan2(p.y - y, p.x - x) + rnd(-0.12, 0.12);
  if (type === 'zone') { g.shots.push({ type, x: p.x + rnd(-50, 50), y: p.y + rnd(-50, 50), r: rnd(55, 85), warn: cfg.warn + 0.25, t: 0 }); return; }
  if (type === 'beam') { g.shots.push({ type, x, y, x2: x + Math.cos(ang) * 2000, y2: y + Math.sin(ang) * 2000, r: 16, warn: cfg.warn + 0.2, t: 0 }); return; }
  const sp = cfg.speed * (type === 'orb' ? 0.6 : 1.15);
  g.shots.push({ type, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: type === 'orb' ? 27 : 11, warn: cfg.warn * 0.6, t: 0, near: false });
}

const burst = (g, x, y, color, n, power = 160) => { for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(power * 0.3, power); g.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: rnd(0.25, 0.6), color }); } };
const float = (g, x, y, text, color, size = 20) => g.texts.push({ x, y, text, color, size, t: 0 });

function praise(g, s) {
  g.combo++; g.near++; g.maxCombo = Math.max(g.maxCombo, g.combo);
  const m = multiplier(g.combo);
  g.score += 50 * m;
  burst(g, g.p.x, g.p.y, '#0ac8b9', 10);
  float(g, g.p.x, g.p.y - 34, `¡POR LOS PELOS! +${50 * m}`, '#5ef0e2', 17);
  beep(420 + Math.min(12, g.combo) * 70, 0.1, 'triangle', 0.08, 700 + g.combo * 90);
  if (g.combo % 5 === 0) { float(g, g.p.x, g.p.y - 62, ['¡IMPARABLE!', '¡EN LLAMAS!', '¡DIVINO!', '¡LEYENDA!'][Math.min(3, g.combo / 5 - 1)], '#ffd86b', 32); burst(g, g.p.x, g.p.y, '#ffd86b', 40, 320); g.shake = 0.18; [660, 880, 1320].forEach((f, i) => setTimeout(() => beep(f, 0.12, 'square', 0.05), i * 70)); }
}

function damage(g, s) {
  g.lives--; g.hits++; g.combo = 0; g.safe = 1; g.shake = 0.4; g.flashRed = 0.35;
  burst(g, g.p.x, g.p.y, COLORS[s.type], 34, 300);
  float(g, g.p.x, g.p.y - 36, g.lives ? '¡AU!' : 'CAZADO', '#ff5468', 26);
  beep(180, 0.35, 'sawtooth', 0.12, 45);
}

export function stepDodge(g, dt, w, h) {
  const cfg = dodgeCfg(g.level, g.elapsed), p = g.p;
  g.elapsed += dt; g.safe = Math.max(0, g.safe - dt); g.cd = Math.max(0, g.cd - dt);
  g.score += dt * 10 * multiplier(g.combo);
  const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), step = SPEED * dt;
  if (d > 0.5) { p.x += (dx / d) * Math.min(step, d); p.y += (dy / d) * Math.min(step, d); }
  g.next -= dt;
  if (g.next <= 0) { spawn(g, w, h, cfg); g.next = cfg.every * rnd(0.7, 1.3); }
  g.shots = g.shots.filter((s) => {
    s.t += dt;
    if (s.type === 'zone' || s.type === 'beam') {
      if (s.t < s.warn) return true;
      const dist = s.type === 'zone' ? Math.hypot(p.x - s.x, p.y - s.y) - s.r : segDist(p.x, p.y, s.x, s.y, s.x2, s.y2) - s.r;
      if (!s.fired) {
        s.fired = true;
        if (s.type === 'zone') burst(g, s.x, s.y, COLORS.zone, 24, 220);
        if (dist < PR * 0.6 && !g.safe) damage(g, s); else if (dist < PR * 0.6 + NEAR) praise(g, s);
      }
      return s.t < s.warn + 0.22;
    }
    if (s.t < s.warn) return true;
    s.x += s.vx * dt; s.y += s.vy * dt;
    const gap = Math.hypot(p.x - s.x, p.y - s.y) - s.r - PR * 0.75;
    if (gap < 0 && !g.safe) { damage(g, s); return false; }
    if (gap >= 0 && gap < NEAR) s.near = true;
    else if (s.near && gap >= NEAR) { s.near = false; if (!g.safe) praise(g, s); }
    return s.x > -60 && s.x < w + 60 && s.y > -60 && s.y < h + 60;
  });
}

export const newGame = (level, w, h) => ({ level, elapsed: 0, score: 0, combo: 0, maxCombo: 0, near: 0, hits: 0, lives: DODGE_LIVES, safe: 1, cd: 0, next: 0.8, shake: 0, flashRed: 0, shots: [], parts: [], texts: [], trail: [], p: { x: w / 2, y: h / 2, tx: w / 2, ty: h / 2 }, mx: w / 2, my: h / 2, prev: 0 });

function draw(cv, g, img, dt) {
  const c = cv.getContext('2d'), k = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight, p = g.p;
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h);
  g.shake = Math.max(0, g.shake - dt); g.flashRed = Math.max(0, g.flashRed - dt);
  if (g.shake) c.translate(rnd(-1, 1) * g.shake * 22, rnd(-1, 1) * g.shake * 22);
  // destino
  if (Math.hypot(p.tx - p.x, p.ty - p.y) > 6) { c.strokeStyle = 'rgba(10,200,185,.7)'; c.lineWidth = 2; c.beginPath(); c.arc(p.tx, p.ty, 8, 0, 7); c.stroke(); }
  c.globalCompositeOperation = 'lighter';
  for (const s of g.shots) {
    const col = COLORS[s.type], waiting = s.t < s.warn, prog = Math.min(1, s.t / s.warn);
    c.strokeStyle = col; c.fillStyle = col;
    if (s.type === 'zone') {
      c.globalAlpha = waiting ? 0.2 : 0.75; c.beginPath(); c.arc(s.x, s.y, waiting ? s.r * prog : s.r, 0, 7); c.fill();
      c.globalAlpha = 1; c.lineWidth = 2; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.stroke();
    } else if (s.type === 'beam') {
      c.globalAlpha = waiting ? 0.18 + 0.2 * prog : 0.95; c.lineWidth = waiting ? s.r * 2 * prog + 2 : s.r * 2.4; c.lineCap = 'round';
      c.shadowColor = col; c.shadowBlur = waiting ? 0 : 30; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x2, s.y2); c.stroke();
    } else if (waiting) {
      const a = Math.atan2(s.vy, s.vx); c.globalAlpha = 0.35; c.lineWidth = s.r * 2; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x + Math.cos(a) * 1600 * prog, s.y + Math.sin(a) * 1600 * prog); c.stroke();
    } else {
      c.shadowColor = col; c.shadowBlur = 24; c.lineWidth = s.r * 1.4; c.lineCap = 'round'; c.globalAlpha = 0.45; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * 0.12, s.y - s.vy * 0.12); c.stroke();
      c.globalAlpha = 1; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x, s.y, s.r * 0.45, 0, 7); c.fill();
    }
    c.globalAlpha = 1; c.shadowBlur = 0;
  }
  g.parts = g.parts.filter((q) => (q.t -= dt) > 0);
  for (const q of g.parts) { q.x += q.vx * dt; q.y += q.vy * dt; c.globalAlpha = Math.min(1, q.t * 2.5); c.fillStyle = q.color; c.fillRect(q.x - 2.5, q.y - 2.5, 5, 5); }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  // estela del jugador, más viva cuanto mayor el combo
  g.trail.push([p.x, p.y]); if (g.trail.length > 6 + Math.min(20, g.combo * 2)) g.trail.shift();
  g.trail.forEach(([x, y], i) => { c.globalAlpha = (i / g.trail.length) * 0.35; c.fillStyle = g.combo >= 10 ? '#ffd86b' : '#0ac8b9'; c.beginPath(); c.arc(x, y, PR * (i / g.trail.length), 0, 7); c.fill(); });
  c.globalAlpha = g.safe && Math.floor(g.safe * 12) % 2 ? 0.35 : 1;
  c.save(); c.beginPath(); c.arc(p.x, p.y, PR, 0, 7); c.clip(); c.fillStyle = '#12354a'; c.fillRect(p.x - PR, p.y - PR, PR * 2, PR * 2);
  if (img && img.complete && img.naturalWidth) c.drawImage(img, p.x - PR, p.y - PR, PR * 2, PR * 2);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = g.combo >= 10 ? '#ffd86b' : '#0ac8b9'; c.shadowColor = c.strokeStyle; c.shadowBlur = 8 + Math.min(24, g.combo * 3); c.beginPath(); c.arc(p.x, p.y, PR, 0, 7); c.stroke(); c.shadowBlur = 0; c.globalAlpha = 1;
  g.texts = g.texts.filter((t) => (t.t += dt) < 0.9);
  c.textAlign = 'center';
  for (const t of g.texts) { c.globalAlpha = 1 - t.t / 0.9; c.font = `800 ${t.size * (1 + Math.max(0, 0.15 - t.t) * 3)}px Cinzel, serif`; c.fillStyle = t.color; c.fillText(t.text, Math.max(120, Math.min(w - 120, t.x)), Math.max(70, t.y - t.t * 45)); }
  c.globalAlpha = 1;
  // marcador dentro del juego
  c.setTransform(k, 0, 0, k, 0, 0);
  if (g.flashRed) { c.fillStyle = `rgba(232,64,87,${g.flashRed})`; c.fillRect(0, 0, w, h); }
  c.font = '800 26px Cinzel, serif'; c.textAlign = 'left'; c.fillStyle = '#f0e6d2'; c.fillText(String(Math.round(g.score)), 16, 36);
  c.fillStyle = '#ff5468'; c.fillText('♥'.repeat(g.lives), 16, 68);
  c.textAlign = 'center'; const left = dodgeCfg(g.level).time - g.elapsed;
  c.fillStyle = '#0ac8b9'; c.fillText(g.level ? `${Math.max(0, Math.ceil(left))} s` : `${Math.floor(g.elapsed)} s`, w / 2, 36);
  c.textAlign = 'right';
  const m = multiplier(g.combo); if (m > 1) { c.font = `900 ${28 + m * 4}px Cinzel, serif`; c.fillStyle = m >= 5 ? '#ffd86b' : '#5ef0e2'; c.fillText(`×${m}`, w - 16, 48); }
  c.font = '700 14px Rajdhani, sans-serif'; c.fillStyle = g.cd ? '#8b98a5' : '#ffd86b'; c.fillText(g.cd ? `Destello ${Math.ceil(g.cd)} s` : 'Destello listo (F)', w - 16, h - 14);
}

export function flash(g, w, h) {
  if (g.cd > 0) return false;
  const p = g.p, dx = g.mx - p.x, dy = g.my - p.y, d = Math.hypot(dx, dy) || 1, len = Math.min(FLASH, d);
  p.x = Math.max(PR, Math.min(w - PR, p.x + (dx / d) * len)); p.y = Math.max(PR, Math.min(h - PR, p.y + (dy / d) * len));
  p.tx = p.x; p.ty = p.y; g.cd = FLASH_CD;
  return true;
}

function stop(done) {
  const D = st(), g = D.game;
  cancelAnimationFrame(D.raf); D.game = null;
  if (!g || !done) return;
  const survived = g.lives > 0, stars = g.level ? dodgeStars(survived, g.hits) : 0, score = Math.round(g.score);
  const best = read(REC, {}), saved = read(KEY, {}), record = score > (best[g.level] || 0);
  if (record) write(REC, { ...best, [g.level]: score });
  if (stars > (saved[g.level] || 0)) write(KEY, { ...saved, [g.level]: stars });
  D.last = { level: g.level, stars, score, record, near: g.near, hits: g.hits, maxCombo: g.maxCombo, secs: Math.floor(g.elapsed) };
  if (stars) [523, 659, 784, 1047].slice(0, stars + 1).forEach((f, i) => setTimeout(() => beep(f, 0.18, 'square', 0.06), i * 110));
}

export function dodgeAfter(rerender) {
  const D = st(), cv = document.getElementById('dg-cv');
  if (!cv) return;
  const k = window.devicePixelRatio || 1;
  cv.width = Math.round(cv.clientWidth * k); cv.height = Math.round(cv.clientHeight * k);
  const me = S.T && S.T.players && S.T.players[S.me != null ? S.me : 0];
  const img = new Image(); if (me && me.main) img.src = champIcon(me.main);

  const loop = (now) => {
    const g = D.game;
    if (!g) return;
    if (!cv.isConnected) { if (!document.getElementById('dg-cv')) stop(false); return; }
    const dt = Math.min(0.04, (now - g.prev) / 1000); g.prev = now;
    stepDodge(g, dt, cv.clientWidth, cv.clientHeight);
    draw(cv, g, img, dt);
    if (g.lives <= 0 || g.elapsed >= dodgeCfg(g.level).time) { stop(true); rerender(); return; }
    D.raf = requestAnimationFrame(loop);
  };
  const run = () => { cancelAnimationFrame(D.raf); D.game.prev = performance.now(); D.raf = requestAnimationFrame(loop); };

  const aim = (e, move) => {
    const g = D.game; if (!g) return;
    const b = cv.getBoundingClientRect();
    g.mx = e.clientX - b.left; g.my = e.clientY - b.top;
    if (move) { g.p.tx = Math.max(PR, Math.min(cv.clientWidth - PR, g.mx)); g.p.ty = Math.max(PR, Math.min(cv.clientHeight - PR, g.my)); }
  };
  cv.onpointerdown = (e) => { e.preventDefault(); aim(e, e.button === 2 || e.button === 0); };
  cv.onpointermove = (e) => aim(e, (e.buttons & 3) !== 0);
  cv.oncontextmenu = (e) => e.preventDefault();
  document.onkeydown = (e) => {
    const g = D.game; if (!g) return;
    const key = e.key.toLowerCase();
    if (key === 'f' || key === 'd') { e.preventDefault(); const from = [g.p.x, g.p.y]; if (flash(g, cv.clientWidth, cv.clientHeight)) { burst(g, ...from, '#ffd86b', 22, 240); burst(g, g.p.x, g.p.y, '#ffd86b', 22, 240); beep(900, 0.12, 'sine', 0.09, 1800); } }
    else if (key === 's') { g.p.tx = g.p.x; g.p.ty = g.p.y; }
    else if (key === 'escape') { stop(false); rerender(); }
  };

  document.querySelectorAll('[data-dg]').forEach((el) => {
    el.onclick = () => {
      const [act, v] = el.dataset.dg.split(':');
      if (act === 'level') { stop(false); D.level = +v; D.last = null; rerender(); return; }
      if (act === 'mute') { write(MUTE, !read(MUTE, false)); rerender(); return; }
      D.level = levelOf(D, read(KEY, {}));
      D.game = newGame(D.level, cv.clientWidth, cv.clientHeight);
      document.getElementById('dg-over').style.display = 'none';
      cv.scrollIntoView({ block: 'nearest' });
      run();
    };
  });
  if (D.game) run();
}
