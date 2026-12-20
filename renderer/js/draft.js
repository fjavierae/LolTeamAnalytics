// Draft personalizado: elegís campeones y la app analiza cómo los sabéis jugar
import { playsRole } from './roomfit.js';
import { S, ROLES, ROLE_NAME, esc, pct, f1, champ, cimg, pimg, roleGlyph, pname, clamp, sampleBadge, takenFor, roleOrder } from './core.js';
import { analyzeDraft, champProfile, champSplit, counterPicks, backtest, roleData, roleOf, inParty } from './analytics.js';
import { ensureRoles, suggestRoleSwaps, isSolo } from './me.js';
import { ring, bar, wrColor } from './charts.js';
import { advise } from './advisor.js';
import { suggestPlan } from './draftplan.js';
import { liveBadge } from './lcu.js';
import { nowPanel } from './draftnow.js';
import { compProfile, adviceAgainst, FLAGS } from './comp.js';
import { ckPanel } from './champdock.js';
import { recGameBox } from './recview.js';
import { refreshFlex } from './flex.js';
import { cooldownPanel } from './cooldowns.js';
import { pregameHtml } from './pregame.js';
import { byRole } from './drafteval.js';
import { reportHtml } from './draftreport.js';
import { lolBoard, sgDrawer, coachDrawer, planNow } from './lolpick.js';
import { evaluatePlans, activePlan, planName } from './plans.js';
import { loDrawer } from './loadout.js';

export function ensureDraft() {
  if (S.draft) return;
  S.draft = null; // nada de partidas anteriores: el draft empieza vacío (lo rellena el champ select en vivo o tú a mano)
  if (!S.draft || S.draft.ours?.length !== 5) S.draft = { ours: [null, null, null, null, null], theirs: [null, null, null, null, null] };
  if (!Array.isArray(S.draft.flex) || S.draft.flex.length !== 5) S.draft.flex = [false, false, false, false, false];
  ensureRoles();
  if (S.draftFlex === undefined) { try { S.draftFlex = localStorage.getItem('lta_flex') === '1'; } catch { S.draftFlex = false; } }
}
export function saveDraft() { try { localStorage.setItem('draft', JSON.stringify(S.draft)); } catch { /* ignore */ } }

const VERDICT = {
  strong: ['Dominado', 'good', 'Rinde claramente por encima de su media con este campeón.'],
  ok: ['Sólido', 'ok', 'Experiencia suficiente y resultados normales.'],
  low: ['Poca experiencia', 'warn', 'Pocas partidas con este campeón: resultado incierto.'],
  risk: ['Riesgo', 'bad', 'Rinde claramente por debajo de su media con este campeón.'],
  unknown: ['Sin datos', 'mute', 'Sin partidas registradas con este campeón.'],
};
const sgn = (x) => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(1) + ' pp';
const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;

// Recomendados de un jugador (para el selector y para huecos vacíos)
export function recommended(pi, n = 4, role = S.profiles[pi].role) {
  const taken = S.draft ? takenFor(S.draft, pi) : new Set();
  const pool = new Map(), fixed = role === S.profiles[pi].role;
  (fixed ? S.T.players[pi].champs : roleData(pi, role).champs).filter((c) => c.g >= 2 && playsRole(c.id, role)).forEach((c) => pool.set(c.id, champProfile(pi, c.id, role)));
  (S.profiles[pi].mastery || []).filter((m) => playsRole(m.championId, role)).slice(0, 5).forEach((m) => { if (!pool.has(m.championId)) pool.set(m.championId, champProfile(pi, m.championId, role)); });
  return [...pool.values()].filter((c) => !taken.has(c.id)).sort((a, b) => b.sm - a.sm).slice(0, n);
}

