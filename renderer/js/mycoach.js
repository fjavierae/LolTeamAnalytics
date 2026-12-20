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
import { hero, level as band, card, cards, ring, arts } from './ui.js';
import { stage } from './coachstage.js';
import { metaPicks } from './coachview.js';
import { cimg, champ } from './core.js';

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
const nf = (n) => Math.round(n).toLocaleString('es-ES');
const flame = '<svg viewBox="0 0 18 22"><path d="M9 1c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-7 2-11Z" fill="currentColor"/></svg>';
const CN = { known: ['Concepto dominado', 'ok'], gap: ['Huecos de concepto', 'bad'], unknown: ['Sin comprobar', ''] };
const discById = (id) => DISCIPLINES.find((d) => d.id === id);
const art = (pi, k) => { const a = arts(pi); return a[k % Math.max(1, a.length)] || ''; };

function badges(P) {
  return `<div class="cp-badges">${P.badges.map((b) => `<div class="cp-badge ${b.ok ? 'ok' : ''}" title="${esc(b.name)}: ${esc(b.how)}">${emblem(b.ok ? 3 : 0, 46, b.ok ? '★' : '·')}<b>${esc(b.name)}</b><small>${esc(b.how)}</small></div>`).join('')}</div>`;
}
function discCard(s) {
  const d = s.d, p = Number.isNaN(s.rate) ? null : Math.round(s.rate * 100), nx = s.nextRule;
  const goal = p == null ? 'Juega partidas con la API activa para medirla.' : nx ? `Siguiente: ${TIERS[s.tier + 1]} con ${Math.round(nx.rate * 100)} % en ${nx.n} partidas${s.n < nx.n ? ` (llevas ${s.n})` : ''}` : 'Rango máximo. Mantenlo.';
  const bar = `<span class="cp-bar ${p == null ? '' : p >= 70 ? 'ok' : p >= 50 ? 'mid' : 'bad'}"><i style="width:${p == null ? 0 : p}%"></i></span>`;
  return card({ dot: GLYPH[d.id], title: esc(d.name), text: `${esc(d.idea)} ${goal}`, tags: [[TIERS[s.tier], s.tier ? 'gold' : ''], [CN[s.concept][0], CN[s.concept][1]], ...(p == null ? [] : [[p + ' %', '']])], cls: `t${s.tier}${s.tier === 0 && p != null ? ' run' : ''}`, attrs: `data-act="coach-disc:${d.id}"`, extra: bar });
}

// ---------- prueba de nivel: ¿concepto o ejecución? ----------
const itemsFor = (pi, disc) => (disc === 'all' ? disciplinesFor(pi) : [discById(disc)]).flatMap((d) => placementQs(d.fund).slice(0, disc === 'all' ? 3 : 4).map((q) => ({ ...q, disc: d.id })));

function introView(pi) {
  const E = experience(pi), ds = disciplinesFor(pi), n = ds.length * 3;
  const who = E.veteran ? `Con ${E.games} partidas guardadas${E.tier ? ' y rango ' + E.tier.toLowerCase() : ''} no vas a empezar por la base.` : 'Así no empiezas por lo que ya sabes.';
  const h = hero({ kicker: 'El primer paso de tu plan', title: 'Antes de nada: ¿qué sabes ya?', text: `${who} Te hago <b>${n} situaciones</b> (3 por disciplina, unos 4 minutos) y separo el <b>fallo de concepto</b>, que se estudia, del <b>fallo de ejecución</b>, que se practica en partida.`, ringHtml: ring(n, 1, 'situaciones'), actions: '<button class="btn primary" data-act="coach-test:all">Empezar la prueba de nivel</button><button class="btn" data-act="coach-skip">Saltar por ahora</button>', mood: 'talk', art: art(pi, 0) });
  return `<div class="td fu">${h}${band({ title: 'Qué vamos a medir', about: 'Cinco disciplinas, las mismas que luego suben de rango con tus partidas.', art: art(pi, 1), body: cards(ds.map((d) => card({ dot: GLYPH[d.id], title: esc(d.name), text: esc(d.idea) }))) })}</div>`;
}

