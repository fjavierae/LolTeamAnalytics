// Análisis INDIVIDUAL de una partida: cada observación sale de los números de ESA partida (timeline, kills con posición, objetivos, visión,
// oro por línea) y se compara con tu media y con tu rival directo. Solo se cuenta lo que se sale de lo normal, así que cada partida cuenta algo distinto.
import { S, ROLE_NAME, champ, mmss, pname, f1 } from './core.js';
import { territory, TERR, diag } from './diagnosis.js';
import { BENCH } from './analytics.js';

const sgn = (v) => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)).toLocaleString('es-ES');
const MONN = { DRAGON: 'un dragón', BARON_NASHOR: 'el barón', RIFTHERALD: 'el heraldo', HORDE: 'larvas', ELDER_DRAGON: 'el dragón anciano', ATAKHAN: 'Atakhan' };
const BIG = ['DRAGON', 'BARON_NASHOR', 'ELDER_DRAGON', 'RIFTHERALD'];
const ROLE_ES = { TOP: 'top', JUNGLE: 'jungla', MIDDLE: 'mid', BOTTOM: 'ADC', UTILITY: 'support' };
const base = (pi) => (S.T && S.T.players[pi] && S.T.players[pi].a && S.T.players[pi].a.g >= 5 ? S.T.players[pi].a : null);

function ctx(m) {
  const P = m.participants, ours = [], theirs = [];
  P.forEach((p, i) => (p.teamId === m.us ? ours : theirs).push(i));
  const tl = m.tl && m.tl.g && m.tl.g.length > 3 ? m.tl : null;
  const mem = (i) => m.members.find((x) => x.p === P[i]) || null;
  const name = (i) => { const x = mem(i); return x ? pname(x.pi) : champ(P[i].championId).name; };
  const lab = (i) => { const x = mem(i); return x ? `${name(i)} (${champ(P[i].championId).name})` : champ(P[i].championId).name; };
  return { m, P, ours, theirs, tl, mem, name, lab, isOur: (id) => ours.includes(id - 1), mins: m.mins || (m.dur || 0) / 60 };
}

// ---- cronología de las muertes de un jugador con su contexto ----
function deathsOf(C, i) {
  const { tl, m } = C;
  if (!tl || !tl.kills) return [];
  const mon = tl.mon || [];
  return tl.kills.filter((k) => k[2] === i + 1).sort((a, b) => a[0] - b[0]).map((k) => {
    const z = k[4] != null ? territory(k[4], k[5], m.us) : null;
    const near = mon.find((e) => e[0] >= k[0] - 5 && e[0] <= k[0] + 45 && BIG.includes(e[2]) && e[1] !== m.us);
    return { t: k[0], z, killer: k[1] ? C.P[k[1] - 1] : null, n: k[3] + 1, solo: k[3] === 0, near };
  });
}
const deathLine = (d) => `${mmss(d.t)}${d.z ? ' en ' + TERR[d.z] : ''}${d.killer ? ` (${champ(d.killer.championId).name}${d.n > 1 ? ' y ' + (d.n - 1) + ' más' : ''})` : ''}${d.near ? ` → el rival toma ${MONN[d.near[2]]}` : ''}`;

