// Análisis de equipo en profundidad: diagnóstico por roles, sinergias avanzadas, amenazas rivales y macro.
import { S, ROLE_NAME, esc, pct, f1, champ, cimg, pimg, pname, mmss, sampleBadge, ROLES } from './core.js';
import { facts, zTest, mean } from './facts.js';
import { teamDrivers, driversPanel, playerDrivers } from './drivers.js';
import { wrColor, bar } from './charts.js';

const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;
const empty = (t) => `<div class="empty">${t}</div>`;
const wrOf = (arr) => (arr.length ? arr.filter((m) => m.win).length / arr.length : NaN);
const dpp = (d) => `${d >= 0 ? '+' : '−'}${Math.abs(Math.round(d * 100))} pp`;

// ================= RESUMEN =================
export function overviewDeep() {
  const D = teamDrivers();
  const t = S.T;
  // por jugador: impacto de su presencia en el resultado del equipo
  const games = t.multi;
  const rows = S.profiles.map((p, pi) => {
    const w = games.filter((m) => m.members.some((x) => x.pi === pi)), o = games.filter((m) => !m.members.some((x) => x.pi === pi));
    const pl = t.players[pi], pd = playerDrivers(pi)[0], wl = pl.a;
    const ok = w.length >= 6 && o.length >= 6;
    const z = ok ? zTest(w.filter((m) => m.win).length, w.length, o.filter((m) => m.win).length, o.length) : 0;
    const strong = pl.champs.filter((c) => c.g >= 3).sort((a, b) => b.sm - a.sm)[0];
    return { pi, p, wrW: wrOf(w), nW: w.length, wrO: wrOf(o), nO: o.length, ok, z, pd, strong, wl, kda: wl.kda };
  });
  const body = rows.map((r) => `<tr><td class="ch">${pimg(r.pi, 'xs')}<div><b>${esc(r.p.gameName)}</b><small>${ROLE_NAME[r.p.role]}</small></div></td>
    <td>${r.ok ? `<b style="color:${wrColor(r.wrW)}">${pct(r.wrW)}</b>${sampleBadge(Math.round(r.wrW * r.nW), r.nW)}<small class="sub">${r.nW} part.</small>` : '–'}</td>
    <td>${r.ok ? `<b style="color:${wrColor(r.wrO)}">${pct(r.wrO)}</b><small class="sub">${r.nO} part.</small>` : '–'}</td>
    <td>${r.ok ? `<span class="${r.wrW - r.wrO >= 0 ? 'up' : 'dn'}">${dpp(r.wrW - r.wrO)}</span>${Math.abs(r.z) >= 1.96 ? ' <span class="chip2 good">clara</span>' : ''}` : '–'}</td>
    <td>${r.strong ? `<span class="cl">${cimg(r.strong.id, 'xs')}${esc(champ(r.strong.id).name)} <small>${pct(r.strong.wr)} (${r.strong.g})</small></span>` : '–'}</td>
    <td>${r.pd && Math.abs(r.pd.z) >= 1.28 ? `<small>${esc(r.pd.label)}: ${pct(r.pd.wr1)} vs ${pct(r.pd.wr0)}</small>` : '<small class="dim">sin variable clara</small>'}</td></tr>`).join('');
  const roleTable = `<table class="tbl dense"><thead><tr><th>Jugador</th><th>WR del equipo con él</th><th>Sin él</th><th>Diferencia</th><th>Mejor pick</th><th>Variable decisiva</th></tr></thead><tbody>${body}</tbody></table>
    <p class="hint">Compara el win rate de las partidas premade en las que juega cada uno con aquellas en que no está. Con duos y tríos no es una causa directa: refleja con quién se juega más.</p>`;
  return `${panel('Qué decide vuestras partidas', 'Factores que más separan victorias y derrotas del equipo', driversPanel(D, 8))}
    ${panel('Impacto de cada jugador', 'Resultados del equipo con y sin cada uno', roleTable)}`;
}

