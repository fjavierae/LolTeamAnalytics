// Diagnóstico causal de una partida: qué falló, con qué evidencia y qué regla aplicar.
// Módulo puro (sin DOM): usa solo lo que guarda la timeline (oro/xp/CS por minuto, kills con posición y nº de asistentes,
// wards colocadas con su tipo, objetivos épicos y estructuras). No inventa lo que no se puede saber (p. ej. dónde estaban
// los compañeros: la timeline solo da un fotograma por minuto), así que las reglas se formulan como reglas, no como hechos.
const MAP = 14870;
export const BIG = ['DRAGON', 'BARON_NASHOR', 'ELDER_DRAGON', 'RIFTHERALD'];
const OBJ = { DRAGON: 'dragón', BARON_NASHOR: 'barón', ELDER_DRAGON: 'dragón anciano', RIFTHERALD: 'heraldo' };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// territorio relativo a nuestro lado del mapa
export function territory(x, y, us) {
  const s = x + y - MAP, own = us === 100 ? s < 0 : s > 0;
  if (x + y < 3600) return us === 100 ? 'base_own' : 'base_enemy';
  if (x + y > 2 * MAP - 3600) return us === 100 ? 'base_enemy' : 'base_own';
  if (Math.abs(s) < 1800) return 'river';
  if (Math.abs(x - y) < 1400 || ((x < 2700 || y > MAP - 2700) && y > x) || ((y < 2700 || x > MAP - 2700) && y < x)) return 'lane';
  return own ? 'jungle_own' : 'jungle_enemy';
}
export const TERR = { base_own: 'vuestra base', base_enemy: 'la base enemiga', river: 'el río', lane: 'una línea', jungle_own: 'vuestra jungla', jungle_enemy: 'la jungla enemiga' };

