// Plan de entrenamiento: objetivos medibles, línea base al crearlos y revisión con las partidas posteriores
import { S, esc, pct, f1, champ, cimg, pimg, pname, ago, clamp, ROLE_NAME, coachImg } from './core.js';
import { diag, playerHabits, habitHits, HABITS } from './diagnosis.js';
import { isSolo } from './me.js';
import { mgPanel, lastGamePanel, mgPlayer } from './matchgoals.js';

const KEY = 'plan_goals_v1';
export const loadGoals = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
export const saveGoals = (g) => { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* ignore */ } };

const member = (m, pi) => { const x = m.members.find((y) => y.pi === pi); return x && (!x.p.pos || x.p.pos === S.profiles[pi].role) ? x : null; };
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const teamDiff = (m) => {
  const ours = [], theirs = [];
  m.participants.forEach((p, i) => (p.teamId === m.us ? ours : theirs).push(i));
  return m.tl.g.map((r) => ours.reduce((s, i) => s + r[i], 0) - theirs.reduce((s, i) => s + r[i], 0));
};
const OBJ = ['DRAGON', 'BARON_NASHOR', 'ELDER_DRAGON', 'RIFTHERALD'];
const player = (fn) => (ms, g) => {
  const vals = [];
  for (const m of ms) { const x = member(m, g.pi); if (!x) continue; const v = fn(m, x); if (v != null && !Number.isNaN(v)) vals.push(v); }
  return { v: mean(vals), n: vals.length };
};
const team = (fn) => (ms) => {
  const vals = [];
  for (const m of ms) { if (m.n < 2) continue; const v = fn(m); if (v == null) continue; if (Array.isArray(v)) vals.push(...v); else vals.push(v); }
  return { v: mean(vals), n: vals.length };
};
const r1 = (x, s = 0.1) => Math.round(x / s) * s;

