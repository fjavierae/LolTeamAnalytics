// Coach de macro por RESULTADO: de todas las partidas del jugador con línea de tiempo, busca qué errores concretos se repiten
// y cuántas partidas le cuestan de verdad (win rate cuando ocurre frente a cuando no), y se queda con los tres que más pesan.
// Cada debilidad trae ejemplos con el minuto exacto (y el botón de vídeo si hay grabación) y una cosa concreta que hacer.
import { gem } from './gfx.js';
import { S, ROLE_NAME, esc, pct, f1, champ, cimg, pimg, pname, mmss } from './core.js';
import { zTest } from './facts.js';
import { territory, TERR, diag } from './diagnosis.js';
import { BENCH } from './analytics.js';
import { watchBtn } from './recview.js';

const BIG = ['DRAGON', 'BARON_NASHOR', 'ELDER_DRAGON', 'RIFTHERALD'];
const MON = { DRAGON: 'un dragón', BARON_NASHOR: 'el barón', RIFTHERALD: 'el heraldo', ELDER_DRAGON: 'el dragón anciano' };
const HEALERS = ['Soraka', 'Aatrox', 'Vladimir', 'Sylas', 'Warwick', 'Swain', 'DrMundo', 'Nami', 'Sona', 'Seraphine', 'Yuumi', 'Lulu', 'Janna', 'Karma', 'Milio', 'Renata', 'Briar', 'Fiddlesticks', 'Olaf', 'Taric'];
const ANTIHEAL = [3033, 3123, 3165, 3075, 3076, 6609, 3916]; // Recordatorio mortal, Llamada del verdugo, Morellonomicón, Coraza de espinas, Zarzas, Espada de cadena, Orbe del olvido

// ---------- contexto de una partida para un jugador ----------
function ctxOf(m, pi) {
  const x = m.members.find((q) => q.pi === pi);
  const tl = m.tl && m.tl.g && m.tl.g.length > 3 && m.tl.kills ? m.tl : null;
  if (!x || !tl) return null;
  const P = m.participants, i = P.indexOf(x.p), o = x.opp ? P.indexOf(x.opp) : -1;
  const ours = [], theirs = [];
  P.forEach((p, k) => (p.teamId === m.us ? ours : theirs).push(k));
  const diff = tl.g.map((r) => ours.reduce((s, k) => s + r[k], 0) - theirs.reduce((s, k) => s + r[k], 0));
  const deaths = tl.kills.filter((k) => k[2] === i + 1).sort((a, b) => a[0] - b[0]).map((k) => ({
    t: k[0], z: k[4] != null ? territory(k[4], k[5], m.us) : null, solo: k[3] === 0, n: k[3] + 1,
    lead: diff[Math.min(diff.length - 1, Math.floor(k[0] / 60))] || 0,
    obj: (tl.mon || []).find((e) => e[0] >= k[0] - 5 && e[0] <= k[0] + 45 && BIG.includes(e[2]) && e[1] !== m.us),
  }));
  return { m, x, p: x.p, P, i, o, tl, diff, deaths, mins: m.mins || (m.dur || 0) / 60 || 1, ours, theirs };
}

