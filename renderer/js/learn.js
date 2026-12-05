// Aprender: teoría de composiciones. Es conocimiento general redactado (no datos del parche): los ejemplos son clásicos
// y pueden no estar en el meta actual. Lo que dicen los datos propios o pro se enlaza aparte.
import { S, esc, champ, cimg } from './core.js';
import { archetype, ARCH } from './meta.js';
import { examplesHtml } from './learnex.js';
import { compIcon } from './compicons.js';

export const LESSONS = [
  { id: 'engage', name: 'Engage / Teamfight', idea: 'Dos o más iniciadores con control en área que fuerzan una pelea 5v5 en el momento y lugar que eligen.',
    win: 'Atrapar a varios enemigos a la vez con las ultimates cargadas y pelear junto a un objetivo (dragón, barón, torre).',
    play: ['Early: jugad seguro y llegad a vuestros picos (niveles 6 y primeros objetos) sin regalar torres.', 'Mid: agrupad y forzad peleas por visión y objetivos; el engage lo decide una persona con la información del equipo.', 'Late: no peleéis sin ultis; esperad a que el rival se descoloque o falle un flanco.'],
    strong: ['Peleas cuerpo a cuerpo y en espacios estrechos (jungla, pasillos, torres).', 'Obligan al rival a reaccionar a vuestro ritmo.'],
    weak: ['Kite y disengage (enchanters, campeones de rango largo y movilidad).', 'Si el engage falla o se paga, no hay plan B.', 'Poke constante antes de pelear: llegáis sin vida.'],
    signals: ['Dos o más tanques o luchadores con CC en área', 'Un soporte engage o un jungla con iniciación fiable', 'Daño mixto de los carries tras el frontline'],
    against: 'Desgastadlos antes de pelear (poke, waveclear), no peleéis en espacios cerrados, guardad el CC de reacción para el campeón que inicia y mantened a los carries lejos del primer contacto.',
    ex: ['Malphite', 'Leona', 'Amumu', 'Sejuani', 'Nautilus', 'Alistar', 'Ornn', 'Rell'] },
  { id: 'poke', name: 'Poke / Asedio', idea: 'Desgastar con habilidades de largo alcance hasta que el rival no pueda defender torres u objetivos, evitando la pelea larga.',
    win: 'Ir quitando vida y estructuras sin pelear; cerrar el mapa y la partida antes de que el rival escale o encuentre un engage.',
    play: ['Early: forzad ventaja de línea con alcance y empujad oleadas para abrir asedio.', 'Mid: asediad torres y objetivos desde la distancia; no aceptéis peleas largas.', 'Late: si no cerráis, necesitáis un engage barato o un cierre claro; sin él, el rival os alcanza.'],
    strong: ['Asedio de torres y objetivos.', 'Contra composiciones lentas, sin sustain ni engage.'],
    weak: ['Engage y dive: os alcanzan y no tenéis defensa.', 'Sustain: recuperan lo que les quitáis.', 'Pierden fuerza si el juego se alarga y el rival escala.'],
    signals: ['Magos y tiradores de largo alcance', 'Waveclear fuerte para controlar el empuje', 'Un peel mínimo (CC, escudo) para sobrevivir al primer contacto'],
    against: 'Engage rápido o flanqueos: pelead o forzad objetivos antes de que os desgasten; comprad sustain y visión para no ceder el campo; la distancia es su ventaja, así que obligadles a pelear a corta distancia.',
    ex: ['Ziggs', 'Xerath', "Vel'Koz", 'Jayce', 'Varus', 'Caitlyn', 'Lux', 'Zoe'] },
  { id: 'protect', name: 'Proteger al carry', idea: 'Uno o dos carries de daño sostenido (casi siempre un tirador) protegidos por soportes enchanter y frontline que los mantienen vivos.',
    win: 'Mantener vivo al carry para que dispare sin parar durante la pelea; el daño llega por el tiempo que dura vivo.',
    play: ['Early: sobrevivid y no regaléis oro; el carry necesita farmear y llegar a sus objetos.', 'Mid: agrupad alrededor del carry y peleadlo cerca de objetivos que podáis tomar con seguridad.', 'Late: peleas largas con el carry vivo, sin ser vosotros los que entran.'],
    strong: ['Peleas largas y de 5v5 agrupado.', 'Contra pick y dive: el peel anula al asesino.'],
    weak: ['Poke largo antes de la pelea.', 'Engage con CC de cadena que evita el peel.', 'Si el carry muere pronto, no hay daño de reserva.', 'Split push: no se dividen bien.'],
    signals: ['Un tirador con buen escalado', 'Un enchanter (escudos, curas, aumentos de velocidad)', 'Frontline que absorba y bloquee el acceso'],
    against: 'Presionad pronto, antes de que el carry escale; pegad al carry con asesinos o CC de cadena cuando se separe de su peel; el poke desgasta el escudo y la cura.',
    ex: ['Lulu', 'Janna', 'Karma', 'Soraka', 'Nami', 'Braum', 'Jinx', "Kog'Maw", 'Aphelios'] },
  { id: 'pick', name: 'Pick / Cazadores', idea: 'Aislar y matar a un enemigo antes de la pelea con CC de pelea y burst, para entrar en el combate con ventaja numérica.',
    win: 'Convertir una muerte aislada en un objetivo (dragón, barón, torre) mientras el rival no puede defender.',
    play: ['Early: controlad la visión y las rutas del jungla.', 'Mid: rotad por zonas oscuras (arbustos, río) buscando al que se descuida.', 'Late: una sola muerte del carry decide la pelea: guardad el CC para ese momento.'],
    strong: ['Contra jugadores que se separan sin visión.', 'Contra composiciones que dependen de un solo carry.'],
    weak: ['Equipos que juegan agrupados con visión.', 'Peel y escudos que cancelan el burst.', 'Fallar el pick os deja en desventaja numérica.'],
    signals: ['CC de largo alcance y fiable (ganchos, lazos, hechizos de aturdimiento)', 'Asesinos o magos de burst', 'Un jungla con presencia en el mapa'],
    against: 'Jugad agrupados, comprad control wards y no os separéis solos; llevad peel (escudos, CC de reacción) para el carry; no deis ventaja numérica con muertes sueltas.',
    ex: ['Thresh', 'Blitzcrank', 'Pyke', 'Morgana', 'Ahri', 'Zed', 'Talon', 'Rengar'] },
  { id: 'dive', name: 'Dive', idea: 'Entrar sobre los carries enemigos saltando por encima del frontline, con movilidad y CC, ignorando la línea frontal.',
    win: 'Matar a los carries antes de que el frontline decida la pelea.',
    play: ['Early: ganad ventaja de línea para poder pelear bajo torre rival.', 'Mid: peleas cortas y decisivas; el dive coordinado supera a la reacción individual.', 'Late: entrad todos a la vez; un dive a medias se castiga.'],
    strong: ['Contra carries de bajo alcance de reacción (magos, tiradores sin movilidad).', 'Contra composiciones sin peel.'],
    weak: ['Peel y disengage (escudos, empujes, CC).', 'Torres y control de zona.', 'Un frontline que castiga la entrada.'],
    signals: ['Campeones con salto o carga y CC', 'Asesinos o luchadores móviles', 'Uno o dos soportes de entrada'],
    against: 'Mantened a los carries detrás de un buen peel y bajo torre; tened CC de reacción y no os separéis; castigad al primero que entre sin su equipo.',
    ex: ['Camille', 'Jarvan IV', 'Vi', 'Zac', 'Hecarim', 'Diana', 'Akali', "Kha'Zix"] },
  { id: 'split', name: 'Split push', idea: 'Un campeón fuerte en duelo empuja una línea lejos del grupo, obligando a responder mientras el resto defiende o toma otro objetivo.',
    win: 'Generar presión que el rival no pueda cubrir con menos jugadores (1-3-1, 4-1).',
    play: ['Early: jugad seguro para no dar adelantos al rival; el split necesita nivel y objetos.', 'Mid: empujad un lado mientras el grupo protege el otro o mantiene el objetivo.', 'Late: el teleport o la movilidad decide si el grupo puede defender y empujar a la vez.'],
    strong: ['Contra comps lentas sin engage rápido.', 'Cuando el rival no tiene una respuesta fiable al empuje.'],
    weak: ['Pick: se les caza solos.', 'Engage del 4v4 mientras el split está fuera.', 'Equipos con teleport y waveclear que responden rápido.'],
    signals: ['Un luchador de duelo fuerte con movilidad o teleport', 'Un equipo que aguante 4v5 un rato', 'Waveclear para no perder la línea'],
    against: 'No os dividáis a ciegas: tened waveclear y una respuesta (teleport, movilidad); castigad el split cuando el grupo del rival no tiene a su carry; presionad el otro lado.',
    ex: ['Fiora', 'Tryndamere', 'Jax', 'Camille', 'Nasus', 'Yorick', 'Shen'] },
  { id: 'scale', name: 'Escalado / Front-to-back', idea: 'Aguantar el early y el mid para llegar a una fase tardía donde uno o dos carries dominan la pelea desde atrás.',
    win: 'Sobrevivir sin dar ventaja y pelear cuando los carries tengan sus objetos.',
    play: ['Early: evitad perder objetivos importantes y farmead.', 'Mid: no forcéis peleas sin necesidad; aprovechad cada objetivo que podáis tomar con seguridad.', 'Late: pelea ordenada: el frontline absorbe, los carries atacan desde atrás.'],
    strong: ['Peleas largas y ordenadas.', 'Contra composiciones que pierden fuerza con el tiempo.'],
    weak: ['Snowball y tempo: os matan antes de escalar.', 'Dive y pick sobre los carries.', 'Perder el early y no tener herramientas de remontada.'],
    signals: ['Carries con escalado fuerte', 'Frontline aguantador', 'Waveclear para no perder torres sin pelear'],
    against: 'No les deis tiempo: presionad con ventaja temprana, tomad objetivos y cerrad antes de que lleguen a sus objetos.',
    ex: ['Kayle', 'Vayne', "Kog'Maw", 'Veigar', 'Senna', 'Nasus', 'Cassiopeia'] },
  { id: 'wombo', name: 'Wombo combo', idea: 'Combinar ultimates en área que se potencian entre sí para ganar una pelea de un solo golpe.',
    win: 'Lanzar varias ultis a la vez sobre un grupo atrapado y decidir la pelea en segundos.',
    play: ['Early: llegad con vuestro pico intacto.', 'Mid: peleas de timing coordinado (todas las ultis a la vez).', 'Late: una sola pelea mal coordinada puede perderlo todo.'],
    strong: ['Peleas en espacios cerrados con enemigos agrupados.', 'Contra equipos con pocos disengages.'],
    weak: ['Dependen de la coordinación (difícil en solo).', 'Si la primera ult falla, se pierde la ventaja.', 'Rivales que se separan o usan disengage.'],
    signals: ['Dos o más ultimates en área que encajan (CC + daño)', 'Un campeón que inicia con seguridad', 'Comunicación fluida'],
    against: 'No os agrupéis sin necesidad; usad disengage; castigad al que inicia primero; guardad hechizos de escape para después de la entrada.',
    ex: ['Orianna', 'Malphite', 'Kennen', 'Miss Fortune', 'Amumu', 'Sejuani'] },
  { id: 'sustain', name: 'Sustain / Desgaste', idea: 'Recuperar vida y mantener la presión con curas, escudos y robo de vida para ganar el desgaste y el poke.',
    win: 'Ganar las peleas largas recuperando más de lo que recibís, y desgastar al rival sin gastar recursos.',
    play: ['Early: aguantad el poke con curación y escudo.', 'Mid: forzad peleas largas y objetivos donde el sustain pese.', 'Late: sin burst rival que lo mate de golpe.'],
    strong: ['Contra poke y atrición.', 'En peleas largas sin burst.'],
    weak: ['Heridas graves (anti-curación) y daño porcentual.', 'Burst y pick que ignoran el sustain.', 'Falta de daño para cerrar.'],
    signals: ['Campeones con curas, escudos o robo de vida', 'Un soporte que sostenga', 'Items con vampirismo o anti-poke'],
    against: 'Anti-curación temprana y burst; presionad con CC y daño explosivo; no entréis en peleas largas si el sustain tiene ventaja.',
    ex: ['Soraka', 'Aatrox', 'Warwick', 'Swain', 'Vladimir', 'Sylas'] },
];

