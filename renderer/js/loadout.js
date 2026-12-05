// «Llevar al juego»: desde el draft se preselecciona tu campeón, se importan runas, hechizos y objetos al cliente
// y se consulta el detalle de tu cruce sin salir de la selección.
import { S, ROLE_NAME, esc, champ, cimg } from './core.js';
import { roleOf, inParty } from './analytics.js';
import { lmGet, lmVs, lmRole, lmRow, lmTipsHtml } from './lmdata.js';
import { matchupHtml } from './matchup.js';
import { loadOg, ogReady, ogBest, ogMatchupCached, ogEnsureMatchup, runeName, itemName } from './opggdata.js';
import { loadOtp, otpFor } from './otpbuilds.js';

S.load = S.load || { open: false, tab: 'build', foe: null, opt: null, msg: null, busy: false, sy: 0 };

const SPELLS = { 1: ['SummonerBoost', 'Purificar'], 3: ['SummonerExhaust', 'Extenuación'], 4: ['SummonerFlash', 'Destello'], 6: ['SummonerHaste', 'Fantasmal'], 7: ['SummonerHeal', 'Curar'], 11: ['SummonerSmite', 'Aplastar'], 12: ['SummonerTeleport', 'Teletransporte'], 14: ['SummonerDot', 'Ignición'], 21: ['SummonerBarrier', 'Barrera'], 32: ['SummonerSnowball', 'Marca'] };
const SHARDS = [5008, 5008, 5001]; // fuerza adaptable, fuerza adaptable y vida: si ninguna fuente dice cuáles
const LM_ROLE = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MIDDLE', BOTTOM: 'BOTTOM', UTILITY: 'UTILITY' };
const num = (a) => (a || []).map(Number).filter((x) => Number.isInteger(x) && x > 0);
const pc = (v) => `${Math.round(v)}%`;
const n = (v) => (+v || 0).toLocaleString('es-ES');

// ---------- quién soy en este draft ----------
const live = () => !!(S.lcu && S.lcu.state === 'select' && !(S.lcu.sim && S.lcu.sim.on));
export function mySlot() {
  if (S.lcu && S.lcu.state === 'select' && S.lcu.mePi != null) return S.lcu.mePi;
  if (S.me != null) return S.me;
  const k = S.profiles.findIndex((_, x) => inParty(x));
  return k >= 0 ? k : 0;
}
export const myChamp = () => (S.draft && S.draft.ours[mySlot()]) || null;
const ROLE_ORDER = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
export function laneFoe() {
  if (!S.draft) return null;
  const r = ROLE_ORDER.indexOf(roleOf(mySlot()));
  return (r >= 0 && S.draft.theirs[r]) || null;
}
export function foeNow() {
  const f = S.load.foe;
  return f && S.draft.theirs.includes(f) ? f : laneFoe();
}

// ---------- página de runas completa ----------
// ids: la clave y las otras cinco runas; los árboles salen de Data Dragon. Devuelve null si no forman una página válida.
export function runePage(ids, shards) {
  const list = num(ids);
  if (list.length < 6) return null;
  const tree = (id) => (S.runes[id] && S.runes[id].tree) || 0;
  const primary = tree(list[0]);
  if (!primary) return null;
  const main = list.filter((x) => tree(x) === primary).slice(0, 4);
  const rest = list.filter((x) => tree(x) && tree(x) !== primary);
  const sub = rest.length ? tree(rest[0]) : 0;
  const side = rest.filter((x) => tree(x) === sub).slice(0, 2);
  if (main.length !== 4 || side.length !== 2) return null;
  const s = num(shards);
  return { primary, sub, perks: [...main, ...side, ...(s.length === 3 ? s : SHARDS)], guessed: s.length !== 3 };
}