function roleSel(i) { return `<select class="sel xs" data-drole="${i}" title="Posición de este jugador en la partida">${ROLES.map((r) => `<option value="${r}" ${roleOf(i) === r ? 'selected' : ''}>${ROLE_NAME[r]}</option>`).join('')}</select>`; }
// «flex»: el campeón se decide ya pero la línea después; la app propone la mejor entre las líneas del premade
function flexCtl(i, id) {
  if (!id || !inParty(i)) return '';
  const on = !!(S.draft.flex && S.draft.flex[i]), det = on && S.flexDetail && S.flexDetail[i], top = det && det[0];
  const why = top ? `<small class="fx-w">Mejor línea ahora: <b>${ROLE_NAME[top.role]}</b>${top.why.length ? ' · ' + esc(top.why.slice(0, 2).join(' · ')) : ''}${det.length > 1 ? `<br>Otras: ${det.slice(1, 3).map((d) => ROLE_NAME[d.role]).join(', ')}` : ''}</small>` : '';
  return `<label class="fx ${on ? 'on' : ''}" title="Marca esto si vas a jugar este campeón en una línea que aún no has decidido (solo se reparte entre quienes jugáis juntos)"><input type="checkbox" data-act="flex:${i}" ${on ? 'checked' : ''}> Flex · línea por decidir</label>${why}`;
}
function slotRow(i, a, swapMap) {
  const id = S.draft.ours[i], p = S.profiles[i], x = a.slots[i], role = roleOf(i), rand = !inParty(i);
  const moved = role !== p.role;
  const who = rand ? `<div class="sl-who">${roleGlyph(role)}<div class="rnd">?</div><div><b>Aleatorio</b>${roleSel(i)}</div></div>`
    : `<div class="sl-who">${roleGlyph(role)}${pimg(i, 'sm')}<div><b>${esc(p.gameName)}</b>${roleSel(i)}${moved ? `<small class="nw">habitual: ${ROLE_NAME[p.role]}</small>` : ''}</div></div>`;
  if (rand) {
    return `<div class="slot ${id ? '' : 'empty'}">${who}<button class="sl-pick ${id ? 'on' : ''}" data-pick="ours:${i}">${id ? cimg(id, 'lg') : '<span>+</span>'}</button>
      <div class="sl-info"><div class="sl-h"><b>${id ? esc(champ(id).name) : 'Elige su campeón'}</b>${id ? `<button class="x" data-clear="ours:${i}" title="Quitar">×</button>` : ''}</div><small class="dim">Jugador aleatorio: sin estadísticas propias. Cuenta para la composición y para el modelo pro.</small></div></div>`;
  }
  if (!id) {
    const rec = recommended(i, 3, role).map((r) => `<button class="rec" data-set="ours:${i}:${r.id}">${cimg(r.id, 'xs')}${esc(champ(r.id).name)}<em>${isFinite(r.wr) ? Math.round(r.wr * 100) + '%' : '—'}</em></button>`).join('');
    return `<div class="slot empty">${who}<button class="sl-pick" data-pick="ours:${i}"><span>+</span></button>
      <div class="sl-info"><b class="dim">Elige un campeón</b><div class="recs"><small>Sugeridos:</small>${rec}</div></div></div>`;
  }
  const [vt, vc, vd] = VERDICT[x.verdict];
  const sw = swapMap.get(i), SP = champSplit(i, id);
  return `<div class="slot">${who}<button class="sl-pick on" data-pick="ours:${i}" title="Cambiar campeón">${cimg(id, 'lg')}</button>
    <div class="sl-info"><div class="sl-h"><b>${esc(champ(id).name)}</b><span class="chip2 ${vc}" title="${vd}">${vt}</span>
      <button class="x" data-clear="ours:${i}" title="Quitar">×</button></div>
      ${flexCtl(i, id)}
      ${x.offRole ? `<div class="sl-off ${x.roleG >= 5 ? '' : 'bad'}">${x.roleG >= 5 ? `Fuera de su posición habitual: ${x.roleG} partidas en ${ROLE_NAME[role]}.` : `<b>Poca experiencia en ${ROLE_NAME[role]}</b> (${x.roleG} partidas): el resto de datos son poco fiables.`}</div>` : ''}
      <div class="sl-stats">
        <div><small>Partidas</small><b>${x.g}</b></div>
        <div><small>Win rate</small><b style="color:${x.g ? wrColor(x.wr) : 'var(--mut)'}">${x.g ? pct(x.wr) : '–'}</b></div>
        <div><small>KDA</small><b>${x.g ? f1(x.kda, 2) : '–'}</b></div>
        <div><small>CS/min</small><b>${x.g ? f1(x.csm) : '–'}</b></div>
        <div title="De 0 a 100: cómo juegas este campeón (KDA, farmeo, daño, visión, participación y muertes). No mira si ganas."><small>Tu nivel con él</small><b>${x.exec != null ? Math.round(x.exec) : '–'}</b></div>
        <div><small>Maestría</small><b>${x.mas ? Math.round(x.mas.points / 1000) + 'k' : '–'}</b></div>
      </div>
      <div class="sl-split"><span>Solo Q: <b>${SP.solo.g ? pct(SP.solo.wr) + ' (' + SP.solo.g + ')' : '—'}</b></span><span>Normales: <b>${SP.norm.g ? pct(SP.norm.wr) + ' (' + SP.norm.g + ')' : '—'}</b></span><span>Premade: <b>${SP.prem.g ? pct(SP.prem.wr) + ' (' + SP.prem.g + ')' : '—'}</b></span>${!SP.prem.g ? '<em class="nw">Nuevo en premade</em>' : ''}</div>
      <div class="sl-bar"><span>Win rate esperado</span>${bar(x.sm, { h: 6 })}<b style="color:${wrColor(x.sm)}">${pct(x.sm)}</b><em class="${x.delta >= 0 ? 'up' : 'dn'}">${sgn(x.delta)} vs su media</em></div>
      ${sw ? `<div class="alt">Mejor opción para ${esc(p.gameName)}: <button data-set="ours:${i}:${sw.to.id}">${cimg(sw.to.id, 'xs')}<b>${esc(champ(sw.to.id).name)}</b></button> ${pct(sw.to.wr)} en ${sw.to.g} partidas <em class="up">${sgn(sw.gain)}</em></div>` : ''}
    </div></div>`;
}

