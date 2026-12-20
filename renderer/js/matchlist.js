// Pestaña Partidas: patrones de victoria/derrota, filtros, búsqueda y etiquetas de cada partida.
import { S, QUEUES, esc, pct, champ, cimg, splash, pname, mmss, ago } from './core.js';
import { facts } from './facts.js';
import { wrColor } from './charts.js';
import { agg } from './analytics.js';

S.ml = S.ml || { res: 'all', tag: 'all', q: '', sort: 'date', limit: 40 };
S.ml.scope = S.ml.scope || 'team'; S.ml.who = S.ml.who || 'all';
const TAGS = {
  throw: ['Throw', 'bad', (m, f) => f.tl && f.throw],
  comeback: ['Remontada', 'good', (m, f) => f.tl && f.comeback],
  early: ['Muertes tempranas', 'warn', (m, f) => f.tl && f.earlyDeaths >= 3],
  obj: ['Objetivos tras muerte', 'warn', (m, f) => f.tl && f.preObj >= 2],
  fights: ['Peleas perdidas', 'warn', (m, f) => f.tl && f.fightsLost >= f.fightsWon + 2 && f.fightsLost >= 3],
  stomp: ['Victoria sólida', 'good', (m, f) => f.tl && m.win && f.trough > -1500 && m.mins < 30],
  behind: ['Desventaja a los 15', 'warn', (m, f) => f.tl && f.d[15] != null && f.d[15] <= -2000],
};
const tagsOf = (m) => { const f = facts(m); return Object.entries(TAGS).filter(([, t]) => t[2](m, f)).map(([k, t]) => ({ k, label: t[0], cls: t[1] })); };
const swing = (m) => { const f = facts(m); return f.tl ? Math.max(Math.abs(f.peak), Math.abs(f.trough)) : 0; };

// Solo cuenta como patrón lo que separa: 15 puntos o más entre victorias y derrotas. No entra «ir muy por delante o por detrás»,
// que es casi el propio resultado y no enseña nada
const PATTERN_GAP = 0.15;
const PATTERNS = [
  ['Por delante (+1.000) a los 15', (m, f) => f.d[15] != null && f.d[15] >= 1000],
  ['Por detrás (−2.000) a los 15', (m, f) => f.d[15] != null && f.d[15] <= -2000],
  ['3+ muertes antes del min 10', (m, f) => f.earlyDeaths >= 3],
  ['Os matan antes de 2+ objetivos', (m, f) => f.preObj >= 2],
  ['Ganáis más peleas de las que perdéis', (m, f) => f.fightsWon > f.fightsLost],
  ['Primer dragón vuestro', (m) => m.ourTeam.obj.firstDragon],
  ['Primera torre vuestra', (m) => m.ourTeam.obj.firstTower],
];

function patterns(list) {
  const withTl = list.filter((m) => facts(m).tl);
  if (withTl.length < 10) return '<div class="empty sm">Se necesitan 10+ partidas con línea temporal para detectar patrones.</div>';
  const lost = withTl.filter((m) => !m.win), won = withTl.filter((m) => m.win);
  const share = (arr, fn) => (arr.length ? arr.filter((m) => fn(m, facts(m))).length / arr.length : 0);
  if (!lost.length || !won.length) return '<div class="empty sm">Hacen falta victorias y derrotas para compararlas.</div>';
  const all = PATTERNS.map(([label, fn]) => { const w = share(won, fn), l = share(lost, fn); return { label, w, l, d: w - l }; });
  const losing = all.filter((r) => r.d <= -PATTERN_GAP).sort((a, b) => a.d - b.d), winning = all.filter((r) => r.d >= PATTERN_GAP).sort((a, b) => b.d - a.d);
  const flat = all.filter((r) => Math.abs(r.d) < PATTERN_GAP);
  const bar = (v, c) => `<div class="hrow"><div class="bar" style="height:6px"><i style="width:${v * 100}%;background:${c}"></i></div><b>${pct(v)}</b></div>`;
  const col = (rows) => (rows.length ? rows.map((r) => `<div class="pat"><span>${r.label}</span>${bar(r.l, 'var(--loss)')}${bar(r.w, 'var(--win)')}</div>`).join('') : '<div class="empty sm">Nada destaca con claridad.</div>');
  const top = losing[0] ? `<p class="hint"><b>Lo que más os separa al perder:</b> ${losing[0].label.toLowerCase()} (${pct(losing[0].l)} de las derrotas frente al ${pct(losing[0].w)} de las victorias).</p>` : '';
  const thrown = lost.filter((m) => facts(m).peak >= 3000).length;
  const lead = thrown ? `<p class="hint">En ${thrown} de ${lost.length} derrotas llegasteis a ir 3.000 de oro por delante: esas estaban en vuestra mano (filtro «Throw»).</p>` : '';
  return `<div class="grid g2"><div><h4 class="sub-h">Pasa más cuando perdéis</h4>${col(losing)}${top}${lead}</div>
    <div><h4 class="sub-h">Pasa más cuando ganáis</h4>${col(winning)}</div></div>
    <p class="hint">Barra roja: en vuestras ${lost.length} derrotas; azul: en vuestras ${won.length} victorias.${flat.length ? ` No separan (pasan casi igual ganando y perdiendo): ${flat.map((r) => `${r.label.toLowerCase()} (${pct(r.w)} / ${pct(r.l)})`).join(', ')}.` : ''}</p>`;
}