// ---------- de dónde sale cada propuesta ----------
const block = (type, ids) => ({ type, items: num(ids) });
const clean = (blocks) => blocks.filter((b) => b.items.length);
function fromLm(B) {
  if (!B) return null;
  const ks = B.keystones[0], first = B.first[0], tree = first && B.tree[first.id], core = tree && tree.cores[0];
  return {
    runes: ks ? ks.runes : null, shards: null, spells: B.spells[0] ? num(B.spells[0].ids) : null,
    blocks: clean([block('Inicio', B.start ? B.start.ids : []), block('Orden recomendado', [first && first.id, tree && tree.boots[0] && tree.boots[0].id, core && core.id, ...((core && core.next) || [])]), block('Otros primeros objetos', B.first.slice(1).map((x) => x.id))]),
    games: B.games, wr: B.wr,
  };
}
function fromOg(d) {
  if (!d || !d.runes) return null;
  const r = d.runes;
  return {
    runes: [...(r.primary_rune_ids || []), ...(r.secondary_rune_ids || [])], shards: r.stat_mod_ids, spells: d.summoner_spells ? num(d.summoner_spells.ids) : null,
    blocks: clean([block('Inicio', d.starter_items ? d.starter_items.ids : []), block('Núcleo', d.core_items ? d.core_items.ids : []), block('Botas', d.boots ? d.boots.ids : [])]),
    games: r.play, wr: r.play ? ((r.win || 0) / r.play) * 100 : null,
  };
}
function fromOgVs(mu, general) {
  if (!mu) return null;
  const by = (k) => [...(mu[k] || [])].sort((a, b) => (b.play || 0) - (a.play || 0));
  const page = by('runes')[0], sp = by('spells')[0], core = by('core'), boots = by('boots')[0];
  if (!page) return null;
  return {
    runes: [...(page.primary_rune_ids || []), ...(page.secondary_rune_ids || [])], shards: page.stat_mod_ids, spells: sp ? num(sp.ids) : null,
    blocks: clean([...(general ? general.blocks.filter((b) => b.type === 'Inicio') : []), ...core.slice(0, 3).map((c, i) => block(i ? `Alternativa ${i}` : 'Núcleo contra él', c.ids)), block('Botas', boots ? boots.ids : [])]),
    games: page.play, wr: page.play ? ((page.win || 0) / page.play) * 100 : null,
  };
}
// Propuestas para un campeón en una posición: primero las de ese cruce, después las generales
export function options(key, role, foe, rerender) {
  const out = [];
  const add = (id, label, vs, o) => {
    if (!o) return;
    const page = o.runes ? runePage(o.runes, o.shards) : null;
    if (!page && !o.spells && !o.blocks.length) return;
    out.push({ id, label, vs, page, spells: o.spells && o.spells.length === 2 ? o.spells : null, blocks: o.blocks, games: +o.games || 0, wr: o.wr });
  };
  const lm = lmGet(key, rerender), ok = lm && !lm.error ? lm : null;
  const og = ogReady() ? ogBest(key, role) : null, general = og ? fromOg(og.d) || fromOg(og.all) : null;
  if (foe) {
    const v = lmVs(key, foe, rerender), roles = v && v.roles;
    const B = roles ? roles[LM_ROLE[role]] || null : null;
    add('lmvs', 'lolmatchups · contra él', true, fromLm(B));
    if (ogReady()) {
      const mu = ogMatchupCached(key, foe, role);
      if (mu === undefined) ogEnsureMatchup(key, foe, role, rerender);
      add('ogvs', 'OP.GG · contra él', true, fromOgVs(mu, general));
    }
  }
  add('og', `OP.GG · lo habitual${og && og.elite ? ' (Master+)' : ''}`, false, general);
  if (ok && ok.builds) add('lm', 'lolmatchups · lo habitual', false, fromLm(ok.builds[LM_ROLE[role]] || (lmRole(ok) === role ? Object.values(ok.builds)[0] : null)));
  const otp = otpFor(key, 5).find((b) => b.role === role);
  if (otp && otp.page) add('otp', 'OTP de Master+', false, { runes: otp.page.runes, shards: null, spells: otp.spells[0] ? num(String(otp.spells[0].k).split(',')) : null, blocks: clean([block('Más comprados', otp.items.map((x) => x.k).filter((id) => S.items[id]))]), games: otp.n, wr: otp.wr * 100 });
  // los fragmentos que falten se toman de la fuente que sí los trae
  const shards = general && num(general.shards).length === 3 ? num(general.shards) : null;
  if (shards) out.forEach((o) => { if (o.page && o.page.guessed) o.page = { ...o.page, perks: [...o.page.perks.slice(0, 6), ...shards], guessed: false }; });
  return out;
}
// la que se ofrece de entrada: la del cruce si tiene muestra suficiente; si no, la habitual
export function bestOption(list) {
  return list.find((o) => o.vs && o.page && o.games >= 30) || list.find((o) => !o.vs && o.page) || list.find((o) => o.page) || list[0] || null;
}

