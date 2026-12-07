// Números del Wrapped. Funciones puras: reciben las partidas del año y quién eres.
const REMAKE = 300;
const sum = (l, f) => l.reduce((s, x) => s + f(x), 0);

// racha más larga de victorias o de derrotas (las partidas van en orden de fecha)
function streak(rows, win) {
  let best = 0, cur = 0;
  for (const r of rows) { cur = r.p.win === win ? cur + 1 : 0; best = Math.max(best, cur); }
  return best;
}
const top = (arr) => arr.reduce((b, v, i) => (v > arr[b] ? i : b), 0);

function group(rows, keyOf) {
  const by = new Map();
  for (const r of rows) for (const key of [].concat(keyOf(r))) {
    if (key == null) continue;
    const c = by.get(key) || { key, g: 0, w: 0, k: 0, d: 0, a: 0 };
    c.g++; if (r.p.win) c.w++; c.k += r.p.k; c.d += r.p.d; c.a += r.p.a;
    by.set(key, c);
  }
  return [...by.values()].sort((a, b) => b.g - a.g || b.w - a.w);
}

// Estilo de juego: en qué destacas más frente a una referencia propia (orientativa, no es un dato de Riot)
const STYLES = [
  ['El Ejecutor', 'Las kills llevan tu firma.', (t) => t.kpm / 0.22],
  ['El Pegamento', 'Donde hay pelea, ahí estás ayudando.', (t) => t.apm / 0.3],
  ['El Granjero', 'Ni un súbdito se te escapa.', (t) => t.cspm / 7],
  ['El Vigía', 'El mapa es tuyo: lo ves todo.', (t) => t.vpm / 1.1],
  ['El Superviviente', 'Cuesta Dios y ayuda tumbarte.', (t) => 0.17 / Math.max(0.05, t.dpm)],
  ['El Cañón', 'Haces daño como si no hubiera mañana.', (t) => t.dmgpm / 750],
  ['El Kamikaze', 'Primero entras, luego preguntas.', (t) => t.dpm / 0.24],
];
export function styleOf(t) {
  const best = STYLES.map(([name, text, f]) => ({ name, text, v: f(t) })).sort((a, b) => b.v - a.v)[0];
  return { name: best.name, text: best.text };
}

// mayor desventaja de oro de la que se volvió y se ganó (necesita la línea de tiempo)
function comeback(rows, timelines) {
  let best = null;
  for (const r of rows) {
    const tl = r.p.win && timelines.get(r.m.id);
    if (!tl || !tl.g) continue;
    const idx = r.m.participants.map((p) => (p.teamId === r.p.teamId ? 1 : -1));
    for (let min = 0; min < tl.g.length; min++) {
      const diff = sum(idx.map((s, i) => s * (tl.g[min][i] || 0)), (v) => v);
      if (diff < 0 && (!best || -diff > best.gold)) best = { gold: -diff, min, championId: r.p.championId, start: r.m.start };
    }
  }
  return best;
}