export function diagnose(m, label = (i) => 'J' + (i + 1)) {
  const tl = m.tl;
  const out = { ok: false, findings: [], deaths: [], lanes: [], fights: [], conv: { won: 0, conv: 0, lost: 0, lostGaveObj: 0 }, vision: [] };
  if (!tl || !tl.g || tl.g.length < 4 || !tl.kills) return out;
  const P = m.participants, ours = [], theirs = [];
  P.forEach((p, i) => (p.teamId === m.us ? ours : theirs).push(i));
  const isOur = (id) => ours.includes(id - 1);
  const kills = [...tl.kills].sort((a, b) => a[0] - b[0]);
  const mon = [...(tl.mon || [])].sort((a, b) => a[0] - b[0]);
  const bld = [...(tl.bld || [])].sort((a, b) => a[0] - b[0]);
  const wd = tl.wd || [];
  out.ok = true;
  const F = (f) => out.findings.push(f);

  // ---- peleas ----
  let cur = [];
  const flush = () => {
    if (cur.length >= 3) {
      const ourD = cur.filter((k) => isOur(k[2])).length, theirD = cur.length - ourD, t0 = cur[0][0], t1 = cur[cur.length - 1][0];
      const pos = cur.filter((k) => k[4] != null);
      const z = pos.length ? territory(pos.reduce((s, k) => s + k[4], 0) / pos.length, pos.reduce((s, k) => s + k[5], 0) / pos.length, m.us) : null;
      out.fights.push({ t0, t1, ourD, theirD, z, kills: cur });
    }
    cur = [];
  };
  for (const k of kills) { if (cur.length && k[0] - cur[cur.length - 1][0] > 15) flush(); cur.push(k); }
  flush();
  const fightOf = (k) => out.fights.find((f) => f.kills.includes(k));
  const enemyObjAfter = (t, w) => mon.find((e) => e[0] >= t - 10 && e[0] <= t + w && e[1] !== m.us && BIG.includes(e[2]));
  const ourObjAfter = (t, w) => mon.find((e) => e[0] >= t && e[0] <= t + w && e[1] === m.us && BIG.includes(e[2]));
  const towerLost = (t, w) => bld.find((b) => b[0] >= t && b[0] <= t + w && b[1] === m.us && (b[2] === 'TOWER_BUILDING' || b[2] === 'INHIBITOR_BUILDING'));
  const towerTaken = (t, w) => bld.find((b) => b[0] >= t && b[0] <= t + w && b[1] !== m.us && (b[2] === 'TOWER_BUILDING' || b[2] === 'INHIBITOR_BUILDING'));

  for (const f of out.fights) {
    const net = f.theirD - f.ourD;
    if (net > 0) { // la ganamos
      out.conv.won++;
      const o = ourObjAfter(f.t1, 90), tw = towerTaken(f.t1, 90);
      f.conv = o ? OBJ[o[2]] : tw ? 'torre' : null;
      if (f.conv) out.conv.conv++;
      else if (net >= 2) F({ t: f.t0, kind: 'fight_unconverted', sev: 1.6 + Math.min(1, net / 4), who: [], title: `Pelea ganada sin convertir (${f.ourD}–${f.theirD})`, evidence: `${mmss(f.t0)}${f.z ? ' en ' + TERR[f.z] : ''}: ${f.theirD} bajas rivales por ${f.ourD} vuestras, y en los 90 s siguientes no cayó ningún objetivo ni torre.`, action: 'Tras ganar una pelea, decidid en voz alta el objetivo (torre, dragón o barón) antes de volver a la base.' });
    } else if (net < 0) {
      out.conv.lost++;
      const o = enemyObjAfter(f.t1, 90), tw = towerLost(f.t1, 90);
      f.conv = o ? OBJ[o[2]] : tw ? 'torre' : null;
      if (f.conv) out.conv.lostGaveObj++;
      F({ t: f.t0, kind: 'fight_lost', sev: 2 + (f.conv ? 1 : 0) + Math.min(1, -net / 4), who: [], title: `Pelea perdida (${f.ourD}–${f.theirD})${f.conv ? ' y el rival toma ' + f.conv : ''}`, evidence: `${mmss(f.t0)}${f.z ? ' en ' + TERR[f.z] : ''}: ${f.ourD} bajas vuestras por ${f.theirD} rivales${f.conv ? `; el rival convierte con ${f.conv} en los 90 s siguientes` : ''}.`, action: f.z === 'jungle_enemy' || f.z === 'base_enemy' ? 'Se peleó en territorio rival: sin visión y sin ultis preparadas, no entréis; esperad a que ellos vengan.' : 'Antes de iniciar, comprobad ultis y summoners de los dos lados; si faltan, no iniciéis y cededle el objetivo.' });
    }
  }

  // ---- muertes propias fuera de peleas grandes ----
  const costSeen = new Map();
  for (const k of kills) {
    if (!isOur(k[2])) continue;
    const v = k[2] - 1, f = fightOf(k), z = k[4] != null ? territory(k[4], k[5], m.us) : null, t = k[0];
    const o = enemyObjAfter(t, 45), tw = towerLost(t, 30); // ventanas estrictas: la muerte tiene que ser la causa probable
    const D = { t, v, z, fight: !!f, assists: k[3], solo: !f && k[3] === 0 && k[1] > 0, tag: 'other', cost: o ? OBJ[o[2]] : tw ? 'torre' : null };
    if (f) D.tag = 'fight';
    else if (D.cost) D.tag = 'cost';
    else if (z === 'jungle_enemy' || z === 'base_enemy') D.tag = 'deep';
    else if (k[3] >= 2) D.tag = 'caught';
    else if (t < 600 && z === 'lane') D.tag = 'lane';
    out.deaths.push(D);
    if (f) continue;
    const nm = label(v), mins = t / 60;
    if (D.tag === 'cost' && costSeen.has((o || tw)[0])) { const f0 = costSeen.get((o || tw)[0]); f0.who.push(v); f0.title = `${f0.who.map(label).join(' y ')} mueren y el rival toma ${D.cost}`; f0.evidence += ` También ${mmss(t)}.`; f0.sev += 0.3; }
    else if (D.tag === 'cost') { F({ t, kind: 'death_cost', sev: 2.2 + (o ? 0.8 : 0), who: [v], title: `${nm} muere y el rival toma ${D.cost}`, evidence: `${mmss(t)}${z ? ' en ' + TERR[z] : ''}: la muerte (${k[3] + 1} atacante${k[3] ? 's' : ''}) precede a ${o ? 'la toma del ' + D.cost : 'la caída de una torre'} en menos de un minuto.`, action: 'Con un compañero muerto y un objetivo a punto de aparecer o caer, no lo defendáis: reagrupad en otro sitio y cedédselo.' }); costSeen.set((o || tw)[0], out.findings[out.findings.length - 1]); }
    else if (D.tag === 'deep' && mins >= 5) F({ t, kind: 'death_deep', sev: 1.4, who: [v], title: `${nm} muere en ${TERR[z]}`, evidence: `${mmss(t)}: muerte en territorio rival${k[3] >= 1 ? ` con ${k[3] + 1} enemigos encima` : ''}.`, action: 'Sin ward ni información del jungla rival, no cruces del río hacia su jungla.' });
    else if (D.tag === 'caught') F({ t, kind: 'death_caught', sev: 1.1, who: [v], title: `${nm} cazado por ${k[3] + 1} rivales`, evidence: `${mmss(t)}${z ? ' en ' + TERR[z] : ''}: ${k[3] + 1} enemigos participan en la muerte fuera de una pelea de equipo.`, action: 'Si vas a pasar por un sitio sin visión, ve con un compañero o con una ward; las muertes de uno contra tres suelen ser evitables.' });
    else if (D.tag === 'lane' && t < 480) F({ t, kind: 'death_lane', sev: 0.9, who: [v], title: `${nm} muere en línea antes del 8:00`, evidence: `${mmss(t)}: una muerte temprana cuesta nivel, oro y la oleada.`, action: 'En los primeros minutos, ante un rival con más nivel o con el jungla cerca, no cambies golpes: pierde un súbdito antes que la vida.' });
  }
  // muertes repetidas del mismo jugador en 5 min
  const byP = {};
  for (const d of out.deaths) (byP[d.v] ||= []).push(d.t);
  for (const [v, ts] of Object.entries(byP)) for (let i = 0; i + 1 < ts.length; i++) if (ts[i + 1] - ts[i] < 300 && ts[i] > 300) { F({ t: ts[i + 1], kind: 'death_streak', sev: 1.2, who: [+v], title: `${label(+v)} muere dos veces en menos de 5 minutos`, evidence: `${mmss(ts[i])} y ${mmss(ts[i + 1])}.`, action: 'Tras una muerte, dos minutos de juego seguro (farmear bajo torre, mirar el mapa) antes de volver a buscar peleas.' }); break; }

  // ---- línea: diferencia con el rival directo ----
  for (const x of m.members) {
    const i = P.indexOf(x.p), o = x.opp ? P.indexOf(x.opp) : -1;
    if (o < 0 || tl.g.length < 16) continue;
    const gd = (k) => tl.g[k][i] - tl.g[k][o], cd = (k) => (tl.c ? tl.c[k][i] - tl.c[k][o] : 0), xd = (k) => (tl.x ? tl.x[k][i] - tl.x[k][o] : 0);
    const early = out.deaths.filter((d) => d.v === i && d.t < 600).length, kEarly = kills.filter((k) => k[1] === i + 1 && k[0] < 600).length;
    const L = { i, o, gd10: gd(10), gd15: gd(15), cd10: cd(10), cd15: cd(15), xd10: xd(10), early, kEarly };
    out.lanes.push(L);
    if (L.gd15 <= -600 || L.gd10 <= -500) {
      const why = early >= 1 && L.cd10 > -8 ? `${early} muerte${early > 1 ? 's' : ''} antes del 10` : L.cd10 <= -8 ? `${Math.abs(L.cd10)} CS menos que el rival al 10` : 'trades perdidos y oro de kills del rival';
      const action = early >= 1 && L.cd10 > -8 ? 'La línea se pierde por muertes, no por farmeo: en cuanto el rival suba de nivel o el jungla enemigo esté en vuestro lado, dejad de cambiar golpes.' : L.cd10 <= -8 ? 'Es un problema de farmeo: practicar el último golpe sin cambiar golpes hasta el 10 (objetivo: menos de 5 CS de diferencia).' : 'Revisa los cambios de golpes de los primeros 6 minutos: ¿cambiabas cuando el rival tenía el hechizo o la ventaja de nivel?';
      F({ t: 600, kind: 'lane_lost', sev: Math.min(3, 1 + Math.abs(Math.min(L.gd15, L.gd10)) / 800), who: [i], title: `${label(i)} pierde la línea (${Math.round(L.gd15)} de oro al 15)`, evidence: `Al min 10: ${Math.round(L.gd10)} de oro, ${L.cd10 >= 0 ? '+' : ''}${L.cd10} CS, ${L.xd10 >= 0 ? '+' : ''}${Math.round(L.xd10)} xp. Causa probable: ${why}.`, action });
    }
  }

  // ---- visión previa a los objetivos épicos ----
  const wardsOurs = wd.filter((w) => isOur(w[1]));
  if (wd.length > 4 && wardsOurs.length) {
    for (const e of mon) {
      if (!BIG.includes(e[2]) || e[0] < 240) continue;
      const t = e[0], ourT = e[1] === m.us, pre = wardsOurs.filter((w) => w[0] >= t - 150 && w[0] <= t), ctrl = pre.filter((w) => w[2] === 'CONTROL_WARD').length;
      out.vision.push({ t, obj: OBJ[e[2]], ours: ourT, n: pre.length, ctrl });
      if (!ourT && pre.length <= 1) F({ t, kind: 'vision_prep', sev: e[2] === 'BARON_NASHOR' ? 2.4 : 1.5, who: [], title: `El rival toma el ${OBJ[e[2]]} sin visión previa vuestra`, evidence: `${mmss(t)}: vuestro equipo colocó ${pre.length} ward${pre.length === 1 ? '' : 's'} en los 2:30 anteriores (${ctrl} de control).`, action: `Dos minutos antes de que aparezca el ${OBJ[e[2]]}, el support y el jungla colocan wards alrededor y una de control; sin visión no podéis decidir si contestar.` });
    }
  }

  // ---- pico de ventaja desperdiciado ----
  const diff = tl.g.map((r) => ours.reduce((s, i) => s + r[i], 0) - theirs.reduce((s, i) => s + r[i], 0));
  let pk = -1e9, pkm = 0;
  diff.forEach((d, k) => { if (k >= 8 && d > pk) { pk = d; pkm = k; } });
  out.peak = pk; out.peakMin = pkm;
  if (!m.win && pk >= 3000) F({ t: pkm * 60, kind: 'throw', sev: 3.5, who: [], title: `Se escapa una ventaja de +${Math.round(pk).toLocaleString('es-ES')} de oro`, evidence: `Pico al minuto ${pkm}; la partida se perdió después.`, action: 'Con ventaja, jugad por objetivos de bajo riesgo (torres, dragón) y evitad peleas sin visión: el rival necesita pelear, vosotros no.' });

  out.findings.sort((a, b) => b.sev - a.sev || a.t - b.t);
  return out;
}

