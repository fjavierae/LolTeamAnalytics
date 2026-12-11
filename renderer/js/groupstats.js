// Pestaña «Grupo»: cuentas puras (sin HTML) sobre noches de juego, sinergias entre jugadores y evolución de LP.
// Todo sale de las partidas que ya hay en memoria y de las fotos del rango que guarda la app en cada sincronización.

const MIN = 60000;
export const NIGHT_GAP = 90 * MIN; // más de 90 min sin jugar = otra noche

const wrOf = (a) => (a.length ? a.filter((m) => m.win).length / a.length : NaN);

// ---------- 1. Noches de juego ----------
// Agrupa las partidas del premade en noches (hueco de más de 90 min entre el final de una y el inicio de la siguiente).
export function nights(matches, minTeam = 2) {
  const g = matches.filter((m) => m.n >= minTeam).sort((a, b) => a.start - b.start);
  const out = [];
  let cur = null;
  for (const m of g) {
    const end = m.start + m.dur * 1000;
    if (cur && m.start - cur.end <= NIGHT_GAP) { cur.games.push(m); cur.end = Math.max(cur.end, end); }
    else { cur = { start: m.start, end, games: [m] }; out.push(cur); }
  }
  for (const n of out) {
    n.w = n.games.filter((m) => m.win).length;
    n.l = n.games.length - n.w;
    n.wr = n.w / n.games.length;
    n.who = [...new Set(n.games.flatMap((m) => m.members.map((x) => x.pi)))].sort((a, b) => a - b);
  }
  return out;
}

// bloques horarios: 0 mañana (6–14), 1 tarde (14–20), 2 noche (20–24), 3 madrugada (0–6)
export const BLOCKS = ['Mañana', 'Tarde', 'Noche', 'Madrugada'];
export const blockOf = (ts) => { const h = new Date(ts).getHours(); return h < 6 ? 3 : h < 14 ? 0 : h < 20 ? 1 : 2; };
// lunes = 0 … domingo = 6
export const dayOf = (ts) => (new Date(ts).getDay() + 6) % 7;
export const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

// Mapa de calor día × franja: partidas y win rate de cada hueco
export function slotGrid(matches, minTeam = 2) {
  const cells = Array.from({ length: 7 }, () => Array.from({ length: 4 }, () => ({ g: 0, w: 0 })));
  for (const m of matches) {
    if (m.n < minTeam) continue;
    const c = cells[dayOf(m.start)][blockOf(m.start)];
    c.g++; if (m.win) c.w++;
  }
  return cells.map((row) => row.map((c) => ({ ...c, wr: c.g ? c.w / c.g : NaN })));
}

// Mejor y peor hueco con muestra suficiente (se suaviza con la media del equipo para que 3 partidas no manden)
export function slotExtremes(cells, minG = 6) {
  const all = cells.flat(), tg = all.reduce((s, c) => s + c.g, 0), tw = all.reduce((s, c) => s + c.w, 0), base = tg ? tw / tg : 0.5;
  const list = [];
  cells.forEach((row, d) => row.forEach((c, b) => { if (c.g >= minG) list.push({ d, b, g: c.g, wr: c.wr, sm: (c.w + base * 4) / (c.g + 4) }); }));
  list.sort((a, b) => b.sm - a.sm);
  return { best: list[0] || null, worst: list.length > 1 ? list[list.length - 1] : null, base };
}

// Win rate según el número de partida dentro de la noche (1.ª, 2.ª … 6.ª o más)
export function byGameNumber(ns, cap = 6) {
  const out = Array.from({ length: cap }, () => ({ g: 0, w: 0 }));
  for (const n of ns) n.games.forEach((m, i) => { const c = out[Math.min(i, cap - 1)]; c.g++; if (m.win) c.w++; });
  return out.map((c) => ({ ...c, wr: c.g ? c.w / c.g : NaN }));
}

