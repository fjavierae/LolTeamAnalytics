// Composición de un equipo (daño físico/mágico, frontline, control, engage, dive, poke) y qué hacer contra ella.
// Los perfiles salen de Riot (Community Dragon: tipo de daño y valores 0-3 de daño, aguante, control, movilidad y utilidad);
// si faltan, se estiman con las etiquetas de Data Dragon. Las reglas de abajo son reglas generales del juego, NO estadísticas ajustadas:
// por eso su peso en las recomendaciones es pequeño y siempre se muestra el motivo.
import { S, champ } from './core.js';
import { counterStyles, planContribution } from './plans.js';
import { ogMeta, ogBanned } from './opggdata.js';
import { functionsOf } from './champroles.js';
import { idKey } from './compsets.js';
import { comboGain } from './wombo.js';
import { hasRoomFor } from './roomfit.js';

const TAGW = { Tank: { d: 1, u: 3, c: 2, m: 1, ut: 1 }, Fighter: { d: 2, u: 2, c: 1, m: 2, ut: 0 }, Assassin: { d: 3, u: 0, c: 0, m: 3, ut: 0 }, Mage: { d: 3, u: 0, c: 1, m: 1, ut: 1 }, Marksman: { d: 3, u: 0, c: 0, m: 1, ut: 0 }, Support: { d: 1, u: 1, c: 2, m: 1, ut: 3 } };

// perfil de un campeón: { ad, ap (reparto del daño 0-1), d, u, c, m, ut (0-3), tag }
export function profOf(id) {
  const key = String(id), tag = (champ(id).tags || [])[0] || '', P = S.prof && S.prof[key], T = TAGW[tag] || { d: 2, u: 1, c: 1, m: 1, ut: 0 };
  let ad, ap;
  if (P && P.dt) { if (P.dt === 'kPhysical') { ad = 1; ap = 0; } else if (P.dt === 'kMagic') { ad = 0; ap = 1; } else { ad = 0.5; ap = 0.5; } }
  else if (tag === 'Mage') { ad = 0.15; ap = 0.85; } else if (tag === 'Support') { ad = 0.4; ap = 0.6; } else if (tag === 'Tank') { ad = 0.5; ap = 0.5; } else { ad = 0.9; ap = 0.1; }
  return { ad, ap, d: P ? P.d : T.d, u: P ? P.u : T.u, c: P ? P.c : T.c, m: P ? P.m : T.m, ut: P ? P.ut : T.ut, tag, real: !!P };
}

export const FLAGS = {
  ad: { name: 'Mucho daño físico', tone: 'warn' }, ap: { name: 'Mucho daño mágico', tone: 'warn' },
  nofront: { name: 'Sin frontline', tone: 'good' }, front: { name: 'Frontline sólida', tone: 'mute' },
  cc: { name: 'Mucho control (CC)', tone: 'warn' }, engage: { name: 'Engage', tone: 'warn' },
  dive: { name: 'Dive / asesinos', tone: 'warn' }, poke: { name: 'Poke', tone: 'warn' },
};

// ids: campeones ya elegidos (los vacíos se ignoran)
export function compProfile(ids) {
  const list = ids.filter(Boolean), n = list.length;
  const ps = list.map((id) => ({ id, p: profOf(id) }));
  const wsum = ps.reduce((s, x) => s + Math.max(1, x.p.d), 0) || 1;
  const ad = ps.reduce((s, x) => s + x.p.ad * Math.max(1, x.p.d), 0) / wsum;
  const fn = list.map((id) => functionsOf(idKey(champ(id))) || {}), main = (k) => fn.filter((f) => f[k] >= 1).length;
  const tanky = fn.filter((f) => f.front >= 0.5).length;
  const cc = ps.reduce((s, x) => s + x.p.c, 0), mob = ps.reduce((s, x) => s + x.p.m, 0);
  const engagers = fn.filter((f) => f.engage >= 0.5).length;
  const assassins = ps.filter((x) => x.p.tag === 'Assassin').length;
  const ranged = ps.filter((x) => (x.p.tag === 'Mage' || x.p.tag === 'Marksman') && x.p.u <= 1).length;
  const flags = [];
  if (n >= 3) {
    if (ad >= 0.68) flags.push('ad'); else if (ad <= 0.32) flags.push('ap');
    if (tanky === 0) flags.push('nofront'); else if (tanky >= 2) flags.push('front');
    if (cc >= 2 * n + 1) flags.push('cc');
    if (engagers >= 2) flags.push('engage');
    if (main('dive') >= 2) flags.push('dive');
    if (main('poke') >= 2) flags.push('poke');
  }
  return { n, ad, ap: 1 - ad, tanky, cc, mob, engagers, assassins, ranged, flags };
}

// Qué hacer contra esa composición (consejos generales para quien juega contra ella)
export function adviceAgainst(C) {
  const out = [], pc = (v) => Math.round(v * 100) + '%';
  const has = (f) => C.flags.includes(f);
  if (has('ad')) out.push({ k: 'ad', text: `Su daño es sobre todo físico (${pc(C.ad)}): da prioridad a la armadura en tus objetos y aguanta mejor las peleas.` });
  if (has('ap')) out.push({ k: 'ap', text: `Su daño es sobre todo mágico (${pc(C.ap)}): da prioridad a la resistencia mágica.` });
  if (has('nofront')) out.push({ k: 'nofront', text: 'No tienen frontline: no necesitas un tanque. Prioriza alcance y daño sostenido, y presiona sus líneas.' });
  if (has('cc')) out.push({ k: 'cc', text: 'Llevan mucho control: tenacidad o limpieza (botas de Mercurio, Quicksilver) y juega sin adelantarte sin tu escape.' });
  if (has('engage')) out.push({ k: 'engage', text: 'Tienen engage: no te posiciones adelantado sin visión, guarda tu escape o peel para su entrada y pelea cerca de tu frontline.' });
  if (has('dive')) out.push({ k: 'dive', text: 'Composición de asesinos / dive: juega agrupado, compra control wards y lleva peel o CC para quien sea su objetivo.' });
  if (has('poke')) out.push({ k: 'poke', text: 'Es poke: no te quedes a su alcance; busca engage rápido, sustain o flanqueos, y evita asedios largos.' });
  return out;
}