// kind: 'rate' (media por partida), 'count' (acumulado). dir: 'down' = mejor cuanto menor.
export const METRICS = {
  deaths: { label: 'Muertes por partida', scope: 'player', dir: 'down', minGames: 6, calc: player((m, x) => x.p.d), def: (v) => r1(Math.max(2.5, v - 1)) },
  earlyDeaths: { label: 'Muertes antes del minuto 10', scope: 'player', dir: 'down', minGames: 6, calc: player((m, x) => (m.tl ? m.tl.kills.filter((k) => k[2] === m.participants.indexOf(x.p) + 1 && k[0] < 600).length : null)), def: (v) => r1(Math.max(0.6, v * 0.6)) },
  gd15: { label: 'Oro frente a su rival a los 15 min', scope: 'player', dir: 'up', gold: true, minGames: 6, calc: player((m, x) => { if (!m.tl || !x.opp || m.tl.g.length < 16) return null; return m.tl.g[15][m.participants.indexOf(x.p)] - m.tl.g[15][m.participants.indexOf(x.opp)]; }), def: (v) => r1(v < 0 ? Math.min(0, v + 400) : v + 200, 50) },
  csm: { label: 'CS por minuto', scope: 'player', dir: 'up', minGames: 6, calc: player((m, x) => x.p.cs / m.mins), def: (v) => r1(v + 0.7) },
  vspm: { label: 'Puntuación de visión por minuto', scope: 'player', dir: 'up', dec: 2, minGames: 6, calc: player((m, x) => x.p.vis / m.mins), def: (v) => r1(v * 1.25, 0.05) },
  kp: { label: 'Participación en kills', scope: 'player', dir: 'up', rate: true, minGames: 6, calc: player((m, x) => x.p.kp), def: (v) => r1(Math.min(0.75, v + 0.07), 0.01) },
  kda: { label: 'KDA', scope: 'player', dir: 'up', dec: 2, minGames: 6, calc: player((m, x) => (x.p.k + x.p.a) / Math.max(1, x.p.d)), def: (v) => r1(v + 0.5) },
  wr: { label: 'Win rate', scope: 'player', dir: 'up', rate: true, minGames: 8, calc: player((m, x) => (x.p.win ? 1 : 0)), def: (v) => r1(Math.min(0.75, v + 0.07), 0.01) },
  teamWr: { label: 'Win rate del premade', scope: 'team', dir: 'up', rate: true, minGames: 8, calc: team((m) => (m.win ? 1 : 0)), def: (v) => r1(Math.min(0.75, v + 0.07), 0.01) },
  throwRate: { label: 'Partidas ganables que tiráis', scope: 'team', dir: 'down', rate: true, minGames: 4, unitName: 'partidas ganables', calc: team((m) => { if (!m.tl) return null; const d = teamDiff(m); const pk = Math.max(...d.slice(8)); return pk >= 3000 ? (m.win ? 0 : 1) : null; }), def: (v) => r1(Math.max(0.08, v * 0.5), 0.01) },
  behind15: { label: 'Partidas con desventaja a los 15 min', scope: 'team', dir: 'down', rate: true, minGames: 6, calc: team((m) => { if (!m.tl) return null; const d = teamDiff(m); return d.length > 15 ? (d[15] <= -1000 ? 1 : 0) : null; }), def: (v) => r1(Math.max(0.25, v - 0.1), 0.01) },
  preObj: { label: 'Objetivos rivales tras una muerte vuestra', scope: 'team', dir: 'down', rate: true, minGames: 6, unitName: 'objetivos', calc: team((m) => { if (!m.tl) return null; const ours = m.participants.map((p, i) => (p.teamId === m.us ? i + 1 : 0)).filter(Boolean); const ds = m.tl.kills.filter((k) => ours.includes(k[2])); return m.tl.mon.filter((e) => e[1] !== m.us && OBJ.includes(e[2])).map((e) => (ds.some((k) => k[0] >= e[0] - 45 && k[0] <= e[0] + 5) ? 1 : 0)); }), def: (v) => r1(Math.max(0.2, v - 0.1), 0.01) },
  champGames: { label: 'Partidas con un campeón nuevo', scope: 'champ', dir: 'up', kind: 'count', minGames: 1, calc: (ms, g) => { let c = 0; for (const m of ms) { const x = member(m, g.pi); if (x && x.p.championId === g.champ) c++; } return { v: c, n: c }; }, def: () => 5 },
  premade4: { label: 'Partidas jugando 4 o más del equipo', scope: 'team', dir: 'up', kind: 'count', minGames: 1, calc: (ms) => { const c = ms.filter((m) => m.n >= 4).length; return { v: c, n: c }; }, def: () => 6 },
};

// Un objetivo por hábito: % de partidas del jugador en las que aparece el hábito (cuanto menos, mejor)
const habitMetric = (kind) => ({ label: HABITS[kind], scope: 'player', dir: 'down', rate: true, habit: kind, minGames: 8, unitName: 'partidas', calc: player((m, x) => { if (!m.tl || !m.tl.kills) return null; const D = diag(m); if (!D.ok) return null; const i = m.participants.indexOf(x.p); return habitHits(m, i, kind).length ? 1 : 0; }), def: (v) => r1(Math.max(0.08, v * 0.5), 0.01) });
for (const k of Object.keys(HABITS)) METRICS['h_' + k] = habitMetric(k);

