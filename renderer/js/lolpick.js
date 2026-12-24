// Pantalla de draft «como el LoL»: tu equipo a un lado, el rival al otro y en el centro solo la rejilla de campeones.
// Todo lo demás (sugerencias, por qué, detalles, análisis del coach) está en botones junto a cada jugador y en paneles laterales.
// Los campeones se colorean por comodidad (tu tier list y tus partidas) y por cómo van contra la composición rival.
import { playsRole } from './roomfit.js';
import { S, ROLES, ROLE_NAME, esc, champ, cimg, roleGlyph, roleOrder, splash } from './core.js';
import { roleOf, inParty, analyzeDraft } from './analytics.js';
import { banSuggest } from './comp.js';
import { advise } from './advisor.js';
import { evaluatePlans, activePlan, contributes, planName, planIcon, PLAN_KEYS, styleOf, advantage } from './plans.js';
import { LESSONS } from './learn.js';
import { tierOf, setTier } from './team.js';
import { timeLeft } from './lcu.js';
import { loadBar } from './loadout.js';

S.dui = S.dui || { side: null, i: null, q: '', role: 'ALL', sg: null, coach: false, ctab: 'now', sort: 'sug', only: null, dismiss: [] };
S.dui.dismiss = S.dui.dismiss || [];
const pc = (v) => Math.round(v * 100) + '%';

// ---------- voz: el coach lee la sugerencia ----------
export function speak(text) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices(), es = voices.find((v) => /^es(-|_)ES/i.test(v.lang)) || voices.find((v) => /^es/i.test(v.lang));
    if (es) u.voice = es;
    u.lang = (es && es.lang) || 'es-ES'; u.rate = 1.02; u.pitch = 1;
    synth.speak(u);
    return true;
  } catch { return false; }
}
export const stopSpeak = () => { try { window.speechSynthesis.cancel(); } catch { /* sin voz */ } };

// ---------- estado auxiliar ----------
const myPi = () => { if (S.lcu && S.lcu.state === 'select' && S.lcu.mePi != null && inParty(S.lcu.mePi)) return S.lcu.mePi; if (S.held) return S.held.mePi; if (S.me != null) return S.me; const k = S.profiles.findIndex((_, x) => inParty(x)); return k >= 0 ? k : 0; };
export function planEval() {
  const members = S.party && S.party.length ? S.party : [myPi()];
  const ev = evaluatePlans(S.draft.ours, S.draft.theirs, members);
  return { ev, ap: activePlan(ev) };
}
export const planNow = () => { const ap = planEval().ap; return ap.none ? null : ap.cur.key; }; // null = sin plan (no sois premade de 5 y nadie ha elegido uno)
// casilla activa: la que se está rellenando con la rejilla (por defecto tu hueco o el primero libre)
export function activeSlot() {
  const d = S.draft, U = S.dui;
  if (U.side && U.i != null) return { side: U.side, i: U.i };
  const me = myPi();
  // en un champ select de verdad, mientras no bloquees, la rejilla sigue siendo para tu campeón
  if (!d.ours[me] || (S.lcu && S.lcu.state === 'select' && S.lcu.mePi === me && !S.lcu.locked)) return { side: 'ours', i: me };
  const free = S.profiles.findIndex((_, k) => !d.ours[k] && inParty(k));
  if (free >= 0) return { side: 'ours', i: free };
  const fe = d.theirs.findIndex((x) => !x);
  return { side: 'theirs', i: fe >= 0 ? fe : 0 };
}
const slotRole = (side, i) => (side === 'ours' ? roleOf(i) : ROLES[i]);
const takenSet = () => new Set([...S.draft.ours, ...S.draft.theirs, ...(S.draft.bans || [])].filter(Boolean));

