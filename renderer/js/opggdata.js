// Datos de solo queue de OP.GG ya guardados en este equipo (los descarga el proceso principal una vez por parche). Uso personal.
import { S, ROLES, ROLE_NAME, esc, champ, cimg } from './core.js';

const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
S.og = S.og || { st: 'idle', data: null, prog: null, st2: null, byName: null, mu: {}, asked: {} };
const SYN_POS = { JUNGLE: 'jungle', MIDDLE: 'mid', BOTTOM: 'adc', UTILITY: 'support' };

export function loadOg(rerender) {
  const O = S.og;
  if (!window.api || !window.api.opggData) return;
  if (!window.__ogProg && window.api.onOpggProgress) {
    window.__ogProg = true;
    window.api.onOpggProgress((p) => {
      if (p.finished) { S.og.st = 'idle'; S.og.prog = null; loadOg(rerender); return; }
      S.og.prog = p;
      const el = document.getElementById('og-prog');
      if (el) el.textContent = ogProgText(p);
    });
  }
  if (O.st !== 'idle') return;
  O.st = 'loading';
  Promise.all([window.api.opggData(), window.api.opggState()]).then(([d, s]) => {
    O.data = d; O.st2 = s; O.st = 'ok'; O.byName = new Map();
    Object.values(S.champs).forEach((c) => { O.byName.set(norm(c.nameEn), c.key); O.byName.set(norm(c.name), c.key); O.byName.set(norm(c.id), c.key); });
    if (s && s.running) O.prog = s.progress;
    rerender();
  }).catch(() => { O.st = 'ok'; });
}
export const ogProgText = (p) => (p && p.total ? `${p.n}/${p.total} fichas descargadas` : 'preparando…');
export const ogReady = () => !!(S.og && S.og.data && S.og.data.champs);

export const ogRec = (key, role) => (ogReady() ? S.og.data.champs[`${key}:${role}`] || null : null);
// datos de alto elo si los hay, y si no los de todos los rangos
export const ogBest = (key, role) => { const r = ogRec(key, role); return r ? { d: r.mp || r.all, elite: !!r.mp, all: r.all } : null; };
// partidas de solo queue del campeón en cada posición (orden de ROLES), o null si no hay datos
export function ogShares(id) {
  if (!ogReady() || !S.og.data.meta) return null;
  const g = ROLES.map((r) => ((S.og.data.meta[r] || []).find((e) => e.id === id) || { play: 0 }).play || 0);
  return g.some((v) => v > 0) ? g : null;
}
// lo que se juega en una posición en solo queue: [{ id, play, wr, pick, tier }]
export function ogLaneList(role) {
  return ogReady() && S.og.data.meta && S.og.data.meta[role] ? S.og.data.meta[role].filter((e) => e.id != null && e.pick_rate >= 0.008).map((e) => ({ id: e.id, play: e.play || 0, wr: e.win_rate || 0.5, pick: e.pick_rate || 0, tier: e.tier || 3 })) : [];
}
export const ogRoles = (key) => ROLES.filter((r) => ogRec(key, r)).sort((a, b) => ((ogRec(key, b).all || {}).summary?.average_stats?.play || 0) - ((ogRec(key, a).all || {}).summary?.average_stats?.play || 0));
const nameKey = (n) => (S.og && S.og.byName ? S.og.byName.get(norm(n)) : null);

// cómo le va a MI campeón contra el rival de su línea (según los duelos de OP.GG): { wr, g } o null
export function ogLane(id, role, foeKey) {
  const r = ogRec(id, role);
  if (!r || !r.all || !foeKey) return null;
  const hit = (list) => (list || []).find((c) => nameKey(c.champion_name) === foeKey);
  const s = hit(r.all.strong_counters); if (s && s.play >= 40) return { wr: s.win_rate, g: s.play };
  const w = hit(r.all.weak_counters); if (w && w.play >= 40) return { wr: 1 - w.win_rate, g: w.play };
  return null;
}
// sinergia de MI campeón con un aliado de otra línea (win rate del dúo en solo queue)
export function ogSyn(id, role, allyRole, allyKey) {
  const r = ogRec(id, role), p = SYN_POS[allyRole];
  if (!r || !r.all || !r.all.synergies || !p) return null;
  const e = (r.all.synergies[p] || []).find((x) => nameKey(x.synergy_champion_name) === allyKey);
  return e && e.play >= 40 ? { wr: e.win_rate, g: e.play } : null;
}
// lo baneado y lo fuerte que es en solo queue
export function ogMeta(id) {
  if (!ogReady()) return null;
  let ban = 0, tier = 9, wr = 0, play = 0;
  for (const r of ROLES) { const a = ogRec(id, r) && ogRec(id, r).all && ogRec(id, r).all.summary && ogRec(id, r).all.summary.average_stats; if (a) { ban = Math.max(ban, a.ban_rate || 0); tier = Math.min(tier, a.tier || 9); if ((a.play || 0) > play) { play = a.play; wr = a.win_rate; } } }
  return play ? { ban, tier, wr, play } : null;
}
export function ogBanned() {
  if (!ogReady()) return [];
  const seen = new Map();
  for (const k of Object.keys(S.og.data.champs)) { const id = +k.split(':')[0]; if (!seen.has(id)) { const m = ogMeta(id); if (m) seen.set(id, m); } }
  return [...seen.entries()].filter(([, m]) => m.ban >= 0.05).sort((a, b) => b[1].ban - a[1].ban).map(([id, m]) => ({ id, ...m }));
}

