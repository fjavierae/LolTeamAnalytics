// Wombo-combo como SISTEMA DE SINERGIAS, no como etiqueta que se suma: una combinación necesita a alguien que la PREPARE,
// a OTRO que la EJECUTE sobre eso y, para que decida la pelea, daño posterior. Tres campeones con daño en área no son un wombo.
// Es juicio de juego escrito a mano: se amplía o corrige aquí.
import { champ } from './core.js';
import { idKey } from './compsets.js';
import { functionsOf, strategyOf } from './champroles.js';

// cómo prepara cada uno: air = levanta o desplaza por el aire · hold = inmoviliza a varios sin levantar · group = los junta o encierra
// Auditado contra las descripciones oficiales de las habilidades (Data Dragon 16.23.1)
export const SETUP = {
  malphite: ['air'], monkeyking: ['air'], orianna: ['air', 'group'], alistar: ['air'], gragas: ['air'], rakan: ['air', 'hold'], ornn: ['air'], neeko: ['air', 'hold'],
  yone: ['air', 'group'], amumu: ['hold'], rell: ['air', 'group', 'hold'], sejuani: ['hold'], leona: ['hold'], seraphine: ['hold'], sona: ['hold'], fiddlesticks: ['hold'],
  kennen: ['hold'], jarvaniv: ['group'], diana: ['group'], zac: ['air'], galio: ['air', 'hold'], nami: ['air'], azir: ['air'], braum: ['air'], hecarim: ['hold'],
  lillia: ['hold'], lissandra: ['hold'], maokai: ['hold'], morgana: ['hold'], nautilus: ['air', 'hold'], nunu: ['air'], renata: ['hold'], sion: ['air', 'hold'],
  skarner: ['group', 'hold'], taliyah: ['air'], thresh: ['air'], vex: ['hold'], vi: ['air'], xayah: ['hold'], gnar: ['air', 'hold'], janna: ['air'], kalista: ['air'],
  leesin: ['air'], qiyana: ['hold'], varus: ['hold'], rammus: ['air'],
};
// cómo ejecuta cada uno: qué necesita que le preparen
export const PAYOFF = {
  yasuo: { needs: ['air'], what: 'encadena su definitiva sobre los levantados' },
  samira: { needs: ['air', 'hold'], what: 'entra sobre los inmovilizados y remata en área' },
  missfortune: { needs: ['hold', 'air', 'group'], what: 'canaliza su definitiva sobre quienes no pueden salir' },
  kennen: { needs: ['group', 'hold', 'air'], what: 'aplica su definitiva sobre el grupo junto' },
  fiddlesticks: { needs: ['group', 'hold'], what: 'cae con su definitiva sobre el grupo' },
  katarina: { needs: ['hold', 'group', 'air'], what: 'gira en medio sin que la corten' },
  orianna: { needs: ['group', 'hold'], what: 'coloca la onda sobre varios a la vez' },
  rumble: { needs: ['hold', 'group'], what: 'tiende su definitiva sobre los atrapados' },
  neeko: { needs: ['group'], what: 'salta con su definitiva sobre el grupo' },
  annie: { needs: ['group'], what: 'suelta a Tibbers y su área sobre el grupo' },
  brand: { needs: ['group', 'hold'], what: 'rebota su definitiva entre los agrupados' },
  nunu: { needs: ['group', 'hold', 'air'], what: 'canaliza su definitiva sobre quienes no pueden salir ni cortarle' },
};
// parejas especialmente buenas (sinergia directa)
export const DIRECT = [
  ['malphite', 'yasuo', 'Malphite inicia con su definitiva y Yasuo encadena la suya sobre los levantados'],
  ['amumu', 'missfortune', 'Amumu inmoviliza a varios y Miss Fortune canaliza su definitiva'],
  ['monkeyking', 'orianna', 'Wukong entra en el equipo rival y la bola de Orianna entra con él'],
  ['rell', 'kennen', 'Rell los agrupa y Kennen aprovecha la concentración con su definitiva'],
  ['malphite', 'missfortune', 'Malphite levanta al equipo y Miss Fortune descarga su definitiva'],
  ['jarvaniv', 'orianna', 'Jarvan los encierra con su definitiva y Orianna pone la onda dentro'],
  ['alistar', 'yasuo', 'El W+Q de Alistar levanta y abre la definitiva de Yasuo'],
  ['monkeyking', 'yasuo', 'Wukong levanta a varios con su definitiva y Yasuo encadena la suya'],
  ['monkeyking', 'missfortune', 'Wukong levanta al equipo y Miss Fortune descarga su definitiva'],
  ['ornn', 'yasuo', 'La definitiva de Ornn levanta a varios y abre la de Yasuo'],
  ['malphite', 'orianna', 'Malphite entra llevando la bola y Orianna suelta la onda en medio'],
  ['diana', 'orianna', 'Diana los atrae con su definitiva y Orianna pone la onda sobre el grupo'],
  ['jarvaniv', 'missfortune', 'Jarvan los encierra y Miss Fortune dispara dentro de la arena'],
  ['rell', 'orianna', 'Rell reúne con su definitiva y Orianna lanza la onda sobre el grupo'],
  ['rell', 'missfortune', 'Rell los junta y Miss Fortune aprovecha para canalizar'],
];
// cadenas de tres especialmente reconocibles: preparador, ejecutor y remate
export const TRIOS = [
  ['malphite', 'yasuo', 'orianna', 'Malphite inicia, Yasuo encadena llevando la bola y Orianna remata con la onda'],
  ['jarvaniv', 'orianna', 'missfortune', 'Jarvan encierra, Orianna suelta la onda y Miss Fortune canaliza dentro'],
  ['rell', 'kennen', 'missfortune', 'Rell agrupa, Kennen entra con su tormenta y Miss Fortune remata'],
];
// quienes llevan la definitiva de Orianna encima al entrar (la bola viaja con el que se lanza)
export const CARRIERS = new Set(['monkeyking', 'jarvaniv', 'malphite', 'hecarim', 'nocturne', 'zac', 'camille', 'yasuo', 'diana', 'rakan']);