// ---------- clasificación por colores: comodidad y encaje contra el rival ----------
const COMFORT = { high: 'Cómodo', mid: 'Normal', low: 'Poco usado', try: 'Quieres probarlo' };
let clsKey = '', clsVal = new Map();
export function classifyFor(i) {
  const key = JSON.stringify([i, S.draft.ours, S.draft.theirs, S.draft.bans, S.draft.role, S.draft.flex, S.dplan, S.party, S.tm && S.tm.data, S.PM ? 1 : 0]);
  if (key === clsKey) return clsVal;
  const map = new Map(), R = advise(i, S.draft, { plan: planNow(), n: 3 });
  if (R.ok) {
    // «va bien / mal contra su composición» es relativo a los demás candidatos de la línea: lo que cada uno hace contra los rivales ya elegidos
    const sorted = R.all.map((x) => x.vsFoe).sort((a, b) => a - b), at = (p) => sorted[Math.floor(p * (sorted.length - 1))] || 0;
    const hi = at(0.75), lo = at(0.2), foes = S.draft.theirs.some(Boolean);
    for (const x of R.all) {
      const tr = tierOf(i, x.id, R.role);
      let comfort = null;
      if (tr === 'S' || tr === 'A') comfort = 'high'; else if (tr === 'B') comfort = 'mid'; else if (tr === 'C') comfort = 'low'; else if (tr === 'T') comfort = 'try';
      else if (x.P.g >= 5 && x.P.sm >= 0.54) comfort = 'high'; else if (x.P.g >= 3) comfort = 'mid'; else if (x.P.g >= 1) comfort = 'low';
      const vs = !foes ? 'ok' : x.vsFoe >= hi && x.vsFoe > 0.4 ? 'good' : x.vsFoe <= lo && lo < hi ? 'bad' : 'ok';
      map.set(x.id, { comfort, vs, tr, row: x, score: x.fit });
    }
  }
  clsKey = key; clsVal = map;
  return map;
}
function whyLines(i, x) {
  const plan = planNow(), ap = plan ? contributes(plan, x.id) : [], why = [], e = x.ev;
  // primero lo que hace contra ELLOS, luego lo que aporta a los vuestros y al final vuestra experiencia
  if (e) why.push(...e.answers.slice(0, 2));
  if (x.lane && x.lane.g >= 3 && x.lane.wr >= 0.51) why.push(`${x.lane.duo ? 'dúo contra ' + x.lane.duo.foes.map((k) => champ(k).name).join(' + ') : 'gana la línea a ' + champ(x.lane.foe).name}: ${pc(x.lane.wr)}`);
  if (e) why.push(...e.synergies.slice(0, 1));
  if (e && e.brings.length) why.push(`aporta ${e.brings.slice(0, 2).join(' y ')}`);
  if (ap.length) why.push(`aporta ${ap[0]} al plan ${planName(plan)}`);
  if (x.P.g) why.push(`${pc(x.P.wr)} en ${x.P.g} partidas tuyas`); else if (x.P.mas) why.push(`${Math.round(x.P.mas.points / 1000)}k de maestría`);
  if (!why.length && e) why.push(...e.why.slice(0, 1));
  if (e && e.weak.length) why.push('ojo: ' + e.weak[0]);
  return why;
}
// sugerencias agrupadas por color
export function suggestGroups(i) {
  const cls = classifyFor(i), all = [...cls.entries()].map(([id, c]) => ({ id, ...c })).sort((a, b) => b.score - a.score);
  const isC = (c) => c.comfort === 'high' || c.comfort === 'mid';
  const vsRank = { good: 2, ok: 1, bad: 0 };
  const g = {
    top: all.slice(0, 5), // lo mejor para este draft, lo uses o no
    try: all.filter((c) => c.comfort === 'try').sort((a, b) => vsRank[b.vs] - vsRank[a.vs] || b.score - a.score).slice(0, 6),
    best: all.filter((c) => isC(c) && c.vs !== 'bad').slice(0, 5),
    warn: all.filter((c) => isC(c) && c.vs === 'bad').slice(0, 3),
    learn: all.filter((c) => c.vs === 'good' && !isC(c)).slice(0, 4),
    avoid: all.filter((c) => c.vs === 'bad' && c.comfort !== 'high').slice(0, 3),
  };
  return { g, total: all.length, ok: all.length > 0 };
}
export function suggestText(i) {
  const role = ROLE_NAME[roleOf(i)], { g, ok } = suggestGroups(i);
  if (!ok) return `Todavía no tengo una sugerencia clara para ${role}.`;
  const first = g.top[0];
  if (!first) return `Para ${role} no veo nada claro todavía.`;
  const rest = g.best.filter((x) => x.id !== first.id).slice(0, 2).map((x) => champ(x.id).name);
  const tryGood = g.try.find((x) => x.vs === 'good' && x.id !== first.id);
  return `Para ${role} te sugiero ${champ(first.id).name}. ${whyLines(i, first.row).slice(0, 2).join('. ')}.${rest.length ? ` De los que ya juegas: ${rest.join(' y ')}.` : ''}${tryGood ? ` De los que querías probar, ${champ(tryGood.id).name} va bien contra su composición.` : ''}${g.avoid.length ? ` Evita ${champ(g.avoid[0].id).name} contra esta composición.` : ''}`;
}