// ---------- sugerencia de draft: qué pickear cada uno, con cambios de posición y flex ----------
// Se recalcula sola cada vez que cambia el draft, la sesión o el modo flex (si ya se ha pedido una sugerencia).
function livePlan() {
  if (!S.sugOn) return null;
  const key = JSON.stringify([S.draft.ours, S.draft.theirs, S.draft.bans, S.draft.role, S.party, !!S.draftFlex, S.PM ? 1 : 0]);
  if (S.sugKey !== key) { S.sugKey = key; S.sugRes = suggestPlan(S.draft, { allowRoles: !!S.draftFlex }); }
  return S.sugRes;
}
function planPanel(R) {
  const flexBox = `<label class="bd-ck"><input type="checkbox" data-act="flex-toggle" ${S.draftFlex ? 'checked' : ''}> Permitir cambios de posición y campeones flex</label>`;
  const head = `<div class="sg-top">${flexBox}<button class="x" data-act="sug-off" title="Cerrar sugerencias">×</button></div>`;
  if (!R.ok) return panel('Sugerencias de draft', 'Qué pickear cada uno', `${head}<div class="empty">${esc(R.reason)}</div>`);
  if (!R.list.length) return panel('Sugerencias de draft', 'Qué pickear cada uno', `${head}<div class="empty">${esc(R.note || 'Sin sugerencias.')}</div>`);
  const cards = R.list.map((s, k) => `<div class="sug"><div class="sg-h"><div><b>Opción ${k + 1}${s.archName ? ' · ' + esc(s.archName) : ''}</b><small>${pct(s.est)} esperado · confianza ${s.confidence.toLowerCase()}${s.changes ? ` · ${s.changes} cambio${s.changes > 1 ? 's' : ''} de posición` : ''}</small></div><button class="btn primary" data-use="${k}">Usar este draft</button></div>
      <div class="sg-rows">${s.slots.map((x) => `<div class="sg-r">${roleGlyph(x.role)}${cimg(x.id, 'sm')}<div><b>${esc(champ(x.id).name)}</b><small>${esc(pname(x.i))} · ${ROLE_NAME[x.role]}${x.changed ? ` <em class="nw">⇄ antes ${ROLE_NAME[x.from]}</em>` : ''}${x.flex ? ' <em class="nw">flex</em>' : ''}</small></div><div class="sg-why">${x.reasons.map((t) => '<span>' + esc(t) + '</span>').join('')}</div></div>`).join('')}</div>
      ${s.warnings.length ? '<div class="sg-w">' + s.warnings.map((w) => '<p>' + w[1] + '</p>').join('') + '</div>' : ''}</div>`).join('');
  const sub = 'Qué le conviene pickear a cada uno según vuestro historial, el draft actual y las partidas pro' + (S.draftFlex ? ' · con cambios de posición' : '');
  return panel('Sugerencias de draft', sub, `${head}<div class="sugs">${cards}</div><p class="hint">Se actualiza solo cuando cambias rivales, aleatorios, posiciones o con quién juegas. Los cambios de posición solo se proponen a jugadores con 5+ partidas en la nueva posición. Las señales pro son pequeñas: úsalo como guía.</p>`);
}