// Hábitos de un jugador: patrones propios que se repiten en varias partidas (con timeline).
export const HABITS = {
  death_cost: 'Mueres justo antes de que el rival tome un objetivo o una torre',
  death_deep: 'Mueres en la jungla enemiga',
  death_caught: 'Te cazan entre 3 o más fuera de las peleas',
  death_lane: 'Mueres pronto en línea (antes del 8:00)',
  death_streak: 'Doble muerte en menos de 5 minutos',
  lane_lost: 'Pierdes la línea (más de 600 de oro por debajo al 15)',
};
const memo = new WeakMap();
export const diag = (m) => { let d = memo.get(m); if (!d) { d = diagnose(m); memo.set(m, d); } return d; };

// Con la partida ya perdida (más de 1.500 de oro abajo) las muertes suelen ser consecuencia y no causa: no cuentan como hábito.
const BEHIND = -1500;
const teamLead = (m, i, t) => {
  const g = m.tl && m.tl.g;
  if (!g || !g.length) return 0;
  const row = g[Math.max(0, Math.min(Math.floor((t || 0) / 60), g.length - 1))], us = m.participants[i].teamId;
  return row.reduce((s, v, k) => s + (m.participants[k] && m.participants[k].teamId === us ? v : -v), 0);
};
export const habitHits = (m, i, kind) => diag(m).findings.filter((f) => f.kind === kind && f.who.includes(i) && (kind === 'lane_lost' || teamLead(m, i, f.t) > BEHIND));
// cuánto más tiene que aparecer en las derrotas que en las victorias para decir que las separa
export const HABIT_GAP = 0.15;

