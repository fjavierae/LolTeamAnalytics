// Sección «Equipo»: cada jugador cuenta con qué campeones se siente cómodo (tier list personal S/A/B/C), cuáles quiere probar y cuáles puede flexear.
// El coach lo usa en el draft (nivel y «para practicar») y propone cómo ampliar la champion pool en cada posición.
import { S, ROLES, ROLE_NAME, esc, champ, cimg, roleGlyph } from './core.js';
import { roleData } from './analytics.js';
import { traits } from './plans.js';
import { profOf } from './comp.js';
import { flexRoles } from './draftplan.js';

const KEY = 'lta_team_v1';
export const TIERS = [['S', 'Los que mejor juego', 'var(--gold)'], ['A', 'Cómodo', '#6fe7dc'], ['B', 'Aceptable', '#8fb4ff'], ['C', 'Solo si hace falta', '#8f9bb3'], ['T', 'Quiero probar', '#e8963a']];
const TIER_W = { S: 1, A: 0.8, B: 0.55, C: 0.35 }; // cuánto cuenta cada tier como nivel cuando no hay partidas

S.tm = S.tm || { pi: 0, q: '', add: 'S', loaded: false, data: {} };
S.tm.cls = S.tm.cls || 'all';
const CLS = [['all', 'Todos'], ['Tank', 'Tanque'], ['Fighter', 'Luchador'], ['Mage', 'Mago'], ['Assassin', 'Asesino'], ['Marksman', 'Tirador'], ['Support', 'Soporte']];
const pkey = (pi) => (S.profiles[pi] ? (S.profiles[pi].gameName + '#' + S.profiles[pi].tagLine).toLowerCase() : String(pi));

export function loadTeam() {
  if (S.tm.loaded) return;
  S.tm.loaded = true;
  try { S.tm.data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { S.tm.data = {}; }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S.tm.data)); } catch { /* sin almacenamiento */ } }
const P = (pi) => { loadTeam(); const k = pkey(pi); return S.tm.data[k] || (S.tm.data[k] = { tier: {}, flex: {} }); };

// al arrastrar: el campeón pasa a ese tier (si ya estaba, no cambia); tier 'X' = quitarlo de la lista
export function moveTier(pi, id, tier) {
  const p = P(pi);
  if (tier === 'X') delete p.tier[id]; else if (TIERS.some((t) => t[0] === tier)) p.tier[id] = tier;
  save();
}
export const tierOf = (pi, id) => { const t = P(pi).tier[id]; return t || null; };
export function setTier(pi, id, tier) {
  const p = P(pi);
  if (!tier || p.tier[id] === tier) delete p.tier[id]; else p.tier[id] = tier;
  save();
}
// punto de partida: rellena la tier list con lo que ya has jugado (solo lo que aún no tiene tier); luego tú lo corriges a mano
export function autoFillTiers(pi) {
  const champs = (S.T && S.T.players[pi] ? S.T.players[pi].champs : []).filter((c) => c.g >= 3).sort((a, b) => b.g - a.g);
  let s = 0, n = 0;
  for (const c of champs) {
    if (tierOf(pi, c.id)) continue;
    const t = c.g >= 8 && c.wr >= 0.56 && s < 3 ? 'S' : c.g >= 5 && c.wr >= 0.5 ? 'A' : 'B';
    if (t === 'S') s++;
    setTier(pi, c.id, t); n++;
  }
  return n;
}
export const flexDeclared = (pi, id) => P(pi).flex[id] || [];
export function toggleFlexRole(pi, id, role) {
  const p = P(pi), cur = new Set(p.flex[id] || []);
  if (cur.has(role)) cur.delete(role); else cur.add(role);
  if (cur.size) p.flex[id] = [...cur]; else delete p.flex[id];
  save();
}
// lo que el draft necesita: nivel de comodidad (0-1) declarado, o null; ¿lo quiere probar?
export const comfortOf = (pi, id) => { const t = tierOf(pi, id); return t && TIER_W[t] != null ? TIER_W[t] : null; };
export const wantsToTry = (pi, id) => tierOf(pi, id) === 'T';
export const listIn = (pi, tier) => Object.entries(P(pi).tier).filter(([, t]) => t === tier).map(([id]) => +id);
export const flexList = (pi) => Object.entries(P(pi).flex).map(([id, roles]) => ({ id: +id, roles }));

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

