// Noches de juego y evolución de LP (pestaña «Noches y LP») y el mapa de sinergias entre los cinco (pestaña «Sinergias»)
import { S, ROLE_NAME, esc, pct, f1, pimg, pname, rankOf, rankLabel } from './core.js';
import { queueOk } from './analytics.js';
import { wrColor } from './charts.js';
import { gems, lpChart } from './gfx.js';
import { nights, slotGrid, slotExtremes, byGameNumber, byNightLength, stopAdvice, BLOCKS, DAYS, pairMatrix, partners, lpSeries, lpPace, lpName, lpDivision } from './groupstats.js';

S.grp = S.grp || { lp: 0 };
const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;
const empty = (t) => `<div class="empty">${t}</div>`;
const dpp = (d) => `${d >= 0 ? '+' : '−'}${Math.abs(Math.round(d * 100))} pp`;
const tint = (wr, g) => (g ? `background:color-mix(in srgb,${wr >= 0.5 ? 'var(--win)' : 'var(--loss)'} ${Math.round(Math.min(1, Math.abs(wr - 0.5) / 0.25) * 55 + 8)}%,transparent)` : '');
const dateTxt = (t) => new Date(t).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
const timeTxt = (t) => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

// ---------- 1. noches ----------
function nightsPanel() {
  const ms = S.matches.filter(queueOk), ns = nights(ms);
  if (ns.length < 4) return panel('Noches de juego', 'Cuándo y cuánto jugáis', empty('Hacen falta al menos 4 noches de juego del premade para sacar patrones.'));
  const cells = slotGrid(ms), ex = slotExtremes(cells), len = byNightLength(ns), adv = stopAdvice(ns);
  const games = ns.reduce((s, n) => s + n.games.length, 0), longest = ns.reduce((a, n) => (n.games.length > a.games.length ? n : a), ns[0]);
  const tile = (l, v, sub) => `<div class="tile"><small>${l}</small><b>${v}</b><em>${sub}</em></div>`;
  const slotName = (x) => `${DAYS[x.d]} · ${BLOCKS[x.b].toLowerCase()}`;
  const tiles = `<div class="tiles2 gp-tiles">${tile('Noches de juego', ns.length, `${games} partidas en total`)}${tile('Partidas por noche', f1(games / ns.length, 1), `la más larga: ${longest.games.length}`)}
    ${tile('Mejor hueco', ex.best ? slotName(ex.best) : '–', ex.best ? `${pct(ex.best.wr)} en ${ex.best.g} partidas` : 'faltan partidas')}${tile('Peor hueco', ex.worst ? slotName(ex.worst) : '–', ex.worst ? `${pct(ex.worst.wr)} en ${ex.worst.g} partidas` : 'faltan partidas')}</div>`;
  const head = `<tr><th></th>${BLOCKS.map((b) => `<th>${b}</th>`).join('')}<th>Total</th></tr>`;
  const cell = (c) => `<td class="gp-cell" style="${tint(c.wr, c.g)}" title="${c.g ? `${c.w}V-${c.g - c.w}D` : 'sin partidas'}">${c.g ? `<b>${pct(c.wr)}</b><small>${c.g}</small>` : '<span class="dim">·</span>'}</td>`;
  const sum = (list) => { const g = list.reduce((a, c) => a + c.g, 0), w = list.reduce((a, c) => a + c.w, 0); return { g, w, wr: g ? w / g : NaN }; };
  const rows = DAYS.map((d, i) => `<tr><th>${d}</th>${cells[i].map(cell).join('')}${cell(sum(cells[i]))}</tr>`).join('')
    + `<tr><th>Total</th>${BLOCKS.map((_, j) => cell(sum(cells.map((row) => row[j])))).join('')}<td></td></tr>`;
  const grid = `<table class="gp-heat"><thead>${head}</thead><tbody>${rows}</tbody></table><p class="hint">Win rate del premade según el día y la franja en que empieza la partida; el número pequeño son las partidas. Azul gana más del 50 %, rojo menos.</p>`;
  // derrotas seguidas dentro de la noche: ¿se nota el tilt?
  const after = [0, 1, 2, 3].map(() => ({ g: 0, w: 0 }));
  for (const n of ns) { let losses = 0; for (const m of n.games) { const a = after[Math.min(losses, 3)]; a.g++; if (m.win) a.w++; losses = m.win ? 0 : losses + 1; } }
  const tiltHtml = gems(after.map((a, i) => ({ label: ['Tras victoria', 'Tras 1 derrota', 'Tras 2 derrotas', 'Tras 3+'][i], g: a.g, wr: a.g ? a.w / a.g : 0 })));
  const base = after[0].g ? after[0].w / after[0].g : NaN, tilt = { g: after[2].g + after[3].g, w: after[2].w + after[3].w };
  let tiltMsg = '';
  if (tilt.g >= 8 && !Number.isNaN(base)) tiltMsg = tilt.w / tilt.g < base - 0.08
    ? `<b>Tilt detectado:</b> tras 2 o más derrotas seguidas ganáis ${pct(tilt.w / tilt.g)} frente a ${pct(base)} tras una victoria. Plantead parar o cambiar de plan tras la segunda derrota.`
    : 'No se aprecia tilt: tras rachas de derrotas seguís rindiendo parecido.';
  const num = byGameNumber(ns), numHtml = gems(num.map((c, i) => ({ label: i === 5 ? '6.ª+' : `${i + 1}.ª`, g: c.g, wr: c.g ? c.wr : 0 })));
  const lenHtml = `<div class="gp-len">${len.map((l) => `<div><small>${l.label}</small><b style="color:${l.g >= 6 ? wrColor(l.wr) : 'var(--mut)'}">${l.g >= 6 ? pct(l.wr) : '–'}</b><em>${l.nights} noches · ${l.g} partidas</em></div>`).join('')}</div>`;
  let msg;
  if (adv) msg = `<b>Cuándo parar:</b> hasta la ${adv.after}.ª partida de la noche ganáis ${pct(adv.early)} (${adv.ne} partidas); a partir de ahí, ${pct(adv.late)} (${adv.nl}). Es una diferencia grande: plantead cerrar la noche tras la ${adv.after}.ª.`;
  else msg = 'No se ve una caída clara al alargar la noche: el rendimiento aguanta de una partida a otra con la muestra actual.';
  const log = ns.slice(-8).reverse().map((n) => `<div class="hrow big gp-night"><span class="grow"><b class="gp-d">${esc(dateTxt(n.start))}</b><small>${timeTxt(n.start)} – ${timeTxt(n.end)} · ${n.who.map((i) => esc(pname(i))).join(', ')}</small></span><div class="gp-dots">${n.games.map((m) => `<i class="${m.win ? 'w' : 'l'}" title="${m.win ? 'Victoria' : 'Derrota'}"></i>`).join('')}</div><b style="color:${wrColor(n.wr)}">${n.w}-${n.l}</b></div>`).join('');
  return panel('Noches de juego', 'Cuándo y cuánto jugáis', `${tiles}<div class="grid g2" style="margin-top:14px"><div>${grid}</div><div><h4 class="sub-h">Win rate según el número de partida de la noche</h4>${numHtml}<h4 class="sub-h" style="margin-top:12px">Según lo larga que sea la noche</h4>${lenHtml}</div></div>
    <div class="gp-advice">${msg}</div><h4 class="sub-h" style="margin-top:14px">Win rate según las derrotas seguidas anteriores</h4>${tiltHtml}${tiltMsg ? `<p class="hint">${tiltMsg}</p>` : ''}<h4 class="sub-h" style="margin-top:14px">Últimas noches</h4>${log}`);
}