// Cuánto encaja un campeón contra esa composición (en puntos porcentuales, pequeño a propósito) y por qué
export function fitAgainst(id, C) {
  if (!C || C.n < 2) return { pp: 0, notes: [] };
  const p = profOf(id), notes = [];
  let pp = 0;
  const has = (f) => C.flags.includes(f);
  if ((has('ad') || has('ap')) && p.u >= 2) { pp += 0.5; notes.push(`aguanta su daño ${has('ad') ? 'físico' : 'mágico'}`); }
  if (has('nofront')) { if (p.tag === 'Marksman' || p.tag === 'Mage') { pp += 0.5; notes.push('no tienen frontline: ideal para alcance'); } else if (p.tag === 'Tank') { pp -= 0.3; notes.push('un tanque sirve menos sin su frontline'); } }
  if (has('dive') && (p.ut >= 2 || p.u >= 2)) { pp += 0.4; notes.push('protege o aguanta contra su dive'); }
  if (has('poke') && (p.m >= 2 || p.c >= 2)) { pp += 0.5; notes.push('puede engage contra su poke'); }
  if (has('engage') && p.tag === 'Support' && p.ut >= 2) { pp += 0.3; notes.push('peel contra su engage'); }
  if (has('cc') && p.m >= 3) { pp += 0.2; notes.push('movilidad para esquivar su control'); }
  return { pp: Math.max(-1, Math.min(1, pp)), notes };
}

// Bans: popularidad en pro + lo que le falta al rival + lo que os cuesta a vosotros
let presence = null, presenceFor = null;
function proPresence() {
  const PM = S.PM;
  if (!PM) return new Map();
  if (presenceFor === PM) return presence;
  presence = new Map(); presenceFor = PM;
  for (const [k, v] of PM.st.cr.entries()) { const id = +k.split(':')[1]; presence.set(id, (presence.get(id) || 0) + v.g); }
  return presence;
}
export function banSuggest(enemyIds, ourIds, nemesis = [], n = 3, plan = null) {
  const taken = new Set([...enemyIds, ...ourIds, ...((S.draft && S.draft.bans) || [])].filter(Boolean));
  const E = compProfile(enemyIds), pres = proPresence(), mx = Math.max(1, ...pres.values());
  const counters = plan ? counterStyles(plan) : []; // lo que perjudica al plan que queremos jugar
  const nem = new Map(nemesis.map((x) => [x.id, x]));
  const cands = new Set([...pres.keys()].filter((id) => pres.get(id) >= 15 && S.champs[id]));
  nemesis.forEach((x) => { if (S.champs[x.id]) cands.add(x.id); });
  ogBanned().slice(0, 25).forEach((x) => { if (S.champs[x.id]) cands.add(x.id); }); // lo más baneado en solo queue
  const out = [];
  for (const id of cands) {
    if (taken.has(id) || !hasRoomFor(enemyIds, id)) continue; // si el rival ya tiene esa posición cubierta, banearlo no sirve
    const p = profOf(id), why = [];
    let s = 0;
    const pr = pres.get(id) || 0;
    s += 1.2 * Math.sqrt(pr / mx); if (pr >= 40) why.push(`muy jugado en pro (${pr} partidas)`);
    if (E.n >= 2) {
      if (E.ad >= 0.65 && p.ap >= 0.7 && p.d >= 2) { s += 1; why.push('les falta daño mágico y este se lo da'); }
      if (E.ap >= 0.65 && p.ad >= 0.7 && p.d >= 2) { s += 1; why.push('les falta daño físico y este se lo da'); }
      if (E.n >= 3 && E.tanky === 0 && p.u >= 2) { s += 1; why.push('les falta frontline y este se la da'); }
      if (E.n >= 3 && E.engagers === 0 && p.c >= 2 && p.u >= 1) { s += 0.7; why.push('no tienen engage y este se lo da'); }
    }
    if (counters.length) { const h = Math.max(...counters.map((x) => planContribution(x, id))); if (h >= 2) { s += 1.8 * Math.min(3, h); why.push('perjudica a vuestro plan'); } }
    const cg = comboGain(enemyIds, id); // si les completa un wombo-combo, merece ban
    if (cg.gain >= 0.4) { s += 2 * cg.gain; why.push(`completaría su ${cg.text}`); }
    const om = ogMeta(id);
    if (om && om.ban >= 0.08) { s += 4 * Math.min(0.3, om.ban); why.push(`muy baneado en solo queue (${Math.round(om.ban * 100)} %)`); }
    const nm = nem.get(id);
    if (nm) { s += 1.4; why.unshift(`solo ganáis el ${Math.round(nm.wr * 100)}% contra él (${nm.g} partidas)`); }
    out.push({ id, score: s, why, nem: !!nm });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, n);
}
