import { S, ROLES, ROLE_NAME, esc, pct, f1, champ, cimg, pimg, roleGlyph, pname, ago, tipAttr } from './core.js';
import { bar, wrColor } from './charts.js';
import { IC } from './views.js';
import { champSplit, roleFits } from './analytics.js';
import { ARCH, archetype } from './meta.js';
import { stageHTML } from './voice.js';
import { reviewPanel } from './review.js';
import { coachImg } from './core.js';

const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;
const gold = (x) => (isNaN(x) ? '–' : (x >= 0 ? '+' : '−') + Math.abs(Math.round(x)).toLocaleString('es-ES'));
const gcol = (x) => (isNaN(x) ? 'var(--mut)' : x >= 150 ? 'var(--win)' : x <= -150 ? 'var(--loss)' : 'var(--text)');

function curveSvg(curve) {
  const W = 520, H = 220, pl = 46, pr = 12, pt = 14, pb = 28;
  const vals = curve.flatMap((c) => [c.win, c.loss]).filter((v) => !isNaN(v));
  if (!vals.length) return '<div class="empty">Sin datos suficientes</div>';
  const mx = Math.max(1000, ...vals.map(Math.abs)) * 1.1;
  const X = (i) => pl + (i / (curve.length - 1)) * (W - pl - pr), Y = (v) => pt + (1 - (v + mx) / (2 * mx)) * (H - pt - pb);
  const line = (k, col) => {
    const pts = curve.map((c, i) => (isNaN(c[k]) ? null : [X(i), Y(c[k])]));
    const d = pts.map((p, i) => (p ? (pts.slice(0, i).some(Boolean) ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1) : '')).join(' ');
    return `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>` + pts.map((p) => (p ? `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${col}"/>` : '')).join('');
  };
  const grid = [-mx * 0.8, 0, mx * 0.8].map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 0 ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.07)'}" stroke-dasharray="${v === 0 ? '' : '3 4'}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end" class="ax">${gold(v)}</text>`).join('');
  const xs = curve.map((c, i) => `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" class="ax">${c.min}'</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="lchart">${grid}${xs}${line('loss', 'var(--loss)')}${line('win', 'var(--win)')}</svg>
    <div class="legend"><span><i style="background:var(--win)"></i>Partidas ganadas</span><span><i style="background:var(--loss)"></i>Partidas perdidas</span></div>`;
}

const dcard = (d) => `<div class="dg ${d.kind}"><div class="dg-h"><span class="chip2 ${d.kind === 'good' ? 'good' : d.sev >= 3 ? 'bad' : 'warn'}">${esc(d.area)}</span>${d.kind === 'bad' && d.sev >= 3 ? '<em class="prio">Prioridad alta</em>' : ''}</div>
  <h5>${d.title}</h5>${d.text ? `<p>${d.text}</p>` : ''}${d.advice ? `<div class="adv"><b>Qué hacer:</b> ${d.advice}</div>` : ''}</div>`;

import { soloPanel } from './solo.js';
import { isSolo } from './me.js';

