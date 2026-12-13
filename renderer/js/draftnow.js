// «Qué hacer ahora» en el draft: banear, pickear y con qué runas/hechizos/objetos jugarlo. Una sola mirada, sin números sueltos.
import { S, ROLES, ROLE_NAME, esc, champ, cimg } from './core.js';
import { buildsFor, runeOf, itemOf, ensureBuilds } from './probuilds.js';
import { otpFor, loadOtp, spellName } from './otpbuilds.js';
import { ogBest, ogLane, ogMatchupCached, ogEnsureMatchup, ogSpellNames, runeName, itemName } from './opggdata.js';
import { compProfile, adviceAgainst, banSuggest, FLAGS } from './comp.js';
import { evaluatePlans, activePlan, contributes, planName } from './plans.js';
import { advise } from './advisor.js';
import { flexRoles } from './draftplan.js';
import { tierOf } from './team.js';
import { LESSONS } from './learn.js';

const panel = (t, s, b, c = '') => `<section class="panel ${c}"><header><h3>${t}</h3>${s ? `<span>${s}</span>` : ''}</header>${b}</section>`;
const pc = (v) => Math.round(v * 100) + '%';

// Runas, hechizos y objetos para un campeón en una posición, y contra un rival de línea si hay datos.
// Prefiere los OTP de Master+ y, si no hay muestra, las partidas profesionales.
export function buildFor(key, role, foe) {
  const otp = otpFor(key, 5).find((b) => b.role === role);
  if (otp) {
    const vs = foe ? otp.opp.find((o) => o.key === foe) : null;
    const rn = (id) => { const x = S.runes[id]; return x ? { name: x.name, icon: x.icon } : { name: 'Runa ' + id }; };
    return {
      src: 'OTP de Master+', n: otp.n, wr: otp.wr,
      keystone: rn(otp.keystones[0].k), keyShare: otp.keystones[0].share,
      runes: otp.page ? otp.page.runes.map(rn) : [],
      spells: otp.spells[0] ? spellName(otp.spells[0].k) : '',
      items: otp.items.map((x) => ({ id: x.k, name: (S.items[x.k] || {}).name || x.k, share: x.share })).filter((x) => S.items[x.id]),
      vs: vs ? { n: vs.n, wr: vs.wr, keystone: vs.ks && S.runes[vs.ks.k] ? S.runes[vs.ks.k].name : '', spells: vs.spells ? spellName(vs.spells.k) : '' } : null,
    };
  }
  // solo queue y alto elo (OP.GG, guardado en este equipo): runas, hechizos, objetos y, si hay rival de línea, el duelo
  const og = ogBest(key, role);
  if (og && og.d && og.d.runes && og.d.core_items) {
    const d = og.d, ic = (id) => (S.runes[id] && S.runes[id].icon ? { name: runeName(id), icon: S.runes[id].icon } : { name: runeName(id) });
    const rnIds = [...(d.runes.primary_rune_ids || []), ...(d.runes.secondary_rune_ids || [])];
    const items = [...d.core_items.ids.map((id) => ({ id, name: itemName(id), share: d.core_items.pick_rate })), ...((d.boots && d.boots.ids) || []).map((id) => ({ id, name: itemName(id), share: d.boots.pick_rate }))].filter((x) => S.items[x.id]);
    let vs = null;
    if (foe && !['BOTTOM', 'UTILITY'].includes(role)) {
      const mu = ogMatchupCached(key, foe, role), ol = ogLane(key, role, foe);
      if (mu === undefined) ogEnsureMatchup(key, foe, role, () => { try { window.__lta.render(true); } catch { /* sin ventana */ } });
      if (mu && mu.spells && mu.spells[0]) vs = { n: mu.spells[0].play || 0, wr: mu.spells[0].play ? (mu.spells[0].win || 0) / mu.spells[0].play : (ol ? ol.wr : 0.5), keystone: mu.runes && mu.runes[0] && mu.runes[0].primary_rune_ids ? runeName(mu.runes[0].primary_rune_ids[0]) : '', spells: ogSpellNames(mu.spells[0].ids) };
      else if (ol) vs = { n: ol.g, wr: ol.wr, keystone: '', spells: '' };
    }
    const a = (ogBest(key, role).all.summary || {}).average_stats || {};
    return {
      src: `OP.GG · solo queue ${og.elite ? 'Master+' : 'todos los rangos'}`, n: d.runes.play || a.play || 0, wr: d.runes.play ? (d.runes.win || 0) / d.runes.play : a.win_rate || 0.5,
      keystone: ic(d.runes.primary_rune_ids[0]), keyShare: d.runes.pick_rate || 0, runes: rnIds.map(ic),
      spells: d.summoner_spells ? ogSpellNames(d.summoner_spells.ids) : '', items, vs,
    };
  }
  const pro = buildsFor(key, 8).find((b) => b.role === role);
  if (pro) {
    const vs = foe ? pro.opp.find((o) => o.key === foe) : null;
    const rn = (name) => { const x = runeOf(name); return { name: x && x.name ? x.name : name, icon: x && x.icon }; };
    return {
      src: 'partidas profesionales', n: pro.n, wr: pro.wr,
      keystone: rn(pro.keystones[0].k), keyShare: pro.keystones[0].share,
      runes: pro.page ? pro.page.runes.map(rn).filter((r) => r.icon) : [], // sin los fragmentos de estadísticas (sin icono)
      spells: pro.spells[0] ? pro.spells[0].k : '',
      items: pro.items.map((x) => { const it = itemOf(x.k); return it ? { id: it.id, name: it.name, share: x.share } : null; }).filter(Boolean),
      vs: vs ? { n: vs.n, wr: vs.wr, keystone: vs.ks ? rn(vs.ks.k).name : '', spells: vs.spells ? vs.spells.k : '' } : null,
    };
  }
  return null;
}

