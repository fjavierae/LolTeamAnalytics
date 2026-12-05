// LoLdle: adivinar un campeón. Lógica sin interfaz: reto diario (el mismo para toda la premade, sale de la fecha),
// comparación de atributos, historia sin nombres, estadísticas, rachas y texto para compartir.
import { LOLDLE } from './loldledata.js';

export const MODES = {
  classic: { name: 'Clásico', short: 'Compara sus datos', ask: 'Escribe un campeón: cada intento te dice en qué se parece al escondido.' },
  ability: { name: 'Habilidad', short: 'Un icono suelto', ask: '¿De quién es esta habilidad?' },
  splash: { name: 'Splash', short: 'Un trozo del arte', ask: '¿De quién es este arte? Cada fallo aleja un poco la imagen.' },
  lore: { name: 'Historia', short: 'Su biografía sin nombres', ask: '¿De quién es esta historia? Cada dos fallos aparece otra frase.' },
};
export const POOL = Object.keys(LOLDLE).map(Number).sort((a, b) => a - b);

const GENDER = { M: 'Masculino', F: 'Femenino', O: 'Otro' };
const POSITION = { T: 'Top', J: 'Jungla', M: 'Mid', B: 'ADC', U: 'Support' };
const RANGE = { C: 'Cuerpo a cuerpo', D: 'A distancia' };
export function attrs(key) {
  const a = LOLDLE[key];
  if (!a) return null;
  return { gender: [GENDER[a[0]]], pos: [...a[6]].map((p) => POSITION[p]), species: a[1].split('+'), res: [a[4]], range: [...a[5]].map((r) => RANGE[r]), region: [a[2]], year: a[3] };
}
export const COLUMNS = [['gender', 'Género'], ['pos', 'Posición'], ['species', 'Especie'], ['res', 'Recurso'], ['range', 'Alcance'], ['region', 'Región'], ['year', 'Año']];

// ok = idéntico, part = comparten algo, no = nada. En el año, dir dice si el escondido es posterior (1) o anterior (-1)
export function compare(guess, target) {
  const g = attrs(guess), t = attrs(target);
  return COLUMNS.map(([k]) => {
    if (k === 'year') return { k, text: String(g.year), state: g.year === t.year ? 'ok' : 'no', dir: Math.sign(t.year - g.year) };
    const shared = g[k].filter((v) => t[k].includes(v)).length;
    const state = shared === g[k].length && shared === t[k].length ? 'ok' : shared ? 'part' : 'no';
    return { k, text: g[k].join(', '), state };
  });
}

// ---------- azar reproducible ----------
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rngOf(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function dayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export const dayNumber = (key) => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
// cada modo recorre todos los campeones en un orden barajado antes de repetir ninguno
export function dailyTarget(mode, day, pool = POOL) {
  const n = dayNumber(day), cycle = Math.floor(n / pool.length), list = [...pool], rnd = rngOf(hash(`${mode}:${cycle}`));
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list[((n % pool.length) + pool.length) % pool.length];
}

// ---------- pistas ----------
export const abilityIndex = (seed) => hash(`ab:${seed}`) % 5; // 0 pasiva, 1-4 QWER
export const splashFocus = (seed) => { const r = rngOf(hash(`sp:${seed}`)); return { x: 25 + Math.round(r() * 50), y: 15 + Math.round(r() * 50) }; };
export const splashZoom = (fails) => Math.max(1.3, 7 * 0.86 ** fails);

const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// quita del texto el nombre del campeón (en los dos idiomas), su título y las partes largas del nombre
export function redact(text, names) {
  const words = new Set();
  for (const n of names.filter(Boolean)) {
    words.add(n);
    for (const part of n.split(/[\s'’.-]+/)) if (part.length >= 4 && /^\p{Lu}/u.test(part)) words.add(part);
  }
  let out = String(text || '');
  for (const w of [...words].sort((a, b) => b.length - a.length)) out = out.replace(new RegExp(`(?<![\\p{L}])${reEsc(w).replace(/['’]/g, "['’]?")}(?![\\p{L}])`, 'giu'), '█████');
  return out.replace(/█████(?:[\s'’]*█████)+/g, '█████');
}
export const sentences = (text) => String(text || '').split(/(?<=[.!?…])\s+/).filter((s) => s.trim().length > 1);
export const loreShown = (total, fails) => Math.min(total, 1 + Math.floor(fails / 2));

// ---------- partidas guardadas, rachas y compartir ----------
const KEY = 'lta_loldle_v1';
const empty = () => ({ daily: {}, free: {} });
export function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && d.daily) return { daily: d.daily, free: d.free || {} }; } catch { /* datos ilegibles */ }
  return empty();
}
export function store(d) {
  const keys = Object.keys(d.daily).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 1600))) delete d.daily[k];
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin guardar */ }
}
export function newGame(target) { return { t: target, g: [], won: false, gave: false }; }
export function guess(game, key) {
  if (game.won || game.gave || game.g.includes(key) || !LOLDLE[key]) return false;
  game.g.push(key);
  if (key === game.t) game.won = true;
  return true;
}
export const failsOf = (game) => game.g.length - (game.won ? 1 : 0);

// racha: días seguidos resueltos hasta hoy (si hoy está sin jugar, la de ayer sigue viva)
export function stats(daily, mode, today) {
  const mine = Object.entries(daily).filter(([k]) => k.endsWith(`|${mode}`)).map(([k, g]) => [dayNumber(k.split('|')[0]), g]);
  const won = new Set(mine.filter(([, g]) => g.won).map(([n]) => n)), done = mine.filter(([, g]) => g.won || g.gave);
  const t = dayNumber(today), lostToday = mine.some(([n, g]) => n === t && g.gave);
  let streak = 0;
  for (let n = won.has(t) ? t : lostToday ? NaN : t - 1; won.has(n); n--) streak++;
  let best = 0, run = 0, prev = null;
  for (const n of [...won].sort((a, b) => a - b)) { run = prev === n - 1 ? run + 1 : 1; best = Math.max(best, run); prev = n; }
  const wins = mine.filter(([, g]) => g.won);
  return { played: done.length, won: wins.length, streak, best, avg: wins.length ? wins.reduce((s, [, g]) => s + g.g.length, 0) / wins.length : 0 };
}

// texto para pegar en Discord: sin nombres, para no destripar el reto a los demás
const SQUARE = { ok: '🟩', part: '🟧', no: '🟥' };
export function shareText({ mode, day, game, player }) {
  const [y, m, d] = day.split('-'), tries = game.won ? `${game.g.length} ${game.g.length === 1 ? 'intento' : 'intentos'}` : 'rendición';
  const rows = mode === 'classic' ? game.g.slice(-8).map((k) => compare(k, game.t).map((c) => SQUARE[c.state]).join('')) : [game.g.slice(-20).map((k) => (k === game.t ? '🟩' : '🟥')).join('')];
  const more = mode === 'classic' && game.g.length > 8 ? [`(+${game.g.length - 8} antes)`] : [];
  return [`LoLdle de la premade · ${d}/${m}/${y} · ${MODES[mode].name}`, `${player}: ${tries}`, ...more, ...rows].filter(Boolean).join('\n');
}