// Win rate por duración de la noche: de media, ¿qué tal salen las noches cortas y las largas?
export function byNightLength(ns) {
  const bands = [['1–2 partidas', 1, 2], ['3–4 partidas', 3, 4], ['5 o más', 5, 99]];
  return bands.map(([label, lo, hi]) => {
    const sel = ns.filter((n) => n.games.length >= lo && n.games.length <= hi), g = sel.reduce((s, n) => s + n.games.length, 0), w = sel.reduce((s, n) => s + n.w, 0);
    return { label, nights: sel.length, g, w, wr: g ? w / g : NaN };
  });
}

// Cuántas partidas seguidas conviene jugar: el punto de corte con la mayor diferencia entre el win rate de «hasta ahí»
// y el de «lo que viene después», si es clara (más de 10 puntos) y hay muestra en los dos lados. Si no, null.
export function stopAdvice(ns) {
  const byN = byGameNumber(ns, 7);
  let best = null;
  for (let k = 2; k < 6; k++) {
    const early = byN.slice(0, k).reduce((a, c) => ({ g: a.g + c.g, w: a.w + c.w }), { g: 0, w: 0 });
    const late = byN.slice(k).reduce((a, c) => ({ g: a.g + c.g, w: a.w + c.w }), { g: 0, w: 0 });
    if (early.g < 12 || late.g < 12) continue;
    const gap = early.w / early.g - late.w / late.g;
    if (gap > 0.1 && (!best || gap > best.gap)) best = { after: k, gap, early: early.w / early.g, late: late.w / late.g, ne: early.g, nl: late.g };
  }
  return best;
}

// ---------- 3. Sinergias ----------
const has = (m, i) => m.members.some((x) => x.pi === i);
const mine = (m, i) => m.members.find((x) => x.pi === i).p;
const kdaOf = (list) => { const k = list.reduce((s, p) => s + p.k, 0), d = list.reduce((s, p) => s + p.d, 0), a = list.reduce((s, p) => s + p.a, 0); return (k + a) / Math.max(1, d); };

// Matriz de todos los pares: partidas juntos, win rate y «efecto» frente a lo que rinden por separado
export function pairMatrix(matches, N, minTogether = 5) {
  const games = matches.filter((m) => m.n >= 2);
  const M = Array.from({ length: N }, () => Array.from({ length: N }, () => null));
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const tg = games.filter((m) => has(m, i) && has(m, j));
    const ai = matches.filter((m) => has(m, i) && !has(m, j)), aj = matches.filter((m) => has(m, j) && !has(m, i));
    const cell = { g: tg.length, w: tg.filter((m) => m.win).length, wr: wrOf(tg), lift: NaN, ok: false };
    if (tg.length >= minTogether && ai.length >= minTogether && aj.length >= minTogether) { cell.lift = cell.wr - (wrOf(ai) + wrOf(aj)) / 2; cell.ok = true; }
    M[i][j] = M[j][i] = cell;
  }
  return M;
}

// Para cada jugador: con quién gana más y con quién rinde mejor él (KDA propio)
export function partners(matches, N, minTogether = 5) {
  const games = matches.filter((m) => m.n >= 2);
  return Array.from({ length: N }, (_, i) => {
    const mineG = games.filter((m) => has(m, i));
    const rows = [];
    for (let j = 0; j < N; j++) {
      if (j === i) continue;
      const w = mineG.filter((m) => has(m, j)), wo = mineG.filter((m) => !has(m, j));
      if (w.length < minTogether) continue;
      rows.push({
        j, g: w.length, wr: wrOf(w), sm: (w.filter((m) => m.win).length + 2) / (w.length + 4),
        kdaWith: kdaOf(w.map((m) => mine(m, i))), kdaWithout: wo.length >= minTogether ? kdaOf(wo.map((m) => mine(m, i))) : NaN,
      });
    }
    rows.sort((a, b) => b.sm - a.sm);
    return { i, g: mineG.length, best: rows[0] || null, worst: rows.length > 1 ? rows[rows.length - 1] : null, rows };
  });
}