// ---------- escribir en el cliente ----------
const send = (req) => (typeof window !== 'undefined' && window.api && window.api.lcuAction ? window.api.lcuAction(req).catch(() => ({ ok: false, message: 'El cliente de League no ha respondido.' })) : Promise.resolve({ ok: false, message: 'Solo funciona dentro de la app.' }));
export const hoverOn = () => !(S.cfgLcu && S.cfgLcu.hover === false);
// tras un clic tuyo: si ha cambiado TU campeón durante un champ select real, se preselecciona en el juego (sin bloquearlo)
export async function syncHover(before, rerender) {
  const id = myChamp();
  if (!id || id === before || !live() || !hoverOn()) return;
  const r = await send({ kind: 'hover', champ: id });
  S.load.msg = r.ok ? { ok: true, text: `${champ(id).name} preseleccionado en el juego. Bloquéalo tú cuando quieras.` } : { ok: false, text: r.message };
  if (!r.ok) S.lcu.last = ''; // vuelve a mandar lo que diga el cliente
  rerender();
}
const NAMES = { hover: 'campeón', runes: 'runas', spells: 'hechizos', items: 'objetos' };
export function requests(kind, key, role, foe, o) {
  const vsName = o && o.vs && foe ? ` vs ${champ(foe).name}` : '';
  const name = `${champ(key).name}${vsName}`;
  const all = {
    hover: live() ? { kind: 'hover', champ: key } : null,
    runes: o && o.page ? { kind: 'runes', name, primary: o.page.primary, sub: o.page.sub, perks: o.page.perks } : null,
    spells: o && o.spells && live() ? { kind: 'spells', ids: o.spells } : null,
    items: o && o.blocks.length ? { kind: 'items', champ: key, name: `${name} · ${ROLE_NAME[role]}`, blocks: o.blocks } : null,
  };
  return (kind === 'all' ? ['hover', 'runes', 'spells', 'items'] : [kind]).map((k) => all[k]).filter(Boolean);
}
async function run(kind, rerender) {
  const key = myChamp();
  if (!key || S.load.busy) return;
  const role = roleOf(mySlot()), foe = foeNow(), list = options(key, role, foe, rerender), o = list.find((x) => x.id === S.load.opt) || bestOption(list);
  const reqs = requests(kind, key, role, foe, o);
  if (!reqs.length) { S.load.msg = { ok: false, text: 'No hay nada que importar ahora mismo.' }; rerender(); return; }
  await deliver(reqs, rerender);
}
async function deliver(reqs, rerender) {
  S.load.busy = true; S.load.full = null; S.load.msg = { ok: true, text: 'Enviando al cliente…' }; rerender();
  const done = [], bad = [];
  for (const q of reqs) { const r = await send(q); if (r.ok) done.push(NAMES[q.kind]); else { bad.push(`${NAMES[q.kind]}: ${r.message}`); if (r.full) S.load.full = { req: q, page: r.full }; } }
  S.load.busy = false;
  S.load.msg = { ok: !bad.length, text: [done.length ? `Puesto en el juego: ${done.join(', ')}.` : '', ...bad].filter(Boolean).join(' ') };
  rerender();
}
export function loAction(a, rerender) {
  const [k, v] = a.split(':'), L = S.load;
  if (k === 'open') { L.fresh = !L.open; L.open = true; L.tab = v || 'build'; L.opt = null; L.msg = null; L.full = null; L.sy = 0; if (S.dui) S.dui.sg = null; }
  else if (k === 'vs') { L.fresh = !L.open; L.open = true; L.foe = +v; L.tab = 'matchup'; L.opt = null; L.sy = 0; if (S.dui) S.dui.sg = null; }
  else if (k === 'close') { L.open = false; L.msg = null; L.full = null; }
  else if (k === 'tab') { L.tab = v; L.sy = 0; }
  else if (k === 'foe') { L.foe = +v; L.opt = null; }
  else if (k === 'opt') L.opt = v;
  else if (k === 'do') { run(v, rerender); return; }
  else if (k === 'replace') { const p = L.full; if (p && !L.busy) deliver([{ ...p.req, replace: p.page.id }], rerender); return; }
  else if (k === 'keep') { L.full = null; L.msg = null; }
  rerender();
}