// Regla general de enfrentamientos (no es una ley): quién suele ganar a quién
export const MATRIX = {
  engage: { gana: ['poke', 'scale'], pierde: ['protect', 'sustain'] },
  poke: { gana: ['scale', 'wombo'], pierde: ['engage', 'dive', 'pick'] },
  protect: { gana: ['pick', 'dive', 'engage'], pierde: ['poke', 'split'] },
  pick: { gana: ['poke', 'scale'], pierde: ['protect', 'engage'] },
  dive: { gana: ['poke', 'scale'], pierde: ['protect', 'sustain'] },
  split: { gana: ['scale', 'protect'], pierde: ['pick', 'engage'] },
  scale: { gana: ['sustain'], pierde: ['engage', 'pick', 'dive', 'poke'] },
  wombo: { gana: ['engage', 'sustain'], pierde: ['poke', 'pick'] },
  sustain: { gana: ['poke', 'engage', 'dive'], pierde: ['pick', 'wombo'] },
};

export const GLOSSARY = [
  ['Engage', 'Iniciar una pelea con control sobre varios enemigos.'], ['Disengage', 'Romper o evitar la pelea (empujes, ralentizaciones, escudos que cancelan la entrada).'],
  ['Peel', 'Proteger a un aliado de los enemigos que lo atacan.'], ['Kite', 'Atacar mientras te alejas; vence a los campeones de corto alcance.'],
  ['Waveclear', 'Capacidad de eliminar oleadas de súbditos rápido.'], ['Power spike', 'Momento en que un campeón se vuelve mucho más fuerte (nivel 6, un objeto clave).'],
  ['Front-to-back', 'Pelear con el frontline delante y los carries atacando desde atrás.'], ['Flex pick', 'Campeón que se puede jugar en varias posiciones; esconde información en el draft.'],
  ['Tempo', 'Ritmo: quién fuerza las acciones del mapa y quién reacciona.'], ['Snowball', 'Convertir una pequeña ventaja en una grande acumulando oro y presión.'],
  ['Win condition', 'La forma concreta en que una composición ganará la partida.'], ['Wombo combo', 'Ultimates en área combinadas para decidir una pelea de un golpe.'],
];