// ---------- sesión: con quién juegas y cambios de posición ----------
function sessionBar() {
  if (S.me == null) return panel('Con quién juegas hoy', 'Primero dinos quién eres', '<div class="empty sm">La app se centra en ti cuando sabe quién eres.</div><button class="btn primary" data-act="session">Elegir quién eres</button>');
  const chips = S.profiles.map((p, i) => (i === S.me ? `<button class="on" disabled>${esc(p.gameName)} · tú</button>` : `<button class="${inParty(i) ? 'on' : ''}" data-act="party:${i}" title="${inParty(i) ? 'Juega contigo' : 'No juega contigo: cuenta como aleatorio'}">${esc(p.gameName)}</button>`)).join('');
  return panel('Con quién juegas hoy', isSolo() ? 'Jugando solo: el resto de huecos son aleatorios' : `${S.party.length - 1} del grupo contigo`, `<div class="seg wrap">${chips}</div><p class="hint">Marca a quienes juegan contigo; el resto cuenta como jugadores aleatorios (sin estadísticas propias). Cada hueco tiene su selector de posición.</p>`);
}
function swapPanel() {
  const R = suggestRoleSwaps(S.draft);
  if (!R.ok) return '';
  if (isSolo()) return panel('Cambio de posiciones', 'Solo entre quienes jugáis juntos', '<div class="empty sm">Estás jugando solo, así que no hay posiciones que cambiar con el grupo. En la pestaña <b>Coach</b> tienes tu entrenamiento individual en solo.</div>');
  if (!R.list.length) return panel('Cambio de posiciones', 'Solo entre quienes jugáis juntos', `<div class="empty sm">${esc(R.note)}</div>`);
  const nm = (i) => esc(S.profiles[i].gameName), pc = (v) => Math.round(v * 100) + '%';
  const cards = R.list.map((s, k) => `<div class="sw"><div class="sw-h"><b>${s.moves.map((m) => `${nm(m.i)}: ${ROLE_NAME[m.from]} → ${ROLE_NAME[m.to]}`).join(' · ')}</b><span class="chip2 good">+${s.total.toFixed(1)} pp</span><button class="btn" data-act="swaprole:${k}">Aplicar</button></div>
    ${s.moves.map((m) => `<p class="sw-e">${cimg(m.id, 'xs')} <b>${nm(m.i)}</b>: ${pc(m.wrNew)} en ${m.gNew} partidas de ${ROLE_NAME[m.to]} (${pc(m.wrOld)} en ${m.gOld} de ${ROLE_NAME[m.from]}). ${esc(champ(m.id).name)} en pro: ${pc(m.proNew.wr)} como ${ROLE_NAME[m.to]} (${m.proNew.g} part.) frente a ${pc(m.proOld.wr)} como ${ROLE_NAME[m.from]} (${m.proOld.g}).</p>`).join('')}</div>`).join('');
  return panel('Cambio de posiciones recomendado', 'Solo entre quienes jugáis juntos', `${cards}<p class="hint">Se valora con las partidas pro (campeón en esa posición) y con lo que cada jugador ha hecho en la nueva posición, y solo si tiene 5+ partidas en ella. La mejora es pequeña y orientativa: coméntalo con tu equipo antes de cambiar.</p>`);
}

// ---------- asesor de selección ----------
function advisorPanel() {
  S.adv = S.adv || { pi: 0 };
  const firstParty = S.profiles.findIndex((_, k) => inParty(k));
  const pi = inParty(Math.min(S.adv.pi, S.profiles.length - 1)) ? Math.min(S.adv.pi, S.profiles.length - 1) : Math.max(0, firstParty), R = advise(pi, S.draft);
  const tabs = `<div class="seg">${S.profiles.map((p, i) => (inParty(i) ? `<button class="${i === pi ? 'on' : ''}" data-act="adv:${i}">${esc(p.gameName)} · ${ROLE_NAME[roleOf(i)]}</button>` : '')).join('')}</div>`;
  if (!R.ok) return panel('Asesor de selección', 'Qué pick conviene según rivales y compañeros', `${tabs}<div class="empty">${esc(R.reason)}</div>`);
  const pc = (v) => Math.round(v * 100) + '%', pp = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + ' pp';
  const row = (x, kind) => {
    const chips = [];
    if (x.lane) chips.push(`<span class="ad-c" title="Partidas pro de esta línea con este duelo">${x.lane.duo ? `Dúo ${esc(x.lane.duo.mine.map((i) => champ(i).name).join(' + '))} contra ${esc(x.lane.duo.foes.map((i) => champ(i).name).join(' + '))}` : `Contra ${esc(champ(x.lane.foe).name)}`} (pro): <b style="color:${wrColor(x.lane.wr)}">${pc(x.lane.wr)}</b> · ${x.lane.g} part.${x.lane.g < 5 ? ' <em class="nw">pocas</em>' : ''}</span>`);
    x.syn.forEach((s) => chips.push(`<span class="ad-c">Con ${esc(champ(s.with).name)} (${s.name}, pro): <b style="color:${wrColor(s.wr)}">${pc(s.wr)}</b> · ${s.g} part.${s.g < 5 ? ' <em class="nw">pocas</em>' : ''}</span>`));
    chips.push(`<span class="ad-c">En pro, en su línea: <b style="color:${wrColor(x.proWr)}">${pc(x.proWr)}</b> · ${x.proN} part.</span>`);
    chips.push(x.P.g ? `<span class="ad-c ad-me">Tú: <b style="color:${wrColor(x.P.sm)}">${pc(x.P.wr)}</b> en ${x.P.g} part. (${pp(100 * x.P.delta)} vs tu media)</span>` : `<span class="ad-c ad-me">Tú: sin partidas${x.P.mas ? ' · maestría ' + Math.round(x.P.mas.points / 1000) + 'k' : ''}</span>`);
    if (x.mu) chips.push(`<span class="ad-c ad-me">Tú contra ese rival: ${x.mu.w}–${x.mu.g - x.mu.w}</span>`);
    return `<div class="ad-r">${cimg(x.id, 'md')}<div class="ad-b"><div class="ad-h"><b>${esc(champ(x.id).name)}</b><span class="chip2 ${x.pro >= 1 ? 'good' : x.pro <= -1 ? 'bad' : 'mute'}" title="Aportación de este pick en el contexto actual según las partidas pro">${pp(x.pro)} contexto pro</span><button class="btn" data-set="ours:${pi}:${x.id}">Elegir</button></div><div class="ad-cs">${chips.join('')}</div></div></div>`;
  };
  const col = (t, sub, list, none) => `<div><h4 class="sub-h">${t} <small>${sub}</small></h4>${list.length ? list.map((x) => row(x)).join('') : `<div class="empty sm">${none}</div>`}</div>`;
  const ctx = `${R.allies} compañero${R.allies === 1 ? '' : 's'} y ${R.enemies} rival${R.enemies === 1 ? '' : 'es'} elegidos${R.foe ? '' : ' · aún no hay rival en tu línea'}`;
  const rep = R.rep ? `<p class="hint"><b>Cuánto fiarse:</b> el modelo pro acierta el ${pct(R.rep.acc)} de los drafts (el lado azul solo, ${pct(R.rep.accSide)}), así que sus señales son <b>pequeñas</b>: úsalas para desempatar entre picks que ya controlas, no como veredicto. «Pocas» indica menos de 5 partidas pro de ese duelo o dúo.</p>` : '';
  return panel('Asesor de selección', ctx + ' ' + liveBadge(), `${tabs}<div class="grid g2" style="margin-top:12px">${col('Mejor pick ahora', 'los que ya sabes jugar', R.best, 'No hay picks con suficiente experiencia tuya y datos pro en esta línea.')}${col('Para practicar', 'poco jugados y buenos en este contexto', R.practice, 'Ningún campeón poco jugado destaca con este draft (se exige ≥20 partidas pro y señal positiva).')}</div>${rep}`);
}

