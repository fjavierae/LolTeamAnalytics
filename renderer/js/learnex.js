// Drafts de ejemplo para «Aprender»: qué le gana a qué y por qué. Son ejemplos de teoría escritos a mano, no partidas reales.
// Orden de cada draft: top, jungla, mid, ADC, support (identificadores de Data Dragon).
import { S, ROLES, esc, champ, cimg, roleGlyph } from './core.js';
import { idKey } from './compsets.js';
import { compIcon } from './compicons.js';

export const EXAMPLES = {
  engage: ['Malphite', 'JarvanIV', 'Orianna', 'MissFortune', 'Leona'],
  poke: ['Jayce', 'Nidalee', 'Ziggs', 'Varus', 'Karma'],
  protect: ['Shen', 'Sejuani', 'Orianna', 'Jinx', 'Lulu'],
  pick: ['Camille', 'LeeSin', 'Ahri', 'Jhin', 'Thresh'],
  dive: ['Renekton', 'JarvanIV', 'Akali', 'Samira', 'Rell'],
  split: ['Fiora', 'Poppy', 'Anivia', 'Ziggs', 'Braum'],
  scale: ['Kayle', 'Sejuani', 'Cassiopeia', 'KogMaw', 'Braum'],
  wombo: ['Malphite', 'Amumu', 'Orianna', 'MissFortune', 'Rakan'],
  sustain: ['Aatrox', 'Warwick', 'Vladimir', 'Senna', 'Soraka'],
};

// «ganador>perdedor»: por qué gana, y qué puede intentar el que va por debajo
export const WHY = {
  'engage>poke': ['El poke necesita distancia y tiempo; una buena iniciación borra las dos cosas. Si Malphite o Jarvan aterrizan sobre Ziggs y Varus, no hay frontline que los tape.', 'El de poke tiene que guardar el disengage para la entrada y no dejarse pillar sin visión en los pasillos.'],
  'engage>scale': ['El escalado quiere minutos. El engage fuerza peleas antes de que los carries tengan sus objetos.', 'El de escalado cede lo que no pueda pelear, limpia oleadas y solo acepta la pelea bajo torre.'],
  'engage>pick': ['El pick busca aislar a uno; un equipo que entra los cinco a la vez convierte la caza en una pelea completa, donde el cazador tiene menos aguante.', 'El de pick tiene que cazar ANTES del objetivo, cuando el engage todavía no está reunido.'],
  'engage>split': ['Si el split se va a una línea, quedan cuatro contra cinco: el engage los atrapa antes de que el lateral dé frutos.', 'El de split solo presiona con visión y con su equipo lejos del alcance de la iniciación.'],
  'poke>scale': ['El escalado no puede responder a distancia: pierde vida y torres mientras espera su momento.', 'El de escalado necesita sustain o un engage barato para cortar el asedio.'],
  'poke>wombo': ['El wombo necesita acercarse y juntarse; el desgaste a distancia lo deja sin vida antes de que pueda lanzar la combinación.', 'El de wombo debe flanquear o iniciar desde la niebla, nunca de frente por un pasillo.'],
  'poke>protect': ['Proteger al carry aguanta bien una entrada, pero no un desgaste largo: escudos y curas se gastan antes de la pelea.', 'El que protege tiene que forzar la pelea cuando las habilidades de poke estén en enfriamiento.'],
  'protect>pick': ['El pick vive de matar a uno antes de la pelea. Lulu, Shen y los escudos anulan justo ese golpe.', 'El de pick debe buscar a la víctima cuando se separe de su peel, o cazar a la enchanter.'],
  'protect>dive': ['El dive salta al carry y se encuentra control, escudos y la definitiva de Shen: gasta todo y se queda dentro.', 'El de dive tiene que entrar en dos tiempos: primero obligar a gastar el peel y después ir a por el carry.'],
  'protect>engage': ['El engage ataca, pero el carry sigue vivo detrás y gana las peleas largas.', 'El de engage debe usar la iniciación sobre el carry, no sobre la frontline, y hacerlo antes de que escale.'],
  'pick>poke': ['El poke se coloca disperso y sin aguante: cualquier gancho o encantamiento es una muerte segura.', 'El de poke no se separa, mantiene visión profunda y desgasta detrás de sus súbditos.'],
  'pick>scale': ['Un carry que aún no escaló y camina solo es la presa perfecta: cada caza retrasa su momento.', 'El de escalado farmea acompañado y no facetea sin visión.'],
  'pick>split': ['El lateral está solo por definición, y los cazadores van justo a por el que está solo.', 'El de split necesita visión, Teletransporte y retirarse en cuanto falte gente en el mapa.'],
  'pick>wombo': ['Si cae uno de la cadena antes de la pelea, la combinación ya no existe.', 'El de wombo camina junto y pelea solo con todas las definitivas.'],
  'pick>sustain': ['La curación no sirve contra una muerte instantánea.', 'El de sustain juega agrupado y alarga cualquier pelea que consiga empezar.'],
  'dive>poke': ['El poke es frágil y suele no tener cómo frenar a quien le cae encima: Akali y Samira llegan a la retaguardia.', 'El de poke guarda el disengage y pelea con distancia a la espalda.'],
  'dive>scale': ['El escalado tiene a sus carries detrás de un frontline que el dive simplemente salta.', 'El de escalado agrupa alrededor de su peel y responde con control sobre el primero que entre.'],
  'split>scale': ['El escalado quiere peleas de cinco más tarde; el split le obliga a repartir gente y a ceder torres mientras tanto.', 'El de escalado limpia oleadas y fuerza un objetivo en cuanto el lateral rival esté lejos.'],
  'split>protect': ['Proteger al carry quiere estar junto; Fiora en un lateral le obliga a romper la formación o a perder la base.', 'El que protege fuerza la pelea de cuatro contra cuatro o toma Barón antes de que caigan estructuras.'],
  'scale>sustain': ['Con suficientes objetos, el daño de los hipercarries supera a cualquier curación.', 'El de sustain tiene que cerrar antes y comprar heridas graves no le afecta a él: debe presionar pronto.'],
  'wombo>engage': ['Cuando el engage entra, se agrupa en el mismo punto: es la ocasión perfecta para encadenar las definitivas.', 'El de engage entra de uno en uno o por dos lados.'],
  'wombo>sustain': ['La curación no llega a tiempo contra todo el daño en un segundo.', 'El de sustain pelea separado y solo se junta cuando se hayan gastado las definitivas.'],
  'sustain>poke': ['El desgaste se recupera: el poke gasta maná y tiempo sin sacar nada.', 'El de poke compra heridas graves y busca matar a uno, no rascar a cinco.'],
  'sustain>engage': ['En una pelea que se alarga, el que se cura gana al que lo apuesta todo en la entrada.', 'El de engage concentra a uno hasta matarlo y compra heridas graves.'],
  'sustain>dive': ['El dive necesita matar rápido; si no lo consigue, queda dentro de un equipo que se cura y le supera.', 'El de dive escoge al objetivo sin curación cerca y compra heridas graves antes.'],
};

