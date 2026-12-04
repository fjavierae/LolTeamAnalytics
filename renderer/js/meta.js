// Meta profesional (datos de Leaguepedia): qué se juega, qué gana y qué arquetipos de composición dominan
import { S, ROLES, champ } from './core.js';
import { ENCHANTERS, DIVE_MARKSMEN, idKey } from './compsets.js';

const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');

export const ARCH = {
  pick: { name: 'Pick / Asesinos', desc: 'Buscan aislar y matar a un objetivo con burst y movilidad.',
    play: 'Dominad visión profunda y control de arbustos; castigad al que se separa. Tened peel y CC de reacción.',
    against: 'No os separéis solos ni facilitéis cazas: jugad agrupados, comprad control wards y llevad un jugador con CC o escudo para proteger al carry.' },
  engage: { name: 'Engage / Teamfight', desc: 'Dos o más tanques con CC en área para ganar peleas 5v5.',
    play: 'Forzad peleas por objetivos con todas las ultis y alinead el engage con un jugador que decida.',
    against: 'Evitad pelear en espacios cerrados; usad poke y waveclear para desgastarlos y no aceptéis peleas sin vuestras ultis.' },
  poke: { name: 'Poke / Asedio', desc: 'Magos y largo alcance que desgastan y tiran torres sin pelear.',
    play: 'Tomad ventaja con poke, asediad torres y no aceptéis peleas largas; elegid un engage barato para cerrar.',
    against: 'Necesitáis engage o sustain: no os quedéis a su alcance; forzad peleas rápidas y buscad flanqueos.' },
  protect: { name: 'Proteger al carry', desc: 'Un tirador con soporte enchanter y frontline que lo defiende.',
    play: 'Cuidad al carry: peel, visión y peleas al ritmo de su ult/escalado; el tirador decide el late.',
    against: 'Presionad pronto antes de que escale; id a por el carry con asesinos/engage de CC cuando se separe de su peel.' },
  balanced: { name: 'Equilibrada', desc: 'Mezcla estándar: frontline, daño mixto y un carry.',
    play: 'Jugad con las fortalezas de cada línea y adaptad el ritmo al oro del equipo.',
    against: 'Buscad su punto débil: ¿falta de CC, de engage o de daño mágico? Construid contra eso.' },
};

export function archetype(ids) {
  const t = { Tank: 0, Fighter: 0, Mage: 0, Assassin: 0, Marksman: 0, Support: 0 };
  ids.forEach((id) => { const tag = (champ(id).tags || [])[0]; if (tag in t) t[tag]++; });
  if (t.Assassin >= 2) return 'pick';
  if (t.Tank >= 2) return 'engage';
  if (t.Mage >= 2) return 'poke';
  // proteger al carry exige un tirador que no sea de entrada Y una enchanter de verdad
  const carry = ids.some((id) => { const c = champ(id); return (c.tags || [])[0] === 'Marksman' && !DIVE_MARKSMEN.has(idKey(c)); });
  if (carry && ids.some((id) => ENCHANTERS.has(idKey(champ(id)))) && t.Tank + t.Fighter >= 1) return 'protect';
  return 'balanced';
}

export function computeMeta(raw) {
  const byEn = {};
  Object.values(S.champs).forEach((c) => { byEn[norm(c.nameEn)] = c.key; byEn[norm(c.name)] = c.key; });
  const toId = (n) => byEn[norm(n)] || null;
  const games = raw.games || [];
  const G = games.length;
  const role = Object.fromEntries(ROLES.map((r) => [r, new Map()]));
  const bans = new Map();
  const bot = new Map(), mj = new Map(), arch = {};
  const leagues = {};
  let n = 0;
  for (const g of games) {
    const sides = [[g.p1, g.b1, g.w === 1], [g.p2, g.b2, g.w === 2]];
    const lg = (g.t || '').split(' ')[0]; leagues[lg] = (leagues[lg] || 0) + 1;
    for (const [picks, bs, win] of sides) {
      const ids = picks.map(toId);
      if (ids.length !== 5 || ids.some((x) => !x)) continue;
      n++;
      ids.forEach((id, i) => { const m = role[ROLES[i]]; const e = m.get(id) || { id, g: 0, w: 0 }; e.g++; if (win) e.w++; m.set(id, e); });
      const pair = (map, a, b) => { const k = `${a}|${b}`; const e = map.get(k) || { a, b, g: 0, w: 0 }; e.g++; if (win) e.w++; map.set(k, e); };
      pair(bot, ids[3], ids[4]); pair(mj, ids[1], ids[2]);
      const a = archetype(ids);
      const e = arch[a] || { key: a, g: 0, w: 0, comps: new Map() }; e.g++; if (win) e.w++;
      const ck = ids.join(','); e.comps.set(ck, (e.comps.get(ck) || 0) + 1); arch[a] = e;
      bs.map(toId).filter(Boolean).forEach((id) => bans.set(id, (bans.get(id) || 0) + 1));
    }
  }
  const games2 = n / 2 || 1; // partidas completas
  const byRole = {};
  ROLES.forEach((r) => {
    byRole[r] = [...role[r].values()].map((e) => ({ ...e, wr: e.w / e.g, pick: e.g / games2, ban: (bans.get(e.id) || 0) / games2, presence: (e.g + (bans.get(e.id) || 0)) / games2 })).sort((a, b) => b.presence - a.presence);
  });
  const pairs = (map) => [...map.values()].filter((p) => p.g >= 3).map((p) => ({ ...p, wr: p.w / p.g })).sort((a, b) => b.g - a.g).slice(0, 8);
  const archetypes = Object.values(arch).map((e) => ({ key: e.key, g: e.g, wr: e.w / e.g, usage: e.g / n, example: [...e.comps.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number) })).sort((a, b) => b.g - a.g);
  const topBans = [...bans.entries()].map(([id, c]) => ({ id, rate: c / games2 })).sort((a, b) => b.rate - a.rate).slice(0, 8);
  const dates = games.map((g) => g.d).filter(Boolean).sort();
  const patches = {}; games.forEach((g) => { if (g.p) patches[g.p] = (patches[g.p] || 0) + 1; });
  const patch = Object.entries(patches).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  return { G, games: Math.round(games2), sides: n, byRole, bot: pairs(bot), mj: pairs(mj), archetypes, topBans, leagues, patch, from: dates[0], to: dates[dates.length - 1], stale: !!raw.stale };
}