const nm = (id) => champ(id).name;
// cadenas de combo de un equipo: { setup, payoff, direct, text }
export function comboChains(ids) {
  const team = ids.filter(Boolean).map((id) => ({ id, k: idKey(champ(id)) })), out = [];
  for (const a of team) for (const b of team) {
    if (a === b) continue;
    const d = DIRECT.find((x) => x[0] === a.k && x[1] === b.k);
    if (d) { out.push({ setup: a.id, payoff: b.id, direct: true, text: d[2] }); continue; }
    const s = SETUP[a.k], p = PAYOFF[b.k];
    if (!s || !p) continue;
    const carries = b.k === 'orianna' && CARRIERS.has(a.k);
    // un enemigo en el aire tampoco puede moverse: lo que pide inmovilizados también lo aprovecha
    if (!carries && !s.some((t) => p.needs.includes(t) || (t === 'air' && p.needs.includes('hold')))) continue;
    // sin potencial de combo en ninguno de los dos no se cuenta
    if (strategyOf(a.k).wombo < 0.25 && strategyOf(b.k).wombo < 0.25) continue;
    out.push({ setup: a.id, payoff: b.id, direct: false, text: carries ? `${nm(a.id)} entra llevando la bola y Orianna suelta la onda encima` : `${nm(a.id)} prepara y ${nm(b.id)} ${p.what}` });
  }
  const score = (c) => (c.direct ? 2 : 0) + strategyOf(idKey(champ(c.setup))).wombo + strategyOf(idKey(champ(c.payoff))).wombo;
  const seen = new Set();
  return out.sort((x, y) => score(y) - score(x)).filter((c) => { const key = [c.setup, c.payoff].sort().join(); if (seen.has(key)) return false; seen.add(key); return true; }).map((c) => ({ ...c, score: score(c) }));
}

// evaluación de la composición: ¿hay una cadena coherente y daño que la remate?
export function trioOf(ids) {
  const has = new Map(ids.filter(Boolean).map((id) => [idKey(champ(id)), id]));
  const t = TRIOS.find((x) => x.slice(0, 3).every((k) => has.has(k)));
  return t ? { ids: t.slice(0, 3).map((k) => has.get(k)), text: t[3] } : null;
}
export function womboOf(ids) {
  const chains = comboChains(ids), trio = trioOf(ids);
  if (trio) return { level: 'real', label: 'Wombo-combo de tres', chains, follow: [trio.ids[2]], trio };
  if (!chains.length) return { level: 'no', label: 'Sin wombo-combo', chains, follow: [] };
  const best = chains[0];
  const follow = ids.filter((id) => id && id !== best.setup && id !== best.payoff).filter((id) => { const f = functionsOf(idKey(champ(id))) || {}; return f.burst >= 1 || f.dps >= 1 || f.follow >= 1; });
  const strong = best.direct || best.score >= 1.5;
  if (strong && follow.length) return { level: 'real', label: 'Wombo-combo claro', chains, follow };
  return { level: 'possible', label: strong ? 'Combo sin remate claro' : 'Combo posible', chains, follow };
}

// ¿cuánto aporta ELEGIR este campeón a un combo con los que ya están? Devuelve { gain 0-1, text } para las sugerencias y los bans
export function comboGain(allies, id) {
  const team = allies.filter((x) => x && x !== id);
  if (!team.length || !id) return { gain: 0, text: '' };
  const trio = trioOf([...team, id]);
  if (trio && trio.ids.includes(id) && !trioOf(team)) return { gain: 1, direct: true, mate: trio.ids.find((x) => x !== id), text: `completa un combo de tres: ${trio.text}` };
  const mine = comboChains([...team, id]).filter((c) => c.setup === id || c.payoff === id);
  if (!mine.length) return { gain: 0, text: '' };
  const best = mine[0], mate = best.setup === id ? best.payoff : best.setup;
  let gain = best.direct ? 1 : best.score >= 1.5 ? 0.7 : 0.4;
  if (womboOf(team).level === 'real') gain *= 0.3; // ya teníais un combo claro: uno más aporta poco
  return { gain, direct: best.direct, mate, text: `${best.direct ? 'combo directo' : 'combo'} con ${nm(mate)}: ${best.text}` };
}
