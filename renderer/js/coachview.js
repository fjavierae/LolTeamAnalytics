import { S, ROLES, ROLE_NAME, esc, pct, f1, champ, cimg, pimg, roleGlyph, pname, ago, tipAttr, playerAt } from './core.js';
import { playsRole } from './roomfit.js';
import { bar, wrColor } from './charts.js';
import { IC } from './views.js';
import { champSplit } from './analytics.js';
import { ARCH, archetype } from './meta.js';
import { compIcon } from './compicons.js';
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

import { deltaChart } from './gfx.js';

// --- Análisis del equipo: un informe del Coach, por capítulos, sin cajas ---
const quote = (mood, text) => `<div class="inf-say"><img src="${coachImg(mood)}" alt=""><div><b>EL COACH</b>${text}</div></div>`;
const chapter = (no, title, about, body, say = '') => `<section class="inf-ch"><aside><i>${no}</i><h2>${title}</h2><p>${about}</p>${say}</aside><div class="inf-body">${body}</div></section>`;

function headline(C, bad) {
  if (C.throws.length >= 2 && C.throwRate >= 0.2) return ['Llegáis ganando.', 'No cerráis.'];
  if (C.convert.g >= 5 && C.convert.wr < 0.62) return ['Sacáis ventaja.', 'No la convertís.'];
  if (bad.length) return ['Esto es lo que', `os frena: ${bad[0].area.toLowerCase()}.`];
  return ['Vais por buen', 'camino.'];
}

function playerRow(L, D) {
  const pl = S.profiles[L.pi];
  const tone = L.gd15 >= 150 ? 'g' : L.gd15 <= -150 ? 'b' : 'm';
  const verdict = tone === 'g' ? 'gana su línea' : tone === 'b' ? 'pierde su línea' : 'línea igualada';
  const phases = D && D.g ? [['antes del minuto 10', D.early], ['entre el 10 y el 20', D.mid], ['a partir del 20', D.late]].sort((x, y) => y[1] - x[1]) : [];
  const say = phases.length ? `Donde más muere es <b>${phases[0][0]}</b> (${f1(phases[0][1])} por partida)${D.preObj ? `, y ${D.preObj} ${D.preObj === 1 ? 'vez cayó' : 'veces cayó'} justo antes de un objetivo` : ''}.` : 'Sin datos de muertes todavía.';
  const num = (label, v, col, tip) => `<div class="inf-n"${tipAttr(tip)}><b style="color:${col}">${v}</b><small>${label}</small></div>`;
  const cs = isNaN(L.cs15) ? '–' : (L.cs15 >= 0 ? '+' : '−') + Math.abs(L.cs15).toFixed(1);
  return `<div class="inf-pl ${tone}">${pimg(L.pi, 'md')}
    <div class="inf-who"><b>${esc(pname(L.pi))}</b><small>${ROLE_NAME[pl.role]} · ${verdict} · ${L.n} partidas</small><p>${say}</p></div>
    <div class="inf-ns">${num('oro @10', gold(L.gd10), gcol(L.gd10), 'Oro @10')}${num('oro @15', gold(L.gd15), gcol(L.gd15), 'Oro @15')}${num('cs @15', cs, gcol(L.cs15 * 10), 'CS @15')}${num('línea perdida', pct(L.lostRate), L.lostRate > 0.45 ? 'var(--loss)' : 'var(--text)', 'Línea perdida')}</div>
    ${D && D.g ? `<div class="inf-ds"><div><b class="e">${f1(D.early)}</b><b class="mi">${f1(D.mid)}</b><b class="l">${f1(D.late)}</b></div><small>muertes: 0–10 · 10–20 · 20+ · total ${f1(D.total)}</small></div>` : '<div class="inf-ds"></div>'}</div>`;
}

