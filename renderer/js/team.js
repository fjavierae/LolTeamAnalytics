// Sección «Equipo»: cada jugador cuenta con qué campeones se siente cómodo (tier list personal S/A/B/C), cuáles quiere probar y cuáles puede flexear.
// El coach lo usa en el draft (nivel y «para practicar») y propone cómo ampliar la champion pool en cada posición.
import { S, ROLES, ROLE_NAME, esc, pct, champ, cimg, pimg, roleGlyph } from './core.js';
import { roleData } from './analytics.js';
import { traits } from './plans.js';
import { profOf } from './comp.js';
import { flexRoles } from './draftplan.js';
import { ensureDraft, saveDraft } from './draft.js';

const KEY = 'lta_team_v1';
export const TIERS = [['S', 'Los que mejor juego', 'var(--gold)'], ['A', 'Cómodo', '#6fe7dc'], ['B', 'Aceptable', '#8fb4ff'], ['C', 'Solo si hace falta', '#8f9bb3'], ['T', 'Quiero probar', '#e8963a']];
const TIER_W = { S: 1, A: 0.8, B: 0.55, C: 0.35 }; // cuánto cuenta cada tier como nivel cuando no hay partidas

S.tm = S.tm || { pi: 0, q: '', add: 'S', loaded: false, data: {} };
S.tm.cls = S.tm.cls || 'all';
const CLS = [['all', 'Todos'], ['Tank', 'Tanque'], ['Fighter', 'Luchador'], ['Mage', 'Mago'], ['Assassin', 'Asesino'], ['Marksman', 'Tirador'], ['Support', 'Soporte']];
const pkey = (pi) => (S.profiles[pi] ? (S.profiles[pi].gameName + '#' + S.profiles[pi].tagLine).toLowerCase() : String(pi));
export const mainRole = (pi) => (S.profiles[pi] && S.profiles[pi].role) || ROLES[0];

export function loadTeam() {
  if (S.tm.loaded) return;
  S.tm.loaded = true;
  try { S.tm.data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { S.tm.data = {}; }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S.tm.data)); } catch { /* sin almacenamiento */ } }
// cada jugador tiene una tier list por posición: { roles: { TOP: { idCampeón: tier } } }
const P = (pi) => {
  loadTeam();
  const k = pkey(pi), p = S.tm.data[k] || (S.tm.data[k] = { roles: {} });
  if (!p.roles) { // antes había una sola lista: pasa a la posición habitual, y los «también lo juego en…» a las otras
    const main = mainRole(pi), old = p.tier || {};
    p.roles = Object.keys(old).length ? { [main]: { ...old } } : {};
    for (const [id, roles] of Object.entries(p.flex || {})) for (const r of roles) if (r !== main) (p.roles[r] ||= {})[id] = old[id] || 'B';
    delete p.tier; delete p.flex;
  }
  return p;
};
const listOf = (pi, role) => P(pi).roles[role] || {};
const rank = (t) => TIERS.findIndex((x) => x[0] === t);

