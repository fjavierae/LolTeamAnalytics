// El coach: personaje con viñetas y 8 expresiones. Dock en la barra lateral + escenario en la pestaña Coach.
import { S, esc, pct, f1, champ, pname, ROLE_NAME, coachImg } from './core.js';
import { analyzeDraft, splitInsights } from './analytics.js';
import { loadGoals, addGoal, goalTitle, goalWho, newlyChanged } from './plan.js';

const $ = (s) => document.querySelector(s);
S.dock = S.dock || { view: null, i: 0, open: true };
S.stage = S.stage || { i: 0, added: {} };

// Estado de ánimo por defecto de cada pestaña
const VIEW_MOOD = { overview: 'talk', players: 'think', synergy: 'laugh', champions: 'talk', draft: 'think', duel: 'smug', loldle: 'laugh', team: 'talk', rec: 'talk', notes: 'think', patches: 'think', encyc: 'talk', learn: 'think', board: 'think', progress: 'think', meta: 'think', plan: 'talk', matches: 'think', macro: 'talk', coach: 'talk', settings: 'talk' };
const KIND_MOOD = { good: 'smug', warn: 'shock', tip: 'think', bad: 'angry' };

function greeting() {
  const h = new Date().getHours();
  return h < 6 ? '¡Qué horas de jugar!' : h < 14 ? '¡Buenos días!' : h < 21 ? '¡Buenas tardes!' : '¡Buenas noches!';
}