// ---------- tarjetas de jugador con sus botones ----------
// Los mismos cuatro iconos en todas las tarjetas (arriba a la derecha): sugerir, por qué, ficha y quitar. Los que no aplican salen apagados.
function card(side, i, act) {
  const id = side === 'ours' ? S.draft.ours[i] : S.draft.theirs[i], role = slotRole(side, i);
  const party = side === 'ours' ? inParty(i) : false;
  const sub = side === 'ours' ? (party ? S.profiles[i].gameName : 'Aleatorio') : ROLE_NAME[role];
  const on = act.side === side && act.i === i, me = side === 'ours' && i === myPi();
  const flex = side === 'ours' && S.draft.flex && S.draft.flex[i];
  const ic = (attr, glyph, title, enabled) => `<button class="lp-i ${enabled ? '' : 'off'}" ${enabled ? attr : 'tabindex="-1"'} title="${title}">${glyph}</button>`;
  const icons = [
    side === 'theirs' && id && S.draft.ours[myPi()] ? ic(`data-lo="vs:${id}"`, '⚔', 'Ver tu matchup contra él: runas, build y consejos', true)
      : ic(`data-dui="sg:ours:${i}"`, '💡', 'Sugerir: qué elegir (con colores) y escucharlo en voz alta', side === 'ours' && party),
    ic(`data-ck="why:${id}"`, '?', 'Por qué: cómo encaja con tu equipo y contra el rival', !!id),
    ic(`data-ck="${id}"`, 'i', 'Ficha: habilidades, consejos, runas y build', !!id),
    ic(`data-clear="${side}:${i}"`, '×', 'Quitar este campeón', !!id),
  ].join('');
  const name = id ? champ(id).name : side === 'ours' ? sub : ROLE_NAME[role];
  const line = id ? (side === 'ours' ? `${sub} · ${ROLE_NAME[role]}` : ROLE_NAME[role]) : on ? 'Eligiendo' : side === 'ours' ? ROLE_NAME[role] : 'Pulsa para rellenar';
  return `<div class="lp-slot ${on ? 'on' : ''} ${me ? 'me' : ''}">
    <div class="lp-card ${id ? '' : 'empty'}" data-dui="slot:${side}:${i}" title="${id ? esc(champ(id).name) : 'Pulsa para rellenar esta línea con la rejilla'}">
      ${id ? `<span class="cx-art" style="background-image:url(https://ddragon.leagueoflegends.com/cdn/img/champion/centered/${esc(champ(id).id)}_0.jpg)"></span>` : ''}
      <span class="cx-face">${id ? cimg(id, 'lg') : roleGlyph(role)}</span>
      <span class="cx-n"><b>${esc(name)}</b><small>${esc(line)}${me ? ' <u>TÚ</u>' : ''}</small>${flex ? `<small class="cs-fx">Flex → ${ROLE_NAME[role]}</small>` : ''}</span>
      <div class="lp-ic">${icons}</div>
    </div>${side === 'ours' ? `<label class="lp-role" title="Si te han flexeado a otra posición, cámbiala aquí: las sugerencias se recalculan para esa posición">Posición <select class="sel xs" data-drole="${i}">${ROLES.map((r) => `<option value="${r}" ${roleOf(i) === r ? 'selected' : ''}>${ROLE_NAME[r]}</option>`).join('')}</select></label>` : ''}</div>`;
}