// al arrastrar: el campeón pasa a ese tier (si ya estaba, no cambia); tier 'X' = quitarlo de la lista
export function moveTier(pi, id, tier, role = mainRole(pi)) {
  const list = (P(pi).roles[role] ||= {});
  if (tier === 'X') delete list[id]; else if (rank(tier) >= 0) list[id] = tier;
  save();
}
// sin posición: el mejor tier que tenga en cualquiera
export function tierOf(pi, id, role) {
  if (role) return listOf(pi, role)[id] || null;
  return ROLES.map((r) => listOf(pi, r)[id]).filter(Boolean).sort((a, b) => rank(a) - rank(b))[0] || null;
}
export function setTier(pi, id, tier, role = mainRole(pi)) {
  const list = (P(pi).roles[role] ||= {});
  if (!tier || list[id] === tier) delete list[id]; else list[id] = tier;
  save();
}
// punto de partida: rellena la tier list de cada posición con lo que ya has jugado en ella (solo lo que aún no tiene tier); luego tú lo corriges a mano
export function autoFillTiers(pi) {
  let n = 0;
  for (const role of ROLES) {
    const champs = roleData(pi, role).champs.filter((c) => c.g >= 3).sort((a, b) => b.g - a.g);
    let s = 0;
    for (const c of champs) {
      if (tierOf(pi, c.id, role)) continue;
      const t = c.g >= 8 && c.wr >= 0.56 && s < 3 ? 'S' : c.g >= 5 && c.wr >= 0.5 ? 'A' : 'B';
      if (t === 'S') s++;
      setTier(pi, c.id, t, role); n++;
    }
  }
  return n;
}
// otras posiciones (además de la habitual) en cuyas listas está el campeón
export const flexDeclared = (pi, id) => ROLES.filter((r) => r !== mainRole(pi) && listOf(pi, r)[id]);
export function toggleFlexRole(pi, id, role, from = mainRole(pi)) {
  const tier = listOf(pi, from)[id] || 'B', list = (P(pi).roles[role] ||= {});
  if (list[id]) delete list[id]; else list[id] = tier;
  save();
}
// lo que el draft necesita: nivel de comodidad (0-1) declarado, o null; ¿lo quiere probar?
export const comfortOf = (pi, id, role) => { const t = tierOf(pi, id, role); return t && TIER_W[t] != null ? TIER_W[t] : null; };
export const wantsToTry = (pi, id, role) => tierOf(pi, id, role) === 'T';
export const listIn = (pi, tier, role = mainRole(pi)) => Object.entries(listOf(pi, role)).filter(([, t]) => t === tier).map(([id]) => +id);
export const declaredIn = (pi, role) => Object.keys(listOf(pi, role)).map(Number);
// ¿puede ir a esa posición? la suya, o una en la que ha apuntado al menos 2 campeones que domina o tiene 5+ partidas
export const canFill = (pi, role) => role === mainRole(pi) || declaredIn(pi, role).filter((id) => comfortOf(pi, id, role) != null).length >= 2 || roleData(pi, role).g >= 5;