// Propuestas: el hábito que más pesa de cada jugador y que aún no está en el plan
export function habitProposals() {
  const goals = loadGoals().filter((g) => !g.closed), out = [];
  for (const pl of S.T ? S.T.players : []) {
    const entries = pl.list.map(({ m }) => ({ m, x: member(m, pl.pi) })).filter((e) => e.x);
    const H = playerHabits(entries);
    if (H.habits.length) out.push({ pi: pl.pi, all: H.habits, games: H.games, inPlan: H.habits.some((q) => goals.some((g) => g.metric === 'h_' + q.kind && g.pi === pl.pi)) });
  }
  // un hábito que tienen todos es del equipo: prioriza lo que distingue a cada jugador de la media
  const avg = {};
  for (const o of out) for (const q of o.all) (avg[q.kind] ||= []).push(q.freq);
  const mean2 = (k) => avg[k].reduce((s, v) => s + v, 0) / avg[k].length;
  for (const o of out) { o.h = o.all.map((q) => ({ q, r: q.score * clamp(q.freq / mean2(q.kind), 0.5, 2) })).filter(({ q }) => !goals.some((g) => g.metric === 'h_' + q.kind && g.pi === o.pi)).sort((a, b) => b.r - a.r)[0]?.q; }
  let res = out.filter((o) => o.h).sort((a, b) => b.h.score - a.h.score);
  if (S.me != null) { if (isSolo()) res = res.filter((o) => o.pi === S.me); else res.sort((a, b) => (b.pi === S.me) - (a.pi === S.me)); }
  return res;
}
function proposalsPanel() {
  const P = habitProposals();
  if (!P.length) return '';
  const cards = P.map(({ pi, h, inPlan }) => `<div class="pp"><div class="pp-h">${pimg(pi, 'sm')}<div><b>${esc(pname(pi))}</b><small>${ROLE_NAME[S.profiles[pi].role]}${inPlan ? ' · ya tiene otro hábito en el plan' : ''}</small></div></div>
    <p class="pp-t"><b>${esc(h.title)}</b></p><p class="pp-m">${pi === S.me ? '<b>Tu hábito</b> · ' : ''}${h.n} de ${h.g} partidas (${pct(h.freq)}) · meta propuesta: bajar a ${pct(Math.max(0.08, Math.round(h.freq * 50) / 100))}</p><p class="pp-r"><b>Regla:</b> ${esc(h.action)}</p>
    <button class="btn" data-plan="habit:${pi}:${h.kind}">Añadir al plan</button></div>`).join('');
  return `<section class="panel"><header><h3>Propuesta del coach a partir de vuestros hábitos</h3><span>Un hábito por jugador · se mide en las partidas siguientes</span></header><div class="pps">${cards}</div></section>`;
}

export function habitRule(pi, kind) {
  const pl = S.T && S.T.players[pi];
  if (!pl) return null;
  const h = playerHabits(pl.list.map(({ m }) => ({ m, x: member(m, pi) })).filter((e) => e.x)).all.find((q) => q.kind === kind);
  return h ? h.action : null;
}

export function fmt(M, v) {
  if (v == null || Number.isNaN(v)) return '–';
  if (M.rate) return pct(v);
  if (M.gold) return (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)).toLocaleString('es-ES');
  if (M.kind === 'count') return String(Math.round(v));
  return f1(v, M.dec ?? 1);
}
export const goalTitle = (g) => METRICS[g.metric].label;
export const goalWho = (g) => {
  const M = METRICS[g.metric];
  if (M.scope === 'team') return 'Todo el equipo';
  const p = S.profiles[g.pi];
  return p ? `${p.gameName} · ${ROLE_NAME[p.role]}` + (M.scope === 'champ' && g.champ ? ` · ${champ(g.champ).name}` : '') : '';
};

export function defaults(metric, pi, champId) {
  const M = METRICS[metric], g = { metric, pi, champ: champId };
  const base = M.kind === 'count' ? { v: 0, n: 0 } : M.calc(S.matches.slice(0, 40), g);
  const t = M.def(Number.isNaN(base.v) ? 0 : base.v);
  return { target: t, minGames: M.minGames, days: 14, base };
}

export function addGoal(spec) {
  const goals = loadGoals();
  const M = METRICS[spec.metric];
  if (!M) return null;
  if (goals.some((x) => x.metric === spec.metric && (x.pi ?? 0) === (spec.pi ?? 0) && (x.champ ?? null) === (spec.champ ?? null) && !x.closed)) return 'dup';
  const d = defaults(spec.metric, spec.pi, spec.champ);
  const goal = {
    id: 'g' + Date.now().toString(36) + Math.floor(Math.random() * 99), metric: spec.metric, pi: spec.pi ?? 0, champ: spec.champ ?? null,
    rule: spec.rule || null, target: spec.target ?? d.target, minGames: spec.minGames ?? d.minGames, days: spec.days ?? 14, since: Date.now(), baseline: d.base,
  };
  goals.push(goal); saveGoals(goals);
  return goal;
}
export function removeGoal(id) { saveGoals(loadGoals().filter((g) => g.id !== id)); }

