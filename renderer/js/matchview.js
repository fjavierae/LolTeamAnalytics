// Análisis de una partida al pulsarla: curva de oro, momentos clave comentados por el coach,
// peleas, objetivos, mapa de muertes, tabla de los 10 jugadores y comentarios por jugador.
import { S, ROLES, ROLE_NAME, QUEUES, esc, pct, f1, champ, splash, cimg, pimg, pname, mmss, ago, coachImg, roleGlyph } from './core.js';
import { BENCH } from './analytics.js';
import { getState } from './review.js';
import { diagnose } from './diagnosis.js';
import { watchBtn, recForMatch } from './recview.js';
import { reportHtml, reviewQuestions } from './gamereport.js';
import { matchGoalsHtml } from './matchgoals.js';
import { minimapHtml } from './minimapview.js';
import { wavesHtml } from './wavesview.js';
import { gradeMatch, gradeTone, gradeText } from './grades.js';

const sum = (idx, f) => idx.reduce((s, i) => s + f(i), 0);
const MON = { DRAGON: 'dragón', BARON_NASHOR: 'barón', RIFTHERALD: 'heraldo', HORDE: 'larvas del Vacío', ELDER_DRAGON: 'dragón anciano', ATAKHAN: 'Atakhan' };
const MON_L = { DRAGON: 'D', BARON_NASHOR: 'B', RIFTHERALD: 'H', HORDE: 'L', ELDER_DRAGON: 'E', ATAKHAN: 'A' };
const BIG = ['DRAGON', 'BARON_NASHOR', 'ELDER_DRAGON', 'RIFTHERALD'];

const sg = (v) => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)).toLocaleString('es-ES');

// ---------- análisis ----------
function analyze(m) {
  const P = m.participants, A = { m, ours: [], theirs: [] };
  P.forEach((p, i) => (p.teamId === m.us ? A.ours : A.theirs).push(i));
  const memberOf = (i) => m.members.find((x) => x.p === P[i]) || null;
  A.memberOf = memberOf;
  A.name = (i) => { const x = memberOf(i); return x ? pname(x.pi) : (P[i].name || 'Rival'); };
  A.label = (i) => `${champ(P[i].championId).name}${memberOf(i) ? ' (' + A.name(i) + ')' : ''}`;
  const tl = m.tl && m.tl.g && m.tl.g.length > 3 ? m.tl : null;
  A.tl = tl; A.lane = {}; A.kills = []; A.ourDeaths = []; A.theirDeaths = []; A.mon = []; A.bld = []; A.fights = []; // sin línea temporal solo hay estadísticas
  if (!tl) return A;

  A.diff = tl.g.map((r) => sum(A.ours, (i) => r[i]) - sum(A.theirs, (i) => r[i]));
  const n = A.diff.length;
  let pk = -1e9, pkm = 0, tr = 1e9, trm = 0;
  A.diff.forEach((d, k) => { if (k >= 8) { if (d > pk) { pk = d; pkm = k; } if (d < tr) { tr = d; trm = k; } } });
  A.peak = pk; A.peakMin = pkm; A.trough = tr; A.troughMin = trm;
  // mayor oscilación en 3 minutos
  let sw = 0, swm = 0;
  for (let k = 3; k + 3 < n; k++) { const d = A.diff[k + 3] - A.diff[k]; if (Math.abs(d) > Math.abs(sw)) { sw = d; swm = k; } }
  A.swing = sw; A.swingMin = swm;

  const isOur = (id) => A.ours.includes(id - 1);
  A.kills = [...tl.kills].sort((a, b) => a[0] - b[0]);
  A.ourDeaths = A.kills.filter((k) => isOur(k[2]));
  A.theirDeaths = A.kills.filter((k) => !isOur(k[2]));
  A.mon = [...tl.mon].sort((a, b) => a[0] - b[0]);
  A.bld = [...tl.bld].sort((a, b) => a[0] - b[0]);

  // peleas: kills con huecos < 15 s y 3+ bajas
  A.fights = [];
  let cur = [];
  const flush = () => {
    if (cur.length >= 3) {
      const ourD = cur.filter((k) => isOur(k[2])).length;
      A.fights.push({ t0: cur[0][0], t1: cur[cur.length - 1][0], ourD, theirD: cur.length - ourD, n: cur.length });
    }
    cur = [];
  };
  for (const k of A.kills) { if (cur.length && k[0] - cur[cur.length - 1][0] > 15) flush(); cur.push(k); }
  flush();

  // veredicto de throw
  A.throwCause = null;
  if (!m.win && pk >= 3000) {
    const t0 = pkm * 60;
    const baron = A.mon.find((e) => e[0] >= t0 && e[0] <= t0 + 420 && e[1] !== m.us && (e[2] === 'BARON_NASHOR' || e[2] === 'ELDER_DRAGON'));
    const ds = A.ourDeaths.filter((k) => k[0] >= t0 && k[0] <= t0 + 360);
    let cl = 0; ds.forEach((k) => { cl = Math.max(cl, ds.filter((o) => o[0] >= k[0] && o[0] <= k[0] + 25).length); });
    const turrets = A.bld.filter((b) => b[0] >= t0 && b[0] <= t0 + 420 && b[1] === m.us).length;
    A.throwCause = cl >= 3 ? (baron ? 'una pelea perdida (' + cl + ' muertes seguidas) y barón rival' : 'una pelea perdida (' + cl + ' muertes seguidas)')
      : baron ? 'el barón rival tras vuestra ventaja' : turrets >= 2 ? 'asedio: perdisteis ' + turrets + ' estructuras' : ds.length >= 3 ? 'muertes sueltas (' + ds.length + ' en 6 min)' : 'una pérdida progresiva de la ventaja';
  }

  // diferencias de línea frente al rival directo
  A.lane = {};
  for (const x of m.members) {
    const i = P.indexOf(x.p), o = x.opp ? P.indexOf(x.opp) : -1;
    if (o >= 0 && n > 15) A.lane[i] = { gd10: tl.g[10][i] - tl.g[10][o], gd15: tl.g[15][i] - tl.g[15][o], opp: o };
  }
  return A;
}

