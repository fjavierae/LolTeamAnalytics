// Coach: tu plan individual, en un solo hilo. Dónde fallas → qué hacer ahora → si funciona.
// Todo sale del mismo motor que «Hoy» (lecciones de hábito medidas partida a partida), sin objetivos paralelos.
import { S, esc, pct, coachImg, ROLE_NAME } from './core.js';
import { HABIT_LESSONS, habitLesson } from './lessons.js';
import { checkOf } from './matchgoals.js';
import { checkFor, lessonState, mine, measured, okRate, active, recommend, practice, mainCard, lessonView, PRACTICE } from './today.js';
import { level, LEVELS, cardsPanel, sessionView } from './learnloop.js';
import { reviewMine, splitPanel } from './solo.js';
import { plan as goalsView } from './plan.js';
import { profile, skills, TIERS } from './training.js';
import { lessonById } from './fundamentals.js';

export const TABS = [['plan', 'Mi plan'], ['games', 'Mis partidas'], ['goals', 'Objetivos y rutina']];

// una fila por competencia que se mide en tu puesto: cuánto la cumples en tus últimas 20 partidas, de la más floja a la más sólida
export function standing(pi) {
  const all = mine(pi).sort((a, b) => b.start - a.start);
  const key = (x) => (Number.isNaN(x.rate) ? 2 : x.rate);
  return HABIT_LESSONS.map((l) => {
    const check = checkFor(l, pi);
    if (!check) return null;
    const st = lessonState(pi, l.id), g = measured(all, pi, check, 20);
    return { l, check, st, n: g.length, rate: g.length >= 4 ? okRate(g) : NaN, lv: level(pi, l, st), run: !!(st && st.startedAt && !st.passed), passed: !!(st && st.passed) };
  }).filter(Boolean).sort((a, b) => key(a) - key(b));
}

// en qué punto del camino estás: 1 aprenderlo · 2 practicarlo · 3 comprobar si ha funcionado
export function focus(pi) {
  const run = active(pi).map(({ l }) => ({ l, P: practice(pi, l.id) }));
  const cur = run.find((r) => r.P.done) || run[0];
  if (cur) return { l: cur.l, step: cur.P.done ? 3 : 2, P: cur.P };
  const r = recommend(pi);
  return r ? { l: r.l, step: 1, r } : null;
}

const STEPS = [['Aprenderlo', '2 minutos'], ['Practicarlo', `${PRACTICE} partidas`], ['Comprobar', '¿ha funcionado?']];
const stepper = (n) => `<ol class="cp-steps">${STEPS.map(([t, s], i) => `<li class="${i + 1 < n ? 'done' : i + 1 === n ? 'on' : ''}"><i><b>${i + 1 < n ? '✓' : i + 1}</b></i><span>${t}</span><small>${s}</small></li>`).join('')}</ol>`;

function say(pi, f, rows) {
  const has = rows.some((x) => !Number.isNaN(x.rate));
  if (f) {
    const t = esc(f.l.title);
    if (f.step === 1) return ['talk', `Tu punto más flojo ahora es <b>${t}</b>: lo has fallado en <b>${Math.round(f.r.fail * f.r.n)} de tus últimas ${f.r.n}</b> partidas. Empecemos por ahí; lo demás puede esperar.`];
    if (f.step === 2) return ['think', `Estás practicando <b>${t}</b>: <b>${f.P.after.length} de ${PRACTICE}</b> partidas. Juega con eso en la cabeza; se apunta sola.`];
    return f.P.verdict === 'better' ? ['hype', `¡Ha funcionado! <b>${t}</b> mejora en tus ${PRACTICE} partidas. Dala por superada y pasamos a lo siguiente.`] : ['think', `Todavía no: <b>${t}</b> no ha mejorado lo bastante. Repasa la lección y probamos otra ronda.`];
  }
  return has ? ['laugh', 'No veo ningún fallo repetido en tus últimas partidas. Sigue jugando; si aparece uno, será tu siguiente paso.'] : ['think', `Aún no tengo suficientes partidas tuyas medidas como ${esc(ROLE_NAME[S.profiles[pi].role])}. Juega unas cuantas y aquí aparecerá tu plan.`];
}

