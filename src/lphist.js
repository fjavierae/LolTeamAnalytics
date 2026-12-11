// Historial de LP: Riot solo da el rango de ahora mismo, así que en cada sincronización se guarda una foto
// si algo ha cambiado (rango, división o LP). Con el tiempo salen la gráfica y el ritmo real de cada jugador.
const QUEUES = ['RANKED_SOLO_5x5', 'RANKED_FLEX_SR'];

function nextSnapshots(hist, ranks, now = Date.now()) {
  const out = Array.isArray(hist) ? hist.slice() : [];
  for (const r of ranks || []) {
    if (!QUEUES.includes(r.queue)) continue;
    const last = [...out].reverse().find((h) => h.queue === r.queue);
    if (!last || last.tier !== r.tier || last.rank !== r.rank || last.lp !== r.lp) out.push({ t: now, queue: r.queue, tier: r.tier, rank: r.rank, lp: r.lp });
  }
  return out.slice(-600);
}

module.exports = { nextSnapshots };