// ---------- sinergias (se enseña en la pestaña Sinergias) ----------
export function synergyPanel(ms = S.matches.filter(queueOk)) {
  const N = S.profiles.length, M = pairMatrix(ms, N), P = partners(ms, N);
  if (!M.some((r) => r.some((c) => c && c.g >= 5))) return panel('Mapa de sinergias', 'Quién rinde mejor con quién', empty('Hacen falta al menos 5 partidas juntas de alguna pareja.'));
  const head = `<tr><th></th>${S.profiles.map((_, j) => `<th>${pimg(j, 'xs')}</th>`).join('')}</tr>`;
  const rows = S.profiles.map((_, i) => `<tr><th>${pimg(i, 'xs')}</th>${S.profiles.map((__, j) => {
    if (i === j) return '<td class="gp-self"></td>';
    const c = M[i][j];
    if (!c || c.g < 5) return '<td class="gp-cell"><span class="dim">–</span></td>';
    const st = c.ok ? tint(0.5 + c.lift, 1) : tint(c.wr, 1);
    return `<td class="gp-cell" style="${st}" title="${esc(pname(i))} + ${esc(pname(j))}: ${c.w}V-${c.g - c.w}D${c.ok ? ' · efecto ' + dpp(c.lift) : ''}"><b>${pct(c.wr)}</b><small>${c.ok ? dpp(c.lift) : c.g + ' part.'}</small></td>`;
  }).join('')}</tr>`).join('');
  const matrix = `<table class="gp-heat gp-mat"><thead>${head}</thead><tbody>${rows}</tbody></table><p class="hint">Cada casilla es el win rate de la pareja y, debajo, su efecto: cuánto más (o menos) ganan juntos que cada uno por su cuenta. El color sigue el efecto.</p>`;
  const cards = P.filter((x) => x.best).map((x) => {
    const b = x.best, w = x.worst && x.worst.j !== b.j ? x.worst : null;
    const kd = (r) => (isFinite(r.kdaWithout) ? `KDA ${f1(r.kdaWith, 2)} con él · ${f1(r.kdaWithout, 2)} sin él` : `KDA ${f1(r.kdaWith, 2)} con él`);
    return `<div class="gp-card"><div class="gp-ch">${pimg(x.i, 'xs')}<b>${esc(pname(x.i))}</b><small>${ROLE_NAME[S.profiles[x.i].role]}</small></div>
      <div class="hrow">${pimg(b.j, 'xs')}<span class="grow">Mejor con <b>${esc(pname(b.j))}</b><small>${kd(b)}</small></span><b style="color:${wrColor(b.wr)}">${pct(b.wr)}</b><em>${b.g}</em></div>
      ${w ? `<div class="hrow">${pimg(w.j, 'xs')}<span class="grow">Peor con <b>${esc(pname(w.j))}</b><small>${kd(w)}</small></span><b style="color:${wrColor(w.wr)}">${pct(w.wr)}</b><em>${w.g}</em></div>` : ''}</div>`;
  }).join('');
  return panel('Mapa de sinergias', 'Quién rinde mejor con quién', `<div class="grid g2"><div>${matrix}</div><div class="gp-cards">${cards || empty('Sin parejas con muestra suficiente.')}</div></div>`);
}

