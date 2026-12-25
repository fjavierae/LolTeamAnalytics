// Nota de 0 a 10 de los diez jugadores de una partida y MVP. Se puntúa según el puesto: cada apartado va de 0 a 1
// (0,5 = lo normal en ese puesto) y pesa distinto para un support que para un tirador.
import { BENCH } from './analytics.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const WEIGHTS = {
  TOP: { kda: 0.20, muertes: 0.14, impacto: 0.22, farmeo: 0.14, rival: 0.18, kp: 0.06, vision: 0.02, objetivos: 0.04 },
  JUNGLE: { kda: 0.20, muertes: 0.12, impacto: 0.10, farmeo: 0.06, rival: 0.12, kp: 0.20, vision: 0.08, objetivos: 0.12 },
  MIDDLE: { kda: 0.20, muertes: 0.14, impacto: 0.22, farmeo: 0.14, rival: 0.16, kp: 0.10, vision: 0.02, objetivos: 0.02 },
  BOTTOM: { kda: 0.20, muertes: 0.14, impacto: 0.24, farmeo: 0.16, rival: 0.14, kp: 0.06, vision: 0.02, objetivos: 0.04 },
  UTILITY: { kda: 0.18, muertes: 0.14, impacto: 0.14, farmeo: 0, rival: 0.08, kp: 0.22, vision: 0.24, objetivos: 0 },
};
const n1 = (v) => v.toFixed(1).replace('.', ',');
const miles = (v) => Math.abs(Math.round(v)).toLocaleString('es-ES');

function parts(m, i) {
  const p = m.participants[i], role = WEIGHTS[p.pos] ? p.pos : 'MIDDLE', B = BENCH[role], mins = m.mins || m.dur / 60;
  const team = m.participants.filter((q) => q.teamId === p.teamId);
  const share = (k) => { const t = team.reduce((s, q) => s + (q[k] || 0), 0); return t ? (p[k] || 0) / t : 0; };
  const opp = m.participants.find((q) => q.teamId !== p.teamId && q.pos && q.pos === p.pos);
  const kda = (p.k + p.a) / Math.max(1, p.d), kp = p.kp || 0, csm = p.cs / mins, vspm = (p.vis || 0) / mins;
  // impacto: quien no pega también puede pesar aguantando (top y jungla) o curando y controlando (support)
  const dmg = clamp01((p.dsh || 0) / (2 * B.dsh)), tank = clamp01(share('taken') / 0.5), util = clamp01(Math.max(share('cc'), share('heal')) / 0.8);
  const impacto = Math.max(dmg, role === 'TOP' || role === 'JUNGLE' || role === 'UTILITY' ? tank * 0.9 : 0, role === 'UTILITY' ? util : 0);
  const oro = opp ? p.gold - opp.gold : 0;
  return {
    role,
    v: {
      kda: clamp01(kda / (kda + 3)), muertes: clamp01(1 - (p.d * 30 / mins) / 11), impacto, farmeo: clamp01(csm / (2 * B.csm)),
      rival: opp && opp.gold ? clamp01(0.5 + (oro / opp.gold) * 1.4) : 0.5, kp: clamp01(kp / (2 * B.kp)), vision: clamp01(vspm / (2 * B.vspm)), objetivos: clamp01(share('obj') / 0.4),
    },
    text: {
      kda: `KDA ${n1(kda)} (${p.k}/${p.d}/${p.a})`, muertes: p.d === 1 ? '1 muerte' : `${p.d} muertes`,
      impacto: impacto > dmg && impacto === util ? 'curas, escudos y control' : impacto > dmg ? `aguanta el ${Math.round(share('taken') * 100)} % del daño` : `${Math.round((p.dsh || 0) * 100)} % del daño del equipo`,
      farmeo: `${n1(csm)} CS/min`, rival: `${oro >= 0 ? '+' : '−'}${miles(oro)} de oro sobre su rival`, kp: `en el ${Math.round(kp * 100)} % de las kills`,
      vision: `${n1(vspm)} de visión/min`, objetivos: `${Math.round(share('obj') * 100)} % del daño a objetivos`,
    },
  };
}

// Devuelve las diez notas (mismo orden que m.participants), el MVP de la partida y el mejor de vuestro equipo
export function gradeMatch(m) {
  const list = m.participants.map((p, i) => {
    const { role, v, text } = parts(m, i), W = WEIGHTS[role];
    const score = Object.keys(W).reduce((s, k) => s + W[k] * v[k], 0);
    const nota = Math.max(1, Math.min(10, 6 + (score - 0.5) * 14 + (p.win ? 0.4 : -0.4)));
    // lo que más suma y lo que más resta, para que la nota se entienda
    const imp = Object.keys(W).filter((k) => W[k] > 0).map((k) => ({ k, d: W[k] * (v[k] - 0.5), t: text[k] }));
    const pros = imp.filter((x) => x.d >= 0.012).sort((a, b) => b.d - a.d).slice(0, 3).map((x) => x.t);
    // lo que es poco se dice («solo el 19 % del daño»), para que no parezca un mérito
    const cons = imp.filter((x) => x.d <= -0.012).sort((a, b) => a.d - b.d).slice(0, 2).map((x) => (['impacto', 'farmeo', 'kp', 'vision', 'objetivos'].includes(x.k) ? 'solo ' : '') + x.t);
    return { i, nota: Math.round(nota * 10) / 10, raw: nota, pros, cons };
  });
  const best = (f) => list.filter(f).sort((a, b) => b.raw - a.raw)[0];
  return { list, mvp: best(() => true).i, ourMvp: best((g) => m.participants[g.i].teamId === m.us)?.i };
}

export const gradeTone = (n) => (n >= 8.5 ? 'top' : n >= 6.5 ? 'good' : n >= 5 ? 'mid' : 'bad');
export const gradeText = n1;
