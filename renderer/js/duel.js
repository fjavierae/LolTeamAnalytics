// Duelo de draft contra una IA: bans y picks por turnos, asignación final de posiciones y veredicto justificado
// con un modelo calibrado en partidas profesionales (se muestra su fiabilidad real).
import { S, ROLES, ROLE_NAME, esc, pct, f1, champ, cimg, pname, roleGlyph, coachImg, playerAt } from './core.js';
import { champProfile } from './analytics.js';
import { planNameOf, SEQ, other, rngFrom, newState, apply, aiBanDetail, aiPick, pickReport, pickOptions, explainPick, banHints, scorePick, bestRoleFor, evalDraft, review, fits, bestAssignment, swapRoles, modelReady, canPlay, seatPick } from './duelai.js';
import { PAIR_NAME } from './promodel.js';
import { wrColor } from './charts.js';
import { evaluatePlans, styleOf, advantage, planFit, planName, planIcon, nonsenseOf } from './plans.js';
import { compProfile, FLAGS } from './comp.js';
import { fights, checklist } from './pregame.js';
import { reportHtml } from './draftreport.js';
import { ogLaneList, ogLane, ogSyn } from './opggdata.js';
import { lmGet, lmRow, lmRole } from './lmdata.js';
import { botSynergy } from './botsyn.js';

const REC = 'duel_rec_v3', HIST = 'duel_hist_v1';
const rec = () => { try { return JSON.parse(localStorage.getItem(REC) || '{"w":0,"l":0,"d":0}'); } catch { return { w: 0, l: 0, d: 0 }; } };
const saveRec = (r) => { try { localStorage.setItem(REC, JSON.stringify(r)); } catch { /* ignore */ } };

const savedTime = () => { try { const v = localStorage.getItem('duel_time'); return v == null ? 30 : +v; } catch { return 30; } };
S.duel = S.duel || { time: savedTime(), left: 0, hover: null, clock: null, armed: -1, mode: 'setup', side: 'blue', diff: 'normal', st: null, slot: null, role: 'ALL', q: '', hints: false, log: [], timer: null, asg: null, sel: null };
const D = S.duel;
const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;
const actor = () => (D.st && !D.st.done ? SEQ[D.st.step] : null);
const humanTurn = () => { const a = actor(); return !!a && a[1] === D.st.humanSide; };
const unavailable = () => new Set([...D.st.bans, ...D.st.picks.blue.filter(Boolean), ...D.st.picks.red.filter(Boolean)]);
const aiSide = () => other(D.st.humanSide);
const pp = (v, d = 1) => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(d);

// ---------- flujo ----------
function startDuel() {
  if (!modelReady()) return;
  const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  D.st = newState(D.side, D.diff, seed); D.rng = rngFrom(seed);
  D.mode = 'draft'; D.swapMsg = ''; D.slot = null; D.log = []; D.hints = false; D.role = 'ALL'; D.q = ''; D.asg = null; D.sel = null; D.result = null; D.hover = null; D.armed = -1;
  schedule();
}
function say(t, kind) { D.log.unshift({ t, kind }); D.log = D.log.slice(0, 8); }
function schedule() {
  if (D.timer) { clearTimeout(D.timer); D.timer = null; }
  if (D.mode !== 'draft' || !D.st) { stopClock(); return; }
  if (D.st.done) { stopClock(); enterAssign(); return; }
  if (humanTurn()) { arm(); return; }
  stopClock();
  D.timer = setTimeout(() => { D.timer = null; aiMove(); if (S.render) S.render(true); schedule(); }, 1300);
}
// reloj de tu turno, como en el cliente: al llegar a cero se fija lo que tengas marcado
function stopClock() { if (D.clock) clearInterval(D.clock); D.clock = null; }
function arm() {
  if (D.armed !== D.st.step) { D.armed = D.st.step; D.left = D.time; D.hover = null; }
  stopClock();
  if (!D.time) return;
  D.clock = setInterval(tick, 1000);
  if (D.clock && D.clock.unref) D.clock.unref(); // en las pruebas no debe dejar el proceso abierto
}
function tick() {
  if (D.mode !== 'draft' || !humanTurn()) { stopClock(); return; }
  if (S.view && S.view !== 'duel') return; // si te vas a otra pantalla, el reloj espera
  D.left--;
  if (D.left <= 0) { timeUp(); if (S.render) S.render(true); return; }
  if (typeof document === 'undefined') return;
  const n = document.getElementById('cs-time'), b = document.getElementById('cs-bar');
  if (n) { n.textContent = D.left; n.parentElement.classList.toggle('low', D.left <= 5); }
  if (b) b.style.width = `${(D.left / D.time) * 100}%`;
}
export function timeUp() {
  const a = actor();
  if (!a || !humanTurn()) return;
  if (D.hover != null && !unavailable().has(D.hover)) { humanChoose(D.hover); return; }
  const st = D.st, [kind, side] = a;
  if (kind === 'ban') { apply(st, side, 'ban', null, null); say('Se te acabó el tiempo: te quedas sin ese ban.', 'me'); D.hints = false; schedule(); return; }
  const best = pickOptions(st, side, { limit: 1, roles: D.slot != null && !st.picks[side][D.slot] ? [D.slot] : undefined })[0] || fallbackPick(st, side);
  D.slot = best.role; say('Se te acabó el tiempo: se fija la mejor opción.', 'me'); humanChoose(best.id);
}
function aiMove() {
  const st = D.st, [kind, side] = actor();
  if (kind === 'ban') {
    const x = aiBanDetail(st, side, st.diff, D.rng);
    apply(st, side, 'ban', x.id, null, { why: x.why, discarded: x.discarded });
    say(`La IA banea <b>${esc(champ(x.id).name)}</b>${x.why[0] ? `: ${esc(x.why[0])}` : ''}.`, 'ai');
  } else {
    const p = aiPick(st, side, st.diff, D.rng) || fallbackPick(st, side);
    apply(st, side, 'pick', p.id, p.role, { report: p.report });
    const why = p.report ? p.report.why[0] : 'no le quedaba otra opción';
    say(`La IA elige <b>${esc(champ(p.id).name)}</b>: ${esc(why)}.`, 'ai');
  }
}
function fallbackPick(st, side) {
  const un = unavailable(), open = ROLES.map((_, r) => r).filter((r) => !st.picks[side][r]), free = Object.values(S.champs).filter((x) => !un.has(x.key));
  for (const role of open) { const c = free.find((x) => canPlay(x.key, role)); if (c) return { id: c.key, role }; }
  return { id: free[0].key, role: open[0] };
}
function humanChoose(id) {
  const st = D.st, a = actor();
  if (!a || !humanTurn() || unavailable().has(id)) return;
  const [kind, side] = a;
  if (kind === 'ban') {
    apply(st, side, 'ban', id, null);
    say(`Baneas <b>${esc(champ(id).name)}</b>.`, 'me');
  } else {
    // solo en líneas que ese campeón juega; si las suyas están ocupadas se reordenan tus picks, y si no cabe no se puede elegir
    let role = D.slot != null && !st.picks[side][D.slot] && canPlay(id, D.slot) ? D.slot : bestRoleFor(st, side, id), moved = false;
    if (role == null) {
      const seat = seatPick(st.picks[side], id);
      if (!seat) { say(`<b>${esc(champ(id).name)}</b> no se juega en ninguna de las líneas que te quedan.`, 'me'); D.hover = null; return; }
      st.picks[side] = seat.team.map((x, i) => (i === seat.role ? null : x)); role = seat.role; moved = true;
    }
    const opts = pickOptions(st, side, { limit: 16 }), best = opts[0] ? opts[0] : null;
    const regret = best ? Math.max(0, best.score - scorePick(st, side, id, role)) : 0; // puntos de valoración, no de probabilidad
    const bestWhy = best && best.id !== id ? pickReport(st, side, best.id, best.role).why[0] : '';
    apply(st, side, 'pick', id, role, { regret, bestId: best ? best.id : null, bestRole: best ? best.role : null, bestWhy, report: pickReport(st, side, id, role) });
    say(`Eliges <b>${esc(champ(id).name)}</b> (${esc(ROLE_NAME[ROLES[role]])})${moved ? ', y recoloco tus otros picks en líneas que también juegan' : ''}. Después podrás cambiar las posiciones.`, 'me');
    D.slot = null;
  }
  D.hints = false; D.hover = null;
  schedule();
}