// Cómo va cada uno en sus partidas individuales (solo/dúo sin nadie más del grupo): tarjeta por jugador, se pulsa para filtrar
function soloCards(all) {
  const cards = S.profiles.map((p, i) => {
    const mine = all.filter((m) => m.members[0].pi === i).sort((a, b) => b.start - a.start);
    const a = agg(mine.map((m) => ({ m, p: m.members[0].p })));
    const form = mine.slice(0, 10).reverse().map((m) => `<i class="${m.win ? 'w' : 'l'}" title="${m.win ? 'Victoria' : 'Derrota'}"></i>`).join('');
    return `<button class="sg-c ${String(st_who()) === String(i) ? 'on' : ''}" data-ml="who:${i}" title="Ver solo las partidas individuales de ${esc(pname(i))}"><b>${esc(pname(i))}</b>
      ${a.g ? `<span class="sg-wr" style="color:${wrColor(a.wr)}">${pct(a.wr)}</span><small>${a.g} partidas · KDA ${a.kda.toFixed(2)}</small><span class="sg-f">${form}</span>` : '<small>Sin partidas individuales</small>'}</button>`;
  }).join('');
  return `<div class="sg-g">${cards}</div>`;
}
const st_who = () => S.ml.who;

const gold = (n) => (n >= 0 ? '+' : '−') + Math.abs(Math.round(n)).toLocaleString('es-ES');
// Quién eres en la partida: tú si estabas, si no el primero del grupo
const mine = (m) => m.members.find((x) => String(x.pi) === String(S.me)) || m.members[0];
const kdaOf = (x) => `${x.p.k}/${x.p.d}/${x.p.a}`;
function battle(m, label) {
  const x = mine(m), f = facts(m), tags = tagsOf(m), cls = m.win ? 'w' : 'l';
  const chips = [f.tl && f.d[15] != null ? `<span class="chip2 ${f.d[15] >= 0 ? 'good' : 'bad'}">Oro @15 ${gold(f.d[15])}</span>` : '', ...tags.map((t) => `<span class="chip2 ${t.cls}">${t.label}</span>`)].filter(Boolean).join('');
  const face = (e, c = '') => `<img class="bt-f ${c}" src="${splash(e.championId || e.p.championId, 'loading')}" alt="${esc(champ(e.championId || e.p.championId).name)}" title="${esc(champ(e.championId || e.p.championId).name)}" loading="lazy">`;
  return `<section class="bt ${cls}" data-match="${m.id}" style="--art:url('${splash(x.p.championId)}')"><div class="bt-art"></div>
    <div class="bt-k">${label}</div>
    <div class="bt-r">${m.win ? 'Victoria' : 'Derrota'}<small>${QUEUES[m.queue] || 'Partida'} · ${ago(m.start)} · ${mmss(m.dur)}</small></div>
    <div class="bt-w">${chips ? `<p>Lo que marcó la partida:</p>${chips}` : ''}<button class="btn primary" data-match="${m.id}">Analizar partida ▸</button></div>
    <div class="bt-t"><div><b>Vosotros</b>${m.members.map((y) => face(y, String(y.pi) === String(x.pi) ? 'me' : '')).join('')}</div><div class="e"><b>Rivales</b>${m.enemies.map((e) => face(e)).join('')}</div></div>
    <div class="bt-s"><div><b>${kdaOf(x)}</b><small>${esc(champ(x.p.championId).name)}</small></div><div><b>${(x.p.cs / Math.max(1, m.mins)).toFixed(1)}</b><small>CS/min</small></div>${f.tl && f.trough ? `<div><b>${gold(f.trough)}</b><small>Peor momento</small></div>` : ''}</div></section>`;
}

