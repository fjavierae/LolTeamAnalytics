// «¿Qué harías?»: un momento de una partida tuya, visto antes de saber cómo acabó. Ves dónde estaba tu equipo, eliges y
// entonces aparecen los rivales, lo que hiciste y lo que pasó. No hay respuesta «correcta»: son hechos para comparar.
// Riot no guarda dónde estaban los súbditos ni qué se veía: se usa la posición de cada jugador minuto a minuto.
import { S, esc, champ, champIcon, mmss, ago } from './core.js';
import { waveInsights } from './waves.js';
import { territory, TERR } from './diagnosis.js';

const MAP = 14820, KEY = 'dec_v1', MATCHES = 30;
const PIT = { DRAGON: [9866, 4414], ELDER_DRAGON: [9866, 4414], BARON_NASHOR: [5007, 10471], RIFTHERALD: [5007, 10471] };
const OBJ_NAME = { DRAGON: 'Dragón', ELDER_DRAGON: 'Dragón Anciano', BARON_NASHOR: 'Barón', RIFTHERALD: 'Heraldo' };
export const OPTIONS = {
  lane: ['Quedarme en línea y farmear', 'Empujar la oleada y moverme', 'Moverme ya, sin recoger la oleada', 'Volver a base'],
  obj: ['Ir ya hacia el objetivo', 'Volver a base y luego ir', 'Empujar mi línea y luego ir', 'No ir y coger otra cosa'],
};
const PRINCIPLE = {
  lane: { text: 'Antes de salir de la línea: ¿la oleada está empujada?, ¿hay algo concreto que ganar?, ¿llegas a tiempo? Si alguna respuesta es no, suele salir más a cuenta farmear.', lesson: 'push' },
  obj: { text: 'Un objetivo se gana en el minuto anterior: llegar antes, con vida y objetos. Si sois menos o no llegas, mejor coger algo al otro lado.', lesson: 'objprep' },
};

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const seenOf = (pi) => load()[pi] || [];
function markSeen(pi, id) {
  const d = load();
  d[pi] = [...(d[pi] || []).filter((x) => x !== id), id].slice(-200);
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sin guardar */ }
}

const me = (m, pi) => {
  const x = m.members && m.members.find((q) => q.pi === pi);
  return x && m.participants.indexOf(x.p) >= 0 ? m.participants.indexOf(x.p) : -1;
};
const zone = (m, p) => (p ? TERR[territory(p[0], p[1], m.us)] || 'el mapa' : 'el mapa');

// los momentos de una partida para ese jugador
export function momentsOf(m, pi) {
  const tl = m.tl, i = me(m, pi), out = [];
  if (i < 0 || !tl || !tl.pos || !tl.pos.length || !tl.c || !tl.kills || m.participants.length !== 10) return out;
  const P = m.participants;
  const lanes = waveInsights({ frames: tl.pos.map((p, k) => [k * 60, p]), cs: tl.c, roles: P.map((p) => p.pos), teams: P.map((p) => p.teamId), us: m.us, kills: tl.kills, mon: tl.mon || [], bld: tl.bld || [], name: () => '', zone: (x, y) => zone(m, [x, y]), only: i });
  // solo la fase de líneas: más tarde, salir de la línea es lo normal y la pregunta no enseña nada
  for (const w of lanes.filter((q) => q.a != null && q.a <= 20)) {
    out.push({ id: `${m.id}|lane|${w.a}`, type: 'lane', m, i, at: w.a - 1, until: w.b, w });
  }
  let last = -999;
  for (const e of tl.mon || []) {
    const [t, team, kind] = e;
    const at = Math.floor(t / 60) - 1;
    if (!PIT[kind] || t < 360 || at < 1 || at >= tl.pos.length || t - last < 180) continue;
    last = t;
    out.push({ id: `${m.id}|obj|${t}`, type: 'obj', m, i, at, until: Math.ceil(t / 60), t, team, kind });
  }
  return out;
}

// cola de momentos: primero los que no has visto, de las partidas más recientes, alternando los dos tipos
export function queue(pi) {
  const ms = S.matches.filter((m) => m.tl && m.tl.pos && me(m, pi) >= 0).sort((a, b) => b.start - a.start).slice(0, MATCHES);
  const all = ms.flatMap((m) => momentsOf(m, pi)), seen = new Set(seenOf(pi));
  const fresh = all.filter((c) => !seen.has(c.id)), list = fresh.length ? fresh : all;
  const lane = list.filter((c) => c.type === 'lane'), obj = list.filter((c) => c.type === 'obj'), out = [];
  for (let k = 0; k < Math.max(lane.length, obj.length) && out.length < 20; k++) {
    if (lane[k]) out.push(lane[k]);
    if (obj[k]) out.push(obj[k]);
  }
  return out;
}

