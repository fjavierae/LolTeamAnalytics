// Informe de un draft completo: puntuaciones por apartado, peleas de cinco en ocho situaciones, fases y desventaja de oro, y
// resumen de cada equipo. Sale de las mismas funciones y mecánicas que el evaluador. NO es una probabilidad ni una simulación:
// es razonamiento de juego sobre las piezas de cada equipo, y así se presenta.
import { ROLES, ROLE_NAME, champ, esc, cimg } from './core.js';
import { traits } from './plans.js';
import { teamEval, synergiesOf, winConditions, funcLevel as lv, immobileCarry } from './drafteval.js';
import { CURVE } from './champcurve.js';
import { MECH } from './champmech.js';
import { idKey } from './compsets.js';
import { ogLane } from './opggdata.js';

const nm = (id) => champ(id).name;
const key = (id) => idKey(champ(id));
const inSet = (id, s) => s.has(key(id));
const sum = (ids, f) => ids.reduce((s, id) => s + f(id), 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const list = (ids, n = 3) => ids.slice(0, n).map(nm).join(', ');
const top = (ids, f, min = 0.5) => ids.filter((id) => f(id) >= min).sort((a, b) => f(b) - f(a));
export const isEarly = (id) => inSet(id, CURVE.early);
export const isLate = (id) => inSet(id, CURVE.late) || (!isEarly(id) && !!traits(id).sig.scale);
const teamUlt = (id) => inSet(id, CURVE.teamUlt);
const earlyV = (id) => (isEarly(id) ? 1 : isLate(id) ? 0.2 : 0.55);
const lateV = (id) => (isLate(id) ? 1 : isEarly(id) ? 0.25 : 0.55);
const tf = (id) => traits(id).strat.teamfight;
const midV = (id) => 0.35 + 0.4 * tf(id) + (teamUlt(id) ? 0.2 : 0) + (isEarly(id) ? 0.1 : 0);
const hard = (id) => MECH.hard.has(key(id));

// ---------- puntuaciones 0-10 ----------
const SCORES = [
  ['teamfight', 'Teamfight', tf, 4],
  ['early', 'Early', earlyV, 4.2],
  ['mid', 'Mid game', midV, 4.2],
  ['late', 'Late', lateV, 4.2],
  ['scaling', 'Escalado', (id) => (isLate(id) ? 1 : 0), 3],
  ['engage', 'Engage', (id) => lv(id, 'engage'), 2.5],
  ['frontline', 'Frontline', (id) => lv(id, 'front'), 2.5],
  ['dps', 'Daño sostenido', (id) => lv(id, 'dps'), 3],
  ['peel', 'Peel', (id) => lv(id, 'peel'), 2.5],
  ['poke', 'Poke', (id) => lv(id, 'poke'), 3],
  ['pick', 'Pick', (id) => lv(id, 'pick'), 3],
  ['split', 'Split push', (id) => lv(id, 'split'), 2],
  ['objectives', 'Control de objetivos', (id) => 0.5 * lv(id, 'zone') + 0.4 * lv(id, 'dps') + 0.3 * lv(id, 'front') + (traits(id).sig.objectives || traits(id).strat.affinity.includes('objectives') ? 0.5 : 0), 4.5],
];
export function scoresOf(ids) {
  const out = SCORES.map(([k, label, f, cap]) => ({ key: k, label, value: Math.round(10 * Math.min(1, sum(ids, f) / cap)), who: ['early', 'late', 'mid'].includes(k) ? top(ids, f, 0.9) : top(ids, f) }));
  const hs = ids.filter(hard), us = ids.filter(teamUlt);
  out.push({ key: 'ease', label: 'Facilidad de ejecución', value: clamp(Math.round(10 - 2 * hs.length - Math.max(0, us.length - 2)), 0, 10), who: [...hs, ...us.filter((id) => !hs.includes(id))] });
  return out;
}

// ---------- rasgos que deciden una pelea ----------
const ATTR = {
  init: ['iniciación', (id) => lv(id, 'engage') + 0.3 * lv(id, 'pick'), 3],
  counter: ['respuesta a la entrada rival', (id) => lv(id, 'disengage') + 0.7 * lv(id, 'peel') + 0.3 * lv(id, 'zone'), 3.5],
  follow: ['seguimiento', (id) => lv(id, 'follow'), 3],
  front: ['aguante delante', (id) => lv(id, 'front'), 2.5],
  dps: ['daño sostenido', (id) => lv(id, 'dps'), 3],
  burst: ['daño explosivo', (id) => lv(id, 'burst'), 3],
  pick: ['capacidad de atrapar', (id) => lv(id, 'pick'), 3],
  access: ['acceso a la retaguardia', (id) => lv(id, 'dive') + 0.4 * lv(id, 'pick'), 3],
  zone: ['control de zona', (id) => lv(id, 'zone'), 2.5],
  poke: ['poke', (id) => lv(id, 'poke'), 3],
  sustain: ['curación y aguante en el tiempo', (id) => lv(id, 'sustain') + 0.3 * lv(id, 'utility'), 2],
  area: ['definitivas de pelea', (id) => (teamUlt(id) ? 1 : 0), 3],
  scale: ['escalado', (id) => (isLate(id) ? 1 : 0), 3],
  tf: ['afinidad de teamfight', tf, 4],
};
const attr = (ids, k) => Math.min(1, sum(ids, ATTR[k][1]) / ATTR[k][2]);
const comboBonus = (team) => Math.min(1, synergiesOf(team).filter((s) => s.type === 'combo' || s.type === 'combo de tres' || s.type === 'seguimiento').reduce((s, x) => s + x.v, 0) / 2);

// cada situación: qué pesa para cada lado (A = primer equipo, B = segundo)
const W = (o) => o;
export const FIGHTS = [
  ['frontal', 'Pelea frontal', 'Los dos equipos llegan enteros y de cara.', W({ front: 1, dps: 1, tf: 0.8, counter: 0.6, follow: 0.5, init: 0.5, area: 0.5, combo: 0.6 })],
  ['ambush', 'Emboscada', 'Una pelea que empieza atrapando a alguien sin aviso.', W({ pick: 1.3, burst: 1, access: 0.8, init: 0.6, counter: 0.4 })],
  ['dragon', 'Zona estrecha de dragón', 'Poco espacio: mandan las áreas y quién controla las entradas.', W({ area: 1.3, zone: 1.1, combo: 1, init: 0.8, front: 0.7, poke: 0.3 })],
  ['baron', 'Pelea en Nashor', 'Hay que matar el objetivo y defenderlo a la vez.', W({ dps: 1.3, zone: 1, front: 1, counter: 0.6, area: 0.6, pick: 0.3 })],
  ['afterpoke', 'Después de poke', 'La pelea llega tras un rato de desgaste desde lejos.', W({ poke: 1.5, sustain: 1, counter: 0.7, dps: 0.4, init: 0.4 })],
  ['aEngages', 'Inicia el primer equipo', 'El primero entra; el segundo tiene que recibir.', W({ init: 1.3, follow: 1, area: 0.7, combo: 0.9, front: 0.5 }), W({ counter: 1.5, dps: 0.7, front: 0.6, area: 0.4 })],
  ['bEngages', 'Inicia el segundo equipo', 'El segundo entra; el primero tiene que recibir.', W({ counter: 1.5, dps: 0.7, front: 0.6, area: 0.4 }), W({ init: 1.3, follow: 1, area: 0.7, combo: 0.9, front: 0.5 })],
];
// por detrás en oro: pesa lo que sigue funcionando sin objetos
const BEHIND = W({ init: 1, pick: 1, area: 1.1, zone: 0.8, poke: 0.5, counter: 0.7, scale: 0.9, combo: 0.5 });
const AHEAD = W({ dps: 1, front: 1, burst: 0.8, access: 0.8, init: 0.5, counter: 0.5 });
function sideScore(team, weights) {
  const ids = team.filter(Boolean), rows = Object.entries(weights).map(([k, w]) => ({ k, w, v: k === 'combo' ? comboBonus(team) : attr(ids, k) }));
  return { v: sum2(rows.map((r) => r.w * r.v)) / sum2(rows.map((r) => r.w)), rows };
}
const sum2 = (l) => l.reduce((s, v) => s + v, 0);
const label = (k) => (k === 'combo' ? 'combinaciones de habilidades' : ATTR[k][0]);
function verdict(a, b) {
  const d = a.v - b.v, win = Math.abs(d) < 0.08 ? 0 : d > 0 ? 1 : 2;
  const mine = win === 2 ? b : a, other = win === 2 ? a : b;
  const why = mine.rows.map((r) => { const o = other.rows.find((x) => x.k === r.k); return { k: r.k, d: r.w * (r.v - (o ? o.v : 0.4)) }; }).filter((x) => x.d > 0.12).sort((x, y) => y.d - x.d).slice(0, 2).map((x) => label(x.k));
  return { win, margin: Math.abs(d) >= 0.2 ? 'clara' : win ? 'ligera' : 'pareja', why };
}
// quién hace qué en una pelea de este equipo contra el otro
export function rolesOf(team, foe) {
  const ids = team.filter(Boolean), fo = foe.filter(Boolean);
  const dmg = [...ids].sort((a, b) => lv(b, 'dps') - lv(a, 'dps') || Number(immobileCarry(b)) - Number(immobileCarry(a)));
  const carry = ids.find(immobileCarry) || (lv(dmg[0], 'dps') >= 0.5 ? dmg[0] : null);
  const target = fo.find(immobileCarry) || top(fo, (id) => lv(id, 'dps'))[0] || top(fo, (id) => lv(id, 'burst'))[0] || null;
  const guards = top(ids.filter((id) => id !== carry), (id) => lv(id, 'peel') + 0.6 * lv(id, 'disengage'));
  const threats = top(fo, (id) => lv(id, 'dive') + 0.5 * lv(id, 'pick'));
  const danger = sum(threats, (id) => lv(id, 'dive') + 0.4 * lv(id, 'pick')), cover = sum(guards, (id) => lv(id, 'peel') + 0.7 * lv(id, 'disengage'));
  const survival = !carry ? null : danger < 0.75 ? 'seguro: casi nada llega hasta él' : cover >= 0.8 * danger ? 'defendible si la protección se guarda para él' : 'en peligro: la amenaza rival supera a la protección';
  const rest = ids.filter((id) => id !== carry), left = sum(rest, (id) => lv(id, 'dps'));
  return {
    initiate: top(ids, (id) => lv(id, 'engage')), receive: top(ids, (id) => lv(id, 'front')), target, carry, guards, access: top(ids, (id) => lv(id, 'dive')),
    combos: synergiesOf(team).filter((s) => s.type === 'combo' || s.type === 'combo de tres').slice(0, 2).map((s) => s.text),
    counters: top(ids, (id) => lv(id, 'disengage')), sustained: top(ids, (id) => lv(id, 'dps')), survival,
    ifCarryDies: !carry ? 'no depende de un solo carry' : left >= 1.5 ? 'queda daño sostenido de sobra' : left >= 0.75 ? 'queda algo de daño sostenido: la pelea se acorta' : 'se queda casi sin daño sostenido: hay que decidir la pelea antes',
    ults: ids.filter(teamUlt),
  };
}
export function fightScenarios(a, b) {
  const out = FIGHTS.map(([k, name, what, wa, wb]) => ({ key: k, name, what, ...verdict(sideScore(a, wa), sideScore(b, wb || wa)) }));
  const behind = (x, y, who) => { const v = verdict(sideScore(x, BEHIND), sideScore(y, AHEAD)); return { who, ...v }; };
  out.push({ key: 'economy', name: 'Un equipo por detrás en oro', what: 'Qué le queda a quien va por detrás frente a la ventaja del otro.', behindA: behind(a, b, 1), behindB: behind(b, a, 2) });
  return out;
}

// ---------- fases y oro ----------
const PHASES = [
  ['early', 'Primeros niveles', (t) => sideScore(t, W({ pick: 0.5 })).v * 0.3 + (sum(t.filter(Boolean), earlyV) / 5) * 0.7],
  ['six', 'Nivel 6', (t) => (sum(t.filter(Boolean), earlyV) / 5) * 0.4 + sideScore(t, W({ area: 1, init: 0.6, pick: 0.6 })).v * 0.6],
  ['objectives', 'Primeros objetivos', (t) => (sum(t.filter(Boolean), earlyV) / 5) * 0.35 + sideScore(t, W({ zone: 1, area: 0.8, init: 0.7, dps: 0.5 })).v * 0.65],
  ['m15', 'Minuto 15', (t) => (sum(t.filter(Boolean), midV) / 5) * 0.5 + (sum(t.filter(Boolean), earlyV) / 5) * 0.2 + sideScore(t, W({ tf: 1, pick: 0.6 })).v * 0.3],
  ['m20', 'Minuto 20', (t) => (sum(t.filter(Boolean), midV) / 5) * 0.6 + sideScore(t, W({ tf: 1, zone: 0.6, front: 0.6 })).v * 0.4],
  ['mid', 'Mid game', (t) => (sum(t.filter(Boolean), midV) / 5) * 0.5 + sideScore(t, W({ tf: 1, dps: 0.7, front: 0.7, combo: 0.5 })).v * 0.5],
  ['late', 'Late game', (t) => (sum(t.filter(Boolean), lateV) / 5) * 0.55 + sideScore(t, W({ dps: 1, front: 0.8, counter: 0.7, tf: 0.6 })).v * 0.45],
];
export function phasesOf(a, b) {
  return PHASES.map(([k, name, f]) => { const d = f(a) - f(b); return { key: k, name, win: Math.abs(d) < 0.06 ? 0 : d > 0 ? 1 : 2, margin: Math.abs(d) >= 0.15 ? 'clara' : Math.abs(d) >= 0.06 ? 'ligera' : 'pareja' }; });
}
// con oro igual o por detrás: qué puede seguir haciendo un equipo. El oro del rival no cambia quién tiene mejor composición.
export const GOLD = [0, 2000, 3000, 5000];
export function goldPlan(team, deficit) {
  const ids = team.filter(Boolean), tools = [];
  const area = ids.filter(teamUlt), picks = top(ids, (id) => lv(id, 'pick')), zone = top(ids, (id) => Math.max(lv(id, 'zone'), lv(id, 'poke')), 1), late = ids.filter(isLate), split = top(ids, (id) => lv(id, 'split'), 1), init = top(ids, (id) => lv(id, 'engage'), 1);
  if (!deficit) { const w = winConditions(ids)[0]; return [w ? `Buscar su forma de ganar: ${w.name}${w.who.length ? ` con ${list(w.who)}` : ''}` : 'Sin una forma de ganar marcada: aprovechar las líneas']; }
  if (deficit <= 2000) { tools.push('Todavía puede pelear si elige el terreno'); if (init.length) tools.push(`iniciar con ${list(init, 2)} cuando estén las definitivas`); }
  if (deficit === 3000) tools.push('Nada de peleas de frente sin preparación: visión primero');
  if (deficit >= 5000) tools.push('Solo peleas ganadas de antemano: un error del rival o un objetivo que le obligue a entrar en estrecho');
  if (picks.length && deficit >= 2000) tools.push(`cazar a uno solo con ${list(picks, 2)}`);
  if (area.length >= 2) tools.push(`una pelea bien puesta con ${list(area, 3)} puede dar la vuelta`);
  if (zone.length && deficit >= 3000) tools.push(`limpiar oleadas y defender con ${list(zone, 2)}`);
  if (late.length >= 2) tools.push(`alargar: ${list(late, 3)} crecen con el tiempo`);
  else if (deficit >= 3000) tools.push('poco escalado: no basta con esperar');
  if (split.length && deficit < 5000) tools.push(`atraer gente con ${list(split, 1)} en una línea lateral`);
  if (!area.length && !picks.length && deficit >= 3000) tools.push('sin pillajes ni definitivas de pelea, la remontada es muy difícil');
  return tools;
}

// ---------- informe de cada equipo ----------
export function teamReport(team, foe, scen, side) {
  const ids = team.filter(Boolean), fo = foe.filter(Boolean), E = teamEval(team, foe), sc = scoresOf(ids), other = scoresOf(fo);
  const cmp = sc.map((s, i) => ({ ...s, d: s.value - other[i].value }));
  const advantages = cmp.filter((s) => s.d >= 2).sort((a, b) => b.d - a.d).slice(0, 4).map((s) => `${s.label} (${s.value} contra ${s.value - s.d})${s.who.length ? `: ${list(s.who)}` : ''}`);
  const weaknesses = [...E.risks.filter((r) => r.v >= 0.15).map((r) => r.text), ...cmp.filter((s) => s.d <= -2).sort((a, b) => a.d - b.d).slice(0, 3).map((s) => `menos ${s.label.toLowerCase()} que el rival (${s.value} contra ${s.value - s.d})`),
    ...E.threats.filter((t) => t.key !== 'backline' && t.level >= 0.5 && t.answered < 0.7).map((t) => `${t.label} queda a medio responder`)];
  const wins = E.wins.slice(0, 2).map((w, i) => `${i ? 'Secundaria' : 'Principal'}: ${w.name}${w.who.length ? ` (${list(w.who)})` : ''}`);
  const best = scen.filter((s) => s.win === side || (s.key === 'economy' && (side === 1 ? s.behindA.win === 1 : s.behindB.win === 1))).map((s) => (s.key === 'economy' ? 'aguantar y remontar por detrás' : s.name.toLowerCase()));
  const map = [];
  const split = top(ids, (id) => lv(id, 'split'), 1), global = ids.filter((id) => MECH.globalMove.has(key(id)) || MECH.globalSave.has(key(id)));
  if (split.length) map.push(`línea lateral con ${list(split, 2)}`);
  if (global.length) map.push(`responder lejos con ${list(global, 2)} (definitivas de mapa)`);
  if (sc.find((s) => s.key === 'objectives').value >= 6) map.push('plantarse pronto en dragón y Nashor');
  if (sc.find((s) => s.key === 'poke').value >= 6) map.push('asediar y desgastar antes de cada objetivo');
  const early = ids.filter(isEarly), late = ids.filter(isLate), ults = ids.filter(teamUlt);
  const spikes = [early.length ? `primeros niveles: ${list(early)}` : '', ults.length ? `nivel 6: ${list(ults, 4)}` : '', late.length ? `partida larga: ${list(late)}` : ''].filter(Boolean);
  const ult = ults.length >= 3 ? `alta: ${list(ults, 5)} deciden las peleas con la definitiva; sin ellas conviene no pelear` : ults.length ? `media: sobre todo ${list(ults, 2)}` : 'baja';
  const hs = ids.filter(hard), ease = sc.find((s) => s.key === 'ease').value;
  const difficulty = `${ease >= 8 ? 'baja' : ease >= 5 ? 'media' : 'alta'}${hs.length ? ` (exigen ejecución: ${list(hs)})` : ''}`;
  return { scores: sc, advantages, weaknesses, wins, bestFights: best, map, spikes, ult, difficulty, value: E.total, parts: E.parts, main: E.main };
}
export function laneKeys(a, b) {
  return [0, 1, 2].map((r) => { if (!a[r] || !b[r]) return null; const o = ogLane(a[r], ROLES[r], b[r]); return { role: r, a: a[r], b: b[r], wr: o ? o.wr : null, g: o ? o.g : 0 }; }).filter(Boolean);
}
export function draftReport(a, b) {
  const scen = fightScenarios(a, b);
  return { scenarios: scen, phases: phasesOf(a, b), teams: [teamReport(a, b, scen, 1), teamReport(b, a, scen, 2)], roles: [rolesOf(a, b), rolesOf(b, a)], gold: GOLD.map((d) => ({ d, a: goldPlan(a, d), b: goldPlan(b, d) })), lanes: laneKeys(a, b) };
}

// ---------- vista ----------
const PART = { identity: 'composición', structure: 'funciones cubiertas', synergy: 'sinergias', answers: 'respuesta al rival', wincon: 'formas de ganar', matchup: 'estilo contra estilo', risks: 'riesgos' };
const panel = (t, s, body) => `<section class="panel dr"><header><h3>${t}</h3><span>${s}</span></header>${body}</section>`;
const ul = (l, empty) => (l.length ? `<ul class="mv-q">${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="hint">${empty}</p>`);
export function reportHtml(a, b, names = ['Vosotros', 'Rival']) {
  if (a.filter(Boolean).length < 5 || b.filter(Boolean).length < 5) return '';
  const R = draftReport(a, b), who = (w) => (w ? names[w - 1] : 'Parejo');
  const tag = (v) => `<b class="${v.win === 1 ? 'up' : v.win === 2 ? 'dn' : ''}">${v.win ? `${esc(names[v.win - 1])} · ventaja ${v.margin}` : 'Parejo'}</b>`;
  const imgs = (ids, none = 'nadie') => (ids.length ? ids.slice(0, 4).map((id) => cimg(id, 'xs')).join('') : `<span class="dim">${none}</span>`);
  const summary = R.teams.map((t, i) => `<div class="rs-team"><h4>${esc(names[i])}</h4>
    <h5>Cómo gana</h5>${ul(t.wins, 'Sin una forma de ganar marcada.')}<h5>Ventajas</h5>${ul(t.advantages, 'Nada en lo que destaque claramente sobre el otro.')}<h5>Debilidades</h5>${ul(t.weaknesses, 'Sin huecos graves.')}
    <p class="dr-l"><b>Mejores peleas:</b> ${esc(t.bestFights.join(', ') || 'ninguna con ventaja clara')}</p><p class="dr-l"><b>En el mapa:</b> ${esc(t.map.join('; ') || 'sin una presión especial')}</p>
    <p class="dr-l"><b>Picos de poder:</b> ${esc(t.spikes.join(' · ') || 'sin picos marcados')}</p><p class="dr-l"><b>Dependencia de definitivas:</b> ${esc(t.ult)}</p><p class="dr-l"><b>Dificultad:</b> ${esc(t.difficulty)}</p>
    <p class="dr-l"><b>Valoración global: ${t.value.toFixed(1)} puntos</b> <small>(${Object.entries(t.parts).filter(([, v]) => Math.abs(v) >= 0.3).map(([k, v]) => `${PART[k]} ${v > 0 ? '+' : ''}${v.toFixed(1)}`).join(', ')})</small></p></div>`).join('');
  const lanes = R.lanes.filter((l) => l.wr != null).map((l) => `<span class="dr-lane">${cimg(l.a, 'xs')} ${esc(nm(l.a))} <b class="${l.wr >= 0.52 ? 'up' : l.wr <= 0.48 ? 'dn' : ''}">${Math.round(l.wr * 100)}%</b> contra ${esc(nm(l.b))} ${cimg(l.b, 'xs')} <small>${ROLE_NAME[ROLES[l.role]]} · ${l.g.toLocaleString('es-ES')} duelos</small></span>`).join('') || '<span class="hint">Sin dato de ninguno de los duelos de top, jungla o mid.</span>';
  const scores = R.teams[0].scores.map((s, i) => { const o = R.teams[1].scores[i]; return `<div class="dr-s"><span class="dr-w">${imgs(s.who, '—')}</span><i class="us"><u style="width:${s.value * 10}%"></u></i><em>${s.value}</em><b>${s.label}</b><em>${o.value}</em><i class="foe"><u style="width:${o.value * 10}%"></u></i><span class="dr-w">${imgs(o.who, '—')}</span></div>`; }).join('');
  const role = (t, r) => `<div><b>${esc(names[t])}</b><ul class="mv-q"><li>Inicia: ${imgs(r.initiate)}</li><li>Recibe: ${imgs(r.receive)}</li><li>Objetivo prioritario: ${r.target ? `${cimg(r.target, 'xs')} ${esc(nm(r.target))}` : 'ninguno claro'}</li><li>Carry a proteger: ${r.carry ? `${cimg(r.carry, 'xs')} ${esc(nm(r.carry))} — ${esc(r.survival)}` : 'ninguno'}</li><li>Lo protegen: ${imgs(r.guards)}</li><li>Llegan a la retaguardia: ${imgs(r.access)}</li><li>Rompen la pelea: ${imgs(r.counters)}</li><li>Daño sostenido: ${imgs(r.sustained)}</li><li>Si muere su carry: ${esc(r.ifCarryDies)}</li><li>Definitivas que no se pueden malgastar: ${imgs(r.ults)}</li></ul>${r.combos.length ? `<p class="hint">${r.combos.map(esc).join(' · ')}</p>` : ''}</div>`;
  const fights = R.scenarios.map((s) => (s.key === 'economy'
    ? `<details class="why"><summary><b>${s.name}</b> <small>${s.what}</small></summary><p>Si va por detrás ${esc(names[0])}: ${s.behindA.win === 1 ? '<b class="up">tiene con qué remontar</b>' : s.behindA.win === 2 ? '<b class="dn">le cuesta remontar</b>' : 'depende de la ejecución'}${s.behindA.why.length ? ` (${esc(s.behindA.why.join(' y '))})` : ''}.</p><p>Si va por detrás ${esc(names[1])}: ${s.behindB.win === 1 ? '<b class="up">tiene con qué remontar</b>' : s.behindB.win === 2 ? '<b class="dn">le cuesta remontar</b>' : 'depende de la ejecución'}${s.behindB.why.length ? ` (${esc(s.behindB.why.join(' y '))})` : ''}.</p></details>`
    : `<details class="why"><summary><b>${s.name}</b> ${tag(s)}</summary><p>${s.what} ${s.win ? `${esc(who(s.win))} tiene más ${esc(s.why.join(' y ') || 'piezas para esta situación')}.` : 'Ninguno junta bastante más que el otro: decide la ejecución.'}</p></details>`)).join('');
  const phases = `<div class="dr-ph">${R.phases.map((p) => `<div class="${p.win === 1 ? 'us' : p.win === 2 ? 'foe' : ''}"><small>${p.name}</small><b>${esc(who(p.win))}</b><em>${p.win ? `ventaja ${p.margin}` : ''}</em></div>`).join('')}</div>`;
  const gold = `<table class="tbl dense dr-gold"><thead><tr><th>Oro</th><th>${esc(names[0])}</th><th>${esc(names[1])}</th></tr></thead><tbody>${R.gold.map((g) => `<tr><td>${g.d ? `−${(g.d / 1000)}k` : 'Igualado'}</td><td>${g.a.map(esc).join(' · ')}</td><td>${g.b.map(esc).join(' · ')}</td></tr>`).join('')}</tbody></table><p class="hint">Ir por delante en oro no cambia qué composición es mejor para cada situación: cambia cuánto margen de error tiene cada una.</p>`;
  return panel('Informe del draft', 'Razonamiento sobre las piezas de cada equipo; no es una probabilidad', `<div class="rs-teams">${summary}</div><h4 class="sub-h">Duelos clave (solo queue)</h4><div class="dr-lanes">${lanes}</div>`)
    + panel('Puntuaciones por apartado', 'De 0 a 10, según cuántas piezas tiene cada uno', `<div class="dr-scores">${scores}</div>`)
    + panel('Peleas de cinco en ocho situaciones', 'Pulsa cada una para ver el porqué', `${fights}<h4 class="sub-h">Quién hace qué en la pelea</h4><div class="rs-teams">${role(0, R.roles[0])}${role(1, R.roles[1])}</div>`)
    + panel('Fases de la partida y desventaja de oro', 'Los picos por fase son criterio de juego, no estadística', phases + gold);
}
