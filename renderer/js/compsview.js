// Composiciones: a partir de la champion pool de los cinco, qué drafts os convienen, en qué posición jugaría cada uno y en qué orden pickear.
import { S, ROLES, ROLE_NAME, esc, pct, champ, cimg, roleGlyph, pname, splash } from './core.js';
import { roleData } from './analytics.js';
import { suggestPlan, flexRoles } from './draftplan.js';
import { ensureDraft, saveDraft } from './draft.js';

S.cp = S.cp || { key: '', fixed: null, moves: null };
const panel = (t, s, b) => `<section class="panel"><header><h3>${t}</h3><span>${s}</span></header>${b}</section>`;
const ORDER = { JUNGLE: 1, BOTTOM: 1, UTILITY: 1, TOP: 2, MIDDLE: 3 }; // los que más dependen del rival, al final

function compute() {
  const all = S.profiles.map((_, i) => i);
  const empty = () => ({ ours: [null, null, null, null, null], theirs: [null, null, null, null, null], bans: [], role: S.profiles.map((p) => p.role) });
  const key = JSON.stringify([S.matches.length, S.profiles.map((p) => p.role), S.PM ? 1 : 0, !!S.T, S.tm && S.tm.data]);
  if (S.cp.key !== key) {
    S.cp.key = key;
    S.cp.fixed = suggestPlan(empty(), { max: 3, allowRoles: false, party: all });
    S.cp.moves = suggestPlan(empty(), { max: 4, allowRoles: true, party: all });
    if (S.cp.moves.ok) S.cp.moves.list = S.cp.moves.list.filter((s) => s.slots.some((x) => x.changed) || s.slots.some((x) => x.flex)); // solo si aporta algo distinto
  }
  return S.cp;
}

// pool de un jugador: su posición y los campeones con los que más y mejor juega, y a qué otras posiciones llega
function poolOf(pi) {
  const p = S.profiles[pi], main = S.T && S.T.players[pi] ? S.T.players[pi].champs.filter((c) => c.g >= 2).sort((a, b) => b.g - a.g) : [];
  const others = ROLES.filter((r) => r !== p.role).map((r) => ({ r, d: roleData(pi, r) })).filter((x) => x.d.g >= 5).sort((a, b) => b.d.g - a.d.g);
  const deep = main.filter((c) => c.g >= 3).length;
  return { p, main: main.slice(0, 6), others, deep };
}
const poolRow = (pi) => {
  const { p, main, others, deep } = poolOf(pi);
  const chips = main.length ? main.map((c) => `<span class="cp-ch" title="${esc(champ(c.id).name)} · ${c.g} partidas · ${pct(c.wr)}"><i style="--a:url('${splash(c.id, 'loading')}')"></i><b>${esc(champ(c.id).name)}</b><small>${c.g}p · <em class="${c.wr >= 0.5 ? 'up' : 'dn'}">${Math.round(c.wr * 100)}%</em></small></span>`).join('') : '<span class="hint">Pocas partidas en esta posición</span>';
  const alt = others.length ? others.slice(0, 2).map((x) => `${ROLE_NAME[x.r]} (${x.d.g} partidas, ${Math.round(x.d.wr * 100)}%)`).join(' · ') : 'ninguna con partidas suficientes';
  const warn = deep < 3 ? `<em class="cp-w">Pool corta: solo ${deep} ${deep === 1 ? 'campeón' : 'campeones'} con 3+ partidas. Si se banea o pickean lo suyo, se queda sin red.</em>` : '';
  return `<div class="cp-pl"><div class="cp-who">${roleGlyph(p.role)}<b>${esc(pname(pi))}</b><small>${ROLE_NAME[p.role]}</small></div><div class="cp-chs">${chips}</div><div class="cp-sub"><span>También juega: ${esc(alt)}</span>${warn}</div></div>`;
};

function orderLine(s) {
  const o = [...s.slots].sort((a, b) => (a.flex ? 0 : ORDER[a.role] || 2) - (b.flex ? 0 : ORDER[b.role] || 2));
  return `<p class="cp-ord"><b>Orden de pick sugerido:</b> ${o.map((x, k) => `${k + 1}. ${esc(champ(x.id).name)}${x.flex ? ' (flex)' : ''}`).join(' → ')}. <span class="hint">Primero lo flexible o que no depende del rival; mid y top al final para poder responder.</span></p>`;
}
const card = (s, k, kind) => `<div class="sug"><div class="sg-h"><div><b>${kind === 'moves' ? 'Alternativa' : 'Opción'} ${k + 1}${s.archName ? ' · ' + esc(s.archName) : ''}</b><small>${pct(s.est)} esperado · confianza ${s.confidence.toLowerCase()}${s.changes ? ` · ${s.changes} cambio${s.changes > 1 ? 's' : ''} de posición` : ''}</small></div><button class="btn primary" data-cp="use:${kind}:${k}">Llevar al draft</button></div>
  <div class="sg-rows">${s.slots.map((x) => `<div class="sg-r">${roleGlyph(x.role)}${cimg(x.id, 'sm')}<div><b>${esc(champ(x.id).name)}</b><small>${esc(pname(x.i))} · ${ROLE_NAME[x.role]}${x.changed ? ` <em class="nw">⇄ antes ${ROLE_NAME[x.from]}</em>` : ''}${x.flex ? ' <em class="nw">flex</em>' : ''}</small></div><div class="sg-why">${x.reasons.map((t) => '<span>' + esc(t) + '</span>').join('')}</div></div>`).join('')}</div>
  ${orderLine(s)}${s.warnings.length ? '<div class="sg-w">' + s.warnings.map((w) => '<p>' + w[1] + '</p>').join('') + '</div>' : ''}</div>`;

export function compsView() {
  if (!S.T || !S.profiles.length) return '<div class="empty">Cargando los datos del equipo…</div>';
  const C = compute();
  const show = (R, kind, empty) => (!R || !R.ok ? `<div class="empty">${esc((R && R.reason) || 'Sin datos')}</div>` : R.list.length ? `<div class="sugs">${R.list.map((s, k) => card(s, k, kind)).join('')}</div>` : `<div class="empty">${esc(empty)}</div>`);
  const pools = S.profiles.map((_, i) => poolRow(i)).join('');
  return `${panel('Champion pool de los cinco', 'Lo que cada uno juega de verdad: partidas y winrate', `<div class="cp-pls">${pools}</div>`)}
    ${panel('Drafts recomendados con vuestras posiciones', 'Cada uno en su posición habitual, sin conocer al rival', show(C.fixed, 'fixed', 'No hay datos suficientes de algún jugador para proponer una composición.'))}
    ${panel('Alternativas con cambios de posición o campeones flex', 'Solo se propone cambiar a quien tiene 5+ partidas en la otra posición o 2+ campeones en su tier list de ella', show(C.moves, 'moves', 'Ninguna alternativa mejora lo anterior: con vuestras pools, cada uno rinde mejor donde ya juega.'))}
    <p class="hint">Se calcula con vuestro historial, la maestría y las partidas pro; no conoce al rival ni los bans. Cuando empiece el draft real, el Draft recalcula con esa información.</p>`;
}
export function compsAction(a) {
  const [k, kind, i] = a.split(':');
  if (k !== 'use') return;
  const s = ((S.cp[kind] || {}).list || [])[+i];
  if (!s) return;
  ensureDraft(); S.draft.ours = [...s.picks]; S.draft.role = [...s.roles]; saveDraft();
  S.view = 'draft'; window.__lta.render();
}
