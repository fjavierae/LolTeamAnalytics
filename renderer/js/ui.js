// Piezas visuales comunes con el aspecto de Fundamentos: franja de héroe con arte y coach, secciones con banda ilustrada,
// tarjetas con círculo numerado. Así todas las pantallas se leen igual.
import { S, esc, coachImg, splash } from './core.js';
import { playerStats } from './profile.js';

// ilustraciones del jugador: sus campeones más jugados (o los del grupo si aún no tiene)
export function arts(pi) {
  const ids = [];
  try { for (const t of playerStats(pi).top || []) ids.push(t.id); } catch { /* sin datos */ }
  const pl = S.T && S.T.players && S.T.players[pi];
  if (pl && pl.main != null) ids.push(pl.main);
  for (const k of Object.keys(S.champs || {}).slice(0, 4)) ids.push(+k);
  return [...new Set(ids)].filter((k) => S.champs && S.champs[k]).slice(0, 6).map((k) => splash(k));
}
export const ring = (n, frac, label = '') => {
  const r = 38, c = 2 * Math.PI * r;
  return `<svg class="fu-ring" viewBox="0 0 96 96"><circle cx="48" cy="48" r="${r}" class="bg"/><circle cx="48" cy="48" r="${r}" class="fg" stroke-dasharray="${(c * Math.min(1, Math.max(0, frac))).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 48 48)"/><text x="48" y="${label ? 52 : 57}" class="n">${n}</text>${label ? `<text x="48" y="68" class="t">${esc(label)}</text>` : ''}</svg>`;
};
export const hero = ({ kicker, title, text = '', ringHtml = '', actions = '', mood = 'talk', art = '', extra = '' }) =>
  `<section class="panel td-main fu-hero art"${art ? ` style="--hero:url('${art}')"` : ''}>${ringHtml}<div class="fu-hero-t"><small class="td-kick">${kicker}</small><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}${extra}${actions ? `<div class="btns">${actions}</div>` : ''}</div><img class="fu-coach" src="${coachImg(mood)}" alt=""></section>`;
export const level = ({ title, about = '', art = '', count = null, total = null, body = '', cls = '' }) =>
  `<section class="fu-level ${cls}"><header${art ? ` style="--art:url('${art}')"` : ''}><div><h3>${title}</h3>${about ? `<p>${about}</p>` : ''}</div>${total != null ? `<span class="fu-cnt"><b>${count}</b> de ${total}</span>` : ''}</header>${total ? `<div class="fu-prog"><i style="width:${Math.round((count / total) * 100)}%"></i></div>` : ''}${body}</section>`;
export const card = ({ dot = '', title, text = '', tags = [], cls = '', attrs = '', extra = '' }) =>
  `<${attrs ? 'button' : 'div'} class="fu-card ${cls}" ${attrs}><i class="fu-dot">${dot}</i><span class="fu-ct"><b>${title}</b>${text ? `<small>${text}</small>` : ''}${tags.length ? `<span class="fu-tags">${tags.map((t) => `<span class="fu-tag ${t[1] || ''}">${t[0]}</span>`).join('')}</span>` : ''}${extra}</span></${attrs ? 'button' : 'div'}>`;
export const cards = (list) => `<div class="fu-cards">${list.join('')}</div>`;