export function coachTeam() {
  const C = S.C, tl = S.tl || {};
  if (!C || !C.ready) {
    const run = tl.running && tl.total;
    return `<div class="panel"><div class="empty big"><img class="ld-coach" src="${coachImg('think')}" alt="">${run ? `Analizando la línea temporal de las partidas… <b>${tl.done}/${tl.total}</b><div class="pbar" style="max-width:360px;margin:16px auto 0"><i style="width:${Math.round((tl.done / tl.total) * 100)}%"></i></div><p class="hint">La primera vez tarda unos minutos por el límite de la API de Riot. Después queda en caché.</p>`
      : 'Aún no hay partidas con línea temporal para analizar con este filtro (necesitas partidas premade con la API activa).'}</div></div>`;
  }
  const bad = C.diagnosis.filter((d) => d.kind === 'bad'), good = C.diagnosis.filter((d) => d.kind === 'good');
  const [h1, h2] = headline(C, bad);
  const fig = (v, l, col = 'var(--text)') => `<div><b style="color:${col}">${v}</b><small>${l}</small></div>`;
  const hero = `<header class="inf-hero"><small>INFORME DEL COACH · ${C.n} partidas con línea temporal de ${C.total}${S.tl?.running ? ` · cargando más… ${S.tl.done}/${S.tl.total}` : ''}${S.demo ? ' · datos DEMO' : ''}</small>
    <h1>${h1} <em>${h2}</em></h1>${bad[0] ? `<p>${bad[0].text || bad[0].title}</p>` : ''}
    <div class="inf-figs">${fig(C.n, 'partidas analizadas')}${fig(`${C.throws.length}<span>/${C.winnable}</span>`, 'ganables que se tiraron', C.throws.length ? 'var(--loss)' : 'var(--win)')}${fig(pct(C.convert.wr), 'victorias con ventaja al 15', wrColor(C.convert.wr))}${fig(C.comebacks.length, 'remontadas', 'var(--win)')}</div></header>`;

  const throws = C.throws.length ? C.throws.slice(0, 8).map((t) => `<div class="inf-tr" data-match="${t.m.id}">
      <div class="inf-min">${t.peakMin}<small>MIN</small></div>
      <div><div class="inf-tt"><b>${ago(t.m.start)} · ${Math.round(t.m.mins)} min</b><span>${gold(t.peak)} de ventaja</span></div><p>${esc(t.cause)}</p></div>
      <div class="inf-cc">${t.m.members.map((x) => cimg(x.p.championId, 'sm')).join('')}</div></div>`).join('')
    : '<p class="inf-big">Ninguna partida tirada con ventaja de 3.000 de oro o más. Cuando vais por delante, cerráis.</p>';

  const players = C.lane.filter((L) => L.n).map((L) => playerRow(L, C.deaths.find((D) => D.pi === L.pi))).join('') || '<p class="inf-big">Faltan partidas con rival directo en la misma línea.</p>';
  const worst = C.lane.filter((L) => L.n).sort((x, y) => x.gd15 - y.gd15)[0];

  const decide = `<p class="inf-big">Ganáis <b style="color:${wrColor(C.fights.wr)}">${pct(C.fights.wr)}</b> de las peleas de 3 o más muertes (${C.fights.n} analizadas). En <b style="color:${C.preObjRate > 0.35 ? 'var(--loss)' : 'var(--text)'}">${pct(C.preObjRate)}</b> de los objetivos del rival (${C.enemyObjAfterDeath} de ${C.enemyObj}) os había muerto alguien justo antes. Con más de 1.000 de oro de ventaja al 15 ganáis <b style="color:${wrColor(C.convert.wr)}">${pct(C.convert.wr)}</b>, y habéis remontado <b>${C.comebacks.length}</b> ${C.comebacks.length === 1 ? 'partida' : 'partidas'} yendo 3.000 por detrás.</p>
    <div class="inf-charts"><div><h3>Vuestro oro, minuto a minuto</h3>${curveSvg(C.curve)}</div><div><h3>Según cómo vais al 15</h3>${deltaChart(C.buckets.map((b) => ({ label: b.label, g: b.g, wr: b.wr })))}</div></div>`;

  const step = (d, i) => `<div class="inf-st"><i>${i + 1}</i><div><h3>${d.title}</h3>${d.text ? `<p>${d.text}</p>` : ''}${d.advice ? `<p class="do">${d.advice}</p>` : ''}</div></div>`;
  const line = (d) => `<li class="${d.kind}"><em>${esc(d.area)}</em><div><b>${d.title}</b>${d.advice ? `<span>${d.advice}</span>` : ''}</div></li>`;
  const plan = (bad.slice(0, 3).map(step).join('') || '<p class="inf-big">Sin problemas graves con los datos actuales.</p>')
    + (bad.length > 3 ? `<h4 class="inf-h4">También he visto</h4><ul class="inf-ul">${bad.slice(3).map(line).join('')}</ul>` : '')
    + (good.length ? `<h4 class="inf-h4">Lo que hacéis bien</h4><ul class="inf-ul">${good.map(line).join('')}</ul>` : '');

  return `<div class="inf">${hero}
    ${stageHTML()}
    ${chapter('01', 'Las partidas que se os escaparon', `Perdidas después de ir 3.000 de oro por delante: ${C.throws.length} de ${C.winnable} ganables. Pulsa una para abrirla.`, throws, C.throws.length ? quote('think', 'Fíjate en el minuto grande: ahí ibais mejor que nunca.') : quote('hype', 'Esto es de equipo serio.'))}
    ${chapter('02', 'Jugador a jugador', 'Fase de líneas contra el rival directo y en qué momento muere cada uno.', players, worst && worst.gd15 < -150 ? quote('talk', `La línea que más necesita ayuda ahora es la de <b>${esc(pname(worst.pi))}</b>.`) : '')}
    ${chapter('03', 'Cómo se deciden las partidas', 'Peleas, objetivos y qué hacéis con la ventaja.', decide)}
    ${chapter('04', 'Qué hacer ahora', 'Lo más urgente primero.', plan, quote('hype', 'Elegid solo la primera para las próximas partidas.'))}
    ${reviewPanel()}</div>`;
}