// ---------- rejilla de campeones ----------
const fitsRole = (id, role) => playsRole(id, role);
function grid(act, strip = '') {
  const U = S.dui, q = U.q.trim().toLowerCase(), taken = takenSet();
  const mine = act.side === 'ours' && inParty(act.i), cls = mine ? classifyFor(act.i) : new Map();
  let list = Object.values(S.champs).filter((c) => (!q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)) && (U.role === 'ALL' || fitsRole(c.key, U.role)));
  if (mine && U.only === 'comfort') list = list.filter((c) => { const k = cls.get(c.key); return k && (k.comfort === 'high' || k.comfort === 'mid'); });
  if (mine && U.only === 'good') list = list.filter((c) => { const k = cls.get(c.key); return k && k.vs === 'good'; });
  list.sort((a, b) => {
    if (mine && U.sort === 'sug') { const ka = cls.get(a.key), kb = cls.get(b.key); if (ka || kb) return (kb ? kb.score : -99) - (ka ? ka.score : -99) || a.name.localeCompare(b.name, 'es'); }
    return a.name.localeCompare(b.name, 'es');
  });
  const cells = list.map((c) => {
    const dead = taken.has(c.key), k = cls.get(c.key);
    const cf = k && k.comfort ? 'cf-' + k.comfort : '', vs = k ? 'vs-' + k.vs : '';
    const tip = k ? `${c.name}${k.comfort ? ' · ' + COMFORT[k.comfort] + (k.tr ? ' (tier ' + k.tr + ')' : '') : ''}${k.vs === 'good' ? ' · va bien contra su composición' : k.vs === 'bad' ? ' · va mal contra su composición' : ''}` : c.name;
    return `<button class="lp-c ${dead ? 'dead' : ''} ${cf} ${vs}" ${dead ? 'disabled' : `data-dui="pick:${c.key}"`} title="${esc(tip)}">${cimg(c.key, 'md')}<small>${esc(c.name)}</small>${k && k.vs !== 'ok' ? `<em class="vsd ${k.vs}">${k.vs === 'good' ? '▲' : '▼'}</em>` : ''}</button>`;
  }).join('') || '<div class="empty sm">Sin resultados</div>';
  const tabs = [['ALL', 'Todos'], ...ROLES.map((r) => [r, ROLE_NAME[r]])].map(([r, l]) => `<button class="${U.role === r ? 'on' : ''}" data-dui="role:${r}" title="${l}">${r === 'ALL' ? l : roleGlyph(r)}</button>`).join('');
  const who = act.side === 'ours' ? (inParty(act.i) ? (act.i === myPi() ? 'Tú' : S.profiles[act.i].gameName) : 'Aleatorio') : 'Rival';
  const legend = mine ? '<div class="lp-leg"><span class="cf-high">Cómodo</span><span class="cf-mid">Normal</span><span class="cf-low">Poco usado</span><span class="cf-try">Probar</span><span class="vsg">▲ bueno vs su compo</span><span class="vsb">▼ malo</span></div>' : '';
  const filters = mine ? `<span class="lp-fl"><button class="${U.sort === 'sug' ? 'on' : ''}" data-dui="sort:${U.sort === 'sug' ? 'az' : 'sug'}" title="Ordena la rejilla por lo que se te sugiere">${U.sort === 'sug' ? 'Sugeridos' : 'A-Z'}</button><button class="${U.only === 'comfort' ? 'on' : ''}" data-dui="only:comfort" title="Solo campeones con los que te sientes cómodo">Cómodos</button><button class="${U.only === 'good' ? 'on' : ''}" data-dui="only:good" title="Solo los que van bien contra su composición">Buenos vs compo</button></span>` : '';
  return `<div class="lp-center">
    <div class="lp-top"><div class="lp-for"><small>Elige campeón para</small><b>${esc(who)} · ${ROLE_NAME[slotRole(act.side, act.i)]}</b></div>
      <input id="dq" type="search" class="lp-q" placeholder="Buscar campeón…" value="${esc(U.q)}" autocomplete="off"></div>
    ${strip}<div class="lp-tabs">${tabs}${filters}</div>${legend}
    <div class="lp-grid">${cells}</div></div>`;
}

