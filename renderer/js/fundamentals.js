// Contenido de la ruta de fundamentos: tres niveles, en orden. Es criterio de juego general, sin tiempos ni cifras de parche.
// En cada pregunta la primera opción es la correcta: la pantalla las baraja.
const q = (text, right, wrong1, wrong2, explain) => ({ q: text, options: [right, wrong1, wrong2], ok: 0, explain });

export const LEVELS = [
  { id: 'base', name: 'Base', about: 'Lo que sostiene todo lo demás: cómo se gana, de dónde sale el oro y cómo no regalarlo.' },
  { id: 'mid', name: 'Intermedio', about: 'Oleadas, tiempos y objetivos: convertir lo que haces en ventaja para el equipo.' },
  { id: 'adv', name: 'Avanzado', about: 'Decidir antes de que pase: presión en el mapa, plan de partida y adaptación.' },
];

// check: comprobación de matchgoals que mide la idea en tus partidas. lane: esquema de oleada (posición 0 = tu torre, 100 = la suya)
export const LESSONS = [
  // ---------- base ----------
  { id: 'win', level: 'base', title: 'Cómo se gana una partida',
    idea: 'Se gana destruyendo el nexo. Las kills no ganan nada por sí solas: valen por lo que te dejan coger después.',
    points: ['Las torres abren el mapa y dan oro a tu equipo.', 'Con un inhibidor caído salen súbditos reforzados en esa línea, que empujan solos.', 'Dragones, Heraldo y Barón son ventajas que se quedan; una kill se olvida en un minuto.', 'Después de cada pelea ganada, pregunta: ¿qué cogemos ahora?'],
    mistake: 'Perseguir a un rival medio mapa mientras hay una torre libre.',
    quiz: [
      q('Acabáis de matar a tres rivales cerca de su torre de mid.', 'Tirar la torre antes de que reaparezcan', 'Perseguir a los dos que quedan', 'Volver todos a farmear', 'La torre es para siempre; las kills que quedan pueden esperar.'),
      q('¿Para qué sirve sobre todo ir por delante en kills?', 'Para tener más oro y gente viva con la que coger torres y objetivos', 'Para ganar al llegar a un número de kills', 'Para que el rival se rinda', 'La ventaja hay que convertirla en mapa, si no se diluye.'),
    ] },
  { id: 'gold', level: 'base', title: 'El oro sale sobre todo de los súbditos', check: 'cs10',
    idea: 'Los súbditos y campamentos son el ingreso seguro. Solo cobras el oro si das tú el último golpe.',
    points: ['Ataca cuando al súbdito le queda la vida justa para tu golpe.', 'No ataques sin necesidad: pierdes el ritmo y empujas la oleada.', 'Los súbditos grandes (cañón) valen más: no los dejes escapar.', 'La experiencia la recibes por estar cerca, aunque no des el golpe.'],
    mistake: 'Atacar sin parar y fallar los últimos golpes porque el súbdito ya está casi muerto a manos de los tuyos.',
    quiz: [
      q('No puedes acercarte a farmear sin que te peguen.', 'Quedarte al alcance de la experiencia y coger los golpes seguros', 'Irte de la línea sin avisar', 'Entrar a por todos los súbditos aunque te maten', 'Perder algo de oro es mucho mejor que morir o quedarte sin experiencia.'),
      q('¿Cuándo cobras el oro de un súbdito?', 'Cuando das el golpe que lo mata', 'Cuando muere cerca de ti', 'Cuando lo mata tu torre', 'Cerca solo te da experiencia; el oro es del último golpe.'),
    ] },
  { id: 'death', level: 'base', title: 'Cuánto cuesta morir', check: 'early10',
    idea: 'Al morir das oro al rival y además pierdes el oro y la experiencia de todo el tiempo que estás fuera.',
    points: ['Cuanto más avanzada la partida, más tardas en reaparecer.', 'Morir con la oleada llegando a tu torre es perder casi toda la oleada.', 'Una muerte antes de un objetivo suele costar el objetivo.', 'Con poca vida, volver a base casi siempre es la jugada correcta.'],
    mistake: 'Quedarte «un súbdito más» con poca vida.',
    quiz: [
      q('¿Cuándo duele más morir?', 'En la partida avanzada y justo antes de un objetivo', 'En el primer minuto', 'Duele siempre igual', 'Reapareces más tarde y el equipo puede perder objetivo, torres o la partida.'),
      q('Tienes muy poca vida y ninguna poción, pero llega una oleada grande.', 'Volver a base si no puedes farmearla sin riesgo', 'Quedarte: el oro compensa', 'Buscar una kill para recuperar', 'Una oleada se recupera; el oro que regalas al morir, no.'),
    ] },
  { id: 'map', level: 'base', title: 'Mirar el mapa',
    idea: 'La mayoría de las muertes por sorpresa se ven venir en el minimapa unos segundos antes.',
    points: ['Mira el minimapa a menudo: por ejemplo, justo después de cada último golpe.', 'Antes de avanzar, pregúntate dónde está su jungla.', 'Si un rival desaparece de su línea, avisa con un ping.', 'Si no sabes dónde están, juega como si vinieran a por ti.'],
    mistake: 'Mirar solo tu campeón mientras peleas en línea.',
    quiz: [
      q('Su mid desaparece y tú estás empujado en bot.', 'Retroceder o extremar el cuidado hasta verle', 'Seguir igual: no es tu línea', 'Entrar bajo su torre antes de que llegue', 'Un mid que desaparece puede estar de camino a tu línea.'),
      q('¿Cuál es un buen momento habitual para mirar el minimapa?', 'Justo después de dar un último golpe', 'Solo cuando mueres', 'Solo cuando suena un aviso', 'Encadenarlo con algo que haces constantemente crea la costumbre.'),
    ] },
  { id: 'vision', level: 'base', title: 'Visión básica', check: 'ctrlWards',
    idea: 'Una ward es información: te deja avanzar cuando es seguro y retroceder antes de que sea tarde.',
    points: ['Todos pueden poner visión, no solo el support.', 'Usa el abalorio cuando tenga carga.', 'La control ward revela wards rivales y dura hasta que la rompen.', 'Pon visión por donde pueden llegar, no donde ya estás.'],
    mistake: 'Acabar la partida sin haber comprado ninguna control ward.',
    quiz: [
      q('¿Quién debe poner visión?', 'Todos, cada uno en su zona', 'Solo el support', 'Solo el jungla', 'Cada línea tiene entradas que nadie más va a vigilar.'),
      q('¿Qué hace una control ward?', 'Ve y revela wards rivales cercanas', 'Hace daño a los súbditos', 'Da oro cada minuto', 'Sirve para ganar tu información y quitar la suya.'),
    ] },
  { id: 'recall', level: 'base', title: 'Cuándo volver a base',
    idea: 'El oro sin gastar no pelea. Volver en el momento bueno te da objetos sin perder casi nada.',
    points: ['El mejor momento es justo después de empujar la oleada hasta su torre.', 'Vuelve también si no tienes vida o maná para hacer algo útil.', 'Ten en la cabeza qué vas a comprar antes de volver.', 'No vuelvas justo antes de un objetivo: hazlo con tiempo.'],
    mistake: 'Volver con la oleada viniendo hacia tu torre y perderla entera.',
    quiz: [
      q('Quieres volver a base y tienes una oleada en medio de la línea.', 'Empujarla hasta su torre y volver entonces', 'Volver ya mismo', 'Esperar a que llegue a tu torre y volver', 'Su torre mata a tus súbditos mientras tú compras, y tú no pierdes nada.'),
      q('Tienes oro para un objeto y falta poco para el dragón.', 'Volver ya, con tiempo de llegar al objetivo', 'Esperar a que empiece la pelea', 'No volver en toda la partida', 'Llegar con el objeto y la vida llena cambia la pelea.'),
    ] },
  { id: 'pool', level: 'base', title: 'Pocos campeones, bien jugados',
    idea: 'Cuantos menos campeones juegues, menos piensas en botones y más en la partida.',
    points: ['Elige dos o tres de tu puesto y repítelos.', 'Que al menos uno sea sencillo y seguro para los días malos.', 'Aprende primero qué hace cada habilidad del rival de línea más frecuente.', 'Cambiar de campeón cada partida frena la mejora.'],
    mistake: 'Probar un campeón nuevo en una clasificatoria.',
    quiz: [
      q('¿Qué ayuda más a subir?', 'Jugar siempre dos o tres campeones de tu puesto', 'Jugar uno distinto cada partida', 'Elegir siempre el que más gane en el parche aunque no lo sepas jugar', 'La soltura con tu campeón libera atención para el mapa.'),
      q('Quieres aprender un campeón nuevo.', 'Practicarlo primero fuera de clasificatorias', 'Estrenarlo en una clasificatoria importante', 'Leer su historia', 'Así los errores de aprendizaje no cuestan LP ni frustración al equipo.'),
    ] },
  // ---------- intermedio ----------
  { id: 'wave', level: 'mid', title: 'Cómo se mueve una oleada',
    idea: 'Gana terreno el bando con más súbditos. Cada súbdito que matas de más acerca la oleada a la torre rival.',
    lane: 50,
    points: ['Si solo das el último golpe, la oleada se queda más o menos donde está.', 'Si pegas a todo, avanza hacia ellos.', 'Cerca de su torre ganas presión pero quedas expuesto.', 'Cerca de tu torre estás seguro y el rival tiene que acercarse.'],
    mistake: 'Empujar siempre sin saber por qué.',
    quiz: [
      q('No quieres que la oleada avance hacia el rival.', 'Dar solo el último golpe', 'Usar habilidades de área en cuanto llegue', 'Atacar a todos los súbditos a la vez', 'Cuanto menos daño de más hagas, menos se mueve.'),
      q('¿Qué riesgo tiene llevar la oleada hasta cerca de su torre?', 'Su jungla tiene más camino para cortarte la retirada', 'Ninguno', 'Pierdes experiencia por estar lejos de tu torre', 'Cuanto más lejos de tu torre, más fácil es gankearte.'),
    ] },
  { id: 'push', level: 'mid', title: 'Empujar rápido y empujar lento',
    idea: 'Rápido sirve para irte; lento sirve para juntar una oleada grande que haga daño o proteja una entrada.',
    lane: 75,
    points: ['Rápido: limpiar todo ya para volver, rotar o poner visión.', 'Lento: matar sobre todo los súbditos a distancia rivales y dejar que los tuyos se acumulen.', 'Una oleada grande llegando a su torre obliga a alguien a ir a recogerla.', 'Prepáralo antes de un objetivo: mientras la defienden, no están en él.'],
    mistake: 'Irte a ayudar dejando la oleada a medias: ni llegas a tiempo ni la recoges.',
    quiz: [
      q('Quieres rotar a ayudar en mid ahora mismo.', 'Empujar rápido la oleada hasta su torre y salir', 'Dejarla a medias y correr', 'Congelarla delante de la torre rival', 'Así no pierdes súbditos y el rival tiene que quedarse a recogerlos.'),
      q('Dentro de un rato aparece un objetivo al otro lado del mapa. ¿Qué ganas con un empuje lento en tu línea lateral?', 'Que alguien suyo tenga que ir a por la oleada grande y falte en el objetivo', 'Que el objetivo salga antes', 'Nada', 'Es presión que sigue funcionando cuando tú ya te has ido.'),
    ] },
  { id: 'freeze', level: 'mid', title: 'Congelar la oleada',
    idea: 'Mantener la oleada justo delante de tu torre, sin que entre: farmeas seguro y el rival tiene que exponerse.',
    lane: 22,
    points: ['La oleada rival debe tener unos pocos súbditos más que la tuya.', 'Aguántala fuera del alcance de tu torre y da solo el último golpe.', 'Es ideal cuando vas por delante o esperas un gank.', 'Si tu equipo te necesita en otro sitio, no congeles: empuja y vete.'],
    mistake: 'Dejar que la torre pegue a la oleada: se rompe el congelado.',
    quiz: [
      q('Has matado a tu rival de línea, que va por detrás. ¿Cuándo tiene sentido congelar?', 'Cuando quieres obligarle a farmear lejos de su torre', 'Cuando quieres tirar su torre ya', 'Cuando vas a irte a otra línea', 'Congelando le niegas oro y experiencia, o le obligas a arriesgar.'),
      q('¿Qué rompe un congelado?', 'Que la oleada entre en el alcance de tu torre o que pegues de más', 'Dar el último golpe', 'Poner una ward', 'En los dos casos cambia el equilibrio y la oleada vuelve a moverse.'),
    ] },
  { id: 'trade', level: 'mid', title: 'Cuándo cambiar golpes',
    idea: 'Un buen intercambio se elige: cuando tu rival no tiene con qué responder y tú sí.',
    points: ['Entra cuando gaste su habilidad principal.', 'Vigila quién sube antes de nivel: ese momento es suyo.', 'La habilidad definitiva cambia la línea; mira cuándo llega la suya.', 'Si sus súbditos son muchos, te van a pegar durante el intercambio.'],
    mistake: 'Entrar porque sí en medio de una oleada rival grande.',
    quiz: [
      q('Tu rival usa su habilidad de escape para matar súbditos.', 'Es buen momento para apretar', 'Es momento de retroceder', 'Da igual', 'Hasta que la recupere no puede escapar de ti.'),
      q('Hay muchos súbditos rivales alrededor y quieres pelear al principio.', 'Esperar o salir de entre ellos: su daño decide el intercambio', 'Entrar cuanto antes', 'Pelear dentro de la oleada para farmear a la vez', 'En los primeros niveles los súbditos pegan mucho en proporción.'),
    ] },
  { id: 'objprep', level: 'mid', title: 'Preparar un objetivo', check: 'objDeath',
    idea: 'El objetivo se gana en el minuto anterior: llegar antes, vivos, con objetos y con visión.',
    points: ['Vuelve a base con tiempo.', 'Empuja las líneas cercanas para llegar primero.', 'Pon visión en las entradas y quita la suya.', 'Si faltáis gente, cededlo y coged otra cosa.'],
    mistake: 'Llegar uno a uno cuando el rival ya está colocado.',
    quiz: [
      q('¿Qué da llegar primero a un objetivo?', 'Elegís la posición y el rival tiene que entrar a ciegas', 'El objetivo aparece antes', 'Más oro al matarlo', 'El que espera colocado pega primero.'),
      q('El rival está colocado, vosotros sois tres y uno está muerto.', 'No disputarlo y sacar algo en otro lado', 'Entrar de uno en uno', 'Intentar robarlo sin visión', 'Perder el objetivo es malo; perder el objetivo y la pelea es mucho peor.'),
    ] },
  { id: 'fight', level: 'mid', title: 'Jugar la pelea de equipo',
    idea: 'Cada uno tiene un trabajo: abrir, aguantar, proteger o hacer daño. Hacer el de otro suele perder la pelea.',
    points: ['Si haces el daño, pega a quien tengas a tiro sin exponerte.', 'Si proteges, quédate cerca de quien hace el daño.', 'Si abres, entra cuando tu equipo pueda seguirte.', 'Guarda el control para quien quiera saltar sobre tu daño.'],
    mistake: 'Cruzar toda la pelea para buscar a su tirador y morir por el camino.',
    quiz: [
      q('Eres el tirador y su tirador está muy atrás, con dos rivales delante.', 'Pegar a los de delante desde una posición segura', 'Saltar a por su tirador', 'No pegar hasta llegar a él', 'Daño seguro y continuo vale más que un intento de matar al objetivo ideal.'),
      q('Eres quien abre la pelea y tu equipo aún está lejos.', 'Esperar a que puedan seguirte', 'Abrir ya para ganar tiempo', 'Abrir y ver qué pasa', 'Una apertura sin seguimiento es una muerte gratis.'),
    ] },
  { id: 'spells', level: 'mid', title: 'Contar hechizos y definitivas',
    idea: 'Saber que no tienen Destello o definitiva convierte una situación dudosa en una ventaja clara.',
    points: ['Si ves un Destello, dilo y recuerda que tarda unos cinco minutos.', 'Antes de una pelea, repasad qué definitivas tenéis vosotros y cuáles ellos.', 'Un rival sin Destello es el mejor objetivo para el jungla.', 'No pelees justo cuando tu definitiva está a punto de estar lista.'],
    mistake: 'Pedir un gank sobre quien tiene todo y no sobre quien se ha quedado sin escape.',
    quiz: [
      q('Su mid acaba de gastar Destello.', 'Avisar: durante unos minutos es un buen objetivo', 'No importa', 'Esperar a que lo recupere', 'Sin escape, un gank o un roam casi siempre sacan algo.'),
      q('Vuestras definitivas principales están a punto de recargarse y ellos quieren pelear.', 'Retrasar la pelea unos segundos', 'Aceptarla ya', 'Separarse', 'Pelear diez segundos después con todo es otra pelea distinta.'),
    ] },
  // ---------- avanzado ----------
  { id: 'wincon', level: 'adv', title: 'Cómo gana vuestra composición',
    idea: 'Antes de empezar hay que saber con qué se gana: pelea cinco contra cinco, desgaste, cazar a uno o presión lateral.',
    points: ['Decidlo en una frase al entrar a la partida.', 'Jugad los objetivos de la forma que os conviene a vosotros.', 'Fijaos en cuándo sois fuertes: al principio, a media partida o tarde.', 'Si sois de tarde, no necesitáis forzar; si sois de principio, el tiempo corre en contra.'],
    mistake: 'Aceptar la pelea que quiere el rival porque ha aparecido.',
    quiz: [
      q('Vuestra composición es claramente mejor al final de la partida.', 'Evitar peleas innecesarias y llegar enteros', 'Forzar peleas desde el principio', 'Rendirse si vais un poco por detrás', 'El tiempo juega a vuestro favor: no hace falta arriesgar.'),
      q('Vais con mucho alcance y poco aguante.', 'Desgastar antes del objetivo y no dejar que se os echen encima', 'Entrar de frente', 'Pelear en pasillos estrechos sin visión', 'Vuestra ventaja es la distancia.'),
    ] },
  { id: 'cross', level: 'adv', title: 'Cambiar una cosa por otra',
    idea: 'No hace falta estar en todo: lo que el rival no defiende mientras ataca en un lado se coge en el otro.',
    points: ['Si no llegáis a su jugada, coged torre, oleadas o campamentos en el lado contrario.', 'Decididlo pronto; a medias se pierden las dos cosas.', 'Mirad qué vale más: no todo cambio compensa.', 'Tras coger lo vuestro, retiraos antes de que vuelvan.'],
    mistake: 'Ir tarde a una pelea perdida en vez de cobrar en otro sitio.',
    quiz: [
      q('Cuatro rivales están en el dragón y tú estás arriba.', 'Tirar torre o empujar arriba y avisar de que no vas', 'Bajar aunque llegues tarde', 'Volver a base sin más', 'Sacáis algo a cambio y obligáis a alguno a volver.'),
      q('¿Cuál es el peor resultado al cambiar objetivos?', 'Dudar, llegar tarde a uno y no coger el otro', 'Perder un dragón a cambio de dos torres', 'Ceder una torre a cambio del Barón', 'La indecisión cuesta las dos cosas.'),
    ] },
  { id: 'side', level: 'adv', title: 'La línea lateral sin morir',
    idea: 'Una oleada lateral obliga al rival a responder, siempre que no regales tu vida en ella.',
    points: ['Avanza solo cuanto te deje la información que tienes.', 'Si ves a varios rivales al otro lado, puedes apretar más.', 'Vuelve hacia tu equipo antes de que aparezca el objetivo.', 'Lleva visión o una vía de escape pensada.'],
    mistake: 'Estar en el extremo contrario cuando empieza el objetivo.',
    quiz: [
      q('Estás en la línea lateral y ves a cuatro rivales en la otra punta.', 'Puedes apretar: no llegan a tiempo', 'Retroceder a tu base', 'Entrar a por el único que falta sin mirar', 'Con la información de dónde están, el riesgo es bajo.'),
      q('Tu equipo va a disputar un objetivo y tú estás lejos sin teletransporte.', 'Empujar antes y moverte con tiempo', 'Seguir hasta tirar la torre', 'Llegar cuando empiece la pelea', 'La presión se deja puesta antes; luego toca estar.'),
    ] },
  { id: 'track', level: 'adv', title: 'Seguir a su jungla',
    idea: 'No hace falta verlo siempre: con un par de pistas se sabe en qué lado está y dónde es seguro jugar.',
    points: ['Fíjate en qué lado empieza y apúntalo.', 'Si aparece arriba, durante un rato abajo es más seguro, y al revés.', 'Los campamentos vacíos o por reaparecer cuentan por dónde pasó.', 'Di en voz alta dónde lo has visto.'],
    mistake: 'Jugar igual de adelantado esté donde esté su jungla.',
    quiz: [
      q('Ves a su jungla gankeando top.', 'Abajo tenéis un rato para apretar o ir a por el dragón', 'Retroceder todos', 'No significa nada', 'No puede estar en dos sitios: aprovechad la distancia.'),
      q('No sabes dónde está y estás adelantado con poco escape.', 'Retroceder o asegurar visión', 'Seguir: probablemente esté lejos', 'Avanzar más para terminar antes', 'La duda se paga más cara que perder unos súbditos.'),
    ] },
  { id: 'adapt', level: 'adv', title: 'Adaptar objetos a la partida',
    idea: 'La build habitual es un punto de partida: lo que compres debe responder a quien te está matando o a quien no consigues matar.',
    points: ['Contra curas o escudos grandes, hace falta anticuración en el equipo.', 'Mira quién va fuerte: la resistencia va contra su tipo de daño.', 'Si no llegáis a matar a su frontline, hace falta penetración o daño sostenido.', 'Decídelo al volver a base mirando el marcador.'],
    mistake: 'Comprar la misma lista en todas las partidas.',
    quiz: [
      q('Su carry con más ventaja hace daño mágico y va a por ti.', 'Comprar algo de resistencia mágica', 'Comprar armadura', 'Comprar solo más daño', 'La defensa tiene que ser contra el daño que te llega.'),
      q('Su equipo se cura muchísimo en las peleas.', 'Que alguien compre anticuración', 'Comprar más vida', 'No se puede hacer nada', 'Recortar la curación suele decidir las peleas largas.'),
    ] },
];
export const lessonById = (id) => LESSONS.find((l) => l.id === id) || null;