export function poolAdvice(pi) {
  const role = S.profiles[pi].role, r = ROLES.indexOf(role), PM = S.PM;
  const mine = (S.T && S.T.players[pi] ? S.T.players[pi].champs : []).filter((c) => c.g >= 1);
  const solid = mine.filter((c) => c.g >= 5 && c.wr >= 0.47);
  const declared = new Set([...Object.keys(P(pi).tier).map(Number)]);
  const poolIds = new Set([...solid.map((c) => c.id), ...listIn(pi, 'S'), ...listIn(pi, 'A')]);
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
      const score = 40 * (smooth(o) - 0.5) + 1.2 * Math.log(1 + o.g) + (fills.length ? 3 : 0) + (alike ? 1.5 : 0) + (mas ? Math.min(2, mas.points / 60000) : 0) + (declared.has(id) && tierOf(pi, id) === 'T' ? 2 : 0);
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
function poolGrid(pi) {
  const q = norm(S.tm.q), cls = S.tm.cls || 'all';
  const list = Object.values(S.champs).filter((c) => (cls === 'all' || (c.tags || []).includes(cls)) && (!q || norm(c.name).includes(q) || norm(c.nameEn).includes(q))).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const col = Object.fromEntries(TIERS.map(([t, , c]) => [t, c]));
  const tabs = CLS.map(([k, l]) => `<button class="${cls === k ? 'on' : ''}" data-tm="cls:${k}">${l}</button>`).join('');
  const cells = list.map((c) => {
    const tr = tierOf(pi, c.key);
    return `<button class="tm-pc ${tr ? 'has' : ''}" draggable="true" data-tmdrag="${c.key}" data-tm="put:${c.key}" title="${esc(c.name)}${tr ? ' · tier ' + tr : ''} · arrástralo a un tier o púlsalo para añadirlo al tier ${S.tm.add}">${cimg(c.key, 'md')}<small>${esc(c.name)}</small>${tr ? `<i style="--c:${col[tr]}">${tr}</i>` : ''}</button>`;
  }).join('') || '<div class="empty sm">Sin resultados</div>';
  return `<div class="seg wrap tm-cls">${tabs}</div><div class="tm-pool">${cells}</div><p class="hint">${list.length} campeones. Los que ya están en tu lista llevan su letra de tier.</p>`;
}
function tierRow(pi, tier, label, color) {
  const ids = listIn(pi, tier);
  const chips = ids.map((id) => {
    const fr = flexDeclared(pi, id);
    return `<div class="tm-c" draggable="true" data-tmdrag="${id}" title="${esc(champ(id).name)} · arrástralo a otro tier">${cimg(id, 'md')}<small>${esc(champ(id).name)}</small>
      <div class="tm-fx">${ROLES.map((ro) => `<button class="${fr.includes(ro) ? 'on' : ''}" data-tm="fx:${id}:${ro}" title="Puedo jugarlo en ${ROLE_NAME[ro]}">${ROLE_NAME[ro].slice(0, 3)}</button>`).join('')}</div>
      <button class="x sm" data-tm="del:${id}" title="Quitar">×</button></div>`;
  }).join('') || '<span class="tm-empty">Vacío</span>';
  return `<div class="tm-tier" data-tmdrop="${tier}"><div class="tm-t" style="--c:${color}"><b>${tier}</b><small>${esc(label)}</small></div><div class="tm-cs">${chips}</div><button class="btn tm-add ${S.tm.add === tier ? 'primary' : ''}" data-tm="addto:${tier}" title="Los campeones que busques se añadirán aquí">+ ${tier}</button></div>`;
}
function adviceHtml(pi) {
  const A = poolAdvice(pi);
  const picks = A.picks.map((x) => `<div class="nw-r">${cimg(x.id, 'md')}<div><b>${esc(champ(x.id).name)}</b><small>${esc(x.why.join(' · '))}</small></div><button class="btn" data-tm="addT:${x.id}" title="Añadir a «Quiero probar»">Quiero probarlo</button></div>`).join('') || '<div class="empty sm">Sin propuestas todavía.</div>';
  const flex = A.flex.map((x) => `<div class="nw-r">${cimg(x.id, 'sm')}<div><b>${esc(champ(x.id).name)}</b> <span class="chip2 ok">flex ${x.roles.map((ro) => ROLE_NAME[ro]).join('/')}</span><small>Aprenderlo te da otra posición para cambiar de línea en el draft (${x.g} partidas pro)</small></div><button class="btn" data-tm="addT:${x.id}">Probar</button></div>`).join('');
  return `${A.notes.map((n) => `<p class="hint">${esc(n)}</p>`).join('')}${A.gaps.length ? `<p class="tm-gap"><b>Te falta cubrir:</b> ${A.gaps.map(esc).join(' · ')}.</p>` : '<p class="tm-gap ok">Tu pool cubre lo básico de la posición.</p>'}
    <h4 class="sub-h">Campeones que te conviene probar <small>según partidas pro, tu maestría y lo que te falta</small></h4>${picks}${flex ? `<h4 class="sub-h">Para flexear</h4>${flex}` : ''}
    <p class="hint">Son sugerencias generales con datos de partidas profesionales, no una garantía: lo que importa es que te guste y lo practiques en normales antes de llevarlo a ranked.</p>`;
}

export function teamView() {
  loadTeam();
  const pi = Math.min(S.tm.pi, S.profiles.length - 1), pr = S.profiles[pi];
  const tabs = `<div class="seg">${S.profiles.map((p, i) => `<button class="${i === pi ? 'on' : ''}" data-tm="who:${i}">${roleGlyph(p.role)} ${esc(p.gameName)}</button>`).join('')}</div>`;
  const tl = TIERS.map(([t, l, c]) => tierRow(pi, t, l, c)).join('');
  const search = `<div class="tm-search"><input id="tmq" type="search" placeholder="Busca un campeón y se añade al tier ${S.tm.add}…" value="${esc(S.tm.q)}" autocomplete="off"><span class="hint">Pulsar un campeón lo añade a: <b>${S.tm.add}</b> (${esc((TIERS.find((x) => x[0] === S.tm.add) || [])[1] || '')}) · o arrástralo a otro tier</span></div>`;
  return `${panel('Tu equipo', 'Cuéntale al coach con qué os sentís cómodos', `${tabs}<div class="btns"><button class="btn" data-tm="autofill" title="Pone en S/A/B lo que más has jugado y mejor te ha ido, solo en lo que aún no tiene tier">Rellenar con mis partidas</button></div><p class="hint"><b>Arrastra</b> campeones desde «Todos los campeones» (a la derecha) o entre tiers; suéltalos en la papelera para quitarlos.</p><div class="tm-trash" data-tmdrop="X">🗑 Papelera: suelta aquí para quitar de la lista</div>`)}
    <div class="tm-split">${panel(`${esc(pr.gameName)} · ${ROLE_NAME[pr.role]}`, 'Tier list personal de comodidad', `<div class="tm-tiers">${tl}</div>`)}
    <div class="tm-side">${panel('Todos los campeones', 'Arrástralos a la tier list', `${search}${poolGrid(pi)}`)}</div></div>
    ${panel('Cómo ampliar la champion pool', `${ROLE_NAME[pr.role]} · el coach te recomienda`, adviceHtml(pi))}`;
}
export function teamInput(v) { S.tm.q = v; }
export function teamAction(a) {
  const [k, ...r] = a.split(':'), v = r.join(':');
  const pi = S.tm.pi;
  if (k === 'who') { S.tm.pi = +v; S.tm.q = ''; }
  else if (k === 'addto') S.tm.add = v;
  else if (k === 'add') { setTier(pi, +v, S.tm.add); S.tm.q = ''; }
  else if (k === 'addT') setTier(pi, +v, 'T');
  else if (k === 'cls') S.tm.cls = v;
  else if (k === 'put') moveTier(pi, +v, S.tm.add);
  else if (k === 'autofill') autoFillTiers(pi);
  else if (k === 'drop') { const [tier, id] = v.split(':'); moveTier(pi, +id, tier); }
  else if (k === 'del') setTier(pi, +v, null);
  else if (k === 'fx') { const [id, role] = v.split(':'); toggleFlexRole(pi, +id, role); }
}
