// Evaluador único de drafts: lo usan el duelo contra la IA (picks, bans, pistas y revisión), el draft en vivo y «Sugerir draft».
// Un pick no vale por sí solo: vale lo que MEJORA el equipo (estructura, sinergias, respuesta a las amenazas rivales, condición de
// victoria y riesgos), más su fuerza individual y, cuando hay dato, su duelo de línea. Todo es determinista.
// Las puntuaciones son una VALORACIÓN ESTRATÉGICA en puntos propios, no una probabilidad de ganar: salen de reglas de juego escritas
// a mano sobre datos de funciones y mecánicas, más las cifras de solo queue.
import { S, ROLES, champ } from './core.js';
import { traits, planFit, styleOf, advantage, planName, PLAN_KEYS } from './plans.js';
import { comboChains, trioOf, SETUP } from './wombo.js';
import { compProfile, profOf } from './comp.js';
import { botSynergy } from './botsyn.js';
import { canPlay, hasRoomFor, roleCounts } from './roomfit.js';
import { ogLaneList, ogLane, ogMeta } from './opggdata.js';
import { MECH } from './champmech.js';
import { idKey } from './compsets.js';

const nm = (id) => champ(id).name;
const key = (id) => idKey(champ(id));
const mech = (id, k) => MECH[k].has(key(id));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const names = (ids) => ids.map(nm).join(' y ');

// ---------- qué se juega en cada línea ----------
export const soloQ = () => ogLaneList('BOTTOM').length > 0;
// fuerza de un campeón en su línea en solo queue: victorias, cuánto se juega y su tier
export function power(e) { return 4 * (e.sm - 0.5) + 0.06 * Math.min(1, (e.pick || 0) / 0.1) + 0.025 * (3 - Math.min(5, e.tier || 3)); }
let ixModel = null, ixOg = null, ix = null, ixChamps = null;
export function lanes() {
  const og = (S.og && S.og.data) || null;
  if (ix && ixModel === S.PM && ixOg === og && ixChamps === S.champs) return ix;
  let per;
  if (soloQ()) {
    per = ROLES.map((r) => ogLaneList(r).map((e) => ({ id: e.id, g: e.play, sm: (e.wr * e.play + 0.5 * 3000) / (e.play + 3000), pick: e.pick, tier: e.tier })).filter((e) => S.champs[e.id]));
    per.forEach((l) => l.sort((a, b) => power(b) - power(a)));
  } else {
    per = ROLES.map(() => []);
    if (S.PM) S.PM.st.cr.forEach((o, k) => { const [r, id] = k.split(':'); if (o.g >= 3 && S.champs[+id]) per[+r].push({ id: +id, g: o.g, sm: (o.w + 20 * 0.5) / (o.g + 20) }); });
    per.forEach((l) => l.sort((a, b) => b.sm - a.sm));
  }
  ix = per; ixModel = S.PM; ixOg = og; ixChamps = S.champs;
  return ix;
}
export const laneEntry = (id, r) => lanes()[r].find((e) => e.id === id) || null;
const strength = (id, r) => { const e = laneEntry(id, r); if (!e) return -0.35; return soloQ() ? 5 * power(e) : 8 * (e.sm - 0.5); };

// funciones que definen cada estilo
const CORE = { engage: ['engage', 'follow'], poke: ['poke'], protect: ['peel'], pick: ['pick', 'burst'], dive: ['dive', 'burst'], split: ['split'] };

// ---------- lo que necesita un equipo ----------
const lv = (id, k) => (k === 'poke' ? Math.max(traits(id).lv('poke'), traits(id).lv('siege')) : traits(id).lv(k));
const total = (ids, k) => ids.reduce((s, id) => s + lv(id, k), 0);
const NEEDS = [
  ['front', 'frontline', 1.3, 1.5], ['dps', 'daño sostenido', 1.5, 1.5], ['engage', 'engage', 1.1, 1], ['follow', 'follow-up', 0.5, 1.5],
  ['peel', 'peel', 0.7, 1], ['burst', 'daño explosivo', 0.4, 1], ['disengage', 'disengage', 0.35, 1], ['poke', 'poke o asedio', 0.3, 1],
];
// el peso de cada necesidad depende del plan: no hay pesos iguales para todas las composiciones
const PLAN_W = {
  engage: { engage: 1.5, follow: 2, front: 1.2 }, poke: { poke: 4.5, disengage: 2.2, engage: 0.35, front: 0.7 }, protect: { peel: 2.3, dps: 1.3, burst: 0.4 },
  pick: { burst: 2.5, engage: 0.8, follow: 1.2 }, dive: { follow: 1.8, burst: 2, engage: 1.2, peel: 0.5 }, split: { disengage: 2.4, engage: 0.5, follow: 0.6 },
};
function structure(ids, plan) {
  const W = PLAN_W[plan] || {};
  return NEEDS.reduce((s, [k, , w, need]) => s + w * (W[k] || 1) * Math.min(1, total(ids, k) / need), 0);
}