// ---------- pantalla completa ----------
// ---------- fases del draft: 1 Baneos · 2 Picks · 3 Análisis del coach ----------
// Con el cliente conectado la fase la dice el cliente; sin él, empieza en baneos y pasa a picks cuando hay algo elegido. Se puede cambiar a mano.
export function draftPhase() {
  const U = S.dui, d = S.draft;
  if (U.phaseSel) return U.phaseSel;
  if (S.lcu && S.lcu.state === 'select' && S.lcu.ph) return S.lcu.ph;
  const picks = d.ours.filter(Boolean).length + d.theirs.filter(Boolean).length;
  if (picks === 0 && (d.bans || []).length < 6) return 'ban';
  return 'pick';
}
function phaseTabs(cur) {
  const mine = S.draft.ours[myPi()];
  const t = [['ban', '1', 'Baneos', 'Qué banear'], ['pick', '2', 'Picks', 'Qué elegir'], ['analysis', '3', 'Análisis', 'El análisis del coach']];
  return `<div class="lp-ph">${t.map(([k, n, l, s]) => `<button class="${cur === k ? 'on' : ''}" data-dui="phase:${k}" title="${s}"><i>${n}</i><b>${l}</b></button>`).join('')}</div>${cur === 'pick' && mine ? `<div class="lp-next"><span>✔ Ya has elegido <b>${esc(champ(mine).name)}</b>.</span><button class="btn primary" data-dui="phase:analysis">Ver análisis del coach →</button></div>` : ''}`;
}
// centro en la fase de baneos: qué banear, en claro, con el motivo de cada uno
function banCenter() {
  const d = S.draft, A = analyzeDraft(d.ours, d.theirs), plan = planNow();
  const list = banSuggest(d.theirs, d.ours, A.bans || [], 8, plan);
  const banned = (d.bans || []);
  const cards = list.map((b, k) => `<div class="bn-r"><span class="bn-n">${k + 1}</span>${cimg(b.id, 'md')}<div><b>${esc(champ(b.id).name)}</b><ul>${b.why.slice(0, 3).map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>${banned.includes(b.id) ? '<span class="chip2 bad">Baneado</span>' : `<button class="btn" data-dui="ban:${b.id}" title="Márcalo como baneado en el draft">Marcar baneado</button>`}</div>`).join('') || '<div class="empty sm">Sin datos para recomendar bans todavía.</div>';
  const q = S.dui.q.trim().toLowerCase();
  const found = q ? Object.values(S.champs).filter((c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)).slice(0, 14) : [];
  const search = `<input id="dq" type="search" class="lp-q" placeholder="Buscar otro campeón para marcarlo como baneado…" value="${esc(S.dui.q)}" autocomplete="off">${found.length ? `<div class="bn-found">${found.map((c) => `<button class="lp-c ${banned.includes(c.key) ? 'dead' : ''}" data-dui="ban:${c.key}" title="${esc(c.name)}">${cimg(c.key, 'md')}<small>${esc(c.name)}</small></button>`).join('')}</div>` : ''}`;
  return `<div class="lp-center"><div class="lp-top"><div class="lp-for"><small>Fase de baneos</small><b>Qué banear</b></div></div>
    <p class="hint">${plan ? `Ordenados para el plan <b>${esc(planName(plan))}</b>: lo que más perjudica a vuestra composición, lo que el rival necesita y` : 'Sin plan elegido: lo más fuerte ahora, lo que daría sinergias al rival y'} lo que más os cuesta. Es un consejo, no una regla.</p>
    <div class="bn-list">${cards}</div>
    <div class="bn-have"><b>Baneados:</b> ${banned.length ? banned.map((id) => `<button class="bn-ic" data-dui="unban:${id}" title="${esc(champ(id).name)} · pulsa para quitarlo">${cimg(id, 'sm')}</button>`).join('') : '<span class="dim">ninguno todavía</span>'}</div>
    ${search}</div>`;
}
// centro en la fase de picks: primero lo sugerido (claro), luego la rejilla
function pickCenter(act) {
  const mine = act.side === 'ours' && inParty(act.i);
  let strip = '';
  if (mine) {
    const G = suggestGroups(act.i), own = G.g.best.find((x) => !G.g.top.slice(0, 3).some((y) => y.id === x.id));
    const top = [...G.g.top.slice(0, 3), ...(own ? [own] : [])];
    if (top.length) {
      const foes = S.draft.theirs.some(Boolean);
      // lo que comparten todas se dice una sola vez arriba; en cada tarjeta, lo que la distingue de las demás
      const whys = top.map((x) => whyLines(act.i, x.row)), common = top.length > 1 ? whys[0].filter((w) => !w.startsWith('ojo:') && whys.every((l) => l.includes(w))) : [];
      const card1 = (x, k) => {
        const why = whys[k], good = why.filter((w) => !w.startsWith('ojo:') && !common.includes(w)).slice(0, 2), bad = why.find((w) => w.startsWith('ojo:'));
        const tag = x.comfort ? `<em class="lp-cf cf-${x.comfort}">${COMFORT[x.comfort]}</em>` : '<em class="lp-cf">No lo usas</em>';
        return `<button class="lp-sgc ${k === 0 ? 'first' : ''}" data-dui="pick:${x.id}" title="Pulsa para elegirlo">${cimg(x.id, 'md')}<span><b>${esc(champ(x.id).name)}</b>${tag}${good.map((w) => `<i>${esc(w)}</i>`).join('')}${bad ? `<i class="dn">${esc(bad)}</i>` : ''}</span></button>`;
      };
      strip = `<div class="lp-sg"><div class="lp-sgh"><small>${foes ? 'Lo mejor contra su composición' : 'Lo mejor para vuestro equipo'}</small><button class="lnk" data-dui="sg:ours:${act.i}">Ver más y por qué</button></div>${common.length ? `<p class="lp-all"><b>Cualquiera de estos:</b> ${common.map(esc).join(' · ')}</p>` : ''}<div class="lp-sgs">${top.map(card1).join('')}</div></div>`;
    }
  }
  return grid(act, strip); // la sugerencia va DENTRO de la columna central (si no, rompe las tres columnas)
}
// centro en la fase de análisis: el análisis del coach, dentro de la pantalla (sin ventanas flotantes)
function analysisCenter(bodies) {
  const U = S.dui, tabs = [['now', 'Plan y bans'], ['report', 'Informe del draft'], ['team', 'Equipo y líneas'], ['analysis', 'Estimación']].map(([k, l]) => `<button class="${U.ctab === k ? 'on' : ''}" data-dui="ctab:${k}">${l}</button>`).join('');
  return `<div class="lp-center lp-an"><div class="lp-tabs">${tabs}</div><div class="lp-anb">${bodies && bodies[U.ctab] ? bodies[U.ctab]() : ''}</div></div>`;
}

