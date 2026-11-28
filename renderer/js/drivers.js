// "Qué decide vuestras partidas": compara el win rate con y sin cada factor y ordena por fuerza estadística.
import { S, pct, esc, wilson, pname, ROLE_NAME, sampleBadge } from './core.js';
import { facts, zTest, mean, median, laneDiff } from './facts.js';

const hour = (m) => new Date(m.start).getHours();
const FEATS = [
  { id: 'fb', label: 'Conseguís la primera sangre', test: (m) => m.ourTeam.obj.firstBlood, advice: 'La primera sangre da ventaja de tempo: jugad el early con más cuidado alrededor del minuto 3-5 (visión de río).' },
  { id: 'fd', label: 'Conseguís el primer dragón', test: (m) => m.ourTeam.obj.firstDragon, advice: 'Preparad prioridad de la línea de bot y visión de río a partir del minuto 3:30.' },
  { id: 'ft', label: 'Tomáis la primera torre', test: (m) => m.ourTeam.obj.firstTower, advice: 'La primera torre da placas y presión: coordinad un dive o una rotación temprana al lado fuerte.' },
  { id: 'ahead15', label: 'Vais por delante a los 15 min (+1.000 de oro)', tl: true, test: (m, f) => (f.d[15] == null ? undefined : f.d[15] >= 1000), advice: 'Si la fase de líneas decide, invertid en ella: wards de nivel 1-3, resets sincronizados y evitar tradear sin vida.' },
  { id: 'behind15', label: 'Vais por detrás a los 15 min (−1.000 de oro)', tl: true, test: (m, f) => (f.d[15] == null ? undefined : f.d[15] <= -1000), advice: 'Perder la fase de líneas os castiga: revisad los matchups del draft y la protección del jungla.' },
  { id: 'early3', label: 'Morís 3 o más veces antes del minuto 10', tl: true, test: (m, f) => f.earlyDeaths >= 3, advice: 'Jugad por debajo del nivel rival hasta el 2 y colocad ward en río antes de empujar.' },
  { id: 'preObj', label: 'Os matan justo antes de un objetivo rival', tl: true, test: (m, f) => (f.enemyObj ? f.preObj > 0 : undefined), advice: 'Si falta alguien, ceded el objetivo: la visión profunda debe estar ~1:15 antes.' },
  { id: 'fightFirst', label: 'Ganáis la primera pelea de 3+ muertes', tl: true, test: (m, f) => (f.fights.length ? f.fights[0].theirD > f.fights[0].ourD : undefined), advice: 'La primera pelea marca el ritmo: iniciad con ultis y visión, no por impulso.' },
  { id: 'vision', label: 'Superáis al rival en puntuación de visión', test: (m, f) => f.vis[0] > f.vis[1], advice: 'La visión es la palanca más barata: control wards antes de cada objetivo.' },
  { id: 'pinks', label: 'Compráis más control wards (pinks) que el rival', test: (m, f) => (f.cw[0] + f.cw[1] > 0 ? f.cw[0] > f.cw[1] : undefined), advice: 'Comprad un pink en cada back (el support, uno cada 1-2 recalls): es lo más barato para ganar la visión.' },
  { id: 'wardkill', label: 'Destruís más wards rivales que las vuestras', tl: true, test: (m, f) => (f.wk ? f.wk[0] > f.wk[1] : undefined), advice: 'Limpiar la visión rival antes de un objetivo os da la iniciativa: llevad barrido o pinks y limpiad en grupo.' },
  { id: 'cs', label: 'Superáis al rival en CS total', test: (m, f) => f.cs[0] > f.cs[1], advice: 'Farmeo y oro compartido: no dejéis oleadas por roamear sin objetivo.' },
  { id: 'long', label: 'La partida pasa de 33 minutos', test: (m) => m.mins >= 33, advice: 'Si no cerráis antes de 33 min el resultado cambia: decidid un plan de cierre antes del minuto 25.' },
  { id: 'short', label: 'La partida acaba antes de 26 minutos', test: (m) => m.mins < 26, advice: 'Las partidas cortas dicen quién domina el early: aprovechad vuestras ventajas rápidas.' },
  { id: 'blue', label: 'Jugáis en el lado azul', test: (m) => m.us === 100, advice: 'El lado influye: ajustad el draft a la prioridad de cada lado (el azul elige primero).' },
  { id: 'big', label: 'Jugáis 4 o más del premade', test: (m) => m.n >= 4, advice: 'Con más gente coordinada rendís distinto: valorad si el dúo/trío funciona mejor que el equipo.' },
  { id: 'night', label: 'Jugáis entre las 20:00 y la 01:00', test: (m) => { const h = hour(m); return h >= 20 || h < 1; }, advice: 'La hora influye en la concentración: probad sesiones más cortas o más temprano.' },
  { id: 'weekend', label: 'Jugáis en fin de semana', test: (m) => { const d = new Date(m.start).getDay(); return d === 0 || d === 6; }, advice: 'Cuando hay más tiempo se juegan más partidas seguidas: vigilad el cansancio.' },
];

// partida anterior de la misma sesión (para "venís de ganar/perder")
function prevResults(list) {
  const sorted = [...list].sort((a, b) => a.start - b.start), prev = new Map();
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1], b = sorted[i];
    if (b.start - (a.start + a.dur * 1000) <= 90 * 60000) prev.set(b, a.win);
  }
  return prev;
}