const L = (id) => LESSONS.find((x) => x.id === id);
const FACE = { engage: 'Leona', poke: 'Xerath', protect: 'Lulu', pick: 'Thresh', dive: 'Vi', split: 'Fiora', scale: 'Jinx', wombo: 'Orianna', sustain: 'Soraka' };
const byName = (n) => Object.values(S.champs || {}).find((c) => c.name === n);
const ddId = (n) => (byName(n) || {}).id || n.replace(/[^A-Za-z]/g, '');
const splash = (n) => `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${ddId(n)}_0.jpg`;
const icon = (n) => `https://ddragon.leagueoflegends.com/cdn/${S.ver}/img/champion/${ddId(n)}.png`;

// Clasifica el draft actual con la función de arquetipos del meta pro
function labPanel() {
  const d = S.draft;
  const ids = (d && d.ours ? d.ours : []).filter(Boolean), foes = (d && d.theirs ? d.theirs : []).filter(Boolean);
  if (ids.length < 3 && foes.length < 3) return '';
  const a = ids.length >= 3 ? archetype(ids) : null, b = foes.length >= 3 ? archetype(foes) : null;
  const line = (t, k, ids2) => k ? `<div class="lr-row"><b>${t}</b><span>${compIcon(k)} ${esc(ARCH[k].name)}</span><div class="chs">${ids2.map((i) => cimg(i, 'xs')).join('')}</div><small>${esc(ARCH[k].desc)}</small></div>` : '';
  return `<section class="panel"><header><h3>Tu draft actual</h3><span>Clasificación del meta pro, no un veredicto</span></header>${line('Vosotros', a, ids)}${line('Rival', b, foes)}<p class="hint">La clasificación automática usa 5 arquetipos simples. Las lecciones de abajo tienen más matices.</p></section>`;
}

