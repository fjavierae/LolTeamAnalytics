// Pestaña Progreso: evolución, comparativa, tilt/sesiones, parches, lados, mapa de muertes, visión e informe semanal
import { S, ROLE_NAME, esc, pct, f1, champ, cimg, pimg, pname, sampleBadge, mmss } from './core.js';
import { queueOk } from './analytics.js';
import { METRICS, fmt, loadGoals, evaluate, goalTitle, goalWho } from './plan.js';
import { wrColor } from './charts.js';

S.prog = S.prog || { pi: 0, metric: 'wr', mapP: 'all', phase: 'all' };
const DAY = 864e5;
const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;
const empty = (t = 'Todavía no hay datos suficientes.') => `<div class="empty">${t}</div>`;
const calc = (metric, ms, pi) => METRICS[metric].calc(ms, { pi });
const qMatches = () => S.matches.filter(queueOk);
const inWin = (ms, from, to) => ms.filter((m) => m.start >= from && m.start < to);

// ---------- comparativa 30 días vs 30 anteriores ----------
const CMP = [['wr', 'Win rate'], ['kda', 'KDA'], ['csm', 'CS/min'], ['vspm', 'Visión/min'], ['deaths', 'Muertes'], ['kp', 'Particip.']];
function compare() {
  const now = Date.now(), ms = qMatches();
  const cur = inWin(ms, now - 30 * DAY, now + 1), prev = inWin(ms, now - 60 * DAY, now - 30 * DAY);
  const rows = S.profiles.map((p, pi) => {
    const cells = CMP.map(([k]) => {
      const M = METRICS[k], a = calc(k, cur, pi), b = calc(k, prev, pi);
      if (a.n < 4 || b.n < 4 || Number.isNaN(a.v) || Number.isNaN(b.v)) return '<td class="dim">–</td>';
      const d = a.v - b.v, good = M.dir === 'down' ? d < 0 : d > 0, flat = Math.abs(d) < (M.rate ? 0.01 : 0.05);
      const col = flat ? 'var(--mut)' : good ? 'var(--win)' : 'var(--loss)';
      const dtxt = M.rate ? `${d >= 0 ? '+' : '−'}${Math.abs(d * 100).toFixed(0)} pp` : `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(M.dec === 2 ? 2 : 1)}`;
      return `<td><b>${fmt(M, a.v)}</b><small style="color:${col}">${flat ? '=' : good ? '▲' : '▼'} ${dtxt}</small></td>`;
    }).join('');
    return `<tr><td class="ch">${pimg(pi, 'xs')}<div><b>${esc(p.gameName)}</b><small>${ROLE_NAME[p.role]}</small></div></td>${cells}</tr>`;
  }).join('');
  return `<table class="tbl cmp"><thead><tr><th>Jugador</th>${CMP.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
    <p class="hint">Últimos 30 días frente a los 30 anteriores (mínimo 4 partidas en cada periodo). Verde = mejora; rojo = empeora.</p>`;
}