// duelo concreto bajo demanda (se guarda para siempre en este parche)
export const ogMatchupCached = (my, foe, role) => (S.og && S.og.mu ? S.og.mu[`${my}|${foe}|${role}`] : undefined);
export function ogEnsureMatchup(my, foe, role, rerender) {
  if (!ogReady() || !foe || !my) return;
  const k = `${my}|${foe}|${role}`;
  if (S.og.mu[k] !== undefined) return;
  const stored = S.og.data.mu && S.og.data.mu[k];
  if (stored !== undefined) { S.og.mu[k] = stored; return; }
  if (S.og.asked[k]) return;
  S.og.asked[k] = true;
  window.api.opggMatchup(my, foe, role).then((r) => { S.og.mu[k] = r; rerender(); }).catch(() => { S.og.mu[k] = null; });
}

// nombres de rune/objeto por id (en tu idioma, desde Data Dragon)
export const runeName = (id) => (S.runes[id] ? S.runes[id].name : 'Runa ' + id);
export const itemName = (id) => (S.items[id] ? S.items[id].name : 'Objeto ' + id);

const pcx = (v) => Math.round((v || 0) * 100) + '%';
const SPELL = { 1: 'Purgar', 3: 'Extenuación', 4: 'Destello', 6: 'Fantasmal', 7: 'Curar', 11: 'Aplastar', 12: 'Teletransporte', 14: 'Ignición', 21: 'Barrera', 32: 'Marca' };
export const ogSpellNames = (ids) => (ids || []).map((i) => SPELL[i] || 'Hechizo ' + i).join(' + ');
const runeImg = (id) => (S.runes[id] && S.runes[id].icon ? `<img class="cimg xs" src="https://ddragon.leagueoflegends.com/cdn/img/${S.runes[id].icon}" alt="">` : '');
const itemImg = (id) => `<span class="item" title="${esc(itemName(id))}"><img src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/item/${id}.png" alt=""></span>`;
const prio = (order) => { const c = {}; (order || []).slice(0, 15).forEach((k) => { c[k] = (c[k] || 0) + 1; }); return ['Q', 'W', 'E'].sort((a, b) => (c[b] || 0) - (c[a] || 0)).join(' > '); };
const foeRow = (name, wr, g) => { const k = nameKey(name), w = Math.max(0, Math.min(1, wr || 0)); return `<div class="og-foe" title="${esc(name)} · ${pcx(wr)} · ${g} partidas">${k ? cimg(k, 'sm') : '<span class="og-noimg"></span>'}<span class="og-fn">${esc(name)}</span><span class="og-bar"><i style="width:${Math.round(w * 100)}%" class="${w >= 0.5 ? 'up' : 'dn'}"></i></span><b>${pcx(wr)}</b><small>${(g || 0).toLocaleString('es-ES')}</small></div>`; };
const foeCol = (title, sub, list) => (list && list.length ? `<div class="og-col"><h5>${title}<small>${sub}</small></h5>${list.slice(0, 5).map((x) => foeRow(x.champion_name || x.synergy_champion_name, x.win_rate, x.play)).join('')}</div>` : '');
const stat = (l, v, cls) => `<div class="og-stat ${cls || ''}"><b>${v}</b><span>${l}</span></div>`;

