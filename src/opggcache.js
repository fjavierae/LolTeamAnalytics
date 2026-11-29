'use strict';
// Descarga y guarda en disco los datos de OP.GG (una vez por parche, reanudable). Nada se reparte: cada equipo guarda lo suyo.
const fs = require('fs');

const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const patchOf = (ver) => String(ver || '').split('.').slice(0, 2).join('.');
const MIN_PICK = 0.008;       // por debajo de este pick rate no se descarga la línea
const MIN_PICK_ELITE = 0.02;  // el alto elo (Master+) solo para lo que se juega de verdad

function load(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } }
const keyOf = (id, role) => `${id}:${role}`;

// campeones de DDragon -> mapa por nombre normalizado
function champIndex(champions) {
  const m = new Map();
  for (const c of Object.values(champions)) { m.set(norm(c.nameEn), c); m.set(norm(c.id), c); m.set(norm(c.name), c); }
  return m;
}
const callName = (c) => String(c.id).toUpperCase();
const altName = (c) => String(c.nameEn).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');

// Estado en disco: { ver, at, complete, meta:{ROLE:[...]}, champs:{ "<key>:<ROLE>": {all, mp} }, mu:{ "<my>|<foe>|<ROLE>": {...} } }
async function sync({ client, file, version, champions, stopped, progress, now = Date.now }) {
  const ver = patchOf(version);
  let st = load(file);
  if (!st || st.ver !== ver) st = { ver, at: 0, complete: false, meta: {}, champs: {}, mu: {} };
  if (st.complete && now() - st.at < 14 * 86400e3) return { st, skipped: true };
  const idx = champIndex(champions);
  const save = (complete) => { st.at = now(); st.complete = !!complete; fs.writeFileSync(file, JSON.stringify(st)); };
  // 1) qué campeones se juegan en cada línea
  for (const role of ROLES) {
    if (stopped()) { save(false); return { st, stopped: true }; }
    if (!st.meta[role]) st.meta[role] = (await client.lane(role)).map((e) => ({ id: (idx.get(norm(e.champion)) || {}).key, ...e })).filter((e) => e.id != null);
  }
  const todo = [];
  for (const role of ROLES) for (const e of st.meta[role]) if (e.pick_rate >= MIN_PICK) todo.push({ role, e });
  let n = Object.keys(st.champs).length;
  const total = todo.length;
  for (const { role, e } of todo) {
    if (stopped()) { save(false); return { st, stopped: true }; }
    const k = keyOf(e.id, role);
    if (st.champs[k] && st.champs[k].mp !== undefined) continue;
    const ch = [...idx.values()].find((c) => c.key === e.id) || champions[e.id];
    const names = ch ? [callName(ch), altName(ch)] : [];
    const rec = st.champs[k] || {};
    try {
      if (!rec.all) { for (const nm of names) { rec.all = await client.champion(nm, role, 'all').catch(() => null); if (rec.all) break; } }
      if (rec.mp === undefined) { rec.mp = e.pick_rate >= MIN_PICK_ELITE && rec.all ? await client.champion(names[0], role, 'master_plus').catch(() => null) : null; }
      st.champs[k] = rec; n++;
    } catch { /* una ficha que falla se salta */ }
    if (n % 15 === 0) save(false);
    progress({ n, total, ver });
  }
  save(true);
  return { st, stopped: false };
}

// duelo concreto (bajo demanda): se guarda para siempre en este parche
async function matchup({ client, file, version, my, foe, role }) {
  const ver = patchOf(version);
  const st = load(file) || { ver, at: 0, complete: false, meta: {}, champs: {}, mu: {} };
  if (st.ver !== ver) return null;
  const k = `${my.key}|${foe.key}|${role}`;
  if (st.mu && st.mu[k] !== undefined) return st.mu[k];
  const raw = await client.matchup(callName(my), callName(foe), role).catch(() => null);
  // solo lo útil del duelo: hechizos, objetos de partida, botas y runas más usados
  const r = raw ? { spells: (raw.summoner_spells || []).slice(0, 2), core: (raw.core_items || []).slice(0, 3), boots: (raw.boots || []).slice(0, 1), runes: (raw.runes || []).slice(0, 1), skills: (raw.skills || []).slice(0, 1) } : null;
  st.mu = st.mu || {}; st.mu[k] = r || null;
  fs.writeFileSync(file, JSON.stringify(st));
  return st.mu[k];
}

module.exports = { sync, matchup, load, patchOf, champIndex, ROLES };