// al acabar el draft se asignan las posiciones: la IA lo hace a ciegas y se revela al confirmar
function enterAssign() {
  if (D.mode !== 'draft') return;
  const st = D.st, ai = aiSide();
  D.asg = { me: [...st.picks[st.humanSide]], ai: bestAssignment(ai, st.picks[ai], null, true) };
  D.sel = null; D.mode = 'assign';
  if (S.render) S.render(true);
}
function confirmAssign() {
  const st = D.st, me = st.humanSide, ai = aiSide();
  st.picks[me] = [...D.asg.me]; st.picks[ai] = [...D.asg.ai];
  const blue = st.picks.blue, red = st.picks.red;
  D.result = { ev: evalDraft(blue, red, me), verdict: null, tags: [] };
  D.mode = 'result';
}
// el veredicto lo pone el usuario (el modelo solo da una referencia estadística)
function setVerdict(v) {
  const r = rec(), prev = D.result.verdict;
  if (prev) r[prev]--;
  if (prev === v) D.result.verdict = null; else { r[v]++; D.result.verdict = v; }
  saveRec(r);
  try {
    const h = JSON.parse(localStorage.getItem(HIST) || '[]'), me = D.st.humanSide;
    const entry = { t: Date.now(), me, picks: D.st.picks, bans: D.st.banLog, v: D.result.verdict, tags: D.result.tags, p: +D.result.ev.pWin.toFixed(3) };
    if (D.result.hid) h[h.findIndex((x) => x.t === D.result.hid)] = { ...entry, t: D.result.hid };
    else { D.result.hid = entry.t; h.unshift(entry); }
    localStorage.setItem(HIST, JSON.stringify(h.slice(0, 50)));
  } catch { /* ignore */ }
}

export function duelAction(a) {
  const [k, v] = a.split(':');
  if (k === 'side') D.side = v; else if (k === 'diff') D.diff = v;
  else if (k === 'start') { startDuel(); if (S.dock) S.dock.open = false; } // con el reloj en marcha el globo no tapa nada: el coach sigue ahí y habla al pulsarlo
  else if (k === 'slot') D.slot = D.slot === +v ? null : +v;
  else if (k === 'champ') { if (humanTurn() && !unavailable().has(+v) && fitsMine(+v)) D.hover = +v; } // marcar; se confirma con el botón
  else if (k === 'lock') { if (D.hover != null) humanChoose(D.hover); }
  else if (k === 'time') { D.time = +v; try { localStorage.setItem('duel_time', v); } catch { /* sin guardar */ } }
  else if (k === 'hint') D.hints = !D.hints;
  else if (k === 'myplan') { if (D.st) D.st.myPlan = v === 'none' ? null : v; }
  else if (k === 'role') D.role = v;
  else if (k === 'swap') { // clic en una posición propia: seleccionar y luego intercambiar
    const i = +v;
    D.swapMsg = '';
    if (D.sel == null) D.sel = i; else if (D.sel === i) D.sel = null; else {
      const t = swapRoles(D.asg.me, D.sel, i), off = [D.sel, i].filter((r) => !canPlay(t[r], r));
      if (off.length) D.swapMsg = off.map((r) => `${champ(t[r]).name} no se juega como ${ROLE_NAME[ROLES[r]]}`).join(' y ') + '.';
      else D.asg.me = t;
      D.sel = null;
    }
  } else if (k === 'optimal') { D.asg.me = bestAssignment(D.st.humanSide, D.asg.me, null, true); D.sel = null; }
  else if (k === 'confirm') confirmAssign();
  else if (k === 'verdict') setVerdict(v);
  else if (k === 'vtag') { const t = D.result.tags, i = t.indexOf(v); if (i >= 0) t.splice(i, 1); else t.push(v); if (D.result.verdict) setVerdict(D.result.verdict) || setVerdict(D.result.verdict); }
  else if (k === 'reset' || k === 'again') { stopClock(); D.hover = null; if (D.timer) clearTimeout(D.timer); D.mode = 'setup'; D.st = null; D.result = null; D.asg = null; }
  if (S.render) S.render(true);
}