// Objetivos que acaban de cumplirse o vencer (se avisa una sola vez)
export function newlyChanged() {
  const goals = loadGoals();
  const res = [];
  for (const g of goals) {
    if (g.notified) continue;
    const e = evaluate(g);
    if (e.status === 'done' || e.status === 'failed') { g.notified = e.status; res.push({ goal: g, status: e.status }); }
  }
  if (res.length) saveGoals(goals);
  return res;
}

export function evaluate(goal) {
  const M = METRICS[goal.metric];
  const ms = S.matches.filter((m) => m.start > goal.since);
  const r = M.calc(ms, goal);
  const count = M.kind === 'count';
  const enough = count ? true : r.n >= goal.minGames;
  const met = !Number.isNaN(r.v) && (M.dir === 'down' ? r.v <= goal.target : r.v >= goal.target);
  const overdue = Date.now() > goal.since + goal.days * 864e5;
  let status = 'progress';
  if (met && enough) status = 'done';
  else if (!enough) status = r.n ? 'evaluating' : 'waiting';
  else if (overdue) status = 'failed';
  const b = goal.baseline && !Number.isNaN(goal.baseline.v) ? goal.baseline.v : null;
  let progress = 0;
  if (!Number.isNaN(r.v)) {
    if (count) progress = clamp(r.v / goal.target, 0, 1);
    else if (b != null && b !== goal.target) progress = clamp((r.v - b) / (goal.target - b), 0, 1);
    else progress = met ? 1 : 0;
  }
  return { ...r, status, met, enough, overdue, progress, M };
}

const STATUS = { done: ['Cumplido', 'good'], progress: ['En progreso', 'ok'], evaluating: ['Evaluando', 'warn'], waiting: ['Sin partidas aún', 'mute'], failed: ['No cumplido', 'bad'] };

// Frases del coach al revisar el plan
export function reviewMessages() {
  const goals = loadGoals();
  if (!goals.length) return [{ mood: 'talk', html: 'Todavía no tienes objetivos. Dime en qué quieres mejorar y los montamos: puedo proponértelos desde el análisis del <b>Coach</b>.', go: 'coach' }];
  const out = [];
  goals.forEach((g) => {
    const e = evaluate(g), M = e.M, who = goalWho(g), cur = fmt(M, e.v), base = g.baseline && !Number.isNaN(g.baseline.v) ? fmt(M, g.baseline.v) : null, tgt = (M.dir === 'down' ? '≤ ' : '≥ ') + fmt(M, g.target);
    let t;
    if (e.status === 'done') t = `<b>¡Objetivo cumplido!</b> ${goalTitle(g)} (${who}): ${base ? `de ${base} a ` : ''}<b>${cur}</b>, meta ${tgt}. Eso es trabajo bien hecho. ¿Subimos el listón?`;
    else if (e.status === 'failed') t = `<b>Esta vez no ha salido.</b> ${goalTitle(g)} (${who}): estás en <b>${cur}</b> y la meta era ${tgt}. No pasa nada: revisemos qué ha fallado y lo reintentamos con otro plazo.`;
    else if (e.status === 'progress') t = `<b>Vas bien encaminado.</b> ${goalTitle(g)} (${who}): ${base ? `empezaste en ${base}, ahora ` : 'ahora '}<b>${cur}</b>, meta ${tgt}. Has recorrido el ${Math.round(e.progress * 100)}% del camino.`;
    else if (e.status === 'evaluating') t = `<b>Aún es pronto.</b> ${goalTitle(g)} (${who}): ${e.n} de ${g.minGames} partidas necesarias. De momento <b>${cur}</b> (meta ${tgt}); sigue jugando y lo miramos.`;
    else t = `<b>Sin partidas nuevas</b> desde que creaste ${goalTitle(g)} (${who}). Juega unas cuantas y vuelve a revisarlo.`;
    out.push({ html: t, go: 'plan', mood: { done: 'hype', failed: 'cry', progress: 'smug', evaluating: 'think', waiting: 'think' }[e.status] });
  });
  const done = goals.filter((g) => evaluate(g).status === 'done').length;
  out.push({ mood: done === goals.length ? 'hype' : 'laugh', html: done === goals.length ? '¡Todo cumplido! Eres una máquina. Crea objetivos nuevos y seguimos subiendo.' : `Resumen: <b>${done} de ${goals.length}</b> objetivos cumplidos. Seguimos.` });
  return out;
}