export function lolBoard(extraBanner, bodies, rerender = () => {}) {
  const act = activeSlot(), ph = draftPhase();
  const left = roleOrder().map((i) => card('ours', i, act)).join('');
  const right = ROLES.map((_, i) => card('theirs', i, act)).join('');
  const center = ph === 'ban' ? banCenter() : ph === 'analysis' ? analysisCenter(bodies) : pickCenter(act);
  // en vivo se sabe cuántos bans son vuestros (si alguien no banea, su hueco queda vacío); a mano, los 5 primeros
  const bans = S.draft.bans || [], mineN = S.lcu && S.lcu.state === 'select' && S.draft.banMine != null ? S.draft.banMine : 5;
  const slot = (id) => `<span class="cx-ban ${id ? 'done' : ''}">${id ? cimg(id, 'md') : ''}</span>`;
  const slots = [bans.slice(0, mineN), bans.slice(mineN)].flatMap((side) => Array.from({ length: 5 }, (_, i) => slot(side[i])));
  const left2 = timeLeft();
  const head = `<header class="cx-top lv"><div class="cx-bans mine"><small>Baneados</small><div>${slots.slice(0, 5).join('')}</div></div><div class="cx-head"><small>Selección de campeón</small><h2>${ph === 'ban' ? 'Fase de baneos' : ph === 'analysis' ? 'Análisis del coach' : 'Elige campeón'}</h2>${left2 != null ? `<div class="cx-time"><b id="lv-time">${left2}</b></div>` : ''}</div><div class="cx-bans foe"><small>&nbsp;</small><div>${slots.slice(5).join('')}</div></div></header>`;
  return `<div class="lp-wrap lp-live">${extraBanner || ''}${head}${phaseTabs(ph)}${loadBar(rerender)}${adaptPopup()}
    <div class="lp-layout"><aside class="lp-col"><h4>Tu equipo</h4>${left}</aside>${center}<aside class="lp-col foe"><h4>Rival</h4>${right}</aside></div></div>${planChooser()}`;
}

