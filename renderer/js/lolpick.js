// Pantalla de draft «como el LoL»: tu equipo a un lado, el rival al otro y en el centro solo la rejilla de campeones.
// Todo lo demás (sugerencias, por qué, detalles, análisis del coach) está en botones junto a cada jugador y en paneles laterales.
// Los campeones se colorean por comodidad (tu tier list y tus partidas) y por cómo van contra la composición rival.
import { S, ROLES, ROLE_NAME, esc, champ, cimg, roleGlyph } from './core.js';
import { roleOf, inParty, roleFits } from './analytics.js';
import { advise } from './advisor.js';
import { evaluatePlans, activePlan, contributes, planName, planIcon, PLAN_KEYS, styleOf, advantage } from './plans.js';
import { LESSONS } from './learn.js';
import { tierOf, setTier } from './team.js';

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
const myPi = () => { if (S.me != null) return S.me; const k = S.profiles.findIndex((_, x) => inParty(x)); return k >= 0 ? k : 0; };
export function planEval() {
  const members = S.party && S.party.length ? S.party : [myPi()];
  const ev = evaluatePlans(S.draft.ours, S.draft.theirs, members);
  return { ev, ap: activePlan(ev) };
}
export const planNow = () => planEval().ap.cur.key;
// casilla activa: la que se está rellenando con la rejilla (por defecto tu hueco o el primero libre)
export function activeSlot() {
  const d = S.draft, U = S.dui;
  if (U.side && U.i != null) return { side: U.side, i: U.i };
  const me = myPi();
  if (!d.ours[me]) return { side: 'ours', i: me };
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
  const key = JSON.stringify([i, S.draft.ours, S.draft.theirs, S.draft.role, S.draft.flex, S.dplan, S.party, S.tm && S.tm.data, S.PM ? 1 : 0]);
  if (key === clsKey) return clsVal;
  const map = new Map(), R = advise(i, S.draft, { plan: planNow(), n: 3 });
  if (R.ok) {
    for (const x of R.all) {
      const tr = tierOf(i, x.id);
      let comfort = null;
      if (tr === 'S' || tr === 'A') comfort = 'high'; else if (tr === 'B') comfort = 'mid'; else if (tr === 'C') comfort = 'low'; else if (tr === 'T') comfort = 'try';
      else if (x.P.g >= 5 && x.P.sm >= 0.54) comfort = 'high'; else if (x.P.g >= 3) comfort = 'mid'; else if (x.P.g >= 1) comfort = 'low';
      const laneBit = x.lane && x.lane.g >= 3 ? (x.lane.wr - 0.5) * 20 : 0, v = (x.pro || 0) + (x.comp ? x.comp.pp : 0) + laneBit;
      map.set(x.id, { comfort, vs: v >= 1.2 ? 'good' : v <= -1.2 ? 'bad' : 'ok', tr, row: x, score: x.score3 != null ? x.score3 : v });
    }
  }
  clsKey = key; clsVal = map;
  return map;
}
function whyLines(i, x) {
  const plan = planNow(), ap = contributes(plan, x.id), why = [];
  if (ap.length) why.push(`aporta ${ap[0]} al plan ${planName(plan)}`);
  const tr = tierOf(i, x.id); if (tr && tr !== 'T') why.push(`lo tienes en tu tier ${tr}`); else if (tr === 'T') why.push('querías probarlo');
  if (x.P.g) why.push(`${pc(x.P.wr)} en ${x.P.g} partidas tuyas`); else if (x.P.mas) why.push(`${Math.round(x.P.mas.points / 1000)}k de maestría`);
  if (x.lane && x.lane.g >= 3) why.push(`contra ${champ(x.lane.foe).name}: ${pc(x.lane.wr)} en pro`);
  if (x.comp && x.comp.notes.length) why.push(x.comp.notes[0]);
  return why;
}
// sugerencias agrupadas por color
export function suggestGroups(i) {
  const cls = classifyFor(i), all = [...cls.entries()].map(([id, c]) => ({ id, ...c })).sort((a, b) => b.score - a.score);
  const isC = (c) => c.comfort === 'high' || c.comfort === 'mid';
  const g = {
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
  const first = g.best[0] || g.learn[0] || g.warn[0];
  if (!first) return `Para ${role} no veo nada claro todavía.`;
  const rest = g.best.slice(1, 3).map((x) => champ(x.id).name);
  return `Para ${role} te sugiero ${champ(first.id).name}. ${whyLines(i, first.row).slice(0, 2).join('. ')}.${rest.length ? ` Otras opciones cómodas: ${rest.join(' y ')}.` : ''}${g.avoid.length ? ` Evita ${champ(g.avoid[0].id).name} contra esta composición.` : ''}`;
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
    ic(`data-dui="sg:ours:${i}"`, '💡', 'Sugerir: qué elegir (con colores) y escucharlo en voz alta', side === 'ours' && party),
    ic(`data-ck="why:${id}"`, '?', 'Por qué: cómo encaja con tu equipo y contra el rival', !!id),
    ic(`data-ck="${id}"`, 'i', 'Ficha: habilidades, consejos, runas y build', !!id),
    ic(`data-clear="${side}:${i}"`, '×', 'Quitar este campeón', !!id),
  ].join('');
  const art = id ? `style="background-image:linear-gradient(180deg,rgba(1,10,19,0) 38%,rgba(1,10,19,.94)),url(https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${esc(champ(id).id)}_0.jpg)"` : '';
  return `<div class="lp-slot ${on ? 'on' : ''} ${me ? 'me' : ''}">
    <div class="lp-card ${id ? '' : 'empty'}" data-dui="slot:${side}:${i}" ${art} title="${id ? esc(champ(id).name) : 'Pulsa para rellenar esta línea con la rejilla'}">
      <span class="cs-r">${roleGlyph(role)}</span><div class="lp-ic">${icons}</div>${id ? '' : '<span class="cs-q">?</span>'}
      <span class="cs-n"><b>${id ? esc(champ(id).name) : ROLE_NAME[role]}</b><small>${esc(sub)}</small></span>
      ${flex ? `<span class="cs-fx">FLEX → ${ROLE_NAME[role]}</span>` : ''}
    </div></div>`;
}

