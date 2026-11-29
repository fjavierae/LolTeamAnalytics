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
const chip = (name, wr, g) => { const k = nameKey(name); return `<span class="chip2 mute">${k ? cimg(k, 'xs') + ' ' : ''}${esc(name)} · ${pcx(wr)} <small>(${g})</small></span>`; };

// ficha del campeón: solo queue y alto elo (datos de OP.GG guardados en este equipo)
export function ogPanelHtml(key) {
  if (!ogReady()) return '';
  const roles = ogRoles(key).slice(0, 2);
  if (!roles.length) return '';
  const body = roles.map((role) => {
    const rec = ogRec(key, role), a = rec.all || {}, st = (a.summary && a.summary.average_stats) || {}, mp = rec.mp, mst = mp && mp.summary && mp.summary.average_stats;
    const d = mp || a, runes = d.runes;
    const rn = runes ? [...(runes.primary_rune_ids || []), ...(runes.secondary_rune_ids || [])] : [];
    const syn = ['jungle', 'mid', 'adc', 'support'].map((p) => { const l = ((a.synergies || {})[p] || []).slice(0, 3); return l.length ? `<p class="hint"><b>Con ${({ jungle: 'jungla', mid: 'mid', adc: 'ADC', support: 'support' })[p]}:</b> ${l.map((x) => chip(x.synergy_champion_name, x.win_rate, x.play)).join(' ')}</p>` : ''; }).join('');
    const ctr = (list) => (list || []).slice(0, 4).map((x) => chip(x.champion_name, x.win_rate, x.play)).join(' ');
    return `<h4 class="sub-h">${ROLE_NAME[role]} · tier ${st.tier || '–'} · ${pcx(st.win_rate)} de victorias · ${pcx(st.pick_rate)} pick · ${pcx(st.ban_rate)} ban · ${(st.play || 0).toLocaleString('es-ES')} partidas${mst ? ` · Master+: ${pcx(mst.win_rate)} en ${(mst.play || 0).toLocaleString('es-ES')}` : ''}</h4>
      ${runes ? `<p class="nw-q">Runas ${mp ? '(Master+)' : ''} · ${pcx(runes.pick_rate)} las usan</p><div class="chips">${rn.map((id) => `<span class="chip2 mute">${runeImg(id)} ${esc(runeName(id))}</span>`).join('')}</div>` : ''}
      ${d.summoner_spells ? `<p class="hint"><b>Hechizos:</b> ${esc(ogSpellNames(d.summoner_spells.ids))} (${pcx(d.summoner_spells.pick_rate)})</p>` : ''}
      ${d.core_items ? `<p class="nw-q">Objetos ${mp ? '(Master+)' : ''}</p><div class="items">${[...(d.starter_items ? d.starter_items.ids : []), ...d.core_items.ids, ...(d.boots ? d.boots.ids : [])].map(itemImg).join('')}</div><p class="hint">Inicio · núcleo · botas. El núcleo lo compra el ${pcx(d.core_items.pick_rate)} de las partidas.</p>` : ''}
      ${d.skills ? `<p class="hint"><b>Orden de habilidades:</b> ${esc(prio(d.skills.order))} · ${esc((d.skills.order || []).slice(0, 9).join(' '))}…</p>` : ''}
      ${(a.strong_counters || []).length ? `<p class="hint"><b>Le va bien contra:</b> ${ctr(a.strong_counters)}</p>` : ''}${(a.weak_counters || []).length ? `<p class="hint"><b>Le ganan:</b> ${ctr((a.weak_counters || []).map((x) => ({ ...x, win_rate: x.win_rate })))} <small>(win rate del rival)</small></p>` : ''}${syn}`;
  }).join('<hr class="divider">');
  return `<section class="panel"><header><h3>Solo queue y alto elo</h3><span>Datos de OP.GG</span></header>${body}<p class="hint">Fuente: OP.GG (solo queue, parche ${esc(S.og.data.ver)}). Se descargaron una vez y se guardan en tu equipo; son para uso personal.</p></section>`;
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
