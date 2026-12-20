import { S, ROLES, ROLE_NAME, QUEUES, esc, pct, f1, champ, champIcon, splash, cimg, pimg, roleGlyph, rankEmblem, rankOf, rankLabel, pname, ago, mmss, profileIcon, TIER_ES, sampleBadge, tipAttr } from './core.js';
import { synergyPanel } from './groupview.js';
import { playsRole } from './roomfit.js';
import { homeHtml } from './home.js';
import { sizeChart, gem, deltaChart } from './gfx.js';
import { ogSettingsHtml } from './opggdata.js';
import { macroCoachHtml, sugTrackHtml } from './macrocoach.js';
import { radar, ring, spark, bar, wrColor } from './charts.js';
import { RADAR_AXES, BENCH, champProfile, splitInsights, champSplit } from './analytics.js';
const sgn = (x) => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(1) + ' pp';

const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const IC = {
  users: P('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>'),
  clock: P('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'),
  eye: P('<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'),
  star: P('<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>'),
  alert: P('<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>'),
  link: P('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
  target: P('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>'),
  calendar: P('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
  skull: P('<circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/>'),
  coin: P('<circle cx="12" cy="12" r="10"/><path d="M15 9.5a3 3 0 0 0-3-1.5c-1.7 0-3 1-3 2.5S10.5 13 12 13s3 .8 3 2.5-1.3 2.5-3 2.5a3 3 0 0 1-3-1.5M12 5.5v2M12 17.5v2"/>'),
  swords: P('<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>'),
  ban: P('<circle cx="12" cy="12" r="10"/><path d="M4.93 4.93l14.14 14.14"/>'),
  combo: P('<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>'),
  dragon: P('<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"/>'),
  tower: P('<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>'),
  grid: P('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>'),
  user: P('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
  list: P('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  bars: P('<path d="M18 20V10M12 20V4M6 20v-6"/>'),
  sliders: P('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'),
  refresh: P('<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>'),
  map: P('<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><path d="M8 2v16M16 6v16"/>'),
  flame: P('<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"/>'),
};
export const icon = (n) => IC[n] || IC.star;
const acc = (pi) => S.accent[pi] || '#5b9cf6';

const empty = (t = 'Todavía no hay suficientes partidas con este filtro.') => `<div class="empty">${t}</div>`;
const panel = (title, sub, body, cls = '') => `<section class="panel ${cls}"><header><h3>${title}</h3>${sub ? `<span>${sub}</span>` : ''}</header>${body}</section>`;
const kpi = (label, value, sub, ic, color) => `<div class="kpi"${tipAttr(label)} ${color ? `style="--k:${color}"` : ''}><div class="kpi-i">${IC[ic] || ''}</div><div><small>${label}</small><b>${value}</b>${sub ? `<em>${sub}</em>` : ''}</div></div>`;
const wrTxt = (wr, g) => (g ? `<b style="color:${wrColor(wr)}">${pct(wr)}</b>` : '<b class="dim">–</b>');

const cols = (items) => deltaChart(items);

// ================= RESUMEN =================
export function overview() {
  const T = S.T;
  const ins = T.insights.length ? `<div class="insights">${T.insights.slice(0, 8).map((i) => `<div class="ins ${i.kind}"><div class="ins-i">${IC[i.icon] || IC.star}</div><div><h5>${i.title}</h5><p>${i.text}</p></div></div>`).join('')}</div>` : empty();
  // el equipo comparado cifra a cifra, como el marcador: lo mejor de cada fila en dorado
  const met = [['KDA', (a) => a.kda, (v) => f1(v, 2)], ['Muertes', (a) => a.deaths, (v) => f1(v, 1), true], ['CS/min', (a) => a.csm, (v) => f1(v, 1)], ['Daño del equipo', (a) => a.dshAvg, (v) => pct(v)], ['Participación', (a) => a.kpAvg, (v) => pct(v)], ['Visión/min', (a) => a.vspm, (v) => f1(v, 2)]];
  const board = `<table class="sbd"><thead><tr><th></th>${S.profiles.map((p, i) => `<th>${pimg(i, 'sm')}<small>${esc(p.gameName)}</small></th>`).join('')}</tr></thead><tbody>${met.map(([label, get, fmt, low]) => { const v = T.players.map((p) => (p.a.g ? get(p.a) : null)), ok = v.filter((x) => Number.isFinite(x)), best = ok.length ? (low ? Math.min(...ok) : Math.max(...ok)) : null; return `<tr><td>${label}</td>${v.map((x) => `<td class="${x === best ? 'top' : ''}">${Number.isFinite(x) ? fmt(x) : '–'}</td>`).join('')}</tr>`; }).join('')}</tbody></table>`;

  return `${homeHtml()}
    <div class="grid g-ov">
      ${panel('Claves para mejorar', 'Generadas a partir de vuestras partidas', ins)}
      <div class="stack">
        ${panel('El equipo cifra a cifra', 'Lo mejor de cada fila, en dorado', board)}
        ${panel('Win rate por tamaño de premade', 'Partidas con 2, 3, 4 o 5 de vosotros', sizeChart(T.sizes))}
      </div></div>`;
}

// ================= JUGADORES =================
export function players() {
  const T = S.T, pi = S.player, p = S.profiles[pi], pl = T.players[pi], a = pl.a;
  const tabs = S.profiles.map((q, i) => `<button class="ptab ${i === pi ? 'on' : ''}" data-go="player:${i}" style="--accent:${acc(i)}">${pimg(i, 'sm')}<span><b>${esc(q.gameName)}</b><small>${ROLE_NAME[q.role]}</small></span></button>`).join('');
  const ranks = (p.ranks || []).filter((r) => ['RANKED_SOLO_5x5', 'RANKED_FLEX_SR'].includes(r.queue)).map((r) => `
    <div class="rk"><img src="${rankEmblem(r.tier)}" alt=""><div><small>${r.queue === 'RANKED_SOLO_5x5' ? 'Solo/Dúo' : 'Flex'}</small><b>${rankLabel(r)}</b><span>${r.lp} LP · ${r.wins}V ${r.losses}D · ${pct(r.wins / Math.max(1, r.wins + r.losses))}</span></div></div>`).join('') || '<div class="rk dim">Sin clasificar esta temporada</div>';

  const tiles = [
    ['Partidas', a.g, ''], ['Win rate', pct(a.wr), wrColor(a.wr)], ['KDA', f1(a.kda, 2), ''], ['K / D / A', `${f1(a.kills)} / ${f1(a.deaths)} / ${f1(a.assists)}`, ''],
    ['CS / min', f1(a.csm), ''], ['Daño / min', Math.round(a.dpm), ''], ['Visión / min', f1(a.vspm, 2), ''], ['Particip. en kills', pct(a.kpAvg), ''],
  ].map(([l, v, c]) => `<div class="tile"${tipAttr(l)}><small>${l}</small><b ${c ? `style="color:${c}"` : ''}>${a.g ? v : '–'}</b></div>`).join('');

  const cell = (a) => (a.g ? `<b style="color:${wrColor(a.wr)}">${pct(a.wr)}</b>${sampleBadge(a.w, a.g)}<small class="sub">${a.g} part. · ${f1(a.kda, 1)} KDA</small>` : '<span class="dim">—</span>');
  const srows = [...pl.split.entries()].map(([id, s2]) => ({ id, ...s2, tot: s2.solo.g + s2.prem.g + s2.norm.g })).filter((r) => r.tot).sort((a, b) => b.tot - a.tot).slice(0, 10);
  const rows = srows.map((r) => `<tr><td class="ch">${cimg(r.id, 'md')}<div><b>${esc(champ(r.id).name)}</b><small>${r.tot} partidas</small></div></td><td>${cell(r.solo)}</td><td>${cell(r.norm)}</td><td>${cell(r.prem)}</td><td>${r.solo.g ? f1(r.solo.csm) : r.norm.g ? f1(r.norm.csm) : r.prem.g ? f1(r.prem.csm) : '–'}</td></tr>`).join('');
  const pool = srows.length ? `<table class="tbl"><thead><tr><th>Campeón</th><th>Solo Q <small>(individual)</small></th><th>Normales <small>(individual)</small></th><th>Premade</th><th>CS/m</th></tr></thead><tbody>${rows}</tbody></table>` : empty();

  // perfil como barras de vida: la marca dorada es la referencia del rol
  const rad = `<div class="prof-bars">${RADAR_AXES.map((l, k) => { const v = Math.round(pl.rad[k]); return `<div class="pbr"><span>${l}</span><div class="hp ${v < 60 ? 'r' : ''}"><i style="width:${Math.min(100, v)}%"></i><em style="left:85%"></em></div><b>${v}</b></div>`; }).join('')}</div>
    <p class="hint">Sobre 100. La marca dorada es la referencia de ${ROLE_NAME[p.role]}.</p>`;

  const mas = (p.mastery || []).slice(0, 6).map((m) => `<div class="mas"><div class="mas-i">${cimg(m.championId, 'lg')}<i>${m.level}</i></div><b>${esc(champ(m.championId).name)}</b><small>${(m.points / 1000).toFixed(0)}k pts</small></div>`).join('') || empty('Sin datos de maestría');
  const mates = pl.withMates.filter(Boolean).filter((x) => x.g).sort((x, y) => y.wr - x.wr).map((x) => `<div class="hrow">${pimg(x.pj, 'xs')}<span>${esc(pname(x.pj))}</span>${bar(x.wr, { h: 8 })}<b style="color:${wrColor(x.wr)}">${pct(x.wr)}</b><em>${x.g}</em></div>`).join('') || empty();
  const last = pl.list.slice(0, 12).map(({ m, p: q }) => `<div class="mini ${q.win ? 'w' : 'l'}" title="${q.win ? 'Victoria' : 'Derrota'} · ${q.k}/${q.d}/${q.a} · ${ago(m.start)}">${cimg(q.championId, 'sm')}<small>${q.k}/${q.d}/${q.a}</small></div>`).join('');
  const trend = pl.list.slice(0, 20).reverse().map(({ p: q }) => (q.k + q.a) / Math.max(1, q.d));

  return `<div class="ptabs">${tabs}</div>
  <section class="phero" style="--accent:${acc(pi)};--bg:url('${splash(pl.main)}')">
    <div class="ph-bg"></div><div class="ph-shade"></div>
    <div class="ph-main">
      <div class="lc-id">${pimg(pi, 'xl')}<i class="lvl">${p.level}</i></div>
      <div><div class="ph-role">${roleGlyph(p.role)} ${ROLE_NAME[p.role]} · ${esc(champ(pl.main).name)} main</div>
        <h2>${esc(p.gameName)}<small>#${esc(p.tagLine)}</small></h2><div class="ranks">${ranks}</div></div>
    </div>
    <div class="ph-ring">${gem('Victorias', a.wr, a.g)}</div>
  </section>
  <div class="tiles">${tiles}</div>
  <div class="grid g-pl" style="--accent:${acc(pi)}">
    ${panel('Pool de campeones', 'Rendimiento por campeón', pool, 'span2')}
    ${panel('Perfil de rendimiento', `Puntuación global ${f1(pl.score, 0)}/100`, rad)}
    ${panel('Maestría', 'Campeones con más puntos', `<div class="masgrid">${mas}</div>`)}
    ${runesPanel(pi)}
    ${panel('Sinergia con el equipo', 'Win rate jugando junto a…', mates)}
    ${panel('Últimas partidas', 'Más recientes primero', `<div class="minis">${last || empty()}</div><div class="trend"><small>Tendencia KDA</small>${spark(trend, { w: 260, h: 44, color: acc(pi) })}</div>`)}
  </div>`;
}

// ================= SINERGIAS =================
export function synergy() {
  const T = S.T;
  const lane = (a, b, name) => { const c = T.duo[a][b]; return `<div class="lane"><div class="lane-p">${pimg(a, 'md')}<span class="plus">+</span>${pimg(b, 'md')}</div>${gem(name, c.g ? c.w / c.g : 0, c.g)}</div>`; };
  const lanes = `<div class="lanes">${lane(3, 4, 'Línea de bot')}${lane(2, 1, 'Mid + Jungla')}${lane(0, 1, 'Top + Jungla')}${lane(1, 4, 'Jungla + Support')}</div>`;

  const duos = T.duoList.filter((d) => d.g >= 2).map((d) => `<div class="hrow big">${pimg(d.i, 'xs')}<span class="plus">+</span>${pimg(d.j, 'xs')}<span class="grow">${esc(pname(d.i))} · ${esc(pname(d.j))}</span>${bar(d.wr, { h: 8 })}<b style="color:${wrColor(d.wr)}">${pct(d.wr)}</b>${sampleBadge(d.w, d.g)}<em>${d.g}</em></div>`).join('') || empty();

  const combo = (c) => `<div class="combo"><div class="cb-p">${cimg(c.a.id, 'lg')}<i>+</i>${cimg(c.b.id, 'lg')}</div><h5>${esc(champ(c.a.id).name)} + ${esc(champ(c.b.id).name)}</h5><small>${esc(pname(c.a.pi))} · ${esc(pname(c.b.pi))}</small><div class="cb-s"><b style="color:${wrColor(c.wr)}">${pct(c.wr)}</b>${sampleBadge(c.w, c.g)}<span>${c.g} partidas</span></div></div>`;
  const best = T.bestCombos.length ? `<div class="combos">${T.bestCombos.map(combo).join('')}</div>` : empty('Aún no hay combos repetidos suficientes.');
  const worst = T.worstCombos.length ? `<div class="combos sm">${T.worstCombos.map(combo).join('')}</div>` : empty('Ningún combo claramente negativo. ¡Bien!');
  const sizes = cols(T.sizes.map((s) => ({ ...s, label: `${s.n} jug.` })));

  return `${synergyPanel(S.T.games)}
  ${panel('Ranking de dúos', 'Win rate juntos', duos)}
  ${panel('Dúos de línea', '', lanes)}
  ${panel('Mejores combos de campeones', 'Parejas de campeones con más victorias (mín. 2 partidas)', best)}
  <div class="grid g2">${panel('Combos a evitar', 'Menos de 45% en 3+ partidas', worst)}${panel('Más gente, más victorias', 'Win rate según jugadores premade', sizes)}</div>`;
}

// ================= CAMPEONES =================
// El panteón: cartas con el arte de cada campeón; la central es la elegida (por defecto, el mejor pick de confianza)
function pantheon(pi, pl, p, role) {
  const list = pl.champs.slice(0, 10);
  if (!list.length) return panel(`Campeones de ${esc(p.gameName)}`, '', empty());
  S.pth = S.pth || {};
  let si = list.findIndex((c) => c.id === S.pth[role]);
  if (si < 0) si = Math.max(0, list.findIndex((c) => c.g >= 4 && c.wr >= 0.58));
  const sel = list[si], n = list.length, win = n >= 5 ? [-2, -1, 0, 1, 2].map((d) => list[(si + d + n) % n]) : list;
  const prof = (c) => champProfile(pi, c.id);
  const tone = (c, P) => (c.g >= 3 && c.wr <= 0.4) || P.delta <= -0.04 ? 'r' : P.delta >= 0.03 || (c.g >= 4 && c.wr >= 0.58) ? 't' : 'n';
  const rib = (c) => (c.g >= 4 && c.wr >= 0.58 ? ['Pick de confianza', ''] : c.g >= 3 && c.wr <= 0.4 ? ['Evitar', 'r'] : c.g < 4 && c.g >= 2 && c.wr >= 0.66 ? ['Prometedor', ''] : null);
  const cards = win.map((c) => {
    const P = prof(c), t = tone(c, P), on = c.id === sel.id, r = rib(c);
    return `<button class="pth-c ${t} ${on ? 'on' : ''}" data-pn="${c.id}" style="--bg:url('${splash(c.id, 'loading')}')" title="${esc(champ(c.id).name)}">
      ${r && (on || r[1]) ? `<span class="pth-rib ${r[1]}">${r[0]}</span>` : ''}${on && P.exec != null ? `<span class="pth-gem"><i>${Math.round(P.exec)}</i></span>` : ''}
      <span class="pth-i"><b>${esc(champ(c.id).name)}</b><em style="color:${wrColor(c.wr)}">${pct(c.wr)}</em><small>${c.g} ${c.g === 1 ? 'partida' : 'partidas'} · ${sgn(P.delta)}</small></span></button>`;
  }).join('');
  const SP = prof(sel);
  const rest = list.filter((c) => !win.includes(c)).map((c) => { const t = tone(c, prof(c)); return `<button class="pth-d ${t}" data-pn="${c.id}">${cimg(c.id, 'lg')}</button>`; }).join('');
  const stat = (val, lab, col) => `<div><b${col ? ` style="color:${col}"` : ''}>${val}</b><small>${lab}</small></div>`;
  const nav = list.length > 5 ? `<div class="pth-dock"><span>Los demás</span>${rest}<span>Rojo = a evitar · verde = rinde</span></div>` : '';
  return `<section class="pth" style="--sp:url('${splash(sel.id)}')"><div class="pth-bg"></div>
    <header class="pth-h"><div class="kick">Campeones · el panteón de ${esc(p.gameName)}</div><h2>Con quién ganáis… y con quién no</h2><p>${ROLE_NAME[role]} · ${list.length} campeones jugados · ordenados por lo que aportan</p></header>
    <div class="pth-row">${cards}</div>
    <div class="pth-st">${stat(pct(sel.wr), 'Victorias', wrColor(sel.wr))}${stat(sgn(SP.delta), 'Sobre tu media', SP.delta >= 0 ? 'var(--gold)' : 'var(--loss)')}${stat(SP.exec != null ? Math.round(SP.exec) + '/100' : '—', 'Tu nivel')}${stat(f1(sel.kda, 1) + ' · ' + f1(sel.csm), 'KDA · CS/min')}</div>${nav}</section>`;
}
export function champions() {
  const T = S.T, role = S.role, pi = ROLES.indexOf(role) >= 0 ? S.profiles.findIndex((p) => p.role === role) : 0;
  const p = S.profiles[pi], pl = T.players[pi];
  const tabs = ROLES.map((r) => { const i = S.profiles.findIndex((q) => q.role === r); return `<button class="ptab ${r === role ? 'on' : ''}" data-role="${r}" style="--accent:${acc(i)}">${pimg(i, 'sm')}<span><b>${ROLE_NAME[r]}</b><small>${esc(pname(i))}</small></span></button>`; }).join('');
  const pth = pantheon(pi, pl, p, role);

  const played = new Set(pl.champs.filter((c) => c.g >= 3).map((c) => c.id));
  const hidden = (p.mastery || []).filter((m) => !played.has(m.championId)).slice(0, 5).map((m) => {
    const c = pl.champs.find((x) => x.id === m.championId);
    return `<div class="hid">${cimg(m.championId, 'lg')}<div><b>${esc(champ(m.championId).name)}</b><small>${(m.points / 1000).toFixed(0)}k pts de maestría · ${c ? c.g + ' partidas' : 'sin partidas'}</small></div></div>`;
  }).join('') || empty('Sin datos');

  const row = (c, extra = '') => `<div class="hrow">${cimg(c.id, 'sm')}<span>${esc(champ(c.id).name)}</span>${extra || bar(c.wr, { h: 6 })}<b style="color:${wrColor(c.wr)}">${pct(c.wr)}</b><em>${c.g}</em></div>`;
  const nem = T.nemesis.length ? T.nemesis.map((c) => row(c)).join('') : empty('Sin rivales repetidos');
  const easy = T.easy.length ? T.easy.map((c) => row(c)).join('') : empty('Sin rivales repetidos');
  const ban = T.bannedAgainst.length ? T.bannedAgainst.map((b) => `<div class="hrow">${cimg(b.id, 'sm')}<span>${esc(champ(b.id).name)}</span>${bar(b.rate, { h: 6, color: 'var(--gold)' })}<b>${pct(b.rate)}</b><em>${b.n}</em></div>`).join('') : empty();
  const bans = T.bannedByUs.length ? `<div class="chips">${T.bannedByUs.map((b) => `<span class="chip">${cimg(b.id, 'xs')}${esc(champ(b.id).name)} <em>${b.n}</em></span>`).join('')}</div>` : empty();

  const prof = new Map();
  pl.champs.forEach((c) => prof.set(c.id, champProfile(pi, c.id)));
  (p.mastery || []).filter((m) => playsRole(m.championId, p.role)).slice(0, 8).forEach((m) => { if (!prof.has(m.championId)) prof.set(m.championId, champProfile(pi, m.championId)); });
  const allp = [...prof.values()];
  const worth = allp.filter((x) => x.verdict === 'strong' || (x.g >= 3 && x.delta >= 0.03)).sort((a, b) => b.delta - a.delta).slice(0, 5);
  const tryit = allp.filter((x) => x.g < 4 && x.mas && x.mas.points >= 100000 && x.verdict !== 'risk').sort((a, b) => b.mas.points - a.mas.points).slice(0, 4);
  const avoidp = allp.filter((x) => x.verdict === 'risk').sort((a, b) => a.delta - b.delta).slice(0, 4);
  const parts = (n) => `${n} ${n === 1 ? 'partida' : 'partidas'}`;
  const vrow = (x, note) => `<div class="vrow">${cimg(x.id, 'md')}<div><b>${esc(champ(x.id).name)}</b><small>${note}</small></div>${x.g >= 3 ? `<div class="vr-r"><b style="color:${wrColor(x.sm)}">${pct(x.sm)}</b><small class="${x.delta >= 0 ? 'up' : 'dn'}">${sgn(x.delta)}</small></div>` : `<div class="vr-r"><b style="color:var(--mut)">—</b><small>${x.g ? 'pocas partidas' : 'sin partidas'}</small></div>`}</div>`;
  const vcol = (title, cls, rows, none) => `<div class="vcol ${cls}"><h4>${title}</h4>${rows.length ? rows.join('') : '<div class="empty sm">' + none + '</div>'}</div>`;
  const verdict = `<div class="vgrid">${vcol('Merece la pena jugar', 'good', worth.map((x) => vrow(x, `${parts(x.g)} · ${pct(x.wr)} real · tu nivel ${Math.round(x.exec ?? 0)}/100`)), 'Aún no hay campeones con ventaja clara sobre su media.')}
    ${vcol('Merece la pena probar', 'tip', tryit.map((x) => vrow(x, `${Math.round(x.mas.points / 1000)}k de maestría · ${x.g ? `solo ${parts(x.g)}` : 'sin partidas'}`)), 'Sin campeones de alta maestría pendientes de explotar.')}
    ${vcol('Mejor evitar', 'bad', avoidp.map((x) => vrow(x, `${parts(x.g)} · ${pct(x.wr)} real`)), 'Ningún campeón con rendimiento claramente bajo.')}</div>
    <p class="hint">Win rate estimado suavizado hacia la media del jugador (${pct(pl.a.wr)}). La diferencia en pp indica cuánto rinde mejor o peor que su media con ese campeón.</p>`;
  const SI = splitInsights(pi);
  const srow = (r, note) => `<div class="vrow">${cimg(r.id, 'md')}<div><b>${esc(champ(r.id).name)}</b><small>${note}</small></div><div class="vr-r"><b style="color:${r.solo.g ? wrColor(r.solo.wr) : 'var(--mut)'}">${r.solo.g ? pct(r.solo.wr) : '—'}</b><small>Solo Q</small></div><div class="vr-r"><b style="color:${r.norm.g ? wrColor(r.norm.wr) : 'var(--mut)'}">${r.norm.g ? pct(r.norm.wr) : '—'}</b><small>Normales</small></div><div class="vr-r"><b style="color:${r.prem.g ? wrColor(r.prem.wr) : 'var(--mut)'}">${r.prem.g ? pct(r.prem.wr) : '—'}</b><small>Premade</small></div></div>`;
  const splitHtml = `<div class="vgrid">${vcol('Listos para llevar a premade', 'good', SI.ready.map((r) => srow(r, `${parts(r.ind.g)} en solitario (Solo Q y normales) · ${r.prem.g} en premade`)), 'Ningún campeón con buen Solo Q y sin probar en premade.')}
    ${vcol('Rinden peor en premade', 'bad', SI.gap.map((r) => srow(r, `${Math.round((r.ind.wr - r.prem.wr) * 100)} pp menos en premade`)), 'Sin diferencias grandes entre Solo Q y premade.')}
    ${vcol('A trabajar (solo premade, mal)', 'tip', SI.work.map((r) => srow(r, `${parts(r.prem.g)} en premade, casi ninguna en solitario`)), 'Nada pendiente.')}</div>
    <p class="hint">En solitario = partidas de Solo/Dúo y normales jugadas sin acompañantes del equipo. Premade = partidas con 2+ del equipo. Útil para decidir qué campeón probar, entrenar o llevar a vuestros drafts.</p>`;
  return `<div class="ptabs">${tabs}</div>
    ${pth}
    ${panel(`Qué debería jugar ${esc(p.gameName)}`, 'Veredicto por campeón, comparado con su propio rendimiento medio', verdict)}
    ${panel('En solitario vs Premade', 'Cómo rinde cada campeón por su cuenta (Solo Q y normales) y en equipo', splitHtml)}
    <div class="grid g2">${panel('Talento sin explotar', 'Alta maestría, poco jugados en equipo', `<div class="hids">${hidden}</div>`)}
      ${panel('Vuestros bans habituales', 'Lo que más baneáis', bans)}</div>
    <div class="grid g3">${panel('Bestias negras', 'Rivales contra los que peor ganáis', nem)}${panel('Presas fáciles', 'Rivales contra los que mejor ganáis', easy)}${panel('Os baneán a menudo', '% de partidas en que el rival los banea', ban)}</div>`;
}

// ================= PARTIDAS =================
export function matches() {
  const list = S.T.team.slice(0, 40);
  if (!list.length) return empty();
  return `<div class="mlist">${list.map((m) => {
    const mem = m.members.map((x) => `<div class="mm">${cimg(x.p.championId, 'md')}<small>${esc(pname(x.pi))}</small></div>`).join('');
    return `<article class="mrow ${m.win ? 'w' : 'l'}" data-match="${m.id}" title="Pulsa para ver el análisis de la partida">
      <div class="mr-res"><b>${m.win ? 'VICTORIA' : 'DERROTA'}</b><small>${QUEUES[m.queue] || 'Partida'} · ${ago(m.start)}</small><small>${mmss(m.dur)}</small></div>
      <div class="mr-team">${mem}</div>
      <div class="mr-vs">VS</div><div class="mr-en">${m.enemies.map((e) => cimg(e.championId, 'sm')).join('')}</div>
      <div class="mr-n"><b>${m.n}</b><small>premade</small></div>
      <div class="mr-go">Analizar ▸</div></article>`;
  }).join('')}</div>`;
}

// ================= MACRO =================
export function macro() {
  const T = S.T, o = T.obj;
  const names = { dragon: 'Dragones', baron: 'Barones', herald: 'Heraldos', grubs: 'Larvas del Vacío', tower: 'Torres', inhib: 'Inhibidores' };
  const orows = Object.keys(names).map((k) => { const a = o.avg[k], e = o.enemy[k], mx = Math.max(a, e, 0.1); return `<div class="orow"><span>${names[k]}</span><div class="ob"><i style="width:${a / mx * 100}%;background:var(--win)"></i></div><b>${f1(a)}</b><div class="ob r"><i style="width:${e / mx * 100}%;background:var(--loss)"></i></div><b class="dim">${f1(e)}</b></div>`; }).join('');
  const firsts = Object.values(o.first).map((f) => `<div class="first"><h5>${f.label}</h5><div class="fr"><div><b style="color:${wrColor(f.wrYes)}">${isNaN(f.wrYes) ? '–' : pct(f.wrYes)}</b><small>Si lo conseguís (${f.yes})</small></div><div><b style="color:${wrColor(f.wrNo)}">${isNaN(f.wrNo) ? '–' : pct(f.wrNo)}</b><small>Si no (${f.no})</small></div></div></div>`).join('');
  return `${macroCoachHtml()}${sugTrackHtml()}<div class="grid g2">
    ${panel('Control de objetivos', 'Media por partida · <span style="color:var(--win)">vosotros</span> vs <span style="color:var(--loss)">rival</span>', `<div class="orows">${orows}</div>`)}
    ${panel('Si consigues el primero…', 'Win rate según quién toma el primer objetivo', `<div class="firsts">${firsts}</div>`)}
  </div>
  ${panel('Ritmo de partida', 'Win rate según duración', cols(T.dur))}`;
}

// ================= AJUSTES =================
export function settings(cfg) {
  return `<div class="grid g2">
    ${panel('API de Riot', 'Conexión con los datos reales', `
      <label class="fld"><span>Development / Personal API Key</span><input id="apikey" type="password" value="${esc(cfg.apiKey)}" spellcheck="false" placeholder="${cfg.embeddedKey ? 'Usando la clave incluida en el programa' : 'RGAPI-…'}"></label>
      <label class="fld"><span>Región</span><select id="platform">${['euw1', 'eun1', 'na1', 'kr', 'br1', 'la1', 'la2', 'tr1', 'jp1'].map((r) => `<option ${cfg.platform === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      <div class="btns"><button class="btn gold" data-act="save">Guardar y recargar datos</button><button class="btn" data-act="demo">Ver datos DEMO</button><button class="btn" data-act="devkey">Abrir portal de Riot</button></div>
      <p class="hint">Las <b>Development API Keys caducan cada 24 h</b>. Si ves el aviso de key inválida, genera una nueva en el portal y pégala aquí. La clave solo se guarda en tu equipo.</p>`)}
    ${panel('Jugadores', 'Cuentas analizadas (nombre de invocador y tag)', (cfg.players || []).map((p, i) => `<div class="pedit"><span class="pe-r">${roleGlyph(p.role)}<select class="sel xs" data-mainrole="${i}" title="Su posición habitual">${ROLES.map((r) => `<option value="${r}" ${p.role === r ? 'selected' : ''}>${ROLE_NAME[r]}</option>`).join('')}</select></span><input class="pe-n" id="pn${i}" value="${esc(p.gameName)}" spellcheck="false" placeholder="Nombre"><span class="pe-h">#</span><input class="pe-t" id="pt${i}" value="${esc(p.tagLine)}" spellcheck="false" placeholder="Tag"></div>`).join('') + `<div class="btns" style="margin-top:12px"><button class="btn primary" data-act="save-players">Guardar jugadores y recargar</button></div><p class="hint">Al cambiar la posición de alguien, quien la tenía pasa a la que deja y la app se recarga. Sus estadísticas cuentan las partidas jugadas en su posición. Para cambiar de jugador, edita su nombre y tag.</p>`)}
    ${panel('Banquillo', 'Suplentes para cuando falta gente', `${[...(cfg.bench || []), { gameName: '', tagLine: '' }].map((p) => `<div class="pedit bench-row"><input class="pe-n" value="${esc(p.gameName)}" spellcheck="false" placeholder="Nombre del suplente"><span class="pe-h">#</span><input class="pe-t" value="${esc(p.tagLine)}" spellcheck="false" placeholder="Tag"></div>`).join('')}
      <div class="btns" style="margin-top:12px"><button class="btn primary" data-act="save-bench">Guardar banquillo y recargar</button></div>
      <p class="hint">Guarda para que aparezca otra fila vacía; borra el nombre para quitar a alguien. Quién juega cada puesto hoy se elige pulsando tu nombre, arriba a la derecha → «Alineación de hoy». El suplente toma la posición del puesto que ocupa.</p>`)}
    ${panel('Champ select en vivo (opcional)', 'Lee tu cliente de League en local', `
      <label class="bd-ck"><input type="checkbox" data-act="lcu-toggle" ${cfg.lcuEnabled ? 'checked' : ''}> Rellenar el Draft con mi champ select</label>
      <label class="bd-ck"><input type="checkbox" data-act="lcu-hover" ${cfg.lcuHover !== false ? 'checked' : ''}> Al elegir mi campeón en el Draft, preseleccionarlo en el juego</label>
      <p class="hint">Va <b>activado por defecto</b> (puedes quitarlo). Usa la API local del cliente (127.0.0.1) y, cuando empieza un champ select, te lleva solo a la pantalla de Draft. De la partida solo toma <b>campeones y posiciones</b>: no lee nombres de nadie. Solo <b>escribe</b> cuando tú lo pides: preselecciona tu campeón (nunca lo bloquea ni banea) y, con los botones de «Runas y build», pone hechizos, una página de runas y un set de objetos propio de la app, sin tocar los tuyos. Las runas <b>sustituyen la página que tengas puesta</b>. No se envía nada fuera de tu equipo. Riot indica que esta API del cliente <b>no está oficialmente soportada</b> y que los desarrolladores deben avisarles antes de publicar una app que la use: si no aceptas ese riesgo, desmárcalo. Si League no está en C:\\Riot Games, la carpeta se puede indicar en el archivo de configuración (lolPath).</p>`)}
    ${panel('Música del champ select', 'Suena de fondo mientras eliges campeón', `
      <label class="bd-ck"><input type="checkbox" data-act="music-toggle" ${S.music && S.music.on ? 'checked' : ''}> Poner música durante el champ select</label>
      <label class="fld"><span>Volumen</span><select data-music="vol">${[0.1, 0.2, 0.35, 0.5, 0.7, 1].map((v) => `<option value="${v}" ${S.music && Math.abs(S.music.vol - v) < 0.01 ? 'selected' : ''}>${Math.round(v * 100)} %</option>`).join('')}</select></label>
      <div class="btns"><button class="btn" data-act="music-test">Probar</button><button class="btn" data-act="music-dir">Abrir la carpeta de música</button></div>
      <p class="hint">${S.music && S.music.found ? `Pista encontrada: <b>${esc(S.music.name)}</b>. ` : S.music && S.music.found === false ? '<b>No hay ninguna pista todavía.</b> ' : ''}La app <b>no incluye ni descarga música</b>: copia tu propio archivo (mp3, ogg, m4a, wav, flac u opus) en la carpeta «musica» y suena en bucle, con fundido, mientras dura el champ select. Si hay varios se usa el primero por orden alfabético. Ese archivo se queda en tu equipo y no se sube al repositorio. Para ver cómo suena sin estar en partida usa «Simular un champ select».</p>`)}
    ${ogSettingsHtml(cfg)}
    ${panel('Probador', 'Prueba el draft y el sonido sin estar en partida', `
      <div class="btns"><button class="btn gold" data-act="sim-start">Simular un champ select</button><button class="btn" data-act="sim-stop">Parar simulación</button><button class="btn" data-act="voice-test">Probar la voz del coach</button><button class="btn" data-view="rec">Probar micrófono y grabación</button></div>
      <p class="hint">«Simular» te lleva al Draft y va revelando baneos y picks de las dos líneas cada pocos segundos, como si estuvieras en una partida de verdad, para que veas las sugerencias, los avisos de adaptación y los colores. Si sois 5 saldrá la elección inicial del equipo. «Probar la voz» lee en alto una sugerencia de ejemplo.${S.lcu && S.lcu.sim && S.lcu.sim.on ? ' <b>Simulación en marcha…</b>' : ''}</p>`)}
    ${panel('Datos e historial', 'Sincronización y caché', `<p class="hint" style="margin-top:0">Data Dragon v${esc(S.ver)} · ${S.matches.length} partidas cargadas (la más antigua: ${S.matches.length ? new Date(Math.min(...S.matches.map((m) => m.start))).toLocaleDateString('es-ES') : '–'}) · ${S.demo ? 'modo DEMO' : 'datos reales de Riot'}${S.sync && S.sync.running ? ` · sincronizando ${S.sync.done}/${S.sync.total}` : ''}.</p>
      <div class="btns"><button class="btn" data-act="refresh">Buscar partidas nuevas</button><button class="btn" data-act="rebuild">Reconstruir historial completo</button><button class="btn" data-act="toggle-dock">${S.dockHidden ? 'Mostrar' : 'Ocultar'} al coach</button></div>
      <p class="hint">«Reconstruir» vuelve a descargar todas las partidas (tarda mucho con la dev key) y sirve para rellenar runas y objetos en partidas antiguas. Para uso normal basta con «Buscar partidas nuevas».</p>`)}
  </div>`;
}

// ---------- runas y objetos (solo partidas descargadas con esos datos) ----------
function runesPanel(pi) {
  const pl = S.T.players[pi], list = pl.list.filter((it) => it.p.perk);
  if (!list.length) return panel('Runas y objetos', 'Disponible en partidas nuevas', '<div class="empty sm">Aún no hay datos de runas ni objetos: se guardan en las partidas descargadas desde esta versión. Se irán rellenando solos, o usa «Reconstruir historial» en Ajustes.</div>');
  const rk = new Map(), items = new Map();
  for (const { p } of list) {
    const e = rk.get(p.perk) || { g: 0, w: 0 }; e.g++; if (p.win) e.w++; rk.set(p.perk, e);
    for (const id of p.items || []) items.set(id, (items.get(id) || 0) + 1);
  }
  const runes = [...rk.entries()].sort((a, b) => b[1].g - a[1].g).slice(0, 4).map(([id, e]) => {
    const r = S.runes[id];
    return `<div class="hrow">${r ? `<img class="cimg sm" src="https://ddragon.leagueoflegends.com/cdn/img/${r.icon}" alt="">` : ''}<span>${esc(r ? r.name : 'Runa ' + id)}</span>${bar(e.w / e.g, { h: 6 })}<b style="color:${wrColor(e.w / e.g)}">${pct(e.w / e.g)}</b>${sampleBadge(e.w, e.g)}<em>${e.g}</em></div>`;
  }).join('');
  const top = [...items.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => `<div class="item" title="${esc((S.items[id] && S.items[id].name) || 'Objeto ' + id)} · en ${n} de ${list.length} partidas"><img src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/item/${id}.png" alt=""><small>${Math.round((n / list.length) * 100)}%</small></div>`).join('');
  return panel('Runas y objetos', `${list.length} de ${pl.list.length} partidas con datos`, `<h4 class="sub-h">Runa principal</h4>${runes}<h4 class="sub-h" style="margin-top:12px">Objetos más frecuentes al final</h4><div class="items">${top}</div>`);
}