// ---------- momentos clave con comentario del coach ----------
function moments(A) {
  const m = A.m, out = [];
  const add = (t, kind, text, note) => out.push({ t, kind, text, note });
  const first = A.kills[0];
  if (first) {
    const killer = first[1] ? A.label(first[1] - 1) : null, v = first[2] - 1, ourV = A.ours.includes(v);
    add(first[0], ourV ? 'bad' : 'good', `Primera sangre: ${killer ? killer + ' mata a ' : 'muere '}${A.label(v)}`, ourV ? 'Empezar por detrás condiciona el ritmo: ¿se podía evitar con visión o más cautela?' : 'Buen arranque: aprovechad esa ventaja para presionar el primer objetivo.');
  }
  A.ourDeaths.filter((k) => k[0] < 600).slice(0, 4).forEach((k) => {
    if (k === first) return;
    add(k[0], 'bad', `Muerte temprana: ${A.label(k[2] - 1)}`, '¿Qué sabías un segundo antes? ¿Dónde estaba el jungla rival y había visión?');
  });
  for (const e of A.mon) {
    const ours = e[1] === m.us, nm = MON[e[2]] || e[2].toLowerCase();
    const pre = !ours && BIG.includes(e[2]) ? A.ourDeaths.filter((k) => k[0] >= e[0] - 45 && k[0] <= e[0] + 5) : [];
    let note = '';
    if (pre.length) note = `Os habían matado a ${pre.map((k) => champ(m.participants[k[2] - 1].championId).name).join(', ')} justo antes: sin gente completa es difícil defender el objetivo.`;
    else if (!ours && e[2] === 'BARON_NASHOR') note = 'El barón rival suele decidir partidas: ¿había visión en la zona y alguien disponible para contestar?';
    else if (ours && e[2] === 'BARON_NASHOR') note = 'Barón bien convertido: ahora a empujar con ventaja y no regalar peleas.';
    else if (ours && e[2] === 'DRAGON') note = 'Dragón para vosotros: acumula ventaja para el alma.';
    add(e[0], ours ? 'good' : 'bad', `${ours ? 'Tomáis' : 'El rival toma'} el ${nm}`, note);
  }
  const firstTower = (own) => A.bld.find((b) => b[2] === 'TOWER_BUILDING' && (b[1] === m.us) === own);
  const ft = firstTower(false), ft2 = firstTower(true);
  if (ft) add(ft[0], 'good', 'Primera torre rival destruida', 'Primera torre: más oro y presión de mapa.');
  if (ft2) add(ft2[0], 'bad', 'Primera torre vuestra destruida', 'Revisad por qué cayó: ¿asedio, ruta mal defendida o línea perdida?');
  A.bld.filter((b) => b[2] === 'INHIBITOR_BUILDING').forEach((b) => add(b[0], b[1] === m.us ? 'bad' : 'good', b[1] === m.us ? 'Pierden un inhibidor' : 'Destruís un inhibidor', b[1] === m.us ? 'Con un inhibidor caído la partida está en peligro: priorizad defender y agrupar.' : 'Presión final: no os separéis al terminar.'));
  A.fights.forEach((f) => {
    const win = f.theirD > f.ourD, lose = f.ourD > f.theirD;
    const follow = A.mon.find((e) => e[0] > f.t1 && e[0] <= f.t1 + 90 && BIG.includes(e[2]));
    let note = lose ? 'Pelea perdida: ¿se entró sin ultis o sin visión? Reagruparse tras perder suele ser mejor que seguir peleando.' : win ? 'Pelea ganada: lo importante es convertirla en torre u objetivo.' : 'Pelea igualada.';
    if (follow) note += follow[1] === m.us ? ' La convertís en objetivo.' : ' El rival la convierte en objetivo.';
    add(f.t0, win ? 'good' : lose ? 'bad' : 'info', `Pelea: ${f.ourD} bajas vuestras · ${f.theirD} rivales`, note);
  });
  if (A.peak >= 2000) add(A.peakMin * 60, 'info', `Máxima ventaja: +${Math.round(A.peak).toLocaleString('es-ES')} de oro`, m.win ? 'Buen momento para cerrar: ¿hubo un plan claro para convertirla?' : 'Aquí empezó a escaparse: ¿qué se decidió justo después?');
  if (A.trough <= -2000) add(A.troughMin * 60, 'info', `Máxima desventaja: ${Math.round(A.trough).toLocaleString('es-ES')} de oro`, m.win ? 'Aun así remontasteis: ¿qué cambió a partir de aquí?' : 'Punto más bajo de la partida.');
  if (Math.abs(A.swing) >= 3000) add((A.swingMin + 1) * 60, 'info', `Punto de inflexión: ${A.swing > 0 ? 'ganáis' : 'perdéis'} ${Math.abs(Math.round(A.swing)).toLocaleString('es-ES')} de oro en 3 minutos`, 'La mayor oscilación de la partida. Es el mejor sitio para empezar el repaso del replay.');
  return out.sort((a, b) => a.t - b.t).slice(0, 30);
}