// ---------- rejilla de campeones ----------
const fitsRole = (id, role) => {
  const PM = S.PM, r = ROLES.indexOf(role);
  return (PM && (PM.st.cr.get(`${r}:${id}`) || { g: 0 }).g >= 8) || roleFits(id, role);
};
function grid(act) {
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
  const tabs = [['ALL', 'Todos'], ...ROLES.map((r) => [r, ROLE_NAME[r]])].map(([r, l]) => `<button class="${U.role === r ? 'on' : ''}" data-dui="role:${r}">${l}</button>`).join('');
  const who = act.side === 'ours' ? (inParty(act.i) ? (act.i === myPi() ? 'Tú' : S.profiles[act.i].gameName) : 'Aleatorio') : 'Rival';
  const legend = mine ? '<div class="lp-leg"><span class="cf-high">Cómodo</span><span class="cf-mid">Normal</span><span class="cf-low">Poco usado</span><span class="cf-try">Probar</span><span class="vsg">▲ bueno vs su compo</span><span class="vsb">▼ malo</span></div>' : '';
  const filters = mine ? `<span class="lp-fl"><button class="${U.sort === 'sug' ? 'on' : ''}" data-dui="sort:${U.sort === 'sug' ? 'az' : 'sug'}" title="Ordena la rejilla por lo que se te sugiere">${U.sort === 'sug' ? 'Sugeridos' : 'A-Z'}</button><button class="${U.only === 'comfort' ? 'on' : ''}" data-dui="only:comfort" title="Solo campeones con los que te sientes cómodo">Cómodos</button><button class="${U.only === 'good' ? 'on' : ''}" data-dui="only:good" title="Solo los que van bien contra su composición">Buenos vs compo</button></span>` : '';
  return `<div class="lp-center">
    <div class="lp-top"><div class="lp-for"><small>Elige campeón para</small><b>${esc(who)} · ${ROLE_NAME[slotRole(act.side, act.i)]}</b></div>
      <input id="dq" type="search" class="lp-q" placeholder="Buscar campeón…" value="${esc(U.q)}" autocomplete="off"></div>
    <div class="lp-tabs">${tabs}${filters}</div>${legend}
    <div class="lp-grid">${cells}</div></div>`;
}