export function draft() {
  ensureDraft();
  refreshFlex(); // líneas propuestas para los picks flex (solo entre el premade)
  const { ours, theirs } = S.draft;
  const A = analyzeDraft(ours, theirs);
  const swapMap = new Map((A.swaps || []).map((s) => [s.slot, s]));
  const has = A.filled > 0;

  const slots = roleOrder().map((i) => slotRow(i, A, swapMap)).join('');
  const enemy = ROLES.map((r, i) => {
    const id = theirs[i], e = A.enemy?.find((x) => x.slot === i);
    return `<div class="eslot"><div class="es-r">${roleGlyph(r)}<small>${ROLE_NAME[r]}</small></div>
      <button class="sl-pick ${id ? 'on' : ''}" data-pick="theirs:${i}">${id ? cimg(id, 'lg') : '<span>+</span>'}</button>
      ${id ? `<b class="es-n">${esc(champ(id).name)}</b><button class="x sm" data-clear="theirs:${i}">×</button>` : '<b class="es-n dim">Rival</b>'}
      ${e ? `<small class="es-h">${e.g ? `Os enfrentasteis ${e.g}× · <b style="color:${wrColor(e.wr)}">${pct(e.wr)}</b>` : 'Sin historial'}</small>${e.lane ? `<small class="es-h">Duelo de línea: <b style="color:${wrColor(e.lane.wr)}">${pct(e.lane.wr)}</b> (${e.lane.g})</small>` : ''}` : ''}${id ? counterHtml(i, id) : ''}</div>`;
  }).join('');

  // Predicción
  const confCls = { Baja: 'bad', Media: 'warn', Alta: 'good' }[A.confidence] || 'mute';
  const half = has ? 1.96 * Math.sqrt(0.25 / (A.games + 10)) : 0;
  const bt = backtest();
  const btHtml = bt.acc != null ? `<p class="hint"><b>Fiabilidad del modelo:</b> en vuestras ${bt.n} partidas de 5 jugadores habría acertado el resultado el <b>${pct(bt.acc)}</b> de las veces (el azar es 50%). Los drafts que puntúa ≥50% ganaron ${pct(bt.wrHi)} (${bt.nHi}) y los que puntúa por debajo, ${pct(bt.wrLo)} (${bt.nLo}).</p>` : `<p class="hint"><b>Fiabilidad del modelo:</b> aún no se puede validar (${bt.n} partidas de 5 jugadores; hacen falta 12).</p>`;
  const pred = has ? `<div class="pred"><div class="pred-r">${ring(A.est, { size: 128, stroke: 10, color: wrColor(A.est), label: pct(A.est), sub: 'win rate esperado' })}</div>
      <div class="pred-d">
        <div class="brk"><span>Dominio individual medio</span><b>${pct(A.base, 1)}</b></div>
        <div class="brk"><span>Sinergias entre campeones <small>(${A.synergyN} pares con datos)</small></span><b class="${A.synergy >= 0 ? 'up' : 'dn'}">${sgn(0.4 * A.synergy)}</b></div>
        <div class="brk"><span>Historial contra el rival</span><b class="${A.enemyAdj >= 0 ? 'up' : 'dn'}">${A.enemy.length ? sgn(0.3 * A.enemyAdj) : '—'}</b></div>
        <div class="brk tot"><span>Confianza de la estimación</span><span class="chip2 ${confCls}">${A.confidence} · ${A.games} partidas base</span></div>
      </div></div>
      <p class="hint">Rango razonable: <b>${pct(clamp(A.est - half, 0, 1))} – ${pct(clamp(A.est + half, 0, 1))}</b>. Estimación a partir de vuestro historial (win rate suavizado hacia la media de cada jugador). Es una guía, no una predicción exacta.</p>${btHtml}`
    : '<div class="empty">Elige al menos un campeón para ver el análisis.</div>';

  const warns = has && A.warnings.length ? `<div class="alerts">${A.warnings.map(([k, t]) => `<div class="al ${k}"><i></i><p>${t}</p></div>`).join('')}</div>` : (has ? '<div class="empty">Sin alertas relevantes.</div>' : '<div class="empty">—</div>');

  // Composición
  const comp = has ? (() => {
    const mx = Math.max(1, A.comp.ad, A.comp.ap, A.comp.front);
    const row = (l, v, c) => `<div class="hrow"><span>${l}</span>${bar(v, { max: mx, color: c, h: 8 })}<b>${v}</b></div>`;
    const tg = Object.entries(A.comp.tags).filter(([, n]) => n).map(([t, n]) => `<span class="chip2 mute">${{ Tank: 'Tanque', Fighter: 'Luchador', Mage: 'Mago', Assassin: 'Asesino', Marksman: 'Tirador', Support: 'Soporte' }[t]} ×${n}</span>`).join('');
    const E = compProfile(theirs), ecs = E.n >= 2 ? `<h4 class="sub-h">Rival (${E.n} campeones)</h4><div class="nw-dm"><i class="ad" style="width:${Math.round(E.ad * 100)}%">${Math.round(E.ad * 100)}% físico</i><i class="ap" style="width:${Math.round(E.ap * 100)}%">${Math.round(E.ap * 100)}% mágico</i></div><div class="chips">${E.flags.map((f) => `<span class="chip2 ${FLAGS[f].tone}">${FLAGS[f].name}</span>`).join('') || '<span class="chip2 mute">Equilibrada</span>'}</div>${adviceAgainst(E).map((t) => `<p class="hint">${esc(t.text)}</p>`).join('')}` : '<p class="hint">Añade rivales para ver su composición.</p>';
    return row('Daño físico (AD)', A.comp.ad, 'var(--orange)') + row('Daño mágico (AP)', A.comp.ap, 'var(--accent)') + row('Frontline', A.comp.front, 'var(--win)') + `<div class="chips">${tg}</div>${ecs}`;
  })() : '<div class="empty">—</div>';

  // Sinergias
  const pairs = has ? A.pairs.filter((p) => p.combo || p.duo) : [];
  const syn = pairs.length ? pairs.map((p) => `<div class="srow">${cimg(p.a, 'sm')}<span class="plus">+</span>${cimg(p.b, 'sm')}<span class="grow">${esc(champ(p.a).name)} + ${esc(champ(p.b).name)}<small>${esc(pname(p.i))} · ${esc(pname(p.j))}</small></span>
      <div class="r">${p.combo ? `<b style="color:${wrColor(p.combo.wr)}">${pct(p.combo.wr)}</b>${sampleBadge(p.combo.w, p.combo.g)}<em>${p.combo.g} part. con estos campeones</em>` : `<b style="color:${wrColor(p.duo.wr)}">${pct(p.duo.wr)}</b>${sampleBadge(p.duo.w, p.duo.g)}<em>${p.duo.g} part. como dúo</em>`}</div></div>`).join('')
    : '<div class="empty">No hay historial suficiente de estas parejas de campeones. Probad el combo en normales para generar datos.</div>';

  // Recomendaciones
  const rec = [];
  (A.swaps || []).filter((s) => inParty(s.slot)).slice(0, 3).forEach((s) => rec.push(`<div class="rc"><b>Cambiar a ${esc(pname(s.slot))}</b> de ${esc(champ(s.from.id).name)} a <button data-set="ours:${s.slot}:${s.to.id}">${esc(champ(s.to.id).name)}</button> · ${sgn(s.gain)} (${pct(s.to.wr)} en ${s.to.g} partidas)</div>`));
  (A.bans || []).forEach((b) => rec.push(`<div class="rc"><b>Banear</b> ${cimg(b.id, 'xs')} ${esc(champ(b.id).name)} · solo ganáis ${pct(b.wr)} contra él (${b.g} partidas)</div>`));
  const recs = has ? (rec.join('') || '<div class="empty">Este draft ya usa vuestras mejores opciones.</div>') : '<div class="empty">—</div>';

  const PLAN = livePlan();
  const sug = PLAN ? planPanel(PLAN) : '';
  const saved = savedPanel();
  const pi = S.me != null ? S.me : Math.min((S.adv && S.adv.pi) || 0, S.profiles.length - 1);
  const rr = () => { try { window.__lta.render(true); } catch { /* sin ventana */ } };
  // contenido del panel del coach (se calcula solo si está abierto)
  const bodies = {
    now: () => `${S.me == null ? sessionBar() : ''}${nowPanel(A, advise(pi, S.draft), pi, rr)}${sug}<details class="dmore"><summary>Ver el asesor completo de cada jugador</summary>${advisorPanel()}</details>`,
    report: () => {
      const mineByRole = byRole(ours, roleOf);
      const nm = mineByRole.filter(Boolean).length, nf = theirs.filter(Boolean).length;
      return reportHtml(mineByRole, theirs, ['Vuestro equipo', 'Rival']) || `<div class="empty">El informe compara cinco contra cinco: faltan ${5 - nm} de los vuestros y ${5 - nf} del rival.</div>`;
    },
    team: () => `${sessionBar()}<div class="grid g-dr">${panel('Nuestro equipo', `${A.filled}/5 campeones`, `<div class="slots">${slots}</div>`)}${panel('Equipo rival', 'Opcional · añade lo que conozcas del draft enemigo', `<div class="eslots">${enemy}</div>`)}</div>${swapPanel()}${saved}`,
    analysis: () => `<div class="grid g-dr">${panel('Estimación', 'Win rate esperado', pred)}${panel('Alertas', 'Riesgos y fortalezas del draft', warns)}</div><div class="grid g3">${panel('Composición', 'Tipos de daño y frontline', comp)}${panel('Sinergias del draft', 'Qué os ha funcionado juntos', syn)}${panel('Recomendaciones', 'Cambios y bans', recs)}</div>`,
  };
  const banner = `<div class="lp-banner"><div class="lp-t"><small>Vuestro plan</small><h2>${planNow() ? esc(planName(planNow())) : 'Sin plan'}</h2></div>
    <div class="lp-bt">${recGameBox()}${S.lcu && S.lcu.on ? `<span class="chip2 ${S.lcu.state === 'select' ? 'good' : 'mute'}" title="Lectura del champ select del cliente de League: se actualiza solo">● ${S.lcu.state === 'select' ? 'En champ select' : 'En vivo'}</span>` : '<button class="btn" data-act="lcu-toggle" title="Lee tu champ select del cliente de League y te trae aquí solo">Detectar champ select</button>'}
      <button class="btn" data-view="team" title="Tu tier list de comodidad: lo que dices que dominas pesa en las sugerencias">Mi tier list</button><button class="btn" data-act="draft-suggest" title="Propone un draft completo para vuestro premade">Sugerir draft</button><button class="btn" data-act="draft-clear-all" title="Vacía el draft: vuestro equipo y el rival">Limpiar todo</button></div></div>`;
  // enfriamientos del duelo: con tu campeón preseleccionado o elegido y, ya en partida, con lo que quedó del champ select
  const live = S.held ? S.held.mePi : S.lcu && S.lcu.state === 'select' && S.adv && S.adv.pi != null ? S.adv.pi : pi;
  // a petición, la pantalla entera es el informe previo
  if (S.preview && (ours.some(Boolean) || theirs.some(Boolean))) return `${pregameHtml({ ours, theirs, mePi: live, loading: false, rerender: rr })}${ckPanel(rr)}`;
  const full = ours.filter(Boolean).length + theirs.filter(Boolean).length >= 6 ? '<div class="btns"><button class="btn primary" data-act="pre-open">Ver el informe completo antes de la partida</button></div>' : '';
  const held = S.held ? `<div class="lp-next"><span><b>Selección terminada.</b> Esto se queda aquí para consultarlo mientras juegas, hasta la próxima selección.</span><div class="btns">${full ? '<button class="btn" data-act="pre-open">Informe de la partida</button>' : ''}<button class="btn" data-act="draft-clear-all">Cerrar y limpiar</button></div></div>` : '';
  const liveCd = ours[live] ? cooldownPanel({ ours, theirs, mePi: live, rerender: rr }) : '';
  return `${held}${lolBoard(banner, bodies, rr)}${held ? '' : full}${liveCd}${sgDrawer()}${loDrawer(rr)}${ckPanel(rr)}`;
}

