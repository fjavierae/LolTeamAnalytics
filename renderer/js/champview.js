// Enciclopedia de campeones: ficha oficial (Data Dragon + Community Dragon), cambios de parche, datos pro y vuestra experiencia.
import { S, ROLES, ROLE_NAME, esc, pct, f1, champ, cimg } from './core.js';
import { flexRoles } from './draftplan.js';
import { patchChampId, ensurePatches } from './patchview.js';
import { ensureBuilds, buildsFor, runeOf, itemOf } from './probuilds.js';
import { loadOtp, otpFor, spellName, otpProgText } from './otpbuilds.js';
import { loadOg, ogPanelHtml } from './opggdata.js';
import { champTacticHtml } from './champtactic.js';
import { lmPanelHtml, lmDetailHtml } from './lmdata.js';

const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;
S.ce = S.ce || { q: '', role: 'all', sel: null, data: {}, loading: false, error: '' };
const TAG_ES = { Tank: 'Tanque', Fighter: 'Luchador', Mage: 'Mago', Assassin: 'Asesino', Marksman: 'Tirador', Support: 'Soporte' };
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const DIRS = { up: ['↑ Mejora', 'good'], down: ['↓ Empeora', 'bad'], mixed: ['⇄ Mixto', 'warn'], adj: ['• Ajuste', 'mute'] };

// ---------- datos pro ----------
function proRoles(key) {
  const PM = S.PM;
  if (!PM) return [];
  return ROLES.map((role, r) => { const o = PM.st.cr.get(`${r}:${key}`) || { g: 0, w: 0 }; return { role, r, g: o.g, wr: o.g ? o.w / o.g : NaN }; }).filter((x) => x.g >= 5).sort((a, b) => b.g - a.g);
}
function proMatchups(key, r) {
  const PM = S.PM, pre = `${r}:${key}|`, rows = [];
  if (!PM) return { best: [], worst: [] };
  for (const [k, o] of PM.st.mu) if (k.startsWith(pre) && o.g >= 8) rows.push({ id: +k.slice(pre.length), g: o.g, wr: o.w / o.g, sm: (o.w + 6) / (o.g + 12) });
  rows.sort((a, b) => b.sm - a.sm);
  return { best: rows.slice(0, 5), worst: rows.slice(-5).reverse() };
}

// ---------- vuestros datos ----------
function mine(key) {
  const rows = [], perks = new Map(), items = new Map();
  S.profiles.forEach((p, i) => {
    const c = S.T.players[i].champs.find((x) => x.id === key);
    if (c) rows.push({ i, g: c.g, wr: c.wr, kda: c.kda, csm: c.csm });
    for (const { p: q } of S.T.players[i].list) if (q.championId === key) { if (q.perk) perks.set(q.perk, (perks.get(q.perk) || 0) + 1); for (const it of q.items || []) items.set(it, (items.get(it) || 0) + 1); }
  });
  return { rows, perks: [...perks.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3), items: [...items.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8), n: rows.reduce((s, r) => s + r.g, 0) };
}

const stars = (v, max = 10) => `<span class="ce-bar"><i style="width:${Math.min(100, (v / max) * 100)}%"></i></span>`;

function listView() {
  const E = S.ce, q = norm(E.q);
  const all = Object.values(S.champs).filter((c) => (E.role === 'all' || (c.tags || []).includes(E.role)) && (!q || norm(c.name).includes(q) || norm(c.nameEn).includes(q))).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const roles = `<div class="seg wrap"><button class="${E.role === 'all' ? 'on' : ''}" data-ce="role:all">Todos</button>${Object.keys(TAG_ES).map((t) => `<button class="${E.role === t ? 'on' : ''}" data-ce="role:${t}">${TAG_ES[t]}</button>`).join('')}</div>`;
  return panel('Campeones', `${all.length} campeones`, `<div class="ce-top"><input id="ceq" type="search" placeholder="Buscar campeón…" value="${esc(E.q)}" autocomplete="off">${roles}</div>
    <div class="ce-grid">${all.map((c) => `<button class="ce-c" data-ce="sel:${c.key}"><img class="ce-art" loading="lazy" src="https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${esc(c.id)}_0.jpg" alt="${esc(c.name)}"><small>${esc(c.name)}</small></button>`).join('') || '<div class="empty">Sin resultados.</div>'}</div>`);
}