// ---------- consejos cortos por pestaña ----------
export function tipsFor(view) {
  const T = S.T, C = S.C, out = [];
  if (!T) return out;
  const add = (html, mood, go, label) => out.push({ html, mood, go, label });
  const P = S.profiles;
  switch (view) {
    case 'today':
    case 'overview':
      if (!S.greeted) add(`${greeting()} Soy tu coach. Te iré dando consejos según lo que mires. <b>Pulsa sobre mí</b> cuando quieras otro.`, 'laugh');
      T.insights.slice(0, 4).forEach((i) => add(`<b>${i.title}.</b> ${i.text}`, KIND_MOOD[i.kind] || 'talk'));
      add('Si quieres que te diga <b>qué mejorar primero</b>, pásate por mi pestaña.', 'talk', 'coach', 'Ir al Coach');
      break;
    case 'players': {
      const pl = T.players[S.player], p = P[S.player];
      if (pl.a.g) {
        const best = pl.champs.filter((c) => c.g >= 3).sort((a, b) => b.wr - a.wr)[0];
        if (best) add(`<b>${esc(p.gameName)}</b>: tu mejor campeón ahora mismo es <b>${esc(champ(best.id).name)}</b> (${pct(best.wr)} en ${best.g} partidas). Juégalo con confianza.`, 'smug');
        const worst = pl.champs.filter((c) => c.g >= 3).sort((a, b) => a.wr - b.wr)[0];
        if (worst && worst.wr < 0.45) add(`Ojo con <b>${esc(champ(worst.id).name)}</b>: ${pct(worst.wr)} en ${worst.g} partidas. O lo practicas en normales, o lo aparcas.`, 'shock');
        add(`Tu perfil sale en <b>${f1(pl.score, 0)}/100</b> frente a la referencia de ${ROLE_NAME[p.role]}. Mira el radar: lo más bajo es lo primero que trabajaría.`, 'think');
      }
      const L = C && C.lane && C.lane[S.player];
      if (L && L.n >= 5) add(`En línea llevas <b>${L.gd15 >= 0 ? '+' : '−'}${Math.abs(Math.round(L.gd15))}</b> de oro a los 15 min frente a tu rival directo.`, L.gd15 >= 0 ? 'smug' : 'angry');
      break;
    }
    case 'synergy': {
      const b = T.duoList.find((d) => d.g >= 4), w = [...T.duoList].reverse().find((d) => d.g >= 4);
      if (b) add(`Vuestro mejor dúo: <b>${esc(pname(b.i))}</b> + <b>${esc(pname(b.j))}</b>, ${pct(b.wr)} en ${b.g} partidas. Montad el draft alrededor de ellos.`, 'laugh');
      if (w && w !== b) add(`El que peor os sale: <b>${esc(pname(w.i))}</b> + <b>${esc(pname(w.j))}</b> (${pct(w.wr)}). Mirad qué campeones juegan cuando pierden.`, 'angry');
      if (T.bestCombos[0]) add(`Combo estrella: <b>${esc(champ(T.bestCombos[0].a.id).name)}</b> + <b>${esc(champ(T.bestCombos[0].b.id).name)}</b> (${pct(T.bestCombos[0].wr)} en ${T.bestCombos[0].g}).`, 'smug');
      break;
    }
    case 'champions': {
      const pi = P.findIndex((p) => p.role === S.role);
      const si = splitInsights(pi);
      if (si.ready[0]) add(`<b>${esc(champ(si.ready[0].id).name)}</b> te va muy bien en solitario (${pct(si.ready[0].ind.wr)}) y casi no lo has llevado a premade. Buen candidato para el próximo draft.`, 'talk');
      if (si.gap[0]) add(`Con <b>${esc(champ(si.gap[0].id).name)}</b> rindes mucho peor en equipo que solo. Hablad de cómo lo jugáis juntos.`, 'think');
      add('Fíjate en los avisos «Evitar» y «Pick de confianza»: son lo que más rápido se aprovecha.', 'talk');
      break;
    }
    case 'draft': {
      const a = analyzeDraft(S.draft.ours, S.draft.theirs);
      const five = S.party && S.party.length === 5;
      if (!a.filled) {
        add(five ? 'Antes de empezar, <b>elegid el equipo que queréis jugar</b> (engage, poke, protect…): los bans y los picks que os sugiera irán orientados a ese estilo.' : 'Pulsa un hueco de tu equipo y elige campeón en la rejilla del centro, como en el champ select. Lo demás está en los botones de cada jugador.', 'talk');
        add('En cada jugador tienes <b>Sugerir</b> (qué elegir, ordenado por colores y con voz), <b>Por qué</b> (cómo encaja con tu equipo y contra el rival) y <b>Ficha</b> (habilidades, consejos y build).', 'think');
        add('Los colores de la rejilla: el <b>borde</b> es tu comodidad (tu tier list y tus partidas) y el triángulo <b>▲ verde / ▼ rojo</b> es cómo va contra su composición.', 'talk');
        add('¿Quieres probarlo sin estar en partida? En <b>Ajustes → Probador</b> puedes simular un champ select completo.', 'smug', 'settings', 'Ir a Ajustes');
        break;
      }
      add(`Con este draft calculo un <b>${pct(a.est)}</b> de victoria (confianza ${a.confidence.toLowerCase()}).`, a.est >= 0.58 ? 'smug' : a.est <= 0.45 ? 'cry' : 'think');
      a.warnings.slice(0, 2).forEach(([k, t]) => add(t, KIND_MOOD[k] || 'think'));
      add('Si el rival cambia de estilo te saldrá un aviso para <b>adaptar el plan</b>. El botón <b>Coach</b> abre el análisis completo, con el plan, los bans y las líneas.', 'talk');
      add('Dile al coach con qué campeones te sientes cómodo en <b>Equipo</b> (tier list): pesa en todas las sugerencias.', 'laugh', 'team', 'Ir a Equipo');
      break;
    }
    case 'loldle':
      add('El <b>reto de hoy</b> es el mismo para los cinco: resolved y pegad el resultado en Discord. No lleva nombres, así que no destripa.', 'smug');
      add('En <b>Libre</b> puedes jugar todos los que quieras sin tocar tu racha.', 'talk');
      break;
    case 'duel':
      add('En el duelo el coach también te ayuda: <b>Pista del coach</b> te sugiere bans y picks. Puedes marcar un <b>estilo inicial</b> opcional para orientar los bans; la IA tiene el suyo escondido hasta el final.', 'smug');
      add('Los dos os vais adaptando a lo que sale. Al terminar ves qué estilo montó cada equipo y cuál tenía ventaja según la matriz del juego.', 'think');
      break;
    case 'team':
      add('Aquí dices <b>con qué campeones te sientes cómodo</b>: tu tier list (S, A, B, C y «quiero probar»). Si no sabes por dónde empezar, <b>Rellenar con sus partidas</b>.', 'talk');
      add('Marca también en qué otras líneas puedes <b>flexear</b> cada campeón: abre más opciones de cambio de línea en el draft.', 'think');
      add('Abajo te recomiendo <b>cómo ampliar tu champion pool</b> en tu posición: lo que te falta cubrir y qué probar.', 'smug');
      break;
    case 'rec':
      add('La grabación va <b>automática</b>. Si no se oye tu voz, elige tu micrófono aquí y pulsa <b>Probar micrófono</b>.', 'talk');
      add('Dentro de cada grabación tienes los momentos clave sobre la línea de tiempo. Desde el <b>análisis de una partida</b> también puedes saltar al vídeo con el botón ▶.', 'think');
      add('Para no grabar una partida concreta, desmarca <b>Grabar esta partida</b> en la pantalla de Draft.', 'talk');
      break;
    case 'notes':
      add('El cuaderno junta todas tus notas: las libres, las de objetivos, las de partidas y las de grabaciones. Usa los botones rápidos («Salió bien», «Probar la próxima»).', 'talk');
      break;
    case 'patches':
      add('Aquí tienes los <b>parches oficiales</b> ya leídos: qué campeones suben y bajan. Mira sobre todo los que juegas tú.', 'think');
      add('En la ficha de cada campeón (Campeones) verás su historial de cambios y su build en partidas profesionales.', 'talk');
      break;
    case 'encyc':
      add('La enciclopedia es tu <b>biblia</b>: habilidades, consejos, runas, objetos y datos pro de cada campeón. Pulsa una carta.', 'talk');
      add('En la ficha tienes los matchups de alto elo; pulsa «Consejos» en un rival para ver cómo jugar ese cruce.', 'think');
      break;
    case 'learn':
      add('Aquí se estudian las <b>composiciones</b>: engage, poke, protect, pick, dive, split… cuándo ganan y cuándo pierden. Son los mismos planes que usa el draft.', 'think');
      break;
    case 'board':
      add('Dibuja jugadas y comprueba la visión. Arriba puedes <b>repasar una partida</b> minuto a minuto.', 'think');
      break;
    case 'settings':
      add('¿Algo no va? En <b>Probador</b> puedes simular un champ select y probar la voz del coach; en <b>Grabaciones</b>, el micrófono.', 'talk');
      add('Las Development Keys caducan cada 24 horas: si la app avisa de clave inválida, regenérala en el portal de Riot.', 'think');
      break;
    case 'meta':
      if (S.M) {
        add('En competición se llevan unas composiciones concretas. Mira abajo cómo os va a vosotros jugándolas y contra ellas.', 'think');
        add('Recuerda: el meta pro no es el de Solo Q. Úsalo como guía de ideas, no como lista de picks obligatorios.', 'talk');
      }
      break;
    case 'progress': {
      add('Aquí ves cómo evolucionas. Fíjate en la comparativa de 30 días: ¿suben o bajan tus números clave?', 'think');
      add('Mira el <b>mapa de muertes</b>: si mueres sobre todo en la mitad rival, el problema suele ser la visión y cuándo te adelantas.', 'talk');
      break;
    }
    case 'group':
      add('Si ves tilt (peor rendimiento tras 2 derrotas), la mejor mejora es gratis: <b>para tras la segunda derrota</b>.', 'angry');
      add('Mira cuándo ganáis más: día y franja horaria. A veces el problema no es el draft, es cuándo jugáis.', 'laugh');
      break;
    case 'plan': {
      const g = loadGoals();
      add('Arriba tienes <b>los objetivos de tu próxima partida</b>: solo uno o dos, y al acabar se marcan solos con ✔ o ✘. Cuando cumplas uno 4 de cada 5 veces, pasa al siguiente.', 'hype');
      add(g.length ? `Tienes ${g.length} objetivo${g.length === 1 ? '' : 's'} en el plan. Cuando juegues unas partidas, pulsa <b>Revisar con el coach</b>.` : 'Un buen plan tiene pocos objetivos y medibles: dos o tres como mucho.', 'talk');
      break;
    }
    case 'decide':
      add('Elige primero y mira después. Lo que aprendes está en la diferencia entre lo que harías y lo que hiciste.', 'think');
      break;
    case 'basics':
      add('Ve en orden: cada etapa se apoya en la anterior. Mira el vídeo y pruébalo en la siguiente partida.', 'talk');
      add('Una lección al día basta. Lo que aciertes volverá en tu repaso para que no se olvide.', 'think');
      break;
    case 'matches':
      add('Abre una partida para ver los 10 jugadores. Busca las que pierdes siempre igual: ahí está tu patrón.', 'think');
      break;
    case 'macro': {
      const f = T.obj.first.firstDragon;
      if (f.yes >= 5 && f.no >= 5) add(`Con el primer dragón ganáis <b>${pct(f.wrYes)}</b> y sin él <b>${pct(f.wrNo)}</b>. Preparad bien esa prioridad.`, f.wrYes - f.wrNo > 0.15 ? 'shock' : 'talk');
      break;
    }
    default:
      add('¿Necesitas algo? Cada pestaña tiene su consejo.', 'talk');
  }
  if (!out.length) add('Aún tengo pocos datos de esta sección. Juega algunas partidas más y te doy más detalle.', 'think');
  return out;
}

