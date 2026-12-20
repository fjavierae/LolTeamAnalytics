// Escenario del Coach: tu progreso dibujado sobre la Grieta (mapa de dominio) o como una página de runas de entrenamiento.
// Las dos vistas leen lo mismo: el rango medido de cada disciplina. Nada se enciende por pulsar botones, solo por jugar bien.
import { S, esc, coachImg, ROLE_NAME } from './core.js';
import { TIERS, RULES } from './training.js';

const GLYPH = { lane: '⚔', farm: '◉', vision: '◎', obj: '♜', mid: '✦' };
const MAPS = { lane: { TOP: [130, 370], JUNGLE: [280, 610], MIDDLE: [470, 470], BOTTOM: [640, 885], UTILITY: [640, 885] }, farm: [440, 735], vision: [600, 585], obj: [700, 745], mid: [350, 300] };
const posOf = (d, role) => (d === 'lane' ? MAPS.lane[role] || MAPS.lane.MIDDLE : MAPS[d]);
const COL = { gold: '#c8aa6e', teal: '#0ac8b9', red: '#e84057', fog: '#5b6877' };
const pctOf = (r) => (Number.isNaN(r) ? null : Math.round(r * 100));

// estado de cada disciplina y cuál es el siguiente destino (la más floja con datos)
export function nodes(sk) {
  const withData = sk.filter((s) => s.n > 0 && s.tier < 3).sort((a, b) => a.rate - b.rate);
  const next = withData[0] ? withData[0].d.id : (sk.find((s) => s.n === 0) || {}).d && sk.find((s) => s.n === 0).d.id || null;
  return sk.map((s) => {
    const state = s.n === 0 ? 'fog' : s.d.id === next && s.tier < 2 ? 'weak' : s.tier >= 2 ? 'gold' : s.tier === 1 || s.concept === 'known' ? 'teal' : 'weak';
    return { s, id: s.d.id, state, next: s.d.id === next };
  });
}

const sub = (s) => {
  const p = pctOf(s.rate);
  if (p == null) return 'sin partidas medidas';
  return `${TIERS[s.tier]} · ${p} % en ${s.n}`;
};

