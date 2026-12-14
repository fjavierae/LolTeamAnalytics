// Inicio con aspecto de cliente: el equipo como en la pantalla de carga, lo que cuesta partidas como misiones y el historial al lado.
import { S, ROLE_NAME, esc, pct, f1, champ, cimg, pname, mmss, ago, rankOf, rankLabel, roleOrder } from './core.js';
import { topWeaknesses } from './macrocoach.js';
import { goldChart, formChart } from './gfx.js';
import { commandHtml } from './command.js';

const CD = 'https://raw.communitydragon.org/latest/plugins';
const art = (id) => `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${esc(champ(id).id)}_0.jpg`;
const POS = { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'middle', BOTTOM: 'bottom', UTILITY: 'utility' };
const posIcon = (role) => `${CD}/rcp-fe-lol-champ-select/global/default/svg/position-${POS[role]}.svg`;
const crest = (tier) => `${CD}/rcp-fe-lol-static-assets/global/default/images/ranked-mini-crests/${esc(String(tier).toLowerCase())}.svg`;
const QUEUE = { 420: 'Solo/Dúo', 440: 'Flex', 400: 'Normal', 430: 'Normal', 450: 'ARAM', 490: 'Normal', 700: 'Clash' };
const ROMAN = ['I', 'II', 'III'];

function card(p, pi) {
  const T = S.T, pl = T.players[pi], r = rankOf(p), me = S.me === pi;
  const pool = [...(pl.champs || [])].sort((a, b) => b.g - a.g).slice(0, 3);
  return `<article class="cl-card ${me ? 'me' : ''}" data-go="player:${pi}" title="${esc(p.gameName)} · ${ROLE_NAME[p.role]}">
    <div class="cl-pos"><img src="${posIcon(p.role)}" alt="${ROLE_NAME[p.role]}"></div>${T.mvp && T.mvp.pi === pi ? '<em class="cl-mvp">MVP</em>' : ''}
    <div class="cl-in"><div class="cl-art" style="background-image:url('${pl.main ? art(pl.main) : ''}')"></div>
      <div class="cl-info">${r ? `<img class="cl-crest" src="${crest(r.tier)}" alt="">` : '<span class="cl-crest"></span>'}
        <div class="cl-name">${esc(p.gameName)}</div><div class="cl-rank">${esc(rankLabel(r))}${r ? ` · ${r.lp} PL` : ''}</div><div class="cl-rule"><i></i></div>
        <div class="cl-nums"><div><b class="${pl.a.g ? (pl.a.wr >= 0.5 ? 'w' : 'l') : ''}">${pl.a.g ? pct(pl.a.wr) : '–'}</b><small>Victorias</small></div><div><b>${pl.a.g ? f1(pl.a.kda) : '–'}</b><small>KDA</small></div><div><b>${pl.a.g}</b><small>Partidas</small></div></div>
        <div class="cl-pool">${pool.map((c) => `<span title="${esc(champ(c.id).name)} · ${c.g} partidas · ${pct(c.wr)}">${cimg(c.id, 'sm')}</span>`).join('')}</div>
      </div></div></article>`;
}

function missions() {
  const pi = S.me != null ? S.me : 0;
  const W = topWeaknesses(pi);
  if (!W.length) return '';
  return `<h2 class="cl-h2">Lo que te cuesta partidas · ${esc(pname(pi))}</h2><div class="cl-mis">${W.map((w, k) => `<button class="cl-m" data-view="macro" title="Ver los momentos y qué hacer"><span class="cl-hex"><span>${ROMAN[k]}</span></span><span class="cl-mt"><b>${esc(w.title)}</b><small>Pasa en el ${pct(w.rate)} de tus partidas · ganas el ${pct(w.wr)}</small><span class="cl-prg"><i style="width:${Math.round(w.rate * 100)}%"></i></span></span></button>`).join('')}</div>`;
}

function history() {
  const list = [...(S.T.multi || [])].sort((a, b) => (b.start || 0) - (a.start || 0)).slice(0, 30);
  const row = (m) => {
    const x = m.members.find((q) => q.pi === S.me) || m.members[0];
    if (!x) return '';
    return `<button class="cl-r ${m.win ? '' : 'd'}" data-match="${esc(m.id)}"><i></i>${cimg(x.p.championId, 'md')}<span><b>${m.win ? 'Victoria' : 'Derrota'}</b><small>${QUEUE[m.queue] || 'Partida'} · ${ago(m.start)}</small></span><em><strong>${x.p.k} / ${x.p.d} / ${x.p.a}</strong>${mmss(m.dur)}</em></button>`;
  };
  return `<aside class="cl-hist"><h3>Historial reciente</h3><div class="cl-list">${list.map(row).join('') || '<div class="empty sm">Sin partidas con este filtro.</div>'}</div><button class="btn cl-all" data-view="matches">Ver todas las partidas</button></aside>`;
}

export function homeHtml() {
  const T = S.T, ta = T.ta;
  const stat = (v, l, style = '') => `<div><b ${style}>${v}</b><small>${l}</small></div>`;
  return `<div class="cl-home"><div class="cl-main">
    <div class="cl-title"><div><h1>Vuestro equipo</h1><p>${S.party && S.party.length < 5 ? `Hoy jugáis ${S.party.length} del grupo` : 'Los cinco del grupo'}</p></div>
      <div class="cl-sum">${stat(ta.g, 'Partidas juntos')}${stat(ta.g ? pct(ta.wr) : '–', 'Victorias', `style="color:${ta.wr >= 0.5 ? 'var(--win)' : 'var(--loss)'}"`)}${stat(ta.g ? f1(ta.kda, 2) : '–', 'KDA de equipo')}${stat(ta.g ? mmss(ta.avgMins * 60) : '–', 'Duración media')}${stat(T.streak.n ? `${T.streak.n} ${T.streak.win ? 'V' : 'D'}` : '–', 'Racha')}</div></div>
    ${commandHtml()}
    <div class="cl-cards">${roleOrder().map((i) => card(S.profiles[i], i)).join('')}</div>
    ${missions()}
    <div class="cl-charts"><div><h2 class="cl-h2">Oro de ventaja</h2>${goldChart(T.multi, S.tl && S.tl.running)}</div><div><h2 class="cl-h2">Cómo vais</h2>${formChart(T.multi)}</div></div>
  </div>${history()}</div>`;
}