const queue = () => (S.say && S.say.length ? S.say : tipsFor(S.view));
const moodOf = (item) => (item && item.mood) || VIEW_MOOD[S.view] || 'talk';

// ---------- dock (barra lateral) ----------
let lastDockHtml = '';
const quiet = () => { try { return localStorage.getItem('lta_dock_quiet') === '1'; } catch { return false; } };
export function renderDock() {
  const el = $('#dock');
  if (!el) return;
  if (S.dockHidden) { el.innerHTML = ''; lastDockHtml = ''; el.classList.add('off'); return; }
  el.classList.remove('off');
  if (S.dock.view !== S.view) { S.dock.view = S.view; S.dock.i = 0; S.dock.more = false; S.dock.open = !quiet() && !(S.view === 'duel' && S.duel && S.duel.mode === 'draft'); if (!(S.say && S.say.keep)) S.say = null; }
  const q = queue();
  const idx = Math.min(S.dock.i, Math.max(0, q.length - 1));
  const cur = q[idx];
  // en Inicio, Coach y Mi plan ya habla en grande dentro de la pantalla: la franja solo repite si hay algo nuevo que decir
  const open = S.dock.open && q.length && (S.say || (S.view !== 'coach' && S.view !== 'plan' && S.view !== 'today'));
  const mood = cur && open ? moodOf(cur) : VIEW_MOOD[S.view] || 'talk';
  const body = open
    ? `<div class="dk-text${S.dock.more ? ' more' : ''}" data-dock="more" title="Pulsa para ver el mensaje entero" aria-live="polite">${cur.html}</div>
      <div class="dk-acts">${cur.go ? `<button class="bb" data-view="${cur.go}">${cur.label || 'Verlo'}</button>` : ''}${q.length > 1 ? `<button class="bb" data-dock="next">Otro ▸ <small>${idx + 1}/${q.length}</small></button>` : ''}<button class="bb" data-dock="quiet" title="El entrenador solo habla si le pulsas">${quiet() ? 'Volver a hablar solo' : 'No molestar'}</button><button class="bb x2" data-dock="close" title="Callar" aria-label="Callar">×</button></div>`
    : `<button class="dk-hint" data-dock="toggle">${quiet() ? 'Coach en silencio' : 'Tu coach'} · pulsa para hablar</button>`;
  const html = `<img class="dk-img" src="${coachImg(mood)}" alt="Coach" data-dock="toggle" title="Habla con tu coach">${body}`;
  // Si no ha cambiado nada no se toca el DOM: reconstruirlo mientras se pulsa (las pantallas se repintan al sincronizar) hacía que se perdiera el clic en «Otro» y «×»
  if (html === lastDockHtml && el.firstChild) return;
  lastDockHtml = html; el.innerHTML = html;
  const img = el.querySelector('.dk-img');
  if (img && open) { img.classList.remove('talk'); void img.offsetWidth; img.classList.add('talk'); }
  if (open && (S.view === 'overview' || S.view === 'today')) S.greeted = true;
}
export function say(items, keep) { S.say = items; S.say.keep = !!keep; S.dock.i = 0; S.dock.open = true; renderDock(); }