function mapSvg(ns, role) {
  const holes = ns.filter((n) => n.state !== 'fog').map((n) => { const [x, y] = posOf(n.id, role); const r = 110 + n.s.tier * 45; return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#csh)"/>`; }).join('');
  const next = ns.find((n) => n.next), [nx, ny] = next ? posOf(next.id, role) : [0, 0];
  const route = next ? `<path d="M120 840 Q ${(120 + nx) / 2} ${Math.min(840, ny) - 60} ${nx} ${ny}" fill="none" stroke="${COL.gold}" stroke-width="2" stroke-dasharray="3 8" opacity=".8"/>` : '';
  const nodesSvg = ns.map((n) => {
    const [x, y] = posOf(n.id, role), c = COL[n.state === 'weak' ? 'red' : n.state], r = n.next ? 34 : 29, above = y > 800;
    const ly = above ? y - r - 22 : y + r + 18;
    const ring = n.state === 'fog' ? `<circle cx="${x}" cy="${y}" r="${r}" fill="rgba(1,10,19,.7)" stroke="${COL.fog}" stroke-width="2" stroke-dasharray="4 6"/><text x="${x}" y="${y + 11}" text-anchor="middle" font-family="Cinzel" font-size="32" fill="${COL.fog}">?</text>`
      : `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}26" stroke="${c}" stroke-width="${n.next ? 3 : 2.2}" filter="url(#csg)"/><text x="${x}" y="${y + 8}" text-anchor="middle" font-size="22" fill="${c}">${GLYPH[n.id]}</text>`;
    const pulse = n.next ? `<circle cx="${x}" cy="${y}" r="14" fill="none" stroke="${c}" stroke-width="2"><animate attributeName="r" from="14" to="70" dur="2s" repeatCount="indefinite"/><animate attributeName="opacity" from=".9" to="0" dur="2s" repeatCount="indefinite"/></circle>` : '';
    return `<g class="kz-node" data-act="coach-disc:${n.id}" style="cursor:pointer">${pulse}${ring}<text class="kz-l" x="${x}" y="${ly}" text-anchor="middle" style="fill:${n.state === 'fog' ? '#8794a3' : n.state === 'weak' ? COL.red : '#f0e6d2'}">${esc(n.s.d.name.toUpperCase())}</text><text class="kz-s" x="${x}" y="${ly + 15}" text-anchor="middle">${esc(sub(n.s))}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 940 940" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="csh"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient><mask id="csf"><rect width="940" height="940" fill="#fff"/><circle cx="120" cy="840" r="190" fill="url(#csh)"/>${holes}</mask><filter id="csg" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect width="940" height="940" fill="#010a13" opacity=".8" mask="url(#csf)"/>${route}${nodesSvg}<circle cx="120" cy="840" r="12" fill="${COL.teal}"/><circle cx="120" cy="840" r="22" fill="none" stroke="${COL.teal}"/></svg>`;
}

function runesSvg(ns) {
  const n = ns.length, W = 1510, H = 640, xs = ns.map((_, i) => Math.round((W / n) * (i + 0.5))), ys = [470, 330, 190], kx = W / 2, ky = 78;
  let g = '';
  ns.forEach((o, i) => {
    const x = xs[i], t = o.s.tier, weak = o.state === 'weak', next = o.next;
    g += `<path d="M${x} 470V190L${kx} ${ky}" fill="none" stroke="#1d2e3e" stroke-width="3"/>`;
    if (t > 0) g += `<path d="M${x} 470V${ys[t - 1]}" fill="none" stroke="${COL.gold}" stroke-width="3" filter="url(#crg)"/>`;
    if (t >= 3) g += `<path d="M${x} 190L${kx} ${ky}" fill="none" stroke="${COL.gold}" stroke-width="3" opacity=".7"/>`;
    const nx = RULES[t + 1];
    for (let k = 0; k < 3; k++) {
      const on = t > k, y = ys[k], cur = k === t, red = cur && weak && next;
      const stroke = on ? COL.gold : red ? COL.red : '#3a4a5a', fill = on ? '#2a2210' : red ? '#2a1016' : '#0a1218';
      g += `<circle cx="${x}" cy="${y}" r="${red ? 34 : 30}" fill="${fill}" stroke="${stroke}" stroke-width="3" ${on || red ? 'filter="url(#crg)"' : 'stroke-dasharray="4 5"'}/>`;
      g += `<text x="${x}" y="${y + 9}" text-anchor="middle" font-family="Cinzel" font-size="26" fill="${on ? COL.gold : red ? COL.red : '#4a5a6a'}">${on ? '✓' : red ? '!' : ['I', 'II', 'III'][k]}</text>`;
      if (red) g += `<circle cx="${x}" cy="${y}" r="34" fill="none" stroke="${COL.red}"><animate attributeName="r" from="34" to="70" dur="2s" repeatCount="indefinite"/><animate attributeName="opacity" from=".9" to="0" dur="2s" repeatCount="indefinite"/></circle>`;
    }
    const need = nx ? `${TIERS[t + 1]}: ${Math.round(nx.rate * 100)} % en ${nx.n} partidas` : 'Rango máximo';
    g += `<g class="kz-node" data-act="coach-disc:${o.id}" style="cursor:pointer"><rect x="${x - 120}" y="515" width="240" height="90" fill="transparent"/><text class="kz-nm" x="${x}" y="545" text-anchor="middle" style="fill:${weak && next ? COL.red : '#f0e6d2'}">${esc(o.s.d.name.toUpperCase())}</text><text class="kz-s" x="${x}" y="565" text-anchor="middle">${esc(sub(o.s))}</text><text class="kz-s" x="${x}" y="583" text-anchor="middle" style="fill:${next ? COL.red : COL.gold}">${esc(next ? 'Esto te frena. Empieza aquí.' : need)}</text></g>`;
  });
  const done = ns.reduce((a, o) => a + o.s.tier, 0), total = ns.length * 3;
  return `<svg viewBox="0 0 ${W} ${H}"><defs><filter id="crg" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feGaussianBlur stdDeviation="6"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${g}<circle cx="${kx}" cy="${ky}" r="62" fill="#14110a" stroke="${COL.gold}" stroke-width="3" filter="url(#crg)"/><circle cx="${kx}" cy="${ky}" r="50" fill="none" stroke="${COL.gold}" opacity=".5"/><text x="${kx}" y="${ky + 4}" text-anchor="middle" font-family="Cinzel" font-weight="800" font-size="38" fill="${COL.gold}">${done}</text><text x="${kx}" y="${ky + 24}" text-anchor="middle" class="kz-s" style="fill:${COL.gold}">DE ${total} NODOS</text></svg>`;
}

// P: profile(pi), pi: jugador
export function stage(pi, P, extraNext = '') {
  const ns = nodes(P.sk), view = S.cv === 'runes' ? 'runes' : 'map', pl = S.profiles[pi], role = pl.role;
  const explored = ns.filter((n) => n.state !== 'fog' && n.s.tier >= 1).length, N = ns.length;
  const nxt = ns.find((n) => n.next), wk = nxt && nxt.s.weakest;
  const none = ns.every((n) => n.state === 'fog');
  const head = none ? 'Todo está en niebla. <em>Juega para despejarla.</em>' : explored >= N ? 'La Grieta está <em>despejada.</em>' : `Has explorado ${explored} de ${N} zonas. <em>El resto es niebla.</em>`;
  const lead = view === 'map' ? 'Cada zona se ilumina cuando lo que sabes se demuestra en tus partidas. No cuenta lo que ves en un vídeo: cuenta lo que haces en la Grieta.' : 'Cada disciplina tiene tres nodos. Solo se encienden con lo que haces en partidas reales, no con lo que lees.';
  const legend = view === 'map' ? `<div class="kz-leg"><div><i style="background:${COL.gold}"></i>Dominado: lo has demostrado en partidas</div><div><i style="background:${COL.teal}"></i>Conocido: falta práctica</div><div><i style="background:${COL.red}"></i>Punto débil: te cuesta puntos</div><div><i style="background:${COL.fog}"></i>Niebla: sin partidas medidas</div></div>` : '';
  const dest = nxt ? `<div class="kz-ping"><b>PRÓXIMO DESTINO</b><h2>${esc(nxt.s.d.name)}</h2><p>${wk && !Number.isNaN(wk.rate) ? `<b>${esc(wk.title)}</b>: lo cumples en el ${Math.round(wk.rate * 100)} % de tus últimas ${wk.n} partidas. ${esc(wk.goal || wk.rule)}` : esc(nxt.s.d.idea)}</p><button class="btn primary" data-act="coach-disc:${nxt.id}">${nxt.state === 'fog' ? 'Ver qué se mide' : 'Explorar esta zona'}</button></div>` : '';
  const tgl = `<div class="kz-tgl"><button class="${view === 'map' ? 'on' : ''}" data-act="coach-view:map">Mapa</button><button class="${view === 'runes' ? 'on' : ''}" data-act="coach-view:runes">Runas</button></div>`;
  const lvl = `<div class="kz-lvl"><div class="n">${P.lv}</div><small>NIVEL · ${esc(P.rank.toUpperCase())}</small><div class="kz-xp"><i style="width:${Math.round(Math.min(1, P.into / P.span) * 100)}%"></i></div><small>${P.streak.n} ${P.streak.n === 1 ? 'día' : 'días'} de racha</small></div>`;
  const text = `<div class="kz-left"><div class="kz-kick">${view === 'map' ? 'Mapa de dominio' : 'Página de maestría'} · ${esc(S.profiles[pi].gameName)} · ${esc(ROLE_NAME[role] || '')}</div><h1>${head}</h1><p class="kz-lead">${lead}</p>${legend}</div>`;
  const art = view === 'map' ? `<div class="kz-map"><img src="assets/map_real.jpg" alt="">${mapSvg(ns, role)}<div class="kz-fade"></div></div>` : `<div class="kz-runes">${runesSvg(ns)}</div>`;
  return `<section class="kz kz-v-${view}">${art}${text}${tgl}${lvl}${dest}<img class="kz-coach" src="${coachImg(nxt && nxt.state === 'weak' ? 'think' : 'talk')}" alt="">${extraNext}</section>`;
}
