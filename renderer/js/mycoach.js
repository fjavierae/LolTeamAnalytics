// Coach: tu plan individual, en un solo hilo. Dónde fallas → qué hacer ahora → si funciona.
// Todo sale del mismo motor que «Hoy» (lecciones de hábito medidas partida a partida), sin objetivos paralelos.
import { S, esc, pct, coachImg, ROLE_NAME } from './core.js';
import { HABIT_LESSONS, habitLesson } from './lessons.js';
import { checkOf } from './matchgoals.js';
import { checkFor, lessonState, mine, measured, okRate, active, recommend, practice, mainCard, lessonView, PRACTICE } from './today.js';
import { level, LEVELS, cardsPanel, sessionView } from './learnloop.js';
import { reviewMine, splitPanel } from './solo.js';
import { plan as goalsView } from './plan.js';
import { profile, skills, TIERS, DISCIPLINES, discOf, disciplinesFor } from './training.js';
import { placementQs, savePlacement, placementOf, experience } from './placement.js';
import { orderOf } from './fundcases.js';
import { caseMap } from './fundmap.js';
import { seedCase } from './learnloop.js';
import { goalText } from './matchgoals.js';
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
  return `<button class="cp-disc t${s.tier}" data-act="coach-disc:${d.id}">${emblem(s.tier, 60, GLYPH[d.id])}<div><b>${esc(d.name)}</b><small>${esc(d.idea)}</small>${pips(s.tier)}<span class="cp-rt">${TIERS[s.tier]}</span><span class="cp-cn ${CN[s.concept][1]}">${CN[s.concept][0]}</span></div>
    <div class="cp-dm"><span class="cp-bar ${p == null ? '' : p >= 70 ? 'ok' : p >= 50 ? 'mid' : 'bad'}"><i style="width:${p == null ? 0 : p}%"></i><u style="left:50%"></u><u style="left:70%"></u><u style="left:80%"></u></span><em>${p == null ? 'sin medir' : p + ' %'}</em></div><small class="cp-go">${p == null ? 'Juega partidas con la API activa para medirla' : goal}</small></button>`;
}
function badges(P) {
  const got = P.badges.filter((b) => b.ok).length;
  return `<div class="cp-badges">${P.badges.map((b) => `<div class="cp-badge ${b.ok ? 'ok' : ''}" title="${esc(b.name)}: ${esc(b.how)}">${emblem(b.ok ? 3 : 0, 46, b.ok ? '★' : '·')}<b>${esc(b.name)}</b><small>${esc(b.how)}</small></div>`).join('')}</div><p class="cp-next">${got} de ${P.badges.length} insignias</p>`;
}

// ---------- prueba de nivel: ¿concepto o ejecución? ----------
const CN = { known: ['Concepto dominado', 'ok'], gap: ['Hay huecos de concepto', 'bad'], unknown: ['Concepto sin comprobar', ''] };
const discById = (id) => DISCIPLINES.find((d) => d.id === id);

// La prueba de nivel es el punto de partida: una vez, para todas tus disciplinas (3 situaciones de cada una). También se puede repetir una sola.
const itemsFor = (pi, disc) => (disc === 'all' ? disciplinesFor(pi) : [discById(disc)]).flatMap((d) => placementQs(d.fund).slice(0, disc === 'all' ? 3 : 4).map((q) => ({ ...q, disc: d.id })));

function introView(pi) {
  const E = experience(pi), ds = disciplinesFor(pi), n = ds.length * 3;
  const who = E.veteran ? `Con ${E.games} partidas guardadas${E.tier ? ' y rango ' + E.tier.toLowerCase() : ''} no vas a empezar por la base.` : 'Así no empiezas por lo que ya sabes.';
  return `<section class="cp-intro"><small class="td-kick">El primer paso de tu plan</small><h2>Antes de nada: ¿qué sabes ya?</h2>
    <p>${who} Te hago <b>${n} situaciones</b> (3 por disciplina, unos 4 minutos) y separo lo que es <b>fallo de concepto</b>, que se estudia, de lo que es <b>fallo de ejecución</b>, que se practica en partida.</p>
    <ul class="cp-il">${ds.map((d) => `<li><b>${esc(d.name)}</b><span>${esc(d.idea)}</span></li>`).join('')}</ul>
    <div class="btns"><button class="btn primary" data-act="coach-test:all">Empezar la prueba de nivel</button><button class="btn" data-act="coach-skip">Saltar por ahora</button></div></section>`;
}