// ---- observaciones de un jugador (con «peso»: cuánto se sale de lo normal) ----
function playerReport(C, x) {
  const { m, P, tl } = C, p = x.p, i = P.indexOf(p), o = x.opp ? P.indexOf(x.opp) : -1;
  const role = p.pos || x.p.pos || '', b = base(x.pi), mins = C.mins || 1;
  const obs = [], add = (w, tone, text) => obs.push({ w, tone, text });
  const csm = p.cs / mins, vspm = p.vis / mins, dpm = p.dmg / mins;
  const dead = deathsOf(C, i);

  // muertes: cuántas respecto a tu media y cómo fueron
  if (b) {
    const dd = p.d - b.deaths;
    if (dd >= 2.5 && p.d >= 5) add(1.6 + dd / 3, 'bad', `Moriste ${p.d} veces (tu media es ${f1(b.deaths)}).${dead.length ? ' ' + dead.slice(0, 4).map(deathLine).join('; ') + '.' : ''}`);
    else if (dd <= -2.5 && b.deaths >= 4) add(1.2 + -dd / 4, 'good', `Solo ${p.d} muertes (tu media es ${f1(b.deaths)}): una partida muy limpia.`);
  } else if (p.d >= 9) add(1.8, 'bad', `Moriste ${p.d} veces.${dead.length ? ' ' + dead.slice(0, 4).map(deathLine).join('; ') + '.' : ''}`);
  if (dead.length >= 3) {
    const deep = dead.filter((d) => d.z === 'jungle_enemy' || d.z === 'base_enemy'), solo = dead.filter((d) => d.solo), cost = dead.filter((d) => d.near);
    if (deep.length >= 2) add(1.5 + deep.length / 4, 'bad', `${deep.length} de tus ${dead.length} muertes fueron en territorio rival (${deep.map((d) => mmss(d.t)).join(', ')}): te adelantaste sin información.`);
    if (cost.length >= 2) add(1.7 + cost.length / 3, 'bad', `Tus muertes de ${cost.map((d) => mmss(d.t)).join(' y ')} le regalaron ${cost.map((d) => MONN[d.near[2]]).join(' y ')} al rival.`);
    if (solo.length >= 3) add(1.2, 'bad', `${solo.length} muertes sin ningún aliado cerca para ayudarte (${solo.map((d) => mmss(d.t)).join(', ')}).`);
  }
  if (dead[0] && dead[0].t < 240) add(1.3, 'bad', `Primera muerte muy pronto: ${deathLine(dead[0])}. Cuesta nivel y la oleada de tu línea.`);

  // línea contra tu rival directo (si hay timeline)
  if (tl && o >= 0 && tl.g.length > 15 && role !== 'UTILITY') {
    const gd = (k) => tl.g[k][i] - tl.g[k][o], cd = (k) => (tl.c ? tl.c[k][i] - tl.c[k][o] : 0);
    const g10 = gd(10), g15 = gd(15), c10 = cd(10);
    const early = dead.filter((d) => d.t < 600).length;
    if (g15 >= 700) add(1.3 + g15 / 1500, 'good', `Ganaste la línea contra ${champ(P[o].championId).name}: ${sgn(g15)} de oro al 15${c10 >= 8 ? ` (${c10} CS más al 10)` : early === 0 ? ' sin morir antes del 10' : ''}.`);
    else if (g15 <= -700) add(1.5 + -g15 / 1500, 'bad', `Perdiste la línea contra ${champ(P[o].championId).name}: ${sgn(g15)} de oro al 15${c10 <= -8 ? `, con ${-c10} CS menos al 10` : early ? `, con ${early} muerte${early > 1 ? 's' : ''} antes del 10` : ''}.`);
    else if (Math.abs(c10) >= 12) add(1.0 + Math.abs(c10) / 30, c10 > 0 ? 'good' : 'bad', `${c10 > 0 ? 'Farmeaste' : 'Farmeaste menos'} que ${champ(P[o].championId).name}: ${Math.abs(c10)} CS ${c10 > 0 ? 'más' : 'de menos'} al min 10.`);
  }
  // farmeo total
  if (role !== 'UTILITY' && b && b.csm > 0 && Math.abs(csm - b.csm) >= 1.0) add(0.8 + Math.abs(csm - b.csm) / 2, csm > b.csm ? 'good' : 'bad', `${f1(csm, 1)} CS/min (tu media ${f1(b.csm, 1)}).`);
  else if (role !== 'UTILITY' && o >= 0 && Math.abs(p.cs - P[o].cs) >= 30) add(0.9, p.cs > P[o].cs ? 'good' : 'bad', `${p.cs} CS frente a los ${P[o].cs} de ${champ(P[o].championId).name}.`);

  // daño y participación
  if (b && b.dshAvg > 0) {
    const dd = p.dsh - b.dshAvg;
    if (Math.abs(dd) >= 0.07 && role !== 'UTILITY') add(0.9 + Math.abs(dd) * 5, dd > 0 ? 'good' : 'bad', `${Math.round(p.dsh * 100)}% del daño de tu equipo (tu media ${Math.round(b.dshAvg * 100)}%).`);
  }
  if (b && Math.abs(p.kp - b.kpAvg) >= 0.15) add(0.8 + Math.abs(p.kp - b.kpAvg) * 3, p.kp > b.kpAvg ? 'good' : 'bad', `Participaste en el ${Math.round(p.kp * 100)}% de las kills (tu media ${Math.round(b.kpAvg * 100)}%).`);
  if (p.solo >= 2) add(1.1 + p.solo / 4, 'good', `${p.solo} kills en solitario.`);
  if (p.fb) add(0.7, 'good', 'Conseguiste la primera sangre.');

  // visión
  const bench = BENCH[role] || null;
  if (bench && bench.vspm) {
    const rel = vspm / bench.vspm;
    if (rel <= 0.55 && mins >= 18) add(1.0 + (0.55 - rel) * 2, 'bad', `Poca visión: ${p.vis} de puntuación (${f1(vspm, 1)}/min) y ${p.wards} wards${p.cwards ? '' : ', ningún control ward'}.`);
    else if (rel >= 1.5) add(0.9, 'good', `Mucha visión: ${p.vis} de puntuación (${f1(vspm, 1)}/min).`);
  }
  // quién abrió/cerró las peleas
  const D = diag(m);
  if (D.ok) {
    const first = D.fights.filter((f) => f.kills[0][2] === i + 1);
    if (first.length >= 2) add(1.4 + first.length / 3, 'bad', `Fuiste el primero en morir en ${first.length} peleas (${first.map((f) => mmss(f.t0)).join(', ')}): ahí se rompe la pelea para tu equipo.`);
    else if (first.length === 1 && first[0].ourD > first[0].theirD) add(1.2, 'bad', `Tu muerte fue la primera de la pelea de las ${mmss(first[0].t0)}, que acabó ${first[0].ourD}–${first[0].theirD} en contra.`);
    const fk = D.fights.filter((f) => f.kills[0][1] === i + 1 && f.theirD > f.ourD);
    if (fk.length >= 2) add(1.2, 'good', `Abriste ${fk.length} peleas ganadas con la primera kill (${fk.map((f) => mmss(f.t0)).join(', ')}).`);
  }
  // daño a objetivos
  if (role === 'JUNGLE' && p.obj > 0 && b) { /* sin referencia fiable */ }
  obs.sort((a, c) => c.w - a.w);
  // peso total → etiqueta del jugador en esta partida
  const good = obs.filter((q) => q.tone === 'good').reduce((s, q) => s + q.w, 0), bad = obs.filter((q) => q.tone === 'bad').reduce((s, q) => s + q.w, 0);
  const verdict = bad - good >= 2 ? 'Partida floja' : good - bad >= 2 ? 'Partida destacada' : 'Partida normal';
  return { x, i, role, verdict, tone: bad - good >= 2 ? 'bad' : good - bad >= 2 ? 'good' : 'neutral', obs: obs.slice(0, 4), kda: `${p.k}/${p.d}/${p.a}`, champ: champ(p.championId).name, who: pname(x.pi) };
}

