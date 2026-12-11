// Pestaña Partidas: patrones de victoria/derrota, filtros, búsqueda y etiquetas de cada partida.
import { S, QUEUES, esc, pct, champ, cimg, pname, mmss, ago } from './core.js';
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

function patterns(list) {
  const withTl = list.filter((m) => facts(m).tl);
  if (withTl.length < 10) return '<div class="empty sm">Se necesitan 10+ partidas con línea temporal para detectar patrones.</div>';
  const lost = withTl.filter((m) => !m.win), won = withTl.filter((m) => m.win);
  const share = (arr, fn) => (arr.length ? arr.filter((m) => fn(m, facts(m))).length / arr.length : 0);
  const L = [
    ['Tiráis una ventaja de +3.000', share(lost, (m, f) => f.throw)],
    ['Perdéis 2.000+ a los 15 min', share(lost, (m, f) => f.d[15] != null && f.d[15] <= -2000)],
    ['3+ muertes antes del min 10', share(lost, (m, f) => f.earlyDeaths >= 3)],
    ['Os matan antes de 2+ objetivos', share(lost, (m, f) => f.preObj >= 2)],
    ['Perdéis más peleas de las que ganáis', share(lost, (m, f) => f.fightsLost > f.fightsWon)],
  ].sort((a, b) => b[1] - a[1]);
  const W = [
    ['Vais por delante a los 15 min', share(won, (m, f) => f.d[15] != null && f.d[15] >= 1000)],
    ['Primer dragón vuestro', share(won, (m) => m.ourTeam.obj.firstDragon)],
    ['Primera torre vuestra', share(won, (m) => m.ourTeam.obj.firstTower)],
    ['Ganáis más peleas de las que perdéis', share(won, (m, f) => f.fightsWon > f.fightsLost)],
    ['Remontada desde −3.000', share(won, (m, f) => f.comeback)],
  ].sort((a, b) => b[1] - a[1]);
  const row = (a, c) => a.map(([l, v]) => `<div class="hrow"><span style="min-width:230px">${l}</span><div class="bar" style="height:8px"><i style="width:${v * 100}%;background:${c}"></i></div><b>${pct(v)}</b></div>`).join('');
  return `<div class="grid g2"><div><h4 class="sub-h">En vuestras derrotas (${lost.length})</h4>${row(L, 'var(--loss)')}<p class="hint"><b>Patrón principal:</b> ${L[0][0].toLowerCase()} (${pct(L[0][1])} de las derrotas).</p></div>
    <div><h4 class="sub-h">En vuestras victorias (${won.length})</h4>${row(W, 'var(--win)')}<p class="hint"><b>Receta de victoria:</b> ${W[0][0].toLowerCase()} (${pct(W[0][1])} de las victorias).</p></div></div>`;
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
  const rows = shown.map((m) => {
    const mem = m.members.map((x) => `<div class="mm">${cimg(x.p.championId, 'md')}<small>${esc(pname(x.pi))}</small></div>`).join('');
    const f = facts(m), tags = tagsOf(m);
    const sub = f.tl ? `<small class="mr-s">${f.d[15] != null ? 'Oro @15: ' + (f.d[15] >= 0 ? '+' : '−') + Math.abs(Math.round(f.d[15])).toLocaleString('es-ES') : ''}${f.peak ? ' · Máx. ' + (f.peak >= 0 ? '+' : '−') + Math.abs(Math.round(f.peak)).toLocaleString('es-ES') : ''}</small>` : '';
    return `<article class="mrow ${m.win ? 'w' : 'l'}" data-match="${m.id}" title="Pulsa para ver el análisis de la partida">
      <div class="mr-res"><b>${m.win ? 'VICTORIA' : 'DERROTA'}</b><small>${QUEUES[m.queue] || 'Partida'} · ${ago(m.start)}</small><small>${mmss(m.dur)}</small>${sub}</div>
      <div class="mr-team">${mem}</div><div class="mr-vs">VS</div><div class="mr-en">${m.enemies.map((e) => cimg(e.championId, 'sm')).join('')}</div>
      ${solo ? `<div class="mr-n"><b>${m.members[0].p.k}/${m.members[0].p.d}/${m.members[0].p.a}</b><small>KDA ${((m.members[0].p.k + m.members[0].p.a) / Math.max(1, m.members[0].p.d)).toFixed(1)}</small></div>` : `<div class="mr-n"><b>${m.n}</b><small>premade</small></div>`}
      <div class="mr-go">${tags.map((t) => `<span class="chip2 ${t.cls}">${t.label}</span>`).join(' ')}<span class="mr-an">Analizar ▸</span></div></article>`;
  }).join('') || '<div class="empty">Ninguna partida cumple los filtros.</div>';
  const more = list.length > shown.length ? `<div class="btns" style="justify-content:center"><button class="btn" data-ml="more:1">Mostrar más (${list.length - shown.length} restantes)</button></div>` : '';
  return `${scopeBar}${head}${filters}<div class="mlist">${rows}</div>${more}`;
}

export function mlAction(a) {
  const [k, v] = a.split(':');
  if (k === 'more') S.ml.limit += 40;
  else if (k === 'who') { S.ml.who = S.ml.who === v ? 'all' : v; S.ml.limit = 40; }
  else { if (k === 'scope') S.ml.who = 'all'; S.ml[k] = v; S.ml.limit = 40; }
}
export { wrColor };
