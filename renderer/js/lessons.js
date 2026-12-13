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
  },
  {
    id: 'cs10', checks: ['cs10'], title: 'Farmear sin fallar',
    why: 'Los súbditos y campamentos son el oro más seguro: no dependen de que nadie más haga nada.',
    how: ['Da el último golpe; no ataques de más salvo que quieras empujar.', 'Antes de irte, empuja la oleada para que se la coma su torre y no la tuya.', 'En jungla: no dejes campamentos esperando por un gank que no va a salir.', 'Diez minutos en la herramienta de práctica contando súbditos, de vez en cuando.'],
    mistake: 'Roamear o perseguir con una oleada grande yendo hacia tu torre.',
    quiz: [
      { q: 'No quieres que la oleada avance. ¿Qué haces?', options: ['Atacar a todos los súbditos', 'Usar habilidades de área', 'Dar solo el último golpe'], ok: 2, explain: 'Cada golpe de más acerca la oleada al rival.' },
      { q: 'Quieres volver a base. ¿Qué haces antes con la oleada?', options: ['Empujarla hasta su torre', 'Dejar que llegue a la tuya', 'Nada, da igual cuándo vuelvas'], ok: 0, explain: 'Su torre se come los súbditos y tú casi no pierdes oro ni experiencia mientras estás fuera.' },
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
  },
];
export const habitLesson = (id) => HABIT_LESSONS.find((l) => l.id === id) || null;
export const lessonForCheck = (check) => HABIT_LESSONS.find((l) => l.checks.includes(check)) || null;