// ================= SINERGIAS =================
export function synergyDeep() {
  const games = S.T.multi, N = S.profiles.length, out = [];
  const present = (m, i) => m.members.some((x) => x.pi === i);
  // lift de cada dúo frente a lo que rinden por separado
  const pairs = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const tg = games.filter((m) => present(m, i) && present(m, j));
    const ai = S.matches.filter((m) => present(m, i) && !present(m, j) && m.n >= 1), aj = S.matches.filter((m) => present(m, j) && !present(m, i) && m.n >= 1);
    if (tg.length < 5 || ai.length < 5 || aj.length < 5) continue;
    const wt = wrOf(tg), wi = wrOf(ai), wj = wrOf(aj), exp = (wi + wj) / 2, lift = wt - exp;
    const z = zTest(tg.filter((m) => m.win).length, tg.length, Math.round(exp * 100), 100);
    pairs.push({ i, j, tg: tg.length, wt, wi, wj, ni: ai.length, nj: aj.length, lift, z });
  }
  pairs.sort((a, b) => b.lift - a.lift);
  const lift = pairs.length ? `<table class="tbl dense"><thead><tr><th>Dúo</th><th>Juntos</th><th>Cada uno por separado</th><th>Efecto de jugar juntos</th></tr></thead><tbody>${pairs.map((p) => `<tr><td class="ch">${pimg(p.i, 'xs')}${pimg(p.j, 'xs')}<div><b>${esc(pname(p.i))} + ${esc(pname(p.j))}</b></div></td><td><b style="color:${wrColor(p.wt)}">${pct(p.wt)}</b>${sampleBadge(Math.round(p.wt * p.tg), p.tg)}<small class="sub">${p.tg} part.</small></td><td><small>${esc(pname(p.i))} ${pct(p.wi)} (${p.ni})<br>${esc(pname(p.j))} ${pct(p.wj)} (${p.nj})</small></td><td><b class="${p.lift >= 0 ? 'up' : 'dn'}">${dpp(p.lift)}</b></td></tr>`).join('')}</tbody></table>
    <p class="hint">«Efecto» = win rate juntos menos la media de lo que gana cada uno cuando el otro no está. Positivo = juntos rinden más de lo esperable; negativo = se estorban o simplemente juegan peor esos días.</p>` : empty('Hacen falta al menos 5 partidas juntos y 5 por separado de cada jugador del dúo.');
  // quién os hace mejores
  const pres = S.profiles.map((p, pi) => {
    const w = games.filter((m) => present(m, pi)), o = games.filter((m) => !present(m, pi));
    return { pi, w, o, wrW: wrOf(w), wrO: wrOf(o), z: w.length >= 6 && o.length >= 6 ? zTest(w.filter((m) => m.win).length, w.length, o.filter((m) => m.win).length, o.length) : 0 };
  }).filter((r) => r.w.length >= 6 && r.o.length >= 6);
  const presHtml = pres.length ? pres.map((r) => `<div class="hrow big">${pimg(r.pi, 'xs')}<span class="grow">${esc(pname(r.pi))}<small>con él ${pct(r.wrW)} (${r.w.length}) · sin él ${pct(r.wrO)} (${r.o.length})</small></span><b class="${r.wrW >= r.wrO ? 'up' : 'dn'}">${dpp(r.wrW - r.wrO)}</b></div>`).join('') : empty('Sin datos suficientes.');
  // tríos
  const trio = new Map();
  for (const m of games) {
    if (m.n < 3) continue;
    const ps = m.members.map((x) => x.pi).sort((a, b) => a - b);
    for (let a = 0; a < ps.length; a++) for (let b = a + 1; b < ps.length; b++) for (let c = b + 1; c < ps.length; c++) { const k = `${ps[a]}-${ps[b]}-${ps[c]}`; const e = trio.get(k) || { k, p: [ps[a], ps[b], ps[c]], g: 0, w: 0 }; e.g++; if (m.win) e.w++; trio.set(k, e); }
  }
  const trios = [...trio.values()].filter((e) => e.g >= 5).map((e) => ({ ...e, wr: e.w / e.g, sm: (e.w + 2) / (e.g + 4) })).sort((a, b) => b.sm - a.sm);
  const trioHtml = trios.length ? trios.slice(0, 6).map((e) => `<div class="hrow big">${e.p.map((p) => pimg(p, 'xs')).join('')}<span class="grow">${e.p.map((p) => esc(pname(p))).join(' · ')}</span>${bar(e.wr, { h: 6 })}<b style="color:${wrColor(e.wr)}">${pct(e.wr)}</b>${sampleBadge(e.w, e.g)}<em>${e.g}</em></div>`).join('') : empty('Hacen falta tríos con 5+ partidas.');
  // conclusión
  const best = pairs[0], worst = pairs[pairs.length - 1];
  const concl = [];
  if (best && best.lift > 0.05) concl.push(`<b>${esc(pname(best.i))} + ${esc(pname(best.j))}</b> rinden ${dpp(best.lift)} mejor juntos que por separado: es vuestra pareja natural.`);
  if (worst && worst.lift < -0.05 && worst !== best) concl.push(`<b>${esc(pname(worst.i))} + ${esc(pname(worst.j))}</b> rinden ${dpp(worst.lift)} peor juntos de lo esperable: probad a jugarlos por separado o revisad su draft conjunto.`);
  const bestPres = [...pres].sort((a, b) => (b.wrW - b.wrO) - (a.wrW - a.wrO))[0];
  if (bestPres && bestPres.wrW - bestPres.wrO > 0.08) concl.push(`El equipo gana ${dpp(bestPres.wrW - bestPres.wrO)} más cuando juega <b>${esc(pname(bestPres.pi))}</b>.`);
  const conclHtml = concl.length ? `<div class="insights">${concl.map((t) => `<div class="ins tip"><div class="ins-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg></div><div><p style="margin:0">${t}</p></div></div>`).join('')}</div>` : '';
  return `${conclHtml ? panel('Conclusiones de sinergia', 'Lo que dicen los datos', conclHtml) : ''}
    ${panel('Efecto de cada dúo', 'Juntos frente a por separado', lift)}
    <div class="grid g2">${panel('Quién os hace mejores', 'Win rate del equipo con y sin cada jugador', presHtml)}${panel('Mejores tríos', 'Con 5 o más partidas', trioHtml)}</div>`;
}

