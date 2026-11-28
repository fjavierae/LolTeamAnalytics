// Motor de coach: analiza la línea temporal de las partidas (oro, muertes, objetivos)
// para encontrar dónde se pierden las partidas, dónde se flojea y qué se hace bien.
import { S, champ, pct, f1, pname, ROLE_NAME } from './core.js';

const THROW_LEAD = 3000;      // ventaja de oro a partir de la cual una derrota cuenta como "throw"
const sum = (a, idx, f) => idx.reduce((s, i) => s + f(i), 0);
const at = (arr, min) => (arr.length > min ? arr[min] : null);
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const MON = { DRAGON: 'Dragón', BARON_NASHOR: 'Barón', RIFTHERALD: 'Heraldo', HORDE: 'Larvas', ELDER_DRAGON: 'Dragón anciano', ATAKHAN: 'Atakhan' };

export function computeCoach() {
  const T = S.T;
  const ms = T.team.filter((m) => m.tl && m.tl.g && m.tl.g.length > 5);
  const C = { n: ms.length, total: T.team.length, ready: ms.length > 0 };
  if (!ms.length) return C;

  const NP = S.profiles.length;
  const lane = Array.from({ length: NP }, () => ({ n: 0, gd10: 0, gd15: 0, cs15: 0, xp15: 0, lost: 0, rows: [] }));
  const deaths = Array.from({ length: NP }, () => ({ g: 0, early: 0, mid: 0, late: 0, preObj: 0 }));
  const curveAcc = { win: {}, loss: {} };
  const buckets = [['< −3k', -1e9, -3000], ['−3k a −1k', -3000, -1000], ['±1k', -1000, 1000], ['+1k a +3k', 1000, 3000], ['> +3k', 3000, 1e9]].map(([label, lo, hi]) => ({ label, lo, hi, g: 0, w: 0 }));
  const throws = [], comebacks = [];
  let winnable = 0, enemyObj = 0, enemyObjAfterDeath = 0;
  const fights = { n: 0, won: 0, lost: 0, aces: 0, objAfterLoss: 0, lossN: 0 };
  const firstDragon = { us: [], them: [] };

  for (const m of ms) {
    const ours = [], theirs = [];
    m.participants.forEach((p, i) => (p.teamId === m.us ? ours : theirs).push(i));
    const G = m.tl.g;
    const diff = G.map((row) => sum(ours, ours, (i) => row[i]) - sum(theirs, theirs, (i) => row[i]));
    m.diff = diff;
    const key = m.win ? 'win' : 'loss';
    for (const min of [5, 10, 15, 20, 25, 30]) { const d = at(diff, min); if (d != null) (curveAcc[key][min] ||= []).push(d); }

    const d15 = at(diff, 15);
    if (d15 != null) { const b = buckets.find((x) => d15 >= x.lo && d15 < x.hi); b.g++; if (m.win) b.w++; }

    // pico de ventaja y mínimo (a partir del minuto 8)
    let peak = -1e9, peakMin = 0, trough = 1e9;
    diff.forEach((d, min) => { if (min >= 8) { if (d > peak) { peak = d; peakMin = min; } if (d < trough) trough = d; } });
    const myDeaths = m.tl.kills.filter((k) => ours.includes(k[2] - 1));
    const myKills = m.tl.kills.filter((k) => theirs.includes(k[2] - 1));
    if (peak >= THROW_LEAD) winnable++;
    if (!m.win && peak >= THROW_LEAD) {
      const t0 = peakMin * 60, win = m.tl.mon.filter((e) => e[0] >= t0 && e[0] <= t0 + 420 && e[1] !== m.us);
      const baron = win.find((e) => e[2] === 'BARON_NASHOR' || e[2] === 'ELDER_DRAGON');
      const dsAfter = myDeaths.filter((k) => k[0] >= t0 && k[0] <= t0 + 360);
      let cluster = 0; dsAfter.forEach((k, i) => { cluster = Math.max(cluster, dsAfter.filter((o) => o[0] >= k[0] && o[0] <= k[0] + 25).length); void i; });
      const turrets = m.tl.bld.filter((b) => b[0] >= t0 && b[0] <= t0 + 420 && b[1] === m.us).length;
      let cause = 'Pérdida progresiva de ventaja';
      if (cluster >= 3) cause = baron ? 'Pelea perdida y barón rival' : 'Pelea perdida (' + cluster + ' muertes seguidas)';
      else if (baron) cause = 'Barón rival tras la ventaja';
      else if (turrets >= 2) cause = 'Asedio: perdéis ' + turrets + ' estructuras';
      else if (dsAfter.length >= 3) cause = 'Muertes sueltas (' + dsAfter.length + ' en 6 min)';
      throws.push({ m, peak, peakMin, cause, cluster, deaths: dsAfter.length });
    }
    if (m.win && trough <= -THROW_LEAD) comebacks.push({ m, trough });

    // fase de líneas por jugador
    for (const x of m.members) {
      const im = m.participants.indexOf(x.p), io = x.opp ? m.participants.indexOf(x.opp) : -1;
      if (io < 0 || G.length < 16) continue;
      const L = lane[x.pi]; L.n++;
      const gd10 = G[10][im] - G[10][io], gd15 = G[15][im] - G[15][io];
      L.gd10 += gd10; L.gd15 += gd15; L.cs15 += m.tl.c[15][im] - m.tl.c[15][io]; L.xp15 += m.tl.x[15][im] - m.tl.x[15][io];
      if (gd15 < -500) L.lost++;
      L.rows.push({ champ: x.p.championId, opp: x.opp.championId, gd15, win: m.win });
    }
    // muertes por fase y justo antes de objetivos rivales
    for (const x of m.members) {
      const im = m.participants.indexOf(x.p);
      const D = deaths[x.pi]; D.g++;
      for (const k of m.tl.kills) if (k[2] - 1 === im) { if (k[0] < 600) D.early++; else if (k[0] < 1200) D.mid++; else D.late++; }
    }
    for (const e of m.tl.mon) {
      if (e[1] === m.us || !['DRAGON', 'BARON_NASHOR', 'ELDER_DRAGON', 'RIFTHERALD'].includes(e[2])) continue;
      enemyObj++;
      const pre = myDeaths.filter((k) => k[0] >= e[0] - 45 && k[0] <= e[0] + 5);
      if (pre.length) {
        enemyObjAfterDeath++;
        for (const k of pre) { const mem = m.members.find((x) => m.participants.indexOf(x.p) === k[2] - 1); if (mem) deaths[mem.pi].preObj++; }
      }
    }
    // peleas: agrupar kills con huecos < 15 s
    const ks = [...m.tl.kills].sort((a, b) => a[0] - b[0]);
    let cur = [];
    const flush = () => {
      if (cur.length >= 3) {
        const ourD = cur.filter((k) => ours.includes(k[2] - 1)).length, theirD = cur.length - ourD;
        fights.n++;
        if (theirD > ourD) fights.won++; else if (ourD > theirD) {
          fights.lost++; fights.lossN++;
          const t = cur[cur.length - 1][0];
          if (m.tl.mon.some((e) => e[0] > t && e[0] <= t + 90 && e[1] !== m.us && ['DRAGON', 'BARON_NASHOR', 'ELDER_DRAGON', 'RIFTHERALD'].includes(e[2])) || m.tl.bld.some((b) => b[0] > t && b[0] <= t + 90 && b[1] === m.us)) fights.objAfterLoss++;
        }
        if (ourD >= 4 && theirD <= 1) fights.aces++;
      }
      cur = [];
    };
    for (const k of ks) { if (cur.length && k[0] - cur[cur.length - 1][0] > 15) flush(); cur.push(k); }
    flush();
    const fd = m.tl.mon.find((e) => e[2] === 'DRAGON');
    if (fd) (fd[1] === m.us ? firstDragon.us : firstDragon.them).push(fd[0]);
  }

  // curva media de ventaja de oro
  C.curve = [5, 10, 15, 20, 25, 30].map((min) => ({ min, win: avg(curveAcc.win[min] || []), loss: avg(curveAcc.loss[min] || []), nw: (curveAcc.win[min] || []).length, nl: (curveAcc.loss[min] || []).length }));
  C.buckets = buckets.map((b) => ({ ...b, wr: b.g ? b.w / b.g : NaN }));
  C.throws = throws.sort((a, b) => b.m.start - a.m.start);
  C.comebacks = comebacks;
  C.winnable = winnable;
  C.throwRate = winnable ? throws.length / winnable : 0;
  C.lane = lane.map((L, pi) => ({ pi, n: L.n, gd10: L.n ? L.gd10 / L.n : NaN, gd15: L.n ? L.gd15 / L.n : NaN, cs15: L.n ? L.cs15 / L.n : NaN, xp15: L.n ? L.xp15 / L.n : NaN, lostRate: L.n ? L.lost / L.n : NaN, rows: L.rows }));
  C.deaths = deaths.map((D, pi) => ({ pi, g: D.g, early: D.g ? D.early / D.g : 0, mid: D.g ? D.mid / D.g : 0, late: D.g ? D.late / D.g : 0, preObj: D.preObj, total: D.g ? (D.early + D.mid + D.late) / D.g : 0 }));
  C.enemyObj = enemyObj; C.enemyObjAfterDeath = enemyObjAfterDeath;
  C.preObjRate = enemyObj ? enemyObjAfterDeath / enemyObj : 0;
  C.fights = { ...fights, wr: fights.n ? fights.won / fights.n : NaN };
  C.firstDragon = { us: avg(firstDragon.us), them: avg(firstDragon.them), nUs: firstDragon.us.length, nThem: firstDragon.them.length };
  const ahead = buckets.slice(3).reduce((a, b) => ({ g: a.g + b.g, w: a.w + b.w }), { g: 0, w: 0 });
  const behind = buckets.slice(0, 2).reduce((a, b) => ({ g: a.g + b.g, w: a.w + b.w }), { g: 0, w: 0 });
  C.convert = { ...ahead, wr: ahead.g ? ahead.w / ahead.g : NaN };
  C.comeback = { ...behind, wr: behind.g ? behind.w / behind.g : NaN };
  C.diagnosis = diagnose(C);
  return C;
}