// ================= META =================
// Coach: del meta profesional, qué picks de tu puesto aún no manejas (por maestría y presencia pro)
export function metaPicks(pi, n = 4) {
  const M = S.M; if (!M || pi == null || !S.profiles[pi]) return null;
  const role = S.profiles[pi].role;
  return (M.byRole[role] || []).filter((c) => c.presence >= 0.12 && playsRole(c.id, role)).map((c) => { const sp = champSplit(pi, c.id); return { c, g: sp.solo.g + sp.prem.g, mas: (S.profiles[pi].mastery || []).find((m) => m.championId === c.id) }; })
    .filter((x) => x.g < 3).sort((a, b) => (b.mas?.points || 0) - (a.mas?.points || 0) || b.c.presence - a.c.presence).slice(0, n);
}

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
    return `<div class="arch"><div class="ar-h"><h4>${compIcon(a.key)} ${A.name}</h4><span class="chip2 mute">${pct(a.usage)} de las partidas pro</span></div>
      <p class="ar-d">${A.desc}</p>
      <div class="ar-ex">${a.example.map((id) => cimg(id, 'sm')).join('')}</div>
      <div class="ar-s"><div><small>WR en pro</small><b style="color:${wrColor(a.wr)}">${pct(a.wr)}</b></div><div><small>Vuestro WR jugándola</small><b style="color:${o.g ? wrColor(o.w / o.g) : 'var(--mut)'}">${o.g ? pct(o.w / o.g) : '–'}</b><em>${o.g} part.</em></div><div><small>Vuestro WR contra ella</small><b style="color:${v.g ? wrColor(v.w / v.g) : 'var(--mut)'}">${v.g ? pct(v.w / v.g) : '–'}</b><em>${v.g} part.</em></div></div>
      <div class="ar-t"><b>Si la jugáis:</b> ${A.play}</div><div class="ar-t"><b>Si la tenéis enfrente:</b> ${A.against}</div></div>`;
  }).join('');

  const roleBlocks = ROLES.map((r, i) => {
    const rows = (M.byRole[r] || []).slice(0, 7).map((c) => {
      const sp = champSplit(playerAt(i), c.id);
      const g = (sp.solo.g + sp.prem.g), wins = sp.solo.w + sp.prem.w;
      let tag = '<span class="chip2 mute">No lo has jugado</span>';
      if (g >= 4 && wins / g >= 0.5) tag = '<span class="chip2 good">Lo dominas</span>';
      else if (g >= 1) tag = `<span class="chip2 ok">${g} partidas</span>`;
      else if (!playsRole(c.id, S.profiles[playerAt(i)].role)) tag = '<span class="chip2 mute">Fuera de rol</span>';
      return `<div class="mrow2">${cimg(c.id, 'sm')}<div class="mr2-n"><b>${esc(champ(c.id).name)}</b><small>${pct(c.pick)} pick · ${pct(c.ban)} ban</small></div><div class="mr2-w"><b style="color:${wrColor(c.wr)}">${pct(c.wr)}</b><small>${c.g} part.</small></div>${tag}</div>`;
    }).join('') || '<div class="empty sm">Sin datos</div>';
    return `<div class="mcol"><h4>${roleGlyph(r)} ${ROLE_NAME[r]} <small>${esc(pname(playerAt(i)))}</small></h4>${rows}</div>`;
  }).join('');

  const duo = (list, la, lb) => list.length ? list.slice(0, 5).map((p) => `<div class="hrow big">${cimg(p.a, 'sm')}<span class="plus">+</span>${cimg(p.b, 'sm')}<span class="grow">${esc(champ(p.a).name)} + ${esc(champ(p.b).name)}</span><b style="color:${wrColor(p.wr)}">${pct(p.wr)}</b><em>${p.g}</em></div>`).join('') : '<div class="empty sm">Sin datos</div>';
  const bans = M.topBans.map((b) => `<span class="chip">${cimg(b.id, 'xs')}${esc(champ(b.id).name)} <em>${pct(b.rate)}</em></span>`).join('');
  const lg = Object.entries(M.leagues).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${esc(k)} (${n})`).join(' · ');

  return `<div class="cstrip">Meta profesional: <b>${M.games}</b> partidas · parche dominante ${esc(M.patch || '–')} · ${esc(lg)}${M.stale ? ' · <em>datos en caché</em>' : ''}</div>
    ${panel('Arquetipos de composición', 'Qué se juega en competición, cómo os va a vosotros y cómo contestarlo', `<div class="archs">${arch}</div>`)}
    ${panel('Meta por línea y vuestra experiencia', 'Campeones con más presencia (picks + bans) en competición', `<div class="mcols">${roleBlocks}</div>`)}
    <div class="grid g-ov">${panel('Duos de línea baja (pro)', 'ADC + Support con más partidas', duo(M.bot))}${panel('Jungla + Mid (pro)', 'Dúos más repetidos', duo(M.mj))}${panel('Más baneados', 'Bans más frecuentes', `<div class="chips">${bans}</div>`)}</div>
    <p class="hint">Fuente: Leaguepedia (partidas de LEC, LCK, LPL, LCS/LTA, MSI y Worlds de los últimos 60 días). El meta profesional no es idéntico al de solo Q: usadlo como guía de composiciones y priorización, no como lista de picks obligatorios.</p>`;
}