// ---------- evolución semanal ----------
const EVO = [['wr', 'Win rate'], ['csm', 'CS/min'], ['deaths', 'Muertes'], ['vspm', 'Visión/min'], ['gd15', 'Oro @15'], ['kda', 'KDA']];
function evolution() {
  const { pi, metric } = S.prog, M = METRICS[metric], now = Date.now(), ms = qMatches();
  const pts = [];
  for (let k = 11; k >= 0; k--) {
    const r = calc(metric, inWin(ms, now - (k + 1) * 7 * DAY, now - k * 7 * DAY + 1), pi);
    pts.push({ k, v: r.n >= 2 ? r.v : NaN, n: r.n });
  }
  const vals = pts.map((p) => p.v).filter((v) => !Number.isNaN(v));
  const tabs = S.profiles.map((p, i) => `<button class="ptab ${i === pi ? 'on' : ''}" data-prog="pi:${i}">${pimg(i, 'xs')}<span><b>${esc(p.gameName)}</b></span></button>`).join('');
  const mt = EVO.map(([k, l]) => `<button class="${metric === k ? 'on' : ''}" data-prog="metric:${k}">${l}</button>`).join('');
  if (vals.length < 3) return `<div class="ptabs">${tabs}</div><div class="seg" style="width:max-content;margin:10px 0">${mt}</div>${empty('Hacen falta al menos 3 semanas con 2+ partidas para dibujar la evolución.')}`;
  const W = 760, H = 230, pl = 52, pr = 16, pt = 16, pb = 30, mn = Math.min(...vals), mx = Math.max(...vals), pad = (mx - mn || 1) * 0.15, lo = mn - pad, hi = mx + pad;
  const X = (i) => pl + (i / 11) * (W - pl - pr), Y = (v) => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
  let d = '', pen = false;
  pts.forEach((p, i) => { if (Number.isNaN(p.v)) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.v).toFixed(1)} `; pen = true; });
  const grid = [lo + pad, (lo + hi) / 2, hi - pad].map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,.07)" stroke-dasharray="3 4"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" class="ax">${fmt(M, v)}</text>`).join('');
  const xs = pts.map((p, i) => (i % 2 === 1 || i === 11 ? `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" class="ax">${p.k === 0 ? 'ahora' : '−' + p.k + ' sem'}</text>` : '')).join('');
  const dots = pts.map((p, i) => (Number.isNaN(p.v) ? '' : `<circle cx="${X(i)}" cy="${Y(p.v)}" r="${3 + Math.min(p.n, 8) * 0.35}" fill="var(--brand)"><title>${p.k === 0 ? 'Esta semana' : 'Hace ' + p.k + ' sem'}: ${fmt(M, p.v)} (${p.n} partidas)</title></circle>`)).join('');
  const first = vals.slice(0, Math.ceil(vals.length / 2)), last = vals.slice(-Math.ceil(vals.length / 2));
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length, tr = mean(last) - mean(first);
  const better = M.dir === 'down' ? tr < 0 : tr > 0;
  const note = Math.abs(tr) < (M.rate ? 0.015 : 0.05) ? 'Tendencia estable.' : `Tendencia ${better ? 'positiva' : 'negativa'}: de media ${fmt(M, mean(first))} a ${fmt(M, mean(last))}.`;
  return `<div class="ptabs">${tabs}</div><div class="seg" style="width:max-content;margin:10px 0">${mt}</div>
    <svg viewBox="0 0 ${W} ${H}" class="lchart">${grid}${xs}<path d="${d}" fill="none" stroke="var(--brand)" stroke-width="2.5" stroke-linejoin="round"/>${dots}</svg>
    <p class="hint"><b>${esc(M.label)}</b> por semana (12 semanas). ${note}</p>`;
}

// ---------- sesiones y tilt ----------
function sessions() {
  const g = S.matches.filter((m) => m.n >= 2 && queueOk(m)).sort((a, b) => a.start - b.start);
  if (g.length < 12) return empty('Hacen falta al menos 12 partidas premade para detectar patrones de sesión.');
  const sess = []; let cur = [];
  for (const m of g) { if (cur.length && m.start - (cur[cur.length - 1].start + cur[cur.length - 1].dur * 1000) > 90 * 60000) { sess.push(cur); cur = []; } cur.push(m); }
  sess.push(cur);
  const pos = [0, 1, 2, 3, 4].map(() => ({ g: 0, w: 0 })), after = [0, 1, 2, 3].map(() => ({ g: 0, w: 0 }));
  for (const s of sess) {
    let losses = 0;
    s.forEach((m, i) => {
      const p = pos[Math.min(i, 4)]; p.g++; if (m.win) p.w++;
      const a = after[Math.min(losses, 3)]; a.g++; if (m.win) a.w++;
      losses = m.win ? 0 : losses + 1;
    });
  }
  const col = (arr, labels) => `<div class="cols short">${arr.map((x, i) => `<div class="col"><div class="col-v">${x.g ? pct(x.w / x.g) : '–'}</div><div class="col-b"><i style="height:${x.g ? Math.max(4, (x.w / x.g) * 100) : 0}%;background:${wrColor(x.w / x.g)}"></i></div><div class="col-l">${labels[i]}</div><div class="col-g">${x.g} part.</div></div>`).join('')}</div>`;
  const wr = (x) => (x.g ? x.w / x.g : NaN), base = wr(after[0]), tilt = after.slice(2).reduce((a, x) => ({ g: a.g + x.g, w: a.w + x.w }), { g: 0, w: 0 });
  let msg = `Sesiones detectadas: <b>${sess.length}</b> (hueco de más de 90 min entre partidas).`;
  if (tilt.g >= 8 && !Number.isNaN(base) && tilt.w / tilt.g < base - 0.08) msg += ` <b>Tilt detectado:</b> tras 2 o más derrotas seguidas ganáis ${pct(tilt.w / tilt.g)} frente a ${pct(base)} tras una victoria. Plantead parar o cambiar de plan tras la segunda derrota.`;
  else if (tilt.g >= 8) msg += ' No se aprecia tilt: tras rachas de derrotas seguís rindiendo parecido.';
  const late = pos[4], early = pos[0];
  if (late.g >= 8 && early.g >= 8 && wr(late) < wr(early) - 0.1) msg += ` Además, a partir de la 5.ª partida de la sesión el rendimiento cae (${pct(wr(late))} vs ${pct(wr(early))} en la 1.ª).`;
  return `<div class="grid g2"><div><h4 class="sub-h">Win rate según el número de partida de la sesión</h4>${col(pos, ['1.ª', '2.ª', '3.ª', '4.ª', '5.ª+'])}</div>
    <div><h4 class="sub-h">Win rate según las derrotas seguidas anteriores</h4>${col(after, ['Tras victoria', 'Tras 1 derrota', 'Tras 2 derrotas', 'Tras 3+'])}</div></div><p class="hint">${msg}</p>`;
}

