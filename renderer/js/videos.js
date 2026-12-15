// Vídeos de YouTube de la enciclopedia y de los matchups: tarjetas y reproductor en una ventana de la app.
import { S, esc, champ } from './core.js';
import { CHAMP_VIDEOS } from './champvideos.js';
import { CHAMP_COMBOS } from './champcombos.js';

const card = (id, title, by) => `<div class="fu-vid"><button class="fu-play" data-yt="${esc(id)}" data-ytt="${esc(title)}" title="Ver aquí"><span><img src="https://i.ytimg.com/vi/${esc(id)}/mqdefault.jpg" alt="" loading="lazy"></span><b>${esc(title)}</b><small>${esc(by)}</small></button></div>`;
const searchLink = (q) => `<a class="btn" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}" target="_blank" rel="noreferrer">Buscar más en YouTube</a>`;
const panel = (title, sub, body) => `<section class="panel"><header><h3>${title}</h3><span>${sub}</span></header>${body}</section>`;

export function ytPlayerHtml(id, title) {
  if (!/^[\w-]{11}$/.test(id)) return '';
  return `<div class="modal-card wide fu-player"><header><h3>${esc(title)}</h3><button class="btn" data-act="close-modal">Cerrar</button></header>
    <iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&hl=es" title="${esc(title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>
    <p class="hint">¿No se reproduce? <a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noreferrer">Ábrelo en YouTube</a></p></div>`;
}

// el vídeo que explica a un campeón
export function champVideoPanel(key) {
  const c = champ(key), v = CHAMP_VIDEOS[c.id], k = CHAMP_COMBOS[c.id];
  const link = `<div class="btns">${searchLink(`${c.name} habilidades league of legends`)}${searchLink(`combos ${c.name} league of legends`).replace('Buscar más en YouTube', 'Buscar combos en YouTube')}</div>`;
  const one = (t, x) => (x ? `<div><h4 class="sub-h">${t}</h4><div class="fu-vids">${card(x[0], x[2], x[1])}</div></div>` : '');
  const body = v || k ? `<div class="grid g2">${one('Sus habilidades', v)}${one('Combos y mecánicas', k)}</div>${k ? '' : '<p class="hint">No hay un vídeo de combos claro para este campeón: usa el botón para buscarlo.</p>'}${link}` : `<div class="empty sm">Todavía no hay un vídeo elegido para este campeón.</div>${link}`;
  return panel('En vídeo', 'Sus habilidades y sus combos', body);
}

// los vídeos del cruce a contra b, si los hay
export function matchupVideosPanel(a, b, rerender) {
  if (!window.api || !window.api.ytMatchup) return '';
  const an = champ(a).name, bn = champ(b).name, k = `${a}:${b}`;
  S.ytm ||= {};
  if (!S.ytm[k]) {
    S.ytm[k] = { loading: true };
    window.api.ytMatchup(an, bn).then((r) => { S.ytm[k] = r.ok ? { list: r.data } : { error: true }; rerender(); }).catch(() => { S.ytm[k] = { error: true }; rerender(); });
  }
  const d = S.ytm[k];
  if (d.error) delete S.ytm[k]; // al volver a abrir el cruce se reintenta
  const body = d.loading ? '<div class="empty sm">Buscando vídeos…</div>'
    : d.error ? '<div class="empty sm">No se ha podido buscar en YouTube. Comprueba la conexión.</div>'
      : d.list.length ? `<div class="fu-vids">${d.list.map((v) => card(v.id, v.title, v.by)).join('')}</div>` : '<div class="empty sm">No he encontrado vídeos de este cruce.</div>';
  return panel('Vídeos del matchup', `${esc(an)} contra ${esc(bn)} · partidas de domisumReplay y explicaciones, buscadas en YouTube por el título`, `${body}<div class="btns">${searchLink(`${an} vs ${bn} league of legends`)}</div>`);
}