// Coach: tu entrenamiento individual primero; el análisis del equipo, salvo que juegues solo (entonces es opcional)
export function coach() {
  const mine = soloPanel();
  if (S.me != null && isSolo() && !S.coachTeam) return mine + '<div class="btns" style="margin:14px 0"><button class="btn" data-act="coach-team">Ver también el análisis del equipo</button></div>';
  const team = coachTeam();
  return mine + (S.me != null && isSolo() ? '<div class="btns" style="margin:14px 0"><button class="btn" data-act="coach-team">Ocultar el análisis del equipo</button></div>' : '') + team;
}
function coachTeam() {
  const C = S.C, tl = S.tl || {};
  if (!C || !C.ready) {
    const run = tl.running && tl.total;
    return `<div class="panel"><div class="empty big"><img class="ld-coach" src="${coachImg('think')}" alt="">${run ? `Analizando la línea temporal de las partidas… <b>${tl.done}/${tl.total}</b><div class="pbar" style="max-width:360px;margin:16px auto 0"><i style="width:${Math.round((tl.done / tl.total) * 100)}%"></i></div><p class="hint">La primera vez tarda unos minutos por el límite de la API de Riot. Después queda en caché.</p>`
      : 'Aún no hay partidas con línea temporal para analizar con este filtro (necesitas partidas premade con la API activa).'}</div></div>`;
  }
  const bad = C.diagnosis.filter((d) => d.kind === 'bad'), good = C.diagnosis.filter((d) => d.kind === 'good');
  const plan = bad.slice(0, 3).map((d, i) => `<div class="plan"><span class="pn">${i + 1}</span><div><b>${d.title}</b><p>${d.advice}</p></div></div>`).join('') || '<div class="empty">Sin problemas graves detectados con los datos actuales.</div>';

  const throws = C.throws.length ? `<table class="tbl dense clk"><thead><tr><th>Partida</th><th>Vuestros campeones</th><th>Ventaja máx.</th><th>Qué pasó después</th></tr></thead><tbody>${C.throws.slice(0, 8).map((t) => `<tr data-match="${t.m.id}">
    <td>${ago(t.m.start)}<small class="sub">${Math.round(t.m.mins)} min</small></td><td><div class="chs">${t.m.members.map((x) => cimg(x.p.championId, 'xs')).join('')}</div></td>
    <td><b style="color:var(--win)">${gold(t.peak)}</b><small class="sub">al min ${t.peakMin}</small></td><td style="white-space:normal">${esc(t.cause)}</td></tr>`).join('')}</tbody></table>`
    : '<div class="empty">Ninguna partida tirada con ventaja ≥ 3.000 de oro. ¡Bien!</div>';

  const lane = C.lane.filter((L) => L.n).map((L) => `<div class="lrow">${pimg(L.pi, 'sm')}<div class="lr-n"><b>${esc(pname(L.pi))}</b><small>${ROLE_NAME[S.profiles[L.pi].role]} · ${L.n} partidas</small></div>
    <div class="lr-v"${tipAttr('Oro @10')}><small>Oro @10</small><b style="color:${gcol(L.gd10)}">${gold(L.gd10)}</b></div><div class="lr-v"${tipAttr('Oro @15')}><small>Oro @15</small><b style="color:${gcol(L.gd15)}">${gold(L.gd15)}</b></div>
    <div class="lr-v"${tipAttr('CS @15')}><small>CS @15</small><b style="color:${gcol(L.cs15 * 10)}">${isNaN(L.cs15) ? '–' : (L.cs15 >= 0 ? '+' : '−') + Math.abs(L.cs15).toFixed(1)}</b></div>
    <div class="lr-v"${tipAttr('Línea perdida')}><small>Línea perdida</small><b style="color:${L.lostRate > 0.45 ? 'var(--loss)' : 'var(--text)'}">${pct(L.lostRate)}</b></div></div>`).join('') || '<div class="empty">Faltan partidas con rival directo en la misma línea.</div>';

  const mx = Math.max(1, ...C.deaths.map((D) => D.total));
  const deaths = C.deaths.filter((D) => D.g).map((D) => `<div class="drow">${pimg(D.pi, 'xs')}<span class="dn">${esc(pname(D.pi))}</span>
    <div class="dbarx" title="Antes del 10 · 10-20 · 20+ min"><i style="width:${D.early / mx * 100}%;background:#f59e0b"></i><i style="width:${D.mid / mx * 100}%;background:var(--loss)"></i><i style="width:${D.late / mx * 100}%;background:#a855f7"></i></div>
    <b>${f1(D.total)}</b><em>${D.preObj} antes de obj.</em></div>`).join('');
  const dl = '<div class="legend"><span><i style="background:#f59e0b"></i>0–10 min</span><span><i style="background:var(--loss)"></i>10–20 min</span><span><i style="background:#a855f7"></i>20+ min</span></div>';

  const fights = `<div class="tiles2"><div class="tile"><small>Peleas ganadas</small><b style="color:${wrColor(C.fights.wr)}">${pct(C.fights.wr)}</b><em>${C.fights.n} peleas (3+ muertes)</em></div>
    <div class="tile"><small>Objetivos tras muerte</small><b style="color:${C.preObjRate > 0.35 ? 'var(--loss)' : 'var(--text)'}">${pct(C.preObjRate)}</b><em>${C.enemyObjAfterDeath}/${C.enemyObj} objetivos rivales</em></div>
    <div class="tile"><small>Remontadas</small><b>${C.comebacks.length}</b><em>ganadas yendo −3k</em></div>
    <div class="tile"><small>Conversión de ventaja</small><b style="color:${wrColor(C.convert.wr)}">${pct(C.convert.wr)}</b><em>WR con +1k a los 15'</em></div></div>`;

  return `<div class="cstrip"><b>${C.n}</b> partidas analizadas con línea temporal de ${C.total}${S.tl?.running ? ` · cargando más… ${S.tl.done}/${S.tl.total}` : ''}${S.demo ? ' · <em>datos DEMO</em>' : ''}</div>
    ${stageHTML()}
    ${reviewPanel()}
    <div class="grid g2">${panel('Curva de ventaja de oro', 'Media del equipo por minuto (ganadas vs perdidas)', curveSvg(C.curve))}
    ${panel('Ventaja a los 15 min vs resultado', 'Win rate según la diferencia de oro', `<div class="cols">${C.buckets.map((b) => `<div class="col"><div class="col-v">${b.g ? pct(b.wr) : '–'}</div><div class="col-b"><i style="height:${b.g ? Math.max(4, b.wr * 100) : 0}%;background:${wrColor(b.wr)}"></i></div><div class="col-l">${b.label}</div><div class="col-g">${b.g} part.</div></div>`).join('')}</div>`)}</div>
    ${panel('Partidas tiradas', `Perdidas tras ir +3.000 de oro · ${C.throws.length} de ${C.winnable} ganables`, throws)}
    <div class="grid g2">${panel('Fase de líneas por jugador', 'Diferencia vs su rival directo', `<div class="lrows">${lane}</div>`)}
    ${panel('Muertes por fase', 'Media por partida', deaths + dl)}</div>
    ${panel('Peleas y objetivos', 'Cómo se deciden las partidas', fights)}`;
}