// ---------- las debilidades que se buscan ----------
// test(C, base) devuelve null si no ocurre, o { t, text } con el momento más claro
const WEAK = [
  { id: 'deep', title: 'Morir en territorio enemigo', test: (C) => { const d = C.deaths.filter((q) => q.z === 'jungle_enemy' || q.z === 'base_enemy'); return d.length >= 2 ? { t: d[0].t, text: `${d.length} muertes en el lado rival (${d.slice(0, 3).map((q) => mmss(q.t)).join(', ')})` } : null; },
    fix: 'Antes de entrar en la jungla rival comprueba tres cosas: ¿sabes dónde está su jungla?, ¿hay visión en la salida?, ¿tienes escape? Si falta una, no entres. Objetivo: máximo 1 muerte en el lado rival por partida.' },
  { id: 'gift', title: 'Tu muerte les regala un objetivo', test: (C) => { const d = C.deaths.filter((q) => q.obj); return d.length ? { t: d[0].t, text: `muerte a los ${mmss(d[0].t)} y el rival toma ${MON[d[0].obj[2]]} a los ${mmss(d[0].obj[0])}` } : null; },
    fix: 'En los 90 segundos antes de un dragón, heraldo o barón rival tu vida es un recurso del equipo: no hagas el cambio arriesgado, no te alejes de tu equipo, vuelve a base si vas justo. Morir ahí cuesta más que cualquier otra muerte.' },
  { id: 'ahead', title: 'Morir cuando vais ganando', test: (C) => { const d = C.deaths.filter((q) => q.lead >= 2000 && q.t > 600); return d.length ? { t: d[0].t, text: `muerte a los ${mmss(d[0].t)} con ${Math.round(d[0].lead).toLocaleString('es-ES')} de oro de ventaja` } : null; },
    fix: 'Con ventaja el rival solo gana si cometes un error: juega por visión y objetivos, no por la kill. Con +2.000 de oro tu trabajo es no morir, no buscar más.' },
  { id: 'early', title: 'Muerte temprana', test: (C) => (C.deaths[0] && C.deaths[0].t < 240 ? { t: C.deaths[0].t, text: `primera muerte a los ${mmss(C.deaths[0].t)}` } : null),
    fix: 'Hasta el nivel 3 juega la línea sin pedir peleas: pide visión de rio al support/jungla y no te pases de la mitad sin saber dónde está el jungla.' },
  { id: 'solodie', title: 'Muertes sin nadie cerca', test: (C) => { const d = C.deaths.filter((q) => q.solo); return d.length >= 3 ? { t: d[0].t, text: `${d.length} muertes sin aliados cerca (${d.slice(0, 3).map((q) => mmss(q.t)).join(', ')})` } : null; },
    fix: 'Si tu equipo está en otra zona, no estás en una posición donde puedas ganar. Antes de moverte, mira dónde están los otros cuatro; si estás solo y sin visión, vuelve hacia ellos.' },
  { id: 'lane', title: 'Perder la línea', test: (C) => { if (C.o < 0 || C.p.pos === 'UTILITY' || C.tl.g.length <= 15) return null; const g = C.tl.g[15][C.i] - C.tl.g[15][C.o]; return g <= -700 ? { t: 900, text: `${Math.round(g).toLocaleString('es-ES')} de oro frente a ${champ(C.P[C.o].championId).name} al 15` } : null; },
    fix: 'Si pierdes línea no la regales: congela la oleada cerca de tu torre, pide ayuda del jungla antes del 8:00 y juega para escalar. Perder 700 de oro es normal; perder 1.500 es dejar de jugar el resto.' },
  { id: 'firstdie', title: 'Eres el primero en morir en las peleas', test: (C) => { const D = diag(C.m); if (!D.ok) return null; const f = D.fights.filter((q) => q.kills[0][2] === C.i + 1); return f.length >= 2 ? { t: f[0].t0, text: `primero en morir en ${f.length} peleas (${f.slice(0, 3).map((q) => mmss(q.t0)).join(', ')})` } : null; },
    fix: 'Si tu equipo entra y tú eres el primero en caer, tu posición es el problema, no la pelea: entra después del engage, no antes, y deja que otro gaste el control del rival.' },
  { id: 'vision', title: 'Poca visión', test: (C) => { const b = BENCH[C.p.pos]; if (!b || !b.vspm || C.mins < 18) return null; const v = C.p.vis / C.mins; return v / b.vspm <= 0.55 ? { t: 600, text: `${C.p.vis} de visión (${f1(v, 1)}/min)${C.p.cwards ? '' : ', ningún control ward'}` } : null; },
    fix: 'Compra un control ward en cada vuelta a base y colócalo en una entrada de jungla, no en tu línea. Un ward en una zona donde el rival pasa vale más que cinco en tu torre.' },
  { id: 'antiheal', title: 'No comprar anti-curación contra curas', test: (C) => {
    if (C.p.pos === 'UTILITY' || C.mins < 20 || (C.p.items || []).length < 4) return null;
    const heal = C.theirs.map((k) => champ(C.P[k].championId)).filter((c) => HEALERS.includes(c.id));
    if (heal.length < 2) return null;
    if ((C.p.items || []).some((id) => ANTIHEAL.includes(id))) return null;
    return { t: 1200, text: `el rival llevaba ${heal.map((c) => c.name).join(' y ')} y no compraste heridas graves` };
  }, fix: 'Con dos o más campeones que curan o ponen escudo, compra el objeto de heridas graves en la primera vuelta tras tener el núcleo (Recordatorio mortal, Llamada del verdugo, Morellonomicón…). Sin él, la mitad de tu daño se cura.' },
];