// ---- vista ----
export function plan(embed = false) {
  const goals = loadGoals().map((g) => ({ g, e: evaluate(g) }));
  const foc = getFocus();
  const active = goals.filter(({ e }) => !['done', 'failed'].includes(e.status)).sort((a, b) => (b.g.id === foc) - (a.g.id === foc));
  const done = goals.filter(({ e }) => e.status === 'done'), failed = goals.filter(({ e }) => e.status === 'failed');
  const focTxt = foc && goals.some(({ g }) => g.id === foc) ? ' Estás en <b>modo foco</b>: esta semana solo cuenta el objetivo marcado; el resto queda en pausa.' : '';
  const msg0 = !goals.length ? 'Aquí montamos tu <b>plan de entrenamiento</b>. Elige objetivos medibles (por ejemplo «morir menos antes del minuto 10») y yo los comparo con las partidas que juegues a partir de ahora.'
    : `Tienes <b>${active.length}</b> objetivo${active.length === 1 ? '' : 's'} en marcha, <b>${done.length}</b> cumplido${done.length === 1 ? '' : 's'} y <b>${failed.length}</b> sin cumplir. Pulsa <b>Revisar con el coach</b> para que te dé su opinión.` + focTxt;
  const msg = msg0;
  const rv = S.review;
  const rcur = rv ? rv.items[Math.min(rv.i, rv.items.length - 1)] : null;
  const card = ({ g, e }) => {
    const M = e.M, [st, cls] = STATUS[e.status];
    return `<div class="goal ${e.status} ${foc === g.id ? 'focus' : foc && !['done', 'failed'].includes(e.status) ? 'paused' : ''}"><div class="gl-h"><div><b>${goalTitle(g)}</b><small>${esc(goalWho(g))}</small></div><span class="chip2 ${cls}">${st}</span></div>
      <div class="gl-v"><div><small>Inicio</small><b>${g.baseline && !Number.isNaN(g.baseline.v) ? fmt(M, g.baseline.v) : '–'}</b></div><div><small>Ahora</small><b>${fmt(M, e.v)}</b></div><div><small>Meta</small><b>${M.dir === 'down' ? '≤' : '≥'} ${fmt(M, g.target)}</b></div></div>
      <div class="gl-bar"><i style="width:${Math.round(e.progress * 100)}%"></i></div>${g.rule ? `<p class="hint"><b>Regla:</b> ${esc(g.rule)}</p>` : ''}<textarea class="gl-note" data-gnote="${g.id}" rows="2" placeholder="Notas de este objetivo (qué pruebas, qué te cuesta)…">${esc(g.note || '')}</textarea>
      <div class="gl-f"><span>${M.kind === 'count' ? `${e.n} partidas desde ${ago(g.since)}` : `${e.n}/${g.minGames} ${M.unitName || 'partidas'} medid${M.unitName === 'objetivos' ? 'os' : 'as'} · creado ${ago(g.since)}`}</span><span>${!['done', 'failed'].includes(e.status) ? `<button class="lnk" data-plan="focus:${g.id}">${foc === g.id ? 'Quitar foco' : 'Hacer foco'}</button> · ` : ''}<button class="lnk" data-plan="del:${g.id}">Eliminar</button></span></div></div>`;
  };
  const sect = (t, arr) => (arr.length ? `<section class="panel"><header><h3>${t}</h3><span>${arr.length}</span></header><div class="goals">${arr.map(card).join('')}</div></section>` : '');
  const actions = rv
    ? `<button class="btn" data-plan="rprev" ${rv.i === 0 ? 'disabled' : ''}>◂ Anterior</button><button class="btn" data-plan="rnext" ${rv.i >= rv.items.length - 1 ? 'disabled' : ''}>Siguiente ▸</button><button class="btn primary" data-plan="rend">Terminar revisión</button><span class="st-count">${rv.i + 1}/${rv.items.length}</span>`
    : `<button class="btn primary" data-plan="new">Nuevo objetivo</button><button class="btn" data-plan="review">Revisar con el coach</button>${embed ? '' : '<button class="btn" data-view="coach">Ver propuestas del coach</button>'}`;
  return `<section class="stage mini"><div class="st-fig"><img src="${coachImg(rv ? rcur.mood : done.length ? 'hype' : failed.length ? 'cry' : goals.length ? 'talk' : 'laugh')}" alt="Coach"></div><div class="st-main"><div class="bubble big" key="${rv ? rv.i : 'm'}">${rcur ? rcur.html : msg}</div>
      <div class="st-actions">${actions}</div></div></section>
    ${embed ? '' : `<div class="grid g2 mg-top">${mgPanel(mgPlayer())}${lastGamePanel(mgPlayer())}</div>
    ${proposalsPanel()}`}
    ${goals.length ? '<h3 class="pl-sec">Objetivos a largo plazo <small>medias de varias partidas</small></h3>' : ''}
    ${sect('En marcha', active)}${sect('Cumplidos', done)}${sect('Sin cumplir', failed)}
    ${routinePanel()}
    ${goals.length ? '' : '<div class="panel"><div class="empty">Aún no hay objetivos. Pulsa «Nuevo objetivo» o añade los que te propone el coach.</div></div>'}`;
}

