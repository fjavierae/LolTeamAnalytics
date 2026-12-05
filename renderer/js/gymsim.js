// Minijuegos de entrenamiento: solo la simulación (sin pantalla), en unidades del juego sobre un campo de 1600 x 900.
// Cada partida es un objeto con step(dt), input(ev), done y result().
export const W = 1600, H = 900;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lvl = (n) => clamp(Math.round(n) || 1, 1, 10);

export const GAMES = {
  dodge: { name: 'Esquivar', short: 'Esquiva skillshots durante 60 s con 3 vidas', skill: 'Posicionamiento', unit: 'esquivados', keys: 'Clic derecho: moverte · D: Destello (15 s) · S: parar', champ: true },
  kite: { name: 'Kiteo', short: 'Pega y muévete sin que te cojan durante 60 s', skill: 'Orbwalk', unit: 'básicos', keys: 'Clic derecho: mover o atacar · A: atacar-mover · S: parar · D: Destello', champ: true, ranged: true },
  lasthit: { name: 'Último golpe', short: 'Remata en línea: oleadas con los datos oficiales', skill: 'Farmeo', unit: '% de súbditos', keys: 'Clic derecho: mover o atacar · S: parar', champ: true },
  tower: { name: 'Farmeo bajo torre', short: 'Remata mientras tu torre dispara a la oleada', skill: 'Farmeo', unit: '% de súbditos', keys: 'Clic derecho: mover o atacar · S: parar', champ: true },
  aim: { name: 'Puntería y minimapa', short: 'Dianas con tecla mientras vigilas el minimapa', skill: 'Ratón y atención', unit: 'puntos', keys: 'Pon el ratón sobre la diana y pulsa su letra · Espacio: cuando salga un rival en el minimapa' },
  smite: { name: 'Castigo', short: 'Roba el Heraldo y el Barón al jungla rival', skill: 'Jungla', unit: 'de 8 robados', keys: 'D o F: Castigo (1000 en el Heraldo, 1400 en el Barón)' },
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
  if (dist(p, a.target) - a.target.r - (sim.reach || 0) > kit.range) { p.tx = a.target.x; p.ty = a.target.y; walk(p, kit.ms, dt); return; }
  p.tx = p.x; p.ty = p.y;
  if (a.cd <= 0) a.wind = a.windup;
}
function command(sim, ev, enemies) {
  const a = sim.atk, p = sim.me;
  if (ev.type === 'stop') { cancel(a); a.target = null; p.tx = p.x; p.ty = p.y; return; }
  const alive = enemies.filter((e) => !e.dead);
  let hit = alive.find((e) => dist(e, ev) <= e.r + 14) || null;
  if (ev.type === 'amove') hit = hit || alive.slice().sort((x, y) => dist(x, ev) - dist(y, ev)).find((e) => dist(p, e) - e.r - (sim.reach || 0) <= sim.kit.range) || null;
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

// ---------- súbditos y torre: datos oficiales ----------
// Primera oleada (0:30). Fuentes: wiki oficial (V26.09) y archivos del juego en CommunityDragon (parche 16.23).
// pct: daño extra a otros súbditos (% de su vida actual) · shot: lo que le quita un disparo de torre exterior (% de su vida máxima)
export const MINION = {
  melee: { hp: 465, ad: 11, as: 1.25, windup: 0.393, range: 110, ms: 350, r: 48, missile: 0, pct: 0.02, shot: 0.45, vsTower: 0.6, gold: 20 },
  caster: { hp: 284, ad: 21, as: 0.667, windup: 0.47, range: 550, ms: 350, r: 48, missile: 650, pct: 0.035, shot: 0.7, vsTower: 0.6, gold: 14 },
  siege: { hp: 835, ad: 37.5, as: 1, windup: 0.3, range: 300, ms: 350, r: 65, missile: 1200, pct: 0.05, shot: 0.14, vsTower: 0.84, gold: 50 },
};
export const TURRET = { hp: 9000, armor: 60, as: 0.833, range: 750, missile: 1200, r: 88 };
// daño de la torre exterior según el minuto: 182, +12 a los 0:30 y en cada minuto siguiente, hasta 350 en 13:30
export const turretAd = (secs) => (secs < 30 ? 182 : Math.min(350, 194 + 12 * Math.floor((secs - 30) / 60)));
export const WAVE_EVERY = 30, SPAWN_GAP = 0.792, CHAMP_REACH = 65;
export const waveOf = (n) => ['melee', 'melee', 'melee', ...(n % 3 === 0 ? ['siege'] : []), 'caster', 'caster', 'caster'];

function farm(game, level, rng, kit) {
  const L = lvl(level), under = game === 'tower', ad = Math.round(kit.ad + 10); // AD base del campeón + un objeto inicial
  const sim = base(game, L, rng, { kit, ad, reach: CHAMP_REACH, me: body(under ? 520 : 470, H / 2 + 230), atk: attacker(kit, 1), minions: [], allies: [], shots: [], bolts: [], queue: [], cs: 0, gone: 0, gold: 0, wave: 0, nextWave: 0.5, uid: 0, DUR: 150, goal: 35 + L * 5, marks: L <= 3,
    turret: under ? { x: 300, y: H / 2, r: TURRET.r, hp: TURRET.hp, max: TURRET.hp, cd: 0, target: null } : null });
  const add = (team, type) => {
    const d = MINION[type], m = { id: ++sim.uid, team, type, x: team === 'order' ? -50 : W + 50, y: H / 2 + (rng() - 0.5) * 170, r: d.r, hp: d.hp, max: d.hp, cd: 0, wind: 0, target: null, moving: false };
    (team === 'order' ? sim.allies : sim.minions).push(m);
  };
  const kill = (m, mine) => {
    m.dead = true; m.hp = 0;
    if (m.team !== 'chaos') return;
    if (mine) { sim.cs++; sim.gold += MINION[m.type].gold; note(sim, m.x, m.y - 60, `+${MINION[m.type].gold}`, '#e8c86a'); } else { sim.gone++; note(sim, m.x, m.y - 60, 'perdido', '#9aa0ad'); }
  };
  const hurt = (m, dmg, mine) => { if (m.dead) return; m.hp -= dmg; if (m.hp <= 0) kill(m, mine); };
  const strike = (m, t) => { // golpe de un súbdito: a la torre con su reducción y la armadura; a otro súbdito con el extra por vida actual
    const d = MINION[m.type];
    if (t === sim.turret) t.hp = Math.max(0, t.hp - (d.ad * d.vsTower * 100) / (100 + TURRET.armor)); else hurt(t, d.ad + d.pct * t.hp, false);
  };
  const think = (m, foes, dt) => {
    const d = MINION[m.type];
    m.moving = false;
    if (!m.target || m.target.dead) { m.target = foes.filter((x) => !x.dead && x.x > -20 && x.x < W + 20).reduce((b, x) => (!b || dist(m, x) < dist(m, b) ? x : b), null) || (under ? sim.turret : null); m.wind = 0; }
    if (m.cd > 0) m.cd -= dt;
    if (m.wind > 0) { m.wind -= dt; if (m.wind <= 0) { m.cd = 1 / d.as - d.windup; if (d.missile) sim.bolts.push({ x: m.x, y: m.y, v: d.missile, target: m.target, team: m.team, hit: (t) => strike(m, t) }); else strike(m, m.target); } return; }
    const t = m.target, goal = t || { x: m.team === 'order' ? W * 0.62 : W * 0.38, y: m.y, r: 0 }, gap = dist(m, goal) - m.r - goal.r;
    if (gap > (t ? d.range : 5)) { const k = (d.ms * dt) / (dist(m, goal) || 1); m.x += (goal.x - m.x) * k; m.y += (goal.y - m.y) * k; m.moving = true; } else if (t && m.cd <= 0) m.wind = d.windup;
  };
  const spread = (list) => { // que no se monten unos encima de otros
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], d = dist(a, b), min = (a.r + b.r) * 0.85;
      if (d < min) { const push = (min - d) / 2, ux = d ? (a.x - b.x) / d : 0, uy = d ? (a.y - b.y) / d : 1; a.x += ux * push; a.y += uy * push; b.x -= ux * push; b.y -= uy * push; }
    }
  };
  const tower = (dt) => {
    const T = sim.turret, inRange = (m) => !m.dead && dist(T, m) - T.r - m.r <= TURRET.range;
    if (T.cd > 0) T.cd -= dt;
    if (!T.target || !inRange(T.target)) { const rank = { siege: 0, melee: 1, caster: 2 }; T.target = sim.minions.filter(inRange).sort((a, b) => rank[a.type] - rank[b.type] || dist(T, a) - dist(T, b))[0] || null; }
    if (T.target && T.cd <= 0) { T.cd = 1 / TURRET.as; T.shotAt = sim.t; sim.bolts.push({ x: T.x, y: T.y, v: TURRET.missile, target: T.target, team: 'tower', hit: (m) => hurt(m, MINION[m.type].shot * m.max, false) }); }
  };
  sim.step = (dt) => {
    if (sim.done) return;
    tickCommon(sim, dt);
    sim.nextWave -= dt;
    if (sim.nextWave <= 0) { sim.wave++; sim.nextWave += WAVE_EVERY; waveOf(sim.wave).forEach((type, i) => { sim.queue.push({ type, at: sim.t + i * SPAWN_GAP, team: 'chaos' }); if (!under) sim.queue.push({ type, at: sim.t + i * SPAWN_GAP, team: 'order' }); }); }
    for (const q of sim.queue) if (q.at <= sim.t) { q.out = true; add(q.team, q.type); }
    sim.queue = sim.queue.filter((q) => !q.out);
    stepAttack(sim, dt, (target) => sim.shots.push({ x: sim.me.x, y: sim.me.y, target }));
    for (const s of sim.shots) {
      const d = dist(s, s.target), v = (kit.ranged ? 1800 : 9000) * dt;
      if (d <= v + s.target.r * 0.5) { s.out = true; hurt(s.target, ad, true); } else { s.x += ((s.target.x - s.x) / d) * v; s.y += ((s.target.y - s.y) / d) * v; }
    }
    sim.shots = sim.shots.filter((s) => !s.out);
    for (const m of sim.allies) if (!m.dead) think(m, sim.minions, dt);
    for (const m of sim.minions) if (!m.dead) think(m, sim.allies, dt);
    if (under) tower(dt);
    for (const b of sim.bolts) {
      const d = dist(b, b.target), v = b.v * dt;
      if (b.target.dead) b.out = true; else if (d <= v + b.target.r * 0.5) { b.out = true; b.hit(b.target); } else { b.x += ((b.target.x - b.x) / d) * v; b.y += ((b.target.y - b.y) / d) * v; }
    }
    sim.bolts = sim.bolts.filter((b) => !b.out);
    sim.minions = sim.minions.filter((m) => !m.dead); sim.allies = sim.allies.filter((m) => !m.dead);
    spread(sim.allies.concat(sim.minions));
    if (sim.t >= sim.DUR) sim.done = true;
  };
  sim.input = (ev) => { if (ev.type !== 'key') command(sim, ev.type === 'amove' ? { ...ev, type: 'move' } : ev, sim.minions); };
  const rate = () => (sim.cs + sim.gone ? Math.round((100 * sim.cs) / (sim.cs + sim.gone)) : 0);
  sim.rate = rate;
  sim.result = () => ({ score: rate(), pass: sim.cs + sim.gone >= 12 && rate() >= sim.goal, lines: [`Rematados: ${sim.cs} de ${sim.cs + sim.gone} (${rate()}%)`, `Objetivo del nivel: ${sim.goal}%`, `Oro ganado con ellos: ${sim.gold}`, `Tu daño por básico: ${ad}${under ? ` · tu torre conserva ${Math.round(sim.turret.hp)} de ${TURRET.hp}` : ''}`] });
  return sim;
}
const lasthit = (level, rng, kit) => farm('lasthit', level, rng, kit);
const towerGame = (level, rng, kit) => farm('tower', level, rng, kit);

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
// Castigo desatado (1000) y primordial (1400) según la wiki (V26.01). Vida al aparecer: Heraldo 15:00, Barón 20:00.
export const OBJECTIVES = [
  { id: 'herald', name: 'Heraldo de la Grieta', max: 11718, smite: 1000 },
  { id: 'baron', name: 'Barón Nashor', max: 17792, smite: 1400 },
];
function smite(level, rng) {
  const L = lvl(level);
  const sim = base('smite', L, rng, { round: 0, won: 0, hp: 0, max: 0, smite: 0, obj: null, state: 'wait', wait: 1, msg: '', react: [], nextHit: 0, foeAt: null, ROUNDS: 8 });
  const start = () => { sim.round++; sim.obj = OBJECTIVES[(sim.round - 1) % 2]; sim.max = sim.obj.max; sim.smite = sim.obj.smite; sim.hp = sim.smite * (2.2 + rng() * 1.6); sim.state = 'fight'; sim.nextHit = 0.2; sim.foeAt = null; sim.low = null; sim.msg = ''; };
  const end = (won, msg) => { if (won) sim.won++; sim.state = 'wait'; sim.wait = 1.6; sim.msg = msg; sim.ok = won; };
  sim.step = (dt) => {
    if (sim.done) return;
    tickCommon(sim, dt);
    if (sim.state === 'wait') { sim.wait -= dt; if (sim.wait <= 0) { if (sim.round >= sim.ROUNDS) sim.done = true; else start(); } return; }
    sim.nextHit -= dt;
    if (sim.nextHit <= 0) { sim.hp -= Math.round(sim.smite * (rng() < 0.16 ? 0.37 + rng() * 0.3 : 0.07 + rng() * 0.19)); sim.nextHit = 0.14 + rng() * 0.3; }
    if (sim.hp <= 0) { sim.hp = 0; end(false, 'Se lo han llevado a básicos'); return; }
    if (sim.hp <= sim.smite && sim.low == null) { sim.low = sim.t; sim.foeAt = sim.t + Math.max(0.12, 0.62 - L * 0.045) + rng() * 0.18; }
    if (sim.foeAt != null && sim.t >= sim.foeAt) end(false, 'El jungla rival castigó antes');
  };
  const cast = () => {
    if (sim.done || sim.state !== 'fight') return;
    if (sim.hp > sim.smite) { end(false, `Demasiado pronto: le quedaban ${Math.round(sim.hp)}`); return; }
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

const MAKE = { dodge, kite, lasthit, tower: towerGame, aim, smite, react };
export function createGame(id, { level = 1, rng = Math.random, stats = null } = {}) {
  return MAKE[id](level, rng, champKit(stats));
}