// ---------- cálculo ----------
function weaknesses(pi) {
  const ordered = S.T.games.filter((m) => m.members.some((x) => x.pi === pi)).map((m) => ctxOf(m, pi)).filter(Boolean).sort((a, b) => (b.m.start || 0) - (a.m.start || 0)); // más recientes primero
  const rows = [];
  for (const W of WEAK) {
    const hit = [], none = [];
    for (const c of ordered) { const r = W.test(c); (r ? hit : none).push({ c, r }); }
    const na = hit.length + none.length;
    if (hit.length < 5 || none.length < 5) { rows.push({ W, n: na, hit: hit.length, skip: true }); continue; }
    const w1 = hit.filter((q) => q.c.m.win).length, w0 = none.filter((q) => q.c.m.win).length, p1 = w1 / hit.length, p0 = w0 / none.length;
    const se = Math.sqrt((p1 * (1 - p1)) / hit.length + (p0 * (1 - p0)) / none.length);
    const gap = p0 - p1, cost = hit.length * Math.max(0, gap - 0.5 * se); // partidas «de más» perdidas, descontando la incertidumbre
    const recent = ordered.slice(0, 10), rHit = recent.filter((c) => W.test(c)).length, before = ordered.slice(10), bHit = before.filter((c) => W.test(c)).length;
    rows.push({ W, n: na, hit: hit.length, wr1: p1, wr0: p0, gap, cost, z: zTest(w1, hit.length, w0, none.length), ex: hit.slice(0, 3), rHit, rN: recent.length, bRate: before.length >= 8 ? bHit / before.length : null });
  }
  return { rows, n: ordered.length, ordered };
}

// campeón a campeón: ¿pierdes por lo mismo en todos o solo en algunos?
function byChampion(ordered, pi) {
  const by = new Map();
  for (const c of ordered) { const k = c.p.championId, o = by.get(k) || { k, g: 0, w: 0, d: 0, cs: 0, vis: 0 }; o.g++; if (c.m.win) o.w++; o.d += c.p.d; o.cs += c.p.cs / c.mins; o.vis += c.p.vis / c.mins; by.set(k, o); }
  const all = ordered.length, avg = { d: ordered.reduce((s, c) => s + c.p.d, 0) / all, cs: ordered.reduce((s, c) => s + c.p.cs / c.mins, 0) / all };
  return { list: [...by.values()].filter((o) => o.g >= 6).sort((a, b) => b.g - a.g).slice(0, 6).map((o) => ({ ...o, wr: o.w / o.g, d: o.d / o.g, cs: o.cs / o.g })), avg };
}

// las tres debilidades que más cuestan, para las «misiones» del Inicio
export function topWeaknesses(pi) {
  const R = weaknesses(pi);
  if (R.n < 12) return [];
  return R.rows.filter((r) => !r.skip && r.cost > 0.5).sort((a, b) => b.cost - a.cost).slice(0, 3).map((r) => ({ title: r.W.title, rate: r.hit / r.n, wr: r.wr1 }));
}