let clicks = [];
export function dockAction(a) {
  const q = queue();
  if (a === 'toggle') {
    const now = Date.now();
    clicks = clicks.filter((t) => now - t < 2500); clicks.push(now);
    if (clicks.length >= 5) {
      clicks = [];
      say([{ html: '¡Eh, eh! ¡Para ya, que me despeinas!', mood: 'angry' }, { html: 'Es broma… dale todo lo que quieras, aquí estoy para eso.', mood: 'laugh' }]);
      return;
    }
    S.dock.open = !S.dock.open;
    if (S.dock.open) { if (S.say) S.say = null; S.dock.i = (S.dock.i + 1) % Math.max(1, tipsFor(S.view).length); }
  } else if (a === 'more') S.dock.more = !S.dock.more;
  else if (a === 'close') S.dock.open = false;
  else if (a === 'quiet') { try { localStorage.setItem('lta_dock_quiet', quiet() ? '0' : '1'); } catch { /* sin almacenamiento */ } S.dock.open = false; }
  else if (a === 'next') { S.dock.i = (S.dock.i + 1) % Math.max(1, q.length); S.dock.open = true; S.dock.more = false; }
  renderDock();
}

// El coach reacciona cuando un objetivo del plan se ha cumplido (o no)
export function celebrate() {
  const ch = newlyChanged();
  if (!ch.length) return;
  const items = [];
  ch.forEach(({ goal, status }) => {
    if (status === 'done') items.push({ html: `¡¡LO HAS CONSEGUIDO!! <b>${goalTitle(goal)}</b> (${esc(goalWho(goal))}) cumplido. ¡Eso es lo que quería ver!`, mood: 'hype', go: 'plan', label: 'Ver mi plan' });
    else items.push({ html: `Uf… <b>${goalTitle(goal)}</b> (${esc(goalWho(goal))}) no ha salido en el plazo. Ánimo: revisamos qué falló y lo reintentamos.`, mood: 'cry', go: 'plan', label: 'Ver mi plan' });
  });
  say(items, true);
}

