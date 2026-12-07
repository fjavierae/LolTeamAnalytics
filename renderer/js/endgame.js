// Pantalla de fin de partida: sale sola al acabar de grabar. Primero con lo que sabe la grabación y, cuando Riot publica la partida, con tus objetivos.
import { S, esc, champ, champByName, mmss } from './core.js';
import { gameResults, chosen, checkOf } from './matchgoals.js';
import { pickMoments } from './whatif.js';

const MIN_SECONDS = 300; // menos es un remake o una prueba

export const worthShowing = (rec) => !!rec && !rec.test && (rec.durationSec || 0) >= MIN_SECONDS;

export function recSummary(rec) {
  const n = (rel) => (rec.markers || []).filter((m) => m.type === 'kill' && m.rel === rel).length;
  return { k: n('kill'), d: n('death'), a: n('assist'), win: rec.result === 'Win' ? true : rec.result === 'Lose' ? false : null };
}

function goals(m, pi) {
  const r = m && m.tl && pi != null ? gameResults(m, pi) : null;
  if (!r || !Object.keys(r).length) return '';
  const sel = chosen(pi).ids;
  return Object.keys(r).sort((a, b) => sel.includes(b) - sel.includes(a)).map((id, i) => `<div class="mg-r ${r[id].ok ? 'ok' : 'no'} ${sel.includes(id) ? 'sel' : ''}" style="animation-delay:${i * 90}ms"><i>${r[id].ok ? '✔' : '✘'}</i><div><b>${esc(checkOf(id).title)}</b><small>${esc(r[id].text)}</small></div></div>`).join('');
}

export function endHtml(rec, { waiting = true } = {}) {
  const m = rec.matchId ? S.matches.find((x) => x.id === rec.matchId) : null;
  const sum = recSummary(rec), x = m && m.members.find((y) => y.pi === S.me);
  const c = x ? champ(x.p.championId) : champByName(rec.champion);
  const win = m ? m.win : sum.win, kda = x ? x.p : sum;
  const list = goals(m, S.me), moments = pickMoments(rec).length;
  return `<div class="modal-card wide endg ${win == null ? '' : win ? 'w' : 'l'}">
    <div class="endg-hero" ${c ? `style="background-image:url('https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${esc(c.id)}_0.jpg')"` : ''}>
      <button class="x" data-act="close-modal" aria-label="Cerrar">×</button>
      <small>Fin de la partida</small><h2>${win == null ? 'Partida terminada' : win ? 'Victoria' : 'Derrota'}</h2>
      <p>${esc(c ? c.name : rec.champion || '')} · ${kda.k} / ${kda.d} / ${kda.a} · ${mmss(m ? m.dur : rec.durationSec)}</p></div>
    <div class="endg-body">
      ${list ? `<h4>Tus objetivos</h4><div class="mg-rs endg-goals">${list}</div>` : `<p class="endg-wait ${waiting ? 'on' : ''}">${S.me == null ? 'Elige quién eres para ver aquí tus objetivos.' : waiting ? 'Esperando a que Riot publique la partida para revisar tus objetivos (suele tardar un par de minutos)…' : 'Riot todavía no ha publicado la partida. La tendrás en Partidas en cuanto aparezca.'}</p>`}
      <div class="btns">${moments ? `<button class="btn primary" data-wi="start:${esc(rec.id)}">¿Qué harías aquí? · ${moments} ${moments === 1 ? 'momento' : 'momentos'}</button>` : ''}${m ? `<button class="btn" data-match="${esc(m.id)}">Ver el análisis completo</button>` : ''}<button class="btn" data-rc="watch:${esc(rec.id)}:0">Ver la grabación</button></div>
    </div></div>`;
}
