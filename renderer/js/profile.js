// Perfil dentro del equipo: cada uno se compara con su rival de línea (así el puesto no falsea nada)
// y después se mira en qué destaca y en qué flojea frente a sus compañeros.
import { S, ROLES } from './core.js';

export const TRAITS = [
  { id: 'kp', label: 'Presencia', name: 'El que está en todas', up: 'Apareces en más peleas que tus compañeros: tu equipo juega mejor cuando tú inicias el movimiento.', down: 'llegar a las peleas', get: (p) => p.kp },
  { id: 'dmg', label: 'Daño', name: 'El carry de daño', up: 'Eres quien más pesa en el daño: en las peleas tu trabajo es seguir vivo y seguir pegando.', down: 'hacer daño en las peleas', get: (p) => p.dsh },
  { id: 'eco', label: 'Economía', name: 'El que se hace fuerte', up: 'Sacas más oro que nadie frente a tu rival: el equipo puede contar contigo para el medio juego.', down: 'sacar oro', get: (p) => p.gold },
  { id: 'live', label: 'Aguante', name: 'El ancla', up: 'Regalas menos que nadie: eres quien sostiene la partida cuando las cosas se tuercen.', down: 'morir menos', get: (p) => p.d, inv: true },
  { id: 'vis', label: 'Visión', name: 'Los ojos del equipo', up: 'Nadie mira el mapa como tú: eres quien debe mandar en los objetivos.', down: 'dar visión', get: (p) => p.vis },
  { id: 'obj', label: 'Objetivos', name: 'El de los objetivos', up: 'Pegas a torres y monstruos más que nadie: convierte cada pelea ganada en algo del mapa.', down: 'pegar a torres y objetivos', get: (p) => p.obj },
];
// lo que el equipo pide a cada puesto
export const DUTY = {
  TOP: 'Aguanta tu lado, gasta bien el teletransporte y entra en la pelea por donde molestes.',
  JUNGLE: 'Marca el ritmo: decide qué objetivo toca y avisa antes de ir.',
  MIDDLE: 'Limpia tu oleada y llega el primero a ayudar a los lados.',
  BOTTOM: 'No mueras antes de pegar: tu daño gana las peleas largas.',
  UTILITY: 'Pon la visión antes de cada objetivo y protege o inicia según la composición.',
};
export const MIN_GAMES = 5;

// cuánto saca cada uno a su rival de línea en cada rasgo (1 = igual que él)
function ratios(pi) {
  const sum = TRAITS.map(() => [0, 0]);
  let n = 0;
  for (const m of S.matches) {
    const x = m.members && m.members.find((y) => y.pi === pi);
    if (!x || !x.opp) continue;
    n++;
    TRAITS.forEach((t, i) => { sum[i][0] += t.get(x.p) || 0; sum[i][1] += t.get(x.opp) || 0; });
  }
  if (n < MIN_GAMES) return null;
  return TRAITS.map((t, i) => {
    const [own, riv] = sum[i], [a, b] = t.inv ? [riv, own] : [own, riv];
    return b > 0 ? Math.min(2, a / b) : 1;
  });
}

// para todo el equipo: { pi: { values, score, best, worst } }; score = tu ratio menos la media de los cinco
export function teamProfiles() {
  const list = S.profiles.map((p, pi) => ({ pi, r: p && ROLES.includes(p.role) ? ratios(pi) : null })).filter((e) => e.r);
  if (list.length < 2) return {};
  const mean = TRAITS.map((_, i) => list.reduce((s, e) => s + e.r[i], 0) / list.length);
  const out = {};
  for (const { pi, r } of list) {
    const score = r.map((v, i) => v - mean[i]);
    const order = score.map((_, i) => i).sort((a, b) => score[b] - score[a]);
    out[pi] = { values: r, score, best: order[0], worst: order[order.length - 1] };
  }
  return out;
}

// números propios: victorias, KDA y participación sobre todas sus partidas
export function playerStats(pi) {
  const s = { g: 0, w: 0, k: 0, d: 0, a: 0, kp: 0, champs: new Map() };
  for (const m of S.matches) {
    const x = m.members && m.members.find((y) => y.pi === pi);
    if (!x) continue;
    s.g++; if (m.win) s.w++;
    s.k += x.p.k; s.d += x.p.d; s.a += x.p.a; s.kp += x.p.kp || 0;
    const c = s.champs.get(x.p.championId) || { id: x.p.championId, g: 0, w: 0 };
    c.g++; if (m.win) c.w++; s.champs.set(c.id, c);
  }
  return { all: [...s.champs.values()], g: s.g, wr: s.g ? s.w / s.g : NaN, kda: s.g ? (s.k + s.a) / Math.max(1, s.d) : NaN, kp: s.g ? s.kp / s.g : NaN, top: [...s.champs.values()].sort((a, b) => b.g - a.g).slice(0, 3) };
}