// ---- historia de la partida: cómo se decidió ----
function storyOf(C) {
  const { m, P, tl, ours, theirs } = C, out = [];
  if (!tl) return { lines: [], turning: null, lanes: [], phases: [] };
  const diff = tl.g.map((r) => ours.reduce((s, i) => s + r[i], 0) - theirs.reduce((s, i) => s + r[i], 0)), n = diff.length;
  const at = (k) => diff[Math.min(n - 1, k)];
  const D = diag(m);
  const mon = (tl.mon || []).filter((e) => BIG.includes(e[2]) || e[2] === 'HORDE' || e[2] === 'ATAKHAN');
  const evIn = (t0, t1) => {
    const e = [];
    for (const k of (tl.kills || [])) if (k[0] >= t0 && k[0] < t1) e.push({ t: k[0], kill: true, ours: C.isOur(k[1]) });
    const kOur = e.filter((q) => q.ours).length, kThe = e.length - kOur;
    const objs = mon.filter((q) => q[0] >= t0 && q[0] < t1 && BIG.includes(q[2])).map((q) => `${q[1] === m.us ? 'vosotros' : 'el rival'} ${q[2] === 'BARON_NASHOR' ? 'tomáis' : 'toma'} ${MONN[q[2]]} (${mmss(q[0])})`.replace('vosotros tomáis', 'tomáis').replace('vosotros toma', 'tomáis'));
    const tw = (tl.bld || []).filter((q) => q[0] >= t0 && q[0] < t1).map((q) => (q[1] === m.us ? 'perdéis' : 'tiraréis')).length;
    const towOur = (tl.bld || []).filter((q) => q[0] >= t0 && q[0] < t1 && q[1] !== m.us).length, towThe = (tl.bld || []).filter((q) => q[0] >= t0 && q[0] < t1 && q[1] === m.us).length;
    return { kOur, kThe, objs, towOur, towThe, tw };
  };
  // fases
  const phases = [];
  const PH = [[0, 10, 'Primeros 10 minutos'], [10, 20, 'Del 10 al 20'], [20, 30, 'Del 20 al 30'], [30, 99, 'Final de la partida']];
  for (const [a, b, label] of PH) {
    if (a >= n - 1) break;
    const e0 = at(a), e1 = at(Math.min(b, n - 1)), ev = evIn(a * 60, b * 60), d = e1 - e0;
    const bits = [];
    bits.push(`Oro ${sgn(e0)} → ${sgn(e1)} (${d >= 0 ? 'ganáis' : 'perdéis'} ${Math.abs(Math.round(d)).toLocaleString('es-ES')})`);
    if (ev.kOur + ev.kThe) bits.push(`kills ${ev.kOur}–${ev.kThe}`);
    if (ev.objs.length) bits.push(ev.objs.join(', '));
    if (ev.towOur + ev.towThe) bits.push(`torres ${ev.towOur}–${ev.towThe}`);
    phases.push({ label, tone: d >= 400 ? 'good' : d <= -400 ? 'bad' : 'neutral', text: bits.join(' · ') });
  }
  // punto de inflexión: mayor cambio de oro en 3 minutos
  let sw = 0, swk = -1;
  for (let k = 3; k + 3 < n; k++) { const d = diff[k + 3] - diff[k]; if (Math.abs(d) > Math.abs(sw)) { sw = d; swk = k; } }
  let turning = null;
  if (swk >= 0 && Math.abs(sw) >= 1500) {
    const ev = evIn(swk * 60, (swk + 3) * 60 + 30), f = D.ok ? D.fights.find((q) => q.t0 >= swk * 60 - 20 && q.t0 <= (swk + 3) * 60) : null;
    turning = { from: swk, to: swk + 3, d: sw, a: diff[swk], b: diff[swk + 3], text: `${mmss(swk * 60)}–${mmss((swk + 3) * 60)}: el oro pasó de ${sgn(diff[swk])} a ${sgn(diff[swk + 3])}. ${f ? `Pelea ${f.ourD}–${f.theirD}${f.z ? ' en ' + TERR[f.z] : ''}` : `Kills ${ev.kOur}–${ev.kThe}`}${ev.objs.length ? ' y ' + ev.objs.join(', ') : ''}.`, tone: sw > 0 ? 'good' : 'bad' };
  }
  // oro por línea al 15
  const lanes = [];
  if (n > 15) for (const x of m.members) {
    const i = P.indexOf(x.p), o = x.opp ? P.indexOf(x.opp) : -1;
    if (o >= 0) lanes.push({ who: pname(x.pi), role: ROLE_ES[x.p.pos] || '', me: champ(P[i].championId).name, foe: champ(P[o].championId).name, d: tl.g[15][i] - tl.g[15][o] });
  }
  // primera sangre y primera torre
  const kills = [...(tl.kills || [])].sort((a, b) => a[0] - b[0]);
  const fb = kills[0], ft = (tl.bld || []).filter((b) => b[2] === 'TOWER_BUILDING').sort((a, b) => a[0] - b[0])[0];
  const lines = [];
  if (fb && fb[1] > 0) lines.push(`Primera sangre a los ${mmss(fb[0])}: ${C.isOur(fb[1]) ? 'la consiguió' : 'se la llevó'} ${C.lab(fb[1] - 1)} ${C.isOur(fb[1]) ? 'sobre' : 'a costa de'} ${C.lab(fb[2] - 1)}.`);
  if (ft) lines.push(`Primera torre a los ${mmss(ft[0])}: ${ft[1] === m.us ? 'la perdéis' : 'la tiráis'}.`);
  const dragons = mon.filter((e) => e[2] === 'DRAGON'), mine = dragons.filter((e) => e[1] === m.us).length;
  if (dragons.length >= 3) lines.push(`Dragones: ${mine}–${dragons.length - mine}${dragons[0] ? ` (el primero ${dragons[0][1] === m.us ? 'fue vuestro' : 'fue del rival'} a los ${mmss(dragons[0][0])})` : ''}.`);
  return { lines, turning, lanes, phases, diff };
}