// ---------- elegir al principio el equipo que se quiere jugar (solo cuando sois 5) ----------
const PLAN_FACE = { engage: 89, poke: 101, protect: 117, pick: 412, dive: 164, split: 114 };
export function planChooser() {
  const d = S.draft, five = S.party && S.party.length === 5;
  if (!five || d.planChosen || d.ours.some(Boolean) || d.theirs.some(Boolean)) return '';
  const cards = PLAN_KEYS.map((k) => {
    const L = LESSONS.find((l) => l.id === k), win = (L && L.strong ? L.strong[0] : ''), weak = (L && L.weak ? L.weak[0] : '');
    return `<button class="pl-ch" data-dui="plan0:${k}" style="--a:url('${splash(PLAN_FACE[k], 'loading')}')"><div class="pl-h"><span class="pl-i">${planIcon(k)}</span><b>${esc(planName(k))}</b></div><p>${esc(L ? L.idea : '')}</p><small class="up">Fuerte: ${esc(win)}</small><small class="dn">Débil: ${esc(weak)}</small></button>`;
  }).join('');
  return `<div class="lp-modal"><div class="lp-mc"><header><small>Antes de empezar</small><h3>¿Qué equipo queréis jugar?</h3><p>Los bans y los picks que os proponga el coach se orientarán a este estilo. Luego os avisará si el rival juega algo contra lo que convenga adaptarse.</p></header>
    <div class="pl-chs">${cards}</div><div class="btns"><button class="btn" data-dui="plan0:auto">Decidir sobre la marcha (automático)</button></div></div></div>`;
}
// aviso en pleno draft: el rival ha formado un estilo y conviene adaptar el plan
export function adaptPopup() {
  const { ap } = planEval();
  if (!ap.switchTo) return '';
  const E = styleOf(S.draft.theirs);
  const key = `${ap.cur.key}>${ap.switchTo.key}|${E ? E.key : ''}`;
  if (S.dui.dismiss.includes(key)) return '';
  const why = ap.switchTo.adv > 0 ? 'tiene ventaja contra su estilo' : 'encaja mejor con lo que ya habéis elegido';
  return `<div class="lp-pop"><div><b>${E ? `Ellos juegan ${esc(planName(E.key))}.` : 'Ha cambiado el draft.'}</b> Os conviene adaptaros: pasar de <b>${esc(planName(ap.cur.key))}</b> a <b>${esc(planName(ap.switchTo.key))}</b> (${why}).</div>
    <div class="btns"><button class="btn primary" data-dui="plan:${ap.switchTo.key}">Cambiar a ${esc(planName(ap.switchTo.key))}</button><button class="btn" data-dui="dismiss:${esc(key)}">Seguir con ${esc(planName(ap.cur.key))}</button></div></div>`;
}

// ---------- panel de sugerencia (con colores y voz) ----------
export function sgDrawer() {
  const U = S.dui;
  if (!U.sg) return '';
  const i = U.sg.i, role = ROLE_NAME[roleOf(i)], who = i === myPi() ? 'Tú' : S.profiles[i].gameName, { g, ok } = suggestGroups(i);
  const row = (x, k, cls) => `<div class="sg-o ${cls}"><span class="sg-n">${k}</span>${cimg(x.id, 'md')}<div><b>${esc(champ(x.id).name)}</b>${x.tr ? `<em class="tr tr-${x.tr}">tier ${x.tr}</em>` : ''}<em class="vs-tag ${x.vs}">${x.vs === 'good' ? '▲ bien contra su composición' : x.vs === 'bad' ? '▼ mal contra su composición' : '● neutro contra su composición'}</em><ul>${whyLines(i, x.row).slice(0, 3).map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
      <div class="sg-t">${['S', 'A', 'B'].map((t) => `<button class="${x.tr === t ? 'on' : ''}" data-dui="tier:${i}:${x.id}:${t}" title="Ponerlo en tu tier ${t}">${t}</button>`).join('')}</div></div>
      <div class="sg-b"><button class="btn primary" data-set="ours:${i}:${x.id}">Elegir</button><button class="btn" data-ck="why:${x.id}">Por qué</button></div></div>`;
  const sec = (title, sub, list, cls) => (list.length ? `<h4 class="sg-h ${cls}">${title} <small>${sub}</small></h4>${list.map((x, k) => row(x, k + 1, cls)).join('')}` : '');
  const body = ok
    ? sec(S.draft.theirs.some(Boolean) ? 'Lo mejor contra su composición' : 'Lo mejor para vuestro equipo', 'por lo que aporta en este draft, lo uses o no', g.top, 'good') + sec('Los que quieres probar', 'de tu lista «quiero probar», con cómo van contra su composición', g.try, 'try') + sec('Tus mejores', 'de los que ya juegas, los que mejor encajan', g.best, 'good') + sec('Cómodos, pero ojo', 'van mal contra su composición', g.warn, 'warn') + sec('Para probar', 'buenos contra su composición aunque no los uses', g.learn, 'learn') + sec('Evitar', 'van mal contra su composición', g.avoid, 'bad')
    : '<div class="empty sm">Aún no hay datos para sugerir: elige rivales o fija tu línea.</div>';
  return `<aside class="sgdock"><header><div><small>Sugerencias del coach</small><h3>${esc(who)} · ${role}</h3></div><button class="ck-x" data-dui="sgclose" title="Cerrar (Esc)">×</button></header>
    <div class="sg-body"><div class="btns"><button class="btn primary" data-dui="speak:${i}">🔊 Escuchar sugerencia</button><button class="btn" data-dui="speakstop">Parar</button><button class="btn" data-view="team">Mi tier list</button></div>
      ${body}
      <p class="hint">${planNow() ? `Plan activo: <b>${esc(planName(planNow()))}</b>. ` : ''}${'Orden: lo que hace contra sus campeones y lo que aporta a los vuestros; tu comodidad solo desempata entre opciones parecidas.'} Pulsa S, A o B para ponerlo en tu tier list sin salir del draft.</p></div></aside>`;
}