export function matchesView() {
  const st = S.ml, q = st.q.trim().toLowerCase(), solo = st.scope === 'solo';
  const all = solo ? S.T.games.filter((m) => m.n === 1) : S.T.team;
  const scopeBar = `<div class="mlf"><div class="seg">${[['team', 'En grupo'], ['solo', 'Individuales de cada uno']].map(([v, l]) => `<button class="${st.scope === v ? 'on' : ''}" data-ml="scope:${v}">${l}</button>`).join('')}</div>${solo ? '<span class="hint">Solo Q sin nadie más del grupo (las últimas de cada jugador).</span>' : ''}</div>`;
  if (!all.length) return `${scopeBar}<div class="empty big">${solo ? 'No hay partidas individuales con este filtro.' : 'No hay partidas con este filtro.'}</div>`;
  let list = all.filter((m) => (!solo || st.who === 'all' || String(m.members[0].pi) === String(st.who)) && (st.res === 'all' || (st.res === 'w') === m.win)
    && (st.tag === 'all' || tagsOf(m).some((t) => t.k === st.tag))
    && (!q || m.members.some((x) => champ(x.p.championId).name.toLowerCase().includes(q) || pname(x.pi).toLowerCase().includes(q)) || m.enemies.some((e) => champ(e.championId).name.toLowerCase().includes(q))));
  if (st.sort === 'swing') list = [...list].sort((a, b) => swing(b) - swing(a));
  else if (st.sort === 'long') list = [...list].sort((a, b) => b.dur - a.dur);
  const shown = list.slice(0, st.limit);
  const seg = (arr, key) => `<div class="seg">${arr.map(([v, l]) => `<button class="${st[key] === v ? 'on' : ''}" data-ml="${key}:${v}">${l}</button>`).join('')}</div>`;
  const tagBtns = [['all', 'Todas'], ...Object.entries(TAGS).map(([k, t]) => [k, t[0]])];
  const wins = all.filter((m) => m.win).length;
  const head = solo ? soloCards(all) : `<section class="panel"><header><h3>Patrones de vuestras partidas</h3><span>${all.length} partidas · ${wins}V ${all.length - wins}D · ${pct(wins / all.length)}</span></header>${patterns(all)}</section>`;
  const filters = `<div class="mlf">${seg([['all', 'Todas'], ['w', 'Victorias'], ['l', 'Derrotas']], 'res')}${seg([['date', 'Recientes'], ['swing', 'Mayor oscilación'], ['long', 'Más largas']], 'sort')}<input id="mlq" class="sel" type="search" placeholder="Buscar campeón o jugador…" value="${esc(st.q)}"></div>
    <div class="mlf"><div class="seg wrap">${tagBtns.map(([v, l]) => `<button class="${st.tag === v ? 'on' : ''}" data-ml="tag:${v}">${l}</button>`).join('')}</div></div>`;
  const rows = shown.slice(1).map((m) => {
    const x = mine(m), f = facts(m), tags = tagsOf(m).slice(0, 2);
    const sub = f.tl && f.d[15] != null ? `<small>Oro @15 ${gold(f.d[15])}</small>` : '';
    return `<article class="bt-m ${m.win ? 'w' : 'l'}" data-match="${m.id}" style="--art:url('${splash(x.p.championId)}')" title="Pulsa para ver el análisis de la partida"><i class="bt-ma"></i>
      <div class="bt-mr"><b>${m.win ? 'Victoria' : 'Derrota'}</b><small>${QUEUES[m.queue] || 'Partida'} · ${ago(m.start)} · ${mmss(m.dur)}</small>${sub}</div>
      <div class="bt-mk"><b>${kdaOf(x)}</b><small>${esc(champ(x.p.championId).name)}</small></div>
      <div class="bt-mt">${m.members.map((y) => cimg(y.p.championId, String(y.pi) === String(x.pi) ? 'md me' : 'md')).join('')}<span>VS</span>${m.enemies.map((e) => cimg(e.championId, 'sm')).join('')}</div>
      <div class="bt-mc">${tags.map((t) => `<span class="chip2 ${t.cls}">${t.label}</span>`).join('')}</div><div class="bt-mg">Analizar ▸</div></article>`;
  }).join('');
  const more = list.length > shown.length ? `<div class="btns" style="justify-content:center"><button class="btn" data-ml="more:1">Mostrar más (${list.length - shown.length} restantes)</button></div>` : '';
  const hero = shown.length ? battle(shown[0], st.sort === 'date' && st.res === 'all' && st.tag === 'all' && !q ? 'Partidas · la última batalla' : 'Partidas · la primera de la lista') : '';
  return `${scopeBar}${hero}${head}${filters}<div class="bt-list">${rows || (shown.length ? '' : '<div class="empty">Ninguna partida cumple los filtros.</div>')}</div>${more}`;
}

export function mlAction(a) {
  const [k, v] = a.split(':');
  if (k === 'more') S.ml.limit += 40;
  else if (k === 'who') { S.ml.who = S.ml.who === v ? 'all' : v; S.ml.limit = 40; }
  else { if (k === 'scope') S.ml.who = 'all'; S.ml[k] = v; S.ml.limit = 40; }
}
export { wrColor };