// ---------- veredicto del coach ----------
function verdict(A) {
  const m = A.m;
  if (!A.tl) return { mood: 'think', text: 'Esta partida no tiene línea temporal (solo se descarga para tus partidas y las de 2 o más del equipo), así que te enseño las estadísticas y mis comentarios sobre cada jugador.' };
  const early = A.ourDeaths.filter((k) => k[0] < 600).length;
  if (!m.win && A.peak >= 3000) return { mood: 'cry', text: `¡Ay, esta duele! Ibais <b>+${Math.round(A.peak).toLocaleString('es-ES')}</b> de oro al minuto ${A.peakMin} y se perdió por <b>${A.throwCause}</b>. Es la partida perfecta para revisar: mira cómo se encadenó lo que pasó después del pico.` };
  if (!m.win && A.diff[Math.min(15, A.diff.length - 1)] <= -3000) return { mood: 'think', text: `Partida cuesta arriba: a los 15 min ya ibais <b>${Math.round(A.diff[15]).toLocaleString('es-ES')}</b>${early >= 2 ? ` y con <b>${early}</b> muertes antes del 10` : ''}. El problema nació en la fase de líneas; mira cómo se perdió la ventaja inicial.` };
  if (!m.win) return { mood: 'angry', text: `Derrota ajustada${A.peak > 1500 ? ` (llegasteis a +${Math.round(A.peak).toLocaleString('es-ES')})` : ''}. Revisa las peleas y los objetivos de la línea de tiempo: ahí suele estar la clave.` };
  if (m.win && A.trough <= -3000) return { mood: 'hype', text: `¡¡REMONTADA!! Llegasteis a ir <b>${Math.round(A.trough).toLocaleString('es-ES')}</b> de oro por debajo (min ${A.troughMin}) y la ganasteis. Mira qué cambió: eso es lo que hay que repetir.` };
  if (A.trough > -1500) return { mood: 'smug', text: 'Control total: nunca perdisteis la partida de vista. Fíjate en qué objetivos tomasteis y cuándo, para repetirlo.' };
  return { mood: 'laugh', text: 'Victoria. Repasa los momentos clave igualmente: ganar no significa que no hubiera errores que corregir.' };
}