const gold = (x) => (x >= 0 ? '+' : '−') + Math.abs(Math.round(x)).toLocaleString('es-ES');

function diagnose(C) {
  const out = [];
  const add = (sev, kind, area, title, text, advice, goal) => out.push({ sev, kind, area, title, text, advice, goal });
  const P = S.profiles;

  // 1) Throws
  if (C.winnable >= 4 && C.throws.length >= 2 && C.throwRate >= 0.2) {
    const causes = {};
    C.throws.forEach((t) => { const k = t.cause.split(' (')[0]; causes[k] = (causes[k] || 0) + 1; });
    const top = Object.entries(causes).sort((a, b) => b[1] - a[1])[0];
    const avgMin = Math.round(avg(C.throws.map((t) => t.peakMin)));
    let advice = 'Cuando vayáis +3k, simplificad: tomad torres y objetivos con visión, evitad peleas 5v5 sin ventaja clara de ultis.';
    if (/barón/i.test(top[0])) advice = 'Tras ganar una pelea, convertid en barón solo con control de visión y sin que falte nadie; si no, tomad torres y resetead. Vuestro rival os castiga el barón.';
    else if (/Pelea perdida/i.test(top[0])) advice = 'Las peleas que os cuestan la ventaja son por posicionamiento. Acordad una señal de "no pelear" y esperad a tener ultis y summoners antes de entrar.';
    else if (/Asedio/i.test(top[0])) advice = 'Os asedian torres tras ir por delante: dejad a un jugador de wave clear en cada lado y defended inhibidores antes de rotar a otro objetivo.';
    add(3, 'bad', 'Cierre de partidas', `Tiráis ${C.throws.length} de ${C.winnable} partidas ganables (${pct(C.throwRate)})`,
      `Perdisteis ${C.throws.length} partidas en las que llegasteis a ir +3.000 de oro, de media al minuto ${avgMin}. Causa más repetida: <b>${top[0]}</b> (${top[1]}×).`, advice, { metric: 'throwRate', target: Math.max(0.08, +(C.throwRate * 0.5).toFixed(2)), minGames: 4 });
  } else if (C.winnable >= 4) {
    add(1, 'good', 'Cierre de partidas', `Convertís bien las ventajas (${C.winnable - C.throws.length}/${C.winnable})`, `Solo habéis tirado ${C.throws.length} partidas tras ir +3.000 de oro.`, 'Mantened el hábito: tras ventaja, objetivos con visión y no pelear a ciegas.');
  }
  // 2) Conversión de ventaja a los 15
  if (C.convert.g >= 5 && C.convert.wr < 0.62) add(2, 'bad', 'Cierre de partidas', `Con ventaja a los 15 min solo ganáis ${pct(C.convert.wr)}`, `En ${C.convert.g} partidas con ventaja de oro (+1k o más) a los 15 min, ganasteis ${C.convert.w}.`, 'Definid un plan para después del minuto 15: qué objetivo es el siguiente y quién lo prepara. La ventaja sin plan se evapora.');
  if (C.comeback.g >= 5 && C.comeback.wr >= 0.3) add(1, 'good', 'Mentalidad', `Remontáis ${pct(C.comeback.wr)} de las partidas en desventaja`, `Con −1k o menos a los 15 min habéis ganado ${C.comeback.w} de ${C.comeback.g}.`, 'Sois un equipo que no se rinde: aprovechad que el rival se relaja y buscad peleas en objetivos.');

  // 3) Fase de líneas global y por jugador
  const c15 = C.curve.find((x) => x.min === 15);
  const all15 = [c15.win, c15.loss].filter((x) => !isNaN(x));
  if (C.buckets.reduce((s, b) => s + b.g, 0) >= 8) {
    const behindG = C.buckets[0].g + C.buckets[1].g, tot = C.buckets.reduce((s, b) => s + b.g, 0);
    if (behindG / tot >= 0.45) add(3, 'bad', 'Fase de líneas', `Vais por detrás a los 15 min en ${pct(behindG / tot, 0)} de las partidas`, 'Casi la mitad de las partidas empiezan con desventaja de oro de más de 1.000.', 'Trabajad el early: wards de nivel 1-3, primer reset sincronizado y respetar cuando el jungla rival aparece. Revisad el draft de línea (¿hay picks que pierden early?).', { metric: 'behind15', target: Math.max(0.25, +(behindG / tot - 0.1).toFixed(2)), minGames: 6 });
  }
  void all15;
  C.lane.filter((L) => L.n >= 5).forEach((L) => {
    const name = pname(L.pi), role = ROLE_NAME[P[L.pi].role];
    if (L.gd15 <= -350) {
      const worst = L.rows.filter((r) => r.gd15 < -500).reduce((a, r) => { a[r.opp] = (a[r.opp] || 0) + 1; return a; }, {});
      const wo = Object.entries(worst).sort((a, b) => b[1] - a[1])[0];
      add(2, 'bad', 'Fase de líneas', `${name} (${role}) pierde ${gold(L.gd15)} de oro a los 15 min`, `Pierde la línea (−500 o peor) en ${pct(L.lostRate)} de sus partidas${wo ? `; sufre sobre todo contra ${champ(+wo[0]).name}` : ''}.`,
        `Revisad sus replays a los 3-8 min: wave management, trades y recalls. Considerad cambiar a un campeón más seguro en esa línea.`, { metric: 'gd15', pi: L.pi, target: Math.round(Math.min(0, L.gd15 + 400) / 50) * 50, minGames: 6 });
    } else if (L.gd15 >= 350) add(1, 'good', 'Fase de líneas', `${name} (${role}) gana su línea: ${gold(L.gd15)} de oro a los 15`, `Gana la línea en ${pct(1 - L.lostRate - 0, 0)} de las partidas sin perderla.`, 'Usad esa ventaja: que su línea presione primero y active el mapa (roams, objetivos).');
  });

  // 4) Muertes
  C.deaths.filter((D) => D.g >= 5).forEach((D) => {
    if (D.early >= 1.3) add(2, 'bad', 'Muertes', `${pname(D.pi)} muere ${f1(D.early)} veces antes del minuto 10`, 'Esas muertes tempranas regalan oro y tempo de línea.', 'Jugad por debajo del nivel de enemigo hasta el 2 y colocad ward en río antes de empujar; evita trades con el jungla rival cerca.', { metric: 'earlyDeaths', pi: D.pi, target: Math.max(0.6, +(D.early * 0.6).toFixed(1)), minGames: 6 });
    if (D.late >= 2.6) add(2, 'bad', 'Muertes', `${pname(D.pi)} muere ${f1(D.late)} veces tras el minuto 20`, 'Las muertes tardías son las que deciden barones y nexos.', 'En late no os separéis solos: pick-offs por hacer side lane sin visión. Esperad con el equipo o limpiad visión primero.', { metric: 'deaths', pi: D.pi, target: +Math.max(2.5, D.total - 1).toFixed(1), minGames: 6 });
  });
  if (C.enemyObj >= 8 && C.preObjRate >= 0.35) add(2, 'bad', 'Objetivos', `Os matan antes del objetivo en ${pct(C.preObjRate)} de los casos`, `En ${C.enemyObjAfterDeath} de ${C.enemyObj} objetivos épicos del rival, alguien de vuestro equipo había muerto 45 s antes.`, 'Colocad visión profunda ~1:15 antes de que reaparezca el objetivo y no lleguéis dispersos; si alguien falta, ceded sin pelear.', { metric: 'preObj', target: Math.max(0.2, +(C.preObjRate - 0.1).toFixed(2)), minGames: 6 });
  else if (C.enemyObj >= 8) add(1, 'good', 'Objetivos', 'No regaláis objetivos por muertes previas', `Solo en ${pct(C.preObjRate)} de los objetivos del rival os había muerto alguien justo antes.`, '');

  // 5) Peleas
  if (C.fights.n >= 10) {
    if (C.fights.wr < 0.45) add(2, 'bad', 'Peleas', `Ganáis solo ${pct(C.fights.wr)} de las peleas de 3+ muertes`, `${C.fights.n} peleas analizadas; ${C.fights.lost} perdidas${C.fights.aces ? `, ${C.fights.aces} con 4+ muertes vuestras` : ''}.`, 'Antes de pelear: ¿tenemos ultis? ¿visión? ¿quién entra primero? Una sola persona que decida el engage ordena las peleas.');
    else if (C.fights.wr >= 0.55) add(1, 'good', 'Peleas', `Ganáis ${pct(C.fights.wr)} de las peleas`, `De ${C.fights.n} peleas de 3+ muertes, ganasteis ${C.fights.won}.`, 'Sois fuertes en el 5v5: forzad peleas por objetivos cuando tengáis ultis.');
    if (C.fights.lossN >= 5 && C.fights.objAfterLoss / C.fights.lossN >= 0.5) add(2, 'bad', 'Peleas', `Tras perder una pelea, el rival os castiga en ${pct(C.fights.objAfterLoss / C.fights.lossN)}`, 'Pierdes la pelea y además un objetivo o torre en los 90 s siguientes.', 'Tras una pelea perdida, no intentéis defender el objetivo: ceded y usad ese tiempo para limpiar oleadas y reorganizar.');
  }
  // 6) Dragón
  if (C.firstDragon.nUs + C.firstDragon.nThem >= 8 && C.firstDragon.nThem > C.firstDragon.nUs * 1.5) add(2, 'bad', 'Objetivos', `El rival toma el primer dragón en ${pct(C.firstDragon.nThem / (C.firstDragon.nUs + C.firstDragon.nThem))} de las partidas`, '', 'Preparad prioridad de bot a ~4:00: empujad la línea de bot, wardead y subid al jungla.');

  return out.sort((a, b) => (b.kind === 'bad') - (a.kind === 'bad') || b.sev - a.sev);
}
