// Quién cumple de verdad ciertos papeles de composición. Las etiquetas de Riot no bastan (Rell es «Support» y no es una enchanter),
// así que estos grupos se listan a mano. Es conocimiento del juego, no un dato oficial: se revisa si cambia un campeón.
const set = (s) => new Set(s.split(' '));
export const ENCHANTERS = set('janna lulu soraka sona nami yuumi karma milio renata ivern seraphine taric zilean');
// protegen al carry desde otras líneas (o aguantando a su lado)
export const PROTECTORS = set('galio shen braum tahmkench taric ivern orianna');
// tiradores que entran en la pelea: no son «el carry al que se protege»
export const DIVE_MARKSMEN = set('samira nilah kalista lucian tristana');
// iniciadores de pelea reconocidos (los perfiles de Riot no siempre lo reflejan)
export const ENGAGERS = set('rell leona nautilus malphite ornn sejuani amumu alistar galio jarvaniv monkeyking rakan maokai zac');
export const idKey = (c) => String((c && c.id) || '').toLowerCase().replace(/[^a-z0-9]/g, '');