// ---------- amenazas del rival y con qué se responden ----------
const immobileCarry = (id) => traits(id).carry && traits(id).lv('dive') < 0.5;
const THREATS = [
  // [clave, nombre, peso, intensidad en el rival, referencia, respuesta de un campeón nuestro, cuánta respuesta hace falta, tipo de counter]
  ['dive', 'el acceso rival a la retaguardia', 1.7, (id) => lv(id, 'dive'), 2, (id) => lv(id, 'peel') + lv(id, 'disengage') + 0.4 * lv(id, 'front') + (mech(id, 'allySave') ? 0.8 : 0), 2.5, 'composición'],
  ['poke', 'el poke y asedio rival', 1.5, (id) => lv(id, 'poke'), 2.5, (id) => 1.1 * lv(id, 'engage') + 0.8 * lv(id, 'dive') + 0.6 * lv(id, 'sustain') + 0.4 * lv(id, 'disengage'), 2.5, 'composición'],
  ['front', 'la frontline rival', 1.6, (id) => lv(id, 'front'), 2.2, (id) => 0.5 * lv(id, 'dps') + (mech(id, 'antiTank') ? 1 : 0) + (mech(id, 'shredArmor') || mech(id, 'shredMr') ? 0.6 : 0), 3.5, 'composición'],
  ['engage', 'el engage rival', 1.2, (id) => lv(id, 'engage'), 2, (id) => lv(id, 'disengage') + 0.7 * lv(id, 'peel') + 0.4 * lv(id, 'zone') + 0.3 * lv(id, 'follow'), 2.5, 'condición de victoria'],
  ['split', 'el split push rival', 0.9, (id) => lv(id, 'split'), 1.2, (id) => lv(id, 'split') + (mech(id, 'globalMove') ? 0.8 : 0) + 0.35 * lv(id, 'engage') + 0.4 * lv(id, 'zone'), 1.6, 'condición de victoria'],
  ['pick', 'los pillajes rivales', 1, (id) => lv(id, 'pick'), 2, (id) => 0.5 * lv(id, 'front') + lv(id, 'peel') + 0.4 * lv(id, 'utility') + (mech(id, 'allySave') ? 0.7 : 0), 2.5, 'condición de victoria'],
  ['backline', 'la retaguardia inmóvil rival', 1.2, (id) => (immobileCarry(id) ? 1 : lv(id, 'dive') < 0.5 && lv(id, 'front') < 0.5 && lv(id, 'poke') >= 0.5 ? 0.5 : 0), 1.5, (id) => lv(id, 'dive') + 0.8 * lv(id, 'pick') + 0.6 * lv(id, 'engage') + (mech(id, 'globalHit') ? 0.3 : 0), 2.2, 'condición de victoria'],
];
export function threatsOf(ids, foeIds) {
  return THREATS.map(([k, label, w, level, ref, answer, need, kind]) => {
    const l = Math.min(1, foeIds.reduce((s, id) => s + level(id), 0) / ref);
    const who = ids.map((id) => ({ id, v: answer(id) })).filter((x) => x.v >= 0.5).sort((a, b) => b.v - a.v);
    // cada respuesta añade algo, cada vez menos: tener una no hace inútil la segunda
    const answered = 1 - Math.exp(-1.6 * ids.reduce((s, id) => s + answer(id), 0) / need);
    return { key: k, label, kind, w, level: l, answered, who: who.map((x) => x.id), from: foeIds.filter((id) => level(id) >= 0.5) };
  }).filter((t) => t.level > 0);
}