// ---------- cómo repartiros las posiciones ----------
// nivel de un jugador en una posición: sus tres mejores campeones (lo que dice la tier list o lo que demuestran las partidas)
// más un poco por la experiencia en el puesto. Que el tercero cuente premia tener recambio si banean.
export function roleStrength(pi, role) {
  const rdata = roleData(pi, role), lv = new Map();
  for (const id of declaredIn(pi, role)) { const w = comfortOf(pi, id, role); if (w != null) lv.set(id, w); }
  for (const c of rdata.champs) if (c.g >= 3) lv.set(c.id, Math.max(lv.get(c.id) || 0, 0.9 * Math.max(0, Math.min(1, (c.sm - 0.42) / 0.16))));
  const best = [...lv.entries()].filter(([id]) => S.champs[id]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const champs = best.map(([id]) => ({ id, tier: tierOf(pi, id, role) }));
  const xp = 0.2 * Math.min(rdata.g, 30) / 30 + (role === mainRole(pi) ? 0.1 : 0);
  return { score: 0.7 * (best.reduce((x, [, v]) => x + v, 0) / 3) + xp, champs, games: rdata.g };
}
export function lineups(party, max = 4) {
  const members = party.slice(0, ROLES.length), cell = new Map(), out = [];
  const at = (pi, r) => { const k = pi + r; if (!cell.has(k)) cell.set(k, canFill(pi, r) ? roleStrength(pi, r) : null); return cell.get(k); };
  const rec = (k, used, acc) => {
    if (k === members.length) {
      const sc = acc.map((x) => x.score);
      // cuenta la media, pero también el puesto más flojo: una línea hundida pierde partidas
      out.push({ slots: acc, score: 0.75 * (sc.reduce((x, v) => x + v, 0) / sc.length) + 0.25 * Math.min(...sc), moved: acc.filter((x) => x.role !== mainRole(x.pi)).length });
      return;
    }
    for (const role of ROLES) {
      const c = used.has(role) ? null : at(members[k], role);
      if (!c) continue;
      used.add(role); rec(k + 1, used, [...acc, { pi: members[k], role, ...c }]); used.delete(role);
    }
  };
  if (members.length) rec(0, new Set(), []);
  out.sort((a, b) => b.score - a.score || a.moved - b.moved);
  const usual = out.find((x) => !x.moved), top = out.slice(0, max);
  if (usual && !top.includes(usual)) top[top.length - 1] = usual;
  return top;
}

// ---------- consejos para ampliar la champion pool ----------
// Rasgos que conviene tener cubiertos en cada posición (reglas generales del juego, no estadísticas)
const NEEDS = {
  TOP: [['un tanque que inicie', (t) => t.front && t.eng], ['un luchador de daño', (t) => !t.front && !t.ranged], ['un pick a distancia (para los matchups difíciles)', (t) => t.ranged || t.mage]],
  JUNGLE: [['un iniciador', (t) => t.eng], ['un campeón de daño y ritmo', (t) => t.burst || (!t.front && !t.ranged)], ['un tanque de jungla', (t) => t.front]],
  MIDDLE: [['un mago de control o poke', (t) => t.mage], ['un asesino o campeón móvil', (t) => t.burst || t.mob], ['un pick contra el que no puedas perder la línea (seguro)', (t) => t.front || t.peel]],
  BOTTOM: [['un tirador de alcance estándar', (t) => t.marksman], ['un tirador con utilidad o control', (t) => t.marksman && t.cc >= 1], ['una alternativa fuera de tirador (mago o luchador)', (t) => !t.marksman]],
  UTILITY: [['un soporte iniciador (engage)', (t) => t.eng], ['una enchanter (peel y escudos)', (t) => t.peel], ['un soporte de poke o mago', (t) => t.mage || t.ranged]],
};
const smooth = (o) => (o ? (o.w + 20 * 0.5) / (o.g + 20) : 0.5);

export function poolAdvice(pi, role = mainRole(pi)) {
  const r = ROLES.indexOf(role), PM = S.PM;
  const mine = roleData(pi, role).champs.filter((c) => c.g >= 1);
  const solid = mine.filter((c) => c.g >= 5 && c.wr >= 0.47);
  const declared = new Set(declaredIn(pi, role));
  const poolIds = new Set([...solid.map((c) => c.id), ...listIn(pi, 'S', role), ...listIn(pi, 'A', role)]);
  const out = { role, size: poolIds.size, solid: solid.length, gaps: [], picks: [], flex: [], notes: [] };
  if (poolIds.size < 3) out.notes.push(`Tu pool de ${ROLE_NAME[role]} es corta (${poolIds.size}). Lo normal es tener 3 o 4 campeones en los que confías para no depender de un solo pick ni de si te lo banean.`);
  if (poolIds.size >= 6) out.notes.push('Tienes pool de sobra: ahora conviene profundizar en menos picks que ampliar más.');
  // huecos de rasgos
  const have = [...poolIds].map((id) => traits(id));
  for (const [label, test] of NEEDS[role] || []) if (!have.some(test)) out.gaps.push(label);
  // candidatos: lo que se juega en pro en esta posición y no está ya en su pool
  if (PM) {
    const cands = [];
    for (const [k, o] of PM.st.cr.entries()) {
      const [rr, idStr] = k.split(':'), id = +idStr;
      if (+rr !== r || o.g < 25 || poolIds.has(id) || !S.champs[id]) continue;
      const t = traits(id), p = profOf(id), fills = (NEEDS[role] || []).filter(([label, test]) => out.gaps.includes(label) && test(t)).map(([l]) => l);
      const mas = (S.profiles[pi].mastery || []).find((m) => m.championId === id);
      // se parece a lo que ya domina: mismas etiquetas que sus mejores campeones
      const tagsMine = new Set(solid.slice(0, 4).flatMap((c) => (champ(c.id).tags || []).slice(0, 1)));
      const alike = (champ(id).tags || []).some((tg) => tagsMine.has(tg));
      const score = 40 * (smooth(o) - 0.5) + 1.2 * Math.log(1 + o.g) + (fills.length ? 3 : 0) + (alike ? 1.5 : 0) + (mas ? Math.min(2, mas.points / 60000) : 0) + (declared.has(id) && tierOf(pi, id, role) === 'T' ? 2 : 0);
      const why = [];
      if (fills.length) why.push(`cubre: ${fills[0]}`);
      why.push(`${Math.round(smooth(o) * 100)}% en pro como ${ROLE_NAME[role]} (${o.g} partidas)`);
      if (mas) why.push(`ya tienes ${Math.round(mas.points / 1000)}k de maestría`);
      else if (alike) why.push('se parece a lo que ya juegas bien');
      cands.push({ id, score, why, t: p });
    }
    out.picks = cands.sort((a, b) => b.score - a.score).slice(0, 4);
    // flex útil: campeones de su línea que también se juegan en otra línea del grupo
    const others = new Set(S.profiles.map((p) => p.role).filter((x) => x !== role));
    const flexC = [];
    for (const c of Object.values(S.champs)) {
      if (poolIds.has(c.key)) continue;
      const fr = flexRoles(c.key);
      if (fr.includes(role) && fr.some((x) => others.has(x))) {
        const o = PM.st.cr.get(`${r}:${c.key}`) || { g: 0, w: 0 };
        if (o.g >= 15) flexC.push({ id: c.key, roles: fr, g: o.g, score: 40 * (smooth(o) - 0.5) + Math.log(1 + o.g) });
      }
    }
    out.flex = flexC.sort((a, b) => b.score - a.score).slice(0, 3);
  } else out.notes.push('Cargando las partidas pro para proponerte campeones…');
  return out;
}

// ---------- vista ----------
const panel = (t, s, b) => `<section class="panel"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function searchBox() {
  const q = norm(S.tm.q);
  if (!q) return '';
  const hits = Object.values(S.champs).filter((c) => norm(c.name).includes(q) || norm(c.nameEn).includes(q)).slice(0, 14);
  return `<div class="tm-hits">${hits.map((c) => `<button class="tm-hit" draggable="true" data-tmdrag="${c.key}" data-tm="add:${c.key}" title="Arrástralo a un tier o púlsalo para añadirlo al tier ${S.tm.add}">${cimg(c.key, 'md')}<small>${esc(c.name)}</small></button>`).join('') || '<small>Sin resultados</small>'}</div>`;
}
// Todos los campeones a la vista (filtrables por clase y por el buscador): arrástralos a un tier o púlsalos para añadirlos al tier elegido
function poolGrid(pi, role) {
  const q = norm(S.tm.q), cls = S.tm.cls || 'all';
  const list = Object.values(S.champs).filter((c) => (cls === 'all' || (c.tags || []).includes(cls)) && (!q || norm(c.name).includes(q) || norm(c.nameEn).includes(q))).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const col = Object.fromEntries(TIERS.map(([t, , c]) => [t, c]));
  const tabs = CLS.map(([k, l]) => `<button class="${cls === k ? 'on' : ''}" data-tm="cls:${k}">${l}</button>`).join('');
  const cells = list.map((c) => {
    const tr = tierOf(pi, c.key, role);
    return `<button class="tm-pc ${tr ? 'has' : ''}" draggable="true" data-tmdrag="${c.key}" data-tm="put:${c.key}" title="${esc(c.name)}${tr ? ' · tier ' + tr : ''} · arrástralo a un tier o púlsalo para añadirlo al tier ${S.tm.add}">${cimg(c.key, 'md')}<small>${esc(c.name)}</small>${tr ? `<i style="--c:${col[tr]}">${tr}</i>` : ''}</button>`;
  }).join('') || '<div class="empty sm">Sin resultados</div>';
  return `<div class="seg wrap tm-cls">${tabs}</div><div class="tm-pool">${cells}</div><p class="hint">${list.length} campeones. Los que ya están en tu lista llevan su letra de tier.</p>`;
}
function tierRow(pi, role, tier, label, color) {
  const ids = listIn(pi, tier, role);
  const chips = ids.map((id) => {
    return `<div class="tm-c" draggable="true" data-tmdrag="${id}" title="${esc(champ(id).name)} · arrástralo a otro tier">${cimg(id, 'md')}<small>${esc(champ(id).name)}</small>
      <div class="tm-fx">${ROLES.filter((ro) => ro !== role).map((ro) => `<button class="${tierOf(pi, id, ro) ? 'on' : ''}" data-tm="fx:${id}:${ro}" title="También lo juego en ${ROLE_NAME[ro]}: ponerlo en esa lista">${ROLE_NAME[ro].slice(0, 3)}</button>`).join('')}</div>
      <button class="x sm" data-tm="del:${id}" title="Quitar">×</button></div>`;
  }).join('') || '<span class="tm-empty">Vacío</span>';
  return `<div class="tm-tier" data-tmdrop="${tier}"><div class="tm-t" style="--c:${color}"><b>${tier}</b><small>${esc(label)}</small></div><div class="tm-cs">${chips}</div><button class="btn tm-add ${S.tm.add === tier ? 'primary' : ''}" data-tm="addto:${tier}" title="Los campeones que busques se añadirán aquí">+ ${tier}</button></div>`;
}
function lineupsHtml() {
  const party = S.party && S.party.length ? S.party : S.profiles.map((_, i) => i);
  const list = lineups(party);
  if (!list.length) return '<div class="empty sm">No sale ningún reparto sin repetir posición. Apuntad al menos 2 campeones en otra posición para que alguien pueda cambiar.</div>';
  const col = Object.fromEntries(TIERS.map(([t, , c]) => [t, c]));
  return `<div class="tm-lus">${list.map((l, k) => `<div class="tm-lu"><header><b>${l.moved ? `${k === 0 ? 'La que mejor sale' : 'Alternativa'} · ${l.moved} ${l.moved === 1 ? 'cambia' : 'cambian'} de puesto` : `Vuestras posiciones habituales${k === 0 ? ' · la que mejor sale' : ''}`}</b><span>${Math.round(l.score * 100)}/100</span></header>
    ${[...l.slots].sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role)).map((x) => `<div class="tm-lur">${roleGlyph(x.role)}<div><b>${esc(S.profiles[x.pi].gameName)}</b><small>${ROLE_NAME[x.role]}${x.role !== mainRole(x.pi) ? ' <em>cambia</em>' : ''}${x.games ? ` · ${x.games} partidas` : ''}</small></div><span class="tm-luc">${x.champs.map((c) => `<span title="${esc(champ(c.id).name)}">${cimg(c.id, 'sm')}${c.tier ? `<i style="--c:${col[c.tier]}">${c.tier}</i>` : ''}</span>`).join('') || '<small>sin campeones</small>'}</span></div>`).join('')}
    <button class="btn" data-tm="lineup:${l.slots.map((x) => `${x.pi}=${x.role}`).join(',')}">Usar en el draft</button></div>`).join('')}</div>
    <p class="hint">La nota sale de los tres mejores campeones de cada uno en ese puesto y de su experiencia en él; pesa más si nadie queda flojo. No mira al rival. Las tier lists se guardan en este ordenador: apuntad aquí las de todos.</p>`;
}
function adviceHtml(pi, role) {
  const A = poolAdvice(pi, role);
  const picks = A.picks.map((x) => `<div class="nw-r">${cimg(x.id, 'md')}<div><b>${esc(champ(x.id).name)}</b><small>${esc(x.why.join(' · '))}</small></div><button class="btn" data-tm="addT:${x.id}" title="Añadir a «Quiero probar»">Quiero probarlo</button></div>`).join('') || '<div class="empty sm">Sin propuestas todavía.</div>';
  const flex = A.flex.map((x) => `<div class="nw-r">${cimg(x.id, 'sm')}<div><b>${esc(champ(x.id).name)}</b> <span class="chip2 ok">flex ${x.roles.map((ro) => ROLE_NAME[ro]).join('/')}</span><small>Aprenderlo te da otra posición para cambiar de línea en el draft (${x.g} partidas pro)</small></div><button class="btn" data-tm="addT:${x.id}">Probar</button></div>`).join('');
  return `${A.notes.map((n) => `<p class="hint">${esc(n)}</p>`).join('')}${A.gaps.length ? `<p class="tm-gap"><b>Te falta cubrir:</b> ${A.gaps.map(esc).join(' · ')}.</p>` : '<p class="tm-gap ok">Tu pool cubre lo básico de la posición.</p>'}
    <h4 class="sub-h">Campeones que te conviene probar <small>según partidas pro, tu maestría y lo que te falta</small></h4>${picks}${flex ? `<h4 class="sub-h">Para flexear</h4>${flex}` : ''}
    <p class="hint">Son sugerencias generales con datos de partidas profesionales, no una garantía: lo que importa es que te guste y lo practiques en normales antes de llevarlo a ranked.</p>`;
}

// ---------- pool automático: el mapa del equipo ----------
// El pool de cada jugador en su posición sale solo de sus partidas y de la tier list que haya apuntado: principal, alternativa y uno por probar
const NODE = { TOP: [28, 22], JUNGLE: [20, 56], MIDDLE: [46, 45], BOTTOM: [72, 83], UTILITY: [46, 90] };
function poolOf(pi, role) {
  const rd = roleData(pi, role), rs = roleStrength(pi, role);
  const level = rs.champs.length >= 3 && rs.score >= 0.5 ? 'ok' : rs.champs.length >= 2 ? 'mid' : 'bad';
  return { rd, rs, level, missing: Math.max(0, 3 - rs.champs.length) };
}
function poolView() {
  const pi = Math.min(S.tm.pi, S.profiles.length - 1);
  const pools = S.profiles.map((p, i) => ({ i, p, P: poolOf(i, p.role) }));
  const node = ({ i, p, P }) => {
    const [x, y] = NODE[p.role] || [50, 50];
    const trio = P.rs.champs.slice(0, 3).map((c) => ({ id: c.id, tier: c.tier, st: (P.rd.champs.find((z) => z.id === c.id) || null) }));
    const cells = trio.map((c) => `<div>${cimg(c.id, 'lg')}<i>${c.st && c.st.g ? pct(c.st.wr) : c.tier || '·'}</i></div>`).join('') + Array.from({ length: P.missing }, () => '<div class="gap">?</div>').join('');
    return `<button class="tp-n ${P.level} ${i === pi ? 'sel' : ''}" style="left:${x}%;top:${y}%" data-tm="open:${i}" title="Ver el detalle y la tier list de ${esc(p.gameName)}"><span class="who">${pimg(i, 'sm')}${esc(p.gameName)} · ${ROLE_NAME[p.role]}</span><span class="trio">${cells}</span></button>`;
  };
  const solid = pools.filter((x) => x.P.level === 'ok').length, gaps = pools.filter((x) => x.P.level !== 'ok');
  const rows = pools.map(({ i, p, P }) => `<button class="tp-r ${P.level}" data-tm="open:${i}"><span class="d"></span><b>${esc(p.gameName)}</b><small>${ROLE_NAME[p.role]}</small><em>${P.level === 'ok' ? 'Pool sólido' : P.missing ? `Faltan ${P.missing}` : 'Justo'}</em></button>`).join('');
  return `<section class="tp"><div class="tp-map"><img src="assets/map_real.jpg" alt=""><div class="tp-fade"></div>${pools.map(node).join('')}</div>
    <div class="tp-left"><div class="kick">Campeones · el pool del equipo</div><h2>Así está vuestra champion pool</h2>
      <p class="lead">Cada jugador en su línea, con sus tres mejores campeones según sus partidas y su tier list. Donde falta recambio, el mapa se tiñe de rojo. ${solid === pools.length ? 'Las cinco posiciones tienen el pool sólido.' : `${solid} de ${pools.length} posiciones tienen el pool sólido${gaps.length ? ` y ${gaps.length} necesitan atención` : ''}.`}</p>
      <div class="tp-rows">${rows}</div><p class="tp-hint">Pulsa a un jugador, en el mapa o en la lista, para ver su detalle y editar su tier list.</p>
      <div class="tp-leg"><span class="ok">Pool sólido</span><span class="mid">Justo</span><span class="bad">Faltan opciones</span></div></div></section>
    ${panel('Cómo repartiros las posiciones', 'Según las tier lists y las partidas de cada uno', lineupsHtml())}`;
}
export function teamView() { loadTeam(); return S.tm.mode === 'list' ? listView() : poolView(); }
function listView() {
  loadTeam();
  const pi = Math.min(S.tm.pi, S.profiles.length - 1), pr = S.profiles[pi];
  const role = S.tm.role || pr.role;
  const tabs = `<div class="seg wrap">${S.profiles.map((p, i) => `<button class="${i === pi ? 'on' : ''}" data-tm="who:${i}">${roleGlyph(p.role)} ${esc(p.gameName)}</button>`).join('')}</div>`;
  const roleTabs = `<div class="seg wrap tm-roles">${ROLES.map((ro) => { const n = declaredIn(pi, ro).length, g = roleData(pi, ro).g; return `<button class="${ro === role ? 'on' : ''}" data-tm="role:${ro}">${roleGlyph(ro)} ${ROLE_NAME[ro]}${ro === pr.role ? ' ★' : ''}<small>${n} en lista · ${g} partidas</small></button>`; }).join('')}</div>`;
  const tl = TIERS.map(([t, l, c]) => tierRow(pi, role, t, l, c)).join('');
  const search = `<div class="tm-search"><input id="tmq" type="search" placeholder="Busca un campeón y se añade al tier ${S.tm.add}…" value="${esc(S.tm.q)}" autocomplete="off"><span class="hint">Pulsar un campeón lo añade a: <b>${S.tm.add}</b> (${esc((TIERS.find((x) => x[0] === S.tm.add) || [])[1] || '')}) · o arrástralo a otro tier</span></div>`;
  return `<div class="btns"><button class="btn" data-tm="mode:pool">‹ Volver al mapa del equipo</button></div>${panel('Tu equipo', 'Una tier list por jugador y posición', `${tabs}${roleTabs}<div class="btns"><button class="btn" data-tm="autofill" title="En cada posición que ha jugado, pone en S/A/B lo que más ha usado y mejor le ha ido, solo en lo que aún no tiene tier">Rellenar con sus partidas (todas las posiciones)</button></div>${role !== pr.role && !pr.sub && !S.demo ? `<p class="hint">La posición habitual de ${esc(pr.gameName)} es ${ROLE_NAME[pr.role]} (★). <button class="btn" data-mainrole-set="${pi}:${role}" title="Quien tenga ahora ${ROLE_NAME[role]} pasa a ${ROLE_NAME[pr.role]}">Hacer ${ROLE_NAME[role]} su posición principal</button></p>` : ''}<p class="hint"><b>Arrastra</b> campeones desde «Todos los campeones» (a la derecha) o entre tiers; suéltalos en la papelera para quitarlos.</p><div class="tm-trash" data-tmdrop="X">🗑 Papelera: suelta aquí para quitar de la lista</div>`)}
    <div class="tm-split">${panel(`${esc(pr.gameName)} · ${ROLE_NAME[role]}`, 'Tier list personal de comodidad', `<div class="tm-tiers">${tl}</div>`)}
    <div class="tm-side">${panel('Todos los campeones', 'Arrástralos a la tier list', `${search}${poolGrid(pi, role)}`)}</div></div>
    ${panel('Cómo repartiros las posiciones', 'Según las tier lists y las partidas de cada uno', lineupsHtml())}
    <span id="tm-adv"></span>${panel('Cómo ampliar la champion pool', `${ROLE_NAME[role]} · el coach te recomienda`, adviceHtml(pi, role))}`;
}
export function teamInput(v) { S.tm.q = v; }
export function teamAction(a) {
  const [k, ...r] = a.split(':'), v = r.join(':');
  const pi = S.tm.pi, role = S.tm.role || mainRole(pi);
  if (k === 'who') { S.tm.pi = +v; S.tm.q = ''; S.tm.role = null; }
  else if (k === 'mode') S.tm.mode = v;
  else if (k === 'open') { S.tm.pi = +v; S.tm.q = ''; S.tm.role = null; S.tm.mode = 'list'; }
  else if (k === 'adv') setTimeout(() => { const e = document.getElementById('tm-adv'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
  else if (k === 'role') S.tm.role = v;
  else if (k === 'lineup') {
    ensureDraft();
    for (const pair of v.split(',')) { const [i, ro] = pair.split('='); S.draft.role[+i] = ro; }
    saveDraft(); S.view = 'draft';
  }
  else if (k === 'addto') S.tm.add = v;
  else if (k === 'add') { setTier(pi, +v, S.tm.add, role); S.tm.q = ''; }
  else if (k === 'addT') setTier(pi, +v, 'T', role);
  else if (k === 'cls') S.tm.cls = v;
  else if (k === 'put') moveTier(pi, +v, S.tm.add, role);
  else if (k === 'autofill') autoFillTiers(pi);
  else if (k === 'drop') { const [tier, id] = v.split(':'); moveTier(pi, +id, tier, role); }
  else if (k === 'del') setTier(pi, +v, null, role);
  else if (k === 'fx') { const [id, r] = v.split(':'); toggleFlexRole(pi, +id, r, role); }
}