// ---------- selector ----------
export function pickerShell(side, i) {
  const title = side === 'ours' ? `Campeón para ${inParty(i) ? esc(pname(i)) : 'un jugador aleatorio'} · ${ROLE_NAME[roleOf(i)]}` : `Campeón rival · ${ROLE_NAME[ROLES[i]]}`;
  const rec = side === 'ours' && inParty(i) ? recommended(i, 6, roleOf(i)) : [];
  const recHtml = rec.length ? `<div class="pk-sec"><h4>Mejores opciones de ${inParty(i) ? esc(pname(i)) : 'este jugador'}</h4><div class="pk-rec">${rec.map((r) => `<button class="pk big" data-set="ours:${i}:${r.id}">${cimg(r.id, 'md')}<span><b>${esc(champ(r.id).name)}</b><small>${r.g ? pct(r.wr) + ' · ' + r.g + ' part.' : 'Maestría ' + Math.round((r.mas?.points || 0) / 1000) + 'k'}</small></span></button>`).join('')}</div></div>` : '';
  return `<div class="modal-card"><header><h3>${title}</h3><button class="x" data-act="close-modal">×</button></header>
    <input id="pq" type="search" placeholder="Buscar campeón…" autocomplete="off">${recHtml}
    <div class="pk-sec"><h4>Todos los campeones</h4><div class="pk-grid" id="pgrid">${pickerGrid(side, i, '')}</div></div></div>`;
}
export function pickerGrid(side, i, q) {
  const n = q.trim().toLowerCase();
  const list = Object.values(S.champs).filter((c) => !n || c.name.toLowerCase().includes(n) || c.id.toLowerCase().includes(n)).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  if (!list.length) return '<div class="empty">Sin resultados</div>';
  return list.map((c) => {
    const pr = side === 'ours' && inParty(i) ? champProfile(i, c.key, roleOf(i)) : null;
    return `<button class="pk" data-set="${side}:${i}:${c.key}" title="${esc(c.name)}">${cimg(c.key, 'md')}<small>${esc(c.name)}</small>${pr && pr.g ? `<em style="color:${wrColor(pr.wr)}">${Math.round(pr.wr * 100)}%</em>` : ''}</button>`;
  }).join('');
}
export { clamp };