// ---------- sinergias concretas ----------
const immobilizes = (id) => !!SETUP[key(id)];
const guardQ = (id) => (traits(id).enchanter ? 1 : lv(id, 'peel') >= 1 ? 0.65 : lv(id, 'peel') >= 0.5 ? 0.3 : 0);
// reparto del daño pesando por línea: lo que haga el support cuenta mucho menos que lo del carry o el mid
const DMG_ROLE = [1, 0.85, 1.1, 1.2, 0.35];
function damageShare(team) {
  let ad = 0, sum = 0;
  team.forEach((id, r) => { if (!id) return; const p = profOf(id), w = DMG_ROLE[r] * Math.max(1, p.d); ad += p.ad * w; sum += w; });
  return sum ? ad / sum : 0.5;
}
const isAD = (id) => profOf(id).ad >= 0.6, isAP = (id) => profOf(id).ap >= 0.6;
export function synergiesOf(team) {
  const ids = team.filter(Boolean), out = [];
  const add = (v, type, a, b, text) => out.push({ v, type, ids: [a, b], text });
  comboChains(ids).slice(0, 6).forEach((c) => add(c.direct ? 1 : c.score >= 1.5 ? 0.65 : 0.3, 'combo', c.setup, c.payoff, c.text));
  const trio = trioOf(ids);
  if (trio) out.push({ v: 0.5, type: 'combo de tres', ids: trio.ids, text: trio.text });
  for (const a of ids) {
    const others = ids.filter((x) => x !== a);
    if (mech(a, 'usesLockdown')) { const s = others.filter(immobilizes); if (s.length) add(0.8, 'seguimiento', s[0], a, `${nm(a)} acumula plasma con las inmovilizaciones de ${names(s.slice(0, 2))} y puede entrar con su definitiva sobre el marcado`); }
    if (mech(a, 'globalSave') || mech(a, 'allySave')) {
      const t = others.find((x) => lv(x, 'dive') >= 1 || lv(x, 'split') >= 1 || immobileCarry(x));
      if (t) add(mech(a, 'globalSave') ? 0.65 : 0.45, 'protección', a, t, `${nm(a)} puede salvar a ${nm(t)} ${mech(a, 'globalSave') ? 'desde cualquier punto del mapa' : 'en el momento clave'}`);
    }
    if (mech(a, 'globalMove')) {
      const s = others.find((x) => lv(x, 'split') >= 1), p = others.find((x) => mech(x, 'globalMove') || lv(x, 'pick') >= 1);
      if (s) add(0.5, 'mapa', a, s, `${nm(s)} presiona una línea y ${nm(a)} puede aparecer allí o en la pelea del otro lado`);
      else if (p) add(0.45, 'mapa', a, p, `presión global: ${nm(a)} se suma a lo que atrape ${nm(p)} lejos de su zona`);
    }
    const sa = mech(a, 'shredArmor'), sm = mech(a, 'shredMr');
    if (sa || sm) { const t = others.find((x) => lv(x, 'dps') >= 0.5 && ((sa && isAD(x)) || (sm && isAP(x)))); if (t) add(0.4, 'rompe tanques', a, t, `${nm(a)} reduce ${sa && sm ? 'armadura y resistencia mágica' : sa ? 'armadura' : 'resistencia mágica'} y ${nm(t)} lo aprovecha con su daño sostenido`); }
    // un carry inmóvil agradece protección de verdad: cuenta quién protege mejor y, algo menos, un segundo protector
    if (immobileCarry(a)) others.map((x) => ({ x, q: guardQ(x) })).filter((g) => g.q > 0).sort((p, q) => q.q - p.q).slice(0, 2)
      .forEach((g, i) => add(g.q * (i ? 0.45 : 0.9), 'peel', g.x, a, `${nm(g.x)} protege a ${nm(a)} para que pegue sin parar`));
  }
  const pokers = ids.filter((x) => traits(x).lv('poke') >= 1);
  if (pokers.length >= 2) add(0.5, 'desgaste', pokers[0], pokers[1], `${names(pokers.slice(0, 2))} desgastan juntos antes de que empiece la pelea`);
  if (team[3] && team[4]) { const b = botSynergy(team[3], team[4]); if (b.v > 0.3) add(0.3 * Math.min(2, b.v), 'línea de bot', team[3], team[4], `${nm(team[3])} y ${nm(team[4])}: ${b.why}`); }
  // una por pareja y tipo. Un segundo preparador para el mismo ejecutor aporta poco: ese combo ya lo teníais
  const seen = new Set(), fed = new Set();
  return out.sort((x, y) => y.v - x.v).filter((s) => { const k = [...s.ids].sort().join() + s.type; if (seen.has(k)) return false; seen.add(k); return true; })
    .map((s) => { if (s.type !== 'combo') return s; const again = fed.has(s.ids[1]); fed.add(s.ids[1]); return again ? { ...s, v: s.v * 0.3 } : s; }).sort((x, y) => y.v - x.v);
}
const DIMINISH = [1, 0.8, 0.6, 0.45, 0.35, 0.25, 0.2];
const synergyScore = (list) => list.reduce((s, x, i) => s + x.v * (DIMINISH[i] || 0.12), 0);