export function teamDrivers(games = S.T.multi) {
  const prev = prevResults(games);
  const feats = [...FEATS,
    { id: 'afterWin', label: 'Venís de ganar la partida anterior', test: (m) => (prev.has(m) ? prev.get(m) === true : undefined), advice: 'El impulso importa: vigilad la confianza tras ganar para no relajaros.' },
    { id: 'afterLoss', label: 'Venís de perder la partida anterior', test: (m) => (prev.has(m) ? prev.get(m) === false : undefined), advice: 'Tras una derrota conviene un descanso corto: es el momento donde más se tilta.' },
  ];
  const out = [];
  for (const F of feats) {
    let n1 = 0, w1 = 0, n0 = 0, w0 = 0;
    for (const m of games) {
      const f = facts(m);
      if (F.tl && !f.tl) continue;
      const v = F.test(m, f);
      if (v === undefined) continue;
      if (v) { n1++; if (m.win) w1++; } else { n0++; if (m.win) w0++; }
    }
    if (n1 < 8 || n0 < 8) continue;
    const wr1 = w1 / n1, wr0 = w0 / n0, z = zTest(w1, n1, w0, n0);
    out.push({ ...F, n1, w1, n0, w0, wr1, wr0, delta: wr1 - wr0, z, sig: Math.abs(z) >= 2.58 ? 3 : Math.abs(z) >= 1.96 ? 2 : Math.abs(z) >= 1.28 ? 1 : 0 });
  }
  return out.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
}

export function driversPanel(drivers, limit = 8) {
  if (!drivers.length) return '<div class="empty">Hacen falta más partidas (mínimo 8 con y sin cada factor) para sacar conclusiones fiables.</div>';
  const SIG = ['sin evidencia clara', 'indicio', 'evidencia clara', 'evidencia fuerte'];
  const rows = drivers.slice(0, limit).map((d) => {
    const dp = Math.round(d.delta * 100);
    return `<div class="drv s${d.sig}"><div class="dv-h"><b>${esc(d.label)}</b><span class="dv-d ${d.delta >= 0 ? 'up' : 'dn'}">${dp >= 0 ? '+' : '−'}${Math.abs(dp)} pp</span></div>
      <div class="dv-b"><div class="dv-bar"><span>Con</span><i style="width:${d.wr1 * 100}%;background:${d.wr1 >= 0.5 ? 'var(--win)' : 'var(--loss)'}"></i><b>${pct(d.wr1)}</b><em>${d.n1} part.</em>${sampleBadge(d.w1, d.n1)}</div>
      <div class="dv-bar"><span>Sin</span><i style="width:${d.wr0 * 100}%;background:rgba(255,255,255,.28)"></i><b>${pct(d.wr0)}</b><em>${d.n0} part.</em>${sampleBadge(d.w0, d.n0)}</div></div>
      <p class="dv-t"><span class="dv-s">${SIG[d.sig]}</span> ${d.sig >= 2 ? esc(d.advice) : 'Diferencia pequeña o con poca muestra: no actuéis sobre esto todavía.'}</p></div>`;
  }).join('');
  return `<div class="drvs">${rows}</div><p class="hint">Se compara el win rate de las partidas premade con y sin cada factor. La evidencia usa una prueba estadística de diferencia de proporciones (clara ≥ 95 %, fuerte ≥ 99 %). Correlación no es causa: el factor puede ser consecuencia de ir ganando.</p>`;
}

// ---------- variables decisivas de un jugador ----------
const PM = [
  ['deaths', 'Muertes', 'down', (m, x) => x.p.d],
  ['kda', 'KDA', 'up', (m, x) => (x.p.k + x.p.a) / Math.max(1, x.p.d)],
  ['csm', 'CS/min', 'up', (m, x) => x.p.cs / m.mins],
  ['vspm', 'Visión/min', 'up', (m, x) => x.p.vis / m.mins],
  ['kp', 'Participación en kills', 'up', (m, x) => x.p.kp],
  ['dsh', 'Cuota de daño del equipo', 'up', (m, x) => x.p.dsh],
  ['gd15', 'Oro @15 vs su rival', 'up', (m, x) => laneDiff(m, x, 15)],
];
export function playerDrivers(pi) {
  const items = S.T.players[pi].list.map(({ m, p }) => ({ m, x: m.members.find((y) => y.pi === pi), win: p.win })).filter((q) => q.x);
  const out = [];
  for (const [id, label, dir, fn] of PM) {
    const vals = items.map((q) => ({ v: fn(q.m, q.x), win: q.win })).filter((q) => q.v != null && !Number.isNaN(q.v));
    if (vals.length < 16) continue;
    const med = median(vals.map((q) => q.v));
    const good = vals.filter((q) => (dir === 'down' ? q.v <= med : q.v >= med)), bad = vals.filter((q) => (dir === 'down' ? q.v > med : q.v < med));
    if (good.length < 8 || bad.length < 8) continue;
    const w1 = good.filter((q) => q.win).length, w0 = bad.filter((q) => q.win).length, z = zTest(w1, good.length, w0, bad.length);
    out.push({ id, label, dir, csq: id === 'kda', med, n1: good.length, n0: bad.length, wr1: w1 / good.length, wr0: w0 / bad.length, delta: w1 / good.length - w0 / bad.length, z });
  }
  return out.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
}
export { mean, ROLE_NAME, pname, wilson };
