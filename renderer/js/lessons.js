// Seis lecciones cortas, una por cada fallo que la app sabe medir partida a partida (ver matchgoals.js).
// Son criterio de juego general, sin tiempos ni cifras de parche que puedan quedarse viejos.
// checks: comprobaciones que miden la lección (se usa la primera que valga para tu puesto); habit: hábito del diagnóstico relacionado.
export const HABIT_LESSONS = [
  {
    id: 'objDeath', checks: ['objDeath'], habit: 'death_cost', title: 'Llegar vivo al objetivo',
    why: 'Un dragón o un Barón rara vez se pierden en el foso: se pierden un minuto antes, cuando alguien muere y el equipo pelea con cuatro o tiene que cederlo.',
    how: ['Mira el temporizador y empieza a prepararte entre 60 y 90 segundos antes.', 'Vuelve a base con tiempo para llegar con vida, maná y objetos, no justo cuando sale.', 'No entres solo en zonas sin visión: ve con alguien o espera.', 'Si ya sois uno menos, cededlo y coged algo al otro lado del mapa.'],
    mistake: 'Ir solo a poner un ward o a por una oleada lejana veinte segundos antes de que salga.',
    quiz: [
      { q: 'Faltan 70 segundos para el dragón, tienes poca vida y oro para un objeto. ¿Qué haces?', options: ['Coger una oleada más', 'Volver a base ya y llegar con vida y objeto', 'Ir al foso y esperar allí'], ok: 1, explain: 'Te da tiempo a volver y llegar entero. Esperando con poca vida eres la muerte que regala el dragón.' },
      { q: 'El rival empieza el dragón y sois cuatro contra cinco.', options: ['Cederlo y coger torre u oleadas en otro lado', 'Entrar a robarlo', 'Ir llegando de uno en uno'], ok: 0, explain: 'Cambiar algo por el dragón es mejor que regalar además una pelea.' },
    ],
    cards: [ // preguntas extra para el repaso espaciado
      { q: 'Vuestro equipo va a por el dragón y tú estás empujando top sin teletransporte.', options: ['Seguir empujando hasta el final', 'Dejar la oleada y moverte con tiempo, o avisar de que no llegas', 'Llegar a mitad de la pelea sin avisar'], ok: 1, explain: 'Si no vas a llegar, tu equipo tiene que saberlo antes de empezar la pelea.' },
      { q: 'Acabáis de matar a tres rivales y queda poco para el Barón.', options: ['Cada uno vuelve a farmear su línea', 'Perseguir a los dos que quedan', 'Ir a por el objetivo mientras haya ventaja de número y vida suficiente'], ok: 2, explain: 'La ventaja de número dura poco: hay que cambiarla por algo que se quede.' },
    ],
  },
  {
    id: 'vision', checks: ['ctrlWards', 'wards'], title: 'Visión que sirve',
    why: 'La visión no gana peleas: evita las que no quieres y te dice dónde está el rival.',
    how: ['En cada vuelta a base, si no tienes una control ward puesta, compra otra.', 'Ponla donde se va a jugar lo siguiente: el río del próximo objetivo o la entrada por la que te gankean.', 'Usa el abalorio cuando tenga carga; guardarlo no da nada.', 'Antes de un objetivo, pon visión un minuto antes en las entradas, no solo en el foso.'],
    mistake: 'Llevar la control ward en el inventario o ponerla donde nunca pasa nadie.',
    quiz: [
      { q: 'El dragón sale en un minuto. ¿Dónde pones la visión?', options: ['Dentro del foso', 'En tu torre', 'En las entradas por las que puede llegar el rival'], ok: 2, explain: 'Lo que necesitas saber es quién viene y por dónde, antes de que esté encima.' },
      { q: 'Vuelves a base, te sobra oro y no tienes ninguna control ward en el mapa.', options: ['Comprar una control ward', 'Guardar todo para el siguiente objeto', 'Comprar solo pociones'], ok: 0, explain: 'Cuesta poco y da información durante minutos.' },
    ],
    cards: [ // preguntas extra para el repaso espaciado
      { q: 'Vais por delante y queréis el próximo objetivo.', options: ['Poner visión más adelantada, en las entradas del rival, yendo acompañado', 'Poner visión solo en vuestra base', 'No hace falta visión si vais ganando'], ok: 0, explain: 'Con ventaja la visión sirve para cazar a quien se asome; solo es peligroso ponerla sin compañía.' },
      { q: 'Ves una control ward rival en el arbusto del río.', options: ['Ignorarla', 'Quitarla si puedes hacerlo con seguridad', 'Poner la tuya al lado y marcharte'], ok: 1, explain: 'Quitar su información vale tanto como conseguir la tuya.' },
    ],
  },
  {
    id: 'midDeaths', checks: ['midDeaths'], title: 'Sobrevivir al mid game',
    why: 'Entre el 14 y el 25 las líneas se rompen, los objetivos pesan más y cada muerte puede costar una torre.',
    how: ['Ve a por oleadas laterales solo cuando veas a varios rivales en el mapa.', 'Si no los ves, supón que vienen a por ti.', 'Muévete hacia el siguiente objetivo, no hacia la pelea de hace un momento.', 'Después de ganar una pelea, coge torre u objetivo y vuelve a base.'],
    mistake: 'Seguir empujando solo una línea lateral sin saber dónde están tres rivales.',
    quiz: [
      { q: 'Estás empujando bot cerca de su torre y no ves a tres rivales.', options: ['Seguir: a la torre le queda poco', 'Entrar en su jungla', 'Retroceder hasta verlos o tener visión'], ok: 2, explain: 'Tres desaparecidos cerca de su torre casi siempre significa que van a por ti.' },
      { q: 'Ganáis una pelea en mid y quedáis con poca vida.', options: ['Perseguir en su jungla', 'Coger torre u objetivo y volver a base', 'Quedaros en mid esperando'], ok: 1, explain: 'La pelea solo vale lo que os llevéis después.' },
    ],
    cards: [ // preguntas extra para el repaso espaciado
      { q: 'Vais por detrás y el rival tiene más gente en el mapa que vosotros.', options: ['Entrar en su jungla a por oro', 'Defender oleadas cerca de vuestras torres y esperar su error', 'Forzar una pelea cuanto antes'], ok: 1, explain: 'Por detrás, el tiempo y las torres juegan a tu favor si no regalas nada.' },
      { q: 'Tienes mucho oro sin gastar y no hay objetivo inmediato.', options: ['Volver a comprar', 'Seguir farmeando hasta morir o hasta que salga algo', 'Ir solo a poner wards profundas'], ok: 0, explain: 'El oro en el bolsillo no pelea; los objetos sí.' },
    ],
  },
  {
    id: 'early10', checks: ['early10'], habit: 'death_lane', title: 'Los primeros diez minutos',
    why: 'Una muerte temprana le da a tu rival oro, experiencia y el control de la oleada.',
    how: ['Antes de pelear, pregúntate dónde está su jungla; si no lo sabes, no pases de la mitad de la línea.', 'Cambia golpes cuando tu rival falle su habilidad clave o la gaste en súbditos.', 'Con poca vida, vuelve a base: perder una oleada cuesta menos que morir.'],
    mistake: 'Quedarte con un 30 % de vida para no perder una oleada.',
    quiz: [
      { q: 'No has visto a su jungla en un minuto y tu rival está a media vida.', options: ['Ir a matarlo sin más', 'Apretar solo si tienes visión o una forma de escapar', 'Perseguirlo bajo su torre'], ok: 1, explain: 'Una kill posible no compensa un gank que no puedes ver venir.' },
      { q: 'Te queda poca vida y llega una oleada grande a tu torre con tu rival detrás.', options: ['Volver a base si no puedes farmearla sin riesgo', 'Farmearla entera pase lo que pase', 'Pelear antes de que llegue'], ok: 0, explain: 'Algunos súbditos se recuperan; una muerte con oleada grande es mucho peor.' },
    ],
    cards: [ // preguntas extra para el repaso espaciado
      { q: 'Tu rival tiene nivel 2 antes que tú.', options: ['Apartarte un momento hasta subir tú', 'Buscar el intercambio ya', 'Quedarte pegado a sus súbditos'], ok: 0, explain: 'Con una habilidad más te gana casi cualquier intercambio durante esos segundos.' },
      { q: 'La oleada está empujada hasta su lado y no tienes visión del río.', options: ['Seguir golpeando su torre', 'Perseguirlo bajo torre', 'Poner visión o retroceder hacia tu lado'], ok: 2, explain: 'Empujado y sin visión es la situación perfecta para que te gankeen.' },
    ],
  },
  {
    id: 'cs10', checks: ['cs10'], title: 'Farmear sin fallar',
    why: 'Los súbditos y campamentos son el oro más seguro: no dependen de que nadie más haga nada.',
    how: ['Da el último golpe; no ataques de más salvo que quieras empujar.', 'Antes de irte, si puedes meter la oleada en su torre sin peligro, hazlo; si se va a quedar a medias, el rival puede congelarla.', 'En jungla: no dejes campamentos esperando por un gank que no va a salir.', 'Diez minutos en la herramienta de práctica contando súbditos, de vez en cuando.'],
    mistake: 'Roamear o perseguir con una oleada grande yendo hacia tu torre.',
    quiz: [
      { q: 'No quieres que la oleada avance. ¿Qué haces?', options: ['Atacar a todos los súbditos', 'Usar habilidades de área', 'Dar solo el último golpe'], ok: 2, explain: 'Cada golpe de más acerca la oleada al rival.' },
      { q: 'Quieres volver a base y puedes meter la oleada entera en su torre sin peligro. ¿Qué haces antes?', options: ['Empujarla hasta su torre', 'Dejar que llegue a la tuya', 'Nada, da igual cuándo vuelvas'], ok: 0, explain: 'Su torre se come los súbditos y tú casi no pierdes oro ni experiencia mientras estás fuera.' },
    ],
    cards: [ // preguntas extra para el repaso espaciado
      { q: 'Tu torre está recibiendo una oleada y vas a perder súbditos.', options: ['Usar habilidades sin pensar y quedarte sin maná', 'Prepararlos con un golpe para que el de la torre los deje a punto', 'Ignorarlos y roamear'], ok: 1, explain: 'Bajo torre se trata de ordenar los golpes para que el último sea tuyo.' },
      { q: 'Tu línea está empujada lejos y hay campamentos o súbditos libres cerca.', options: ['Cogerlos si es seguro antes de volver', 'Esperar quieto a la siguiente oleada', 'Volver andando sin recoger nada'], ok: 0, explain: 'Los huecos entre oleadas son donde se gana o se pierde farmeo.' },
    ],
  },
  {
    id: 'gd15', checks: ['gd15'], habit: 'lane_lost', title: 'No perder la línea',
    why: 'Llegar al 15 con un oro parecido al de tu rival te mantiene en la partida aunque no domines.',
    how: ['Si el cruce es malo, tu objetivo es farmear y no morir, no ganar.', 'Deja la oleada cerca de tu torre y no empujes sin visión.', 'Pide al jungla un gank cuando la oleada esté en tu lado.', 'Las placas también son oro: si tu rival se va, avisa y cóbraselo.'],
    mistake: 'Intentar recuperar una desventaja forzando otra pelea.',
    quiz: [
      { q: 'Vas 700 de oro por debajo de tu rival.', options: ['Forzar una pelea para recuperarlo', 'Farmear seguro y esperar ayuda o un error suyo', 'Roamear sin parar'], ok: 1, explain: 'Peleando con menos oro lo normal es que la distancia crezca.' },
      { q: 'Tu rival desaparece de la línea hacia otro sitio y no llegas antes que él.', options: ['Seguirlo igualmente', 'Volver a base sin decir nada', 'Avisar y empujar o coger placas'], ok: 2, explain: 'Avisas a tu equipo y le haces pagar el viaje.' },
    ],
    cards: [ // preguntas extra para el repaso espaciado
      { q: 'Has muerto y vuelves a la línea con menos nivel.', options: ['Pelear enseguida para sorprender', 'Irte a otra línea sin avisar', 'Farmear con cuidado hasta recuperar nivel u objeto'], ok: 2, explain: 'Con menos nivel y objetos la siguiente pelea es la peor posible.' },
      { q: 'Tu jungla viene a gankear y la oleada está en tu lado.', options: ['Guardar el control para cuando llegue y entonces entrar', 'Gastarlo todo antes de que llegue', 'Empujar la oleada rápido'], ok: 0, explain: 'El gank funciona si el rival no puede escapar cuando aparece tu jungla.' },
    ],
  },
];
export const habitLesson = (id) => HABIT_LESSONS.find((l) => l.id === id) || null;
export const lessonForCheck = (check) => HABIT_LESSONS.find((l) => l.checks.includes(check)) || null;