// ---------- condiciones de victoria ----------
const DEPTH = { engage: [['engage', 'follow'], 3.5], poke: [['poke'], 3.5], protect: [['peel'], 2.5], pick: [['pick', 'burst'], 4], dive: [['dive', 'burst'], 4], split: [['split', 'disengage', 'zone'], 3] };
const WIN_NAME = { wombo: 'Wombo-combo', global: 'Presión global', carry: 'Escalar alrededor del carry' };
export function winConditions(team) {
  const ids = team.filter(Boolean);
  if (ids.length < 2) return [];
  const out = PLAN_KEYS.map((k) => {
    const [fs, ref] = DEPTH[k], depth = Math.min(1, fs.reduce((s, f) => s + total(ids, f), 0) / ref);
    return { key: k, name: planName(k), score: planFit(k, ids).fit * (0.35 + 0.65 * depth), who: ids.filter((id) => fs.some((f) => lv(id, f) >= 1)) };
  });
  const chains = comboChains(ids).filter((c) => c.direct || c.score >= 1.5);
  if (chains.length) out.push({ key: 'wombo', name: WIN_NAME.wombo, score: Math.min(0.9, 0.45 + 0.2 * chains.length), who: [...new Set(chains.flatMap((c) => [c.setup, c.payoff]))] });
  const globals = ids.filter((id) => mech(id, 'globalMove') || mech(id, 'globalSave'));
  if (globals.length) out.push({ key: 'global', name: WIN_NAME.global, score: Math.min(0.75, 0.25 + 0.2 * globals.length), who: globals });
  const carry = ids.filter(immobileCarry), guard = ids.filter((id) => lv(id, 'peel') >= 0.5);
  if (carry.length && guard.length >= 2) out.push({ key: 'carry', name: WIN_NAME.carry, score: Math.min(0.8, 0.3 + 0.15 * guard.length), who: [...carry, ...guard] });
  return out.filter((x) => x.score > 0.2).sort((a, b) => b.score - a.score);
}

// ---------- riesgos ----------
export function risksOf(team, foeIds) {
  const ids = team.filter(Boolean), n = ids.length, out = [];
  const add = (v, k, text) => { if (v > 0.01) out.push({ v, key: k, text }); };
  if (n >= 3) {
    const ad = damageShare(team), skew = Math.max(0, Math.abs(ad - 0.5) - 0.22);
    add(skew * 6 * (n / 5), 'damage', `casi todo el daño es ${ad >= 0.5 ? 'físico' : 'mágico'} (${Math.round((ad >= 0.5 ? ad : 1 - ad) * 100)}%)`);
    add(total(ids, 'front') < 0.75 ? 0.4 * (n - 2) : 0, 'front', 'se queda sin frontline');
    add(total(ids, 'dps') < 0.75 ? 0.45 * (n - 2) : 0, 'dps', 'no tiene daño sostenido');
    const ranged = ids.filter((id) => traits(id).ranged || traits(id).marksman).length;
    add(ranged === 0 ? 0.35 * (n - 2) : 0, 'range', 'nadie pega desde lejos');
  }
  // repetir función cuando aún faltan otras
  const missing = ['front', 'dps', 'peel', 'disengage'].filter((k) => total(ids, k) < 0.75).length;
  const eng = ids.filter((id) => lv(id, 'engage') >= 1);
  if (eng.length >= 2) add(0.1 + 0.45 * (eng.length - 2) + 0.12 * missing * (eng.length - 1), 'redundant', `engage y control solapados (${names(eng.slice(0, 3))}): no conviene gastar los dos a la vez`);
  const hard = ids.filter((id) => mech(id, 'hard'));
  add(hard.length >= 2 ? 0.2 * (hard.length - 1) : 0, 'hard', `exige mucha ejecución (${names(hard.slice(0, 3))})`);
  // un carry inmóvil frente a quien llega hasta él sin nadie que lo frene
  const carry = ids.find(immobileCarry), divers = foeIds.filter((id) => lv(id, 'dive') >= 1);
  if (carry && divers.length && total(ids, 'peel') + total(ids, 'disengage') < 1) add(0.4 * Math.min(2, divers.length), 'exposed', `${nm(carry)} queda expuesto ante ${names(divers.slice(0, 2))}`);
  return out.sort((a, b) => b.v - a.v);
}

