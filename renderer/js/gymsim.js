// Minijuegos de entrenamiento: solo la simulación (sin pantalla), en unidades del juego sobre un campo de 1600 x 900.
// Cada partida es un objeto con step(dt), input(ev), done y result().
export const W = 1600, H = 900;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const lvl = (n) => clamp(Math.round(n) || 1, 1, 10);

export const GAMES = {
  smite: { name: 'Castigo', short: 'Roba el Heraldo y el Barón al jungla rival', skill: 'Jungla', unit: 'de 8 robados', keys: 'D o F: Castigo (1000 en el Heraldo, 1400 en el Barón)' },
};

function base(game, level, rng, extra) {
  return { game, level: lvl(level), rng, t: 0, done: false, flashCd: 0, mouse: { x: W / 2, y: H / 2 }, fx: [], ...extra };
}
const note = (sim, x, y, text, color = '#f0e6d2') => sim.fx.push({ x, y, text, color, t: 0.8 });
const tickCommon = (sim, dt) => { sim.t += dt; if (sim.flashCd > 0) sim.flashCd = Math.max(0, sim.flashCd - dt); for (const f of sim.fx) f.t -= dt; sim.fx = sim.fx.filter((f) => f.t > 0); };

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

const MAKE = { smite };
export function createGame(id, { level = 1, rng = Math.random, stats = null } = {}) {
  return MAKE[id](level, rng);
}
