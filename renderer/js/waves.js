// Oleadas y rotaciones a partir de la timeline de Riot (posición y súbditos de cada jugador cada minuto): detecta cuándo un jugador de línea
// se fue de su línea y cuánto farmeo dejó de hacer, y si el viaje sirvió de algo (kill suya u objetivo del equipo en ese rato).
// No se ve la oleada en sí (Riot no la da): se calcula lo que costó estar fuera, que es lo que se puede comprobar en el vídeo.
const MAP = 14820, mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const ROLE = { TOP: 'top', MIDDLE: 'mid', BOTTOM: 'bot' };
const GOLD = 21; // oro aproximado por súbdito

const inLane = (role, x, y) => (role === 'TOP' ? (x < 3300 && y > x) || (y > MAP - 3300 && y > x)
  : role === 'BOTTOM' ? (y < 3300 || x > MAP - 3300) && y < x
    : Math.abs(x - y) < 2300);
const inBase = (x, y) => x + y < 4200 || x + y > 2 * MAP - 4200;
const median = (a) => { const v = [...a].sort((p, q) => p - q); return v.length ? v[v.length >> 1] : 0; };

// g: { frames: [[seg, [[x,y]|null × 10]]], cs: [[cs acumulados × 10] por minuto], roles: [rol × 10], teams: [teamId × 10], us, kills: [[t, killer, victim, ...]], mon: [[t, team, tipo]], bld: [[t, team, tipo]], name: (i) => texto, zone: (x, y) => texto }
export function waveInsights(g) {
  const out = [], { frames, cs } = g;
  if (!frames || !cs || frames.length < 6 || cs.length < 6) return out;
  const n = Math.min(frames.length, cs.length);
  g.teams.forEach((tm, i) => {
    const role = g.roles[i];
    if (tm !== g.us || !ROLE[role] || (g.only != null && i !== g.only)) return;
    const dead = new Set(); // minutos en que murió (la posición cae en la base y no cuenta)
    for (const k of g.kills || []) if (k[2] === i + 1) { dead.add(Math.ceil(k[0] / 60)); dead.add(Math.floor(k[0] / 60)); }
    const rows = [];
    for (let m = 1; m < n; m++) {
      const p = frames[m][1][i]; if (!p) continue;
      const d = cs[m][i] - cs[m - 1][i];
      rows.push({ m, d, away: !inLane(role, p[0], p[1]) && !inBase(p[0], p[1]) && !dead.has(m), lane: inLane(role, p[0], p[1]), p });
    }
    const base = median(rows.filter((r) => r.lane && r.m >= 3 && r.m <= 14).map((r) => r.d)) || 6; // lo que farmea de normal en línea
    let run = [];
    const flush = () => {
      if (run.length >= 2 && run[0].m >= 4) {
        const a = run[0].m, b = run[run.length - 1].m, t0 = 60 * (a - 1), t1 = 60 * b + 30;
        const lost = Math.round(run.reduce((s, r) => s + Math.max(0, base - r.d), 0));
        const got = (g.kills || []).some((k) => k[1] === i + 1 && k[0] >= t0 && k[0] <= t1)
          || (g.mon || []).some((e) => e[1] === g.us && e[0] >= t0 && e[0] <= t1) || (g.bld || []).some((e) => e[1] !== g.us && e[0] >= t0 && e[0] <= t1);
        const where = g.zone ? g.zone(run[0].p[0], run[0].p[1]) : '';
        const data = { i, a, b, lost, got, where };
        if (lost >= 8 && !got) out.push({ ...data, t: t0, kind: 'wave', tone: 'bad', w: 40 + lost, text: `${g.name(i)} (${ROLE[role]}) pasó del minuto ${a - 1} al ${b} fuera de su línea${where ? ` (${where})` : ''} y dejó de farmear unos ${lost} súbditos (≈ ${lost * GOLD} de oro) sin que el equipo sacara una kill suya ni un objetivo en ese rato. Una línea sin nadie se pierde: la oleada rival empuja y la torre sufre.` });
        else if (lost >= 8 && got) out.push({ ...data, t: t0, kind: 'wave', tone: 'good', w: 18, text: `${g.name(i)} (${ROLE[role]}) salió de su línea del minuto ${a - 1} al ${b} (≈ ${lost} súbditos sin farmear) y el viaje compensó: hubo kill suya u objetivo del equipo.` });
      }
      run = [];
    };
    for (const r of rows) { if (r.away) run.push(r); else flush(); }
    flush();
    // en línea pero casi sin farmear tres minutos seguidos: oleada empujada en contra o zoneo
    let low = [];
    const flushLow = () => {
      if (low.length >= 3 && low[0].m >= 4) {
        const sum = low.reduce((s, r) => s + r.d, 0);
        out.push({ t: 60 * (low[0].m - 1), kind: 'wave', tone: 'warn', w: 30 + (base * low.length - sum), text: `${g.name(i)} (${ROLE[role]}) estuvo en su línea del minuto ${low[0].m - 1} al ${low[low.length - 1].m} pero solo farmeó ${sum} súbditos en ${low.length} min (lo normal en esa línea: ${base} por minuto). Suele ser oleada empujada en contra, zoneo o aguantar bajo torre.` });
      }
      low = [];
    };
    for (const r of rows) { if (r.lane && r.m >= 4 && r.m <= 20 && r.d <= Math.max(2, Math.round(base * 0.45))) low.push(r); else flushLow(); }
    flushLow();
  });
  return out.sort((a, b) => b.w - a.w).slice(0, 8).sort((a, b) => a.t - b.t);
}