// ---------- vistas ----------
function setupView() {
  const r = rec(), tot = r.w + r.l + r.d;
  const ready = modelReady();
  const opt = (key, v, title, sub, cls = '') => `<button class="dl-opt ${cls} ${D[key] === v ? 'on' : ''}" data-duel="${key}:${v}"><b>${title}</b><small>${sub}</small></button>`;
  return `<div class="cs-hero"><div><small>Duelo de draft</small><h2>Tú contra la IA</h2></div><div class="cs-keys"><span>Orden real de baneos y picks</span><span>Después, intercambia las posiciones</span><span>El veredicto lo pones tú</span></div></div>
    <section class="stage mini"><div class="st-fig"><img src="${coachImg('smug')}" alt="Coach"></div><div class="st-main"><div class="bubble big">¿Te atreves con un <b>duelo de draft</b>? Tú y la IA baneáis y elegís por turnos con el orden real de un draft. Al terminar podrás <b>intercambiar las posiciones</b> de tus picks. Yo no decido quién gana: te enseño los <b>datos de partidas profesionales</b> de cada línea y de cada dúo, y el veredicto lo pones tú.</div>
      <div class="st-actions"><button class="btn primary big" data-duel="start" ${ready ? '' : 'disabled'}>${ready ? 'Empezar duelo' : 'Cargando datos profesionales…'}</button></div></div></section>
    <div class="grid g2">${panel('Tu lado', 'Elige con qué equipo juegas', `<div class="dl-opts">${opt('side', 'blue', 'Equipo azul', 'Elige primero', 'blue')}${opt('side', 'red', 'Equipo rojo', 'Elige último', 'red')}</div>
      <h4 class="sub-h" style="margin-top:16px">Tiempo por turno</h4><div class="seg wrap">${[[0, 'Sin límite'], [60, '60 s'], [30, '30 s · como el cliente'], [15, '15 s · relámpago']].map(([v, l]) => `<button class="${D.time === v ? 'on' : ''}" data-duel="time:${v}">${l}</button>`).join('')}</div>
      <h4 class="sub-h" style="margin-top:16px">Dificultad de la IA</h4><div class="dl-opts three">${opt('diff', 'easy', 'Fácil', 'Entre sus 12 mejores opciones')}${opt('diff', 'normal', 'Normal', 'Varía entre hasta 5 opciones parecidas')}${opt('diff', 'hard', 'Difícil', 'Solo entre opciones casi empatadas con la mejor, y te niega picks')}</div>
      <p class="hint">La IA valora cada pick por lo que <b>mejora a su equipo</b>: funciones que faltan, sinergias entre habilidades, respuesta a tus amenazas, condición de victoria y riesgos; después cuentan la fuerza actual en solo queue (OP.GG; sin ella, partidas pro) y el duelo de línea en top, jungla y mid. La estimación de victoria del resultado va aparte y no decide sus picks.</p>`)}
      ${panel('Tus valoraciones', tot ? `${tot} duelos valorados` : 'Aún sin duelos', `<div class="tiles2"><div class="tile"><small>Mejor mi draft</small><b style="color:var(--win)">${r.w}</b></div><div class="tile"><small>Parejos</small><b>${r.d}</b></div><div class="tile"><small>Mejor el de la IA</small><b style="color:var(--loss)">${r.l}</b></div></div>`)}</div>`;
}