// ---------- identidad de la composición ----------
// cuánto es «pieza» de ese estilo un campeón, según su clasificación: sus funciones centrales para el estilo y su afinidad revisada
export function planAffinity(id, plan) {
  const t = traits(id);
  let core = CORE[plan].reduce((s, f) => s + lv(id, f), 0) / 1.5;
  if (plan === 'protect' && (t.carry || t.enchanter)) core = 1; // el protegido y quien mejor protege
  if (plan === 'split') core = lv(id, 'split') + 0.35 * Math.max(lv(id, 'disengage'), lv(id, 'zone')); // quien presiona fuera y quien aguanta 4 contra 5
  return 0.55 * Math.min(1, core) + (t.sig[plan] ? 0.45 : 0);
}
function identity(ids, plan) {
  if (!plan) return 0;
  const v = ids.map((id) => planAffinity(id, plan));
  // en split basta con uno o dos fuera: del tercero en adelante, quien solo presiona aporta menos
  if (plan === 'split') { let n = 0; ids.forEach((id, i) => { if (lv(id, 'split') >= 1 && ++n > 2) v[i] *= 0.4; }); }
  return v.reduce((s, x) => s + x, 0);
}

// ---------- valoración de un equipo ----------
export function teamEval(team, foe = [], plan = null) {
  const ids = team.filter(Boolean), foeIds = foe.filter(Boolean), n = ids.length;
  const wins = winConditions(ids), planned = plan && PLAN_KEYS.includes(plan) ? plan : null;
  const main = planned ? { key: planned, name: planName(planned), score: wins.find((w) => w.key === planned)?.score || (n ? planFit(planned, ids).fit * 0.5 : 0) } : wins[0] || null;
  const weights = planned || (main && n >= 3 && PLAN_KEYS.includes(main.key) ? main.key : null);
  const threats = threatsOf(ids, foeIds), synergies = synergiesOf(team), risks = risksOf(team, foeIds);
  const E = styleOf(foeIds);
  const parts = {
    identity: 1.9 * identity(ids, planned), // con un plan decidido, LA COMPOSICIÓN MANDA
    structure: structure(ids, weights),
    synergy: synergyScore(synergies),
    answers: threats.reduce((s, t) => s + t.w * t.level * t.answered, 0),
    wincon: main ? (planned ? 3.2 : 2) * main.score * Math.min(1, n / 4) + (wins.find((w) => w.key !== main.key && !(w.key === 'global' && w.who.length < 2))?.score || 0) * 0.4 : 0, // un solo campeón global no es por sí mismo una segunda forma de ganar
    matchup: main && E ? 0.7 * advantage(main.key, E.key) : 0,
    risks: -risks.reduce((s, r) => s + r.v, 0),
  };
  return { total: Object.values(parts).reduce((s, v) => s + v, 0), parts, plan: planned, main, wins, threats, synergies, risks };
}
const unanswered = (ids, foeIds) => threatsOf(ids, foeIds).filter((t) => t.key !== 'backline').reduce((s, t) => s + t.w * t.level * (1 - t.answered), 0);