// ---------- panel del coach (plan, bans, equipo y análisis) ----------
export function coachDrawer(bodies) {
  const U = S.dui;
  if (!U.coach) return '';
  const tabs = [['now', 'Plan y bans'], ['team', 'Equipo y líneas'], ['analysis', 'Análisis']].map(([k, l]) => `<button class="${U.ctab === k ? 'on' : ''}" data-dui="ctab:${k}">${l}</button>`).join('');
  return `<aside class="coachdock"><header><div><small>Coach</small><h3>Análisis del draft</h3></div><button class="ck-x" data-dui="coachclose" title="Cerrar (Esc)">×</button></header>
    <nav class="ck-tabs ct3">${tabs}</nav><div class="cd-body">${bodies[U.ctab] ? bodies[U.ctab]() : ''}</div></aside>`;
}

// ---------- acciones ----------
export function duiAction(a, ctl) {
  const [k, ...r] = a.split(':'), U = S.dui;
  if (k === 'slot') { U.side = r[0]; U.i = +r[1]; }
  else if (k === 'pick') {
    const act = activeSlot(), id = +r[0];
    if (act.side === 'ours') S.draft.ours[act.i] = id; else S.draft.theirs[act.i] = id;
    U.side = null; U.i = null; ctl.save();
  } else if (k === 'role') U.role = r[0];
  else if (k === 'sort') U.sort = r[0];
  else if (k === 'only') U.only = U.only === r[0] ? null : r[0];
  else if (k === 'sg') { U.sg = { side: r[0], i: +r[1] }; U.coach = false; ctl.closeCk(); }
  else if (k === 'sgclose') { U.sg = null; stopSpeak(); }
  else if (k === 'speak') speak(suggestText(+r[0]));
  else if (k === 'speakstop') stopSpeak();
  else if (k === 'coach') { U.phaseSel = 'analysis'; U.sg = null; ctl.closeCk(); }
  else if (k === 'coachclose') U.coach = false;
  else if (k === 'ctab') U.ctab = r[0];
  else if (k === 'phase') { U.phaseSel = r[0]; U.sg = null; U.coach = false; ctl.closeCk(); }
  else if (k === 'ban') { const id = +r[0]; S.draft.bans = S.draft.bans || []; if (!S.draft.bans.includes(id)) S.draft.bans.push(id); U.q = ''; ctl.save(); }
  else if (k === 'unban') { S.draft.bans = (S.draft.bans || []).filter((x) => x !== +r[0]); ctl.save(); }
  else if (k === 'tier') setTier(+r[0], +r[1], r[2], roleOf(+r[0]));
  else if (k === 'plan0') { S.dplan = r[0] === 'auto' ? 'auto' : r[0]; S.draft.planChosen = true; ctl.save(); }
  else if (k === 'plan') { S.dplan = r[0]; S.draft.planChosen = true; ctl.save(); }
  else if (k === 'dismiss') { U.dismiss.push(r.join(':')); }
}
export { planName, advantage };