export function decideAction(a) {
  const [kind, n] = a.split(':');
  const D = S.dc;
  if (!D || !D.queue[D.i]) { S.dc = null; return; }
  if (kind === 'pick' && D.pick == null) { D.pick = +n; markSeen(D.pi, D.queue[D.i].id); }
  else if (kind === 'next' && D.pick != null) { D.i++; D.pick = null; }
  else if (kind === 'again') S.dc = null;
}

// ---------- pantalla ----------
const sx = (v) => (v / MAP) * 512;
const pt = (p) => `${sx(p[0]).toFixed(1)},${(512 - sx(p[1])).toFixed(1)}`;

function mapSvg(c, reveal) {
  const { m, i, at } = c, pos = m.tl.pos[at] || [];
  const icon = (p, k) => {
    if (!p) return '';
    const mine = m.participants[k].teamId === m.us, [x, y] = pt(p).split(',').map(Number), r = k === i ? 17 : 13;
    return `<image href="${champIcon(m.participants[k].championId)}" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}"/><circle cx="${x}" cy="${y}" r="${r}" class="${k === i ? 'me' : mine ? 'ours' : 'theirs'}"/>`;
  };
  const shown = pos.map((p, k) => (reveal || m.participants[k].teamId === m.us ? k : -1)).filter((k) => k >= 0 && k !== i);
  const path = reveal ? m.tl.pos.slice(at, c.until + 1).map((f) => f[i]).filter(Boolean) : [];
  const trail = path.length > 1 ? `<polyline points="${path.map(pt).join(' ')}" class="trail"/>${path.slice(1).map((p) => `<circle cx="${pt(p).split(',')[0]}" cy="${pt(p).split(',')[1]}" r="4" class="dot"/>`).join('')}` : '';
  const pit = c.type === 'obj' ? `<circle cx="${pt(PIT[c.kind]).split(',')[0]}" cy="${pt(PIT[c.kind]).split(',')[1]}" r="30" class="pit"/>` : '';
  return `<svg class="dc-map" viewBox="0 0 512 512" role="img" aria-label="Mapa con las posiciones en ese momento"><image href="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/map/map11.png" width="512" height="512"/>${pit}${trail}${shown.map((k) => icon(pos[k], k)).join('')}${icon(pos[i], i)}</svg>`;
}

const sign = (v) => `${v >= 0 ? '+' : '−'}${Math.round(Math.abs(v)).toLocaleString('es-ES')}`;
function situation(c) {
  const { m, i, at } = c, tl = m.tl, P = m.participants, row = tl.g && tl.g[at];
  const out = [`Llevas <b>${tl.c[at][i]}</b> súbditos.`];
  const opp = P.findIndex((p) => p.teamId !== m.us && p.pos === P[i].pos);
  if (row && opp >= 0) out.push(`Oro frente a tu rival de puesto: <b>${sign(row[i] - row[opp])}</b>.`);
  if (row) out.push(`Oro de tu equipo frente al suyo: <b>${sign(row.reduce((s, v, k) => s + (P[k].teamId === m.us ? v : -v), 0))}</b>.`);
  out.push(c.type === 'obj' ? `Hay un <b>${OBJ_NAME[c.kind]}</b> en juego (marcado en el mapa).` : `Estás en tu línea. Compara dónde está tu equipo.`);
  return out;
}

// lo que pasó en el minuto y pico siguiente
function outcome(c) {
  const { m, i, at, until } = c, tl = m.tl, P = m.participants, from = at * 60, to = Math.min(until * 60 + 30, tl.pos.length * 60);
  const ours = (k) => k > 0 && P[k - 1] && P[k - 1].teamId === m.us;
  const kills = tl.kills.filter((k) => k[0] >= from && k[0] <= to);
  const died = kills.filter((k) => k[2] === i + 1).length, got = kills.filter((k) => k[1] === i + 1).length;
  const out = [`En ese rato tu equipo perdió <b>${kills.filter((k) => ours(k[2])).length}</b> y mató <b>${kills.filter((k) => !ours(k[2])).length}</b>${died ? ` · tú moriste ${died === 1 ? 'una vez' : `${died} veces`}` : ''}${got ? ` · mataste ${got}` : ''}.`];
  const mon = (tl.mon || []).filter((e) => e[0] >= from && e[0] <= to && OBJ_NAME[e[2]]).map((e) => `${OBJ_NAME[e[2]]} ${e[1] === m.us ? 'vuestro' : 'suyo'} a las ${mmss(e[0])}`);
  const bld = tl.bld || [], lostB = bld.filter((e) => e[0] >= from && e[0] <= to && e[1] === m.us).length, gotB = bld.filter((e) => e[0] >= from && e[0] <= to && e[1] !== m.us).length;
  if (mon.length) out.push(`${mon.join(', ')}.`);
  const n = (k, one) => `${k} ${k === 1 ? one : `${one}s`}`;
  if (lostB || gotB) out.push(`Edificios: ${n(gotB, 'tirado')}, ${n(lostB, 'perdido')}.`);
  return out;
}