// ---------- escenario de la pestaña Coach ----------
function diagMood(d) {
  if (d.kind === 'good') return 'smug';
  if (d.area === 'Cierre de partidas') return d.sev >= 3 ? 'cry' : 'think';
  if (d.area === 'Fase de líneas') return 'shock';
  if (d.area === 'Muertes' || d.area === 'Peleas') return 'angry';
  if (d.area === 'Objetivos') return 'think';
  return 'talk';
}
export function stageScript() {
  const C = S.C;
  if (!C || !C.ready) return [];
  const bad = C.diagnosis.filter((d) => d.kind === 'bad').slice(0, 6), good = C.diagnosis.filter((d) => d.kind === 'good').slice(0, 3);
  const out = [{ tag: 'Hola', mood: bad.length ? 'laugh' : 'hype', html: bad.length
    ? `${greeting()} He repasado <b>${C.n} partidas</b> vuestras minuto a minuto. Te cuento lo que he visto y lo trabajamos, ¿vale?`
    : `${greeting()} He repasado <b>${C.n} partidas</b> y… ¡no veo problemas graves! Os cuento lo bueno.` }];
  bad.forEach((d, i) => out.push({ tag: `A mejorar ${i + 1}/${bad.length}`, kind: 'bad', mood: diagMood(d), html: `<b>${d.title}</b><br>${d.text || ''}${d.advice ? `<span class="adv2"><b>Mi consejo:</b> ${d.advice}</span>` : ''}`, goal: d.goal }));
  if (good.length) out.push({ tag: 'Lo bueno', kind: 'good', mood: good.length >= 2 ? 'hype' : 'smug', html: 'Y no todo es malo, ¡mira lo que hacéis bien!<br>' + good.map((d) => `<span class="ok2">✔ <b>${d.title}</b></span>`).join('') });
  out.push({ tag: 'Siguiente paso', mood: 'talk', html: 'Con esto ya tienes por dónde empezar. <b>Añade a tu plan</b> los objetivos que te propongo, juega unas partidas y yo los reviso con tus datos. ¡Tú puedes!', go: 'plan' });
  return out;
}