// ---------- comentarios por jugador ----------
function playerComments(A, i) {
  const p = A.m.participants[i], x = A.memberOf(i), c = [];
  if (!x) return c;
  const role = S.profiles[x.pi].role, B = BENCH[role], mins = A.m.mins;
  const csm = p.cs / mins, vspm = p.vis / mins;
  const add = (k, t) => c.push({ k, t });
  const L = A.lane[i];
  if (L && L.gd15 <= -500) add('bad', `Pierde la línea: ${Math.round(L.gd15)} de oro a los 15 min frente a ${champ(A.m.participants[L.opp].championId).name}.`);
  else if (L && L.gd15 >= 500) add('good', `Gana la línea: +${Math.round(L.gd15)} de oro a los 15 min frente a ${champ(A.m.participants[L.opp].championId).name}.`);
  if (role !== 'UTILITY') { if (csm >= B.csm * 1.1) add('good', `Buen farmeo: ${f1(csm)} CS/min.`); else if (csm <= B.csm * 0.8) add('bad', `Farmeo bajo: ${f1(csm)} CS/min (referencia ~${B.csm}).`); }
  if (p.d >= 8) add('bad', `Muere ${p.d} veces: demasiadas.`); else if (p.d <= 2 && p.k + p.a >= 8) add('good', `Solo ${p.d} muertes con ${p.k + p.a} participaciones: muy limpio.`);
  if (p.kp >= 0.7) add('good', `Participa en el ${pct(p.kp)} de las kills del equipo.`); else if (p.kp <= 0.4 && role !== 'TOP') add('bad', `Poca participación en kills (${pct(p.kp)}).`);
  if (vspm >= B.vspm * 1.3) add('good', `Mucha visión (${f1(vspm, 2)}/min).`); else if (vspm <= B.vspm * 0.6) add('bad', `Visión escasa (${f1(vspm, 2)}/min; referencia ~${B.vspm}).`);
  if (p.dsh >= B.dsh * 1.25) add('good', `Aporta mucho daño (${pct(p.dsh)} del equipo).`); else if (p.dsh <= B.dsh * 0.7 && role !== 'UTILITY') add('bad', `Daño bajo (${pct(p.dsh)} del equipo).`);
  const fd = A.ourDeaths.find((k) => k[2] - 1 === i);
  if (fd && fd[0] < 240) add('bad', `Primera muerte a los ${mmss(fd[0])}: muy pronto.`);
  return c.slice(0, 4);
}

// ---------- notas y MVP ----------
const gradeTag = (n) => `<b class="mvn ${gradeTone(n)}">${gradeText(n)}</b>`;
function gradesBlock(A, G) {
  const m = A.m, P = m.participants, g = G.list[G.mvp], p = P[g.i];
  const who = (i) => esc(A.memberOf(i) ? A.name(i) : champ(P[i].championId).name);
  const under = (i) => (A.memberOf(i) ? champ(P[i].championId).name : P[i].teamId === m.us ? 'Vuestro equipo' : 'Equipo rival');
  const team = (title, idx) => `<div class="mvn-team"><h4>${title}</h4>${idx.map((i) => G.list[i]).sort((a, b) => b.raw - a.raw).map((q) => `<div class="mvn-row ${A.memberOf(q.i) ? 'me' : ''}">${cimg(P[q.i].championId, 'sm')}
      <div><b>${who(q.i)}${q.i === G.mvp ? ' <em>MVP</em>' : ''}</b><small>${[...q.pros.slice(0, 2), ...q.cons.slice(0, 1).map((t) => `<i>${esc(t)}</i>`)].join(' · ')}</small></div>
      <span class="mvn-bar"><i class="${gradeTone(q.nota)}" style="width:${q.nota * 10}%"></i></span>${gradeTag(q.nota)}</div>`).join('')}</div>`;
  const ours = G.ourMvp != null && G.ourMvp !== G.mvp ? `<p class="mvn-ours">El mejor de los vuestros: <b>${who(G.ourMvp)}</b> con un ${gradeText(G.list[G.ourMvp].nota)}.</p>` : '';
  return `<div class="mvn-mvp" style="--art:url('${splash(p.championId)}')"><div class="mvn-who"><span>MVP de la partida</span><b>${who(g.i)}</b><small>${esc(under(g.i))}</small><p>${g.pros.map(esc).join(' · ')}</p></div><strong>${gradeText(g.nota)}</strong></div>
    ${ours}<div class="mvn-teams">${team('Tu equipo', A.ours)}${team('Rival', A.theirs)}</div>
    <p class="hint">La nota (de 0 a 10) compara a cada uno con lo que pide su puesto y con su rival directo: KDA, muertes, daño o aguante, farmeo, oro, participación, visión y objetivos. Ganar suma algo. No ve las jugadas en sí.</p>`;
}