function whatYouDid(c) {
  const { m, i } = c, tl = m.tl;
  if (c.type === 'lane') {
    const w = c.w;
    return `Saliste de tu línea del minuto ${w.a - 1} al ${w.b} (${esc(w.where === 'una línea' ? 'hacia otra línea' : `hacia ${w.where}`)}) y dejaste de farmear unos <b>${w.lost}</b> súbditos. ${w.got ? 'Hubo kill tuya u objetivo de tu equipo en ese rato.' : 'No hubo kill tuya ni objetivo de tu equipo en ese rato.'}`;
  }
  const k = Math.min(Math.round(c.t / 60), tl.pos.length - 1), p = tl.pos[k][i], far = p ? Math.hypot(p[0] - PIT[c.kind][0], p[1] - PIT[c.kind][1]) : null;
  const where = far == null ? '' : far < 3500 ? 'estabas junto al foso' : `estabas en ${zone(m, p)}, lejos del foso`;
  return `${c.team === m.us ? 'Se lo llevó <b>tu equipo</b>' : 'Se lo llevó <b>el rival</b>'} a las ${mmss(c.t)}. Sobre ese momento ${esc(where)}.`;
}

export function decideView() {
  const pi = S.me;
  if (pi == null || !S.profiles[pi]) return '<div class="empty big">Elige quién eres (arriba) para ver momentos tuyos.</div>';
  if (!S.dc || S.dc.pi !== pi || !S.dc.queue.length) S.dc = { pi, queue: queue(pi), i: 0, pick: null };
  const D = S.dc, c = D.queue[D.i];
  if (!D.queue.length) {
    return `<div class="td"><div class="empty big">${S.tl && S.tl.running ? 'Leyendo tus partidas…' : 'Todavía no hay momentos: hacen falta partidas descargadas desde que la app guarda las posiciones. Las nuevas ya las traen.'}</div></div>`;
  }
  if (!c) return '<div class="td"><section class="panel td-main"><h2>No quedan momentos</h2><button class="btn primary" data-dc="again">Volver a empezar</button></section></div>';
  const done = D.pick != null, champId = c.m.participants[c.i].championId;
  const opts = OPTIONS[c.type].map((o, k) => `<button class="${done && k === D.pick ? 'ok' : ''}" data-dc="pick:${k}" ${done ? 'disabled' : ''}>${esc(o)}</button>`).join('');
  const reveal = done ? `<p class="td-bad"><b>Lo que hiciste:</b> ${whatYouDid(c)}</p>${outcome(c).map((t) => `<p>${t}</p>`).join('')}
    <p class="hint">La línea amarilla es por donde te moviste, y ahora se ven los rivales (en la partida no necesariamente los veías).</p>
    <div class="fu-you"><small>Para decidir la próxima vez</small><p>${PRINCIPLE[c.type].text}</p><button class="btn" data-fu="open:${PRINCIPLE[c.type].lesson}">Ver la lección</button></div>
    <div class="btns"><button class="btn primary" data-dc="next">Siguiente momento</button><button class="btn" data-match="${c.m.id}">Analizar la partida</button></div>` : '';
  return `<div class="td dc"><section class="panel td-main"><small class="td-kick">${c.type === 'lane' ? 'Línea' : 'Objetivo'} · momento ${D.i + 1} de ${D.queue.length}</small>
    <h2>Minuto ${c.at} con ${esc(champ(champId).name)}</h2><p class="dim">${ago(c.m.start)} · todavía no sabes cómo acabó</p>
    <div class="dc-grid"><div data-draw="dec:${esc(c.id)}">${mapSvg(c, done)}</div><div><ul>${situation(c).map((t) => `<li>${t}</li>`).join('')}</ul><h4>¿Qué harías?</h4><div class="td-opts">${opts}</div></div></div>${reveal}</section></div>`;
}
