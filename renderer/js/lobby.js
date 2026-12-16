// Portada de Inicio: el arte de tu campeón, lo que toca hoy encima, tu reto de Maestría, el recorrido del día y los cinco del equipo.
import { S, ROLE_NAME, esc, champ, cimg, pimg, pname, splash, rankOf, rankLabel, rankEmblem, roleOrder } from './core.js';
import { hotPick } from './command.js';
import { msState, champGames, rivals, buildPlan } from './mastery.js';

const mineOf = (pi) => S.matches.filter((m) => m.members && m.members.some((x) => x.pi === pi)).sort((a, b) => b.start - a.start);
const form = (list, n) => list.slice(0, n).reverse().map((m) => `<i class="${m.win ? 'w' : 'l'}" title="${m.win ? 'Victoria' : 'Derrota'}"></i>`).join('');

// el campeón de la portada: el que estás aprendiendo; si no, el que mejor te va; si no, el que más juegas
export function lobbyChamp(pi) {
  const k = msState().champ;
  if (k && S.champs[k]) return k;
  const hot = hotPick(S.matches, pi, S.profiles[pi].role);
  if (hot) return hot.id;
  const n = new Map();
  for (const m of mineOf(pi)) { const c = m.members.find((x) => x.pi === pi).p.championId; n.set(c, (n.get(c) || 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}

// tu reto: anillo de avance del nivel actual, o la invitación a elegir campeón
function challenge(pi) {
  const st = msState(), key = st.champ;
  if (!key || !S.champs[key]) return '<button class="lb-reto" data-view="mastery"><span class="lb-plus">+</span><span><small>Nuevo reto</small><b>Elige un campeón para aprender</b><em>Cinco niveles, sus cruces y un plan a tu ritmo</em></span></button>';
  const { list, vs } = champGames(pi, key);
  const data = S.lm && S.lm.data[key], foes = rivals(key, data && !data.error ? data : null, vs, st.known);
  const plan = buildPlan({ role: S.profiles[pi].role, games: list, foes, done: st.done, key }), l = plan.levels[plan.current];
  const todo = l.missions.find((m) => !m.ok), c = 2 * Math.PI * 34;
  return `<button class="lb-reto" data-view="mastery"><span class="lb-ring"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" class="bg"/><circle cx="40" cy="40" r="34" class="fg" stroke-dasharray="${(c * l.progress).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 40 40)"/></svg>${cimg(key)}</span>
    <span><small>Aprendiendo a ${esc(champ(key).name)} · nivel ${plan.current + 1} de 5</small><b>${esc(l.name)}</b><em>${todo ? `${esc(todo.label)}: ${todo.have} de ${todo.need}` : 'Camino completado'}</em></span></button>`;
}

function squad(me) {
  return `<div class="lb-squad">${roleOrder().map((i) => `<button data-go="player:${i}" class="${i === me ? 'me' : ''}">${pimg(i)}<b>${esc(pname(i))}</b><small>${ROLE_NAME[S.profiles[i].role] || ''}</small><span class="lb-form">${form(mineOf(i), 5)}</span></button>`).join('')}</div>`;
}

export function lobbyHtml(pi, { main, steps, rest }) {
  const p = S.profiles[pi], r = rankOf(p), art = lobbyChamp(pi), games = mineOf(pi);
  return `<div class="lb">
    <section class="lb-hero"${art ? ` style="--art:url('${splash(art)}')"` : ''}>
      <div class="lb-id">${r ? `<img src="${rankEmblem(r.tier)}" alt="">` : ''}<div><h2>${esc(pname(pi))}</h2><p>${ROLE_NAME[p.role] || ''}${r ? ` · ${esc(rankLabel(r))}` : ''}</p><span class="lb-form">${form(games, 10)}</span></div></div>
      <div class="lb-main">${main}</div>
      <div class="lb-cta"><button class="lb-play" data-view="draft">Ir al draft</button></div>
    </section>
    ${challenge(pi)}
    <div class="lb-steps">${steps.filter(Boolean).map((s) => `<div class="lb-step">${s}</div>`).join('')}</div>
    ${squad(pi)}
    ${rest}
  </div>`;
}