// ---------- 4. LP ----------
const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND'];
const DIVS = { IV: 0, III: 1, II: 2, I: 3 };
const APEX = ['MASTER', 'GRANDMASTER', 'CHALLENGER'];
// Posición absoluta en la escalera: 400 puntos por rango, 100 por división (Maestro+ = 2800 + LP)
export function absLp(e) {
  if (!e || !e.tier) return NaN;
  if (APEX.includes(e.tier)) return 2800 + (e.lp || 0);
  const t = TIERS.indexOf(e.tier);
  return t < 0 ? NaN : t * 400 + (DIVS[e.rank] ?? 0) * 100 + (e.lp || 0);
}
const TIER_NAME = { IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'Gran Maestro', CHALLENGER: 'Aspirante' };
const ROMAN = ['IV', 'III', 'II', 'I'];
// De la posición absoluta al nombre del rango («Oro II · 47 LP»)
export function lpName(v) {
  if (!isFinite(v)) return '–';
  if (v >= 2800) return `Maestro+ · ${Math.round(v - 2800)} LP`;
  const t = Math.min(6, Math.floor(v / 400)), d = Math.min(3, Math.floor((v - t * 400) / 100));
  return `${TIER_NAME[TIERS[t]]} ${ROMAN[d]} · ${Math.round(v - t * 400 - d * 100)} LP`;
}
export const lpDivision = (v) => (isFinite(v) ? (v >= 2800 ? 'Maestro+' : lpName(v).split(' · ')[0]) : '–');

export const LP_WIN = 22, LP_LOSS = 21; // media aproximada por partida igualada; Riot no da el LP exacto de cada partida

// Serie de un jugador: fotos reales del rango + estimación hacia atrás desde el LP actual con sus partidas de Solo.
// Devuelve [{t, v, real}] ordenada por tiempo. La estimación solo cubre lo anterior a la primera foto real.
export function lpSeries(profile, matches, pi, { maxGames = 60 } = {}) {
  const ranks = profile.ranks || [];
  const cur = ranks.find((r) => r.queue === 'RANKED_SOLO_5x5');
  const real = ((profile.lpHist || []).filter((h) => h.queue === 'RANKED_SOLO_5x5').map((h) => ({ t: h.t, v: absLp(h), real: true })).filter((p) => isFinite(p.v))).sort((a, b) => a.t - b.t);
  const out = real.slice();
  if (cur && isFinite(absLp(cur))) {
    const firstReal = real.length ? real[0].t : Infinity;
    let v = real.length ? real[0].v : absLp(cur);
    const solo = matches.filter((m) => m.queue === 420 && has(m, pi)).sort((a, b) => b.start - a.start);
    // si no hay fotos reales, el punto de partida es el LP actual; si las hay, se parte de la primera foto
    const past = solo.filter((m) => m.start < firstReal).slice(0, maxGames);
    const est = [];
    if (!real.length) est.push({ t: Date.now(), v, real: false });
    for (const m of past) {
      const gain = mine(m, pi).win ? LP_WIN : -LP_LOSS;
      v = Math.max(0, v - gain);
      est.push({ t: m.start, v, real: false });
    }
    out.unshift(...est.reverse());
  }
  return out;
}

// Ritmo reciente y proyección: win rate de las últimas partidas de Solo y partidas hasta el siguiente escalón
export function lpPace(profile, matches, pi, last = 20) {
  const cur = (profile.ranks || []).find((r) => r.queue === 'RANKED_SOLO_5x5');
  if (!cur) return null;
  const solo = matches.filter((m) => m.queue === 420 && has(m, pi)).sort((a, b) => b.start - a.start).slice(0, last);
  if (solo.length < 8) return { n: solo.length, cur };
  const wr = wrOf(solo.map((m) => ({ win: mine(m, pi).win }))), perGame = wr * LP_WIN - (1 - wr) * LP_LOSS, v = absLp(cur);
  const apex = v >= 2800;
  const toUp = apex ? Infinity : 100 - (v % 100), toDown = apex ? v - 2800 : v % 100;
  let eta = null;
  if (perGame > 0.5 && !apex) eta = { dir: 'up', games: Math.ceil(toUp / perGame), to: lpName(Math.floor(v / 100) * 100 + 100) };
  else if (perGame < -0.5) eta = { dir: 'down', games: Math.ceil((toDown + 1) / -perGame), to: apex ? 'Maestro+' : v >= 100 ? lpName(Math.floor(v / 100) * 100 - 1) : null };
  return { n: solo.length, wr, perGame, cur, v, eta };
}
