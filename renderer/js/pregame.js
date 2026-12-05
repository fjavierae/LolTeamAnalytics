// Informe antes de la partida: al acabar el champ select, una pantalla completa con las dos composiciones, cómo se gana,
// qué vigilar, qué comprar, línea a línea (la bot siempre dúo contra dúo) y los enfriamientos del duelo.
import { S, ROLES, ROLE_NAME, esc, champ, cimg, pname, pct } from './core.js';
import { roleOf, inParty } from './analytics.js';
import { styleOf, planName, planIcon, advantage, contributes, coverage, fightProfile, nonsenseOf } from './plans.js';
import { womboOf } from './wombo.js';
import { LESSONS } from './learn.js';
import { compProfile, adviceAgainst } from './comp.js';
import { cooldownPanel } from './cooldowns.js';
import { ogLane } from './opggdata.js';
import { reportHtml } from './draftreport.js';
import { byRole } from './drafteval.js';

const HEALERS = ['Soraka', 'Aatrox', 'Vladimir', 'Sylas', 'Warwick', 'Swain', 'DrMundo', 'Nami', 'Sona', 'Seraphine', 'Yuumi', 'Lulu', 'Janna', 'Karma', 'Milio', 'Renata', 'Briar', 'Fiddlesticks', 'Olaf', 'Taric'];
const lesson = (k) => LESSONS.find((l) => l.id === k);
const sm = (o, K = 6) => (o.w + K * 0.5) / (o.g + K);

// qué le falta a un equipo, en palabras (solo hechos de la composición)
export function gaps(ids) {
  const C = compProfile(ids), out = [];
  if (C.n < 3) return out;
  const cv = Object.fromEntries(coverage(ids).map((x) => [x.key, x.level]));
  if (cv.front === 'no') out.push('no hay frontline: nadie aguanta el primer golpe');
  if (cv.engage === 'no') out.push('no hay engage fiable: cuesta forzar peleas');
  if (cv.dps === 'no') out.push('falta daño sostenido: las peleas largas os perjudican');
  if (C.ad >= 0.75) out.push('casi todo el daño es físico: con armadura os paran');
  if (C.ad <= 0.25) out.push('casi todo el daño es mágico: con resistencia mágica os paran');
  if (cv.poke === 'no') out.push('sin poke ni asedio: tirar torres defendidas costará');
  return out;
}

export function checklist(ours, theirs) {
  const A = coverage(ours), B = coverage(theirs), name = { ok: 'Cubierto', mid: 'A medias', no: 'No' };
  const cell = (x) => `<span class="chip2 ${x.level === 'ok' ? 'good' : x.level === 'mid' ? 'warn' : 'bad'}">${name[x.level]}</span> ${x.who.slice(0, 4).map((w) => `<span class="pg-w ${w.v >= 1 ? 'main' : ''}" title="${esc(champ(w.id).name)}: ${w.v >= 1 ? 'función principal' : w.v >= 0.5 ? 'secundaria' : 'condicionada'}">${cimg(w.id, 'xs')}</span>`).join('')}`;
  return `<section class="panel"><header><h3>Cobertura de funciones</h3><span>Borde dorado: función principal del campeón</span></header><table class="tbl dense"><thead><tr><th>Función</th><th>Vosotros</th><th>Rival</th></tr></thead><tbody>${A.map((x, i) => `<tr><td>${x.label}</td><td>${cell(x)}</td><td>${cell(B[i])}</td></tr>`).join('')}</tbody></table></section>`;
}