// ---------- barra del draft ----------
export function loadBar(rerender) {
  const key = myChamp();
  if (!key) return '';
  const foe = laneFoe(), lm = foe ? lmGet(key, rerender) : null, row = lm && !lm.error && lmRole(lm) === roleOf(mySlot()) ? lmRow(lm, foe) : null;
  const vs = foe ? `<b>${esc(champ(key).name)}</b> contra <b>${esc(champ(foe).name)}</b>${row ? ` <span class="chip2 ${row.wr >= 52 ? 'good' : row.wr <= 48 ? 'bad' : 'mute'}">${row.wr.toLocaleString('es-ES')}% de victorias · ${n(row.games)} part.</span>` : ''}` : `<b>${esc(champ(key).name)}</b> <span class="dim">· aún no hay rival en tu línea</span>`;
  const m = S.load.msg && !S.load.open ? `<small class="${S.load.msg.ok ? 'up' : 'dn'}">${esc(S.load.msg.text)}</small>` : '';
  return `<div class="lo-bar">${cimg(key, 'sm')}${foe ? `<i>vs</i>${cimg(foe, 'sm')}` : ''}<span>${vs}${m}</span>
    <div class="lo-bt">${foe ? '<button class="btn" data-lo="open:matchup">Ver el matchup</button>' : ''}<button class="btn primary" data-lo="open:build">Runas y build</button></div></div>`;
}