// ficha del campeón: solo queue y alto elo (datos de OP.GG guardados en este equipo)
export function ogPanelHtml(key) {
  if (!ogReady()) return '';
  const roles = ogRoles(key).slice(0, 2);
  if (!roles.length) return '';
  const body = roles.map((role) => {
    const rec = ogRec(key, role), a = rec.all || {}, st = (a.summary && a.summary.average_stats) || {}, mp = rec.mp, mst = mp && mp.summary && mp.summary.average_stats;
    const d = mp || a, runes = d.runes;
    const prim = runes ? (runes.primary_rune_ids || []) : [], sec = runes ? (runes.secondary_rune_ids || []) : [];
    const runeBox = (id, big) => `<div class="og-rune ${big ? 'big' : ''}" title="${esc(runeName(id))}">${runeImg(id)}<span>${esc(runeName(id))}</span></div>`;
    const items = d.core_items ? d.core_items.ids : [];
    const syn = ['jungle', 'mid', 'adc', 'support'].map((pp) => foeCol('Con ' + ({ jungle: 'jungla', mid: 'mid', adc: 'ADC', support: 'support' })[pp], 'dúo', (a.synergies || {})[pp])).join('');
    return `<div class="og-role"><div class="og-head"><h4>${ROLE_NAME[role]}</h4><span class="og-tier">Tier ${st.tier || '–'}</span></div>
      <div class="og-stats">${stat('victorias', pcx(st.win_rate), (st.win_rate || 0) >= 0.5 ? 'up' : 'dn')}${stat('pick', pcx(st.pick_rate))}${stat('ban', pcx(st.ban_rate))}${stat('partidas', (st.play || 0).toLocaleString('es-ES'))}${mst ? stat('Master+', pcx(mst.win_rate), (mst.win_rate || 0) >= 0.5 ? 'up' : 'dn') : ''}</div>
      <div class="og-grid">
        ${runes ? `<div class="og-card"><h5>Runas${mp ? ' · Master+' : ''}<small>${pcx(runes.pick_rate)} las usan</small></h5><div class="og-runes">${prim.map((id, n) => runeBox(id, n === 0)).join('')}<span class="og-sep"></span>${sec.map((id) => runeBox(id)).join('')}</div></div>` : ''}
        ${d.core_items ? `<div class="og-card"><h5>Objetos${mp ? ' · Master+' : ''}<small>núcleo en ${pcx(d.core_items.pick_rate)}</small></h5><div class="og-items">${(d.starter_items ? d.starter_items.ids : []).map(itemImg).join('')}${d.starter_items ? '<span class="og-arrow">›</span>' : ''}${items.map(itemImg).join('')}${(d.boots && d.boots.ids || []).length ? '<span class="og-arrow">›</span>' : ''}${((d.boots && d.boots.ids) || []).map(itemImg).join('')}</div><p class="og-note">Inicio › núcleo › botas</p></div>` : ''}
        ${d.summoner_spells || d.skills ? `<div class="og-card"><h5>Hechizos y habilidades</h5>${d.summoner_spells ? `<p class="og-line"><b>${esc(ogSpellNames(d.summoner_spells.ids))}</b> <small>${pcx(d.summoner_spells.pick_rate)}</small></p>` : ''}${d.skills ? `<p class="og-line">Prioridad <b>${esc(prio(d.skills.order))}</b></p><p class="og-note">${esc((d.skills.order || []).slice(0, 9).join(' › '))}…</p>` : ''}</div>` : ''}
      </div>
      <div class="og-cols">${foeCol('Le va bien contra', 'win rate suyo', a.strong_counters)}${foeCol('Le ganan', 'win rate del rival', a.weak_counters)}${syn}</div></div>`;
  }).join('<hr class="divider">');
  return `<section class="panel"><header><h3>Solo queue y alto elo</h3><span>Datos de OP.GG · parche ${esc(S.og.data.ver)}</span></header>${body}<p class="hint">Descargados una vez y guardados en tu equipo; para uso personal.</p></section>`;
}

// ajustes
export function ogSettingsHtml(cfg) {
  const O = S.og, s = O.st2 || {}, on = cfg.opggEnabled !== false, running = !!(O.prog && !O.prog.error);
  return `<section class="panel"><header><h3>Datos de OP.GG</h3><span>Solo queue y alto elo · uso personal</span></header>
    <label class="bd-ck"><input type="checkbox" data-act="opgg-toggle" ${on ? 'checked' : ''}> Usar datos de OP.GG (builds, runas, duelos, sinergias y bans de solo queue)</label>
    <p class="hint">${s.complete ? `Datos del parche <b>${esc(s.ver)}</b> descargados (${s.count} fichas) y guardados en tu equipo: no se vuelven a pedir hasta el siguiente parche.` : running ? `<b id="og-prog">${esc(ogProgText(O.prog))}</b> · sigue en segundo plano; se puede cerrar la app y se reanuda.` : on ? 'Se descargarán en segundo plano al abrir la app (unos 10-15 minutos, solo una vez por parche).' : 'Desactivado.'}</p>
    <div class="btns"><button class="btn" data-act="opgg-start">${s.complete ? 'Volver a descargar' : 'Descargar ahora'}</button><button class="btn" data-act="opgg-stop">Parar</button></div>
    <p class="hint">Los datos vienen del servidor público de OP.GG y se usan solo en tu ordenador, para ti; no se reparten con la app. Hacen falta para las builds y runas de alto nivel, los duelos y los dúos que no se pueden sacar de tus partidas. Cada petición indica el nombre de la app, como pide OP.GG.</p></section>`;
}
