// Conexión OPCIONAL con el cliente de League (API local del cliente, "LCU"), solo si está activada en Ajustes.
// - Solo se llama a 127.0.0.1.
// - Para leer: un único endpoint (el champ select), con GET.
// - Para escribir: solo cuando el usuario lo pide, y solo cuatro cosas: preseleccionar SU campeón (nunca lo bloquea ni banea),
//   sus hechizos, una página de runas y un set de objetos. Solo se reescriben la página y los sets de esta app (prefijo MARK);
//   una página de runas suya solo si no quedan huecos y lo confirma.
// - La contraseña del cliente no sale de este proceso; al renderer solo llegan campeones, posiciones y el resultado (nunca nombres ni PUUID).
const crypto = require('crypto');
const fs = require('fs');
const https = require('https');
const path = require('path');

const DIRS = [
  path.join('C:', path.sep, 'Riot Games', 'League of Legends'),
  path.join('D:', path.sep, 'Riot Games', 'League of Legends'),
  path.join('E:', path.sep, 'Riot Games', 'League of Legends'),
  path.join('C:', path.sep, 'Program Files', 'Riot Games', 'League of Legends'),
  path.join('C:', path.sep, 'Program Files (x86)', 'Riot Games', 'League of Legends'),
];

function parseLockfile(txt) {
  const [, , port, pw, proto] = String(txt).trim().split(':');
  if (!port || !pw || !Number.isInteger(+port)) return null;
  return { port: +port, pw, proto: proto || 'https' };
}
function findLock(extra) {
  for (const d of [extra, ...DIRS].filter(Boolean)) {
    try { const l = parseLockfile(fs.readFileSync(path.join(d, 'lockfile'), 'utf8')); if (l) return l; } catch { /* siguiente */ }
  }
  return null;
}
function call(lock, method, urlPath, body, timeout = 1500) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const headers = { Authorization: 'Basic ' + Buffer.from('riot:' + lock.pw).toString('base64'), ...(data ? { 'Content-Type': 'application/json', 'Content-Length': data.length } : {}) };
    const req = https.request({ host: '127.0.0.1', port: lock.port, path: urlPath, method, timeout, rejectUnauthorized: false, headers }, (res) => {
      let b = ''; res.on('data', (c) => { b += c; if (b.length > 4e6) req.destroy(); }); res.on('end', () => resolve({ status: res.statusCode, body: b }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout'))); req.on('error', reject); req.end(data || undefined);
  });
}
const get = (lock, urlPath) => call(lock, 'GET', urlPath);

// Reduce la sesión a lo mínimo necesario: campeón, intención de pick y posición de cada casilla.
function trimSession(s) {
  if (!s || !Array.isArray(s.myTeam)) return null;
  const t = (p) => ({ cell: p.cellId, champ: p.championId || 0, intent: p.championPickIntent || 0, pos: String(p.assignedPosition || '').toLowerCase() });
  const ids = (a) => (Array.isArray(a) ? a.filter((x) => Number.isInteger(x) && x > 0) : []);
  // fase actual: baneos mientras quede alguna acción de baneo sin hacer; después, picks
  const acts = [].concat(...(Array.isArray(s.actions) ? s.actions : [])).filter((a) => a && typeof a === 'object');
  const pend = acts.find((a) => !a.completed), ph = pend ? (pend.type === 'ban' ? 'ban' : 'pick') : 'pick';
  // los bans: el cliente suele dejar vacía la lista `bans` y solo los refleja en las acciones; se juntan ambas, por equipos
  const b = s.bans || {}, mine = new Set(s.myTeam.map((p) => p.cellId));
  const done = acts.filter((a) => a.type === 'ban' && a.completed);
  const side = (own, listed) => [...new Set(ids(done.filter((a) => mine.has(a.actorCellId) === own).map((a) => a.championId)).concat(ids(listed)))];
  const ours = side(true, b.myTeamBans), foes = side(false, b.theirTeamBans);
  const ms = s.timer && Number(s.timer.adjustedTimeLeftInPhase);
  const locked = acts.some((a) => a.type === 'pick' && a.actorCellId === s.localPlayerCellId && a.completed);
  return { ph, locked, ...(ms > 0 ? { left: Math.round(ms / 1000) } : {}), me: s.localPlayerCellId, phase: (s.timer && s.timer.phase) || '', myTeam: s.myTeam.map(t), theirTeam: (s.theirTeam || []).map(t), bans: ours.concat(foes), banMine: ours.length };
}

async function session(extraDir) {
  const lock = findLock(extraDir);
  if (!lock) return { state: 'noclient' };
  try {
    const r = await get(lock, '/lol-champ-select/v1/session');
    if (r.status === 404) return { state: 'idle' }; // cliente abierto, sin champ select
    if (r.status !== 200) return { state: 'noclient' };
    const t = trimSession(JSON.parse(r.body));
    return t ? { state: 'select', ...t } : { state: 'idle' };
  } catch { return { state: 'noclient' }; }
}

// ---------- escribir en el cliente (solo a petición del usuario) ----------
const MARK = 'PA · ';
const ok = (r) => r.status >= 200 && r.status < 300;
const fail = (message) => ({ ok: false, message });
const int = (x) => Number.isInteger(x) && x > 0 && x < 1e7;

async function champSelect(api) {
  const r = await api('GET', '/lol-champ-select/v1/session');
  if (r.status !== 200) return null;
  try { return JSON.parse(r.body); } catch { return null; }
}
// Preselecciona el campeón en TU turno de pick (o como intención). Nunca envía `completed` ni llama a /complete: bloquear es cosa tuya.
async function hover(api, { champ }) {
  if (!int(champ)) return fail('Campeón no válido.');
  const s = await champSelect(api);
  if (!s) return fail('No hay ningún champ select abierto.');
  const mine = [].concat(...(s.actions || [])).filter((a) => a && a.type === 'pick' && a.actorCellId === s.localPlayerCellId);
  const act = mine.find((a) => !a.completed);
  if (!act) return fail(mine.length ? 'Ya tienes el campeón bloqueado en el cliente.' : 'El cliente no te da turno de pick en esta cola.');
  const r = await api('PATCH', `/lol-champ-select/v1/session/actions/${Number(act.id)}`, { championId: champ });
  return ok(r) ? { ok: true } : fail('El cliente no deja preseleccionarlo (puede que no lo tengas, esté baneado o ya cogido).');
}
// Hechizos: Destello se queda en la tecla en la que ya lo llevas
async function spells(api, { ids }) {
  if (!Array.isArray(ids) || ids.length !== 2 || !ids.every(int) || ids[0] === ids[1]) return fail('Hechizos no válidos.');
  const s = await champSelect(api);
  if (!s) return fail('Los hechizos solo se pueden poner durante el champ select.');
  const me = (s.myTeam || []).find((p) => p.cellId === s.localPlayerCellId) || {};
  let [a, b] = ids;
  if ((b === 4 && me.spell1Id === 4) || (a === 4 && me.spell2Id === 4)) [a, b] = [b, a];
  const r = await api('PATCH', '/lol-champ-select/v1/session/my-selection', { spell1Id: a, spell2Id: b });
  return ok(r) ? { ok: true } : fail('El cliente no ha aceptado esos hechizos en esta cola.');
}
// Runas: la app usa una sola página (prefijo MARK) y la reescribe. Si no tiene y no quedan huecos, NO toca ninguna tuya:
// devuelve `full` con la que tienes puesta, y solo se reescribe si después lo confirmas (`replace` = su id).
async function runes(api, { name, primary, sub, perks, replace }) {
  if (!int(primary) || !int(sub) || primary === sub || !Array.isArray(perks) || perks.length !== 9 || !perks.every(int)) return fail('Página de runas incompleta.');
  const l = await api('GET', '/lol-perks/v1/pages');
  if (!ok(l)) return fail('No se pueden leer tus páginas de runas.');
  const pages = JSON.parse(l.body).filter((p) => p && p.isDeletable !== false && p.isEditable !== false);
  const page = { name: MARK + String(name || 'runas').slice(0, 40), primaryStyleId: primary, subStyleId: sub, selectedPerkIds: perks, current: true };
  let target = pages.find((p) => String(p.name || '').startsWith(MARK));
  if (!target && replace !== undefined) { target = pages.find((p) => p.id === replace && p.current); if (!target) return fail('Esa ya no es la página que tienes puesta: vuelve a intentarlo.'); }
  if (!target) {
    const r = await api('POST', '/lol-perks/v1/pages', page);
    if (ok(r)) return { ok: true };
    const cur = pages.find((p) => p.current);
    return cur ? { ok: false, full: { id: cur.id, name: String(cur.name || '').slice(0, 60) }, message: 'No te quedan huecos de runas libres.' } : fail('No se ha podido crear la página: borra una en el cliente.');
  }
  const r = await api('PUT', `/lol-perks/v1/pages/${Number(target.id)}`, { ...target, ...page });
  if (!ok(r)) return fail('El cliente no ha guardado la página de runas.');
  await api('PUT', '/lol-perks/v1/currentpage', Number(target.id));
  return { ok: true };
}
const cleanBlocks = (blocks) => (Array.isArray(blocks) ? blocks : []).slice(0, 8).map((b) => ({ type: String((b && b.type) || '').slice(0, 40), items: (Array.isArray(b && b.items) ? b.items : []).filter(int).slice(0, 12) })).filter((b) => b.items.length);
const count = (ids) => [...new Set(ids)].map((id) => ({ id: String(id), count: ids.filter((x) => x === id).length }));
// Objetos: se añade (o sustituye) el set de la app para ese campeón; los demás sets se devuelven tal cual
async function items(api, { champ, name, blocks }) {
  const list = cleanBlocks(blocks);
  if (!int(champ) || !list.length) return fail('No hay objetos que importar.');
  const me = await api('GET', '/lol-summoner/v1/current-summoner');
  const id = ok(me) ? Number(JSON.parse(me.body).summonerId) : 0;
  if (!id) return fail('El cliente no ha dado la cuenta actual.');
  const url = `/lol-item-sets/v1/item-sets/${id}/sets`;
  const g = await api('GET', url);
  const cur = ok(g) ? JSON.parse(g.body) : null;
  if (!cur || !Array.isArray(cur.itemSets)) return fail('No se pueden leer tus sets de objetos: no se toca nada.'); // sin leerlos, escribir los borraría
  const keep = cur.itemSets.filter((x) => !(String(x.title || '').startsWith(MARK) && (x.associatedChampions || []).includes(champ)));
  const set = { title: MARK + String(name || 'objetos').slice(0, 40), type: 'custom', map: 'any', mode: 'any', sortrank: 0, startedFrom: 'blank', uid: crypto.randomUUID(), associatedChampions: [champ], associatedMaps: [11, 12], preferredItemSlots: [], blocks: list.map((b) => ({ type: b.type, hideIfSummonerSpell: '', showIfSummonerSpell: '', items: count(b.items) })) };
  const r = await api('PUT', url, { ...cur, itemSets: [...keep, set], timestamp: Date.now() });
  return ok(r) ? { ok: true } : fail('El cliente no ha guardado el set de objetos.');
}
const ACTIONS = { hover, spells, runes, items };
async function act(extraDir, req, api) {
  const fn = req && Object.prototype.hasOwnProperty.call(ACTIONS, req.kind) ? ACTIONS[req.kind] : null;
  if (!fn) return fail('Acción no permitida.');
  if (!api) {
    const lock = findLock(extraDir);
    if (!lock) return fail('No encuentro el cliente de League abierto.');
    api = (method, urlPath, body) => call(lock, method, urlPath, body, 5000);
  }
  try { return await fn(api, req); } catch { return fail('El cliente de League no ha respondido.'); }
}
module.exports = { session, trimSession, parseLockfile, act, MARK };
