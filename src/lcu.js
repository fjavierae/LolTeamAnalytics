// Lectura OPCIONAL y de solo lectura del champ select desde el cliente de League (API local del cliente, "LCU").
// - Solo se llama a 127.0.0.1, con GET, a un único endpoint, y solo si el usuario lo activa en Ajustes.
// - La contraseña del cliente no sale de este proceso; al renderer solo llegan campeones y posiciones (nunca nombres ni PUUID).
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
function get(lock, urlPath) {
  return new Promise((resolve, reject) => {
    const req = https.request({ host: '127.0.0.1', port: lock.port, path: urlPath, method: 'GET', timeout: 1500, rejectUnauthorized: false, headers: { Authorization: 'Basic ' + Buffer.from('riot:' + lock.pw).toString('base64') } }, (res) => {
      let b = ''; res.on('data', (c) => { b += c; if (b.length > 2e6) req.destroy(); }); res.on('end', () => resolve({ status: res.statusCode, body: b }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout'))); req.on('error', reject); req.end();
  });
}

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
  return { ph, ...(ms > 0 ? { left: Math.round(ms / 1000) } : {}), me: s.localPlayerCellId, phase: (s.timer && s.timer.phase) || '', myTeam: s.myTeam.map(t), theirTeam: (s.theirTeam || []).map(t), bans: ours.concat(foes), banMine: ours.length };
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
module.exports = { session, trimSession, parseLockfile };