// ---------- pantalla completa ----------
export function lolBoard(extraBanner) {
  const act = activeSlot();
  const left = S.profiles.map((_, i) => card('ours', i, act)).join('');
  const right = ROLES.map((_, i) => card('theirs', i, act)).join('');
  return `<div class="lp-wrap">${extraBanner || ''}${adaptPopup()}
    <div class="lp-layout"><aside class="lp-col"><h4>Tu equipo</h4>${left}</aside>${grid(act)}<aside class="lp-col foe"><h4>Rival</h4>${right}</aside></div></div>${planChooser()}`;
}

// ---------- elegir al principio el equipo que se quiere jugar (solo cuando sois 5) ----------
export function planChooser() {
  const d = S.draft, five = S.party && S.party.length === 5;
  if (!five || d.planChosen || d.ours.some(Boolean) || d.theirs.some(Boolean)) return '';
  const cards = PLAN_KEYS.map((k) => {
    const L = LESSONS.find((l) => l.id === k), win = (L && L.strong ? L.strong[0] : ''), weak = (L && L.weak ? L.weak[0] : '');
    return `<button class="pl-ch" data-dui="plan0:${k}"><div class="pl-h"><span class="pl-i">${planIcon(k)}</span><b>${esc(planName(k))}</b></div><p>${esc(L ? L.idea : '')}</p><small class="up">Fuerte: ${esc(win)}</small><small class="dn">Débil: ${esc(weak)}</small></button>`;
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
  const row = (x, k, cls) => `<div class="sg-o ${cls}"><span class="sg-n">${k}</span>${cimg(x.id, 'md')}<div><b>${esc(champ(x.id).name)}</b>${x.tr ? `<em class="tr tr-${x.tr}">tier ${x.tr}</em>` : ''}<ul>${whyLines(i, x.row).slice(0, 3).map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
      <div class="sg-t">${['S', 'A', 'B'].map((t) => `<button class="${x.tr === t ? 'on' : ''}" data-dui="tier:${i}:${x.id}:${t}" title="Ponerlo en tu tier ${t}">${t}</button>`).join('')}</div></div>
      <div class="sg-b"><button class="btn primary" data-set="ours:${i}:${x.id}">Elegir</button><button class="btn" data-ck="why:${x.id}">Por qué</button></div></div>`;
  const sec = (title, sub, list, cls) => (list.length ? `<h4 class="sg-h ${cls}">${title} <small>${sub}</small></h4>${list.map((x, k) => row(x, k + 1, cls)).join('')}` : '');
  const body = ok
    ? sec('Tus mejores', 'cómodos y que encajan con su composición', g.best, 'good') + sec('Cómodos, pero ojo', 'van mal contra su composición', g.warn, 'warn') + sec('Para probar', 'buenos contra su composición aunque no los uses', g.learn, 'learn') + sec('Evitar', 'van mal contra su composición', g.avoid, 'bad')
    : '<div class="empty sm">Aún no hay datos para sugerir: elige rivales o fija tu línea.</div>';
  return `<aside class="sgdock"><header><div><small>Sugerencias del coach</small><h3>${esc(who)} · ${role}</h3></div><button class="ck-x" data-dui="sgclose" title="Cerrar (Esc)">×</button></header>
    <div class="sg-body"><div class="btns"><button class="btn primary" data-dui="speak:${i}">🔊 Escuchar sugerencia</button><button class="btn" data-dui="speakstop">Parar</button><button class="btn" data-view="team">Mi tier list</button></div>
      ${body}
      <p class="hint">Plan activo: <b>${esc(planName(planNow()))}</b>. Orden: 1) encaja con la composición, 2) lo cómodo que te sientes (tu tier list y tus partidas), 3) la línea. Pulsa S, A o B para ponerlo en tu tier list sin salir del draft.</p></div></aside>`;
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
  else if (k === 'coach') { U.coach = !U.coach; if (U.coach) { U.sg = null; ctl.closeCk(); } }
  else if (k === 'coachclose') U.coach = false;
  else if (k === 'ctab') U.ctab = r[0];
  else if (k === 'tier') setTier(+r[0], +r[1], r[2]);
  else if (k === 'plan0') { S.dplan = r[0] === 'auto' ? 'auto' : r[0]; S.draft.planChosen = true; ctl.save(); }
  else if (k === 'plan') { S.dplan = r[0]; S.draft.planChosen = true; ctl.save(); }
  else if (k === 'dismiss') { U.dismiss.push(r.join(':')); }
}
export { planName, advantage };