// ================= META =================
export function meta() {
  const M = S.M;
  if (!M) {
    return `<div class="panel"><div class="empty big">${S.metaState === 'error' ? 'No se pudo descargar el meta profesional (Leaguepedia). Comprueba tu conexión e inténtalo de nuevo.<br><button class="btn" data-act="reload-meta" style="margin-top:14px">Reintentar</button>' : 'Descargando el meta profesional…'}</div></div>`;
  }
  const T = S.T;
  const ourArch = {}, vsArch = {};
  S.matches.filter((m) => m.n >= 2).forEach((m) => {
    const mine = archetype(m.participants.filter((p) => p.teamId === m.us).map((p) => p.championId));
    const theirs = archetype(m.enemies.map((p) => p.championId));
    (ourArch[mine] ||= { g: 0, w: 0 }).g++; if (m.win) ourArch[mine].w++;
    (vsArch[theirs] ||= { g: 0, w: 0 }).g++; if (m.win) vsArch[theirs].w++;
  });
  const arch = M.archetypes.map((a) => {
    const A = ARCH[a.key], o = ourArch[a.key] || { g: 0, w: 0 }, v = vsArch[a.key] || { g: 0, w: 0 };
    return `<div class="arch"><div class="ar-h"><h4>${A.name}</h4><span class="chip2 mute">${pct(a.usage)} de las partidas pro</span></div>
      <p class="ar-d">${A.desc}</p>
      <div class="ar-ex">${a.example.map((id) => cimg(id, 'sm')).join('')}</div>
      <div class="ar-s"><div><small>WR en pro</small><b style="color:${wrColor(a.wr)}">${pct(a.wr)}</b></div><div><small>Vuestro WR jugándola</small><b style="color:${o.g ? wrColor(o.w / o.g) : 'var(--mut)'}">${o.g ? pct(o.w / o.g) : '–'}</b><em>${o.g} part.</em></div><div><small>Vuestro WR contra ella</small><b style="color:${v.g ? wrColor(v.w / v.g) : 'var(--mut)'}">${v.g ? pct(v.w / v.g) : '–'}</b><em>${v.g} part.</em></div></div>
      <div class="ar-t"><b>Si la jugáis:</b> ${A.play}</div><div class="ar-t"><b>Si la tenéis enfrente:</b> ${A.against}</div></div>`;
  }).join('');

  const roleBlocks = ROLES.map((r, i) => {
    const rows = (M.byRole[r] || []).slice(0, 7).map((c) => {
      const sp = champSplit(i, c.id);
      const g = (sp.solo.g + sp.prem.g), wins = sp.solo.w + sp.prem.w;
      let tag = '<span class="chip2 mute">No lo has jugado</span>';
      if (g >= 4 && wins / g >= 0.5) tag = '<span class="chip2 good">Lo dominas</span>';
      else if (g >= 1) tag = `<span class="chip2 ok">${g} partidas</span>`;
      else if (!roleFits(c.id, S.profiles[i].role)) tag = '<span class="chip2 mute">Fuera de rol</span>';
      return `<div class="mrow2">${cimg(c.id, 'sm')}<div class="mr2-n"><b>${esc(champ(c.id).name)}</b><small>${pct(c.pick)} pick · ${pct(c.ban)} ban</small></div><div class="mr2-w"><b style="color:${wrColor(c.wr)}">${pct(c.wr)}</b><small>${c.g} part.</small></div>${tag}</div>`;
    }).join('') || '<div class="empty sm">Sin datos</div>';
    return `<div class="mcol"><h4>${roleGlyph(r)} ${ROLE_NAME[r]} <small>${esc(pname(i))}</small></h4>${rows}</div>`;
  }).join('');

  const train = ROLES.map((r, i) => {
    const pick = (M.byRole[r] || []).filter((c) => c.presence >= 0.12 && roleFits(c.id, S.profiles[i].role)).map((c) => ({ c, g: champSplit(i, c.id).solo.g + champSplit(i, c.id).prem.g, mas: (S.profiles[i].mastery || []).find((m) => m.championId === c.id) }))
      .filter((x) => x.g < 3).sort((a, b) => (b.mas?.points || 0) - (a.mas?.points || 0) || b.c.presence - a.c.presence).slice(0, 2);
    return pick.length ? `<div class="tr-row"><div class="tr-p">${pimg(i, 'sm')}<b>${esc(pname(i))}</b><small>${ROLE_NAME[r]}</small></div><div class="tr-c">${pick.map((x) => `<div class="tr-i">${cimg(x.c.id, 'md')}<div><b>${esc(champ(x.c.id).name)}</b><small>${pct(x.c.presence)} presencia pro · ${pct(x.c.wr)} WR${x.mas ? ` · ${Math.round(x.mas.points / 1000)}k maestría` : ' · sin maestría'}</small></div></div>`).join('')}</div></div>` : '';
  }).join('') || '<div class="empty">Ya jugáis casi todo el meta de vuestras líneas.</div>';

  const duo = (list, la, lb) => list.length ? list.slice(0, 5).map((p) => `<div class="hrow big">${cimg(p.a, 'sm')}<span class="plus">+</span>${cimg(p.b, 'sm')}<span class="grow">${esc(champ(p.a).name)} + ${esc(champ(p.b).name)}</span><b style="color:${wrColor(p.wr)}">${pct(p.wr)}</b><em>${p.g}</em></div>`).join('') : '<div class="empty sm">Sin datos</div>';
  const bans = M.topBans.map((b) => `<span class="chip">${cimg(b.id, 'xs')}${esc(champ(b.id).name)} <em>${pct(b.rate)}</em></span>`).join('');
  const lg = Object.entries(M.leagues).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${esc(k)} (${n})`).join(' · ');

  return `<div class="cstrip">Meta profesional: <b>${M.games}</b> partidas · parche dominante ${esc(M.patch || '–')} · ${esc(lg)}${M.stale ? ' · <em>datos en caché</em>' : ''}</div>
    ${panel('Arquetipos de composición', 'Qué se juega en competición, cómo os va a vosotros y cómo contestarlo', `<div class="archs">${arch}</div>`)}
    ${panel('Meta por línea y vuestra experiencia', 'Campeones con más presencia (picks + bans) en competición', `<div class="mcols">${roleBlocks}</div>`)}
    <div class="grid g-ov">${panel('Qué deberíais entrenar', 'Picks del meta que ningún jugador domina todavía (prioriza su maestría)', `<div class="trs">${train}</div>`)}
    <div class="stack">${panel('Duos de línea baja (pro)', 'ADC + Support con más partidas', duo(M.bot))}${panel('Jungla + Mid (pro)', 'Dúos más repetidos', duo(M.mj))}${panel('Más baneados', 'Bans más frecuentes', `<div class="chips">${bans}</div>`)}</div></div>
    <p class="hint">Fuente: Leaguepedia (partidas de LEC, LCK, LPL, LCS/LTA, MSI y Worlds de los últimos 60 días). El meta profesional no es idéntico al de solo Q: usadlo como guía de composiciones y priorización, no como lista de picks obligatorios.</p>`;
}