const TIER_COL = ['#46505b', '#c0824f', '#bcc8d4', '#f0c878'];
const emblem = (tier, size = 64, glyph = '') => `<svg class="cp-emb" width="${size}" height="${size}" viewBox="0 0 64 64"><path d="M32 3 61 32 32 61 3 32Z" fill="${tier ? TIER_COL[tier] + '22' : 'none'}" stroke="${TIER_COL[tier]}" stroke-width="3"/><path d="M32 13 51 32 32 51 13 32Z" fill="none" stroke="${TIER_COL[tier]}" stroke-width="1.5" opacity=".6"/>${glyph ? `<text x="32" y="39" text-anchor="middle" font-size="18" font-family="serif" fill="${TIER_COL[tier]}">${glyph}</text>` : ''}</svg>`;
const GLYPH = { lane: '⚔', farm: '◉', vision: '◎', obj: '♜', mid: '✦' };
const pips = (tier) => `<span class="cp-pips">${[1, 2, 3].map((k) => `<i class="${tier >= k ? 'on t' + tier : ''}"></i>`).join('')}</span>`;
const nf = (n) => Math.round(n).toLocaleString('es-ES');
const flame = '<svg width="18" height="22" viewBox="0 0 18 22"><path d="M9 1c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-7 2-11Z" fill="currentColor"/></svg>';

function hero(P, name) {
  const pr = Math.min(1, P.into / P.span), C = 2 * Math.PI * 52;
  return `<section class="cp-hero"><div class="cp-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" stroke-dasharray="${(C * pr).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/></svg><b>${P.lv}</b><small>nivel</small></div>
    <div class="cp-hi"><small>${esc(name)}</small><h2>${esc(P.rank)}</h2>
      <div class="cp-xp"><i style="width:${Math.round(pr * 100)}%"></i></div><p><b>${nf(P.into)}</b> de ${nf(P.span)} para el nivel ${P.lv + 1} <span class="dim">· ${nf(P.xp)} en total</span></p></div>
    <div class="cp-streak ${P.streak.n ? 'on' : ''}">${flame}<b>${P.streak.n}</b><small>${P.streak.n === 1 ? 'día seguido' : 'días seguidos'}</small>${P.streak.n && !P.streak.today ? '<em>entrena hoy para no perderla</em>' : P.streak.best > P.streak.n ? `<em>mejor: ${P.streak.best}</em>` : ''}</div></section>`;
}
function quests(P) {
  return `<div class="cp-quests">${P.quests.map((q) => `<div class="cp-q ${q.done ? 'done' : ''}"><i class="cp-qd">${q.done ? '✓' : ''}</i><div><b>${esc(q.label)}</b><small>${esc(q.hint || '')}</small></div><span class="cp-qb"><i style="width:${Math.round((q.have / q.need) * 100)}%"></i></span><em>${q.have}/${q.need}</em><strong>+${q.xp} XP</strong></div>`).join('')}</div>`;
}
function discCard(s) {
  const d = s.d, p = Number.isNaN(s.rate) ? null : Math.round(s.rate * 100), nx = s.nextRule;
  const goal = nx ? `Siguiente: <b>${TIERS[s.tier + 1]}</b> con ${Math.round(nx.rate * 100)} % en ${nx.n} partidas${s.n < nx.n ? ` (llevas ${s.n})` : ''}` : 'Rango máximo. Mantenlo.';
  return `<button class="cp-disc t${s.tier}" data-act="coach-disc:${d.id}">${emblem(s.tier, 60, GLYPH[d.id])}<div><b>${esc(d.name)}</b><small>${esc(d.idea)}</small>${pips(s.tier)}<span class="cp-rt">${TIERS[s.tier]}</span></div>
    <div class="cp-dm"><span class="cp-bar ${p == null ? '' : p >= 70 ? 'ok' : p >= 50 ? 'mid' : 'bad'}"><i style="width:${p == null ? 0 : p}%"></i><u style="left:50%"></u><u style="left:70%"></u><u style="left:80%"></u></span><em>${p == null ? 'sin medir' : p + ' %'}</em></div><small class="cp-go">${p == null ? 'Juega partidas con la API activa para medirla' : goal}</small></button>`;
}
function badges(P) {
  const got = P.badges.filter((b) => b.ok).length;
  return `<div class="cp-badges">${P.badges.map((b) => `<div class="cp-badge ${b.ok ? 'ok' : ''}" title="${esc(b.name)}: ${esc(b.how)}">${emblem(b.ok ? 3 : 0, 46, b.ok ? '★' : '·')}<b>${esc(b.name)}</b><small>${esc(b.how)}</small></div>`).join('')}</div><p class="cp-next">${got} de ${P.badges.length} insignias</p>`;
}

