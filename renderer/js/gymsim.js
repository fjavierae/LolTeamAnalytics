// Minijuegos de entrenamiento: solo la simulación (sin pantalla), en unidades del juego sobre un campo de 1600 x 900.
// Cada partida es un objeto con step(dt), input(ev), done y result().
export const W = 1600, H = 900;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lvl = (n) => clamp(Math.round(n) || 1, 1, 10);

export const GAMES = {
  dodge: { name: 'Esquivar', short: 'Esquiva skillshots durante 60 s con 3 vidas', skill: 'Posicionamiento', unit: 'esquivados', keys: 'Clic derecho: moverte · D: Destello (15 s) · S: parar', champ: true },
  kite: { name: 'Kiteo', short: 'Pega y muévete sin que te cojan durante 60 s', skill: 'Orbwalk', unit: 'básicos', keys: 'Clic derecho: mover o atacar · A: atacar-mover · S: parar · D: Destello', champ: true, ranged: true },
  lasthit: { name: 'Último golpe', short: 'Remata súbditos durante 90 s', skill: 'Farmeo', unit: '% de súbditos', keys: 'Clic derecho: mover o atacar · S: parar', champ: true },
  aim: { name: 'Puntería y minimapa', short: 'Dianas con tecla mientras vigilas el minimapa', skill: 'Ratón y atención', unit: 'puntos', keys: 'Pon el ratón sobre la diana y pulsa su letra · Espacio: cuando salga un rival en el minimapa' },
  smite: { name: 'Castigo', short: 'Roba 8 objetivos al jungla rival', skill: 'Jungla', unit: 'de 8 robados', keys: 'D o F: Castigo (900 de daño)' },
  react: { name: 'Reacción', short: '5 intentos: pulsa en cuanto cambie el color', skill: 'Reflejos', unit: 'ms', keys: 'Clic o cualquier tecla', lower: true, flat: true },
};

// estadísticas del campeón elegido (Data Dragon), con valores de tirador medio si faltan
export function champKit(stats) {
  const s = stats || {};
  const range = s.attackrange || 550, as = s.attackspeed || 0.65;
  return { range, ms: s.movespeed || 330, ad: s.attackdamage || 60, ranged: range >= 300, as };
}

const body = (x, y, r = 32) => ({ x, y, r, tx: x, ty: y });
function walk(p, speed, dt) {
  const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), s = speed * dt;
  if (d <= s) { p.x = p.tx; p.y = p.ty; } else { p.x += (dx / d) * s; p.y += (dy / d) * s; }
}
const goTo = (p, x, y) => { p.tx = clamp(x, p.r, W - p.r); p.ty = clamp(y, p.r, H - p.r); };
function flash(sim, x, y) {
  if (sim.flashCd > 0) return;
  const p = sim.me, dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1, k = Math.min(400, d) / d;
  p.x = clamp(p.x + dx * k, p.r, W - p.r); p.y = clamp(p.y + dy * k, p.r, H - p.r); p.tx = p.x; p.ty = p.y; sim.flashCd = 15;
}

// ataque básico: se para, carga (windup) y sale; moverse durante la carga lo cancela
function attacker(kit, asMul) {
  const period = 1 / (kit.as * asMul);
  return { target: null, cd: 0, wind: 0, windup: period * 0.22, period, cancelled: 0 };
}
function cancel(a) { if (a.wind > 0) { a.wind = 0; a.cancelled++; } }
function stepAttack(sim, dt, onFire) {
  const a = sim.atk, p = sim.me, kit = sim.kit;
  if (a.cd > 0) a.cd -= dt;
  const t = a.target;
  if (t && t.dead) { a.target = null; a.wind = 0; }
  if (!a.target) { walk(p, kit.ms, dt); return; }
  if (a.wind > 0) { a.wind -= dt; if (a.wind <= 0) { a.cd = a.period - a.windup; onFire(a.target); } return; }
  if (dist(p, a.target) - a.target.r > kit.range) { p.tx = a.target.x; p.ty = a.target.y; walk(p, kit.ms, dt); return; }
  p.tx = p.x; p.ty = p.y;
  if (a.cd <= 0) a.wind = a.windup;
}
function command(sim, ev, enemies) {
  const a = sim.atk, p = sim.me;
  if (ev.type === 'stop') { cancel(a); a.target = null; p.tx = p.x; p.ty = p.y; return; }
  const alive = enemies.filter((e) => !e.dead);
  let hit = alive.find((e) => dist(e, ev) <= e.r + 14) || null;
  if (ev.type === 'amove') hit = hit || alive.slice().sort((x, y) => dist(x, ev) - dist(y, ev)).find((e) => dist(p, e) - e.r <= sim.kit.range) || null;
  if (hit) { if (a.target !== hit) cancel(a); a.target = hit; return; }
  cancel(a); a.target = null; goTo(p, ev.x, ev.y);
}

