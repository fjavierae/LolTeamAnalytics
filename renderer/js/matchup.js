// El cruce de un vistazo: build y habilidades, ventanas de enfriamiento, línea al minuto 15 y duelos por tramo de partida.
// Iconos y enfriamientos de Data Dragon (todos los campeones); cifras de lolmatchups.gg (Master+).
import { S, esc, champ, cimg } from './core.js';
import { matchupVideosPanel } from './videos.js';
import { lmGet, lmRow, lmRole, lmVs } from './lmdata.js';
import { cdList, champData } from './cooldowns.js';
import { abilityIcon } from './abilicon.js';
import { runeName, itemName, loadOg, ogReady, ogMatchupCached, ogEnsureMatchup, ogRoles } from './opggdata.js';

const SPELLS = { 1: ['SummonerBoost', 'Purificar'], 3: ['SummonerExhaust', 'Extenuación'], 4: ['SummonerFlash', 'Destello'], 6: ['SummonerHaste', 'Fantasmal'], 7: ['SummonerHeal', 'Curar'], 11: ['SummonerSmite', 'Aplastar'], 12: ['SummonerTeleport', 'Teletransporte'], 14: ['SummonerDot', 'Ignición'], 21: ['SummonerBarrier', 'Barrera'], 32: ['SummonerSnowball', 'Marca'] };
const pc = (v) => (v == null ? '' : `${Math.round(v)}%`);
const item = (id, sub) => `<span class="mx-it" title="${esc(itemName(+id))}"><img src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/item/${esc(id)}.png" alt=""><small>${sub || ''}</small></span>`;
const rune = (id) => (S.runes[id] && S.runes[id].icon ? `<img class="mx-rune" src="https://ddragon.leagueoflegends.com/cdn/img/${S.runes[id].icon}" title="${esc(runeName(+id))}" alt="">` : '');
const spell = (id) => (SPELLS[id] ? `<img class="mx-sp" src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/spell/${SPELLS[id][0]}.png" title="${SPELLS[id][1]}" alt="">` : '');
const mainBuild = (d) => { const b = d && d.builds; if (!b) return null; const want = { top: 'TOP', jungle: 'JUNGLE', mid: 'MIDDLE', middle: 'MIDDLE', bot: 'BOTTOM', adc: 'BOTTOM', support: 'UTILITY' }[String(d.role).toLowerCase()]; return b[want] || Object.values(b).sort((x, y) => y.games - x.games)[0] || null; };
const box = (title, sub, body) => `<div class="mxb"><div class="mxb-h"><h4>${title}</h4><span>${sub || ''}</span></div>${body}</div>`;