// columnas de equipo como en la selección de campeón: una banda por jugador con el arte del elegido
const centered = (c) => `https://ddragon.leagueoflegends.com/cdn/img/champion/centered/${esc(c.id)}_0.jpg`;
const POS_ICON = { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'middle', BOTTOM: 'bottom', UTILITY: 'utility' };
const posIcon = (r) => `<img src="https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-champ-select/global/default/svg/position-${POS_ICON[r]}.svg" alt="${ROLE_NAME[r]}">`;
function teamColumn(side) {
  const st = D.st, mine = side === st.humanSide, picks = st.picks[side], a = actor(), turn = !!a && a[1] === side, picking = turn && a[0] === 'pick';
  // la banda donde aparece lo que estás marcando
  const target = mine && picking && D.hover != null ? (D.slot != null && !picks[D.slot] ? D.slot : bestRoleFor(st, side, D.hover)) : null;
  const rows = ROLES.map((r, i) => {
    const id = picks[i], pre = target === i, show = id || (pre ? D.hover : null), c = show ? champ(show) : null;
    const can = !id && mine && picking, sel = can && D.slot === i;
    const who = mine ? (S.profiles[playerAt(i)] ? pname(playerAt(i)) : ROLE_NAME[r]) : `IA · ${i + 1}`;
    const state = id ? ROLE_NAME[r] : pre ? 'Marcado' : sel ? 'Línea elegida' : picking && !mine ? 'Eligiendo…' : can ? 'Pulsa para elegir línea' : 'Esperando';
    return `<li class="cx-p ${id ? 'done' : ''} ${pre ? 'pre' : ''} ${can ? 'can' : ''} ${sel ? 'sel' : ''}" ${can ? `data-duel="slot:${i}"` : ''}>
      ${c ? `<span class="cx-art" style="background-image:url(${centered(c)})"></span>` : ''}
      <span class="cx-face">${show ? cimg(show, 'lg') : posIcon(r)}</span>
      <span class="cx-n"><b>${c ? esc(c.name) : mine ? esc(who) : ROLE_NAME[r]}</b><small>${c && mine ? `${esc(who)} · ` : ''}${state}</small></span>
      ${id ? `<button class="lp-i" data-ck="${id}" title="Ficha: habilidades, consejos y build">i</button>` : ''}</li>`;
  }).join('');
  return `<ol class="cx-team ${mine ? 'mine' : 'foe'} ${turn ? 'turn' : ''}"><h4>${side === 'blue' ? 'Equipo azul' : 'Equipo rojo'} · ${mine ? 'Tu equipo' : 'IA'}</h4>${rows}</ol>`;
}
// los cinco bans de un equipo; el que toca ahora parpadea
function banRow(side) {
  const st = D.st, a = actor(), log = st.banLog[side];
  return Array.from({ length: 5 }, (_, i) => {
    const done = i < log.length, id = log[i], now = a && a[0] === 'ban' && a[1] === side && i === log.length;
    const ghost = now && side === st.humanSide && D.hover != null;
    return `<span class="cx-ban ${done ? 'done' : ''} ${now ? 'now' : ''} ${done && !id ? 'none' : ''}">${done && id ? cimg(id, 'md') : ghost ? cimg(D.hover, 'md') : ''}</span>`;
  }).join('');
}
// estilo inicial opcional del jugador: solo orienta las pistas de baneo (no se decide nada por ti ni se enseña el de la IA)
function styleSel() {
  const st = D.st;
  const b = (k, l) => `<button class="${(st.myPlan || 'none') === k ? 'on' : ''}" data-duel="myplan:${k}">${l}</button>`;
  return `<div class="dl-plan"><small><b>Estilo inicial (opcional)</b>: orienta las pistas de baneo hacia lo que perjudica a ese plan. Luego te adaptas a lo que salga.</small><div class="seg wrap">${b('none', 'Sin decidir')}${['engage', 'poke', 'protect', 'pick', 'dive', 'split'].map((k) => b(k, planNameOf(k).split(' / ')[0])).join('')}</div></div>`;
}
// ¿puedes elegirlo ahora? En un pick tiene que jugarse en la línea marcada o, sin marcar, en alguna que te quede
function fitsMine(id) {
  const a = actor();
  if (!a || a[0] !== 'pick' || !humanTurn()) return true;
  const mine = D.st.picks[D.st.humanSide];
  return D.slot != null && !mine[D.slot] ? canPlay(id, D.slot) : !!seatPick(mine, id);
}
function gridHtml() {
  const a = actor(), un = unavailable(), q = D.q.toLowerCase(), human = humanTurn(), player = a && a[0] === 'pick' && human && D.slot != null ? playerAt(D.slot) : null;
  const list = Object.values(S.champs).filter((c) => (!q || c.name.toLowerCase().includes(q)) && (D.role === 'ALL' || fits(c.key, D.role))).sort((x, y) => x.name.localeCompare(y.name, 'es'));
  return list.map((c) => {
    const noRoom = !un.has(c.key) && !fitsMine(c.key), dead = un.has(c.key) || noRoom;
    let badge = '';
    if (player != null && !dead) { const p = champProfile(player, c.key); if (p.g) badge = `<em style="color:${wrColor(p.wr)}" title="Dato informativo de ${esc(pname(player))}: no cuenta en el veredicto">${Math.round(p.wr * 100)}%</em>`; }
    return `<button class="pk ${dead ? 'dead' : ''} ${D.hover === c.key ? 'on' : ''}" ${dead || !human ? 'disabled' : `data-duel="champ:${c.key}"`} title="${esc(c.name)}${noRoom ? ' · no se juega en las líneas que te quedan' : ''}">${cimg(c.key, 'md')}<small>${esc(c.name)}</small>${badge}</button>`;
  }).join('') || '<div class="empty sm">Sin resultados</div>';
}
function hintHtml() {
  const st = D.st, a = actor();
  if (!a || !humanTurn()) return '';
  if (a[0] === 'ban') return `<div class="dl-hint"><b>Pista del coach: banea…</b>${banHints(st, st.humanSide).map((x) => `<button class="dl-h" data-duel="champ:${x.id}">${cimg(x.id, 'sm')}<span><b>${esc(champ(x.id).name)}</b><small>${esc(x.why)}</small></span></button>`).join('')}</div>`;
  const o = pickOptions(st, st.humanSide, { limit: 14, roles: D.slot != null && !st.picks[st.humanSide][D.slot] ? [D.slot] : undefined });
  const seen = new Set(), top = [];
  for (const x of o) { if (seen.has(x.id)) continue; seen.add(x.id); top.push(x); if (top.length >= 3) break; }
  return `<div class="dl-hint"><b>Pista del coach: elige…</b>${top.map((x) => `<button class="dl-h" data-duel="champ:${x.id}">${cimg(x.id, 'sm')}<span><b>${esc(champ(x.id).name)}</b> <small>(${esc(ROLE_NAME[ROLES[x.role]])})</small><small>${esc(explainPick(st, st.humanSide, x).join(' · '))}</small></span></button>`).join('')}</div>`;
}
function draftView() {
  const st = D.st, a = actor(), me = st.humanSide, human = humanTurn(), n = Math.min(SEQ.length, st.step + 1);
  const kind = a ? a[0] : null;
  const title = !a ? 'Draft completado' : human ? (kind === 'ban' ? 'Banea un campeón' : 'Elige tu campeón') : kind === 'ban' ? 'La IA está baneando' : 'La IA está eligiendo';
  const phase = !a ? 'Fin del draft' : kind === 'ban' ? 'Fase de baneos' : 'Fase de selección';
  const clock = human && D.time ? `<div class="cx-time ${D.left <= 5 ? 'low' : ''}"><b id="cs-time">${D.left}</b></div><div class="cx-bar"><i id="cs-bar" style="width:${(D.left / D.time) * 100}%"></i></div>` : `<div class="cx-time idle"><b>${human ? '∞' : '…'}</b></div><div class="cx-bar"><i style="width:${human ? 100 : 0}%"></i></div>`;
  const tabs = [['ALL', 'Todos'], ...ROLES.map((r) => [r, ROLE_NAME[r]])].map(([r, l]) => `<button class="${D.role === r ? 'on' : ''}" data-duel="role:${r}" title="${l}">${r === 'ALL' ? 'Todos' : posIcon(r)}</button>`).join('');
  const log = D.log.map((q) => `<div class="dl-lg ${q.kind}">${q.t}</div>`).join('') || '<div class="dl-lg dim">El registro del draft aparecerá aquí.</div>';
  const lockTxt = kind === 'ban' ? 'Banear' : 'Fijar';
  return `<div class="cx ${human ? 'my-turn' : ''} ${kind === 'ban' ? 'banning' : 'picking'}">
    <header class="cx-top"><div class="cx-bans mine"><small>Tus bans</small><div>${banRow(me)}</div></div>
      <div class="cx-head"><small>${phase} · turno ${n}/${SEQ.length}</small><h2>${title}</h2>${clock}</div>
      <div class="cx-bans foe"><small>Bans de la IA</small><div>${banRow(aiSide())}</div></div></header>
    <div class="cx-body">${teamColumn(me)}
      <section class="cx-mid"><div class="cx-filter"><div class="cx-roles">${tabs}</div><input id="dl-q" type="search" placeholder="Buscar" value="${esc(D.q)}" autocomplete="off"></div>
        ${D.hints ? hintHtml() : ''}<div class="pk-grid dl-grid">${gridHtml()}</div>
        <div class="cx-foot"><button class="btn" data-duel="hint" ${human ? '' : 'disabled'}>${D.hints ? 'Ocultar pista' : 'Pista del coach'}</button>
          <button class="cx-lock ${kind === 'ban' ? 'ban' : ''}" data-duel="lock" ${human && D.hover != null ? '' : 'disabled'}>${lockTxt}${human && D.hover != null ? ` ${esc(champ(D.hover).name)}` : ''}</button>
          <button class="btn" data-duel="reset">Abandonar</button></div></section>
      ${teamColumn(aiSide())}</div></div>
    ${styleSel()}<details class="dmore"><summary>Registro del draft</summary><div class="dl-log">${log}</div></details>`;
}