function base(game, level, rng, extra) {
  return { game, level: lvl(level), rng, t: 0, done: false, flashCd: 0, mouse: { x: W / 2, y: H / 2 }, fx: [], ...extra };
}
const note = (sim, x, y, text, color = '#f0e6d2') => sim.fx.push({ x, y, text, color, t: 0.8 });
const tickCommon = (sim, dt) => { sim.t += dt; if (sim.flashCd > 0) sim.flashCd = Math.max(0, sim.flashCd - dt); for (const f of sim.fx) f.t -= dt; sim.fx = sim.fx.filter((f) => f.t > 0); };

// ---------- esquivar ----------
function dodge(level, rng, kit) {
  const L = lvl(level);
  const sim = base('dodge', L, rng, { kit, me: body(W / 2, H / 2), lives: 3, shots: [], dodged: 0, next: 1.2, safe: 0, DUR: 60 });
  const spawn = () => {
    const p = sim.me, side = Math.floor(rng() * 4), x = side < 2 ? rng() * W : side === 2 ? -40 : W + 40, y = side >= 2 ? rng() * H : side === 0 ? -40 : H + 40;
    const speed = 650 + L * 85 + rng() * 150;
    // a más nivel, más apuntan por delante de hacia donde vas
    const eta = Math.hypot(p.x - x, p.y - y) / speed, lead = (L / 10) * rng(), mx = p.tx - p.x, my = p.ty - p.y, md = Math.hypot(mx, my), go = Math.min(md, sim.kit.ms * eta) * lead;
    const ax = p.x + (md ? (mx / md) * go : 0) + (rng() - 0.5) * (140 - L * 12), ay = p.y + (md ? (my / md) * go : 0) + (rng() - 0.5) * (140 - L * 12);
    const d = Math.hypot(ax - x, ay - y) || 1;
    sim.shots.push({ x, y, vx: ((ax - x) / d) * speed, vy: ((ay - y) / d) * speed, r: 22 + rng() * 14, warn: Math.max(0.12, 0.6 - L * 0.05) });
  };
  sim.step = (dt) => {
    if (sim.done) return;
    tickCommon(sim, dt); walk(sim.me, kit.ms, dt);
    if (sim.safe > 0) sim.safe -= dt;
    sim.next -= dt;
    if (sim.next <= 0) { spawn(); if (L >= 7 && rng() < 0.3) spawn(); sim.next = Math.max(0.24, 1.15 - L * 0.085) * (0.7 + rng() * 0.6); }
    for (const s of sim.shots) {
      if (s.warn > 0) { s.warn -= dt; continue; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (!s.hit && sim.safe <= 0 && dist(s, sim.me) < s.r + sim.me.r * 0.75) { s.hit = true; s.out = true; sim.lives--; sim.safe = 0.6; note(sim, sim.me.x, sim.me.y - 50, '¡Impacto!', '#e0575b'); }
      if (!s.out && (s.x < -120 || s.x > W + 120 || s.y < -120 || s.y > H + 120)) { s.out = true; sim.dodged++; }
    }
    sim.shots = sim.shots.filter((s) => !s.out);
    if (sim.lives <= 0 || sim.t >= sim.DUR) sim.done = true;
  };
  sim.input = (ev) => { if (ev.type === 'move' || ev.type === 'amove') goTo(sim.me, ev.x, ev.y); else if (ev.type === 'stop') goTo(sim.me, sim.me.x, sim.me.y); else if (ev.type === 'key' && (ev.key === 'd' || ev.key === 'f')) flash(sim, sim.mouse.x, sim.mouse.y); };
  sim.result = () => ({ score: sim.dodged, pass: sim.lives > 0 && sim.t >= sim.DUR, lines: [`Esquivados: ${sim.dodged}`, `Aguantado: ${Math.min(sim.DUR, sim.t).toFixed(1)} s de ${sim.DUR}`, `Vidas restantes: ${Math.max(0, sim.lives)}`] });
  return sim;
}

// ---------- kiteo ----------
function kite(level, rng, kit) {
  const L = lvl(level);
  const sim = base('kite', L, rng, { kit, me: body(W / 2, H / 2), atk: attacker(kit, 1.7), lives: 3, foes: [], shots: [], hits: 0, kills: 0, safe: 0, next: 0.8, DUR: 60 });
  const goal = Math.round((sim.DUR / sim.atk.period) * (0.28 + L * 0.035)); // básicos que hay que meter para superar el nivel
  sim.goal = goal;
  const spawn = () => {
    const side = Math.floor(rng() * 4), x = side < 2 ? rng() * W : side === 2 ? 30 : W - 30, y = side >= 2 ? rng() * H : side === 0 ? 30 : H - 30;
    sim.foes.push({ x, y, r: 36, hp: 5, max: 5, speed: kit.ms * (0.66 + L * 0.028) + rng() * 20, swing: 0 });
  };
  const max = () => 1 + (L >= 3 ? 1 : 0) + (L >= 7 ? 1 : 0);
  sim.step = (dt) => {
    if (sim.done) return;
    tickCommon(sim, dt);
    if (sim.safe > 0) sim.safe -= dt;
    sim.next -= dt;
    if (sim.next <= 0 && sim.foes.length < max()) { spawn(); sim.next = 2.2; }
    stepAttack(sim, dt, (target) => sim.shots.push({ x: sim.me.x, y: sim.me.y, target }));
    for (const s of sim.shots) {
      const d = dist(s, s.target), v = (kit.ranged ? 1900 : 9000) * dt;
      if (d <= v + s.target.r * 0.5) { s.out = true; if (!s.target.dead) { s.target.hp--; sim.hits++; if (s.target.hp <= 0) { s.target.dead = true; sim.kills++; } } } else { s.x += ((s.target.x - s.x) / d) * v; s.y += ((s.target.y - s.y) / d) * v; }
    }
    sim.shots = sim.shots.filter((s) => !s.out);
    for (const f of sim.foes) {
      const d = dist(f, sim.me);
      if (d > f.r + sim.me.r) { f.x += ((sim.me.x - f.x) / d) * f.speed * dt; f.y += ((sim.me.y - f.y) / d) * f.speed * dt; f.swing = Math.max(0, f.swing - dt); } else {
        f.swing += dt;
        if (f.swing >= 0.35 && sim.safe <= 0) { sim.lives--; sim.safe = 1.1; f.swing = 0; note(sim, sim.me.x, sim.me.y - 50, '¡Te ha cogido!', '#e0575b'); }
      }
    }
    sim.foes = sim.foes.filter((f) => !f.dead);
    if (sim.lives <= 0 || sim.t >= sim.DUR) sim.done = true;
  };
  sim.input = (ev) => { if (ev.type === 'key') { if (ev.key === 'd' || ev.key === 'f') { cancel(sim.atk); if (sim.flashCd <= 0) sim.atk.target = null; flash(sim, sim.mouse.x, sim.mouse.y); } } else command(sim, ev, sim.foes); };
  sim.result = () => ({ score: sim.hits, pass: sim.lives > 0 && sim.t >= sim.DUR && sim.hits >= goal, lines: [`Básicos acertados: ${sim.hits} (objetivo ${goal})`, `Perseguidores abatidos: ${sim.kills}`, `Básicos cancelados por moverte antes de tiempo: ${sim.atk.cancelled}`, `Aguantado: ${Math.min(sim.DUR, sim.t).toFixed(1)} s de ${sim.DUR}`] });
  return sim;
}

// ---------- último golpe ----------
function lasthit(level, rng, kit) {
  const L = lvl(level), ad = Math.round(kit.ad + 6);
  const sim = base('lasthit', L, rng, { kit, ad, me: body(520, H / 2), atk: attacker(kit, 1.15), minions: [], shots: [], cs: 0, gone: 0, wave: 0, rest: 0.5, DUR: 90, goal: 45 + L * 4, marks: L <= 3 });
  const spawn = () => {
    sim.wave++;
    for (let i = 0; i < 6; i++) {
      const caster = i >= 3, max = caster ? 296 : 477;
      sim.minions.push({ x: caster ? 1060 : 900, y: 250 + (i % 3) * 200 + (rng() - 0.5) * 40, r: caster ? 26 : 31, caster, max, hp: max, next: 0.6 + rng() });
    }
  };
  const kill = (m, mine) => { m.dead = true; if (mine) { sim.cs++; note(sim, m.x, m.y - 40, '+1', '#e8c86a'); } else { sim.gone++; note(sim, m.x, m.y - 40, 'perdido', '#9aa0ad'); } };
  sim.step = (dt) => {
    if (sim.done) return;
    tickCommon(sim, dt);
    if (!sim.minions.length) { sim.rest -= dt; if (sim.rest <= 0) { spawn(); sim.rest = 1.5; } }
    stepAttack(sim, dt, (target) => sim.shots.push({ x: sim.me.x, y: sim.me.y, target }));
    for (const s of sim.shots) {
      const d = dist(s, s.target), v = (kit.ranged ? 1800 : 9000) * dt;
      if (d <= v + s.target.r * 0.5) { s.out = true; const m = s.target; if (!m.dead) { m.hp -= ad; if (m.hp <= 0) kill(m, true); } } else { s.x += ((s.target.x - s.x) / d) * v; s.y += ((s.target.y - s.y) / d) * v; }
    }
    sim.shots = sim.shots.filter((s) => !s.out);
    for (const m of sim.minions) { // los súbditos aliados van bajando la vida; a más nivel, golpes más irregulares
      if (m.dead) continue;
      m.next -= dt;
      if (m.next <= 0) { m.hp -= Math.round(22 + L * 1.5 + (rng() - 0.5) * (8 + L * 4)); m.next = 0.75 + rng() * (1.1 - L * 0.05); if (m.hp <= 0) kill(m, false); }
    }
    sim.minions = sim.minions.filter((m) => !m.dead);
    if (sim.t >= sim.DUR) sim.done = true;
  };
  sim.input = (ev) => { if (ev.type !== 'key') command(sim, ev.type === 'amove' ? { ...ev, type: 'move' } : ev, sim.minions); };
  const rate = () => (sim.cs + sim.gone ? Math.round((100 * sim.cs) / (sim.cs + sim.gone)) : 0);
  sim.rate = rate;
  sim.result = () => ({ score: rate(), pass: sim.cs + sim.gone >= 12 && rate() >= sim.goal, lines: [`Rematados: ${sim.cs} de ${sim.cs + sim.gone} (${rate()}%)`, `Objetivo del nivel: ${sim.goal}%`, `Tu daño por básico: ${ad}`] });
  return sim;
}

// ---------- puntería y minimapa ----------
export const MINIMAP = { x: W - 310, y: H - 310, s: 290 };
function aim(level, rng) {
  const L = lvl(level), life = Math.max(0.75, 2.2 - L * 0.15);
  const sim = base('aim', L, rng, { targets: [], alert: null, nextT: 0.5, nextA: 5 + rng() * 3, hits: 0, missed: 0, wrong: 0, seen: 0, unseen: 0, false_: 0, times: [], DUR: 45 });
  const spawn = () => {
    let x = 0, y = 0;
    for (let i = 0; i < 12; i++) { x = 90 + rng() * (W - 180); y = 90 + rng() * (H - 180); if ((x < MINIMAP.x - 70 || y < MINIMAP.y - 70) && sim.targets.every((t) => dist(t, { x, y }) > 130)) break; }
    sim.targets.push({ x: Math.min(x, MINIMAP.x - 70), y, r: 62 - L * 2.4, key: 'qwer'[Math.floor(rng() * 4)], age: 0, life });
  };
  sim.step = (dt) => {
    if (sim.done) return;
    tickCommon(sim, dt);
    sim.nextT -= dt;
    if (sim.nextT <= 0) { spawn(); sim.nextT = Math.max(0.42, 1.15 - L * 0.07) * (0.8 + rng() * 0.4); }
    for (const t of sim.targets) { t.age += dt; if (t.age >= t.life) { t.out = true; sim.missed++; } }
    sim.targets = sim.targets.filter((t) => !t.out);
    if (sim.alert) { sim.alert.age += dt; if (sim.alert.age >= sim.alert.life) { sim.alert = null; sim.unseen++; note(sim, MINIMAP.x + 145, MINIMAP.y - 20, 'no lo viste', '#e0575b'); } } else {
      sim.nextA -= dt;
      if (sim.nextA <= 0) { sim.alert = { x: 0.12 + rng() * 0.76, y: 0.12 + rng() * 0.76, age: 0, life: Math.max(1, 2.6 - L * 0.16) }; sim.nextA = 4 + rng() * 6; }
    }
    if (sim.t >= sim.DUR) sim.done = true;
  };
  sim.input = (ev) => {
    if (ev.type !== 'key') return;
    if (ev.key === ' ') { if (sim.alert) { sim.seen++; sim.alert = null; note(sim, MINIMAP.x + 145, MINIMAP.y - 20, '¡visto!', '#5fd38d'); } else sim.false_++; return; }
    if (!'qwer'.includes(ev.key)) return;
    const t = sim.targets.find((x) => dist(x, sim.mouse) <= x.r);
    if (t && t.key === ev.key) { t.out = true; sim.hits++; sim.times.push(t.age); sim.targets = sim.targets.filter((x) => !x.out); } else { sim.wrong++; note(sim, sim.mouse.x, sim.mouse.y - 30, 'fallo', '#e0575b'); }
  };
  const acc = () => { const n = sim.hits + sim.missed + sim.wrong + sim.seen + sim.unseen + sim.false_; return n ? (sim.hits + sim.seen) / n : 0; };
  sim.result = () => ({ score: Math.max(0, sim.hits * 10 + sim.seen * 25 - sim.wrong * 5 - sim.false_ * 10), pass: sim.t >= sim.DUR && acc() >= 0.8, lines: [`Dianas: ${sim.hits} acertadas · ${sim.missed} caducadas · ${sim.wrong} fallos de tecla o puntería`, `Minimapa: ${sim.seen} vistos · ${sim.unseen} sin ver · ${sim.false_} falsas alarmas`, `Tiempo medio por diana: ${sim.times.length ? Math.round((1000 * sim.times.reduce((a, b) => a + b, 0)) / sim.times.length) : '–'} ms`, `Precisión: ${Math.round(acc() * 100)}% (hace falta 80%)`] });
  return sim;
}

// ---------- castigo ----------
export const SMITE = 900;
function smite(level, rng) {
  const L = lvl(level);
  const sim = base('smite', L, rng, { round: 0, won: 0, hp: 0, max: 6000, state: 'wait', wait: 1, msg: '', react: [], nextHit: 0, foeAt: null, ROUNDS: 8 });
  const start = () => { sim.round++; sim.max = 5000 + Math.round(rng() * 3000); sim.hp = sim.max * (0.55 + rng() * 0.3); sim.state = 'fight'; sim.nextHit = 0.2; sim.foeAt = null; sim.low = null; sim.msg = ''; };
  const end = (won, msg) => { if (won) sim.won++; sim.state = 'wait'; sim.wait = 1.6; sim.msg = msg; sim.ok = won; };
  sim.step = (dt) => {
    if (sim.done) return;
    tickCommon(sim, dt);
    if (sim.state === 'wait') { sim.wait -= dt; if (sim.wait <= 0) { if (sim.round >= sim.ROUNDS) sim.done = true; else start(); } return; }
    sim.nextHit -= dt;
    if (sim.nextHit <= 0) { sim.hp -= Math.round(rng() < 0.16 ? 330 + rng() * 270 : 60 + rng() * 170); sim.nextHit = 0.14 + rng() * 0.3; }
    if (sim.hp <= 0) { sim.hp = 0; end(false, 'Se lo han llevado a básicos'); return; }
    if (sim.hp <= SMITE && sim.low == null) { sim.low = sim.t; sim.foeAt = sim.t + Math.max(0.12, 0.62 - L * 0.045) + rng() * 0.18; }
    if (sim.foeAt != null && sim.t >= sim.foeAt) end(false, 'El jungla rival castigó antes');
  };
  const cast = () => {
    if (sim.done || sim.state !== 'fight') return;
    if (sim.hp > SMITE) { end(false, `Demasiado pronto: le quedaban ${Math.round(sim.hp)}`); return; }
    const ms = Math.round((sim.t - sim.low) * 1000); sim.react.push(ms); end(true, `¡Robado! ${ms} ms desde que entró en rango`);
  };
  sim.input = (ev) => { if (ev.type === 'key' && (ev.key === 'd' || ev.key === 'f')) cast(); };
  sim.result = () => ({ score: sim.won, pass: sim.won >= 6, lines: [`Objetivos conseguidos: ${sim.won} de ${sim.ROUNDS} (hacen falta 6)`, `Reacción media al acertar: ${sim.react.length ? Math.round(sim.react.reduce((a, b) => a + b, 0) / sim.react.length) : '–'} ms`] });
  return sim;
}

// ---------- reacción ----------
function react(level, rng) {
  const sim = base('react', 1, rng, { state: 'wait', wait: 1.5 + rng() * 2, since: 0, times: [], early: 0, msg: '', TRIES: 5 });
  const next = () => { sim.state = 'wait'; sim.wait = 1.2 + rng() * 2.4; };
  sim.step = (dt) => {
    if (sim.done) return;
    tickCommon(sim, dt);
    if (sim.state === 'wait') { sim.wait -= dt; if (sim.wait <= 0) { sim.state = 'go'; sim.since = 0; } } else sim.since += dt;
  };
  const press = (at) => {
    if (sim.done) return;
    if (sim.state === 'wait') { sim.early++; sim.msg = 'Antes de tiempo: se repite'; next(); return; }
    const ms = Math.round((at != null ? at : sim.since) * 1000);
    sim.times.push(ms); sim.msg = `${ms} ms`;
    if (sim.times.length >= sim.TRIES) sim.done = true; else next();
  };
  sim.input = (ev) => press(ev.at);
  const avg = () => (sim.times.length ? Math.round(sim.times.reduce((a, b) => a + b, 0) / sim.times.length) : 0);
  sim.result = () => ({ score: avg(), pass: sim.done && avg() <= 280, lines: [`Media: ${avg()} ms`, `Intentos: ${sim.times.join(' · ')} ms`, `Salidas en falso: ${sim.early}`] });
  return sim;
}

const MAKE = { dodge, kite, lasthit, aim, smite, react };
export function createGame(id, { level = 1, rng = Math.random, stats = null } = {}) {
  return MAKE[id](level, rng, champKit(stats));
}