// Mejores respuestas históricas de nuestro jugador de esa línea contra el campeón rival
function counterHtml(line, id) {
  const i = S.profiles.findIndex((_, k) => roleOf(k) === ROLES[line]); // quién juega esa línea en nuestro equipo
  if (i < 0 || !inParty(i)) return ''; // un jugador aleatorio no tiene historial vuestro
  const cp = counterPicks(i, id);
  if (!cp.length) return `<small class="es-h dim">Sin historial de ${esc(pname(i))} contra él.</small>`;
  return `<small class="es-h">Tus respuestas (${esc(pname(i))}):</small><div class="es-c">${cp.map((c) => `<span title="${c.g} partidas"><img class="cimg xs" src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/champion/${champ(c.id).id}.png" alt="">${Math.round(c.wr * 100)}%${sampleBadge(c.w, c.g)}</span>`).join('')}</div>`;
}

// ---------- drafts guardados ----------
const DK = 'drafts_v1';
export const loadDrafts = () => { try { return JSON.parse(localStorage.getItem(DK) || '[]'); } catch { return []; } };
const saveDrafts = (d) => { try { localStorage.setItem(DK, JSON.stringify(d)); } catch { /* ignore */ } };
export function saveCurrentDraft(name) {
  ensureDraft();
  const d = loadDrafts();
  d.unshift({ name: (name || '').trim() || 'Draft ' + new Date().toLocaleDateString('es-ES'), ours: [...S.draft.ours], theirs: [...S.draft.theirs], at: Date.now() });
  saveDrafts(d.slice(0, 20));
}
export function loadSavedDraft(i) { const d = loadDrafts()[i]; if (d) { S.draft.ours = [...d.ours]; S.draft.theirs = [...d.theirs]; saveDraft(); } }
export function deleteSavedDraft(i) { const d = loadDrafts(); d.splice(i, 1); saveDrafts(d); }
function savedPanel() {
  const list = loadDrafts();
  const rows = list.map((d, i) => {
    const a = analyzeDraft(d.ours, d.theirs, true);
    return `<div class="sv"><div class="chs">${d.ours.map((id) => (id ? cimg(id, 'sm') : '<span class="cimg sm ph"></span>')).join('')}</div><div class="sv-n"><b>${esc(d.name)}</b><small>${a.filled ? pct(a.est) + ' esperado · ' : ''}${new Date(d.at).toLocaleDateString('es-ES')}${d.theirs.some(Boolean) ? ' · con rival' : ''}</small></div><div class="sv-b"><button class="btn" data-dload="${i}">Cargar</button><button class="lnk" data-ddel="${i}">Borrar</button></div></div>`;
  }).join('') || '<div class="empty sm">Aún no has guardado ningún draft.</div>';
  return panel('Drafts guardados', 'Prepara y compara composiciones (scrims, torneos)', `<div class="sv-add"><input id="dname" type="text" placeholder="Nombre del draft (p. ej. «Poke vs Yone»)" maxlength="40"><button class="btn primary" data-act="draft-save">Guardar el draft actual</button></div><div class="svs">${rows}</div>`);
}
