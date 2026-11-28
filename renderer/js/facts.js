// Datos derivados de cada partida (se calculan una vez y se guardan en m.__f)
const BIG = ['DRAGON', 'BARON_NASHOR', 'ELDER_DRAGON', 'RIFTHERALD'];

export function facts(m) {
  const hasTl = !!(m.tl && m.tl.g && m.tl.g.length > 3);
  if (m.__f && m.__f.tl === hasTl) return m.__f;
  const P = m.participants, ours = [], theirs = [];
  P.forEach((p, i) => (p.teamId === m.us ? ours : theirs).push(i));
  const sum = (idx, fn) => idx.reduce((s, i) => s + fn(P[i]), 0);
  const f = { tl: hasTl, ours, theirs, vis: [sum(ours, (p) => p.vis), sum(theirs, (p) => p.vis)], cs: [sum(ours, (p) => p.cs), sum(theirs, (p) => p.cs)], cw: [sum(ours, (p) => p.cwards || 0), sum(theirs, (p) => p.cwards || 0)], kills: [sum(ours, (p) => p.k), sum(theirs, (p) => p.k)], gold: [sum(ours, (p) => p.gold), sum(theirs, (p) => p.gold)], dmg: [sum(ours, (p) => p.dmg), sum(theirs, (p) => p.dmg)] };
  if (hasTl) {
    const tl = m.tl, G = tl.g, n = G.length;
    const diff = G.map((r) => ours.reduce((s, i) => s + r[i], 0) - theirs.reduce((s, i) => s + r[i], 0));
    f.diff = diff; f.d = {};
    for (const k of [5, 10, 15, 20, 25, 30]) f.d[k] = n > k ? diff[k] : null;
    let pk = -1e9, pkm = 0, tr = 1e9, trm = 0;
    diff.forEach((d, k) => { if (k >= 8) { if (d > pk) { pk = d; pkm = k; } if (d < tr) { tr = d; trm = k; } } });
    f.peak = pk; f.peakMin = pkm; f.trough = tr; f.troughMin = trm;
    const isOur = (id) => ours.includes(id - 1);
    const kills = [...tl.kills].sort((a, b) => a[0] - b[0]);
    f.ourDeaths = kills.filter((k) => isOur(k[2]));
    f.theirDeaths = kills.filter((k) => !isOur(k[2]));
    f.earlyDeaths = f.ourDeaths.filter((k) => k[0] < 600).length;
    f.earlyKills = f.theirDeaths.filter((k) => k[0] < 600).length;
    f.firstDeath = f.ourDeaths.length ? f.ourDeaths[0][0] : null;
    f.firstKill = f.theirDeaths.length ? f.theirDeaths[0][0] : null;
    if (tl.wk && (tl.v || 1) >= 2) f.wk = [tl.wk.filter((w) => ours.includes(w[1] - 1)).length, tl.wk.filter((w) => theirs.includes(w[1] - 1)).length];
    const mon = [...tl.mon].sort((a, b) => a[0] - b[0]), bld = [...tl.bld].sort((a, b) => a[0] - b[0]);
    f.mon = mon; f.bld = bld;
    const firstMon = (type, own) => { const e = mon.find((q) => q[2] === type && (q[1] === m.us) === own); return e ? e[0] : null; };
    f.t = { dragonUs: firstMon('DRAGON', true), dragonThem: firstMon('DRAGON', false), heraldUs: firstMon('RIFTHERALD', true), heraldThem: firstMon('RIFTHERALD', false), baronUs: firstMon('BARON_NASHOR', true), baronThem: firstMon('BARON_NASHOR', false) };
    const firstB = (own) => { const b = bld.find((q) => q[2] === 'TOWER_BUILDING' && (q[1] !== m.us) === own); return b ? b[0] : null; };
    f.t.towerUs = firstB(true); f.t.towerThem = firstB(false);
    // objetivos rivales precedidos por una muerte vuestra
    const enemyBig = mon.filter((e) => e[1] !== m.us && BIG.includes(e[2]));
    f.enemyObj = enemyBig.length;
    f.preObj = enemyBig.filter((e) => f.ourDeaths.some((k) => k[0] >= e[0] - 45 && k[0] <= e[0] + 5)).length;
    // peleas
    f.fights = [];
    let cur = [];
    const flush = () => { if (cur.length >= 3) { const od = cur.filter((k) => isOur(k[2])).length; f.fights.push({ t0: cur[0][0], t1: cur[cur.length - 1][0], ourD: od, theirD: cur.length - od }); } cur = []; };
    for (const k of kills) { if (cur.length && k[0] - cur[cur.length - 1][0] > 15) flush(); cur.push(k); }
    flush();
    f.fightsWon = f.fights.filter((q) => q.theirD > q.ourD).length;
    f.fightsLost = f.fights.filter((q) => q.ourD > q.theirD).length;
    // causa de throw
    f.throw = !m.win && pk >= 3000;
    f.comeback = m.win && tr <= -3000;
  }
  m.__f = f;
  return f;
}

// diferencia de línea de un jugador frente a su rival directo en un minuto concreto
export function laneDiff(m, x, min) {
  if (!m.tl || !m.tl.g || m.tl.g.length <= min || !x.opp) return null;
  const i = m.participants.indexOf(x.p), o = m.participants.indexOf(x.opp);
  return m.tl.g[min][i] - m.tl.g[min][o];
}
export const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
export const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), h = Math.floor(s.length / 2); return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
export const stdev = (a) => { if (a.length < 2) return NaN; const mu = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - mu) ** 2, 0) / (a.length - 1)); };
// prueba z de diferencia de proporciones
export function zTest(w1, n1, w0, n0) {
  if (!n1 || !n0) return 0;
  const p1 = w1 / n1, p0 = w0 / n0, p = (w1 + w0) / (n1 + n0), se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n0));
  return se ? (p1 - p0) / se : 0;
}