// ---------- piezas visuales ----------
function chart(A) {
  const m = A.m, d = A.diff, n = d.length, W = 920, H = 250, pl = 58, pr = 16, pt = 16, pb = 38;
  const mx = Math.max(1500, ...d.map(Math.abs)) * 1.12;
  const X = (min) => pl + (min / (n - 1)) * (W - pl - pr), Y = (v) => pt + (1 - (v + mx) / (2 * mx)) * (H - pt - pb), y0 = Y(0);
  const line = d.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${X(n - 1)} ${y0} L${X(0)} ${y0} Z`;
  const bands = A.fights.map((f) => `<rect x="${X(f.t0 / 60) - 3}" y="${pt}" width="${Math.max(7, X((f.t1 + 8) / 60) - X(f.t0 / 60))}" height="${H - pt - pb}" fill="rgba(255,255,255,.07)"><title>Pelea ${mmss(f.t0)}: ${f.ourD} bajas vuestras, ${f.theirD} rivales</title></rect>`).join('');
  const mk = [];
  A.mon.forEach((e) => mk.push({ t: e[0], l: MON_L[e[2]] || '?', ours: e[1] === m.us, title: `${e[1] === m.us ? 'Tomáis' : 'El rival toma'} ${MON[e[2]] || e[2]} · ${mmss(e[0])}` }));
  A.bld.forEach((b) => mk.push({ t: b[0], l: b[2] === 'INHIBITOR_BUILDING' ? 'I' : 'T', ours: b[1] !== m.us, title: `${b[1] !== m.us ? 'Destruís' : 'Pierden'} ${b[2] === 'INHIBITOR_BUILDING' ? 'un inhibidor' : 'una torre'} · ${mmss(b[0])}` }));
  const marks = mk.map((q) => `<g><circle cx="${X(q.t / 60)}" cy="${H - pb + 14}" r="7" fill="${q.ours ? '#3fb950' : '#f85149'}" opacity=".9"/><text x="${X(q.t / 60)}" y="${H - pb + 17.5}" text-anchor="middle" class="mk">${q.l}</text><title>${q.title}</title></g>`).join('');
  const grid = [-mx * 0.8, 0, mx * 0.8].map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,${v === 0 ? '.3' : '.07'})" ${v === 0 ? '' : 'stroke-dasharray="3 4"'}/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" class="ax">${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v)).toLocaleString('es-ES')}</text>`).join('');
  const xs = Array.from({ length: Math.floor((n - 1) / 5) + 1 }, (_, k) => k * 5).map((min) => `<text x="${X(min)}" y="${H - 4}" text-anchor="middle" class="ax">${min}'</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="lchart"><defs><clipPath id="cu"><rect x="0" y="0" width="${W}" height="${y0}"/></clipPath><clipPath id="cd"><rect x="0" y="${y0}" width="${W}" height="${H}"/></clipPath></defs>
    ${grid}${bands}<path d="${area}" fill="rgba(63,185,80,.22)" clip-path="url(#cu)"/><path d="${area}" fill="rgba(248,81,73,.22)" clip-path="url(#cd)"/><path d="${line}" fill="none" stroke="#e6e9ef" stroke-width="2" stroke-linejoin="round"/>${xs}${marks}</svg>
    <div class="legend"><span><i style="background:#3fb950"></i>Vuestro equipo por delante / objetivo vuestro</span><span><i style="background:#f85149"></i>Rival por delante / objetivo rival</span><span>D dragón · B barón · H heraldo · L larvas · T torre · I inhibidor · franjas = peleas</span></div>`;
}