// ---- formulario de nuevo objetivo ----
export function goalModal(st) {
  const M = METRICS[st.metric];
  const d = defaults(st.metric, st.pi, st.champ);
  const target = st.target ?? d.target;
  const tv = M.rate ? Math.round(target * 100) : +Number(target).toFixed(2);
  const champs = Object.values(S.champs).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return `<div class="modal-card"><header><h3>Nuevo objetivo de entrenamiento</h3><button class="x" data-act="close-modal">×</button></header>
    <label class="fld"><span>¿Qué quieres mejorar?</span><select id="g-metric">${Object.entries(METRICS).map(([k, m]) => `<option value="${k}" ${k === st.metric ? 'selected' : ''}>${m.label}</option>`).join('')}</select></label>
    ${M.scope !== 'team' ? `<label class="fld"><span>Jugador</span><select id="g-pi">${S.profiles.map((p, i) => `<option value="${i}" ${i === st.pi ? 'selected' : ''}>${esc(p.gameName)} (${ROLE_NAME[p.role]})</option>`).join('')}</select></label>` : ''}
    ${M.scope === 'champ' ? `<label class="fld"><span>Campeón</span><select id="g-champ">${champs.map((c) => `<option value="${c.key}" ${c.key === st.champ ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : ''}
    <div class="fld2"><label class="fld"><span>Valor actual (últimas partidas)</span><input value="${fmt(M, d.base.v)}" disabled></label>
      <label class="fld"><span>Meta ${M.dir === 'down' ? '(máximo' : '(mínimo'}${M.rate ? ', en %' : ''})</span><input id="g-target" type="number" step="${M.rate ? 1 : M.gold ? 50 : 0.1}" value="${tv}"></label>
      <label class="fld"><span>Partidas para evaluar</span><input id="g-min" type="number" min="1" value="${st.minGames ?? d.minGames}"></label>
      <label class="fld"><span>Plazo (días)</span><input id="g-days" type="number" min="1" value="${st.days ?? 14}"></label></div>
    <div class="btns"><button class="btn primary" data-plan="save">Crear objetivo</button><button class="btn" data-act="close-modal">Cancelar</button></div></div>`;
}
export { cimg, pimg };

// ---------- modo foco: un solo hábito a la vez ----------
const FKEY = 'plan_focus_v1';
export const getFocus = () => { try { return localStorage.getItem(FKEY) || ''; } catch { return ''; } };
export const toggleFocus = (id) => { try { if (getFocus() === id) localStorage.removeItem(FKEY); else localStorage.setItem(FKEY, id); } catch { /* ignore */ } };

// ---------- rutina por rol (antes y después de cada partida) ----------
const ROUTINE = {
  TOP: { pre: ['Decide tu plan de línea según el matchup: ¿empujar, congelar o tradear?', 'Mira los hechizos del rival (¿tiene Teleport? ¿Ignite?)', 'Anota cuándo suele aparecer el jungla rival y dónde pondrás la ward', '¿Guardas el TP para dragón/barón o para recuperar la línea?'], post: ['¿Perdí oleadas por tradear sin vida?', '¿Cuántas veces morí sin visión o sin TP disponible?', '¿Presioné los objetivos con el TP a tiempo?'] },
  JUNGLE: { pre: ['Elige la ruta de clear y el primer gank hacia la línea más fuerte', 'Anota dónde empieza el jungla rival', 'Prepara el primer dragón (~4:00): prioridad de bot y visión'], post: ['¿Cuántos ganks salieron y por qué fallaron los otros?', '¿Seguí un plan de pathing o fui reaccionando?', '¿Contesté la visión antes de los objetivos?'] },
  MIDDLE: { pre: ['Acuerda con el jungla cuándo roamear y por dónde', 'Empuja la oleada antes de moverte y avisa en el chat', 'Mira los hechizos del rival y su ventana de all-in'], post: ['¿Roameé con la oleada empujada o perdí CS?', '¿Cuántos roams acabaron en kill o en objetivo?', '¿Cuánto oro llevaba frente a mi rival a los 15?'] },
  BOTTOM: { pre: ['Pacta con el support si el nivel 2 es all-in o seguro', 'Define el plan de oleada y el primer back', 'Recuerda dónde puede aparecer el jungla rival'], post: ['¿Me cazaron por falta de peel o por posicionamiento?', '¿Cuántos CS llevaba a los 10 y a los 15?', '¿Estuve donde debía en las peleas de objetivo?'] },
  UTILITY: { pre: ['Pon las dos primeras wards del nivel 1 en río/arbusto clave', 'Apunta los timers de dragón y heraldo', 'Pacta con el ADC la agresividad del nivel 2'], post: ['¿Puse control wards antes de dragón y barón?', '¿Limpié la visión del rival antes de ir a un objetivo?', '¿Mi visión llegó a tiempo o la puse tarde?'] },
};
S.rt = S.rt || { role: 'TOP' };
const rtKey = () => 'rt_' + new Date().toISOString().slice(0, 10);
const rtLoad = () => { try { return JSON.parse(localStorage.getItem(rtKey()) || '{}'); } catch { return {}; } };
export function rtToggle(id) { const s = rtLoad(); s[id] = !s[id]; try { localStorage.setItem(rtKey(), JSON.stringify(s)); } catch { /* ignore */ } }
export function routinePanel() {
  const role = S.rt.role, R = ROUTINE[role], st = rtLoad();
  const tabs = Object.keys(ROUTINE).map((r) => `<button class="${r === role ? 'on' : ''}" data-plan="rt:${r}">${ROLE_NAME[r]}</button>`).join('');
  const list = (kind, arr) => arr.map((t, i) => { const id = `${role}:${kind}:${i}`; return `<label class="rt-i ${st[id] ? 'on' : ''}"><input type="checkbox" data-rt="${id}" ${st[id] ? 'checked' : ''}><span>${esc(t)}</span></label>`; }).join('');
  return `<section class="panel"><header><h3>Rutina de partida</h3><span>Checklist por rol · se reinicia cada día</span></header>
    <div class="seg" style="width:max-content;margin-bottom:14px">${tabs}</div>
    <div class="grid g2"><div><h4 class="sub-h">Antes de empezar (30 s)</h4>${list('pre', R.pre)}</div><div><h4 class="sub-h">Al terminar (reflexión rápida)</h4>${list('post', R.post)}</div></div></section>`;
}