function testView(pi) {
  const T = S.ptest, q = T.items[T.i], total = T.items.length;
  const head = (b) => `<section class="panel td-main"><small class="td-kick">Prueba de nivel${q ? ` · ${T.i + 1} de ${total} · ${esc(discById(q.disc).name)}` : ''}</small>${b}</section>`;
  if (!q) {
    const known = (r) => r.total - r.ok <= 1, ok = T.saved.filter((x) => known(x.r)).length;
    const h = hero({ kicker: 'Prueba de nivel', title: 'Tu mapa de nivel', text: 'Donde dominas el concepto no tendrás que estudiar teoría: te pongo a practicar directamente. Donde hay huecos, primero las lecciones de abajo. Las situaciones falladas vuelven mañana en tu repaso.', ringHtml: ring(`${ok}/${T.saved.length}`, ok / T.saved.length, 'dominadas'), actions: '<button class="btn primary" data-act="coach-test:">Ir a mi plan</button>', mood: ok === T.saved.length ? 'hype' : 'talk', art: art(pi, 0) });
    const rows = T.saved.map(({ disc, r }) => {
      const miss = r.miss.map((id) => lessonById(id)).filter(Boolean);
      return card({ dot: known(r) ? '✓' : '!', title: esc(discById(disc).name), text: known(r) ? 'Concepto dominado: a practicarlo en partida.' : 'Hay huecos: primero estudiar.', tags: [[`${r.ok}/${r.total}`, known(r) ? 'ok' : 'bad']], cls: known(r) ? 'ok' : 'run', extra: miss.length ? `<span class="btns" style="margin-top:8px">${miss.map((l) => `<button class="btn" data-fu="open:${l.id}">${esc(l.title)}</button>`).join('')}</span>` : '' });
    });
    return `<div class="td fu">${h}${band({ title: 'Disciplina por disciplina', art: art(pi, 1), body: cards(rows) })}</div>`;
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
  else if (k === 'view') S.cv = v === 'runes' ? 'runes' : 'map';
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
function planTab(pi) {
  // sin prueba de nivel el plan no sabe por dónde empezar
  if (!S.skipTest && disciplinesFor(pi).every((d) => !placementOf(pi, d.id))) return introView(pi);
  const P = profile(pi), f = focus(pi), [mood, text] = say(pi, f, P.sk.map((s) => ({ rate: s.rate })));
  const studied = (id) => !!lessonState(pi, id);
  const fr = Math.min(1, P.into / P.span), name = esc(S.profiles[pi].gameName);
  const h = stage(pi, P);
  const stp = f && f.step === 1 && discSk(P, f) && discSk(P, f).concept === 'known' ? 2 : f && f.step;
  const now = band({ title: 'Lo que toca ahora', about: 'Un solo paso cada vez, el que más te mejora.', art: art(pi, 1), body: `${f ? stepper(stp) : ''}${f && f.step === 1 ? focusCard(pi, f, P.sk) : mainCard(pi)}` });
  const qs = band({ title: 'Misiones de la semana', about: 'Se miden solas con tus partidas y tu estudio.', art: art(pi, 2), count: P.quests.filter((q) => q.done).length, total: P.quests.length,
    body: cards(P.quests.map((q, i) => card({ dot: q.done ? '✓' : i + 1, title: esc(q.label), text: esc(q.hint || ''), tags: [[`${q.have}/${q.need}`, q.done ? 'ok' : ''], [`+${q.xp} XP`, 'gold']], cls: q.done ? 'ok' : q.have ? 'run' : '' }))) });
  const mp = metaPicks(pi);
  const meta = band({ title: 'El meta pro para tu puesto', about: 'Picks que se juegan en competición y que aún no dominas. Elige uno y trabájalo en Maestría.', art: art(pi, 3), body: mp === null ? '<div class="empty sm">Descargando el meta profesional…</div>' : mp.length ? cards(mp.map((x) => card({ dot: cimg(x.c.id, 'sm'), title: esc(champ(x.c.id).name), text: `${Math.round(x.c.presence * 100)} % de presencia pro · ${Math.round(x.c.wr * 100)} % WR${x.mas ? ` · ${x.mas.points.toLocaleString('es-ES')} pts de maestría` : ''}`, tags: [[x.g ? `${x.g} partidas` : 'No lo has jugado', x.g ? 'gold' : '']], attrs: `data-ms="pick:${x.c.id}"` }))) : '<div class="empty sm">Ya juegas casi todo el meta de tu línea.</div>' });
  const bd = band({ title: 'Insignias', about: 'Se ganan con constancia y con mejorar de verdad.', art: art(pi, 4), count: P.badges.filter((b) => b.ok).length, total: P.badges.length, body: badges(P) });
  const rv = band({ title: 'Para no olvidarlo', about: 'El repaso espaciado fija lo aprendido.', art: art(pi, 5), body: cardsPanel(pi, studied) });
  return `<div class="td fu">${h}${now}${qs}${meta}${bd}${rv}</div>`;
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
  const d = s.d, p = Number.isNaN(s.rate) ? null : Math.round(s.rate * 100), k = DISCIPLINES.indexOf(d);
  const les = [...s.lessons.map((l) => `<button class="btn" data-today="open:${l.id}">${esc(l.title)}</button>`), ...d.fund.filter((x) => lessonById(x)).map((x) => `<button class="btn" data-fu="open:${x}">${esc(lessonById(x).title)}</button>`)].join('');
  const h = hero({ kicker: `<button class="cp-back" data-act="coach-disc:">← Todas las disciplinas</button> ${TIERS[s.tier]}`, title: esc(d.name), ringHtml: `<span class="cp-hemb">${emblem(s.tier, 104, GLYPH[d.id])}</span>`, art: art(pi, k),
    text: p == null ? 'Sin partidas medidas todavía.' : `Cumples el <b>${p} %</b> en tus últimas ${s.n} partidas. ${s.nextRule ? `Para ser <b>${TIERS[s.tier + 1]}</b> necesitas ${Math.round(s.nextRule.rate * 100)} % en ${s.nextRule.n} partidas.` : 'Estás en el rango máximo.'}`, mood: s.tier >= 2 ? 'hype' : 'think' });
  const why = band({ title: 'Por qué importa', art: art(pi, k + 1), body: `<p class="cp-why">${esc(d.why)}</p>` });
  const meas = band({ title: 'Qué se mide', about: 'Tus últimas partidas, de la más antigua a la más reciente.', art: art(pi, k + 2), body: cards(s.checks.map((c) => card({ dot: Number.isNaN(c.rate) ? '—' : Math.round(c.rate * 100), title: esc(c.title), text: esc(c.goal || c.rule), tags: [[Number.isNaN(c.rate) ? 'sin medir' : Math.round(c.rate * 100) + ' %', Number.isNaN(c.rate) ? '' : c.rate >= 0.7 ? 'ok' : c.rate < 0.5 ? 'bad' : '']], cls: Number.isNaN(c.rate) ? '' : c.rate >= 0.7 ? 'ok' : c.rate < 0.5 ? 'bad' : 'run', extra: `<span class="mg-h">${c.pills.map((x) => `<i class="mg-p ${x.ok ? 'ok' : 'no'}" title="${esc(x.text)}">${x.ok ? '✔' : '✘'}</i>`).join('')}</span>` }))) });
  const dr = band({ title: 'Ejercicios para tu puesto', art: art(pi, k + 3), body: cards(s.drills.map((t, i) => card({ dot: i + 1, title: esc(t) }))) });
  const cn = band({ title: '¿Concepto o ejecución?', art: art(pi, k + 4), body: `<div class="cp-cnb">${conceptBlock(pi, s, les)}</div>` });
  return `<div class="td fu">${h}${why}${meas}${dr}${cn}</div>`;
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
  return `<div class="td cp${tab === 'plan' && !S.cd && body.includes('kz-') ? ' wide' : ''}">${tabs}${body}</div>`;
}
