// Asesor de selección: qué pick conviene a un jugador dado el draft actual (compañeros y rivales ya elegidos).
// Combina (1) lo que dicen las partidas pro contra ese rival de línea y con esos compañeros, y (2) cómo os va a vosotros.
// Devuelve dos listas: "mejor pick ahora" (lo que ya sabe jugar) y "para practicar" (poco jugado pero bueno en este contexto).
import { canPlay } from './roomfit.js';
import { S, ROLES, champ, takenFor } from './core.js';
import { champProfile, roleData } from './analytics.js';
import { PAIRS, PAIR_NAME } from './promodel.js';
import { compProfile, fitAgainst } from './comp.js';
import { planFit, planContribution } from './plans.js';
import { roleOf } from './analytics.js';
import { ogLane, ogSyn, ogMeta, ogLaneList } from './opggdata.js';
import { comboGain } from './wombo.js';
import { comfortOf, wantsToTry, declaredIn } from './team.js';
import { flexRoles } from './draftplan.js';
import { teamEval, pickValue, teamDelta, explain } from './drafteval.js';

const K_LANE = 12, K_SYN = 12;
const smv = (o, K) => (o ? (o.w + K * 0.5) / (o.g + K) : 0.5);

// draft: { ours: [id|null]*5 (índice = jugador), theirs: [id|null]*5 (índice = línea) }
export function advise(pi, draft, { n = 4, plan = null } = {}) {
  const PM = S.PM;
  if (!PM || !S.T) return { ok: false, reason: PM ? 'Sin datos del equipo.' : 'Cargando las partidas pro…' };
  const roleOfSlot = (i) => (draft === S.draft ? roleOf(i) : (draft.role && draft.role[i]) || S.profiles[i].role);
  const role = roleOfSlot(pi), r = ROLES.indexOf(role), fixed = role === S.profiles[pi].role;
  const a = [null, null, null, null, null];
  S.profiles.forEach((p, i) => { if (i !== pi && draft.ours[i]) a[ROLES.indexOf(roleOfSlot(i))] = draft.ours[i]; });
  const b = [...draft.theirs];
  const base = PM.signals(a, b);
  const EC = compProfile(b); // composición rival: tipo de daño, frontline, control...
  const foe = b[r] || null;
  const pl = fixed ? S.T.players[pi] : roleData(pi, role), tot = pl.champs.reduce((s, c) => s + c.g, 0) || 1;
  const tagShare = {};
  pl.champs.forEach((c) => { const t = (champ(c.id).tags || [])[0]; if (t) tagShare[t] = (tagShare[t] || 0) + c.g / tot; });

  // candidatos: lo que se juega en pro en esa línea + lo que ya juega el jugador
  const cand = new Set();
  for (const k of PM.st.cr.keys()) { const [rr, id] = k.split(':'); if (+rr === r && PM.st.cr.get(k).g >= 10) cand.add(+id); }
  pl.champs.forEach((c) => cand.add(c.id));
  declaredIn(pi, role).forEach((id) => cand.add(id)); // lo que el jugador ha declarado en esta posición
  ogLaneList(role).forEach((e) => cand.add(e.id)); // y lo que se juega ahora en la línea en solo queue, aunque no salga en pro
  const baseEval = teamEval(a, b, plan); // mismo evaluador que el duelo: qué mejora cada campeón al equipo
  const taken = takenFor(draft, pi);
  if (draft.ours[pi]) taken.delete(draft.ours[pi]); // tu propio pick se sigue valorando
  const rows = [];
  for (const id of cand) {
    if (!champ(id) || !S.champs[id] || !canPlay(id, r) || taken.has(id)) continue; // solo lo que de verdad se juega en esa línea
    const a2 = [...a]; a2[r] = id;
    const f = PM.signals(a2, b), d = f.map((v, k) => v - base[k]);
    const pp = d.map((v, k) => 25 * PM.w[k + 1] * v); // aportación en puntos porcentuales
    const cro = PM.st.cr.get(`${r}:${id}`) || { g: 0, w: 0 };
    const bot = r === 3 || r === 4; // en la línea de bot el duelo es 2 contra 2: ni el ADC ni el support se comparan por separado
    let laneO = null;
    if (bot) {
      const mate = a[7 - r], fa = b[3], fs = b[4];
      if (mate && fa && fs) {
        const my = r === 3 ? [id, mate] : [mate, id], du = PM.st.du.get(`${my[0]}+${my[1]}|${fa}+${fs}`) || { g: 0, w: 0 };
        laneO = { g: du.g, wr: smv(du, K_LANE), foe, duo: { mine: my, foes: [fa, fs] } };
      }
    } else if (foe) { const lane = PM.st.mu.get(`${r}:${id}|${foe}`) || { g: 0, w: 0 }; laneO = { g: lane.g, wr: smv(lane, K_LANE), foe }; }
    if (!bot && (!laneO || laneO.g < 3) && foe) { const ol = ogLane(id, ROLES[r], foe); if (ol) laneO = { g: ol.g, wr: ol.wr, foe, src: 'opgg' }; } // duelo en solo queue (OP.GG)
    const syn = [];
    PAIRS.forEach(([x, y], pj) => {
      const partner = x === r ? y : y === r ? x : -1;
      if (partner < 0 || !a[partner]) return;
      const o = PM.st.sy.get(x === r ? `${pj}:${id}|${a[partner]}` : `${pj}:${a[partner]}|${id}`) || { g: 0, w: 0 };
      syn.push({ name: PAIR_NAME[pj], with: a[partner], g: o.g, wr: smv(o, K_SYN) });
    });
    const P = champProfile(pi, id, role);
    const mu = foe && fixed && !bot ? S.T.matchups.get(`${pi}:${id}|${foe}`) : null;
    ROLES.forEach((rk, k) => { if (k !== r && a[k]) { const os = ogSyn(id, ROLES[r], rk, a[k]); if (os) syn.push({ name: 'dúo en solo queue', with: a[k], g: os.g, wr: os.wr, src: 'opgg' }); } });
    const cf = fitAgainst(id, EC);
    const dPlan = plan ? planFit(plan, a2).fit - planFit(plan, a).fit : 0;
    const combo = comboGain(a.filter((x, k) => x && k !== r), id); // ¿completa un wombo-combo con los que ya están?
    const v = pickValue(a, b, id, r, { plan, base: baseEval }), ex = explain(v, a, b);
    rows.push({ id, team: teamDelta(v), value: v.score, vsFoe: v.parts.answers + v.parts.lane + v.parts.matchup, ev: ex, combo, comp: cf, dPlan, pc: plan ? planContribution(plan, id) : 0, pro: pp[0] + pp[1] + pp[2], pp, proN: cro.g, proWr: smv(cro, 20), lane: laneO, syn, og: ogMeta(id), P, mu: mu ? { g: mu.g, w: mu.w } : null });
  }
  // nota de cada candidato para ESTE draft: lo que vale según el evaluador (composición propia y plan), con peso extra a lo que hace
  // contra los rivales ya elegidos; la comodidad del jugador solo desempata entre opciones parecidas
  for (const x of rows) {
    const stats = x.P.g ? Math.max(0, Math.min(1, (x.P.sm - 0.42) / 0.2)) * (0.6 + 0.4 * Math.min(x.P.g, 10) / 10) : (x.P.mas ? Math.min(0.35, x.P.mas.points / 400000) : 0);
    const cf = comfortOf(pi, x.id, role);
    x.hand = cf != null ? Math.max(stats, 0.9 * cf) : stats;
    x.fit = x.value + 0.6 * x.vsFoe + 0.9 * x.hand;
  }
  // medidores de la vista de plan: encaje con la composición, nivel del jugador y fase de líneas
  if (plan && rows.length) {
    const ds = rows.map((x) => x.dPlan), lo = Math.min(...ds), hi = Math.max(...ds), span = hi - lo || 1;
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    for (const x of rows) {
      x.planC = (x.dPlan - lo) / span;
      x.lvl = x.P.g ? clamp01((x.P.sm - 0.42) / 0.2) * (0.6 + 0.4 * Math.min(x.P.g, 10) / 10) : (x.P.mas ? Math.min(0.35, x.P.mas.points / 400000) : 0);
      const laneWr = x.lane && x.lane.g >= 3 ? x.lane.wr : null, own = x.mu && x.mu.g >= 2 ? (x.mu.w + 1) / (x.mu.g + 2) : null;
      const lw = laneWr != null && own != null ? 0.6 * laneWr + 0.4 * own : laneWr != null ? laneWr : own;
      x.laneS = lw != null ? clamp01((lw - 0.44) / 0.12) : clamp01((x.proWr - 0.44) / 0.12) * 0.7;
      const cf = comfortOf(pi, x.id, role); // lo que el propio jugador dice dominar cuenta aunque aún no tenga partidas
      if (cf != null) { x.lvl = Math.max(x.lvl, 0.9 * cf); x.declared = true; }
      // la misma nota que usa la bombilla del draft: composición y plan, lo que hace contra ellos y, al final, vuestra comodidad
      x.score3 = x.fit + (!foe && flexRoles(x.id).length >= 2 ? 0.2 : 0); // un flex esconde la línea mientras el rival no ha elegido la suya
    }
  }
  const knows = (x) => x.P.g >= 3 || (x.P.mas && x.P.mas.points >= 30000) || comfortOf(pi, x.id, role) != null && !wantsToTry(pi, x.id, role);
  const best = rows.filter((x) => knows(x) && x.P.verdict !== 'risk' && x.proN >= 5).map((x) => ({ ...x, score: x.fit })).sort((p, q) => q.score - p.score).slice(0, n);
  const bestIds = new Set(best.map((x) => x.id));
  const practice = rows.filter((x) => ((x.P.g <= 2 && x.proN >= 20 && x.pro >= 0.5) || wantsToTry(pi, x.id, role)) && !bestIds.has(x.id))
    .map((x) => ({ ...x, aff: tagShare[(champ(x.id).tags || [])[0]] || 0 })).map((x) => ({ ...x, score: x.fit + 1.5 * x.aff })).sort((p, q) => q.score - p.score).slice(0, n);
  const ranked = plan ? rows.filter((x) => knows(x) && x.P.verdict !== 'risk').sort((p, q) => q.score3 - p.score3).slice(0, 5) : [];
  return { ok: true, all: rows, ranked, plan, role, offRole: !fixed, roleG: pl.g ?? pl.a.g, r, foe, allies: a.filter(Boolean).length, enemies: b.filter(Boolean).length, best, practice, EC, rep: PM.report };
}