// ---- asignación de posiciones ----
function assignView() {
  const st = D.st, me = st.humanSide, ai = aiSide(), M = S.PM.st;
  const rows = D.asg.me.map((id, i) => {
    const c = M.cr.get(`${i}:${id}`), g = c ? c.g : 0;
    const info = g >= 3 ? `${Math.round((100 * c.w) / g)}% de victorias como ${ROLE_NAME[ROLES[i]]} en ${g} partidas pro` : 'Pocas o ninguna partida pro en esta línea (efecto neutro)';
    return `<div class="dl-slot can ${D.sel === i ? 'sel' : ''}" data-duel="swap:${i}">${roleGlyph(ROLES[i])}<div class="dl-sc">${cimg(id, 'md')}</div><div class="dl-sn"><b>${esc(champ(id).name)}</b><small>${ROLE_NAME[ROLES[i]]} · ${esc(pname(playerAt(i)))}</small><small class="${g >= 3 && c.w / g >= 0.5 ? 'up' : g >= 3 ? 'dn' : ''}">${info}</small></div></div>`;
  }).join('');
  const own = S.PM.predict(me === 'blue' ? D.asg.me : [null, null, null, null, null], me === 'blue' ? [null, null, null, null, null] : D.asg.me);
  const ownS = own.steps.reduce((a, s) => a + (me === 'blue' ? s.pp : -s.pp), 0);
  const aiList = st.picks[ai].filter(Boolean).map((id) => `<div class="rs-p">${cimg(id, 'sm')}<span>${esc(champ(id).name)}</span><small>posición oculta hasta confirmar</small></div>`).join('');
  return `<div class="cs-hero"><div><small>Draft terminado</small><h2>Elige las posiciones</h2></div><div class="cs-keys"><span>Pulsa dos campeones para intercambiarlos</span><span>La IA reparte las suyas a ciegas</span></div></div><section class="stage mini"><div class="st-fig"><img src="${coachImg('think')}" alt="Coach"></div><div class="st-main"><div class="bubble big">El draft ha terminado. Ahora decide las <b>posiciones</b>: pulsa un campeón y luego otro para <b>intercambiarlos</b>. Las líneas importan (cada campeón rinde distinto según dónde juegue, y los matchups dependen de la línea). La IA ya ha repartido las suyas sin ver las tuyas; se revelarán al confirmar.</div>
      <div class="st-actions"><button class="btn" data-duel="optimal">Asignar posiciones óptimas</button><button class="btn primary" data-duel="confirm">Confirmar posiciones</button></div></div></section>
    <div class="grid g2">${panel('Tus posiciones', 'Pulsa dos campeones para intercambiarlos', `${rows}${D.swapMsg ? `<p class="hint dn">${esc(D.swapMsg)}</p>` : ''}<p class="hint">Valor propio de tu reparto (campeones y sinergias en esas líneas, sin conocer al rival): <b class="${ownS >= 0 ? 'up' : 'dn'}">${pp(ownS)} pp</b>. «Óptimas» elige el reparto que más lo maximiza.</p>`)}
      ${panel('Draft de la IA', 'Sus 5 campeones', `${aiList}<div class="rs-bans" style="margin-top:10px">${st.banLog[ai].filter(Boolean).map((id) => cimg(id, 'xs')).join('')}</div>`)}</div>`;
}