function deathMap(A) {
  const pts = A.kills.filter((k) => k[4] != null);
  if (!pts.length) return '<div class="empty sm">Esta partida no tiene datos de posición (se descargan en las timelines nuevas).</div>';
  const dots = pts.map((k) => { const ours = A.ours.includes(k[2] - 1); return `<i style="left:${(k[4] / 14870) * 100}%;top:${(1 - k[5] / 14870) * 100}%;background:${ours ? '#f85149' : '#2dd4bf'}" title="${mmss(k[0])} · ${esc(A.label(k[2] - 1))}"></i>`; }).join('');
  return `<div class="mapbox sm"><img src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/map/map11.png" alt="Mapa">${dots}</div>
    <div class="legend"><span><i style="background:#f85149"></i>Nuestras muertes (${A.ourDeaths.length})</span><span><i style="background:#2dd4bf"></i>Muertes rivales (${A.theirDeaths.length})</span></div>`;
}

function playersTable(A, G) {
  const m = A.m, P = m.participants;
  const row = (i) => {
    const p = P[i], x = A.memberOf(i), L = A.lane[i], cm = x ? playerComments(A, i) : [];
    const vis = A.tl && A.tl.v >= 2 ? A.tl.wd.filter((w) => w[1] === i + 1 && w[2] !== 'UNDEFINED').length : null;
    const keystone = p.perk && S.runes[p.perk] ? `<img class="cimg xs" src="https://ddragon.leagueoflegends.com/cdn/img/${S.runes[p.perk].icon}" title="${esc(S.runes[p.perk].name)}" alt="">` : '';
    const items = (p.items || []).map((id) => `<img class="itm" src="https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/item/${id}.png" title="${esc((S.items[id] && S.items[id].name) || '')}" alt="">`).join('');
    return `<tr class="${x ? 'me' : ''}"><td class="ch">${cimg(p.championId, 'sm')}<div><b>${esc(A.name(i))}</b><small>${esc(champ(p.championId).name)}${x ? ' · ' + ROLE_NAME[S.profiles[x.pi].role] : ''}</small></div></td>
      <td>${gradeTag(G.list[i].nota)}${i === G.mvp ? '<small class="sub mvn-m">MVP</small>' : ''}</td>
      <td>${p.k}/${p.d}/${p.a}</td><td>${p.cs}<small class="sub">${f1(p.cs / m.mins)}/min</small></td><td>${(p.gold / 1000).toFixed(1)}k</td><td>${(p.dmg / 1000).toFixed(1)}k<small class="sub">${pct(p.dsh)}</small></td><td>${p.vis}${vis != null ? `<small class="sub">${vis} wards</small>` : ''}</td>
      <td>${L ? `<b style="color:${L.gd15 >= 150 ? 'var(--win)' : L.gd15 <= -150 ? 'var(--loss)' : 'var(--text)'}">${L.gd15 >= 0 ? '+' : '−'}${Math.abs(Math.round(L.gd15))}</b>` : '–'}</td>
      <td class="bld">${keystone}${items}</td></tr>
      ${cm.length ? `<tr class="cmt"><td colspan="9">${cm.map((q) => `<span class="cm ${q.k}">${q.k === 'good' ? '✔' : '✖'} ${esc(q.t)}</span>`).join('')}</td></tr>` : ''}`;
  };
  const head = (t) => `<thead><tr><th>${t}</th><th>Nota</th><th>K/D/A</th><th>CS</th><th>Oro</th><th>Daño</th><th>Visión</th><th>Oro @15</th><th>Runa y objetos</th></tr></thead>`;
  return `<table class="tbl dense mvt">${head('Tu equipo')}<tbody>${A.ours.map(row).join('')}</tbody>${head('Rival')}<tbody>${A.theirs.map(row).join('')}</tbody></table>`;
}

