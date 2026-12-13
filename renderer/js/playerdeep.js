// Análisis profundo de un jugador: conclusiones, victorias vs derrotas, fases, matchups, KPIs de rol y pool.
import { S, ROLE_NAME, esc, pct, f1, champ, cimg, sampleBadge, tipAttr } from './core.js';
import { BENCH } from './analytics.js';
import { laneDiff, mean, median, stdev } from './facts.js';
import { playerDrivers } from './drivers.js';
import { wrColor } from './charts.js';
import { playerHabits } from './diagnosis.js';

const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;
const sgn = (v, d = 0) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d);
const gold = (v) => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)).toLocaleString('es-ES');

function items(pi) {
  return S.T.players[pi].list.map(({ m, p }) => ({ m, p, x: m.members.find((y) => y.pi === pi) })).filter((q) => q.x);
}

// ---------- victorias vs derrotas ----------
const WL = [
  ['KDA', (q) => (q.p.k + q.p.a) / Math.max(1, q.p.d), (v) => f1(v, 2), 'up'],
  ['Muertes', (q) => q.p.d, (v) => f1(v), 'down'],
  ['Kills', (q) => q.p.k, (v) => f1(v), 'up'],
  ['Asistencias', (q) => q.p.a, (v) => f1(v), 'up'],
  ['CS por minuto', (q) => q.p.cs / q.m.mins, (v) => f1(v), 'up'],
  ['Visión por minuto', (q) => q.p.vis / q.m.mins, (v) => f1(v, 2), 'up'],
  ['Participación en kills', (q) => q.p.kp, (v) => pct(v), 'up'],
  ['Cuota de daño', (q) => q.p.dsh, (v) => pct(v), 'up'],
  ['Daño por minuto', (q) => q.p.dmg / q.m.mins, (v) => Math.round(v), 'up'],
  ['Oro @15 frente al rival', (q) => laneDiff(q.m, q.x, 15), (v) => gold(v), 'up'],
  ['Muertes antes del min 10', (q) => (q.m.tl ? q.m.tl.kills.filter((k) => k[2] === q.m.participants.indexOf(q.p) + 1 && k[0] < 600).length : null), (v) => f1(v), 'down'],
];
function winLoss(pi) {
  const it = items(pi);
  const rows = WL.map(([label, fn, fmt, dir]) => {
    const w = it.filter((q) => q.p.win).map(fn).filter((v) => v != null && !Number.isNaN(v)), l = it.filter((q) => !q.p.win).map(fn).filter((v) => v != null && !Number.isNaN(v));
    if (w.length < 5 || l.length < 5) return null;
    const mw = mean(w), ml = mean(l), sd = Math.sqrt(((stdev(w) ** 2) * (w.length - 1) + (stdev(l) ** 2) * (l.length - 1)) / (w.length + l.length - 2)) || 1;
    return { label, mw, ml, d: (mw - ml) / sd, fmt, dir };
  }).filter(Boolean);
  rows.sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  return rows;
}
function winLossHtml(rows) {
  if (!rows.length) return '<div class="empty">Hacen falta al menos 5 victorias y 5 derrotas.</div>';
  const mx = Math.max(...rows.map((r) => Math.abs(r.d)));
  return `<table class="tbl dense"><thead><tr><th>Métrica</th><th>En victorias</th><th>En derrotas</th><th>Cuánto cambia</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${r.label}${i < 2 ? ' <span class="chip2 ok">decisivo</span>' : ''}</td><td><b style="color:var(--win)">${r.fmt(r.mw)}</b></td><td><b style="color:var(--loss)">${r.fmt(r.ml)}</b></td><td><div class="bar" style="height:6px;min-width:90px"><i style="width:${(Math.abs(r.d) / mx) * 100}%;background:var(--brand)"></i></div></td></tr>`).join('')}</tbody></table>
    <p class="hint">«Cuánto cambia» es el tamaño del efecto (diferencia entre victorias y derrotas en desviaciones típicas). Las dos primeras son lo que más separa tus buenas partidas de las malas.</p>`;
}

// ---------- fases ----------
function phases(pi) {
  const it = items(pi), out = [];
  for (const k of [10, 15, 20, 25]) {
    const v = it.map((q) => ({ d: laneDiff(q.m, q.x, k), win: q.p.win })).filter((q) => q.d != null);
    if (v.length < 6) continue;
    const w = v.filter((q) => q.win).map((q) => q.d), l = v.filter((q) => !q.win).map((q) => q.d);
    out.push({ k, n: v.length, mean: mean(v.map((q) => q.d)), ahead: v.filter((q) => q.d > 300).length / v.length, wins: w.length ? mean(w) : NaN, losses: l.length ? mean(l) : NaN });
  }
  return out;
}
function phasesHtml(ph) {
  if (!ph.length) return '<div class="empty">Hacen falta partidas con línea temporal y rival directo en la misma línea.</div>';
  const mx = Math.max(500, ...ph.map((p) => Math.abs(p.mean)));
  return `<table class="tbl dense"><thead><tr><th>Minuto</th><th>Oro vs rival (media)</th><th></th><th>Por delante</th><th>En victorias</th><th>En derrotas</th></tr></thead><tbody>${ph.map((p) => `<tr><td>${p.k}'</td><td><b style="color:${p.mean >= 100 ? 'var(--win)' : p.mean <= -100 ? 'var(--loss)' : 'var(--text)'}">${gold(p.mean)}</b></td>
    <td><div class="bar" style="height:6px;min-width:80px"><i style="width:${Math.min(100, (Math.abs(p.mean) / mx) * 100)}%;background:${p.mean >= 0 ? 'var(--win)' : 'var(--loss)'}"></i></div></td><td>${pct(p.ahead)}</td><td>${Number.isNaN(p.wins) ? '–' : gold(p.wins)}</td><td>${Number.isNaN(p.losses) ? '–' : gold(p.losses)}</td></tr>`).join('')}</tbody></table>`;
}

// ---------- matchups de línea ----------
function matchups(pi) {
  const by = new Map();
  for (const q of items(pi)) {
    if (!q.x.opp) continue;
    const id = q.x.opp.championId, e = by.get(id) || { id, g: 0, w: 0, gd: [], k: [], mine: new Map() };
    e.g++; if (q.p.win) e.w++;
    const g15 = laneDiff(q.m, q.x, 15); if (g15 != null) e.gd.push(g15);
    e.k.push((q.p.k + q.p.a) / Math.max(1, q.p.d));
    e.mine.set(q.p.championId, (e.mine.get(q.p.championId) || 0) + 1);
    by.set(id, e);
  }
  return [...by.values()].filter((e) => e.g >= 2).map((e) => ({ ...e, wr: e.w / e.g, gdm: e.gd.length ? mean(e.gd) : NaN, kda: mean(e.k), sm: (e.w + 2) / (e.g + 4) }));
}
function matchupsHtml(list) {
  if (!list.length) return '<div class="empty">Aún no hay rivales de línea repetidos (mínimo 2 partidas contra el mismo campeón).</div>';
  const row = (e) => `<div class="hrow">${cimg(e.id, 'sm')}<span>${esc(champ(e.id).name)}</span><b style="color:${wrColor(e.wr)}">${pct(e.wr)}</b>${sampleBadge(e.w, e.g)}<em>${e.g}</em><small class="mu-g" style="color:${Number.isNaN(e.gdm) ? 'var(--mut)' : e.gdm >= 0 ? 'var(--win)' : 'var(--loss)'}">${Number.isNaN(e.gdm) ? '' : gold(e.gdm) + ' @15'}</small></div>`;
  const best = [...list].sort((a, b) => b.sm - a.sm).slice(0, 4), worst = [...list].sort((a, b) => a.sm - b.sm).slice(0, 4);
  return `<div class="grid g2"><div><h4 class="sub-h">Rivales que mejor se te dan</h4>${best.map(row).join('')}</div><div><h4 class="sub-h">Rivales que peor se te dan</h4>${worst.map(row).join('')}</div></div>`;
}

// ---------- KPIs de rol ----------
function roleKpis(pi) {
  const role = S.profiles[pi].role, B = BENCH[role], it = items(pi);
  if (!it.length) return [];
  const mm = (fn) => mean(it.map(fn).filter((v) => v != null && !Number.isNaN(v)));
  const K = {
    TOP: [['Kills en solitario por partida', mm((q) => q.p.solo), (v) => f1(v, 2), null], ['Daño a objetivos por minuto', mm((q) => q.p.obj / q.m.mins), (v) => Math.round(v), null], ['Oro @15 vs rival', mm((q) => laneDiff(q.m, q.x, 15)), gold, 0], ['Cuota de daño', mm((q) => q.p.dsh), pct, B.dsh], ['CS por minuto', mm((q) => q.p.cs / q.m.mins), (v) => f1(v), B.csm]],
    JUNGLE: [['Participación en kills', mm((q) => q.p.kp), pct, B.kp], ['Daño a objetivos por minuto', mm((q) => q.p.obj / q.m.mins), (v) => Math.round(v), null], ['Wards colocadas por minuto', mm((q) => q.p.wards / q.m.mins), (v) => f1(v, 2), null], ['CS por minuto (incluye selva)', mm((q) => q.p.cs / q.m.mins), (v) => f1(v), B.csm], ['Visión por minuto', mm((q) => q.p.vis / q.m.mins), (v) => f1(v, 2), B.vspm]],
    MIDDLE: [['Kills en solitario por partida', mm((q) => q.p.solo), (v) => f1(v, 2), null], ['Participación en kills', mm((q) => q.p.kp), pct, B.kp], ['Cuota de daño', mm((q) => q.p.dsh), pct, B.dsh], ['CS por minuto', mm((q) => q.p.cs / q.m.mins), (v) => f1(v), B.csm], ['Oro @15 vs rival', mm((q) => laneDiff(q.m, q.x, 15)), gold, 0]],
    BOTTOM: [['Cuota de daño', mm((q) => q.p.dsh), pct, B.dsh], ['CS por minuto', mm((q) => q.p.cs / q.m.mins), (v) => f1(v), B.csm], ['Daño por minuto', mm((q) => q.p.dmg / q.m.mins), (v) => Math.round(v), null], ['Muertes por partida', mm((q) => q.p.d), (v) => f1(v), null], ['Oro @15 vs rival', mm((q) => laneDiff(q.m, q.x, 15)), gold, 0]],
    UTILITY: [['Visión por minuto', mm((q) => q.p.vis / q.m.mins), (v) => f1(v, 2), B.vspm], ['Wards colocadas por minuto', mm((q) => q.p.wards / q.m.mins), (v) => f1(v, 2), null], ['Control wards por partida', mm((q) => q.p.cwards), (v) => f1(v), null], ['Participación en kills', mm((q) => q.p.kp), pct, B.kp], ['Curas y escudos por minuto', mm((q) => q.p.heal / q.m.mins), (v) => Math.round(v), null], ['Tiempo de control (CC) por partida', mm((q) => q.p.cc), (v) => f1(v, 0) + ' s', null]],
  };
  return K[role] || [];
}
function roleKpisHtml(rows) {
  if (!rows.length) return '<div class="empty">Sin datos.</div>';
  return `<table class="tbl dense"><thead><tr><th>KPI de tu rol</th><th>Tu valor</th><th>Referencia</th><th>Valoración</th></tr></thead><tbody>${rows.map(([l, v, fmt, ref]) => {
    const has = ref != null && !Number.isNaN(v), r = has ? v / (ref || 1) : null;
    const goldRef = ref === 0;
    const st = goldRef ? (v >= 150 ? ['good', 'Gana la línea'] : v <= -150 ? ['bad', 'Pierde la línea'] : ['mute', 'Igualada']) : has ? (r >= 1.1 ? ['good', 'Por encima'] : r <= 0.85 ? ['bad', 'Por debajo'] : ['ok', 'En rango']) : ['mute', '—'];
    return `<tr><td>${l}</td><td><b>${Number.isNaN(v) ? '–' : fmt(v)}</b></td><td>${has && !goldRef ? fmt(ref) : goldRef ? '0' : '—'}</td><td><span class="chip2 ${st[0]}">${st[1]}</span></td></tr>`;
  }).join('')}</tbody></table><p class="hint">Referencias orientativas por rol; sirven para detectar desequilibrios, no como objetivo absoluto.</p>`;
}

// ---------- pool de campeones ----------
function pool(pi) {
  const champs = S.T.players[pi].champs.filter((c) => c.g >= 3);
  const tot = S.T.players[pi].champs.reduce((s, c) => s + c.g, 0) || 1;
  const top = [...S.T.players[pi].champs].sort((a, b) => b.g - a.g);
  const t1 = top[0] ? top[0].g / tot : 0, t3 = top.slice(0, 3).reduce((s, c) => s + c.g, 0) / tot;
  const hhi = S.T.players[pi].champs.reduce((s, c) => s + (c.g / tot) ** 2, 0);
  const w3 = top.slice(0, 3).reduce((a, c) => ({ g: a.g + c.g, w: a.w + c.w }), { g: 0, w: 0 }), wr = top.slice(3).reduce((a, c) => ({ g: a.g + c.g, w: a.w + c.w }), { g: 0, w: 0 });
  return { size: champs.length, t1, t3, hhi, top3wr: w3.g ? w3.w / w3.g : NaN, restwr: wr.g ? wr.w / wr.g : NaN, nTop3: w3.g, nRest: wr.g, tot };
}
function poolHtml(P) {
  let verdict = 'Pool equilibrado.';
  if (P.size >= 8 && P.t3 < 0.5) verdict = `Pool muy disperso (${P.size} campeones con 3+ partidas): ningún pick domina y cuesta ganar maestría.`;
  else if (P.t1 > 0.45) verdict = 'Casi un one-trick: dominas un campeón, pero te expones a bans y a draft rival.';
  else if (P.size <= 2) verdict = 'Pool muy corto: tener 3 picks sólidos te da flexibilidad en el draft.';
  const diff = !Number.isNaN(P.top3wr) && !Number.isNaN(P.restwr) ? P.top3wr - P.restwr : NaN;
  return `<div class="tiles2"><div class="tile"><small>Campeones con 3+ partidas</small><b>${P.size}</b></div><div class="tile"><small>Cuota del más jugado</small><b>${pct(P.t1)}</b></div><div class="tile"><small>Cuota de tus 3 mejores</small><b>${pct(P.t3)}</b></div><div class="tile"><small>Índice de concentración</small><b>${f1(P.hhi * 100, 0)}</b></div></div>
    <p class="hint"><b>${verdict}</b>${!Number.isNaN(diff) ? ` Con tus 3 más jugados ganas ${pct(P.top3wr)} (${P.nTop3}) y con el resto ${pct(P.restwr)} (${P.nRest}): ${diff >= 0.05 ? 'especialízate, tus picks de confianza rinden más.' : diff <= -0.05 ? 'tus picks "raros" rinden mejor: revisa si repites picks por costumbre.' : 'no hay diferencia clara, así que la elección importa menos que la ejecución.'}` : ''}</p>`;
}

// ---------- hábitos que se repiten (a partir del diagnóstico de cada partida) ----------
function habitsHtml(pi) {
  const H = playerHabits(items(pi).map((q) => ({ m: q.m, x: q.x })));
  if (H.games < 6) return '<div class="empty">Hacen falta al menos 6 partidas con línea temporal para detectar hábitos.</div>';
  if (!H.habits.length) return `<div class="empty">En ${H.games} partidas no hay ningún hábito que aparezca claramente más en tus derrotas que en tus victorias.${H.all.length ? ` Lo que más repites (${esc(H.all[0].title.toLowerCase())}) no te pasa claramente más cuando pierdes: no es lo que decide tus partidas.` : ''}</div>`;
  const rows = H.habits.map((h, k) => {
    const tr = Math.abs(h.trend) < 0.1 ? ['→', 'estable', 'var(--text)'] : h.trend < 0 ? ['↓', 'mejora', 'var(--win)'] : ['↑', 'empeora', 'var(--loss)'];
    return `<div class="hb"><div class="hb-h"><span class="hb-n">${k + 1}</span><b>${esc(h.title)}</b><span class="hb-f">${h.n} de ${h.g} partidas (${pct(h.freq)})</span></div>
      <div class="hb-m"><span>Te pasa en el <b style="color:var(--loss)">${pct(h.inL)}</b> de tus derrotas y en el <b style="color:var(--win)">${pct(h.inW)}</b> de tus victorias</span><span style="color:${tr[2]}">${tr[0]} ${tr[1]}: ${pct(h.old)} → ${pct(h.rec)} (mitad antigua → reciente)</span></div>
      <p class="hb-a"><b>Regla:</b> ${esc(h.action)}</p></div>`;
  }).join('');
  return `<div class="hbs">${rows}</div><p class="hint">Solo salen hábitos que aparecen al menos 15 puntos más en tus derrotas que en tus victorias, sin contar errores cometidos con la partida ya perdida (1.500 de oro abajo). Aun así es una coincidencia, no una prueba: úsalo para saber qué vigilar.</p>`;
}

// ---------- conclusiones ----------
export function playerConclusions(pi) {
  const name = S.profiles[pi].gameName, out = [];
  const D = playerDrivers(pi).filter((d) => !d.csq), top = D[0]; // el KDA es en parte consecuencia de ganar
  if (top && Math.abs(top.z) >= 1.28) out.push({ k: top.delta > 0 ? 'good' : 'warn', t: `Tu variable más decisiva es <b>${top.label.toLowerCase()}</b>: cuando es buena (${top.dir === 'down' ? '≤' : '≥'} ${top.id === 'kp' || top.id === 'dsh' ? pct(top.med) : f1(top.med, 1)}) ganas <b>${pct(top.wr1)}</b> y cuando no, <b>${pct(top.wr0)}</b> (${top.delta >= 0 ? '+' : '−'}${Math.abs(Math.round(top.delta * 100))} pp).` });
  else if (D.length) out.push({ k: 'tip', t: 'Ninguna de tus métricas individuales separa claramente victorias y derrotas con la muestra actual: tus resultados dependen más del equipo y del draft que de un solo hábito tuyo.' });
  const wl = winLoss(pi);
  if (wl[0]) out.push({ k: 'tip', t: `Lo que más cambia entre tus victorias y derrotas es <b>${wl[0].label.toLowerCase()}</b>: ${wl[0].fmt(wl[0].mw)} al ganar frente a ${wl[0].fmt(wl[0].ml)} al perder.` });
  const ph = phases(pi);
  if (ph.length >= 3) {
    const a = ph.find((p) => p.k === 15), b = ph.find((p) => p.k === 25);
    if (a && b) out.push({ k: b.mean < a.mean - 400 ? 'warn' : b.mean > a.mean + 400 ? 'good' : 'tip', t: b.mean < a.mean - 400 ? `Pierdes ventaja de línea según avanza la partida: de <b>${gold(a.mean)}</b> a los 15 min a <b>${gold(b.mean)}</b> a los 25. Trabaja el paso del early al midgame (priorizar objetivos y no solo CS).` : b.mean > a.mean + 400 ? `Escalas bien: tu ventaja sube de <b>${gold(a.mean)}</b> a los 15 min a <b>${gold(b.mean)}</b> a los 25.` : `Tu diferencia de oro con el rival es estable entre el minuto 15 (${gold(a.mean)}) y el 25 (${gold(b.mean)}).` });
  }
  const mu = matchups(pi);
  if (mu.length >= 4) { const w = [...mu].sort((a, b) => a.sm - b.sm)[0], g = [...mu].sort((a, b) => b.sm - a.sm)[0]; out.push({ k: 'tip', t: `Tu matchup más duro: <b>${esc(champ(w.id).name)}</b> (${pct(w.wr)} en ${w.g}); el que mejor se te da: <b>${esc(champ(g.id).name)}</b> (${pct(g.wr)} en ${g.g}).` }); }
  const kd = items(pi).map((q) => (q.p.k + q.p.a) / Math.max(1, q.p.d)), sd = stdev(kd), mu2 = mean(kd);
  if (kd.length >= 12 && sd / mu2 > 0.8) out.push({ k: 'warn', t: `Eres un jugador <b>irregular</b>: tu KDA varía mucho de una partida a otra (${f1(mu2, 1)} de media, ±${f1(sd, 1)}). La consistencia (no morir de más) suele valer más que los picos.` });
  else if (kd.length >= 12) out.push({ k: 'good', t: `Rendimiento <b>consistente</b>: tu KDA es estable partida a partida (${f1(mu2, 1)}, ±${f1(sd, 1)}).` });
  const P = pool(pi);
  if (P.tot >= 15) out.push({ k: P.size >= 8 && P.t3 < 0.5 ? 'warn' : 'tip', t: P.size >= 8 && P.t3 < 0.5 ? `Tu pool es muy amplio (${P.size} campeones con 3+ partidas) y ninguno domina: reducir a 3-4 picks acelera la mejora.` : `Pool de ${P.size} campeones con 3+ partidas; tus 3 más jugados suponen el ${pct(P.t3)} de tus partidas.` });
  void name;
  return out;
}

export function playerDeepHtml(pi) {
  const it = items(pi);
  if (it.length < 5) return panel('Análisis profundo', '', '<div class="empty">Hacen falta al menos 5 partidas en su línea para el análisis profundo.</div>');
  const con = playerConclusions(pi);
  const D = playerDrivers(pi);
  const drv = D.length ? `<table class="tbl dense"><thead><tr><th>Variable (mitad buena vs mala)</th><th>Ganas con la buena</th><th>Con la mala</th><th>Diferencia</th><th>Evidencia</th></tr></thead><tbody>${D.map((d) => `<tr><td>${d.label}${d.csq ? ' <span class="chip2 mute" title="Es en parte consecuencia de ganar, no solo causa">resultado</span>' : ''}<small class="sub">umbral: ${d.dir === 'down' ? '≤' : '≥'} ${d.id === 'kp' || d.id === 'dsh' ? pct(d.med) : d.id === 'gd15' ? gold(d.med) : f1(d.med, 1)}</small></td><td><b style="color:${wrColor(d.wr1)}">${pct(d.wr1)}</b><small class="sub">${d.n1} part.</small></td><td><b style="color:${wrColor(d.wr0)}">${pct(d.wr0)}</b><small class="sub">${d.n0} part.</small></td><td class="${d.delta >= 0 ? 'up' : 'dn'}">${d.delta >= 0 ? '+' : '−'}${Math.abs(Math.round(d.delta * 100))} pp</td><td><span class="chip2 ${Math.abs(d.z) >= 1.96 ? 'good' : Math.abs(d.z) >= 1.28 ? 'warn' : 'mute'}">${Math.abs(d.z) >= 1.96 ? 'clara' : Math.abs(d.z) >= 1.28 ? 'indicio' : 'débil'}</span></td></tr>`).join('')}</tbody></table><p class="hint">Para cada métrica se divide tu historial en la mitad en que la hiciste mejor y la mitad en que la hiciste peor, y se compara el resultado de la partida.</p>` : '<div class="empty">Hacen falta al menos 16 partidas para este análisis.</div>';
  const concl = con.length ? `<div class="insights">${con.map((c) => `<div class="ins ${c.k}"><div class="ins-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg></div><div><p style="margin:0">${c.t}</p></div></div>`).join('')}</div>` : '<div class="empty">Sin conclusiones todavía.</div>';
  return `${panel('Conclusiones sobre ' + esc(S.profiles[pi].gameName), 'Generadas a partir de todas sus partidas', concl)}
    ${panel('Hábitos que se repiten', 'Detectados en el diagnóstico de cada partida', habitsHtml(pi))}
    <div class="grid g2">${panel('Qué te hace ganar', 'Variables decisivas', drv)}${panel('Victorias vs derrotas', 'Qué cambia cuando ganas', winLossHtml(winLoss(pi)))}</div>
    <div class="grid g2">${panel('Rendimiento por fases', 'Oro frente a tu rival directo', phasesHtml(phases(pi)))}${panel('KPIs de tu rol (' + ROLE_NAME[S.profiles[pi].role] + ')', 'Comparados con la referencia', roleKpisHtml(roleKpis(pi)))}</div>
    <div class="grid g2">${panel('Matchups de línea', 'Contra quién rindes mejor y peor', matchupsHtml(matchups(pi)))}${panel('Análisis del pool', 'Amplitud y concentración', poolHtml(pool(pi)))}</div>`;
}
export { median, tipAttr };
