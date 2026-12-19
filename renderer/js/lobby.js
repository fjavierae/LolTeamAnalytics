// Portada de Inicio sobre el paisaje de tu región de Runaterra (la de los campeones que más juegas): el coach en grande con lo que toca hoy, después tú con tus
// campeones de fondo, tu perfil y tu puesto en el equipo y unos pocos datos. El resto queda debajo.
import { S, ROLE_NAME, esc, pct, f1, champ, cimg, pimg, pname, splash, coachImg, rankOf, rankLabel, rankEmblem, roleIconUrl, roleOrder } from './core.js';
import { TRAITS, DUTY, teamProfiles, playerStats } from './profile.js';
import { homeRegion } from './regions.js';
import { msState, champGames, rivals, buildPlan } from './mastery.js';
import { proficiency } from './champlevel.js';

const mineOf = (pi) => S.matches.filter((m) => m.members && m.members.some((x) => x.pi === pi)).sort((a, b) => b.start - a.start);
const form = (list, n) => list.slice(0, n).reverse().map((m) => `<i class="${m.win ? 'w' : 'l'}" title="${m.win ? 'Victoria' : 'Derrota'}"></i>`).join('');

// tu reto: anillo de avance del nivel actual, o la invitación a elegir campeón
function challenge(pi) {
  const st = msState(), key = st.champ;
  if (!key || !S.champs[key]) return '<button class="lb-reto" data-view="mastery"><span class="lb-plus">+</span><span><small>Nuevo reto</small><b>Elige un campeón para aprender</b><em>Cinco niveles, sus cruces y un plan a tu ritmo</em></span></button>';
  const { list, vs } = champGames(pi, key);
  const data = S.lm && S.lm.data[key], foes = rivals(key, data && !data.error ? data : null, vs, st.known);
  const plan = buildPlan({ role: S.profiles[pi].role, games: list, foes, done: st.done, key, prof: proficiency(pi, key, list) }), l = plan.levels[plan.current];
  const todo = l.missions.find((m) => !m.ok), c = 2 * Math.PI * 34;
  return `<button class="lb-reto" data-view="mastery"><span class="lb-ring"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" class="bg"/><circle cx="40" cy="40" r="34" class="fg" stroke-dasharray="${(c * l.progress).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 40 40)"/></svg>${cimg(key)}</span>
    <span><small>Aprendiendo a ${esc(champ(key).name)} · nivel ${plan.current + 1} de 5</small><b>${esc(l.name)}</b><em>${todo ? `${esc(todo.label)}: ${todo.have} de ${todo.need}` : 'Camino completado'}</em></span></button>`;
}

// en qué destaca cada rasgo frente a la media del equipo: barra hacia la derecha (más) o la izquierda (menos)
function bars(pr) {
  return `<div class="lb-bars">${TRAITS.map((t, i) => {
    const v = pr.score[i], w = Math.min(50, Math.abs(v) * 100);
    return `<div class="lb-bar${i === pr.best ? ' best' : ''}" title="Frente a tu rival de línea: ${pct(pr.values[i])}"><span>${t.label}</span><i><u class="${v >= 0 ? 'up' : 'dn'}" style="width:${w.toFixed(1)}%"></u></i></div>`;
  }).join('')}</div>`;
}

function me(pi, all, s, home) {
  const p = S.profiles[pi], r = rankOf(p), pr = all[pi];
  const art = s.top.map((c) => `<span style="--art:url('${splash(c.id, 'loading')}')"><em>${esc(champ(c.id).name)}<small>${c.g} ${c.g === 1 ? 'partida' : 'partidas'} · ${pct(c.w / c.g)}</small></em></span>`).join('');
  const stat = (v, l) => `<div><b>${v}</b><small>${l}</small></div>`;
  const worst = pr && TRAITS[pr.worst];
  return `<section class="lb-me">
    <div class="lb-art">${art}</div>
    <div class="lb-who">
      <p class="lb-role">${p.role ? `<img src="${roleIconUrl(p.role)}" alt="">` : ''}${ROLE_NAME[p.role] || 'Sin puesto'} del equipo</p>
      <h2>${esc(pname(pi))}</h2>
      ${home ? `<p class="lb-home">De ${esc(home.name)} · ${home.g} de tus ${s.g} partidas son con campeones de allí</p>` : ''}
      ${pr ? `<h3>${pr.title}${pr.epithet ? `<small>${pr.epithet}</small>` : ''}</h3><p>${pr.why}</p>` : '<p>Faltan partidas con el equipo para definir tu perfil.</p>'}
      ${DUTY[p.role] ? `<p class="lb-duty"><b>Lo que te toca:</b> ${DUTY[p.role]}</p>` : ''}
      ${pr ? `<p class="lb-duty"><b>Tu hueco:</b> ${worst.down}.</p>` : ''}
      <div class="lb-stats">${r ? stat(`<img src="${rankEmblem(r.tier)}" alt="">`, esc(rankLabel(r))) : ''}${stat(pct(s.wr), 'victorias')}${stat(f1(s.kda), 'KDA')}${stat(pct(s.kp), 'participación')}${stat(s.g, 'partidas')}</div>
      <span class="lb-form">${form(mineOf(pi), 10)}</span>
    </div>
    ${pr ? `<div class="lb-cmp"><small>Comparado con tus compañeros</small>${bars(pr)}</div>` : ''}
  </section>`;
}

// el reparto de papeles: cada uno con su puesto y su rasgo más marcado
function squad(mePi, all) {
  return `<div class="lb-squad">${roleOrder().map((i) => `<button data-go="player:${i}" class="${i === mePi ? 'me' : ''}">${pimg(i)}<b>${esc(pname(i))}</b><small>${ROLE_NAME[S.profiles[i].role] || ''}</small><em>${all[i] ? all[i].title : ''}</em></button>`).join('')}</div>`;
}

export function lobbyHtml(pi, { main, steps, rest }) {
  const all = teamProfiles(), s = playerStats(pi);
  const home = homeRegion(s.all.map((c) => ({ id: champ(c.id).id, g: c.g })));
  return `<div class="lb"${home ? ` style="--land:url('${home.art}?w=1920')"` : ''}>
    <section class="lb-coach">
      <img class="lb-mascot" src="${coachImg('talk')}" alt="El coach">
      <div class="lb-say">${main}<button class="lb-play" data-view="draft">Ir al draft</button></div>
    </section>
    ${me(pi, all, s, home)}
    ${squad(pi, all)}
    ${challenge(pi)}
    <div class="lb-steps">${steps.filter(Boolean).map((s) => `<div class="lb-step">${s}</div>`).join('')}</div>
    ${rest}
  </div>`;
}