export function stageHTML() {
  const sc = stageScript();
  if (!sc.length) return '';
  const i = Math.min(S.stage.i, sc.length - 1), cur = sc[i];
  const added = cur.goal && S.stage.added[i];
  const dots = sc.map((s, k) => `<button class="sd ${k === i ? 'on' : ''} ${s.kind || ''}" data-stage="go:${k}" title="${esc(s.tag)}"></button>`).join('');
  return `<section class="stage"><div class="st-fig"><img src="${coachImg(cur.mood)}" alt="Tu coach"></div>
    <div class="st-main"><div class="st-top"><span class="st-tag ${cur.kind || ''}">${esc(cur.tag)}</span><span class="sds">${dots}</span></div>
      <div class="bubble big" key="${i}">${cur.html}</div>
      <div class="st-actions">
        <button class="btn" data-stage="prev" ${i === 0 ? 'disabled' : ''}>◂ Anterior</button>
        ${cur.goal ? (added ? '<span class="chip2 good">✔ Añadido a tu plan</span>' : '<button class="btn primary" data-stage="add">Añadir a mi plan</button>') : ''}
        ${cur.go ? '<button class="btn primary" data-view="plan">Ir a mi plan</button>' : ''}
        <button class="btn" data-stage="next" ${i === sc.length - 1 ? 'disabled' : ''}>Siguiente ▸</button></div></div></section>`;
}

export function stageAction(a) {
  const sc = stageScript();
  if (a === 'next') S.stage.i = Math.min(sc.length - 1, S.stage.i + 1);
  else if (a === 'prev') S.stage.i = Math.max(0, S.stage.i - 1);
  else if (a.startsWith('go:')) S.stage.i = +a.slice(3);
  else if (a === 'add') {
    const cur = sc[S.stage.i];
    if (cur && cur.goal) {
      const r = addGoal(cur.goal);
      S.stage.added[S.stage.i] = true;
      say([{ html: r === 'dup' ? 'Ese objetivo ya estaba en tu plan.' : `¡Hecho! He añadido <b>${goalTitle(r)}</b> (${esc(goalWho(r))}) a tu plan. Lo revisaré con tus próximas partidas.`, mood: r === 'dup' ? 'think' : 'hype', go: 'plan', label: 'Ver mi plan' }]);
    }
  }
  if (S.render) S.render(true);
}
