// Sección «Oleadas y rotaciones» del análisis de una partida (con la timeline de Riot; si hay grabación, cada punto lleva su enlace al vídeo).
import { S, champ, mmss, pname } from './core.js';
import { territory, TERR } from './diagnosis.js';
import { recForMatch, watchBtn } from './recview.js';
import { waveInsights } from './waves.js';
import { videoOffset } from './minimapview.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cache = {};   // matchId -> { frames } | false | null (cargando)

function compute(m, pos) {
  const P = m.participants, tl = m.tl;
  const name = (i) => { const x = (m.members || []).find((q) => q.p === P[i]); return x ? pname(x.pi) : champ(P[i].championId).name; };
  return waveInsights({ frames: pos.frames, cs: tl.c, roles: P.map((p) => p.pos), teams: P.map((p) => p.teamId), us: m.us, kills: tl.kills || [], mon: tl.mon || [], bld: tl.bld || [], name, zone: (x, y) => TERR[territory(x, y, m.us)] || '' });
}
function paint(id) {
  const el = document.getElementById('wv-sec'), m = S.matches.find((x) => x.id === id);
  if (el && m) el.outerHTML = wavesHtml(m, true);
}
export function wavesHtml(m, noLoad) {
  if (!m || typeof window === 'undefined' || !window.api || !window.api.timelinePos || !m.tl || !m.tl.c || !m.tl.c.length || !m.participants || m.participants.length !== 10) return '';
  if (cache[m.id] === undefined && !noLoad) {
    cache[m.id] = null;
    window.api.timelinePos(m.id).then((r) => { cache[m.id] = r && r.ok ? r.data : false; paint(m.id); }).catch(() => { cache[m.id] = false; });
  }
  const wrap = (b) => `<section class="mv-sec mmv" id="wv-sec"><h4>Oleadas y rotaciones</h4>${b}</section>`;
  const pos = cache[m.id];
  if (!pos) return cache[m.id] === false ? '' : wrap('<p class="hint">Calculando…</p>');
  const items = compute(m, pos), rec = recForMatch(m.id), off = videoOffset(m.id);
  const link = (t) => (rec ? watchBtn(m.id, t + off, '▶ ver en el vídeo') : '');
  const cards = items.length ? `<div class="mm-it">${items.map((i) => `<div class="mm-i ${i.tone}"><small>${i.tone === 'good' ? 'Rotación útil' : i.tone === 'bad' ? 'Línea abandonada' : 'Farmeo bajo en línea'} · ${esc(mmss(i.t))}</small><p>${esc(i.text)}</p><div>${link(i.t)}</div></div>`).join('')}</div>`
    : '<p class="hint">No se ve ningún jugador de línea ausente más de 2 minutos ni farmeando muy por debajo de lo normal.</p>';
  return wrap(`${cards}<p class="hint">Riot no da la oleada en sí: aquí se mide lo que cuesta salir de la línea (súbditos sin farmear según el minuto a minuto) y si el viaje sirvió de algo. ${rec ? 'Cada punto tiene su botón para comprobarlo en el vídeo.' : 'Con grabación, cada punto tendría su enlace al vídeo.'}</p>`);
}
