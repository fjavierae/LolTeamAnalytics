// Planificador de draft: dice a cada jugador del grupo qué le conviene pickear según el draft actual
// (rivales ya elegidos, aleatorios, posiciones asignadas) y puede proponer cambios de posición y campeones flex.
import { S, ROLES, ROLE_NAME, champ } from './core.js';
import { champProfile, roleData, analyzeDraft } from './analytics.js';
import { archetype, ARCH } from './meta.js';
import { compProfile, fitAgainst } from './comp.js';
import { evaluatePlans, activePlan, planBonus } from './plans.js';
import { roleCounts, canPlay } from './roomfit.js';
import { teamEval, byRole, synergiesOf, threatsOf } from './drafteval.js';
import { comfortOf, declaredIn, canFill } from './team.js';

const K_PRO = 20, K_LANE = 12, K_SYN = 12;
const sm = (o, K) => (o ? (o.w + K * 0.5) / (o.g + K) : 0.5);

function perms(a) {
  if (a.length <= 1) return [a];
  const out = [], seen = new Set();
  a.forEach((x, i) => { if (seen.has(x)) return; seen.add(x); perms([...a.slice(0, i), ...a.slice(i + 1)]).forEach((p) => out.push([x, ...p])); });
  return out;
}

// Posiciones en las que un campeón se juega de verdad en pro (campeones flex: Jayce, Galio, Olaf, magos en top/ADC…)
export function flexRoles(id) {
  const { g, tot, src } = roleCounts(id); // solo queue (OP.GG) y, si no hay, pro
  return tot ? ROLES.filter((_, r) => g[r] >= (src === 'og' ? 200 : 10) && g[r] / tot >= 0.15) : [];
}
const proIn = (r, id) => { const o = S.PM.st.cr.get(`${r}:${id}`) || { g: 0, w: 0 }; return { g: o.g, wr: sm(o, K_PRO) }; };