export function computeWrapped(matches, puuid, { year, friends = [], timelines = new Map() } = {}) {
  const rows = matches
    .filter((m) => m.dur >= REMAKE && new Date(m.start).getFullYear() === year)
    .map((m) => ({ m, p: m.participants.find((x) => x.puuid === puuid) }))
    .filter((r) => r.p)
    .sort((a, b) => a.m.start - b.m.start);
  if (!rows.length) return null;
  const g = rows.length, w = rows.filter((r) => r.p.win).length;
  const secs = sum(rows, (r) => r.m.dur), mins = secs / 60;
  const k = sum(rows, (r) => r.p.k), d = sum(rows, (r) => r.p.d), a = sum(rows, (r) => r.p.a);
  const champs = group(rows, (r) => r.p.championId);
  const roles = group(rows, (r) => r.p.pos || null);

  const score = (r) => (r.p.k + 0.7 * r.p.a) / (r.p.d + 1) + 0.15 * r.p.k;
  const asGame = (r) => ({ championId: r.p.championId, k: r.p.k, d: r.p.d, a: r.p.a, win: r.p.win, start: r.m.start });
  const wins = rows.filter((r) => r.p.win);
  const bestGame = asGame((wins.length ? wins : rows).reduce((b, r) => (score(r) > score(b) ? r : b)));
  const mostKills = asGame(rows.reduce((b, r) => (r.p.k > b.p.k ? r : b)));

  const names = new Map(friends.filter((f) => f.puuid !== puuid).map((f) => [f.puuid, f.name]));
  const duos = group(rows, (r) => r.m.participants.filter((x) => x.teamId === r.p.teamId && names.has(x.puuid)).map((x) => x.puuid))
    .map((c) => ({ ...c, name: names.get(c.key) }));
  const luckyDuo = duos.filter((x) => x.g >= 10).sort((a, b) => b.w / b.g - a.w / a.g)[0] || null;

  const foes = group(rows, (r) => r.m.participants.filter((x) => x.teamId !== r.p.teamId).map((x) => x.championId)).filter((c) => c.g >= 8);
  const byWr = [...foes].sort((a, b) => a.w / a.g - b.w / b.g || b.g - a.g);
  const nemesis = byWr[0] || null, prey = byWr.length > 1 ? byWr[byWr.length - 1] : null;

  const months = Array(12).fill(0), hours = Array(24).fill(0), days = Array(7).fill(0);
  for (const r of rows) { const t = new Date(r.m.start); months[t.getMonth()]++; hours[t.getHours()]++; days[t.getDay()]++; }
  const night = rows.filter((r) => new Date(r.m.start).getHours() < 6).length;

  const totals = {
    kpm: k / mins, apm: a / mins, dpm: d / mins, cspm: sum(rows, (r) => r.p.cs || 0) / mins,
    vpm: sum(rows, (r) => r.p.vis || 0) / mins, dmgpm: sum(rows, (r) => r.p.dmg || 0) / mins,
  };
  return {
    year, g, w, wr: w / g, hours: secs / 3600, k, d, a, kda: (k + a) / Math.max(1, d),
    cs: sum(rows, (r) => r.p.cs || 0), wards: sum(rows, (r) => r.p.wards || 0), solo: sum(rows, (r) => r.p.solo || 0), firstBlood: rows.filter((r) => r.p.fb).length,
    champs, champCount: champs.length, roles, bestGame, mostKills, duos, luckyDuo, nemesis, prey,
    months, topMonth: top(months), topHour: top(hours), topDay: top(days), night,
    winStreak: streak(rows, true), lossStreak: streak(rows, false), comeback: comeback(rows, timelines), style: styleOf(totals),
    from: rows[0].m.start, to: rows[g - 1].m.start,
  };
}

// el año del grupo: partidas con al menos dos de vosotros
export function computeTeam(matches, friends, year) {
  const ids = new Map(friends.map((f, i) => [f.puuid, i]));
  const rows = [];
  for (const m of matches) {
    if (m.dur < REMAKE || new Date(m.start).getFullYear() !== year) continue;
    for (const team of [100, 200]) {
      const mine = m.participants.filter((p) => p.teamId === team && ids.has(p.puuid));
      if (mine.length >= 2) { rows.push({ m, mine, win: !!mine[0].win }); break; }
    }
  }
  if (!rows.length) return null;
  const pairs = new Map();
  for (const r of rows) for (let i = 0; i < r.mine.length; i++) for (let j = i + 1; j < r.mine.length; j++) {
    const key = [ids.get(r.mine[i].puuid), ids.get(r.mine[j].puuid)].sort().join('-');
    const c = pairs.get(key) || { key, g: 0, w: 0 };
    c.g++; if (r.win) c.w++;
    pairs.set(key, c);
  }
  const list = [...pairs.values()].map((c) => ({ ...c, names: c.key.split('-').map((i) => friends[+i].name) }));
  const five = rows.filter((r) => r.mine.length === 5);
  return {
    year, g: rows.length, w: rows.filter((r) => r.win).length, hours: sum(rows, (r) => r.m.dur) / 3600,
    five: five.length, fiveW: five.filter((r) => r.win).length,
    topDuo: [...list].sort((a, b) => b.g - a.g)[0] || null,
    bestDuo: list.filter((x) => x.g >= 10).sort((a, b) => b.w / b.g - a.w / a.g)[0] || null,
    kills: sum(rows, (r) => sum(r.mine, (p) => p.k)),
  };
}
