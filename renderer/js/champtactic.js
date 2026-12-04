// Toda la información táctica de un campeón para su ficha: funciones por nivel, perfil estratégico, combos y estilos en los que encaja.
import { S, esc, champ, cimg } from './core.js';
import { FUNCS, NOTES, ROLES_VERSION, functionsOf, strategyOf } from './champroles.js';
import { ENCHANTERS, idKey } from './compsets.js';
import { SETUP, PAYOFF, DIRECT, TRIOS, CARRIERS, comboChains } from './wombo.js';
import { PLAN_KEYS, planName, planIcon, contributes } from './plans.js';

const LEVEL = [[1, 'Principales', 'main'], [0.5, 'Secundarias', 'sec'], [0.25, 'Condicionadas', 'cond']];
const SLV = (v) => (v >= 1 ? ['Principal', 'good'] : v >= 0.5 ? ['Secundario', 'ok'] : v > 0 ? ['Condicional', 'warn'] : ['No', 'mute']);
const AFF = { pick: 'Pick', poke: 'Poke / asedio', dive: 'Dive', protect: 'Protect the carry', split: 'Split push', scale: 'Front-to-back', engage: 'Teamfight / AoE', objectives: 'Control de objetivos' };
const TYPE = { air: 'levanta o desplaza por el aire', hold: 'inmoviliza a varios', group: 'junta o encierra' };
const byKey = () => new Map(Object.values(S.champs).map((c) => [idKey(c), c.key]));

export function champCombos(id) {
  const k = idKey(champ(id)), ids = byKey(), has = (x) => ids.get(x);
  const direct = DIRECT.filter((d) => (d[0] === k || d[1] === k) && has(d[0]) && has(d[1])).map((d) => ({ a: has(d[0]), b: has(d[1]), text: d[2] }));
  const trios = TRIOS.filter((t) => t.slice(0, 3).includes(k) && t.slice(0, 3).every(has)).map((t) => ({ ids: t.slice(0, 3).map(has), text: t[3] }));
  const used = new Set(direct.flatMap((d) => [d.a, d.b]));
  const other = [];
  if (SETUP[k] || PAYOFF[k]) for (const x of new Set([...Object.keys(SETUP), ...Object.keys(PAYOFF)])) {
    const o = has(x); if (!o || o === id || used.has(o)) continue;
    const c = comboChains([id, o])[0];
    if (c) other.push({ id: o, mine: c.setup === id ? 'preparas tú' : 'lo prepara', score: c.score, text: c.text });
  }
  return { setup: SETUP[k] || null, payoff: PAYOFF[k] || null, carrier: CARRIERS.has(k), direct, trios, other: other.sort((a, b) => b.score - a.score).slice(0, 10) };
}

// compacto = para la ficha rápida del draft
export function champTacticHtml(id, compact = false) {
  const c = champ(id), k = idKey(c), f = functionsOf(k), st = strategyOf(k), C = champCombos(id);
  const funcs = f ? LEVEL.map(([v, title, cls]) => { const l = Object.values(FUNCS).filter((x) => f[x[0]] === v); return l.length ? `<div class="tc-f"><small>${title}</small><div class="chips">${l.map((x) => `<span class="tc-chip ${cls}" title="${esc(x[2])}">${x[1]}</span>`).join('')}</div></div>` : ''; }).join('') : '<p class="hint">Aún sin funciones revisadas (campeón nuevo).</p>';
  const strat = `<div class="tc-st">${[['Teamfight', st.teamfight], ['Wombo-combo', st.wombo], ['Escaramuzas', st.skirmish]].map(([t, v]) => { const [txt, cls] = SLV(v); return `<div><small>${t}</small><span class="chip2 ${cls}">${txt}</span></div>`; }).join('')}</div>
    <div class="tc-f"><small>Encaja en composiciones</small><div class="chips">${st.affinity.map((a) => `<span class="tc-chip sec">${AFF[a] || a}</span>`).join('') || '<span class="chip2 mute">Sin especialización marcada</span>'}${ENCHANTERS.has(k) ? '<span class="tc-chip main">Enchanter</span>' : ''}</div></div>`;
  const plans = PLAN_KEYS.map((p) => ({ p, l: contributes(p, id).filter((x) => x !== 'afinidad con este estilo') })).filter((x) => x.l.length);
  const aporta = !compact && plans.length ? `<h4 class="sub-h">Qué aporta a cada estilo</h4><ul class="tc-ul">${plans.map((x) => `<li><b>${planIcon(x.p)} ${esc(planName(x.p))}:</b> ${esc(x.l.join(', '))}</li>`).join('')}</ul>` : '';
  const pair = (a, b, text) => `<div class="pg-ch">${cimg(a, 'sm')}<i>›</i>${cimg(b, 'sm')}<span><b>${esc(champ(a).name)} + ${esc(champ(b).name)}</b><small>${esc(text)}</small></span></div>`;
  const role = [C.setup ? `<b>Prepara:</b> ${C.setup.map((t) => TYPE[t]).join(', ')}.` : '', C.payoff ? `<b>Ejecuta:</b> necesita que le ${C.payoff.needs.map((t) => ({ air: 'los levanten', hold: 'los inmovilicen', group: 'los junten' }[t])).join(' o ')}; ${esc(C.payoff.what)}.` : '', C.carrier ? '<b>Puede llevar la bola de Orianna</b> al entrar.' : ''].filter(Boolean);
  const combos = role.length || C.direct.length || C.other.length ? `<h4 class="sub-h">Combos</h4>${role.map((r) => `<p class="tc-p">${r}</p>`).join('')}
    ${C.trios.map((t) => `<div class="pg-ch">${t.ids.map((i) => cimg(i, 'sm')).join('')}<span><b>Trío</b><small>${esc(t.text)}</small></span></div>`).join('')}
    ${C.direct.length ? `<p class="nw-q">Sinergias directas</p>${C.direct.slice(0, compact ? 4 : 12).map((d) => pair(d.a, d.b, d.text)).join('')}` : ''}
    ${C.other.length ? `<p class="nw-q">También combina con</p><div class="chips">${C.other.slice(0, compact ? 6 : 10).map((o) => `<span class="chip2 mute" title="${esc(o.text)}">${cimg(o.id, 'xs')} ${esc(champ(o.id).name)} <small>(${o.mine})</small></span>`).join('')}</div>` : ''}` : '<h4 class="sub-h">Combos</h4><p class="hint">No destaca preparando ni ejecutando combos de equipo.</p>';
  return `${funcs}${strat}${NOTES[k] ? `<p class="tc-note">${esc(NOTES[k])}</p>` : ''}${aporta}${combos}<p class="hint">Valoración táctica propia (${esc(ROLES_VERSION)}), no es un dato de Riot. Pasa el ratón por una función para ver qué significa.</p>`;
}