function planTab(pi) {
  const P = profile(pi), f = focus(pi), [mood, text] = say(pi, f, P.sk.map((s) => ({ rate: s.rate })));
  const studied = (id) => !!lessonState(pi, id);
  return `<section class="stage mini"><div class="st-fig"><img src="${coachImg(mood)}" alt="Coach"></div><div class="st-main"><div class="bubble big">${text}</div></div></section>
    ${hero(P, S.profiles[pi].gameName)}
    <h3 class="cp-h"><b>1</b> Misiones de la semana <small>se miden solas con tus partidas</small></h3>${quests(P)}
    <h3 class="cp-h"><b>2</b> Lo que toca ahora</h3>${f ? stepper(f.step) : ''}${mainCard(pi)}
    <h3 class="cp-h"><b>3</b> Tus disciplinas <small>cada una sube de rango con lo que haces en tus partidas</small></h3>
    <div class="cp-discs">${P.sk.map(discCard).join('') || '<div class="empty sm">Todavía no hay partidas medidas.</div>'}</div>
    <h3 class="cp-h"><b>4</b> Insignias</h3>${badges(P)}
    <h3 class="cp-h"><b>5</b> Para no olvidarlo</h3>${cardsPanel(pi, studied)}`;
}

function discDetail(pi, id) {
  const s = skills(pi).find((x) => x.d.id === id);
  if (!s) return '';
  const d = s.d, p = Number.isNaN(s.rate) ? null : Math.round(s.rate * 100);
  const checks = s.checks.map((c) => `<div class="cp-ck"><div><b>${esc(c.title)}</b><small>${esc(c.goal || c.rule)}</small></div><span class="mg-h">${c.pills.map((x) => `<i class="mg-p ${x.ok ? 'ok' : 'no'}" title="${esc(x.text)}">${x.ok ? '✔' : '✘'}</i>`).join('') || '<small>sin partidas medidas</small>'}</span><em>${Number.isNaN(c.rate) ? '—' : Math.round(c.rate * 100) + ' %'}</em></div>`).join('');
  const les = [...s.lessons.map((l) => `<button class="btn" data-today="open:${l.id}">${esc(l.title)}</button>`), ...d.fund.filter((x) => lessonById(x)).map((x) => `<button class="btn" data-fu="open:${x}">${esc(lessonById(x).title)}</button>`)].join('');
  return `<div class="cp-dd"><button class="cp-back" data-act="coach-disc:">← Todas las disciplinas</button>
    <section class="cp-dh">${emblem(s.tier, 92, GLYPH[d.id])}<div><small>${TIERS[s.tier]}</small><h2>${esc(d.name)}</h2>${pips(s.tier)}<p>${p == null ? 'Sin partidas medidas todavía.' : `Cumples el <b>${p} %</b> en tus últimas ${s.n} partidas. ${s.nextRule ? `Para ser <b>${TIERS[s.tier + 1]}</b> necesitas ${Math.round(s.nextRule.rate * 100)} % en ${s.nextRule.n} partidas.` : 'Estás en el rango máximo.'}`}</p></div></section>
    <h3 class="cp-h"><b>1</b> Por qué importa</h3><p class="cp-why">${esc(d.why)}</p>
    <h3 class="cp-h"><b>2</b> Qué se mide <small>tus últimas partidas, de la más antigua a la más reciente</small></h3><div class="cp-cks">${checks}</div>
    <h3 class="cp-h"><b>3</b> Ejercicios para tu puesto</h3><ul class="cp-drills">${s.drills.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <h3 class="cp-h"><b>4</b> Para aprenderlo</h3><div class="btns">${les || '<small class="dim">Sin lecciones asociadas.</small>'}</div></div>`;
}

export function coachView() {
  const pi = S.me;
  if (pi == null || !S.profiles[pi]) return '<div class="empty big">Elige quién eres para ver tu plan.</div><div class="btns"><button class="btn primary" data-act="session">Elegir quién eres</button></div>';
  S.td ||= { open: null, ans: [] };
  if (S.td.rev) return `<div class="td cp">${sessionView(S.td.rev)}</div>`;
  const l = S.td.open && habitLesson(S.td.open);
  if (l) return `<div class="td cp">${lessonView(l, pi)}</div>`;
  const tab = TABS.some((t) => t[0] === S.ct) ? S.ct : 'plan';
  const tabs = `<div class="cp-tabs">${TABS.map(([k, t]) => `<button class="${k === tab ? 'on' : ''}" data-act="coach-tab:${k}">${t}</button>`).join('')}</div>`;
  const body = tab === 'plan' && S.cd ? discDetail(pi, S.cd) : tab === 'games' ? `${reviewMine(pi)}${splitPanel(pi)}` : tab === 'goals' ? goalsView(true) : planTab(pi);
  return `<div class="td cp">${tabs}${body}</div>`;
}
