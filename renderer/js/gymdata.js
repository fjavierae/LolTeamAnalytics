// Marcas de entrenamiento: guardado local, ranking entre el grupo (con códigos para compartir) y rutina recomendada
// a partir de las partidas de cada uno.
import { GAMES, lvl } from './gymsim.js';

const KEY = 'lta_gym_v1', PREFIX = 'PAGYM1:';
const empty = () => ({ runs: [], friends: {} });
export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && Array.isArray(d.runs)) { // las marcas de minijuegos que ya no existen se descartan
      const friends = {};
      for (const [n, marks] of Object.entries(d.friends || {})) friends[n] = Object.fromEntries(Object.entries(marks || {}).filter(([g]) => GAMES[g]));
      return { runs: d.runs.filter((r) => GAMES[r.g]), friends };
    }
  } catch { /* datos ilegibles */ }
  return empty();
}
const store = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin guardar */ } };

// ¿a es mejor marca que b? Primero el nivel superado, luego los niveles no superados, luego la puntuación
export function better(game, a, b) {
  if (!b) return true;
  if (!!a.pass !== !!b.pass) return !!a.pass;
  if (a.lv !== b.lv) return a.lv > b.lv;
  return GAMES[game].lower ? a.score < b.score : a.score > b.score;
}
export function bestOf(runs, game, player) {
  return runs.filter((r) => r.g === game && r.p === player).reduce((b, r) => (better(game, r, b) ? r : b), null);
}
export function addRun(run) {
  const d = load(), prev = bestOf(d.runs, run.g, run.p);
  d.runs.push(run);
  if (d.runs.length > 600) { // se conserva siempre la mejor marca de cada uno
    const keep = new Set(); for (const r of d.runs) { const b = bestOf(d.runs, r.g, r.p); if (b) keep.add(b); }
    const cut = d.runs.length - 600; let n = 0; d.runs = d.runs.filter((r) => keep.has(r) || n++ >= cut);
  }
  store(d);
  return { record: better(run.g, run, prev), prev };
}
// nivel propuesto: uno más que el más alto superado
export function nextLevel(runs, game, player) {
  if (GAMES[game].flat) return 1;
  const done = runs.filter((r) => r.g === game && r.p === player && r.pass).map((r) => r.lv);
  return done.length ? lvl(Math.max(...done) + 1) : 3;
}

export function ranking(d, game) {
  const best = {};
  for (const r of d.runs) if (r.g === game && better(game, r, best[r.p])) best[r.p] = r;
  for (const [name, marks] of Object.entries(d.friends)) { const m = marks[game]; if (m && better(game, m, best[name])) best[name] = { ...m, p: name, shared: true }; }
  return Object.values(best).sort((a, b) => (better(game, a, b) ? -1 : 1));
}

// código para pasar las marcas por Discord: nombre y mejor marca de cada juego
export function shareCode(player) {
  const d = load(), b = {};
  for (const g of Object.keys(GAMES)) { const r = bestOf(d.runs, g, player); if (r) b[g] = [r.lv, r.score, r.pass ? 1 : 0]; }
  return Object.keys(b).length ? PREFIX + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ n: player, b })))) : '';
}
export function importCode(text, self) {
  const m = String(text || '').match(/PAGYM1:([A-Za-z0-9+/=]{8,4000})/);
  if (!m) return { ok: false, message: 'No veo ningún código de marcas ahí.' };
  let j;
  try { j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)))); } catch { return { ok: false, message: 'El código está cortado o dañado.' }; }
  const name = String((j && j.n) || '').slice(0, 30).trim(), marks = {};
  for (const [g, v] of Object.entries((j && j.b) || {})) {
    if (!GAMES[g] || !Array.isArray(v)) continue;
    const score = Math.round(+v[1]);
    if (Number.isFinite(score) && score >= 0 && score < 100000) marks[g] = { lv: lvl(+v[0]), score, pass: !!v[2] };
  }
  if (!name || !Object.keys(marks).length) return { ok: false, message: 'El código no trae marcas válidas.' };
  if (name === self) return { ok: false, message: 'Ese código es el tuyo.' };
  const d = load(); d.friends[name] = marks; store(d);
  return { ok: true, name };
}

// qué entrenar según las partidas: p = { role, csm, deaths, g }
const CSM = { TOP: 7, JUNGLE: 5.6, MIDDLE: 7.3, BOTTOM: 8 };
export function routine(p) {
  const out = [], add = (g, why) => { if (!out.some((x) => x.g === g)) out.push({ g, why }); };
  const has = p && p.g >= 5;
  if (has && CSM[p.role] && p.csm < CSM[p.role] * 0.92) add('lasthit', `farmeas ${p.csm.toFixed(1)} súbditos/min y en tu línea la referencia es ${CSM[p.role]}`);
  const role = p && p.role;
  if (role === 'JUNGLE') add('smite', 'juegas jungla: los objetivos se deciden aquí');
  if (role === 'BOTTOM') add('kite', 'juegas ADC: pegar sin dejar de moverte es tu trabajo');
  if (role === 'MIDDLE' || role === 'TOP') { add('lasthit', 'tu línea vive del farmeo'); add('tower', 'cuando te empujan, el farmeo bajo torre marca la diferencia'); }
  add('kite', 'moverte y pegar a la vez sirve en cualquier posición');
  add('lasthit', 'el farmeo es la base en cualquier posición');
  add('tower', 'farmear bajo torre cuando te empujan');
  return out.slice(0, 3);
}