// ---------- parches y lados ----------
function patches() {
  const g = S.matches.filter((m) => m.n >= 2 && queueOk(m));
  const by = new Map();
  for (const m of g) { const e = by.get(m.version) || { v: m.version, g: 0, w: 0, blue: 0, bw: 0, red: 0, rw: 0 }; e.g++; if (m.win) e.w++; if (m.us === 100) { e.blue++; if (m.win) e.bw++; } else { e.red++; if (m.win) e.rw++; } by.set(m.version, e); }
  const rows = [...by.values()].sort((a, b) => parseFloat(b.v.replace('.', '')) - parseFloat(a.v.replace('.', ''))).slice(0, 7);
  const tot = [...by.values()].reduce((a, e) => ({ blue: a.blue + e.blue, bw: a.bw + e.bw, red: a.red + e.red, rw: a.rw + e.rw }), { blue: 0, bw: 0, red: 0, rw: 0 });
  const side = `<div class="tiles2"><div class="tile"><small>Lado azul</small><b style="color:${wrColor(tot.bw / (tot.blue || 1))}">${tot.blue ? pct(tot.bw / tot.blue) : '–'}</b><em>${tot.blue} partidas</em></div><div class="tile"><small>Lado rojo</small><b style="color:${wrColor(tot.rw / (tot.red || 1))}">${tot.red ? pct(tot.rw / tot.red) : '–'}</b><em>${tot.red} partidas</em></div></div>`;
  const tbl = rows.length ? `<table class="tbl dense"><thead><tr><th>Parche</th><th>Partidas</th><th>Win rate</th><th>Azul</th><th>Rojo</th></tr></thead><tbody>${rows.map((e) => `<tr><td>${esc(e.v)}</td><td>${e.g}</td><td><b style="color:${wrColor(e.w / e.g)}">${pct(e.w / e.g)}</b>${sampleBadge(e.w, e.g)}</td><td>${e.blue ? pct(e.bw / e.blue) : '–'}</td><td>${e.red ? pct(e.rw / e.red) : '–'}</td></tr>`).join('')}</tbody></table>` : empty();
  return side + tbl;
}