function testView(pi) {
  const T = S.ptest, q = T.items[T.i], total = T.items.length;
  const head = (b) => `<section class="panel td-main"><small class="td-kick">Prueba de nivel${q ? ` · ${T.i + 1} de ${total} · ${esc(discById(q.disc).name)}` : ''}</small>${b}</section>`;
  if (!q) {
    const rows = T.saved.map(({ disc, r }) => {
      const known = r.total - r.ok <= 1, miss = r.miss.map((id) => lessonById(id)).filter(Boolean);
      return `<div class="cp-tr ${known ? 'ok' : 'bad'}"><div><b>${esc(discById(disc).name)}</b><small>${known ? 'Concepto dominado: a practicarlo en partida' : 'Hay huecos: primero estudiar'}</small></div><em>${r.ok}/${r.total}</em><span class="btns">${miss.map((l) => `<button class="btn" data-fu="open:${l.id}">${esc(l.title)}</button>`).join('')}</span></div>`;
    }).join('');
    return head(`<h2>Tu mapa de nivel</h2><p>Donde dominas el concepto no tendrás que estudiar teoría: el coach te pone a practicar directamente. Donde hay huecos, te manda primero a las lecciones de abajo. Las situaciones falladas volverán mañana en tu repaso.</p><div class="cp-trs">${rows}</div><div class="btns"><button class="btn primary" data-act="coach-test:">Ir a mi plan</button></div>`);
  }
  const done = T.pick != null, right = done && T.pick === 0;
  const opts = orderOf(q.lesson, 0).map((j) => `<button class="${done && j === 0 ? 'ok' : done && j === T.pick ? 'no' : ''}" data-act="coach-pick:${j}">${esc(q.q.opts[j].text)}</button>`).join('');
  return head(`<div class="td-q fu-case ${q.q.map ? 'map' : ''}">${q.q.map ? caseMap(q.q.map) : ''}<div><b>${esc(q.q.q)}</b><div class="td-opts">${opts}</div>${done ? `<p class="${right ? 'up' : 'dn'}">${right ? 'Correcto.' : 'No.'} ${esc(q.q.opts[T.pick].why)}${right ? '' : ` La mejor: ${esc(q.q.opts[0].text)}.`}</p>` : ''}</div></div>
    ${done ? `<div class="btns"><button class="btn primary" data-act="coach-next">${T.i + 1 < total ? 'Siguiente' : 'Ver mi mapa de nivel'}</button></div>` : '<div class="btns"><button class="btn" data-act="coach-test:">← Dejarlo para luego</button></div>'}`);
}

export function coachAction(a, pi = S.me) {
  const i = a.indexOf(':'), k = a.slice(6, i < 0 ? undefined : i), v = i < 0 ? '' : a.slice(i + 1);
  if (k === 'tab') { S.ct = v; S.cd = null; S.ptest = null; }
  else if (k === 'disc') S.cd = v || null;
  else if (k === 'skip') S.skipTest = true;
  else if (k === 'test') S.ptest = v && pi != null ? { disc: v, i: 0, res: [], pick: null, items: itemsFor(pi, v) } : null;
  else if (k === 'pick' && S.ptest && S.ptest.pick == null && pi != null) {
    const T = S.ptest, q = T.items[T.i];
    T.pick = +v; T.res.push({ disc: q.disc, lesson: q.lesson, ok: +v === 0 });
    if (+v !== 0) seedCase(pi, q.lesson, q.k); // lo fallado vuelve mañana en el repaso
  } else if (k === 'next' && S.ptest && pi != null) {
    const T = S.ptest;
    T.i++; T.pick = null;
    if (T.i >= T.items.length) {
      const by = {}; for (const r of T.res) (by[r.disc] ||= []).push(r);
      T.saved = Object.entries(by).map(([disc, rs]) => ({ disc, r: savePlacement(pi, disc, rs) }));
    }
  }
}

// el fallo más claro: si ya sabes qué hacer, a practicar; si no se sabe, se pregunta; si hay huecos, se estudia
function focusCard(pi, f, sk) {
  const d = discOf(f.l), s = sk.find((x) => x.d === d), cn = s ? s.concept : 'unknown';
  if (cn === 'gap') return mainCard(pi);
  const goal = goalText(f.r.check, S.profiles[pi].role), fails = `${Math.round(f.r.fail * f.r.n)} de tus últimas ${f.r.n} partidas`;
  if (cn === 'known') return `<section class="panel td-main"><small class="td-kick">Es de ejecución, no de concepto</small><h2>${esc(f.l.title)}</h2><p>Sabes qué hay que hacer; lo que falla es hacerlo en partida (${fails}).</p>${goal ? `<p class="td-goal">Meta: ${esc(goal)}</p>` : ''}<p class="td-rule">${esc(checkOf(f.r.check).rule)}</p><div class="btns"><button class="btn primary" data-today="start:${f.l.id}">Practicarlo en mis próximas ${PRACTICE} partidas</button><button class="btn" data-today="open:${f.l.id}">Releer la lección</button></div></section>`;
  return `<section class="panel td-main"><small class="td-kick">Antes de empezar</small><h2>¿Fallo de concepto o de ejecución?</h2><p>Lo más flojo ahora es <b>${esc(f.l.title.toLowerCase())}</b> (${fails}). Si ya sabes qué hacer, no tiene sentido empezar por la teoría: se trata de aplicarlo. Con cuatro situaciones de <b>${esc(d.name.toLowerCase())}</b> lo averiguo y te ahorro lo que ya dominas.</p><div class="btns"><button class="btn primary" data-act="coach-test:${d.id}">Prueba de nivel (1 minuto)</button><button class="btn" data-today="start:${f.l.id}">Ya lo sé: a practicar</button></div></section>`;
}