// ================= AMENAZAS RIVALES (Campeones) =================
export function threatsPanel() {
  const games = S.T.team;
  const by = new Map();
  for (const m of games) for (const e of m.enemies) {
    const o = by.get(e.championId) || { id: e.championId, g: 0, w: 0, k: 0, d: 0, a: 0, dsh: 0 };
    o.g++; if (m.win) o.w++; o.k += e.k; o.d += e.d; o.a += e.a; o.dsh += e.dsh;
    by.set(e.championId, o);
  }
  const rows = [...by.values()].filter((e) => e.g >= 5).map((e) => ({ ...e, wr: e.w / e.g, kda: (e.k + e.a) / Math.max(1, e.d), sm: (e.w + 2) / (e.g + 4), threat: e.g * Math.max(0, 0.5 - (e.w + 2) / (e.g + 4)) }));
  if (!rows.length) return panel('Amenazas del rival', 'Campeones contra los que peor ganáis', empty('Hacen falta campeones rivales con 5+ partidas.'));
  const top = [...rows].sort((a, b) => b.threat - a.threat).slice(0, 8);
  const body = top.map((e) => `<tr><td class="ch">${cimg(e.id, 'sm')}<div><b>${esc(champ(e.id).name)}</b><small>${e.g} partidas</small></div></td><td><b style="color:${wrColor(e.wr)}">${pct(e.wr)}</b>${sampleBadge(e.w, e.g)}</td><td>${f1(e.kda, 2)}</td><td>${pct(e.dsh / e.g)}</td><td><div class="bar" style="height:6px;min-width:80px"><i style="width:${Math.min(100, e.threat * 18)}%;background:var(--loss)"></i></div></td></tr>`).join('');
  return panel('Amenazas del rival · bans recomendados', 'Campeones que más daño os hacen (por frecuencia y resultado)', `<table class="tbl dense"><thead><tr><th>Campeón rival</th><th>Vuestro WR</th><th>KDA del rival</th><th>Cuota de daño del rival</th><th>Peligro</th></tr></thead><tbody>${body}</tbody></table><p class="hint">El peligro combina cuántas veces lo enfrentáis y cuánto peor ganáis contra él. Los de arriba son los mejores candidatos a ban.</p>`);
}