const ico = (r) => (r.icon ? `<img class="cimg xs" src="https://ddragon.leagueoflegends.com/cdn/img/${r.icon}" alt="">` : '');

export function buildBlock(pi, R, mine) {
  const target = mine || (R && R.ok && R.best[0] && R.best[0].id) || null;
  if (!target) return '<div class="nw-b"><h4><i class="nw-n">3</i> Fase de líneas y build</h4><div class="empty sm">Elige un campeón (o uno de los sugeridos) y aquí verás con qué runas, hechizos y objetos jugarlo.</div></div>';
  const role = (R && R.role) || S.profiles[pi].role, foe = (R && R.foe) || null;
  const B = buildFor(target, role, foe);
  const head = `<h4><i class="nw-n">3</i> Fase de líneas y build <small>${esc(champ(target).name)}${mine ? '' : ' (el primero sugerido)'}</small></h4>`;
  if (!B) {
    const loading = S.pb.state === 'loading' || S.pb.state === 'idle';
    return `<div class="nw-b">${head}<div class="empty sm">${loading ? 'Descargando partidas profesionales…' : 'Todavía no hay muestra de este campeón en esta posición.'} Para tener datos de OTP de Master+, pulsa «Recoger datos de OTP» en su ficha de la Enciclopedia.</div></div>`;
  }
  const vs = B.vs ? `<p class="nw-vs">Contra ${esc(champ(foe).name)}: ${B.vs.keystone ? `<b>${esc(B.vs.keystone)}</b>` : ''}${B.vs.spells ? ` · ${esc(B.vs.spells)}` : ''} <small>(${pc(B.vs.wr)} de victorias en ${B.vs.n} partidas)</small></p>` : (foe ? `<p class="nw-vs dim">Sin muestra contra ${esc(champ(foe).name)}.</p>` : '');
  return `<div class="nw-b">${head}
    <p class="nw-q">Runa principal</p><div class="chips"><span class="chip2 ok">${ico(B.keystone)} ${esc(B.keystone.name)}</span><small class="dim">${pc(B.keyShare)} la usan</small></div>
    ${B.runes.length ? `<p class="nw-q">Página completa</p><div class="chips">${B.runes.map((r) => `<span class="chip2 mute">${ico(r)} ${esc(r.name)}</span>`).join('')}</div>` : ''}
    ${B.spells ? `<p class="nw-q">Hechizos</p><div class="chips"><span class="chip2 mute">${esc(B.spells)}</span></div>` : ''}
    <p class="nw-q">Objetos más comprados</p><div class="items">${B.items.slice(0, 6).map((x) => `<div class="item" title="${esc(x.name)} · ${pc(x.share)}"><img src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/item/${x.id}.png" alt=""><small>${pc(x.share)}</small></div>`).join('')}</div>
    ${vs}<p class="hint">Fuente: ${B.src} (${B.n} partidas). Es lo que hacen, no lo que es mejor.</p></div>`;
}


const meter = (v0, label) => { const v = Number.isFinite(v0) ? v0 : 0; return `<span class="m3" title="${label}: ${Math.round(v * 100)}%"><small>${label}</small><b><i style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></i></b></span>`; };
const advTxt = { 1: 'ventaja contra su estilo', 0: 'sin ventaja clara', '-1': 'desventaja contra su estilo' };
const planContributionOk = (plan, id) => contributes(plan, id).length > 0;

// Composición del rival y qué hacer contra ella
function compBlock(ev) {
  const E = compProfile(S.draft.theirs);
  if (E.n < 2) return '<div class="nw-comp"><h4>Su composición</h4><p class="hint">Añade al menos 2 campeones rivales (pulsa un hueco del rival y elige en la rejilla) y aquí verás qué estilo de equipo son y cómo jugar contra él.</p></div>';
  const tips = adviceAgainst(E);
  const bar = `<div class="nw-dm" title="Reparto de su daño"><i class="ad" style="width:${Math.round(E.ad * 100)}%">${Math.round(E.ad * 100)}% físico</i><i class="ap" style="width:${Math.round(E.ap * 100)}%">${Math.round(E.ap * 100)}% mágico</i></div>`;
  const chips = E.flags.map((f) => `<span class="chip2 ${FLAGS[f].tone}">${FLAGS[f].name}</span>`).join('') || '<span class="chip2 mute">Composición equilibrada</span>';
  const st = ev.enemy ? `<span class="chip2 ok" title="Estilo que más se parece a su equipo">Estilo: ${esc(planName(ev.enemy.key))}</span>` : '<span class="chip2 mute">Sin un estilo claro todavía</span>';
  return `<div class="nw-comp"><h4>Su composición <small>${E.n} de 5 campeones</small></h4>${bar}<div class="chips">${st}${chips}</div>${tips.length ? `<details class="dmore"><summary>Cómo jugar contra esta composición (${tips.length})</summary><ul class="nw-tips">${tips.map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul></details>` : ''}</div>`;
}

// 1 · Plan de composición: elegir (o dejar en automático) y ver cuál conviene contra el rival
function planBlock(ev, ap) {
  const cards = ev.plans.map((p) => {
    const on = !ap.none && ap.cur.key === p.key, best = ev.best.key === p.key;
    return `<button class="pl ${on ? 'on' : ''}" data-act="dplan:${p.key}"><div class="pl-h"><span class="pl-i">${p.icon}</span><b>${esc(p.name)}</b>${best ? '<em class="pl-r" title="Es el que mejor encaja ahora">recomendado</em>' : ''}</div>
      <div class="pl-m">${meter(p.fit, 'Encaje')}${meter(p.reach, 'Tus jugadores')}</div>
      <small class="pl-a ${p.adv > 0 ? 'up' : p.adv < 0 ? 'dn' : ''}">${ev.enemy ? advTxt[p.adv] : 'Aún no hay estilo rival'}</small></button>`;
  }).join('');
  const L = ap.none ? null : LESSONS.find((l) => l.id === ap.cur.key);
  const need = ap.none ? '<p class="pl-need"><b>Sin plan:</b> sois menos de 5, así que no hay plan por defecto. Elige uno arriba si queréis jugar a un estilo concreto.</p>' : ap.cur.missing.length ? `<p class="pl-need"><b>Para completar este plan te falta:</b> ${ap.cur.missing.map((m) => `${m.need} ${esc(m.label)}`).join(' · ')}.</p>` : '<p class="pl-need"><b>El plan está completo</b> con lo que ya hay elegido.</p>';
  const sw = ap.switchTo ? `<div class="pl-sw"><b>Conviene cambiar de plan:</b> con lo que ha salido, «${esc(ap.switchTo.name)}» encaja mejor (${ap.switchTo.adv > 0 ? 'tiene ventaja contra su estilo' : 'se adapta mejor a vuestros campeones'}). <button class="btn" data-act="dplan:${ap.switchTo.key}">Cambiar</button></div>` : '';
  return `<div class="pl-top"><label class="bd-ck"><input type="checkbox" data-act="dplan-auto" ${ap.auto ? 'checked' : ''}> Elegir el plan automáticamente según el rival y lo que ya hay</label></div>${sw}<div class="pl-grid">${cards}</div>
    ${L ? `<p class="pl-idea"><b>${esc(L.name)}:</b> ${esc(L.idea)}</p>` : ''}${need}`;
}

// 2 · Nivel: qué campeón le conviene a cada jugador (primero encaja con el plan, luego su nivel, luego la línea)
function levelBlock(plan, pi) {
  const party = S.party && S.party.length ? S.party : [pi];
  const members = [...new Set([pi, ...party])].filter((i) => S.profiles[i]);
  const secs = members.map((i) => {
    const R = advise(i, S.draft, { plan, n: 3 });
    const who = i === pi ? 'Tú' : S.profiles[i].gameName;
    if (!R.ok) return `<div class="lv"><h4>${esc(who)}</h4><div class="empty sm">${esc(R.reason)}</div></div>`;
    const mine = S.draft.ours[i];
    const ct = mine && plan ? contributes(plan, mine) : [];
    const cur = mine ? `<p class="nw-cur">Elegido: ${cimg(mine, 'xs')} <b>${esc(champ(mine).name)}</b>${!plan ? '' : ct.length ? ` · aporta: ${esc(ct.join(', '))}` : ' · <span class="dn">no aporta nada al plan</span>'}</p>` : '';
    const rows = (plan ? R.ranked : R.best).slice(0, 3).map((x) => {
      const aport = plan ? contributes(plan, x.id) : [], fl = flexRoles(x.id);
      const why = [];
      if (x.combo && x.combo.gain >= 0.4) why.push(x.combo.text);
      if (aport.length) why.push('aporta: ' + aport.join(', '));
      const tr = tierOf(i, x.id, R.role); if (tr && tr !== 'T') why.push(`tú lo pones en el tier ${tr}`); else if (tr === 'T') why.push('querías probarlo');
      if (x.P.g) why.push(`${pc(x.P.wr)} en ${x.P.g} partidas`); else if (x.P.mas) why.push(`maestría ${Math.round(x.P.mas.points / 1000)}k`);
      if (x.lane && x.lane.g >= 3) why.push(`${x.lane.duo ? 'dúo contra ' + x.lane.duo.foes.map((i) => champ(i).name).join(' + ') : 'contra ' + champ(x.lane.foe).name}: ${pc(x.lane.wr)} en pro`);
      why.push(...x.comp.notes);
      return `<div class="nw-r"><span class="ckb" data-ck="${x.id}" title="Ver ficha (I)">${cimg(x.id, 'md')}</span><div><b>${esc(champ(x.id).name)}</b>${fl.length >= 2 ? ` <span class="chip2 ok" title="Se juega en varias posiciones: sirve para esconder tu plan">flex ${fl.map((r) => ROLE_NAME[r]).join('/')}</span>` : ''}
        <div class="m3s">${plan ? meter(x.planC, '1 Compo') : ''}${meter(plan ? x.lvl : Math.max(0, Math.min(1, ((x.P.sm || 0.5) - 0.42) / 0.2)), plan ? '2 Nivel' : 'Nivel')}${plan ? meter(x.laneS, '3 Línea') : meter(Math.max(0, Math.min(1, (x.proWr - 0.44) / 0.12)), 'Línea')}</div><small>${esc(why.join(' · ') || 'poca información')}</small></div><button class="btn" data-set="ours:${i}:${x.id}">Elegir</button></div>`;
    }).join('') || `<div class="empty sm">${plan ? 'Ningún campeón que domine y encaje con este plan. Mira «Para practicar» o prueba otro plan.' : 'Aún no hay campeones que domines claramente en esta línea.'}</div>`;
    const pr = plan ? R.practice.find((x) => planContributionOk(plan, x.id)) : R.practice[0];
    const prac = pr ? `<p class="nw-q">Para practicar (encaja con el plan)</p><div class="nw-r">${cimg(pr.id, 'sm')}<div><b>${esc(champ(pr.id).name)}</b> <span class="chip2 mute">poco jugado</span><small>${plan ? 'aporta: ' + esc(contributes(plan, pr.id).join(', ')) : 'buen contexto pro y poco jugado'}</small></div><button class="btn" data-set="ours:${i}:${pr.id}">Elegir</button></div>` : '';
    return `<div class="lv"><h4>${esc(who)} <small>como ${ROLE_NAME[R.role]}</small></h4>${cur}${rows}${prac}</div>`;
  }).join('');
  return `<div class="lv-grid">${secs}</div><p class="hint">Los campeones <b>flex</b> se pueden jugar en varias posiciones: pickéalos pronto para esconder tu plan y deja para el final los que dependan del rival.</p>`;
}

function banBlock(A) {
  const bap = activePlan(evaluatePlans(S.draft.ours, S.draft.theirs, S.party && S.party.length ? S.party : [0])), bans = banSuggest(S.draft.theirs, S.draft.ours, (A && A.bans) || [], 3, bap.none ? null : bap.cur.key);
  const body = bans.length ? bans.map((b) => `<span class="nw-ban">${cimg(b.id, 'sm')}<span><b>${esc(champ(b.id).name)}</b><small>${esc(b.why.join(' · ') || 'popular en el meta')}</small></span></span>`).join('') : '<span class="hint">Sin datos para recomendar bans todavía.</span>';
  return `<div class="nw-bans"><b>Bans sugeridos</b><div>${body}</div></div>`;
}

export function nowPanel(A, R0, pi, rerender) {
  ensureBuilds(rerender); loadOtp(rerender);
  const members = S.party && S.party.length ? S.party : [pi];
  const ev = evaluatePlans(S.draft.ours, S.draft.theirs, members), ap = activePlan(ev);
  const mine = S.draft.ours[pi] || null;
  const R = advise(pi, S.draft, { plan: ap.none ? null : ap.cur.key });
  // resumen de arriba: lo que hay que hacer, visible sin bajar
  const bap = activePlan(evaluatePlans(S.draft.ours, S.draft.theirs, S.party && S.party.length ? S.party : [0])), bans = banSuggest(S.draft.theirs, S.draft.ours, (A && A.bans) || [], 3, bap.none ? null : bap.cur.key);
  const picks = (R.ok ? (R.ranked.length ? R.ranked : R.best) : []).slice(0, 3);
  const strip = `<div class="nw-quick">
    <div class="qk"><h5>Banea</h5><div class="qk-r">${bans.map((b) => `<span class="qk-i" data-ck="${b.id}" title="${esc(champ(b.id).name)}: ${esc(b.why.join(' · '))}">${cimg(b.id, 'md')}<b>${esc(champ(b.id).name)}</b></span>`).join('') || '<small>Sin datos</small>'}</div></div>
    <div class="qk good"><h5>Pickea ${ROLE_NAME[R.ok ? R.role : S.profiles[pi].role]}</h5><div class="qk-r">${picks.map((x) => `<span class="qk-i" data-set="ours:${pi}:${x.id}" title="Elegir ${esc(champ(x.id).name)}">${cimg(x.id, 'md')}<b>${esc(champ(x.id).name)}</b><em>elegir</em></span>`).join('') || '<small>Elige rivales o tu posición</small>'}</div></div>
    <div class="qk plan"><h5>Plan</h5><b>${ap.none ? 'Sin plan' : esc(ap.cur.name)}</b><small>${ap.none ? 'no sois 5: elige uno si quieres' : ap.auto ? 'automático' : 'elegido'}${ap.switchTo ? ' · conviene cambiar' : ''}</small></div></div>`;
  const step = (n, t, s, b) => `<section class="nw-step"><h3><i class="nw-n">${n}</i> ${t} <small>${s}</small></h3>${b}</section>`;
  const body = `${strip}
    ${step(1, 'Plan de composición', 'qué equipo queréis ser contra el suyo', `${compBlock(ev)}${planBlock(ev, ap)}${banBlock(A)}`)}
    ${step(2, 'Nivel con los campeones', 'quién juega qué: primero que encaje con el plan, luego cómo lo domina', levelBlock(ap.none ? null : ap.cur.key, pi))}
    ${step(3, 'Fase de líneas y build', 'cómo se juega tu línea y con qué', `<div class="nw-grid1">${buildBlock(pi, R, mine)}</div>`)}`;
  return panel('Qué hacer ahora', 'Lo que mejor encaja contra su equipo y en el vuestro. Cambia de plan si el rival cambia el suyo', body);
}