// ---------- panel ----------
const runeImg = (id, big) => (S.runes[id] && S.runes[id].icon ? `<img class="lo-rune ${big ? 'big' : ''}" src="https://ddragon.leagueoflegends.com/cdn/img/${S.runes[id].icon}" title="${esc(runeName(id))}" alt="">` : '');
const SHARD_NAME = { 5008: 'Fuerza adaptable', 5005: 'Vel. de ataque', 5007: 'Aceleración', 5010: 'Vel. de movimiento', 5001: 'Vida por nivel', 5011: 'Vida', 5013: 'Tenacidad' };
const spellImg = (id) => (SPELLS[id] ? `<span class="lo-sp"><img src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/spell/${SPELLS[id][0]}.png" alt="">${SPELLS[id][1]}</span>` : '');
const itemImg = (id) => `<img class="lo-item" src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/item/${id}.png" title="${esc(itemName(id))}" alt="">`;
function buildTab(key, role, foe, rerender) {
  const list = options(key, role, foe, rerender);
  if (!list.length) return `<div class="empty">${S.og && S.og.st !== 'ok' ? 'Cargando las builds…' : `Todavía no hay runas ni objetos de ${esc(champ(key).name)} en ${ROLE_NAME[role]}. Si faltan los datos de OP.GG, descárgalos en Ajustes.`}</div>`;
  const o = list.find((x) => x.id === S.load.opt) || bestOption(list);
  const tabs = list.map((x) => `<button class="${x.id === o.id ? 'on' : ''}" data-lo="opt:${x.id}"><b>${esc(x.label)}</b><small>${x.games ? `${n(x.games)} part.` : ''}${x.wr != null ? ` · ${pc(x.wr)} gana` : ''}</small></button>`).join('');
  const short = o.games && o.games < 30 ? '<p class="lo-warn">Muestra muy corta: tómalo como orientativo.</p>' : '';
  const runes = o.page ? `<section class="lo-sec"><h5>Runas</h5><div class="lo-runes">${o.page.perks.slice(0, 4).map((id, i) => runeImg(id, !i)).join('')}<span class="lo-sep"></span>${o.page.perks.slice(4, 6).map((id) => runeImg(id)).join('')}</div><p class="lo-names">${o.page.perks.slice(0, 6).map((id) => esc(runeName(id))).join(' · ')}</p><p class="lo-names dim">Fragmentos: ${o.page.perks.slice(6).map((id) => SHARD_NAME[id] || id).join(' · ')}${o.page.guessed ? ' (por defecto: esta fuente no los dice)' : ''}</p></section>` : '<section class="lo-sec"><h5>Runas</h5><p class="lo-names dim">Esta fuente no trae la página completa.</p></section>';
  const spells = o.spells ? `<section class="lo-sec"><h5>Hechizos</h5><div class="lo-sps">${o.spells.map(spellImg).join('')}</div></section>` : '';
  const items = o.blocks.length ? `<section class="lo-sec"><h5>Objetos</h5>${o.blocks.map((b) => `<div class="lo-row"><small>${esc(b.type)}</small><div>${b.items.map(itemImg).join('')}</div></div>`).join('')}</section>` : '';
  const dis = (k) => (requests(k, key, role, foe, o).length && !S.load.busy ? '' : 'disabled');
  const btn = (k, label, cls = '') => `<button class="btn ${cls}" data-lo="do:${k}" ${dis(k)}>${label}</button>`;
  return `<div class="lo-opts">${tabs}</div>${short}${runes}${spells}${items}
    <div class="lo-do">${btn('all', 'Importar todo', 'gold')}${btn('runes', 'Runas')}${btn('spells', 'Hechizos')}${btn('items', 'Objetos')}${btn('hover', 'Preseleccionar')}</div>
    <p class="hint">${live() ? 'Preseleccionar no bloquea el campeón.' : 'Sin champ select abierto solo se pueden importar runas y objetos.'} La página de runas y el set de objetos de la app llevan el prefijo «PA ·» y solo esos se reescriben; si no te quedan huecos de runas, te preguntará antes de tocar una tuya.</p>`;
}
export function loDrawer(rerender) {
  const L = S.load, key = myChamp();
  if (!L.open || !key) return '';
  if (typeof window !== 'undefined') { loadOg(rerender); loadOtp(rerender); }
  const role = roleOf(mySlot()), foe = foeNow();
  const foes = S.draft.theirs.filter(Boolean);
  const pick = foes.length ? `<div class="lo-foes"><small>Contra</small>${foes.map((id) => `<button class="${id === foe ? 'on' : ''}" data-lo="foe:${id}" title="${esc(champ(id).name)}">${cimg(id, 'sm')}</button>`).join('')}</div>` : '';
  const tabs = [['build', 'Runas y build'], ['matchup', 'Matchup'], ['tips', 'Consejos']].map(([k, l]) => `<button class="${L.tab === k ? 'on' : ''}" data-lo="tab:${k}">${l}</button>`).join('');
  const need = '<div class="empty">Cuando el rival tenga un campeón en tu línea saldrá aquí. También puedes elegir arriba contra cuál mirarlo.</div>';
  const body = L.tab === 'build' ? buildTab(key, role, foe, rerender) : !foe ? need : L.tab === 'matchup' ? matchupHtml(key, foe, rerender) : lmTipsHtml(key, foe, rerender);
  if (typeof document !== 'undefined' && typeof queueMicrotask === 'function') queueMicrotask(() => { const el = document.querySelector && document.querySelector('.lo-body'); if (el) { el.scrollTop = L.sy; el.onscroll = () => { L.sy = el.scrollTop; }; } });
  const ask = L.full ? `<div class="lo-full"><span>Para poner estas runas hay que reescribir la página que tienes puesta, <b>«${esc(L.full.page.name)}»</b>. Se pierde lo que tenía. A partir de ahí la app usará siempre ese hueco.</span><button class="btn primary" data-lo="replace">Reescribir «${esc(L.full.page.name)}»</button><button class="btn" data-lo="keep">No tocarla</button></div>` : '';
  const msg = (L.msg ? `<div class="lo-msg ${L.msg.ok ? 'ok' : 'bad'}">${esc(L.msg.text)}</div>` : '') + ask;
  const fresh = L.fresh; L.fresh = false; // la entrada solo se anima al abrirlo, no en cada actualización en vivo
  return `<aside class="lodock ${fresh ? 'fresh' : ''}"><header><div><small>Tu campeón · ${ROLE_NAME[role]}</small><h3>${esc(champ(key).name)}${foe ? ` <em>contra ${esc(champ(foe).name)}</em>` : ''}</h3></div><button class="ck-x" data-lo="close" title="Cerrar (Esc)">×</button></header>
    ${pick}<nav class="lo-tabs">${tabs}</nav>${msg}<div class="lo-body">${body}</div></aside>`;
}