function buildBox(key, d, rerender, vs) {
  const B = vs ? vs.B : mainBuild(d), title = vs ? vs.title : 'Build y habilidades';
  if (!B) return box(title, '', `<div class="empty sm">${d ? (d.error ? esc(d.error) : 'Sin datos de build.') : 'Cargando…'}</div>`);
  const D = champData(key, rerender), first = B.first[0], tree = first && B.tree[first.id], core = tree && tree.cores[0];
  const options = B.first.map((f, i) => `<span class="mx-op ${i ? '' : 'on'}">${item(f.id, '')}<b>${pc(f.pick)}</b></span>`).join('');
  const chain = [first && item(first.id, pc(first.pick)), tree && tree.boots[0] && item(tree.boots[0].id, pc(tree.boots[0].pick)), core && item(core.id, pc(core.pick)), ...((core && core.next) || []).map((id, i) => item(id, i ? '4º' : '3º'))].filter(Boolean).join('<i class="mx-ar">›</i>');
  const sk = B.skills[0];
  const maxo = sk ? String(sk.max).toUpperCase().split('-') : [];
  const icon = (k) => { const s = D && D.spells.find((x) => x.key === k); return s ? abilityIcon(D, s) : `<span class="abi"><i>${k}</i></span>`; };
  const order = sk ? sk.order.slice(0, 15).map((k, i) => `<span class="mx-lv k-${k}"><small>${i + 1}</small><b>${k.toUpperCase()}</b></span>`).join('') : '';
  const ks = B.keystones[0];
  const keys = B.keystones.map((k, i) => `<span class="mx-op ${i ? '' : 'on'}">${rune(k.id)}<b>${pc(k.pick)}</b></span>`).join('');
  const pre = ks ? `<div class="mx-ops">${keys}</div><div class="mx-runes">${ks.runes.map(rune).join('')}</div>
    <div class="mx-runes"><small>Hechizos</small>${(B.spells[0] ? B.spells[0].ids : []).map((i) => spell(+i)).join('')}<small>${pc(B.spells[0] && B.spells[0].pick)}</small>${B.start ? `<small>Inicio</small>${B.start.ids.map((id) => item(id, '')).join('')}<small>${pc(B.start.pick)}</small>` : ''}</div>` : '';
  return box(title, `${pc(B.wr)} de victorias · ${(+B.games).toLocaleString('es-ES')} part.${vs ? ' · lolmatchups.gg' : ''}`, `${pre}<div class="mx-ops">${options}</div><div class="mx-chain">${chain}</div>
    ${sk ? `<div class="mx-max"><small>Orden de máximos</small>${maxo.map(icon).join('<i class="mx-ar">›</i>')}<b>${pc(sk.pick)}</b></div><div class="mx-lvs">${order}</div>` : ''}`);
}
const cdTxt = (s) => { const l = cdList(s && s.cooldown); if (!l.length) return '—'; if (l.length > 3) return `${l[0]} → ${l[l.length - 1]}s`; return `${l.join('/')}s`; };
function cdBox(a, b, rerender) {
  const A = champData(a, rerender), B = champData(b, rerender);
  if (!A || !B) return box('Ventanas de enfriamiento', 'Rango 1 → máximo', '<div class="empty sm">Cargando habilidades…</div>');
  const rows = A.spells.map((s, i) => { const o = B.spells[i], x = cdList(s.cooldown)[0], y = cdList(o && o.cooldown)[0]; return `<div class="mx-cd">${abilityIcon(A, s, 'lg')}<div><b class="${x && y ? (x < y ? 'up' : x > y ? 'dn' : '') : ''}">${cdTxt(s)}</b><small>${esc(s.name)}</small></div><em>${s.key}</em><div class="r"><b class="${x && y ? (y < x ? 'up' : y > x ? 'dn' : '') : ''}">${cdTxt(o)}</b><small>${esc(o ? o.name : '')}</small></div>${o ? abilityIcon(B, o, 'lg') : ''}</div>`; }).join('');
  return box('Ventanas de enfriamiento', 'Rango 1 → máximo', `<div class="mx-vs"><b>${esc(champ(a).name)}</b><b>${esc(champ(b).name)}</b></div>${rows}`);
}
const diff = (label, v) => `<div class="mx-st"><small>${label}</small><b class="${v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${v == null ? '—' : `${v > 0 ? '+' : ''}${v.toLocaleString('es-ES')}`}</b></div>`;
function laneBox(r) {
  if (!r) return box('Línea al minuto 15', '', '<div class="empty sm">Sin cifras de este cruce.</div>');
  return box('Línea al minuto 15', `${r.games.toLocaleString('es-ES')} partidas`, `<div class="mx-sts">${diff('Oro', r.gold15)}${diff('CS', r.cs15)}${diff('Experiencia', r.xp15)}</div>`);
}
function duelBox(a, b, d) {
  const B = mainBuild(d), norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const k = B && Object.keys(B.vs).find((n) => norm(n) === norm(champ(b).id) || norm(n) === norm(champ(b).nameEn || ''));
  if (!k) return box('Duelos 1 contra 1 por minuto', '', '<div class="empty sm">La página solo trae esta gráfica para sus cruces más frecuentes. Está en la web.</div>');
  const f = B.vs[k];
  const bars = B.buckets.map((label, i) => { const w = f.won[i] || 0, l = f.lost[i] || 0, n = w + l, wr = n ? w / n : 0; return `<div class="mx-bar" title="${esc(label)} min: ${w} ganados de ${n}"><span><i class="${wr >= 0.5 ? 'up' : 'dn'}" style="height:${n ? Math.max(3, Math.round(wr * 100)) : 0}%;opacity:${n >= 20 ? 1 : 0.45}"></i></span><b>${n ? Math.round(wr * 100) + '%' : '–'}</b><small>${esc(label)}</small></div>`; }).join('');
  return box('Duelos 1 contra 1 por minuto', `${esc(champ(a).name)} · más apagado = menos de 20 duelos`, `<div class="mx-bars">${bars}</div>`);
}
// lo que más se juega CONTRA ese rival (guía del enfrentamiento de OP.GG): cada cifra con sus partidas
export function vsBuildBox(a, b, rerender) {
  const title = `Build contra ${esc(champ(b).name)}`, none = (t) => box(title, 'OP.GG', `<div class="empty sm">${t}</div>`);
  if (!ogReady()) { loadOg(rerender); return none(S.og && S.og.st === 'ok' ? 'Faltan los datos de OP.GG: descárgalos en Ajustes.' : 'Cargando…'); }
  const d = lmGet(a, rerender), role = (d && !d.error && lmRole(d)) || ogRoles(a)[0];
  if (!role) return none('Sin datos de este campeón en OP.GG.');
  const mu = ogMatchupCached(a, b, role);
  if (mu === undefined) { ogEnsureMatchup(a, b, role, rerender); return none('Pidiendo el enfrentamiento…'); }
  const best = (k) => [...((mu && mu[k]) || [])].sort((x, y) => (y.play || 0) - (x.play || 0));
  const core = best('core'), boots = best('boots')[0], spells = best('spells')[0], page = best('runes')[0], skills = best('skills')[0];
  if (!core.length && !page && !spells) return none('OP.GG no tiene build de este cruce.');
  const stat = (x) => `<small>${pc((x.pick_rate || 0) * 100)} la usa · ${x.play ? pc(((x.win || 0) / x.play) * 100) : '–'} gana · ${(x.play || 0).toLocaleString('es-ES')} part.</small>`;
  const row = (label, body, x) => `<div class="mx-vr"><b>${label}</b><div class="mx-chain">${body}</div>${stat(x)}</div>`;
  const items = (ids) => (ids || []).map((id) => item(id, '')).join('<i class="mx-ar">›</i>');
  const max = skills ? ['Q', 'W', 'E'].map((k) => [k, (skills.order || []).lastIndexOf(k), (skills.order || []).filter((x) => x === k).length]).sort((x, y) => y[2] - x[2] || x[1] - y[1]).map((x) => x[0]).join(' › ') : '';
  const games = Math.max(0, ...[spells, boots].filter(Boolean).map((x) => x.play || 0));
  return box(title, `OP.GG · lo más jugado en este cruce${games < 50 ? ' · muestra corta' : ''}`, `<div class="mx-vsb">
    ${core[0] ? row('Objetos', items(core[0].ids), core[0]) : ''}${core.slice(1, 3).map((x) => row('Alternativa', items(x.ids), x)).join('')}
    ${boots ? row('Botas', items(boots.ids), boots) : ''}
    ${page ? row('Runas', [...(page.primary_rune_ids || []), ...(page.secondary_rune_ids || [])].map((id) => rune(id)).join(''), page) : ''}
    ${spells ? row('Hechizos', (spells.ids || []).map((i) => spell(+i)).join(''), spells) : ''}
    ${skills ? row('Habilidades', `<span class="mx-pri">${max}</span>`, skills) : ''}</div>`);
}
export function matchupHtml(a, b, rerender) {
  const d = lmGet(a, rerender), v = lmVs(a, b, rerender), ok = d && !d.error ? d : null;
  const roles = v && v.roles, role = ok && lmRole(ok);
  const B = roles ? roles[role] || Object.values(roles).sort((x, y) => y.games - x.games)[0] : null;
  const title = `Build contra ${esc(champ(b).name)}`;
  // la build del cruce; si la web no la tiene, el duelo de OP.GG y, aparte, la general (avisando de que lo es)
  const missing = v && !B;
  const first = B ? buildBox(a, d, rerender, { B, title }) : missing ? buildBox(a, d, rerender) : box(title, 'lolmatchups.gg', `<div class="empty sm">${d && d.error ? esc(d.error) : 'Cargando…'}</div>`);
  return `${missing ? `<div class="mx-vsw">${vsBuildBox(a, b, rerender)}</div>` : ''}<div class="mx-grid">${first}${cdBox(a, b, rerender)}<div class="mx-col">${laneBox(ok ? lmRow(ok, b) : null)}${duelBox(a, b, ok)}</div></div>
    <p class="hint">${B ? `Runas, hechizos, objetos y habilidades son los de ${esc(champ(a).name)} contra ${esc(champ(b).name)}.` : missing ? 'lolmatchups.gg no tiene build propia de este cruce: arriba la de OP.GG contra este rival; «Build y habilidades» es la general del campeón.' : ''} Iconos y enfriamientos base de Data Dragon; cifras de lolmatchups.gg.</p>${matchupVideosPanel(a, b, rerender)}`;
}
// la build para la ficha del campeón
export function buildPanelHtml(key, rerender) {
  return `<div class="mx-grid one">${buildBox(key, lmGet(key, rerender), rerender)}</div><p class="hint">Build de alto elo según lolmatchups.gg.</p>`;
}
