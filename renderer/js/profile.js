// Perfil dentro del equipo: cada uno se compara con su rival de línea (así el puesto no falsea nada)
// y después se mira en qué destaca y en qué flojea frente a sus compañeros.
import { S, ROLES } from './core.js';

export const TRAITS = [
  { id: 'kp', label: 'Presencia', down: 'llegar a las peleas', get: (p) => p.kp },
  { id: 'dmg', label: 'Daño', down: 'hacer daño en las peleas', get: (p) => p.dsh },
  { id: 'eco', label: 'Economía', down: 'sacar oro', get: (p) => p.gold },
  { id: 'live', label: 'Aguante', down: 'morir menos', get: (p) => p.d, inv: true },
  { id: 'vis', label: 'Visión', down: 'dar visión', get: (p) => p.vis },
  { id: 'obj', label: 'Objetivos', down: 'pegar a torres y objetivos', get: (p) => p.obj },
];
// el título sale del puesto y de en qué destacas: [título, por qué]
export const TITLES = {
  TOP: {
    kp: ['El Heraldo de guerra', 'Dejas tu línea para aparecer donde se pelea: tu equipo juega con uno más antes que el rival.'],
    dmg: ['El Verdugo de la grieta', 'Desde arriba pegas como un carry: cuando entras de lado, alguien no sale vivo.'],
    eco: ['El Señor feudal', 'Haces de tu línea tu reino y llegas al medio juego más rico que quien tienes enfrente.'],
    live: ['La Muralla', 'Cuesta un mundo tirarte: aguantas tu lado solo y el equipo puede jugar en el otro.'],
    vis: ['El Vigía del norte', 'Desde tu rincón del mapa lo ves venir todo: a tu equipo no le pillan por arriba.'],
    obj: ['El Rompemurallas', 'Las torres se te caen: con la línea empujada obligas al rival a venir a por ti.'],
  },
  JUNGLE: {
    kp: ['La Sombra omnipresente', 'Hay pelea y estás: ninguna línea de tu equipo juega sola.'],
    dmg: ['El Depredador', 'No solo preparas la jugada, la terminas: tus entradas se llevan vidas.'],
    eco: ['El Rey de los campamentos', 'Tu jungla queda limpia y llegas a los objetivos con más nivel y más oro.'],
    live: ['El Fantasma', 'Entras, haces lo tuyo y sales: el rival casi nunca consigue cazarte.'],
    vis: ['El Ojo que todo lo ve', 'Sabes dónde está el jungla rival antes que nadie y el equipo lo nota.'],
    obj: ['El Cazadragones', 'Dragones, barón y torres: conviertes el mapa en ventaja.'],
  },
  MIDDLE: {
    kp: ['El Corazón del equipo', 'Todo pasa por tu línea: sales de ella y la partida se mueve contigo.'],
    dmg: ['El Archimago', 'El centro es tuyo y el daño también: tus combos deciden las peleas.'],
    eco: ['El Acaparador', 'No se te escapa un súbdito: sales de la línea con los objetos antes que tu rival.'],
    live: ['El Intocable', 'Juegas el centro sin regalarlo: te buscan y no te encuentran.'],
    vis: ['El Estratega', 'Iluminas los dos lados del mapa y eliges dónde se pelea.'],
    obj: ['El Asediador', 'Cada respiro de tu línea acaba en daño a torre o a monstruo.'],
  },
  BOTTOM: {
    kp: ['El Pistolero inquieto', 'No esperas a que la pelea venga: vas a ella y eso un tirador no suele hacerlo.'],
    dmg: ['La Máquina de matar', 'El daño de tu equipo eres tú: si sigues en pie, la pelea se gana.'],
    eco: ['El Magnate', 'Oro, objetos y más oro: eres la inversión que más renta del equipo.'],
    live: ['El Superviviente', 'Mueres menos que tu rival, y un tirador vivo vale por dos.'],
    vis: ['El Francotirador paciente', 'Miras antes de avanzar: casi nunca entras a ciegas.'],
    obj: ['El Demoledor', 'Con ventana libre, la torre desaparece: cierras las partidas.'],
  },
  UTILITY: {
    kp: ['El Ángel de la guarda', 'Donde hay un compañero en apuros estás tú.'],
    dmg: ['El Apoyo que muerde', 'Pegas más de lo que se le pide a un apoyo: tu línea se gana sola.'],
    eco: ['El Apoyo de lujo', 'Sacas oro sin tener súbditos: llegas con objetos que el rival aún no tiene.'],
    live: ['El Escudo eterno', 'Proteges sin caer: tu tirador te tiene siempre al lado.'],
    vis: ['El Faro de la grieta', 'Donde tú pasas se enciende el mapa: los objetivos se juegan con luz.'],
    obj: ['El Capitán de asedio', 'Empujas al equipo hacia las torres y los monstruos en cuanto se puede.'],
  },
};
// apodo por tu segundo punto fuerte (solo si también estás por encima de la media del equipo)
export const EPITHETS = { kp: 'siempre presente', dmg: 'de pegada brutal', eco: 'de bolsillos llenos', live: 'duro de matar', vis: 'con ojos en la nuca', obj: 'azote de torres' };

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
    const [best, second] = order, role = S.profiles[pi].role, [title, why] = TITLES[role][TRAITS[best].id];
    out[pi] = { values: r, score, best, worst: order[order.length - 1], title, why, epithet: score[second] > 0 ? EPITHETS[TRAITS[second].id] : '' };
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