// ---------- picks ----------
const used = (st) => new Set([...(st.bans || []), ...st.picks.blue.filter(Boolean), ...st.picks.red.filter(Boolean)]);
const flexN = (id) => { const c = roleCounts(id); return c.tot ? c.g.filter((v) => v / c.tot >= 0.15).length : 1; };
function laneDuel(id, r, foeId) {
  if (r > 2 || !foeId) return null; // en la bot no hay duelo 1 contra 1: la pareja ya cuenta en la composición
  const o = soloQ() ? ogLane(id, ROLES[r], foeId) : null;
  if (o) return { wr: o.wr, g: o.g, src: 'solo queue' };
  const m = S.PM && S.PM.st.mu && S.PM.st.mu.get(`${r}:${id}|${foeId}`);
  return m && m.g >= 5 ? { wr: (m.w + 6 * 0.5) / (m.g + 6), g: m.g, src: 'partidas pro' } : null;
}
// valor de elegir «id» en la línea r: cuánto mejora el equipo + lo que vale por sí mismo
export function pickValue(team, foe, id, r, { plan = null, deny = false, base = null } = {}) {
  const t = [...team]; t[r] = id;
  const A = base || teamEval(team, foe, plan), B = teamEval(t, foe, plan), duel = laneDuel(id, r, foe[r]);
  const delta = Object.fromEntries(Object.keys(B.parts).map((k) => [k, B.parts[k] - A.parts[k]]));
  // cubrir necesidades corre poca prisa con el equipo vacío (quedan cuatro huecos para hacerlo) y mucha al final: así los primeros picks
  // no son siempre los comodines que tapan muchas funciones a la vez, y pesan más la fuerza actual y la flexibilidad
  delta.structure *= 0.35 + 0.65 * Math.min(1, team.filter(Boolean).length / 4);
  // y quien tapa muchos huecos a la vez no los tapa todos igual de bien: a partir de cierto punto cada uno cuenta menos
  if (delta.structure > 1) delta.structure = 1 + 0.5 * (delta.structure - 1);
  const parts = { ...delta, individual: strength(id, r), lane: duel ? clamp((duel.wr - 0.5) * 6, -0.5, 0.5) : 0, flex: team.filter(Boolean).length <= 1 && flexN(id) >= 2 ? 0.15 : 0, deny: 0 };
  if (deny && !foe[r]) { const f = [...foe]; f[r] = id; parts.deny = 0.2 * Math.max(0, strength(id, r) + synergyScore(synergiesOf(f)) - synergyScore(synergiesOf(foe))); }
  return { id, role: r, score: Object.values(parts).reduce((s, v) => s + v, 0), parts, before: A, after: B, duel };
}
function pool(st, r, limit) {
  const un = used(st);
  return lanes()[r].filter((e) => !un.has(e.id) && canPlay(e.id, r) && (!soloQ() || e.sm >= 0.47)).slice(0, limit);
}
export function rankPicks(st, side, { roles = null, plan = null, deny = false, limit = 45 } = {}) {
  const me = st.picks[side], foe = st.picks[side === 'blue' ? 'red' : 'blue'];
  const open = roles || ROLES.map((_, i) => i).filter((i) => !me[i]), base = teamEval(me, foe, plan), out = [];
  for (const r of open) {
    let list = pool(st, r, limit);
    if (!list.length) list = Object.values(S.champs).filter((c) => !used(st).has(c.key) && canPlay(c.key, r)).map((c) => ({ id: c.key }));
    for (const e of list) out.push(pickValue(me, foe, e.id, r, { plan, deny, base }));
  }
  return out.sort((a, b) => b.score - a.score || a.id - b.id);
}

// lo que un pick mejora al EQUIPO, sin contar su fuerza individual ni la línea (para quien ya valora eso por otro lado)
const TEAM_PARTS = ['identity', 'structure', 'synergy', 'answers', 'wincon', 'matchup', 'risks'];
export const teamDelta = (v) => TEAM_PARTS.reduce((s, k) => s + v.parts[k], 0);
// equipo indexado por jugador -> indexado por línea (si dos coinciden, el segundo ocupa un hueco libre)
export function byRole(ids, roleOfIdx) {
  const out = [null, null, null, null, null], rest = [];
  ids.forEach((id, i) => { if (!id) return; const r = ROLES.indexOf(roleOfIdx(i)); if (r >= 0 && !out[r]) out[r] = id; else rest.push(id); });
  rest.forEach((id) => { const r = out.findIndex((x) => !x); if (r >= 0) out[r] = id; });
  return out;
}