export function suggestPlan(draft = S.draft, { max = 3, allowRoles = false, party: forceParty = null } = {}) {
  const PM = S.PM;
  if (!PM) return { ok: false, reason: 'Cargando las partidas pro…' };
  if (!S.T) return { ok: false, reason: 'Sin datos del equipo.' };
  const party = forceParty || (S.party && S.party.length ? S.party : S.profiles.map((_, i) => i));
  const roleCur = (i) => (draft === S.draft && S.flexMap && S.flexMap[i]) || (draft.role && draft.role[i]) || S.profiles[i].role;
  const members = party.slice();
  const others = S.profiles.map((_, i) => i).filter((i) => !party.includes(i));
  const enemy = new Set([...(draft.theirs || []), ...(draft.bans || [])].filter(Boolean)); // rivales y baneados no se pueden pickear
  const taken = new Set(others.map((i) => draft.ours[i]).filter(Boolean));
  const b = draft.theirs || [null, null, null, null, null];
  const curRoles = members.map(roleCur);
  const EC = compProfile(b); // composición rival
  const apl = activePlan(evaluatePlans(draft.ours, b, members)), PLAN = apl.none ? null : apl.cur.key; // plan de composición activo (elegido a mano o, con premade de 5, el recomendado)

  // candidatos de un jugador en una posición
  const cache = new Map();
  const cands = (i, ri, n) => {
    const key = `${i}:${ri}:${n}`;
    if (cache.has(key)) return cache.get(key);
    const role = ROLES[ri], set = new Set();
    const mine = role === S.profiles[i].role ? S.T.players[i].champs : roleData(i, role).champs;
    mine.filter((c) => c.g >= 1).forEach((c) => set.add(c.id));
    (S.profiles[i].mastery || []).slice(0, 10).forEach((m) => { set.add(m.championId); });
    declaredIn(i, role).forEach((id) => set.add(id)); // su tier list de esa posición
    for (const k of PM.st.cr.keys()) { const [rr, id] = k.split(':'); if (+rr === ri && PM.st.cr.get(k).g >= 25) set.add(+id); } // lo que se juega en pro en esa posición
    const rows = [...set].filter((id) => S.champs[id] && canPlay(id, ri) && !enemy.has(id) && !taken.has(id)).map((id) => {
      const P = champProfile(i, id, role), pr = proIn(ri, id);
      let pers = P.g ? 100 * (P.sm - P.base) + Math.min(P.g, 10) / 10 * 2 : (P.mas ? Math.min(P.mas.points, 200000) / 200000 * 2 - 3 : -4);
      const cf = comfortOf(i, id, role);
      if (cf != null) pers = Math.max(pers, -4) + 6 * cf;
      else if (P.offRole && P.roleG < 5) pers -= 6;
      return { id, P, pr, pers, rank: pers + 0.4 * 100 * (pr.wr - 0.5) };
    }).sort((x, y) => y.rank - x.rank).slice(0, n);
    cache.set(key, rows);
    return rows;
  };

  const nCand = allowRoles ? 3 : 4;
  const pool = []; // mejores combinaciones (puntuación aproximada)
  const pushPool = (r) => { pool.push(r); if (pool.length > 400) { pool.sort((x, y) => y.total - x.total); pool.length = 120; } };
  const rolePerms = allowRoles ? perms(curRoles) : [curRoles];
  for (const rp of rolePerms) {
    const assign = members.map((i, k) => ROLES.indexOf(rp[k]));
    const changed = members.filter((i, k) => rp[k] !== roleCur(i));
    if (changed.some((i) => !canFill(i, rp[members.indexOf(i)]))) continue; // nadie cambia a una posición que no ha jugado ni tiene en su tier list
    const lists = members.map((i, k) => cands(i, assign[k], nCand));
    if (lists.some((l) => !l.length)) continue;
    const pick = new Array(members.length);
    const rec = (k, acc) => {
      if (k === members.length) {
        const a = [null, null, null, null, null];
        others.forEach((i) => { if (draft.ours[i]) a[ROLES.indexOf(roleCur(i))] = draft.ours[i]; });
        members.forEach((i, kk) => { a[assign[kk]] = pick[kk].id; });
        const total = 0.6 * acc + 25 * PM.predict(a, b).logit - 1.5 * changed.length + planBonus(a, b, PLAN) + pick.reduce((s, c) => s + fitAgainst(c.id, EC).pp, 0);
        pushPool({ total, roles: rp.slice(), picks: pick.map((c) => c) });
        return;
      }
      for (const c of lists[k]) { if (pick.slice(0, k).some((p) => p.id === c.id)) continue; pick[k] = c; rec(k + 1, acc + c.pers); }
    };
    rec(0, 0);
  }
  pool.sort((x, y) => y.total - x.total);
  // las mejores se revisan con el evaluador del duelo (sinergias reales, amenazas rivales y riesgos); evaluarlas todas sería muy lento
  const teamArr = (r) => { const a = [null, null, null, null, null]; others.forEach((i) => { if (draft.ours[i]) a[ROLES.indexOf(roleCur(i))] = draft.ours[i]; }); members.forEach((i, k) => { a[ROLES.indexOf(r.roles[k])] = r.picks[k].id; }); return a; };
  pool.length = Math.min(pool.length, 150);
  pool.forEach((r) => { r.total += 2 * teamEval(teamArr(r), b, PLAN).total; });
  pool.sort((x, y) => y.total - x.total);
  if (!pool.length) return { ok: true, list: [], note: 'No hay datos suficientes de algún jugador para proponer un draft.', allowRoles };

  // elegir resultados distintos entre sí (al menos 2 diferencias en campeón o posición)
  const sig = (r) => r.picks.map((c, k) => c.id + '@' + r.roles[k]);
  const diff = (x, y) => sig(x).filter((v, k) => v !== sig(y)[k]).length;
  const chosen = [];
  for (const r of pool) { if (chosen.length >= max) break; if (chosen.every((o) => diff(o, r) >= 2)) chosen.push(r); }

  const list = chosen.map((r) => {
    const ours = [...draft.ours], roles = (draft.role || S.profiles.map((p) => p.role)).slice();
    members.forEach((i, k) => { ours[i] = r.picks[k].id; roles[i] = r.roles[k]; });
    const saved = S.draft && S.draft.role;
    let A;
    try { if (S.draft) S.draft.role = roles; A = analyzeDraft(ours, draft.theirs || [], true); } finally { if (S.draft) S.draft.role = saved; }
    const team = byRole(ours, (i) => roles[i]), syn = synergiesOf(team), thr = threatsOf(team.filter(Boolean), b.filter(Boolean));
    const slots = members.map((i, k) => {
      const c = r.picks[k], ri = ROLES.indexOf(r.roles[k]), changed = r.roles[k] !== roleCur(i), reasons = [];
      if (c.P.g) reasons.push(`${c.P.g} partidas · ${Math.round(c.P.wr * 100)}% WR${c.P.offRole ? ' en ' + ROLE_NAME[r.roles[k]] : ''}`);
      else if (c.P.mas) reasons.push(`Sin partidas, pero ${Math.round(c.P.mas.points / 1000)}k de maestría`);
      else reasons.push('Nuevo para el jugador: sin partidas ni maestría');
      if (changed) reasons.push(`Cambia de ${ROLE_NAME[roleCur(i)]} a ${ROLE_NAME[r.roles[k]]}: ${c.P.roleG} partidas suyas en esa posición`);
      if (c.pr.g) reasons.push(`En pro como ${ROLE_NAME[r.roles[k]]}: ${Math.round(c.pr.wr * 100)}% en ${c.pr.g} partidas`);
      const foe = b[ri];
      if (foe && ri < 3) { const o = PM.st.mu.get(`${ri}:${c.id}|${foe}`); if (o && o.g >= 3) reasons.push(`Contra ${champ(foe).name} (pro): ${Math.round(sm(o, K_LANE) * 100)}% en ${o.g}`); }
      reasons.push(...fitAgainst(c.id, EC).notes.map((t) => 'Contra su composición: ' + t));
      const sy = syn.find((s) => s.ids.includes(c.id)); if (sy) reasons.push(sy.text);
      const an = thr.filter((t) => t.key !== 'backline' && t.level >= 0.5 && t.who[0] === c.id).sort((x, y) => y.w * y.level - x.w * x.level)[0]; if (an) reasons.push(`Vuestra mejor respuesta a ${an.label}`);
      const fl = flexRoles(c.id);
      if (fl.length >= 2) reasons.push(`Flex: en pro también se juega en ${fl.filter((x) => x !== r.roles[k]).map((x) => ROLE_NAME[x]).join(' y ')}`);
      return { i, id: c.id, role: r.roles[k], changed, from: roleCur(i), reasons, flex: fl.length >= 2 };
    });
    const arch = archetype(ours.filter(Boolean));
    return { total: r.total, est: A.est, confidence: A.confidence, arch, archName: ARCH[arch] ? ARCH[arch].name : '', warnings: (A.warnings || []).filter((w) => w[0] !== 'good').slice(0, 2), slots, picks: ours, roles, changes: slots.filter((s) => s.changed).length };
  });
  return { ok: true, list, allowRoles, members, noMembers: !members.length };
}