// Test de nivel: preguntas distintas de las de las lecciones, cinco por nivel
export const TEST = {
  base: [
    q('¿Qué hay que destruir para ganar?', 'El nexo', 'Todas las torres', 'Los tres inhibidores', 'Torres e inhibidores son el camino; la partida acaba con el nexo.'),
    q('Tu súbdito y tu torre están a punto de matar al rival que farmeas.', 'Ajustas tu golpe para que el último sea tuyo', 'Da igual quién lo mate', 'Te quedas lejos y cobras igual', 'El oro es para quien remata.'),
    q('Un rival desaparece de su línea. ¿Qué haces primero?', 'Avisar con un ping', 'Nada', 'Ir a buscarlo solo por la jungla', 'El aviso cuesta un segundo y puede salvar a otro.'),
    q('¿Cuándo es mejor volver a base?', 'Con la oleada empujada hasta su torre', 'Con la oleada llegando a la tuya', 'Solo al morir', 'Así pierdes lo mínimo.'),
    q('¿Para qué sirve poner una ward en una entrada?', 'Para ver quién viene antes de que llegue', 'Para hacerle daño', 'Para ganar experiencia', 'Es información a tiempo.'),
  ],
  mid: [
    q('Tu oleada es mucho mayor que la suya. ¿Qué pasará si no haces nada?', 'Avanzará hacia su torre', 'Se quedará quieta', 'Retrocederá hacia tu torre', 'Más súbditos pegan más y ganan terreno.'),
    q('¿Qué buscas al congelar cerca de tu torre?', 'Farmear seguro y que el rival tenga que exponerse', 'Tirar su torre antes', 'Que suban de nivel los dos', 'Niegas recursos sin arriesgar.'),
    q('Faltan unos 60 segundos para el dragón.', 'Volver, comprar y tomar posición', 'Empezar una pelea en top', 'Ir a farmear lejos', 'La preparación decide antes que la pelea.'),
    q('Eres support de un tirador con ventaja. Un asesino rival salta sobre él.', 'Guardar el control para pararlo', 'Ir a por su backline', 'Gastarlo todo antes de la pelea', 'Mantener vivo a quien hace el daño gana la pelea.'),
    q('Su jungla usa Destello y falla el gank.', 'Es buen objetivo durante unos minutos', 'Nada cambia', 'Ahora es más peligroso', 'Se ha quedado sin su mejor escape.'),
  ],
  adv: [
    q('Vais por detrás pero sois mejores al final. ¿Qué plan?', 'Defender oleadas y no regalar peleas', 'Forzar Barón ya', 'Pelear todo lo que aparezca', 'El tiempo es vuestra ventaja.'),
    q('El rival empieza Barón y no llegáis a tiempo.', 'Sacar torres o inhibidor en el otro lado', 'Llegar uno a uno', 'Esperar en base', 'Se cambia por algo que valga.'),
    q('¿Cuándo puede apretar más quien está en la línea lateral?', 'Cuando se ve a varios rivales en la otra punta', 'Cuando no se ve a ninguno', 'Cuando no tiene Destello', 'La información decide cuánto avanzar.'),
    q('Ves el primer gank de su jungla abajo. ¿Qué ganáis con eso?', 'Sabéis que arriba hay un rato más de margen', 'Nada', 'Que no volverá abajo', 'Situarlo permite jugar el otro lado.'),
    q('Su frontline no muere y decide las peleas. ¿Qué compráis?', 'Penetración o daño sostenido según el caso', 'Solo daño explosivo', 'Más abalorios', 'Hace falta atravesar su aguante.'),
  ],
};