function objectives(A) {
  const m = A.m, count = (own, t) => A.mon.filter((e) => (e[1] === m.us) === own && e[2] === t).length;
  const tw = (own) => A.bld.filter((b) => b[2] === 'TOWER_BUILDING' && (b[1] !== m.us) === own).length;
  const row = (l, a, b) => `<div class="orow2"><span>${l}</span><b style="color:${a > b ? 'var(--win)' : 'var(--text)'}">${a}</b><i>vs</i><b style="color:${b > a ? 'var(--loss)' : 'var(--text)'}">${b}</b></div>`;
  return row('Dragones', count(true, 'DRAGON'), count(false, 'DRAGON')) + row('Barones', count(true, 'BARON_NASHOR'), count(false, 'BARON_NASHOR')) + row('Heraldos', count(true, 'RIFTHERALD'), count(false, 'RIFTHERALD')) + row('Larvas', count(true, 'HORDE'), count(false, 'HORDE')) + row('Torres', tw(true), tw(false));
}

// ---------- diagnóstico causal ----------
const DG_ICON = { throw: '⚠', fight_lost: '⚔', fight_unconverted: '⏱', death_cost: '☠', death_deep: '☠', death_caught: '☠', death_lane: '☠', death_streak: '↻', lane_lost: '▤', vision_prep: '◉' };
function diagnosisPanel(m) {
  const lab = (i) => { const x = m.members.find((q) => q.p === m.participants[i]); return `${champ(m.participants[i].championId).name}${x ? ' (' + pname(x.pi) + ')' : ''}`; };
  const D = diagnose(m, lab);
  if (!D.ok) return '';
  const top = D.findings.slice(0, 6);
  const c = D.conv, ds = D.deaths, nd = ds.length;
  const cnt = (t) => ds.filter((d) => d.tag === t).length;
  const bits = [];
  if (c.won) bits.push(`Peleas ganadas convertidas en objetivo o torre: <b>${c.conv}/${c.won}</b>`);
  if (c.lost) bits.push(`Peleas perdidas que el rival convirtió: <b>${c.lostGaveObj}/${c.lost}</b>`);
  if (nd) bits.push(`Vuestras muertes: <b>${nd}</b> (${cnt('fight')} en peleas, ${cnt('cost')} que costaron objetivo o torre, ${cnt('deep')} en jungla enemiga, ${cnt('caught')} cazados)`);
  const cards = top.length ? top.map((f) => `<div class="dg-c"><span class="dg-ic">${DG_ICON[f.kind] || '•'}</span><div><div class="dg-h"><b>${esc(f.title)}</b><small>${mmss(f.t)}</small>${watchBtn(m.id, f.t)}</div><p class="dg-e">${esc(f.evidence)}</p><p class="dg-a"><b>Qué hacer:</b> ${esc(f.action)}</p></div></div>`).join('') : '<div class="empty sm">No he encontrado problemas claros en esta partida con los datos disponibles.</div>';
  return `<section class="mv-sec"><h4>Diagnóstico · lo que más pesó (${top.length} de ${D.findings.length})</h4>${bits.length ? `<p class="hint dg-sum">${bits.join(' · ')}</p>` : ''}<div class="dg">${cards}</div><p class="hint">Los problemas están ordenados por impacto estimado. La timeline solo tiene un fotograma por minuto, así que no sé dónde estaban vuestros compañeros: las reglas son pautas, no certezas.</p></section>`;
}