// ---- resultado ----
const STEP = { champ: ['Campeones en su línea', () => 'Win rate suavizado de cada campeón en su línea (partidas pro), tu equipo menos el rival.'], lane: ['Matchups de línea', () => 'Resultado histórico de cada enfrentamiento directo en línea.'], syn: ['Sinergias', () => 'Dúos históricos (jungla-mid, ADC-soporte, top-jungla, mid-ADC, mid-soporte).'] };
function resultView() {
  const st = D.st, me = st.humanSide, ai = aiSide(), ev = D.result.ev, rp = ev.report, d = ev.diff, M = S.PM.st;
  const mood = 'think';
  const msg = `Aquí tienes los datos. <b>No voy a decirte quién gana</b>: los datos de partidas pro solo ven campeones por línea, enfrentamientos directos y dúos, y no ven teamfights, engage, escalado ni cómo se anulan las composiciones. Como <b>estimación orientativa</b>, el modelo daría ${pct(ev.pWin, 1)} a tu equipo (sin contar el lado del mapa); en partidas que no había visto acierta el ${pct(rp.acc, 0)}, así que tómalo con pinzas. Mira los datos y valóralo tú.`;

  const steps = ev.steps.map((s) => `<div class="wf2"><span>${STEP[s.k][0]}<small>${STEP[s.k][1](me)}</small></span><b class="${s.pp >= 0 ? 'up' : 'dn'}">${pp(s.pp)} pp</b></div>`).join('');
  const wf = `<div class="wf2 base"><span>Punto de partida<small>50% antes de tener en cuenta nada</small></span><b>50.0%</b></div>${steps}<div class="wf2 tot"><span>Estimación de victoria (orientativa)</span><b class="${d >= 0 ? 'up' : 'dn'}">${pct(ev.pWin, 1)}</b></div>
    <p class="hint">Cada línea suma o resta puntos de probabilidad (pp) en este orden. Es un modelo logístico ajustado con partidas profesionales reales.</p>`;

  // fiabilidad medida
  const accTxt = `${pct(rp.acc, 1)} (±${f1(196 * rp.se, 1)})`;
  const rel = `<div class="tiles2"><div class="tile"><small>Acierto del modelo</small><b>${accTxt}</b><em>en ${rp.n} partidas pro que no vio</em></div><div class="tile"><small>Apostar siempre al azul</small><b>${pct(rp.accSide, 1)}</b><em>el azul ganó ${pct(rp.blueWr, 1)}</em></div></div>
    <ul class="mv-q" style="margin-top:10px"><li><b>Lectura honesta:</b> el modelo acierta ${rp.acc > rp.accSide + 0.02 ? 'algo más' : 'prácticamente lo mismo que'} apostar siempre al lado azul. Los drafts mueven poco el resultado: incluso en competición, con muestras grandes, la ventaja real de un draft suele ser de pocos puntos.</li><li><b>Cuando el modelo está más seguro</b> (tercio de predicciones con más ventaja) acierta ${pct(rp.bins[0].acc, 0)}; en las más dudosas, ${pct(rp.bins[2].acc, 0)} (50% = azar).</li><li><b>Datos:</b> ${S.PM.n} partidas profesionales (${rp.from} → ${rp.to}, LEC/LCK/LPL/LCS/Worlds/MSI). Estadísticas calculadas con partidas anteriores a las usadas para la prueba. No son partidas de cola clasificatoria.</li></ul>`;

  // línea a línea: manda la solo queue (muchas partidas); el competitivo solo si no hay otra cosa
  const dt = ev.det;
  const fside = me === 'blue' ? 'red' : 'blue', idOf = (r, side) => (side === 'blue' ? dt.roles[r].a : dt.roles[r].b);
  const rr = () => { try { window.__lta.render(true); } catch { /* sin ventana */ } };
  const own = (r, id) => {
    const sq = ogLaneList(ROLES[r]).find((x) => x.id === id);
    if (sq) return `${Math.round(sq.wr * 100)}% <small>(${sq.play.toLocaleString('es-ES')} solo queue)</small>`;
    const c = S.PM.st.cr.get(`${r}:${id}`);
    return c && c.g >= 3 ? `${Math.round((100 * (c.w + 10)) / (c.g + 20))}% <small>(${c.g} pro)</small>` : '<span class="dim">sin datos</span>';
  };
  const cell = (r, side) => { const id = idOf(r, side); return id ? `<div class="pg-t">${cimg(id, 'sm')}<div><b>${esc(champ(id).name)}</b><small class="du-w">${own(r, id)}</small></div></div>` : '—'; };
  const shown = (wr, text) => `<b class="du-v" style="color:${wrColor(wr)}">${Math.round(wr * 100)}%</b> <small>${text}</small>`;
  const duelCell = (r) => {
    const a = idOf(r, me), b = idOf(r, fside);
    if (!a || !b) return '<span class="dim">—</span>';
    const lm = lmGet(a, rr), row = lm && !lm.error && (!lmRole(lm) || lmRole(lm) === ROLES[r]) ? lmRow(lm, b) : null;
    if (row) return `${shown(row.wr / 100, `${row.games.toLocaleString('es-ES')} duelos Master+${row.gold15 != null ? ` · ${row.gold15 > 0 ? '+' : ''}${row.gold15.toLocaleString('es-ES')} de oro al 15` : ''}`)}${row.tips ? ` <button class="btn lm-open" data-lm="open:${a}:${b}">Consejos ›</button>` : ''}`;
    const o = ogLane(a, ROLES[r], b);
    if (o) return shown(o.wr, `${o.g.toLocaleString('es-ES')} duelos en solo queue`);
    const q = dt.roles[r], l = me === 'blue' ? q.lane : q.lane ? { g: q.lane.g, w: q.lane.g - q.lane.w } : null;
    if (l && l.g >= 3) return shown((l.w + 3) / (l.g + 6), `${l.g} duelos pro`);
    return `<span class="dim">${lm ? 'nadie tiene muestra de este cruce' : 'buscando el cruce…'}</span>`;
  };
  const botCell = () => { // la bot, siempre dúo contra dúo: nunca ADC con ADC ni support con support
    const A = [idOf(3, me), idOf(4, me)], B = [idOf(3, fside), idOf(4, fside)];
    if (![...A, ...B].every(Boolean)) return '<span class="dim">—</span>';
    const l = S.PM.st.du.get(`${A[0]}+${A[1]}|${B[0]}+${B[1]}`);
    if (l && l.g >= 3) return shown((l.w + 3) / (l.g + 6), `${l.g} duelos pro de dúo contra dúo`);
    const duo = (ids, who) => { const s = ogSyn(ids[0], 'BOTTOM', 'UTILITY', ids[1]) || ogSyn(ids[1], 'UTILITY', 'BOTTOM', ids[0]), why = botSynergy(ids[0], ids[1]).why; return `<div class="du-duo"><b>${who}:</b> ${s ? `${Math.round(s.wr * 100)}% juntos en solo queue (${s.g.toLocaleString('es-ES')})` : 'dúo sin dato en solo queue'}${why ? ` · <small>${esc(why)}</small>` : ''}</div>`; };
    return `<small class="dim">Nadie publica este 2 contra 2 con muestra. Cómo es cada pareja:</small>${duo(A, 'Tu dúo')}${duo(B, 'El suyo')}`;
  };
  const lanes = [0, 1, 2].map((r) => `<tr><td>${roleGlyph(ROLES[r])} ${ROLE_NAME[ROLES[r]]}</td><td>${cell(r, me)}</td><td>${cell(r, fside)}</td><td>${duelCell(r)}</td></tr>`).join('')
    + `<tr><td>${roleGlyph(ROLES[3])} ADC + Support</td><td>${cell(3, me)}${cell(4, me)}</td><td>${cell(3, fside)}${cell(4, fside)}</td><td>${botCell()}</td></tr>`;
  const laneTbl = `<table class="tbl dense du-tbl"><thead><tr><th>Línea</th><th>Tu pick</th><th>Pick de la IA</th><th>Tu resultado en ese duelo</th></tr></thead><tbody>${lanes}</tbody></table><p class="hint">Duelo: lolmatchups.gg (Master+) y, si no está, OP.GG; el competitivo solo cuando no hay nada más. El porcentaje bajo cada campeón es su win rate general en esa línea.</p>`;
  // sinergias
  const syn = dt.pairs.map((p) => { const A = me === 'blue' ? p.a : p.b, B = me === 'blue' ? p.b : p.a; const cell = (X) => (X && X.g >= 4 ? `${esc(champ(X.x).name)} + ${esc(champ(X.y).name)}: <b style="color:${wrColor(X.w / X.g)}">${Math.round((100 * X.w) / X.g)}%</b> <small>(${X.g})</small>` : '<span class="dim">sin datos suficientes</span>'); return `<tr><td>${p.name}</td><td>${cell(A)}</td><td>${cell(B)}</td></tr>`; }).join('');
  const synTbl = `<table class="tbl dense"><thead><tr><th>Dúo</th><th>Tu equipo</th><th>IA</th></tr></thead><tbody>${syn}</tbody></table>`;
  // observaciones de composición (sin puntuar)
  const notes = (arr) => arr.map((q) => `<div class="ck ${q.ok ? 'ok' : 'bad'}"><span>${q.ok ? '✔' : '✖'}</span>${esc(q.t)}</div>`).join('') || '<div class="ck mute"><span>·</span>Sin datos</div>';
  const nt = `<div class="rs-teams"><div class="rs-team"><h4>Tu equipo</h4>${notes(ev.notes[me])}</div><div class="rs-team"><h4>IA</h4>${notes(ev.notes[ai])}</div></div><p class="hint"><b>No puntúan.</b> En 900 partidas profesionales que probé aparte, tener más o menos frontline, tanques o equilibrio de daño no predecía quién ganaba, así que no las uso en el veredicto. Son solo observaciones de sentido común.</p>`;

  // tipo de composición de cada equipo y cómo se llevan (regla general, no entra en el cálculo)
  const teamOf = (side) => dt.roles.map((q) => (side === 'blue' ? q.a : q.b));
  const mine = teamOf(me), theirs = teamOf(ai);
  const cardOf = (team, foe, title) => {
    const ev = evaluatePlans(team, foe, []), E = styleOf(team), C = compProfile(team), initial = title === 'IA' ? D.st.aiPlan : D.st.myPlan;
    // si encaja igual de bien en el estilo con el que empezó (un equipo puede servir a dos), se le llama por ese
    const kept = initial && E && planFit(initial, team.filter(Boolean)).fit >= E.fit - 0.05;
    const best = kept ? { key: initial, name: planName(initial), fit: planFit(initial, team.filter(Boolean)).fit } : E ? { key: E.key, name: planName(E.key), fit: E.fit } : ev.best;
    const adv = advantage(best.key, (styleOf(foe) || {}).key);
    const bad = nonsenseOf(team);
    return { title, best, C, adv: bad || !E ? 0 : adv, bad, loose: !E, initial };
  };
  const A1 = cardOf(mine, theirs, 'Tu equipo'), A2 = cardOf(theirs, mine, 'IA');
  const compHtml = (X, other2) => `<div class="rs-team"><h4>${X.title}</h4>${X.bad ? `<p class="ct-t"><b class="pg-bad">✕ Sin sentido</b></p><p class="hint">No hay por dónde cogerlo: ${esc(X.bad.join('; '))}.</p>` : `<p class="ct-t"><span class="pl-i">${planIcon(X.best.key)}</span><b>${esc(planName(X.best.key))}</b> <small>encaje ${Math.round(X.best.fit * 100)}%${X.loose ? ' · es lo más parecido, no llega a ser un estilo claro' : ''}</small></p>`}${X.initial ? `<p class="hint">${X.title === 'IA' ? 'La IA empezó con' : 'Empezaste con'}: <b>${esc(planNameOf(X.initial))}</b>${X.initial === X.best.key ? ' (lo mantuvo)' : ' · acabó adaptándose a otro estilo'}.</p>` : ''}
    <div class="nw-dm"><i class="ad" style="width:${Math.round(X.C.ad * 100)}%">${Math.round(X.C.ad * 100)}% físico</i><i class="ap" style="width:${Math.round(X.C.ap * 100)}%">${Math.round(X.C.ap * 100)}% mágico</i></div>
    <div class="chips">${X.C.flags.map((f) => `<span class="chip2 ${FLAGS[f].tone}">${FLAGS[f].name}</span>`).join('') || '<span class="chip2 mute">Equilibrada</span>'}</div>
    <p class="hint">${X.adv > 0 ? `Su estilo tiene <b>ventaja</b> sobre el de ${other2} según la matriz general.` : X.adv < 0 ? `Su estilo parte con <b>desventaja</b> frente al de ${other2} según la matriz general.` : `Sin ventaja clara de estilo frente a ${other2}.`}</p></div>`;
  const ct = `<div class="rs-teams">${compHtml(A1, 'la IA')}${compHtml(A2, 'tu equipo')}</div><p class="hint"><b>No puntúa en la referencia estadística:</b> son reglas generales del juego (engage, poke, protect, pick, dive o split) y una matriz de quién suele ganar a quién, no datos de partidas. Úsalo para valorar el duelo; la IA también eligió pensando en su plan.</p>`;
  const V = D.result, vb = ([k, l]) => `<button class="btn ${V.verdict === k ? 'primary' : ''}" data-duel="verdict:${k}">${l}</button>`;
  const TG = [['lanes', 'Mejores líneas'], ['tf', 'Mejor teamfight'], ['scale', 'Mejor escalado'], ['engage', 'Mejor engage / peel'], ['poke', 'Mejor poke / asedio'], ['syn', 'Mejores sinergias'], ['ctrl', 'Contrapicks claros']];
  const valuation = `<div class="btns">${[['w', 'Va mejor mi draft'], ['d', 'Parejos'], ['l', 'Va mejor el de la IA']].map(vb).join('')}</div>
    <h4 class="sub-h" style="margin-top:12px">¿Por qué? (opcional)</h4><div class="seg wrap">${TG.map(([k, l]) => `<button class="${V.tags.includes(k) ? 'on' : ''}" data-duel="vtag:${k}">${l}</button>`).join('')}</div>
    <p class="hint">Tu valoración se guarda en el marcador y en el historial de duelos.</p>`;
  const rv = review(st);
  const bad = rv.bad.length ? rv.bad.map((h) => `<div class="rvd-i bad"><b>Pick ${esc(champ(h.id).name)}</b><p>${h.bestId ? `Con los datos de ese turno, <b>${esc(champ(h.bestId).name)}</b> como ${esc(ROLE_NAME[ROLES[h.bestRole]])} se valoraba <b>${f1(h.regret, 1)} puntos</b> por encima${h.bestWhy ? `: ${esc(h.bestWhy)}` : ''}.` : ''}</p></div>`).join('') : '<div class="empty sm">No he encontrado errores claros: tus picks estuvieron cerca de lo mejor de cada turno.</div>';
  const good = rv.good.length ? rv.good.map((h) => `<div class="rvd-i good"><b>Pick ${esc(champ(h.id).name)}</b><p>Una de las mejores opciones disponibles en ese turno.</p></div>`).join('') : '';
  const team = (side) => `<div class="rs-team"><h4>${side === me ? 'Tu draft' : 'Draft de la IA'}</h4>${ROLES.map((r, i) => `<div class="rs-p">${roleGlyph(r)}${st.picks[side][i] ? cimg(st.picks[side][i], 'sm') : ''}<span>${esc(champ(st.picks[side][i]).name)}</span>${side === me ? `<small>${esc(pname(playerAt(i)))}</small>` : ''}</div>`).join('')}<div class="rs-bans">${st.banLog[side].map((id) => cimg(id, 'xs')).join('')}</div></div>`;

  // el porqué de cada pick y ban, tal como se veía en ese turno
  const list = (t, a) => (a && a.length ? `<p><b>${t}:</b> ${a.map(esc).join(' · ')}</p>` : '');
  const reasons = (side) => `<div class="rs-team"><h4>${side === me ? 'Tus picks' : 'IA'}</h4>${st.history.filter((h) => h.side === side && h.kind === 'pick' && h.report).map((h) => {
    const x = h.report, alts = (x.discarded || []).map((o) => `<li><b>${esc(champ(o.id).name)}</b> (${esc(ROLE_NAME[ROLES[o.role]])}): ${esc(o.text)}</li>`).join('');
    return `<details class="why"><summary>${cimg(h.id, 'xs')} <b>${esc(champ(h.id).name)}</b> <small>${esc(x.why[0])}</small></summary>${list('Por qué', x.why)}${list('Aporta', x.brings)}${list('Sinergias', x.synergies)}${list('Responde a', x.answers)}${list('Debilidades que introduce', x.weak)}${alts ? `<p><b>Alternativas descartadas:</b></p><ul>${alts}</ul>` : ''}</details>`;
  }).join('')}${side === me ? '' : `<h4 class="sub-h">Sus bans</h4>${st.history.filter((h) => h.side === side && h.kind === 'ban' && h.id != null).map((h) => `<p class="why-ban">${cimg(h.id, 'xs')} <b>${esc(champ(h.id).name)}</b> <small>${esc((h.why || []).join(' · '))}</small></p>`).join('')}`}</div>`;
  const whyPanel = panel('El porqué de cada elección', 'Con lo que había en la mesa en ese turno', `<div class="rs-teams">${reasons(ai)}${reasons(me)}</div><p class="hint">Salen de las mismas reglas con las que la IA decide: funciones y mecánicas de cada campeón y datos de solo queue. Si un campeón no tiene una interacción registrada, aquí no se la inventa.</p>`);

  return `<div class="cs-hero"><div><small>Resultado del duelo</small><h2>Compara los dos drafts</h2></div><div class="cs-keys"><span>El % de victoria es solo una estimación</span><span>Tú decides quién drafteó mejor</span></div></div><section class="stage mini"><div class="st-fig"><img src="${coachImg(mood)}" alt="Coach"></div><div class="st-main"><div class="bubble big">${msg}</div><div class="st-actions"><button class="btn primary" data-duel="again">Nuevo duelo</button></div></div></section>
    ${panel('Tipo de composición', 'Qué estilo es cada equipo y cómo se llevan', ct)}
    ${reportHtml(teamOf(me), teamOf(ai), ['Tu equipo', 'IA'])}
    <div class="pg">${fights(st.picks[me].filter(Boolean), st.picks[ai].filter(Boolean))}${checklist(st.picks[me].filter(Boolean), st.picks[ai].filter(Boolean))}</div>
    ${panel('Tu valoración', 'Tú decides quién ha drafteado mejor', valuation)}
    ${whyPanel}
    <div class="grid g2">${panel('Estimación de victoria (no es el veredicto)', 'Orientativa: de 50% según datos de partidas pro', wf)}${panel('Cuánto fiarse de la referencia', 'Fiabilidad medida con partidas reales', rel)}</div>
    ${panel('Línea a línea', 'Solo queue y alto elo', laneTbl)}
    <div class="grid g2">${panel('Sinergias de dúo', 'Resultados históricos de las parejas de campeones', synTbl)}${panel('Observaciones de composición', 'Sentido común (no entran en el cálculo)', nt)}</div>
    <div class="grid g2">${panel('Los dos drafts', '', `<div class="rs-teams">${team(me)}${team(ai)}</div>`)}${panel('Revisión de tus picks', 'Valoración estratégica del evaluador; no son puntos de probabilidad', `<h4 class="sub-h">Peores decisiones</h4>${bad}${good ? '<h4 class="sub-h" style="margin-top:12px">Aciertos</h4>' + good : ''}`)}</div>`;
}

export function duelView() {
  if (!S.T) return '<div class="empty big">Cargando datos…</div>';
  if (D.mode === 'draft' && D.st) { Promise.resolve().then(schedule); return draftView(); }
  if (D.mode === 'assign') return assignView();
  if (D.mode === 'result') return resultView();
  return setupView();
}
export function duelInput(v) { D.q = v; const g = document.querySelector('.dl-grid'); if (g) g.innerHTML = gridHtml(); }
export { PAIR_NAME };
