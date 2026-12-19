// ¿Cuánto dominas un campeón? No lo dice el win rate (es solo una condición): lo dicen tus puntos de maestría
// frente a lo que cuesta ese campeón. Garen se maneja con pocos puntos; Aphelios pide muchísimos más.
import { S } from './core.js';

// puntos de maestría para darlo por dominado, según la dificultad de Riot (1-10)
export const NEED = [0, 15000, 25000, 40000, 60000, 80000, 105000, 135000, 170000, 210000, 250000];
// por si Data Dragon no trae la dificultad (campeones nuevos o caché antigua)
const KNOWN = { Garen: 3, Malphite: 2, Annie: 2, Ashe: 2, Warwick: 3, Ahri: 5, Lux: 5, Jinx: 6, Caitlyn: 6, Yasuo: 8, Yone: 8, Zed: 7, Riven: 8, Akali: 7, Aphelios: 9, Azir: 9, Kalista: 8, Sylas: 7, Thresh: 7, Lee: 8, Nidalee: 8, Elise: 9, Vayne: 8, Draven: 8, Kaisa: 7, Leblanc: 8, Fiora: 7, Camille: 7, Irelia: 7, Viego: 7, Graves: 6, Janna: 4, Soraka: 3, Sona: 4, Leona: 4, Nautilus: 3, Blitzcrank: 4, Lulu: 5, Nami: 5, Morgana: 2, Sett: 2, Mundo: 5, Sion: 4, Ornn: 5, Darius: 2, Nasus: 3, Volibear: 3, Amumu: 3, Jax: 5, Teemo: 6, Tristana: 4, Ezreal: 7, Twitch: 6, Miss: 5, Varus: 5, Jhin: 6, Lucian: 6, Sivir: 4, Ryze: 7, Orianna: 7, Viktor: 9, Syndra: 8, Katarina: 8, Talon: 7, Qiyana: 8, Rengar: 7, Khazix: 7, Shaco: 9, Gangplank: 9, Tryndamere: 4, Kayle: 6, Pantheon: 4, Taliyah: 7, Lissandra: 7, Vex: 5, Zoe: 8, Ekko: 8, Diana: 6, Heimerdinger: 5, Singed: 5, Yuumi: 2, Karma: 5, Braum: 5, Rakan: 5, Xayah: 6, Senna: 7, Lillia: 8, Bard: 9, Taric: 5, Rell: 5, Alistar: 7, Poppy: 6, Maokai: 3, Shen: 5, Gnar: 8, Kled: 7, Urgot: 6, Illaoi: 5, Quinn: 6 };

export function difficultyOf(key) {
  const c = S.champs && S.champs[key];
  if (!c) return 5;
  return c.diff > 0 ? c.diff : KNOWN[c.id] || 5;
}
export const needPoints = (key) => NEED[difficultyOf(key)];

export const STATES = ['Recién empezado', 'Aprendiendo', 'Lo manejas', 'Dominado'];
// ratio de puntos → nivel; con puntos de sobra, para decir «dominado» también tienes que rendir (win rate es una condición, no la medida)
export function proficiency(pi, key, games = []) {
  const mas = pi != null && S.profiles[pi] ? (S.profiles[pi].mastery || []).find((m) => m.championId === key) : null;
  const need = needPoints(key), diff = difficultyOf(key);
  const points = mas ? mas.points : Math.round(games.length * 600); // fuera de las maestrías guardadas: se estima por partidas
  const ratio = need ? points / need : 0;
  const recent = games.slice(0, 15), wr = recent.length ? recent.filter((g) => g.m.win).length / recent.length : NaN;
  let lv = ratio >= 1 ? 3 : ratio >= 0.4 ? 2 : ratio >= 0.1 ? 1 : 0;
  const weak = lv === 3 && recent.length >= 8 && wr < 0.45;
  if (weak) lv = 2;
  return { points, need, diff, ratio, lv, state: STATES[lv], wr, weak, est: !mas };
}
export const kpts = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10} k`.replace('.', ',') : String(n));