// ---------- mapa de muertes ----------
function deathMap() {
  const { mapP, phase } = S.prog, ms = S.matches.filter((m) => m.tl && (m.tl.v || 1) >= 2 && m.n >= 2 && queueOk(m));
  const pts = [];
  for (const m of ms) {
    for (const x of m.members) {
      if (mapP !== 'all' && x.pi !== +mapP) continue;
      const id = m.participants.indexOf(x.p) + 1;
      for (const k of m.tl.kills) {
        if (k[2] !== id || k[4] == null) continue;
        const ph = k[0] < 600 ? 0 : k[0] < 1200 ? 1 : 2;
        if (phase !== 'all' && ph !== +phase) continue;
        pts.push({ x: k[4], y: k[5], ph, t: k[0], side: m.us, pi: x.pi, win: m.win });
      }
    }
  }
  const tabs = `<div class="seg"><button class="${mapP === 'all' ? 'on' : ''}" data-prog="mapP:all">Todos</button>${S.profiles.map((p, i) => `<button class="${mapP === String(i) ? 'on' : ''}" data-prog="mapP:${i}">${esc(p.gameName.slice(0, 10))}</button>`).join('')}</div>
    <div class="seg"><button class="${phase === 'all' ? 'on' : ''}" data-prog="phase:all">Toda la partida</button><button class="${phase === '0' ? 'on' : ''}" data-prog="phase:0">0–10 min</button><button class="${phase === '1' ? 'on' : ''}" data-prog="phase:1">10–20</button><button class="${phase === '2' ? 'on' : ''}" data-prog="phase:2">20+</button></div>`;
  if (!ms.length) return `<div class="mapctl">${tabs}</div>${empty(S.tl && S.tl.running ? 'Descargando las posiciones de las partidas… (se completa tras la sincronización)' : 'Aún no hay datos de posición: se descargan con las timelines (tras sincronizar el historial).')}`;
  const col = ['#f59e0b', '#f85149', '#a855f7'];
  const dots = pts.map((p) => `<i style="left:${(p.x / 14870) * 100}%;top:${(1 - p.y / 14870) * 100}%;background:${col[p.ph]}" title="${mmss(p.t)} · ${esc(pname(p.pi))}"></i>`).join('');
  // zonas: mitad propia / río / mitad rival (diagonal del mapa)
  const zone = { own: 0, river: 0, rival: 0 };
  for (const p of pts) {
    const s = p.x + p.y - 14870, mine = p.side === 100 ? -s : s; // positivo = mitad propia
    if (Math.abs(s) < 2200) zone.river++; else if (mine > 0) zone.own++; else zone.rival++;
  }
  const n = pts.length || 1;
  const txt = pts.length >= 15 ? `<b>${pct(zone.rival / n)}</b> de las muertes ocurren en la mitad del mapa rival, <b>${pct(zone.river / n)}</b> en el río y <b>${pct(zone.own / n)}</b> en vuestra mitad.${zone.rival / n > 0.45 ? ' Morís mucho en territorio enemigo: revisad la visión y cuándo os adelantáis.' : ''}` : 'Pocas muertes con estos filtros para sacar conclusiones.';
  return `<div class="mapctl">${tabs}</div><div class="mapwrap"><div class="mapbox"><img src="https://ddragon.leagueoflegends.com/cdn/${S.ver || '16.23.1'}/img/map/map11.png" alt="Mapa">${dots}</div>
    <div class="mapside"><div class="legend"><span><i style="background:#f59e0b"></i>0–10 min</span><span><i style="background:#f85149"></i>10–20 min</span><span><i style="background:#a855f7"></i>20+ min</span></div><p class="hint" style="margin-top:12px"><b>${pts.length}</b> muertes de ${ms.length} partidas.<br>${txt}</p></div></div>`;
}