// ---------- explicación de un pick ----------
const PART_NAME = { identity: 'es pieza de la composición que se busca', structure: 'cubre lo que le faltaba al equipo', synergy: 'sinergia con los aliados', answers: 'respuesta a las amenazas rivales', wincon: 'refuerza la condición de victoria', matchup: 'ventaja de estilo', risks: 'menos riesgos', individual: 'fuerza en su línea', lane: 'duelo de línea', flex: 'flexibilidad', deny: 'se lo quita al rival' };
export function explain(v, team, foe) {
  const { id, role: r, before: A, after: B } = v, t = [...team]; t[r] = id;
  const foeIds = foe.filter(Boolean);
  const brings = NEEDS.filter(([k, , , need]) => lv(id, k) >= 0.5 && total(team.filter(Boolean), k) < need).map(([, label]) => label);
  const synergies = B.synergies.filter((s) => s.ids.includes(id)).slice(0, 3).map((s) => s.text);
  const answers = B.threats.filter((x) => x.who.includes(id) && x.level >= 0.35).sort((a, b) => b.w * b.level - a.w * a.level).slice(0, 3)
    .map((x) => (x.key === 'backline' ? `puede castigar ${x.from.length ? `a ${names(x.from.slice(0, 2))}` : x.label}` : `responde ${/^el /.test(x.label) ? 'al ' + x.label.slice(3) : 'a ' + x.label}${x.from.length ? ` (${names(x.from.slice(0, 2))})` : ''}`));
  const old = new Map(A.risks.map((x) => [x.key, x.v]));
  const weak = B.risks.filter((x) => x.v > (old.get(x.key) || 0) + 0.05).map((x) => x.text);
  if (v.duel && v.duel.wr < 0.48) weak.push(`línea difícil contra ${nm(foe[r])} (${Math.round(v.duel.wr * 100)}% en ${v.duel.src})`);
  const why = [];
  if (B.plan && planAffinity(id, B.plan) >= 0.5) why.push(`es pieza de ${planName(B.plan)}`);
  if (B.plan && planAffinity(id, B.plan) < 0.2) weak.push(`no aporta a ${planName(B.plan)}`);
  if (synergies[0]) why.push(synergies[0]);
  if (answers[0]) why.push(answers[0]);
  if (brings.length) why.push(`aporta ${brings.slice(0, 3).join(', ')}`);
  if (v.duel && v.duel.wr >= 0.52) why.push(`${Math.round(v.duel.wr * 100)}% contra ${nm(foe[r])} en línea (${v.duel.src})`);
  const e = laneEntry(id, r);
  if (e && v.parts.individual > 0.3) why.push(`fuerte ahora en su línea (${Math.round(e.sm * 100)}% de victorias)`);
  if (!why.length) why.push(e ? `la opción más sólida disponible (${Math.round(e.sm * 100)}% en su línea)` : 'la opción más sólida disponible');
  return { why, brings, synergies, answers, weak, win: B.main ? B.main.name : null, foeSeen: foeIds.length };
}
// por qué NO se eligió otra opción: la diferencia que más pesó
export function discarded(best, others, n = 2) {
  return others.filter((o) => o.id !== best.id).slice(0, n).map((o) => {
    const gap = Object.keys(best.parts).map((k) => [k, best.parts[k] - (o.parts[k] || 0)]).sort((a, b) => b[1] - a[1])[0];
    const diff = best.score - o.score;
    const text = diff < -0.05 ? 'estaba valorada por encima: entre opciones parecidas, según la dificultad no siempre coge la primera' : diff < 0.05 || gap[1] <= 0.05 ? 'prácticamente empatada' : `pesa menos en «${PART_NAME[gap[0]]}»`;
    return { id: o.id, role: o.role, diff, text };
  });
}

