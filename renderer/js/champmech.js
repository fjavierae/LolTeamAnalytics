// Mecánicas concretas de cada campeón que las funciones generales (champroles.js) no distinguen. Solo datos: la lógica está en drafteval.js.
// Contrastado con las descripciones oficiales de habilidades (Data Dragon 16.23.1, en_US) salvo lo marcado como criterio propio.
// Un campeón que no aparece en una lista simplemente no tiene esa mecánica registrada: se amplía o corrige aquí.
const set = (s) => new Set(s.split(' '));

export const MECH = {
  // reduce la armadura (física) o la resistencia mágica del rival: abre a los tanques para el daño de los demás
  shredArmor: set('corki jarvaniv jayce kogmaw monkeyking nasus olaf rell renekton rengar sion trundle vi yorick'),
  shredMr: set('corki evelynn jayce karthus kogmaw rell rumble trundle zoe'),
  // daño propio que no se frena a base de vida y resistencias (porcentaje de vida o daño verdadero)
  antiTank: set('brand camille fiora gwen kogmaw lillia sett skarner trundle varus vayne velkoz viego zac'),
  // salva o protege a distancia a un aliado concreto (escudo lejano, invulnerabilidad, resurrección, devorar)
  allySave: set('kayle kindred lulu renata shen soraka tahmkench taric zilean'),
  // protege o cura a aliados esté donde esté en el mapa (o desde muy lejos)
  globalSave: set('galio senna shen soraka'),
  // se presenta en peleas lejanas: presión sobre todo el mapa
  globalMove: set('galio nocturne pantheon quinn ryze shen taliyah twistedfate'),
  // daño o control que alcanza desde muy lejos (los alcances «globales» de Ashe, Draven, Ezreal y Jinx son conocimiento del juego)
  globalHit: set('ashe draven ezreal gangplank jinx karthus senna'),
  // aprovecha que los aliados inmovilicen: Kai'Sa acumula plasma con esas inmovilizaciones (su pasiva)
  usesLockdown: set('kaisa'),
  // criterio propio: campeones cuyo rendimiento depende mucho de la ejecución
  hard: set('akali aphelios azir camille gangplank irelia kalista ksante leblanc leesin nidalee qiyana riven ryze yasuo yone zed'),
};

export const has = (k, key) => MECH[key].has(k);