// ---------- 4. LP ----------
function lpPanel() {
  const ms = S.matches, pi = Math.min(S.grp.lp, S.profiles.length - 1), p = S.profiles[pi];
  const tabs = S.profiles.map((q, i) => `<button class="ptab ${i === pi ? 'on' : ''}" data-prog="lp:${i}">${pimg(i, 'xs')}<span><b>${esc(q.gameName)}</b><small>${esc(rankLabel(rankOf(q)))}</small></span></button>`).join('');
  const ser = lpSeries(p, ms, pi), pace = lpPace(p, ms, pi), realN = ser.filter((x) => x.real).length;
  if (ser.length < 3) return panel('Rango y LP', 'Cómo sube o baja cada uno', `<div class="ptabs">${tabs}</div>${empty('Este jugador no tiene rango en Solo/Dúo o aún no hay datos para dibujar su evolución.')}`);
  const cur = ser[ser.length - 1], first = ser[0], delta = cur.v - first.v;
  const chart = lpChart(ser, (v) => lpName(v), (v) => lpDivision(v));
  let paceHtml = '';
  if (pace && pace.wr != null) {
    const sign = pace.perGame >= 0 ? '+' : '−';
    paceHtml = `<div class="gp-pace"><div><small>Últimas ${pace.n} de Solo</small><b style="color:${wrColor(pace.wr)}">${pct(pace.wr)}</b></div><div><small>LP por partida</small><b style="color:${pace.perGame >= 0 ? 'var(--win)' : 'var(--loss)'}">${sign}${Math.abs(pace.perGame).toFixed(1)}</b></div>
      <div class="gp-eta">${pace.eta ? (pace.eta.dir === 'up' ? `A este ritmo, <b>${pace.eta.games} partidas</b> para llegar a <b>${esc(pace.eta.to)}</b>.` : `A este ritmo, en unas <b>${pace.eta.games} partidas</b> bajaríais ${pace.eta.to ? 'a <b>' + esc(pace.eta.to) + '</b>' : 'de división'}.`) : 'Ritmo plano: ni subes ni bajas de forma apreciable.'}</div></div>`;
  } else if (pace) paceHtml = `<p class="hint">Hacen falta 8 partidas de Solo recientes para calcular el ritmo (hay ${pace.n}).</p>`;
  const note = realN >= 2
    ? `Línea continua: fotos reales del rango que la app guarda en cada sincronización (${realN}). La discontinua es una estimación de antes de empezar a guardar.`
    : 'De momento solo hay una foto real del rango: la curva es una estimación con vuestras partidas de Solo (unos ±22 LP por partida), así que puede desviarse. Desde ahora la app guarda el rango real en cada sincronización y la gráfica se afinará sola.';
  return panel('Rango y LP', 'Cómo sube o baja cada uno', `<div class="ptabs">${tabs}</div>
    <div class="gp-lphead"><div><small>Ahora</small><b>${lpName(cur.v)}</b></div><div><small>Desde el primer punto</small><b style="color:${delta >= 0 ? 'var(--win)' : 'var(--loss)'}">${delta >= 0 ? '+' : '−'}${Math.abs(Math.round(delta))} LP</b></div></div>
    ${chart}${paceHtml}<p class="hint">${note}</p>`);
}

export function groupView() {
  if (!S.profiles || !S.profiles.length) return '<div class="empty big">Sin datos todavía.</div>';
  return nightsPanel() + lpPanel();
}