// entries: [{ m, x }] (partida y su miembro del premade)
// habits: los que aparecen claramente más en derrotas que en victorias; all: todos los frecuentes
export function playerHabits(entries) {
  const rows = entries.filter((q) => q.m.tl && q.m.tl.kills).map((q) => ({ q, D: diag(q.m), i: q.m.participants.indexOf(q.x.p) })).filter((r) => r.D.ok && r.i >= 0)
    .sort((a, b) => a.q.m.start - b.q.m.start);
  const G = rows.length, out = { games: G, habits: [], all: [] };
  if (G < 6) return out;
  const half = Math.floor(G / 2), nW = rows.filter((r) => r.q.m.win).length, nL = G - nW;
  for (const kind of Object.keys(HABITS)) {
    const has = rows.map((r) => { const f = habitHits(r.q.m, r.i, kind); return f.length ? f : null; });
    const n = has.filter(Boolean).length;
    if (n < 3 || n / G < 0.2) continue;
    const winW = rows.filter((r, k) => has[k] && r.q.m.win).length, winWo = rows.filter((r, k) => !has[k] && r.q.m.win).length;
    const old = has.slice(0, half).filter(Boolean).length / half, rec = has.slice(half).filter(Boolean).length / (G - half);
    const sev = has.filter(Boolean).reduce((s, f) => s + f[0].sev, 0) / n;
    const inW = nW ? winW / nW : NaN, inL = nL ? (n - winW) / nL : NaN, gap = nW >= 3 && nL >= 3 ? inL - inW : 0;
    const h = { kind, title: HABITS[kind], n, g: G, freq: n / G, inW, inL, gap, wrWith: winW / n, nWo: G - n, wrWithout: G - n ? winWo / (G - n) : NaN, old, rec, trend: rec - old, sev, score: (n / G) * sev, action: has.find(Boolean)[0].action };
    out.all.push(h);
    if (gap >= HABIT_GAP) out.habits.push({ ...h, score: gap * sev });
  }
  out.habits.sort((a, b) => b.score - a.score);
  out.all.sort((a, b) => b.score - a.score);
  return out;
}