// ---------- HTML ----------
export function macroCoachHtml() {
  const pi = Math.max(0, Math.min(S.profiles.length - 1, S.mcPlayer != null ? S.mcPlayer : S.player || 0));
  const sel = `<div class="seg wrap">${S.profiles.map((p, k) => `<button class="${k === pi ? 'on' : ''}" data-mcp="${k}">${esc(pname(k))}</button>`).join('')}</div>`;
  const R = weaknesses(pi);
  const head = (b) => `<section class="panel mc"><header><h3>Coach de macro · ${esc(pname(pi))}</h3><span>Lo que de verdad te cuesta partidas</span></header>${sel}${b}</section>`;
  if (R.n < 12) return head(`<div class="empty sm">Hacen falta al menos 12 partidas con línea de tiempo de ${esc(pname(pi))} (hay ${R.n}). Se completan tras la sincronización.</div>`);
  const ranked = R.rows.filter((r) => !r.skip && r.cost > 0.5).sort((a, b) => b.cost - a.cost).slice(0, 3);
  const cards = ranked.map((r, k) => {
    const sure = Math.abs(r.z) >= 1.64;
    const trend = r.bRate == null ? '' : r.rHit / r.rN < r.bRate - 0.1 ? `<span class="chip2 good">mejorando: ${r.rHit} de las últimas ${r.rN} partidas</span>` : r.rHit / r.rN > r.bRate + 0.1 ? `<span class="chip2 bad">empeorando: ${r.rHit} de las últimas ${r.rN} partidas</span>` : `<span class="chip2 mute">estable: ${r.rHit} de las últimas ${r.rN}</span>`;
    const ex = r.ex.map((q) => `<li><span class="cl">${cimg(q.c.p.championId, 'xs')}</span> <b style="color:${q.c.m.win ? 'var(--win)' : 'var(--loss)'}">${q.c.m.win ? 'Victoria' : 'Derrota'}</b> · ${esc(champ(q.c.p.championId).name)} · ${esc(q.r.text)} ${watchBtn(q.c.m.id, q.r.t, '▶ vídeo')}</li>`).join('');
    return `<article class="mc-c"><span class="cl-hex mc-n"><span>${['I', 'II', 'III'][k]}</span></span><div class="mc-b">
      <h4>${esc(r.W.title)}</h4>
      <p>Te pasa en <b>${r.hit} de ${r.n}</b> partidas (${pct(r.hit / r.n)}) · unas <b>${Math.max(1, Math.round(r.cost))} derrotas</b> asociadas ${sure ? '' : '<span class="chip2 warn">indicio, muestra corta</span>'} ${trend}</p>
      <p class="mc-fix"><b>Qué hacer</b>${esc(r.W.fix)}</p>
      <ul class="mc-ex">${ex}</ul></div>
      <div class="mc-g">${gem('Cuando pasa', r.wr1, r.hit)}<em>VS</em>${gem('Cuando no', r.wr0, r.n - r.hit)}</div></article>`;
  }).join('');
  const none = !ranked.length ? '<div class="empty sm">Ningún error repetido tiene un efecto claro en tus resultados con las partidas actuales. Es buena señal: probablemente pierdes por otras cosas (composición, línea) que no se ven en la línea de tiempo.</div>' : '';
  const strong = R.rows.filter((r) => !r.skip && r.gap <= -0.05 && r.hit >= 8).sort((a, b) => a.gap - b.gap)[0];
  const skipped = R.rows.filter((r) => r.skip).length;
  // por campeón
  const bc = byChampion(R.ordered, pi);
  const bcT = bc.list.length ? `<table class="tbl dense"><thead><tr><th>Campeón</th><th>Partidas</th><th>Win rate</th><th>Muertes/partida</th><th>CS/min</th></tr></thead><tbody>${bc.list.map((o) => `<tr><td class="ch">${cimg(o.k, 'xs')}<b>${esc(champ(o.k).name)}</b></td><td>${o.g}</td><td><b style="color:${o.wr >= 0.5 ? 'var(--win)' : 'var(--loss)'}">${pct(o.wr)}</b></td><td><span class="${o.d > bc.avg.d + 1 ? 'dn' : o.d < bc.avg.d - 1 ? 'up' : ''}">${f1(o.d, 1)}</span> <small class="sub">media ${f1(bc.avg.d, 1)}</small></td><td><span class="${o.cs > bc.avg.cs + 0.7 ? 'up' : o.cs < bc.avg.cs - 0.7 ? 'dn' : ''}">${f1(o.cs, 1)}</span> <small class="sub">media ${f1(bc.avg.cs, 1)}</small></td></tr>`).join('')}</tbody></table>` : '';
  return head(`<div class="mc-cards">${cards}${none}</div>
    ${strong ? `<p class="hint"><b>Lo que haces bien:</b> «${esc(strong.W.title.toLowerCase())}» no te pasa casi nunca o te va mejor cuando pasa; no lo toques.</p>` : ''}
    ${bcT ? `<h4 class="sub-h" style="margin-top:14px">Por campeón: ¿la debilidad es tuya o del campeón?</h4>${bcT}` : ''}
    <p class="hint">Se buscan ${WEAK.length} errores en ${R.n} partidas con línea de tiempo y se ordenan por las derrotas asociadas (partidas × diferencia de win rate, descontando la incertidumbre). Es correlación, no causa: perder también te hace morir más, así que lee los ejemplos antes de fiarte del número.${skipped ? ` ${skipped} no se evalúan aún por tener menos de 5 casos o 5 partidas sin él.` : ''}</p>`);
}