// ---------- modal ----------
export function matchModal(id) {
  const m = S.matches.find((x) => x.id === id);
  if (!m) return '<div class="modal-card"><header><h3>Partida no encontrada</h3><button class="x" data-act="close-modal">×</button></header></div>';
  const A = analyze(m), V = verdict(A), st = getState(id), G = gradeMatch(m);
  const ph = (t, b, c = '') => `<section class="mv-sec ${c}"><h4>${t}</h4>${b}</section>`;
  const tiles = [
    ['Resultado', `<span class="${m.win ? 'up' : 'dn'}">${m.win ? 'Victoria' : 'Derrota'}</span>`], ['Duración', mmss(m.dur)], ['Cola', QUEUES[m.queue] || 'Partida'], ['Lado', m.us === 100 ? 'Azul' : 'Rojo'],
    ['Premade', m.n === 1 ? 'Jugó solo' : m.n + ' jugadores'], ['Parche', esc(m.version || '–')],
    ...(A.tl ? [['Mejor momento', `${sg(A.peak)} <small>min ${A.peakMin}</small>`], ['Peor momento', `${sg(A.trough)} <small>min ${A.troughMin}</small>`]] : []),
  ].map(([l, v]) => `<div class="tile"><small>${l}</small><b>${v}</b></div>`).join('');
  const mom = A.tl ? moments(A) : [];
  const timeline = mom.length ? `<div class="mom">${mom.map((q) => `<div class="mo ${q.kind}"><span class="mo-t">${mmss(q.t)}${watchBtn(id, q.t, '▶')}</span><div><b>${esc(q.text)}</b>${q.note ? `<p><img class="cc" src="${coachImg(q.kind === 'good' ? 'smug' : q.kind === 'bad' ? 'think' : 'talk')}" alt="">${esc(q.note)}</p>` : ''}</div></div>`).join('')}</div>` : '<div class="empty sm">Sin línea temporal para esta partida.</div>';
  const qs = reviewQuestions(m);
  // el análisis se reparte en pestañas: lo importante arriba (Resumen) y el detalle en su sitio
  const mmHtml = minimapHtml(m), wvHtml = wavesHtml(m);
  const tab = ['resumen', 'macro', 'jugadores', 'repaso'].includes(S.mvTab) || (S.mvTab === 'minimapa' && mmHtml) ? S.mvTab : 'resumen'; // la pestaña recordada solo vale si existe en esta partida
  const pane = (k, body) => `<div class="mv-pane" data-pane="${k}">${body}</div>`;
  const tabs = [['resumen', 'Resumen'], ['macro', 'Oleadas y objetivos'], ...(mmHtml ? [['minimapa', 'Minimapa']] : []), ['jugadores', 'Jugadores'], ['repaso', 'Repaso']];
  return `<div class="modal-card wide mv" data-tab="${tab}"><header><h3>Análisis de la partida · ${m.win ? 'Victoria' : 'Derrota'} ${ago(m.start)}</h3><button class="x" data-act="close-modal">×</button></header>
    <nav class="mv-tabs">${tabs.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-mvt="${k}">${l}</button>`).join('')}</nav>
    ${pane('resumen', `<div class="mv-top"><div class="mv-fig"><img src="${coachImg(V.mood)}" alt="Coach"></div><div class="bubble big">${V.text}</div></div>
    ${recForMatch(id) ? `<div class="rv-banner"><b>🎬 Tienes la grabación de esta partida.</b> Cada momento del análisis tiene un botón <span class="lnk">▶</span> que abre el vídeo justo ahí. ${watchBtn(id, 0, 'Ver desde el principio')}</div>` : ''}
    ${gradesBlock(A, G)}
    <div class="tiles mv-tiles">${tiles}</div>
    ${matchGoalsHtml(m)}
    ${reportHtml(m, (t) => watchBtn(m.id, t, '▶ vídeo'), 'head')}`)}
    ${pane('macro', `${wvHtml}
    ${A.tl ? ph('Curva de ventaja de oro', chart(A)) : ''}
    <div class="mv-grid">${ph('Cronología completa', timeline)}<div>${A.tl ? ph('Objetivos', objectives(A)) : ''}${A.tl ? ph('Mapa de muertes', deathMap(A)) : ''}</div></div>
    ${A.tl ? `<details class="dmore"><summary>Todos los problemas detectados (detalle técnico)</summary>${diagnosisPanel(m)}</details>` : ''}`)}
    ${mmHtml ? pane('minimapa', mmHtml) : ''}
    ${pane('jugadores', `${reportHtml(m, (t) => watchBtn(m.id, t, '▶ vídeo'), 'players')}
    ${ph('Jugadores y comentarios', playersTable(A, G))}`)}
    ${pane('repaso', `${qs.length ? ph('Preguntas para el repaso', `<ul class="mv-q">${qs.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>`) : ''}
    ${ph('Tus comentarios', `<textarea class="rv-note" data-rev-note="${id}" placeholder="Escribe aquí lo que has visto en esta partida…" rows="3">${esc(st.note || '')}</textarea><label class="rv-ck" style="margin-top:8px"><input type="checkbox" data-rev="done:${id}" ${st.done ? 'checked' : ''}> Marcar como revisada</label>`)}`)}
  </div>`;
}
export { ROLES, roleGlyph, pimg };