export function gameReport(m) {
  const C = ctx(m);
  const story = storyOf(C);
  const players = m.members.map((x) => playerReport(C, x));
  // resumen de una frase: lo más grande de esta partida
  const bad = players.filter((p) => p.tone === 'bad'), good = players.filter((p) => p.tone === 'good');
  const top = players.flatMap((p) => p.obs.map((q) => ({ ...q, who: p.who }))).sort((a, b) => b.w - a.w)[0];
  const bits = [];
  if (story.turning) bits.push(`La partida se decidió entre el ${mmss(story.turning.from * 60)} y el ${mmss(story.turning.to * 60)} (${sgn(story.turning.d)} de oro).`);
  if (top) bits.push(`Lo más llamativo: ${top.who} — ${top.text}`);
  return { ok: !!C.tl || players.some((p) => p.obs.length), hasTimeline: !!C.tl, summary: bits.join(' '), story, players, good: good.length, bad: bad.length };
}

// ---- HTML ----
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function reportHtml(m, watch = () => '', part = 'all') {
  const R = gameReport(m);
  if (!R.ok) return '';
  const st = R.story;
  const phases = st.phases.length ? `<div class="gr-ph">${st.phases.map((p) => `<div class="gr-p ${p.tone}"><b>${esc(p.label)}</b><span>${esc(p.text)}</span></div>`).join('')}</div>` : '';
  const turning = st.turning ? `<div class="gr-turn ${st.turning.tone}"><b>Punto de inflexión</b><p>${esc(st.turning.text)} ${watch(st.turning.from * 60)}</p></div>` : '';
  const lanes = st.lanes.length ? `<div class="gr-lanes">${st.lanes.map((l) => `<div class="gr-l ${l.d >= 500 ? 'good' : l.d <= -500 ? 'bad' : ''}"><small>${esc(l.role)}</small><b>${esc(l.who)}</b><span>${esc(l.me)} vs ${esc(l.foe)}</span><em>${sgn(l.d)}</em></div>`).join('')}</div><p class="hint">Diferencia de oro con tu rival directo al minuto 15.</p>` : '';
  const lines = st.lines.length ? `<ul class="gr-ul">${st.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '';
  const pl = R.players.map((p) => `<div class="gr-pl ${p.tone}"><div class="gr-h"><b>${esc(p.who)}</b><span>${esc(p.champ)} · ${esc(ROLE_ES[p.role] || '')} · ${esc(p.kda)}</span><em>${p.verdict}</em></div>${p.obs.length ? `<ul>${p.obs.map((q) => `<li class="${q.tone}">${esc(q.text)}</li>`).join('')}</ul>` : '<p class="hint">Nada se sale de lo normal en esta partida: tus números están en tu media.</p>'}</div>`).join('');
  const head = `<section class="mv-sec gr"><h4>Análisis de esta partida</h4>${R.summary ? `<p class="gr-sum">${esc(R.summary)}</p>` : ''}${turning}${phases}${lines}${lanes}${R.hasTimeline ? '' : '<p class="hint">Esta partida no tiene línea de tiempo descargada: solo se comparan estadísticas finales.</p>'}</section>`;
  if (part === 'head') return head;
  if (part === 'players') return `<section class="mv-sec gr"><h4>Cada jugador, esta partida</h4><div class="gr-pls">${pl}</div>
    <p class="hint">Solo se comenta lo que se sale de lo normal en ESTA partida, comparado con tu media y con tu rival directo; por eso cambia de una partida a otra.</p></section>`;
  return `<section class="mv-sec gr"><h4>Análisis de esta partida</h4>${R.summary ? `<p class="gr-sum">${esc(R.summary)}</p>` : ''}${turning}${phases}${lines}${lanes}<h4 class="sub-h" style="margin-top:14px">Cada jugador, esta partida</h4><div class="gr-pls">${pl}</div>
    <p class="hint">Solo se comenta lo que se sale de lo normal en ESTA partida, comparado con tu media y con tu rival directo; por eso cambia de una partida a otra.${R.hasTimeline ? '' : ' Esta partida no tiene línea de tiempo descargada: solo se comparan estadísticas finales.'}</p></section>`;
}

// Preguntas para el repaso: salen de las observaciones negativas más fuertes de ESTA partida (con minutos y nombres)
export function reviewQuestions(m) {
  const R = gameReport(m), q = [];
  if (R.story.turning) q.push(`Minutos ${mmss(R.story.turning.from * 60)}–${mmss(R.story.turning.to * 60)}: el oro se movió ${sgn(R.story.turning.d)}. ¿Qué decisión de equipo lo provocó y qué información teníais justo antes?`);
  const neg = R.players.flatMap((p) => p.obs.filter((o) => o.tone === 'bad').map((o) => ({ ...o, who: p.who }))).sort((a, b) => b.w - a.w).slice(0, 3);
  for (const o of neg) q.push(`${o.who}: «${o.text.replace(/\s+/g, ' ').slice(0, 150)}» ¿Qué habrías hecho distinto ahí?`);
  return q;
}