// ---------- ¿te sirve el consejo del draft? ----------
// Cada champ select real anota qué sugería la app y qué elegiste; aquí se une con el resultado de esa partida
export function sugTrackHtml() {
  const log = S.sugLog || [];
  const rows = log.map((e) => {
    const m = S.matches.find((q) => q.start && q.start >= e.ts - 600000 && q.start <= e.ts + 5400000 && q.members.some((x) => x.pi === e.pi && x.p.championId === e.picked));
    return { ...e, m, win: m ? m.win : null, followed: e.rank >= 0 && e.rank < 3 };
  }).sort((a, b) => b.ts - a.ts);
  const done = rows.filter((r) => r.win != null), pend = rows.length - done.length;
  const grp = (f) => { const g = done.filter(f); return { n: g.length, w: g.filter((r) => r.win).length }; };
  const A = grp((r) => r.followed), B = grp((r) => !r.followed);
  const cell = (g) => (g.n ? `<b style="color:${g.w / g.n >= 0.5 ? 'var(--win)' : 'var(--loss)'}">${pct(g.w / g.n)}</b> <small class="sub">${g.n} partidas</small>` : '<span class="dim">–</span>');
  const list = rows.slice(0, 8).map((r) => `<tr><td>${esc(pname(r.pi))}</td><td class="ch">${cimg(r.picked, 'xs')}<b>${esc(champ(r.picked).name)}</b></td><td>${r.top.slice(0, 3).map((id) => cimg(id, 'xs')).join(' ')}</td><td>${r.rank >= 0 ? '#' + (r.rank + 1) : '<span class="dim">fuera del top 5</span>'}</td><td>${r.win == null ? '<span class="dim">sin partida aún</span>' : `<b style="color:${r.win ? 'var(--win)' : 'var(--loss)'}">${r.win ? 'Victoria' : 'Derrota'}</b>`}</td></tr>`).join('');
  const enough = A.n >= 10 && B.n >= 10;
  const verdict = enough ? `<p class="hint"><b>Lectura:</b> ${A.w / A.n - B.w / B.n >= 0.08 ? 'cuando sigues las tres primeras sugerencias ganas claramente más.' : A.w / A.n - B.w / B.n <= -0.08 ? 'cuando las ignoras te va mejor: el consejo no está aportando.' : 'no hay diferencia clara entre seguirlas o no.'}</p>` : `<p class="hint">Faltan datos: hacen falta al menos 10 partidas siguiendo el consejo y 10 sin seguirlo (${A.n} y ${B.n} ahora).${pend ? ` ${pend} champ select${pend > 1 ? 's' : ''} esperan su partida.` : ''}</p>`;
  return `<section class="panel"><header><h3>¿Te sirve el consejo del draft?</h3><span>Mide a la propia app</span></header>
    ${rows.length ? `<div class="tiles2"><div class="tile"><small>Sigues una de las 3 primeras</small>${cell(A)}</div><div class="tile"><small>Eliges otra cosa</small>${cell(B)}</div></div>${verdict}<table class="tbl dense"><thead><tr><th>Jugador</th><th>Elegiste</th><th>Te sugería</th><th>Puesto</th><th>Resultado</th></tr></thead><tbody>${list}</tbody></table>`
      : '<div class="empty sm">Todavía no hay datos. Con el champ select en vivo activado, la app anota qué te sugería antes de cada pick y qué elegiste, y lo cruza con el resultado de la partida.</div>'}
    <p class="hint">Quien sigue el consejo suele ser quien tiene más claro el draft, así que esto no prueba que el consejo cause la victoria; sí enseña si merece la pena fiarse de él.</p></section>`;
}
