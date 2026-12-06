// Lo que se saca de leer el minimapa del vídeo: si había visión de los rivales antes de cada pelea y si el equipo llegó junto a los objetivos.
// Entrada: el análisis guardado ({ samples: [[segundo, [[x, y, puntuación] | null × 10]]] }) y los datos de la partida.
// Solo se habla de lo que se vio: un rival que no aparece en el minimapa puede estar en la niebla o no haberse detectado, y el texto lo dice así.
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const PIT = { DRAGON: [9866, 4414], ELDER_DRAGON: [9866, 4414], BARON_NASHOR: [5007, 10471], RIFTHERALD: [5007, 10471] };
const NAME = { DRAGON: 'el dragón', ELDER_DRAGON: 'el dragón anciano', BARON_NASHOR: 'el barón', RIFTHERALD: 'el heraldo' };
// última posición vista de un jugador a ese segundo: { p: [x, y], age } o null
export function posAt(an, i, t) {
  let best = null;
  for (const s of an.samples) { if (s[0] > t) break; if (s[1][i]) best = { p: [s[1][i][0], s[1][i][1]], age: t - s[0] }; }
  return best;
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// g: { teams: [teamId × 10], us: teamId, kills: [[t, killerId, victimId, asistentes, x, y]], mon: [[t, teamId, tipo, subtipo]] }
export function minimapInsights(an, g) {
  if (!an || !an.samples || !an.samples.length) return null;
  const S = an.samples, ours = [], theirs = [];
  g.teams.forEach((t, i) => (t === g.us ? ours : theirs).push(i));
  const inWin = (a, b) => S.filter((s) => s[0] >= a && s[0] <= b);
  const seenEnemies = (a, b) => { const set = new Set(); for (const s of inWin(a, b)) theirs.forEach((i) => { if (s[1][i]) set.add(i); }); return set; };
  const items = [];

  // peleas: kills seguidas y cercanas
  const ks = [...(g.kills || [])].filter((k) => k[1] > 0).sort((a, b) => a[0] - b[0]);
  const fights = [];
  for (const k of ks) {
    const f = fights[fights.length - 1], has = k[4] != null;
    if (f && k[0] - f.last <= 25 && (!has || !f.c || dist(f.c, [k[4], k[5]]) < 5000)) { f.k.push(k); f.last = k[0]; } else fights.push({ k: [k], last: k[0], c: has ? [k[4], k[5]] : null });
  }
  for (const f of fights) {
    if (f.k.length < 2) continue;
    const t0 = f.k[0][0];
    if (inWin(t0 - 30, t0 - 4).length < 2) continue; // sin fotogramas suficientes antes de esa pelea
    const seen = seenEnemies(t0 - 30, t0 - 4).size;
    const won = f.k.filter((k) => ours.includes(k[1] - 1)).length, lost = f.k.length - won;
    const res = `${won}–${lost}`;
    if (seen <= 1) items.push({ t: t0, kind: 'fight', tone: lost >= won ? 'bad' : 'warn', w: 40 + f.k.length * 4 + (lost >= won ? 20 : 0), text: `Pelea a las ${mmss(t0)} (${res} en kills): en los 30 s anteriores no se veía en el minimapa a ${seen === 0 ? 'ningún rival' : 'más de 1 rival'}. Entrar así es jugar a ciegas.` });
    else if (seen >= 4 && won > lost) items.push({ t: t0, kind: 'fight', tone: 'good', w: 25 + f.k.length * 2, text: `Pelea a las ${mmss(t0)} (${res}): se veía a ${seen} de 5 rivales justo antes. Así se deciden bien las peleas.` });
    else if (seen <= 2 && lost > won) items.push({ t: t0, kind: 'fight', tone: 'bad', w: 30 + f.k.length * 3, text: `Pelea a las ${mmss(t0)} (${res}): solo se veía a ${seen} de 5 rivales antes de empezar.` });
  }

  // objetivos: cuántos aliados estaban cerca del foso unos segundos antes
  for (const e of g.mon || []) {
    const pit = PIT[e[2]]; if (!pit) continue;
    const win = inWin(e[0] - 45, e[0] - 15);
    if (win.length < 2) continue;
    const near = [], far = [], unk = [];
    for (const i of ours) {
      let last = null; for (const s of win) if (s[1][i]) last = s[1][i];
      if (!last) unk.push(i); else if (dist(last, pit) < 4500) near.push(i); else far.push(i);
    }
    if (near.length + far.length < 3) continue;
    const mine = e[1] === g.us;
    if (!mine && near.length <= 2) items.push({ t: e[0], kind: 'obj', tone: 'bad', w: 35 + (5 - near.length) * 4, text: `El rival tomó ${NAME[e[2]] || 'un objetivo'} a las ${mmss(e[0])}: medio minuto antes solo ${near.length} de vuestros 5 estaban cerca${unk.length ? ` (a ${unk.length} no se le localizaba)` : ''}. Llegar tarde regala el objetivo.` });
    else if (mine && near.length >= 4) items.push({ t: e[0], kind: 'obj', tone: 'good', w: 20, text: `Tomasteis ${NAME[e[2]] || 'un objetivo'} a las ${mmss(e[0])} con ${near.length} de 5 ya cerca medio minuto antes: bien juntos.` });
  }

  // visión media por tramos: cuántos rivales se veían a la vez
  const vision = [];
  for (const [a, b, label] of [[180, 600, 'min 3–10'], [600, 1200, 'min 10–20'], [1200, 1800, 'min 20–30']]) {
    const w = inWin(a, b); if (w.length < 4) continue;
    const avg = w.reduce((n, s) => n + theirs.filter((i) => s[1][i]).length, 0) / w.length;
    vision.push({ label, avg: +avg.toFixed(1) });
  }
  // tus muertes: ¿se veía a quien te mató?
  let fogDeaths = 0, myDeaths = 0;
  if (g.me != null) {
    for (const k of ks.filter((q) => q[2] === g.me + 1 && q[1] > 0)) {
      if (inWin(k[0] - 30, k[0] - 4).length < 2) continue;
      myDeaths++;
      const killer = k[1] - 1, seen = inWin(k[0] - 30, k[0] - 4).some((s) => s[1][killer]);
      if (!seen && theirs.includes(killer)) { fogDeaths++; items.push({ t: k[0], kind: 'death', tone: 'bad', w: 45, text: `Moriste a las ${mmss(k[0])} y quien te mató no se veía en el minimapa en los 30 s anteriores: te llegó desde la niebla. Sin un ward o sin mirar el mapa, esa muerte no se ve venir.` }); }
    }
  }
  items.sort((a, b) => b.w - a.w);
  const cov = S.reduce((n, s) => n + s[1].filter(Boolean).length, 0) / (S.length * 10);
  // a qué rival se le veía más y menos, y cuántos se veían en cada momento
  const enemies = theirs.map((i) => ({ i, pct: Math.round((100 * S.filter((s) => s[1][i]).length) / S.length) })).sort((a, b) => a.pct - b.pct);
  const strip = S.map((s) => [s[0], theirs.filter((i) => s[1][i]).length]);
  const blind = items.filter((x) => x.kind === 'fight' && x.tone !== 'good').length, nFights = fights.filter((f) => f.k.length >= 2 && inWin(f.k[0][0] - 30, f.k[0][0] - 4).length >= 2).length;
  const late = items.filter((x) => x.kind === 'obj' && x.tone === 'bad').length;
  const marks = items.map((x) => ({ t: x.t, kind: x.kind, tone: x.tone }));
  return { items: items.slice(0, 10).sort((a, b) => a.t - b.t), marks, vision, enemies, strip, fogDeaths, myDeaths, blind, nFights, late, coverage: +cov.toFixed(2), samples: S.length, end: S[S.length - 1][0] };
}