// Runas, hechizos y objetos que usan los profesionales con este campeón (por posición) y contra cada rival
function buildsPanel(key, rerender) {
  ensureBuilds(rerender);
  const P = S.pb, T = 'Runas, hechizos y objetos de los profesionales';
  if (P.state === 'idle' || P.state === 'loading') return panel(T, '', `<div class="empty sm">Descargando partidas profesionales… <b id="pb-prog">${(P.rows || 0).toLocaleString('es-ES')} filas</b><br>La primera vez tarda unos 5-10 minutos (Leaguepedia limita las peticiones); sigue en segundo plano y queda guardado. Luego solo se descargan las partidas nuevas.</div>`);
  if (P.state === 'error') return panel(T, '', `<div class="empty sm">No se pudieron cargar: ${esc(P.error)}</div>`);
  const B = buildsFor(key);
  const attrib = `<p class="hint">Fuente: Leaguepedia (licencia CC BY-SA 3.0), ${P.games} partidas profesionales de los últimos 6 meses en ligas mayores${P.partial ? ' (<b>datos parciales</b>: la descarga se interrumpió; se reanudará)' : ''}. Son decisiones de <b>profesionales en un entorno coordinado</b>, no de jugadores de solo queue ni OTP, y el porcentaje solo indica lo que es habitual, no lo que es mejor.</p>`;
  if (!B.length) return panel(T, '', `<div class="empty sm">Menos de 8 partidas pro con este campeón en una misma posición: no hay muestra para decir qué usan.</div>${attrib}`);
  const pc = (v) => Math.round(v * 100) + '%';
  const runeChip = (name, extra = '') => { const r = runeOf(name); return `<span class="chip2 mute">${r && r.icon ? `<img class="cimg xs" src="https://ddragon.leagueoflegends.com/cdn/img/${r.icon}" alt=""> ` : ''}${esc(r && r.name ? r.name : name)}${extra}</span>`; };
  const sec = B.slice(0, 2).map((b) => {
    const k0 = runeOf(b.keystones[0] && b.keystones[0].k), why = k0 && k0.desc ? `<p class="hint"><b>Qué hace ${esc(k0.name)}:</b> ${esc(k0.desc)}</p>` : '';
    return `<h4 class="sub-h">${ROLE_NAME[b.role]} · ${b.n} partidas · ${pc(b.wr)} de victorias</h4>
      <div class="chips">${b.keystones.map((x) => runeChip(x.k, ` · ${pc(x.share)} (${pc(x.wr)} WR)`)).join('')}</div>${why}
      ${b.trees.length ? `<p class="hint">Árboles más habituales: ${b.trees.map((t) => `${esc(t.a)} + ${esc(t.b)} (${pc(t.share)})`).join(' · ')}</p>` : ''}
      ${b.page ? `<h4 class="sub-h">Página de runas más usada (${b.page.n} partidas, ${pc(b.page.share)})</h4><div class="chips">${b.page.runes.map((n) => runeChip(n)).join('')}</div>` : ''}
      <p class="hint"><b>Hechizos:</b> ${b.spells.map((x) => `${esc(x.k)} (${pc(x.share)})`).join(' · ')}</p>
      <h4 class="sub-h">Objetos que más acaban comprando</h4><div class="items">${b.items.map((x) => { const it = itemOf(x.k); return it ? `<div class="item" title="${esc(it.name)} · ${pc(x.share)} de las partidas"><img src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/item/${it.id}.png" alt=""><small>${pc(x.share)}</small></div>` : `<span class="chip2 mute">${esc(x.k)} · ${pc(x.share)}</span>`; }).join('')}</div>
      ${b.opp.length ? `<h4 class="sub-h">Contra cada rival de su línea (4+ partidas)</h4>${b.opp.map((o) => `<div class="hrow">${cimg(o.key, 'sm')}<span>${esc(champ(o.key).name)}</span><b>${pc(o.wr)}</b><em>${o.n} part.</em><small class="mu-g">${o.ks ? esc((runeOf(o.ks.k) || { name: o.ks.k }).name) : ''}${o.spells ? ' · ' + esc(o.spells.k) : ''}</small></div>`).join('')}` : ''}`;
  }).join('<hr class="divider">');
  return panel(T, 'Qué hacen los mejores jugadores y contra quién', `${sec}${attrib}`);
}

// Qué hacen los OTP de Master+ (API oficial de Riot, EUW, solo queue): datos propios de la app, solo agregados
function otpPanel(key, rerender) {
  loadOtp(rerender);
  const O = S.otp, T = 'Qué hacen los OTP';
  const running = !!(O.prog && !O.prog.error);
  const ctl = `<div class="btns" style="margin-top:10px">${running ? '<button class="btn" data-ce="otpstop">Pausar recogida</button>' : `<button class="btn primary" data-ce="otpstart">${O.rows ? 'Actualizar datos de OTP' : 'Recoger datos de OTP'}</button>`}</div>
    ${running ? `<p class="hint" id="otp-prog">${esc(otpProgText(O.prog))}</p>` : ''}${O.prog && O.prog.error ? `<p class="hint">${esc(O.prog.error)}</p>` : ''}`;
  const note = `<p class="hint">Fuente: API oficial de Riot. Se revisan los jugadores de Master, Gran Maestro y Aspirante de tu región y se cuenta como OTP a quien juega el mismo campeón en el 70 % o más de sus últimas 10 partidas de solo queue. Solo se guardan cifras (sin nombres). Tarda 1-2 horas en segundo plano, se puede pausar y se reanuda donde se quedó. Cuenta lo que hacen, no lo que es mejor.</p>`;
  if (!O.idx || !O.rows) return panel(T, 'Master+ en solo queue', `<div class="empty sm">${O.state === 'loading' ? 'Cargando…' : 'Todavía no hay datos de OTP.'}</div>${ctl}${note}`);
  const B = otpFor(key);
  if (!B.length) return panel(T, 'Master+ en solo queue', `<div class="empty sm">Hay ${O.rows} partidas de OTP recogidas, pero menos de 5 con este campeón en una misma posición: no hay muestra suficiente.</div>${ctl}${note}`);
  const pc = (v) => Math.round(v * 100) + '%';
  const runeChip = (id) => { const r = S.runes[id]; return `<span class="chip2 mute">${r && r.icon ? `<img class="cimg xs" src="https://ddragon.leagueoflegends.com/cdn/img/${r.icon}" alt=""> ` : ''}${esc(r ? r.name : 'Runa ' + id)}</span>`; };
  const sec = B.slice(0, 2).map((b) => {
    const k0 = S.runes[b.keystones[0] && b.keystones[0].k];
    return `<h4 class="sub-h">${ROLE_NAME[b.role]} · ${b.n} partidas de OTP · ${pc(b.wr)} de victorias${b.n < 15 ? ' · <b>muestra pequeña</b>' : ''}</h4>
      <div class="chips">${b.keystones.map((x) => runeChip(x.k).replace('</span>', ` · ${pc(x.share)} (${pc(x.wr)} WR)</span>`)).join('')}</div>${k0 && k0.desc ? `<p class="hint"><b>Qué hace ${esc(k0.name)}:</b> ${esc(k0.desc)}</p>` : ''}
      ${b.page ? `<h4 class="sub-h">Página de runas más usada (${b.page.n} partidas, ${pc(b.page.share)})</h4><div class="chips">${b.page.runes.map(runeChip).join('')}</div>` : ''}
      <p class="hint"><b>Hechizos:</b> ${b.spells.map((x) => `${esc(spellName(x.k))} (${pc(x.share)})`).join(' · ')}</p>
      <h4 class="sub-h">Objetos que más acaban comprando</h4><div class="items">${b.items.map((x) => { const it = S.items[x.k]; return it ? `<div class="item" title="${esc(it.name)} · ${pc(x.share)} de las partidas"><img src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/item/${x.k}.png" alt=""><small>${pc(x.share)}</small></div>` : ''; }).join('')}</div>
      ${b.opp.length ? `<h4 class="sub-h">Contra cada rival de su línea (3+ partidas)</h4>${b.opp.map((o) => `<div class="hrow">${cimg(o.key, 'sm')}<span>${esc(champ(o.key).name)}</span><b>${pc(o.wr)}</b><em>${o.n} part.</em><small class="mu-g">${o.ks && S.runes[o.ks.k] ? esc(S.runes[o.ks.k].name) : ''}${o.spells ? ' · ' + esc(spellName(o.spells.k)) : ''}</small></div>`).join('')}` : ''}`;
  }).join('<hr class="divider">');
  return panel(T, `Master+ en solo queue · parches ${B[0].patches.join(', ')}`, `${sec}${ctl}${note}`);
}

function history(key) {
  const out = [];
  for (const [v, D] of Object.entries(S.pt && S.pt.data || {})) {
    const b = (D.champions || []).find((x) => patchChampId(x) === key);
    if (b) out.push({ v, date: D.date, b });
  }
  return out.sort((a, b) => parseFloat(b.v) - parseFloat(a.v));
}

function detail(key, rerender) {
  if (S.lm && S.lm.detail && S.lm.detail.key === key) return lmDetailHtml(rerender);
  const E = S.ce, c = champ(key), d = E.data[key];
  if (!d && !E.loading && !E.error) { // si falló no se reintenta solo en cada repintado
    E.loading = true; E.error = '';
    window.api.champGet(c.id).then((r) => { E.loading = false; if (r.ok) E.data[key] = r.data; else E.error = r.message || 'No se pudo cargar la ficha.'; rerender(); }).catch((e) => { E.loading = false; E.error = String(e); rerender(); });
    ensurePatches(8, rerender);
  }
  const back = '<div class="btns" style="margin-bottom:12px"><button class="btn" data-ce="back">‹ Todos los campeones</button></div>';
  const head = `<section class="ce-hero" style="background-image:linear-gradient(90deg,#0a0f1a 25%,rgba(10,15,26,.35)),url(https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${esc(c.id)}_0.jpg)"><div><h2>${esc(c.name)}</h2><p>${esc((d && d.title) || c.title || '')}</p><div class="chs2">${(c.tags || []).map((t) => `<span class="chip2 mute">${TAG_ES[t] || t}</span>`).join('')}${flexRoles(key).length >= 2 ? `<span class="chip2 ok" title="Se juega en varias posiciones en competición">Flex: ${flexRoles(key).map((r) => ROLE_NAME[r]).join(' / ')}</span>` : ''}</div></div></section>`;
  if (!d) return back + head + panel('Ficha', '', `<div class="empty">${E.error ? esc(E.error) + '<br>Necesita conexión la primera vez; luego queda guardada.' : 'Cargando la ficha…'}</div>${E.error ? '<button class="btn" data-ce="retry">Reintentar</button>' : ''}`);

  const ps = d.cd && d.cd.playstyle, tac = d.cd && d.cd.tactical;
  const hasInfo = d.info && (d.info.attack || d.info.defense || d.info.magic || d.info.difficulty); // Riot devuelve ceros en campeones nuevos
  const prof = `<div class="ce-prof">${hasInfo ? `<div><small>Ataque</small>${stars(d.info.attack)}</div><div><small>Defensa</small>${stars(d.info.defense)}</div><div><small>Magia</small>${stars(d.info.magic)}</div><div><small>Dificultad</small>${stars(d.info.difficulty)}</div>` : tac && tac.difficulty ? `<div><small>Dificultad</small>${stars(tac.difficulty, 3)}</div>` : ''}${ps ? `<div><small>Daño</small>${stars(ps.damage, 3)}</div><div><small>Aguante</small>${stars(ps.durability, 3)}</div><div><small>Control (CC)</small>${stars(ps.crowdControl, 3)}</div><div><small>Movilidad</small>${stars(ps.mobility, 3)}</div><div><small>Utilidad</small>${stars(ps.utility, 3)}</div>` : ''}</div>
    <p class="hint">${tac ? `Daño ${tac.damageType === 'kMagic' ? 'mágico' : tac.damageType === 'kPhysical' ? 'físico' : 'mixto'} · ataque ${tac.attackType === 'kRanged' ? 'a distancia' : 'cuerpo a cuerpo'} · ` : ''}Recurso: ${esc(d.resource)}. Fuente: Data Dragon y Community Dragon (parche ${esc(d.version)}).</p>`;

  const sp = (a) => `<div class="ce-sp"><div class="ce-k">${esc(a.key)}</div><div><b>${esc(a.name)}</b>${a.cooldown ? `<span class="chip2 mute">Enfr. ${esc(a.cooldown)} s</span>` : ''}${a.cost && !/^0 /.test(a.cost) ? `<span class="chip2 mute">${esc(a.cost)}</span>` : ''}${a.range && a.range !== 'self' ? `<span class="chip2 mute">Alcance ${esc(a.range)}</span>` : ''}<p>${esc(a.text)}</p></div></div>`;
  const abil = `<div class="ce-sp"><div class="ce-k">P</div><div><b>${esc(d.passive.name)}</b><span class="chip2 mute">Pasiva</span><p>${esc(d.passive.text)}</p></div></div>${d.spells.map(sp).join('')}<p class="hint">Los números por nivel y los escalados exactos cambian cada parche y no vienen fiables en los datos públicos: consúltalos en el juego.</p>`;

  const tips = `<div class="grid g2"><div><h4 class="sub-h">Si lo juegas</h4><ul class="ln-ul">${d.allytips.map((t) => `<li>${esc(t)}</li>`).join('') || '<li>Sin consejos oficiales.</li>'}</ul></div><div><h4 class="sub-h">Si lo tienes enfrente</h4><ul class="ln-ul">${d.enemytips.map((t) => `<li>${esc(t)}</li>`).join('') || '<li>Sin consejos oficiales.</li>'}</ul></div></div><p class="hint">Consejos oficiales de Riot (no dependen del parche actual).</p>`;

  const roles = proRoles(key);
  const mainR = roles[0] ? roles[0].r : -1, mu = mainR >= 0 ? proMatchups(key, mainR) : { best: [], worst: [] };
  const mrow = (x) => `<div class="hrow">${cimg(x.id, 'sm')}<span>${esc(champ(x.id).name)}</span><b>${pct(x.wr)}</b><em>${x.g} part.</em></div>`;
  const pro = roles.length ? `<div class="chips">${roles.map((r) => `<span class="chip2 mute">${ROLE_NAME[r.role]}: ${r.g} partidas pro · ${pct(r.wr)}</span>`).join('')}</div>
    ${mu.best.length ? `<div class="grid g2"><div><h4 class="sub-h">Mejores enfrentamientos en ${ROLE_NAME[ROLES[mainR]]} (pro)</h4>${mu.best.map(mrow).join('')}</div><div><h4 class="sub-h">Peores enfrentamientos (pro)</h4>${mu.worst.map(mrow).join('')}</div></div>` : '<p class="hint">Sin enfrentamientos con 8+ partidas pro.</p>'}<p class="hint">Partidas profesionales de los últimos 12 meses (Leaguepedia). Las muestras son pequeñas: usa «partidas» como guía de fiabilidad.</p>` : '<div class="empty sm">Sin partidas pro suficientes (5+) con este campeón, o el meta pro aún no ha cargado.</div>';

  const M = mine(key);
  const exp = M.n ? `<table class="tbl dense"><thead><tr><th>Jugador</th><th>Partidas</th><th>Win rate</th><th>KDA</th><th>CS/min</th></tr></thead><tbody>${M.rows.map((r) => `<tr><td>${esc(S.profiles[r.i].gameName)}</td><td>${r.g}</td><td>${pct(r.wr)}</td><td>${f1(r.kda, 2)}</td><td>${f1(r.csm)}</td></tr>`).join('')}</tbody></table>
    ${M.perks.length ? `<h4 class="sub-h">Runa principal que usáis</h4><div class="chips">${M.perks.map(([id, n]) => `<span class="chip2 mute">${S.runes[id] ? `<img class="cimg xs" src="https://ddragon.leagueoflegends.com/cdn/img/${S.runes[id].icon}" alt=""> ${esc(S.runes[id].name)}` : 'Runa ' + id} · ${n}</span>`).join('')}</div>` : ''}
    ${M.items.length ? `<h4 class="sub-h">Objetos que más acabáis con él</h4><div class="items">${M.items.map(([id, n]) => `<div class="item" title="${esc((S.items[id] && S.items[id].name) || '')} · ${n} partidas"><img src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/item/${id}.png" alt=""><small>${n}</small></div>`).join('')}</div>` : ''}
    <p class="hint">Solo con vuestras partidas: no son las runas óptimas, sino las que usasteis. Las más usadas en alto elo requieren una muestra mucho mayor y no están incluidas.</p>` : '<div class="empty sm">Nadie del grupo ha jugado este campeón en las partidas cargadas.</div>';

  const H = history(key);
  const hist = H.length ? H.map((h) => `<div class="ce-h"><b>Parche ${esc(h.v)}</b><span class="chip2 ${(DIRS[h.b.dir] || DIRS.adj)[1]}">${(DIRS[h.b.dir] || DIRS.adj)[0]}</span><small>${esc(h.date || '')}</small>${h.b.context ? `<p>${esc(h.b.context)}</p>` : ''}<ul class="pt-ul">${h.b.details.flatMap((x) => x.changes.map((ch) => `<li class="${ch.dir}"><b>${esc(x.group ? x.group + ' · ' + ch.label : ch.label)}</b>${ch.before ? `: <span class="pt-b">${esc(ch.before)}</span> ⇒ ${esc(ch.after)}` : ''}</li>`)).slice(0, 4).join('')}</ul></div>`).join('')
    : `<div class="empty sm">${S.pt && S.pt.histLoading ? 'Leyendo los últimos parches…' : 'Sin cambios en los últimos parches leídos.'}</div>`;

  const st = d.stats, row = (l, a, b, dec = 0) => `<tr><td>${l}</td><td>${(+a).toFixed(dec)}</td><td>${b ? '+' + (+b).toFixed(dec === 0 ? 1 : dec) : ''}</td></tr>`;
  const stats = `<table class="tbl dense"><thead><tr><th>Estadística</th><th>Nivel 1</th><th>Por nivel</th></tr></thead><tbody>${row('Vida', st.hp, st.hpperlevel)}${row('Regen. de vida', st.hpregen, st.hpregenperlevel, 1)}${row(esc(d.resource), st.mp, st.mpperlevel)}${row('Armadura', st.armor, st.armorperlevel, 1)}${row('Resistencia mágica', st.spellblock, st.spellblockperlevel, 1)}${row('Daño de ataque', st.attackdamage, st.attackdamageperlevel, 1)}${row('Velocidad de ataque', st.attackspeed, st.attackspeedperlevel / 100 * st.attackspeed, 3)}${row('Alcance', st.attackrange, 0)}${row('Velocidad de movimiento', st.movespeed, 0)}</tbody></table>`;

  return `${back}${head}${panel('Perfil', 'Cómo se juega', prof)}${panel('En una composición', 'Funciones, peleas y combos', champTacticHtml(key))}<div class="grid g2">${panel('Habilidades', 'Pasiva y Q W E R', abil)}<div class="stack">${panel('Consejos', 'Oficiales', tips)}${panel('Estadísticas base', '', stats)}</div></div>
    ${panel('Meta profesional', 'Dónde se juega y contra quién rinde', pro)}${(loadOg(rerender), ogPanelHtml(key))}${lmPanelHtml(key, rerender)}${otpPanel(key, rerender)}${buildsPanel(key, rerender)}${panel('Vuestra experiencia', 'Con vuestras partidas', exp)}${panel('Cambios de parche recientes', 'Notas oficiales', `<div class="ce-hist">${hist}</div>`)}`;
}

export function encycView(rerender) {
  const E = S.ce;
  return E.sel != null && S.champs[E.sel] ? detail(E.sel, rerender) : listView();
}