// ---------- bans ----------
export function rankBans(st, side, { plan = null, extra = [] } = {}) {
  const other = side === 'blue' ? 'red' : 'blue', me = st.picks[side], foe = st.picks[other], un = used(st);
  const meIds = me.filter(Boolean), foeIds = foe.filter(Boolean);
  const open = ROLES.map((_, i) => i).filter((i) => !foe[i]);
  const cands = new Map(); // id -> mejor línea abierta del rival
  for (const r of open) for (const e of pool(st, r, 24)) if (!cands.has(e.id) || strength(e.id, r) > strength(e.id, cands.get(e.id))) cands.set(e.id, r);
  if (foeIds.length) for (const r of open) for (const e of pool(st, r, 60)) if (comboChains([...foeIds, e.id]).some((c) => c.direct && (c.setup === e.id || c.payoff === e.id))) if (!cands.has(e.id)) cands.set(e.id, r);
  for (const id of extra) { if (cands.has(id) || !S.champs[id]) continue; const rs = open.filter((r) => canPlay(id, r)); if (rs.length) cands.set(id, rs.sort((a, b) => strength(id, b) - strength(id, a))[0]); }
  const baseFoe = teamEval(foe, me, null), baseOpen = unanswered(meIds, foeIds), baseSyn = synergyScore(synergiesOf(foe));
  const counters = plan ? PLAN_KEYS.filter((k) => advantage(k, plan) > 0 || advantage(plan, k) < 0) : [];
  const rows = [];
  for (const [id, r] of cands) {
    if (un.has(id) || !hasRoomFor(foe, id)) continue;
    const f = [...foe]; f[r] = id;
    const F = teamEval(f, me, null), om = ogMeta(id);
    const combo = Math.max(0, synergyScore(synergiesOf(f)) - baseSyn);
    const harm = meIds.length ? Math.max(0, unanswered(meIds, [...foeIds, id]) - baseOpen) : 0;
    // cuánto de «pieza propia» de un estilo que gana al vuestro es este campeón: sus funciones centrales y, algo más, si es su seña
    const counterPlan = counters.length ? Math.max(...counters.map((k) => 0.65 * Math.min(1, CORE[k].reduce((s, f) => s + lv(id, f), 0) / 1.5) + (traits(id).sig[k] ? 0.35 : 0))) : 0;
    const gain = Math.max(0, F.total - baseFoe.total - (foeIds.length ? 2.5 : 3.5));
    const duel = meIds.length && me[r] ? laneDuel(id, r, me[r]) : null;
    const parts = {
      power: 1.4 * Math.max(0, strength(id, r)) + 3 * ((om && om.ban) || 0),
      combo: 1.8 * combo,
      harm: 1.1 * harm,
      plan: (foeIds.length ? 0.8 : 1.5) * counterPlan, // sin picks del rival, vuestro plan es lo que orienta además de la fuerza
      fits: 0.35 * gain * Math.min(1, foeIds.length / 3),
      counter: duel && duel.wr > 0.52 ? (duel.wr - 0.5) * 8 : 0,
    };
    rows.push({ id, role: r, score: Object.values(parts).reduce((s, v) => s + v, 0), parts, F });
  }
  rows.sort((a, b) => b.score - a.score || a.id - b.id);
  return rows.map((x) => ({ ...x, why: banWhy(x, me, foe, plan) }));
}
function banWhy(x, me, foe, plan) {
  const { id, role: r, parts } = x, out = [];
  const meIds = me.filter(Boolean), foeIds = foe.filter(Boolean);
  const reason = {
    combo: () => { const s = x.F.synergies.find((q) => q.ids.includes(id)); return s ? `daría a ese equipo una sinergia peligrosa: ${s.text}` : 'daría a ese equipo una sinergia peligrosa'; },
    harm: () => { const before = new Map(threatsOf(meIds, foeIds).map((t) => [t.key, t.w * t.level * (1 - t.answered)])); const t = threatsOf(meIds, [...foeIds, id]).filter((q) => q.key !== 'backline').sort((a, b) => (b.w * b.level * (1 - b.answered) - (before.get(b.key) || 0)) - (a.w * a.level * (1 - a.answered) - (before.get(a.key) || 0)))[0]; return t ? `agravaría una amenaza aún sin responder: ${t.label.replace(' rival', '')}` : 'amenaza a la composición'; },
    plan: () => `encaja en un estilo que le gana al plan ${planName(plan)}`,
    fits: () => `completaría lo que le falta a esa composición como ${x.F.main ? x.F.main.name : 'equipo'}`,
    counter: () => `gana la línea a ${nm(me[r])}`,
    power: () => { const e = laneEntry(id, r), om = ogMeta(id); return e ? `${e.sm >= 0.515 ? 'fuerte' : 'muy presente'} en este parche: ${Math.round(e.sm * 100)}% de victorias como ${ROLE_LABEL[r]}${om && om.ban >= 0.08 ? `, baneado en el ${Math.round(om.ban * 100)}% de las partidas` : ''}` : 'candidato fuerte'; },
  };
  Object.entries(parts).filter(([, v]) => v > 0.25).sort((a, b) => b[1] - a[1]).slice(0, 2).forEach(([k]) => out.push(reason[k]()));
  if (!out.length) out.push(reason.power());
  return out;
}
const ROLE_LABEL = ['Top', 'Jungla', 'Mid', 'ADC', 'Support'];
export { immobileCarry, lv as funcLevel };