export function learnView() {
  S.learn = S.learn || { id: LESSONS[0].id };
  const les = L(S.learn.id) || LESSONS[0], m = MATRIX[les.id];
  const tabs = `<nav class="sc-tabs">${LESSONS.map((x) => `<button class="${x.id === les.id ? 'on' : ''}" data-learn="${x.id}">${compIcon(x.id)}${esc(x.name)}</button>`).join('')}</nav>`;
  const list = (arr, c = '') => `<ul class="ln-ul ${c}">${arr.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  const sec = (t, body, c = '') => `<div class="sc-b"><h3 class="sc-h ${c}">${t}</h3>${body}</div>`;
  const phase = (t) => { const k = t.indexOf(':'); return k > 0 && k < 14 ? [t.slice(0, k), t.slice(k + 1).trim().replace(/^./, (c) => c.toUpperCase())] : ['', t]; };
  const emblems = (ids, c) => `<div class="sc-emb ${c}">${ids.map((id) => `<button data-learn="${id}">${compIcon(id)}<span>${esc(L(id).name)}</span></button>`).join('')}</div>`;
  const detail = `<div class="sc-hero" style="background-image:linear-gradient(90deg,#010a13 14%,rgba(1,10,19,.6) 46%,rgba(1,10,19,.05)),linear-gradient(0deg,#010a13 1%,transparent 55%),url(${splash(FACE[les.id])})">${tabs}<div class="sc-title">${compIcon(les.id)}<h1>${esc(les.name)}</h1></div><p>${esc(les.idea)}</p><p class="sc-win"><b>Cómo gana:</b> ${esc(les.win)}</p></div>
    ${sec('Cómo se juega', `<div class="sc-line">${les.play.map((t) => { const [h, x] = phase(t); return `<div><i></i><h4>${esc(h)}</h4><p>${esc(x)}</p></div>`; }).join('')}</div>`)}
    <div class="sc-cols">${sec('Fortalezas', list(les.strong, 'good'), 'blue')}${sec('Debilidades', list(les.weak, 'bad'), 'red')}</div>
    <div class="sc-cols three">${sec('Gana por regla general a', emblems(m.gana, 'good'))}${sec('Pierde por regla general contra', emblems(m.pierde, 'bad'))}${sec('Si la tienes enfrente', `<p>${esc(les.against)}</p>`)}</div>
    <div class="sc-cols">${sec('Señales en el draft', list(les.signals))}${sec('Campeones clásicos', `<div class="sc-champs">${les.ex.map((n) => `<figure><img src="${icon(n)}" alt=""><figcaption>${esc(n)}</figcaption></figure>`).join('')}</div>`)}</div>
    <p class="hint">Es teoría general: los ejemplos son clásicos y pueden no estar en el meta de este parche, y «gana a» es una tendencia, no una ley. En 900 partidas pro, el enfrentamiento arquetipo-contra-arquetipo no mejoró la predicción del resultado; importan más la ejecución, la ventaja y el draft concreto.</p>`;
  const gl = `<section class="panel"><header><h3>Glosario</h3><span>Términos que se usan arriba</span></header><div class="gl-g">${GLOSSARY.map(([k, v]) => `<div><b>${esc(k)}</b><p>${esc(v)}</p></div>`).join('')}</div></section>`;
  const how = `<section class="panel"><header><h3>Cómo elegir una composición</h3><span>Preguntas antes de pickear</span></header>${list(['¿Cuál es nuestra win condition en una frase?', '¿Tenemos daño físico y mágico, o el rival puede itemizar contra todo?', '¿Hay frontline y alguien que inicie (o que defienda al carry)?', '¿Quién limpia oleadas y quién protege los objetivos?', '¿Escalamos más o menos que el rival? Si menos, ¿cómo cerramos antes?', '¿Qué composición rival nos hace daño y cómo la neutralizamos?'])}<p class="hint">Son criterios de juego, no un algoritmo: en el Draft de «Entrenar» ves lo que dicen vuestros datos y los pro de cada pick.</p></section>`;
  return `${detail}${labPanel()}${examplesHtml(les.id, MATRIX, (x) => L(x).name)}${how}${gl}`;
}
export { champ };