const discSk = (P, f) => { const d = discOf(f.l); return P.sk.find((x) => x.d === d); };
// quien ya tiene recorrido no empieza por la base: se le ofrece saltarse lo que ya domina
function veteran(pi, P) {
  const E = experience(pi), open = P.sk.filter((s) => s.concept === 'unknown');
  if (!E.veteran || !open.length) return '';
  const rk = E.tier ? ' y rango ' + E.tier.toLowerCase() : '';
  return `<p class="cp-vet"><b>No empiezas de cero.</b> Con ${E.games} partidas guardadas${rk}, no hace falta pasar por la base: haz la prueba de nivel de lo que quieras saltarte y solo estudiarás donde haya un fallo de concepto. ${open.map((s) => `<button class="cp-chip" data-act="coach-test:${s.d.id}">${esc(s.d.name)}</button>`).join('')}</p>`;
}
function planTab(pi) {
  // sin prueba de nivel el plan no sabe por dónde empezar
  if (!S.skipTest && disciplinesFor(pi).every((d) => !placementOf(pi, d.id))) return introView(pi);
  const P = profile(pi), f = focus(pi), [mood, text] = say(pi, f, P.sk.map((s) => ({ rate: s.rate })));
  const studied = (id) => !!lessonState(pi, id);
  return `<section class="stage mini"><div class="st-fig"><img src="${coachImg(mood)}" alt="Coach"></div><div class="st-main"><div class="bubble big">${text}</div></div></section>
    ${hero(P, S.profiles[pi].gameName)}
    <h3 class="cp-h"><b>1</b> Misiones de la semana <small>se miden solas con tus partidas</small></h3>${quests(P)}
    <h3 class="cp-h"><b>2</b> Lo que toca ahora</h3>${f ? stepper(f.step === 1 && discSk(P, f) && discSk(P, f).concept === 'known' ? 2 : f.step) : ''}${f && f.step === 1 ? focusCard(pi, f, P.sk) : mainCard(pi)}
    <h3 class="cp-h"><b>3</b> Tus disciplinas <small>cada una sube de rango con lo que haces en tus partidas</small></h3>
    <div class="cp-discs">${P.sk.map(discCard).join('') || '<div class="empty sm">Todavía no hay partidas medidas.</div>'}</div>
    <h3 class="cp-h"><b>4</b> Insignias</h3>${badges(P)}
    <h3 class="cp-h"><b>5</b> Para no olvidarlo</h3>${cardsPanel(pi, studied)}`;
}

function conceptBlock(pi, s, les) {
  const p = placementOf(pi, s.d.id);
  const test = `<button class="btn ${p ? '' : 'primary'}" data-act="coach-test:${s.d.id}">${p ? 'Repetir la prueba de nivel' : 'Hacer la prueba de nivel (1 minuto)'}</button>`;
  const msg = s.concept === 'known' ? '<p>Tu concepto está <b>dominado</b>: aquí no hace falta estudiar teoría. Lo que mejora es practicar los ejercicios y cumplir las comprobaciones en partida.</p>'
    : s.concept === 'gap' ? `<p>La prueba ha dejado <b>huecos de concepto</b>${p ? ` (${p.ok} de ${p.total})` : ''}. Estudia esto antes de practicar:</p><div class="btns">${les}</div>`
      : '<p>Aún no sé si te falla saber qué hacer o hacerlo. Con cuatro situaciones lo averiguo, y así solo estudias lo que de verdad no sabes.</p>';
  return `${msg}<div class="btns">${test}</div>${s.concept === 'known' ? `<details class="cp-more"><summary>Lecciones de esta disciplina, por si quieres repasar</summary><div class="btns">${les}</div></details>` : ''}`;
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
    <h3 class="cp-h"><b>4</b> ¿Concepto o ejecución?</h3>${conceptBlock(pi, s, les)}</div>`;
}

export function coachView() {
  const pi = S.me;
  if (pi == null || !S.profiles[pi]) return '<div class="empty big">Elige quién eres para ver tu plan.</div><div class="btns"><button class="btn primary" data-act="session">Elegir quién eres</button></div>';
  S.td ||= { open: null, ans: [] };
  if (S.ptest) return `<div class="td cp">${testView(pi)}</div>`;
  if (S.td.rev) return `<div class="td cp">${sessionView(S.td.rev)}</div>`;
  const l = S.td.open && habitLesson(S.td.open);
  if (l) return `<div class="td cp">${lessonView(l, pi)}</div>`;
  const tab = TABS.some((t) => t[0] === S.ct) ? S.ct : 'plan';
  const tabs = `<div class="cp-tabs">${TABS.map(([k, t]) => `<button class="${k === tab ? 'on' : ''}" data-act="coach-tab:${k}">${t}</button>`).join('')}</div>`;
  const body = tab === 'plan' && S.cd ? discDetail(pi, S.cd) : tab === 'games' ? `${reviewMine(pi)}${splitPanel(pi)}` : tab === 'goals' ? goalsView(true) : planTab(pi);
  return `<div class="td cp">${tabs}${body}</div>`;
}