// ================= MACRO =================
export function macroDeep() {
  const games = S.T.multi.filter((m) => facts(m).tl);
  if (games.length < 10) return empty('El análisis de macro necesita partidas con línea temporal (se completa tras la sincronización).');
  const F = games.map((m) => ({ m, f: facts(m) }));
  // tempo
  const avg = (fn) => { const v = F.map(fn).filter((x) => x != null); return v.length ? mean(v) : NaN; };
  const tempo = [
    ['Primera sangre (primera muerte rival)', avg(({ f }) => f.firstKill), avg(({ f }) => f.firstDeath)],
    ['Primer dragón', avg(({ f }) => f.t.dragonUs), avg(({ f }) => f.t.dragonThem)],
    ['Primer heraldo', avg(({ f }) => f.t.heraldUs), avg(({ f }) => f.t.heraldThem)],
    ['Primera torre', avg(({ f }) => f.t.towerUs), avg(({ f }) => f.t.towerThem)],
    ['Primer barón', avg(({ f }) => f.t.baronUs), avg(({ f }) => f.t.baronThem)],
  ];
  const tempoHtml = `<table class="tbl dense"><thead><tr><th>Hito (media)</th><th>Vosotros</th><th>Rival</th></tr></thead><tbody>${tempo.map(([l, a, b]) => `<tr><td>${l}</td><td>${Number.isNaN(a) ? '–' : '<b>' + mmss(a) + '</b>'}</td><td>${Number.isNaN(b) ? '–' : mmss(b)}</td></tr>`).join('')}</tbody></table>`;
  // puntos de no retorno
  const cps = [10, 15, 20, 25].map((k) => {
    const v = F.filter(({ f }) => f.d[k] != null);
    const ahead = v.filter(({ f }) => f.d[k] >= 1000), behind = v.filter(({ f }) => f.d[k] <= -1000), even = v.filter(({ f }) => Math.abs(f.d[k]) < 1000);
    return { k, n: v.length, a: ahead.length, wa: wrOf(ahead.map((q) => q.m)), b: behind.length, wb: wrOf(behind.map((q) => q.m)), e: even.length, we: wrOf(even.map((q) => q.m)) };
  }).filter((c) => c.n >= 10);
  const cell = (n, w) => (n >= 4 ? `<b style="color:${wrColor(w)}">${pct(w)}</b><small class="sub">${n} part.</small>` : '<span class="dim">–</span>');
  const cpHtml = `<table class="tbl dense"><thead><tr><th>Minuto</th><th>Por delante (+1k)</th><th>Igualados</th><th>Por detrás (−1k)</th></tr></thead><tbody>${cps.map((c) => `<tr><td>${c.k}'</td><td>${cell(c.a, c.wa)}</td><td>${cell(c.e, c.we)}</td><td>${cell(c.b, c.wb)}</td></tr>`).join('')}</tbody></table>`;
  const nr = cps.find((c) => c.b >= 6 && c.wb < 0.25);
  const cpNote = nr ? `<p class="hint"><b>Punto de no retorno:</b> si a los ${nr.k} min vais 1.000 por debajo solo ganáis ${pct(nr.wb)} (${nr.b} partidas). Antes de ese minuto hay que cambiar de plan.</p>` : '<p class="hint">Aún no hay un minuto a partir del cual perder el oro sea casi definitivo con esta muestra.</p>';
  // dragones y barones
  const dr = [0, 1, 2, 3, 4].map((k) => { const v = F.filter(({ m }) => (k === 4 ? m.ourTeam.obj.dragon >= 4 : m.ourTeam.obj.dragon === k)).map((q) => q.m); return { k, n: v.length, wr: wrOf(v) }; });
  const drHtml = `<div class="cols short">${dr.map((d) => `<div class="col"><div class="col-v">${d.n >= 3 ? pct(d.wr) : '–'}</div><div class="col-b"><i style="height:${d.n >= 3 ? Math.max(4, d.wr * 100) : 0}%;background:${wrColor(d.wr)}"></i></div><div class="col-l">${d.k === 4 ? '4+' : d.k} dragones</div><div class="col-g">${d.n} part.</div></div>`).join('')}</div>`;
  const baronUs = F.filter(({ f }) => f.t.baronUs != null).map((q) => q.m), baronThem = F.filter(({ f }) => f.t.baronThem != null && f.t.baronUs == null).map((q) => q.m), none = F.filter(({ f }) => f.t.baronUs == null && f.t.baronThem == null).map((q) => q.m);
  const baronHtml = `<div class="tiles2"><div class="tile"><small>Tomáis barón</small><b style="color:${wrColor(wrOf(baronUs))}">${baronUs.length >= 3 ? pct(wrOf(baronUs)) : '–'}</b><em>${baronUs.length} partidas</em></div><div class="tile"><small>Solo lo toma el rival</small><b style="color:${wrColor(wrOf(baronThem))}">${baronThem.length >= 3 ? pct(wrOf(baronThem)) : '–'}</b><em>${baronThem.length} partidas</em></div><div class="tile"><small>Nadie lo toma</small><b>${none.length >= 3 ? pct(wrOf(none)) : '–'}</b><em>${none.length} partidas</em></div></div>`;
  // peleas por fase
  const ph = [['Early (< 10 min)', 0, 600], ['Mid (10–20)', 600, 1200], ['Late (20+)', 1200, 1e9]].map(([l, a, b]) => {
    let w = 0, lo = 0;
    for (const { f } of F) for (const q of f.fights) if (q.t0 >= a && q.t0 < b) { if (q.theirD > q.ourD) w++; else if (q.ourD > q.theirD) lo++; }
    return { l, w, lo, n: w + lo, wr: w + lo ? w / (w + lo) : NaN };
  });
  const fightHtml = `<table class="tbl dense"><thead><tr><th>Fase</th><th>Peleas ganadas</th><th>Perdidas</th><th>% ganadas</th></tr></thead><tbody>${ph.map((p) => `<tr><td>${p.l}</td><td>${p.w}</td><td>${p.lo}</td><td>${p.n >= 5 ? `<b style="color:${wrColor(p.wr)}">${pct(p.wr)}</b>` : '–'}</td></tr>`).join('')}</tbody></table>`;
  const worstPh = [...ph].filter((p) => p.n >= 8).sort((a, b) => a.wr - b.wr)[0];
  const fightNote = worstPh && worstPh.wr < 0.45 ? `<p class="hint"><b>Punto débil:</b> las peleas de la fase ${worstPh.l.toLowerCase()} se os dan mal (${pct(worstPh.wr)} ganadas). Revisad cómo llegáis a ellas (visión, ultis, iniciador).</p>` : '';
  return `<div class="grid g2">${panel('Ritmo de partida', 'Cuándo llegan los hitos (media)', tempoHtml)}${panel('Ventaja de oro y resultado', 'Win rate según la diferencia en cada minuto', cpHtml + cpNote)}</div>
    <div class="grid g3">${panel('Dragones y resultado', 'Win rate según dragones tomados', drHtml)}${panel('Barón', 'Quién lo toma y cómo acaba', baronHtml)}${panel('Peleas por fase', 'Peleas de 3+ bajas', fightHtml + fightNote)}</div>`;
}
export { ROLES };