// ---------- visión ----------
function vision() {
  const ms = S.matches.filter((m) => m.tl && (m.tl.v || 1) >= 2 && m.n >= 2 && queueOk(m));
  if (!ms.length) return empty('La visión se calcula con las timelines nuevas (tras sincronizar el historial).');
  const acc = S.profiles.map(() => ({ g: 0, mins: 0, p: [0, 0, 0], kill: 0, cw: 0 }));
  for (const m of ms) for (const x of m.members) {
    const id = m.participants.indexOf(x.p) + 1, A = acc[x.pi]; A.g++; A.mins += m.mins; A.cw += x.p.cwards || 0;
    for (const w of m.tl.wd) if (w[1] === id && w[2] !== 'UNDEFINED') A.p[w[0] < 600 ? 0 : w[0] < 1200 ? 1 : 2]++;
    for (const w of m.tl.wk) if (w[1] === id) A.kill++;
  }
  const rows = acc.map((A, pi) => {
    if (!A.g) return '';
    const tot = A.p.reduce((s, v) => s + v, 0);
    return `<tr><td class="ch">${pimg(pi, 'xs')}<div><b>${esc(pname(pi))}</b><small>${ROLE_NAME[S.profiles[pi].role]} · ${A.g} part.</small></div></td><td><b>${f1(tot / A.mins, 2)}</b></td><td>${f1(A.p[0] / A.g, 1)}</td><td>${f1(A.p[1] / A.g, 1)}</td><td>${f1(A.p[2] / A.g, 1)}</td><td>${f1(A.kill / A.g, 1)}</td><td>${f1(A.cw / A.g, 1)}</td></tr>`;
  }).join('');
  return `<table class="tbl"><thead><tr><th>Jugador</th><th>Wards/min</th><th>0–10 min</th><th>10–20 min</th><th>20+ min</th><th>Destruidas/part.</th><th>Control wards/part.</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="hint">Wards colocadas por partida en cada fase, wards enemigas destruidas y control wards compradas. Referencia orientativa: un support suele colocar más de 1 ward por minuto y el resto de roles menos de 0,5.</p>`;
}

// ---------- informe semanal ----------
export function weeklyReport() {
  const now = Date.now(), ms = S.matches.filter((m) => m.start >= now - 7 * DAY);
  const team = ms.filter((m) => m.n >= 2), w = team.filter((m) => m.win).length;
  const lines = [`**Informe semanal del equipo** (${new Date(now - 7 * DAY).toLocaleDateString('es-ES')} – ${new Date(now).toLocaleDateString('es-ES')})`, ''];
  lines.push(team.length ? `Premade: ${team.length} partidas · ${Math.round((w / team.length) * 100)}% de victorias (${w}V-${team.length - w}D)` : 'Premade: sin partidas esta semana');
  S.profiles.forEach((p, pi) => {
    const r = calc('wr', ms, pi), k = calc('kda', ms, pi), c = calc('csm', ms, pi);
    if (r.n) lines.push(`- ${p.gameName} (${ROLE_NAME[p.role]}): ${r.n} partidas · ${Math.round(r.v * 100)}% WR · KDA ${f1(k.v, 2)} · ${f1(c.v)} CS/min`);
  });
  const goals = loadGoals().map((g) => ({ g, e: evaluate(g) }));
  const done = goals.filter(({ e }) => e.status === 'done');
  if (goals.length) { lines.push('', `Plan de entrenamiento: ${done.length}/${goals.length} objetivos cumplidos`); goals.slice(0, 4).forEach(({ g, e }) => lines.push(`- ${goalTitle(g)} (${goalWho(g)}): ahora ${fmt(e.M, e.v)} · meta ${e.M.dir === 'down' ? '≤' : '≥'} ${fmt(e.M, g.target)}`)); }
  const bad = S.C && S.C.diagnosis ? S.C.diagnosis.find((d) => d.kind === 'bad') : null;
  if (bad) lines.push('', `A trabajar: ${bad.title.replace(/<[^>]+>/g, '')}`);
  return lines.join('\n');
}

export function progressView() {
  if (!S.T || !S.T.games.length) return '<div class="empty big">No hay partidas con este filtro.</div>';
  const rep = weeklyReport();
  return `${panel('Esta semana', 'Resumen listo para compartir en Discord', `<pre class="report">${esc(rep)}</pre><div class="btns" style="margin-top:10px"><button class="btn primary" data-act="copy-report">Copiar informe</button></div>`)}
    ${panel('Ahora vs hace 30 días', 'Comparativa por jugador', compare())}
    ${panel('Evolución semanal', 'Cómo cambian tus números semana a semana', evolution())}
    <div class="grid g2">${panel('Sesiones y tilt', 'Cómo rendís según la duración de la sesión y las derrotas seguidas', sessions())}${panel('Parches y lados', 'Rendimiento del equipo por parche y por lado del mapa', patches())}</div>
    ${panel('Mapa de muertes', 'Dónde y cuándo morís (partidas premade con posición)', deathMap())}
    ${panel('Visión', 'Wards por fase de la partida', vision())}`;
}