function compCard(title, ids, side) {
  const C = compProfile(ids), bad = nonsenseOf(ids), st = bad ? null : styleOf(ids), les = st && lesson(st.key);
  const who = ids.filter(Boolean).map((id) => { const c = st ? contributes(st.key, id) : []; return `<div class="pg-ch">${cimg(id, 'sm')}<span><b>${esc(champ(id).name)}</b><small>${c.length ? esc(c.join(' · ')) : 'no es de ese estilo'}</small></span></div>`; }).join('');
  const g = gaps(ids);
  return `<div class="pg-comp ${side}"><small>${title}</small><h3 class="${bad ? 'pg-bad' : ''}">${bad ? '✕ Sin sentido' : st ? `${planIcon(st.key)} ${esc(planName(st.key))}` : 'Mezcla, sin un estilo claro'}</h3>
    <p class="mu-g">${bad ? `No hay por dónde cogerlo: ${esc(bad.join('; '))}.` : les ? esc(les.idea) : 'Ninguna composición clásica encaja bien: jugad la fortaleza de cada línea en vez de forzar un guion.'}</p>
    <div class="pg-dmg" title="Reparto del daño"><i style="width:${Math.round(C.ad * 100)}%"></i></div><p class="pg-meta">Daño ${pct(C.ad)} físico · ${pct(C.ap)} mágico · ${C.tanky} frontline · ${C.engagers} iniciadores</p>
    ${who}${g.length ? `<ul class="pg-gap">${g.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`;
}

export function fights(ours, theirs) {
  const A = fightProfile(ours), B = fightProfile(theirs);
  const bar = (label, a, b, hint) => { const max = Math.max(5, a, b), d = a - b, text = Math.abs(d) < 0.75 ? 'parejo' : d > 0 ? 'mejor vosotros' : 'mejor ellos'; return `<div class="pg-f"><b>${label}</b><span class="pg-fb us"><i style="width:${(a / max) * 100}%"></i></span><em>${a.toLocaleString('es-ES')} – ${b.toLocaleString('es-ES')}</em><span class="pg-fb foe"><i style="width:${(b / max) * 100}%"></i></span><small class="${Math.abs(d) < 0.75 ? '' : d > 0 ? 'up' : 'dn'}">${text}</small><p>${hint(d)}</p></div>`; };
  const combo = (title, ids, side) => { const w = womboOf(ids); return `<div class="pg-wb ${side}"><small>${title}</small><h4>${w.label}</h4>${w.trio ? `<p class="mu-g"><b>${esc(w.trio.text)}.</b></p>` : ''}${w.chains.slice(0, 3).map((c) => `<div class="pg-ch">${cimg(c.setup, 'sm')}<i>›</i>${cimg(c.payoff, 'sm')}<span><b>${c.direct ? 'Sinergia directa' : 'Compatible'}</b><small>${esc(c.text)}</small></span></div>`).join('') || '<p class="mu-g">No hay quien prepare y otro que lo aproveche.</p>'}${w.level === 'real' ? `<p class="mu-g">Daño posterior: ${w.follow.map((id) => esc(champ(id).name)).join(', ')}.</p>` : ''}${side === 'foe' && w.level !== 'no' ? '<p class="mu-g"><b>Para pararlo:</b> no os agrupéis antes de que gasten la preparación y guardad el disengage para ese momento.</p>' : ''}</div>`; };
  return `<section class="panel"><header><h3>Peleas y wombo-combo</h3><span>Afinidad estimada, no una predicción</span></header>
    ${bar('Teamfight 5 contra 5', A.teamfight, B.teamfight, (d) => (d >= 0.75 ? 'Agrupad y buscad la pelea completa junto a objetivos.' : d <= -0.75 ? 'Evitad la pelea de cinco: separadles y pelead en grupos pequeños o asediad.' : 'La pelea grupal está igualada: decide quién entra mejor.'))}
    ${bar('Escaramuzas 2v2 y 3v3', A.skirmish, B.skirmish, (d) => (d >= 0.75 ? 'Buscad peleas pequeñas por visión y rotaciones tempranas.' : d <= -0.75 ? 'No aceptéis peleas pequeñas: moveos juntos.' : 'Escaramuzas igualadas: manda la ventaja de línea.'))}
    <div class="pg-vs">${combo('Vuestro combo', ours, 'us')}${combo('Su combo', theirs, 'foe')}</div></section>`;
}

function howToWin(ours, theirs) {
  const mess = nonsenseOf(ours), messFoe = nonsenseOf(theirs);
  const a = mess ? null : styleOf(ours), b = messFoe ? null : styleOf(theirs), la = a && lesson(a.key), lb = b && lesson(b.key);
  const adv = a && b ? advantage(a.key, b.key) : 0;
  const verdict = mess && messFoe ? 'Ninguno de los dos drafts tiene sentido: ganará quien juegue mejor sus líneas.'
    : mess ? 'Vuestro draft no tiene por dónde cogerse: no forcéis un guion, ganad líneas y objetivos tempranos y no regaléis peleas de cinco.'
    : messFoe ? 'Su draft no tiene sentido: jugad ordenados y forzad justo lo que les falta.'
    : !a || !b ? 'Alguno de los dos equipos no tiene un estilo claro, así que no hay ventaja de composición que contar.'
    : adv > 0 ? `En teoría vuestro estilo (${planName(a.key)}) le gana al suyo (${planName(b.key)}).`
      : adv < 0 ? `En teoría su estilo (${planName(b.key)}) le gana al vuestro (${planName(a.key)}): no peleéis a su manera.`
        : `${planName(a.key)} contra ${planName(b.key)}: ninguno tiene ventaja de partida; decide la ejecución.`;
  const C = compProfile(ours), E = compProfile(theirs);
  const generic = [
    C.engagers > E.engagers ? 'Tenéis más iniciación: buscad vosotros la pelea junto a objetivos.' : E.engagers > C.engagers ? 'Ellos inician mejor: no os adelantéis sin visión y responded a su entrada.' : 'Iniciación igualada: gana quien tenga mejor visión antes del objetivo.',
    C.tanky < E.tanky ? 'Tienen más frontline: peleas largas les favorecen; cazad antes o asediad.' : C.tanky > E.tanky ? 'Aguantáis más: alargad las peleas.' : 'Aguante parecido: el primer carry que muera decide.',
  ];
  const plan = la ? la.play : generic;
  const stop = lb ? lb.against : adviceAgainst(E).map((x) => x.text).join(' ') || 'Nada destaca en su composición: respetad los picos de nivel y controlad la visión.';
  return `<section class="panel"><header><h3>Cómo se gana esta partida</h3><span>Teoría de composiciones, no una predicción</span></header>
    <p class="pg-verdict ${adv > 0 ? 'good' : adv < 0 ? 'bad' : ''}">${esc(verdict)}</p>
    <div class="grid g2"><div><h4 class="sub-h">Vuestro guion</h4>${la ? `<p><b>${esc(la.win)}</b></p>` : ''}<ul class="mv-q">${plan.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <div><h4 class="sub-h">Cómo pararlos</h4><p>${esc(stop)}</p></div></div></section>`;
}

function shopping(theirs) {
  const E = compProfile(theirs), tips = adviceAgainst(E).map((x) => x.text);
  const heal = theirs.filter(Boolean).filter((id) => HEALERS.includes(champ(id).id));
  if (heal.length) tips.unshift(`Curan o ponen escudos: ${heal.map((id) => champ(id).name).join(', ')}. ${heal.length > 1 ? 'Comprad heridas graves pronto.' : 'Valorad heridas graves.'}`);
  return `<section class="panel"><header><h3>Qué comprar y qué vigilar</h3></header>${tips.length ? `<ul class="mv-q">${tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="hint">Nada en su composición pide una compra especial.</p>'}</section>`;
}

function lanes(ours, theirs) {
  const slotOf = (r) => S.profiles.findIndex((p, i) => ROLES.indexOf(roleOf(i)) === r);
  const mine = (pi, id) => { const c = pi >= 0 && inParty(pi) && S.T ? S.T.players[pi].champs.find((x) => x.id === id) : null; return c ? `${pct(c.wr)} en ${c.g} partidas suyas` : pi >= 0 && inParty(pi) ? 'sin partidas suyas' : ''; };
  const pro = (m, k) => { const o = S.PM && S.PM.st[m].get(k); return o && o.g >= 3 ? { wr: sm(o), g: o.g, src: 'pro' } : null; };
  const row = (label, a, b, r, note) => {
    const wr = r ? `<b style="color:${r.wr >= 0.52 ? 'var(--win)' : r.wr <= 0.48 ? 'var(--loss)' : 'var(--gold2)'}">${pct(r.wr)}</b><small>${r.g} partidas ${r.src}</small>` : '<small>sin datos suficientes</small>';
    const team = (ids) => `<div class="pg-t">${ids.map((id) => cimg(id, 'sm')).join('')}<b>${ids.map((id) => esc(champ(id).name)).join(' + ') || '—'}</b></div>`;
    return `<tr><td>${label}</td><td>${team(a)}</td><td>${team(b)}</td><td class="pg-wr">${wr}</td><td><small>${note}</small></td></tr>`;
  };
  const out = [0, 1, 2].map((r) => {
    const pi = slotOf(r), a = pi >= 0 ? ours[pi] : null, b = theirs[r];
    if (!a || !b) return '';
    let res = pro('mu', `${r}:${a}|${b}`);
    if (!res) { const o = ogLane(a, ROLES[r], b); if (o) res = { wr: o.wr, g: o.g, src: 'solo queue' }; }
    return row(ROLE_NAME[ROLES[r]], [a], [b], res, esc([pi >= 0 && inParty(pi) ? pname(pi) : '', mine(pi, a)].filter(Boolean).join(': ')));
  }).join('');
  const bp = [slotOf(3), slotOf(4)], a = bp.map((pi) => (pi >= 0 ? ours[pi] : null)), b = [theirs[3], theirs[4]];
  const bot = a[0] && a[1] && b[0] && b[1] ? pro('du', `${a[0]}+${a[1]}|${b[0]}+${b[1]}`) : null;
  const botRow = a.some(Boolean) || b.some(Boolean) ? row('Bot (2 contra 2)', a.filter(Boolean), b.filter(Boolean), bot, esc(bp.map((pi, k) => (pi >= 0 && inParty(pi) && a[k] ? `${pname(pi)}: ${mine(pi, a[k])}` : '')).filter(Boolean).join(' · '))) : '';
  return `<section class="panel"><header><h3>Línea a línea</h3><span>Win rate del duelo cuando hay muestra</span></header><table class="tbl dense"><thead><tr><th>Línea</th><th>Vosotros</th><th>Rival</th><th>Duelo</th><th>Vuestro nivel</th></tr></thead><tbody>${out}${botRow}</tbody></table></section>`;
}

export function pregameHtml({ ours, theirs, mePi, loading, rerender }) {
  return `<div class="pg"><div class="pg-head"><div><small>${loading ? 'La partida está cargando' : 'Con el draft actual'}</small><h2>Informe antes de la partida</h2></div><button class="btn primary" data-act="cd-close">Volver al draft</button></div>
    <div class="pg-vs">${compCard('Vuestro equipo', ours, 'us')}${compCard('Equipo rival', theirs, 'foe')}</div>
    ${howToWin(ours, theirs)}
    ${reportHtml(byRole(ours, (i) => roleOf(i)), theirs)}
    ${fights(ours, theirs)}
    ${checklist(ours, theirs)}
    ${lanes(ours, theirs)}
    ${shopping(theirs)}
    ${cooldownPanel({ ours, theirs, mePi, rerender })}
    <p class="hint">Las posiciones del rival se deducen de sus campeones. Las funciones de cada campeón y los estilos son juicio de juego, no estadísticas.</p></div>`;
}
