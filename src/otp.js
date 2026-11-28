'use strict';
// Datos de jugadores "one-trick" (OTP) sacados de la API oficial de Riot: Master+ de la región, solo queue.
// Solo se guardan cifras de las partidas (runas, hechizos, objetos, rival de línea): ni nombres ni identificadores de jugador.
// Un jugador cuenta como OTP si, en sus últimas 10 partidas, el mismo campeón es el 70 % o más.
const crypto = require('crypto');

const SOLO = 420;
const OTP_SHARE = 0.7;
const KEEP_PATCHES = 3;
const hash = (puuid) => crypto.createHash('sha1').update(String(puuid)).digest('hex').slice(0, 12);

// Una partida -> fila de la persona indicada: [matchId, champ, pos, win, keystone, estilo1, estilo2, runas, hechizos, objetos, rival, parche]
function extractRow(match, puuid) {
  const info = match && match.info;
  if (!info || info.queueId !== SOLO || !info.participants) return null;
  const me = info.participants.find((p) => p.puuid === puuid);
  if (!me || !me.teamPosition) return null;
  const opp = info.participants.find((p) => p.teamId !== me.teamId && p.teamPosition === me.teamPosition);
  const st = (me.perks && me.perks.styles) || [];
  const sel = (st[0] && st[0].selections || []).concat(st[1] && st[1].selections || []).map((s) => s.perk);
  if (sel.length < 6) return null;
  return [
    match.metadata.matchId, me.championId, me.teamPosition, me.win ? 1 : 0,
    sel[0], st[0].style, st[1] ? st[1].style : 0, sel.join(','),
    [me.summoner1Id, me.summoner2Id].sort((a, b) => a - b).join(','),
    [me.item0, me.item1, me.item2, me.item3, me.item4, me.item5].filter(Boolean).join(','),
    opp ? opp.championId : 0,
    String(info.gameVersion || '').split('.').slice(0, 2).join('.'),
  ];
}

// Campeón dominante en una lista de partidas: { champ, n, total } o null
function dominant(rows) {
  const c = new Map();
  for (const r of rows) c.set(r[1], (c.get(r[1]) || 0) + 1);
  let best = null;
  for (const [champ, n] of c) if (!best || n > best.n) best = { champ, n, total: rows.length };
  return best;
}

const patchNum = (v) => { const [a, b] = String(v).split('.').map(Number); return (a || 0) * 100 + (b || 0); };
function prune(rows) {
  const ps = [...new Set(rows.map((r) => r[11]))].sort((a, b) => patchNum(b) - patchNum(a)).slice(0, KEEP_PATCHES);
  const keep = new Set(ps);
  return rows.filter((r) => keep.has(r[11]));
}

// Lista de jugadores Master+ (los de más PUNTOS primero) sin repetir
async function topPlayers(client, max) {
  const out = [];
  for (const tier of ['challenger', 'grandmaster', 'master']) {
    const lg = await client.leagueTop(tier);
    const es = ((lg && lg.entries) || []).filter((e) => e.puuid).sort((a, b) => b.leaguePoints - a.leaguePoints);
    for (const e of es) { out.push(e.puuid); if (out.length >= max) return out; }
  }
  return out;
}

// state: { rows, done:[hash...], at, complete }. Se guarda de vez en cuando para poder reanudar.
async function crawl({ client, state, save, stopped, progress, max = 400 }) {
  const done = new Set(state.done || []);
  let rows = state.rows || [];
  const seen = new Set(rows.map((r) => r[0] + '|' + r[1]));
  const list = await topPlayers(client, max);
  if (!list.length) throw new Error('La API no devolvió jugadores Master+ (¿falta la clave o es de otra región?)');
  let otps = state.otps || 0, n = 0;
  const flush = (complete) => { state.rows = rows = prune(rows); state.done = [...done]; state.otps = otps; state.at = Date.now(); state.complete = !!complete; save(state); };
  for (const puuid of list) {
    if (stopped()) { flush(false); return { stopped: true }; }
    const h = hash(puuid);
    if (done.has(h)) { n++; continue; }
    try {
      const ids = (await client.matchIds(puuid, { count: 10, queue: SOLO })) || [];
      const mine = [];
      const take = async (arr) => { for (const id of arr) { const m = await client.match(id); const r = m && extractRow(m, puuid); if (r) mine.push(r); } };
      await take(ids.slice(0, 5));
      const d5 = dominant(mine);
      if (d5 && d5.n >= 4) { await take(ids.slice(5)); }
      const d = dominant(mine);
      if (d && mine.length >= 6 && d.n / mine.length >= OTP_SHARE) {
        otps++;
        for (const r of mine) if (r[1] === d.champ) { const k = r[0] + '|' + r[1]; if (!seen.has(k)) { seen.add(k); rows.push(r); } }
      }
    } catch (e) {
      if (e && (e.code === 'AUTH' || e.code === 'NETWORK')) { flush(false); throw e; }
      // una partida o jugador que falla se salta
    }
    done.add(h); n++;
    progress({ players: n, total: list.length, otps, rows: rows.length });
    if (n % 10 === 0) flush(false);
  }
  flush(true);
  return { stopped: false };
}

module.exports = { extractRow, dominant, prune, crawl, hash, OTP_SHARE };