const byId = () => new Map(Object.values(S.champs).map((c) => [idKey(c), c.key]));
export function exampleIds(k) {
  const m = byId();
  return (EXAMPLES[k] || []).map((n) => m.get(n.toLowerCase()) || null);
}
const draftHtml = (k, title, cls) => `<div class="lx-d ${cls}"><small>${title}</small>${exampleIds(k).map((id, i) => (id ? `<span class="lx-c" data-ck="${id}" title="Ver ficha">${roleGlyph(ROLES[i])}${cimg(id, 'md')}<em>${esc(champ(id).name)}</em></span>` : '')).join('')}</div>`;

// gana / pierde según la matriz y lo que diga WHY en cualquiera de los dos sentidos
export function relations(k, matrix) {
  const wins = new Set((matrix[k] && matrix[k].gana) || []), loses = new Set((matrix[k] && matrix[k].pierde) || []);
  for (const key of Object.keys(matrix)) { if (matrix[key].pierde.includes(k)) wins.add(key); if (matrix[key].gana.includes(k)) loses.add(key); }
  return { wins: [...wins], loses: [...loses] };
}

export function examplesHtml(k, matrix, nameOf) {
  const { wins, loses } = relations(k, matrix);
  const block = (other, win) => {
    const why = WHY[win ? `${k}>${other}` : `${other}>${k}`];
    return `<div class="lx-m ${win ? 'good' : 'bad'}"><h5>${win ? 'Gana a' : 'Sufre contra'} <button class="chip2 mute lr-pill" data-learn="${other}">${compIcon(other)} ${esc(nameOf(other))}</button></h5>
      <div class="lx-vs">${draftHtml(k, esc(nameOf(k)), 'us')}<b>VS</b>${draftHtml(other, esc(nameOf(other)), 'foe')}</div>
      ${why ? `<p><b>Por qué:</b> ${esc(why[0])}</p><p class="lx-h"><b>${win ? 'Qué intentará el rival' : 'Qué puedes hacer'}:</b> ${esc(why[1])}</p>` : ''}</div>`;
  };
  return `<section class="panel"><header><h3>Drafts de ejemplo</h3><span>Qué es bueno contra qué, y por qué</span></header>
    ${draftHtml(k, `Ejemplo de ${esc(nameOf(k))}`, 'solo')}
    ${wins.map((o) => block(o, true)).join('')}${loses.map((o) => block(o, false)).join('')}
    <p class="hint">Son drafts de ejemplo para entender la idea, no partidas reales ni recomendaciones del parche. Una ventaja de composición es una tendencia: la ejecución y el oro mandan.</p></section>`;
}
