// Funciones tácticas de cada campeón, en tres niveles. Es un juicio de juego escrito a mano (no es un dato de Riot) y se puede corregir.
// Formato: 'principales|secundarias|condicionadas'. Una función NO se deduce de una estadística.
//   E engage · F follow-up · D disengage · P peel · T frontline · V dive · K pick · O poke · S siege
//   C DPS sostenido · B burst · L split push · Z control de zona · H sustain · U utilidad
export const ROLES_VERSION = 'revisión 3 · parche 16.23';

export const FUNCS = {
  E: ['engage', 'Engage', 'Inicia una pelea de forma fiable o fuerza el comienzo del combate.'],
  F: ['follow', 'Follow-up', 'Sigue una iniciación aliada y añade control o daño.'],
  D: ['disengage', 'Disengage', 'Dificulta que el rival entre o permite romper una pelea.'],
  P: ['peel', 'Peel', 'Protege a un aliado concreto con control, mitigación, curas, desplazamiento o salvamento.'],
  T: ['front', 'Frontline', 'Ocupa espacio delante del equipo y soporta presión en la pelea.'],
  V: ['dive', 'Dive', 'Alcanza la retaguardia enemiga y amenaza a sus carries.'],
  K: ['pick', 'Pick', 'Aísla, atrapa o elimina objetivos antes de la pelea completa.'],
  O: ['poke', 'Poke', 'Desgasta desde distancia segura antes de comprometerse.'],
  S: ['siege', 'Asedio', 'Ayuda a presionar estructuras y a atacarlas o defenderlas.'],
  C: ['dps', 'DPS sostenido', 'Su daño constante en peleas largas es parte central de su función.'],
  B: ['burst', 'Burst', 'Concentra mucho daño en una ventana corta.'],
  L: ['split', 'Split push', 'Presiona una línea lateral con amenaza real sobre estructuras o en duelos.'],
  Z: ['zone', 'Control de zona', 'Limita espacios, accesos o rutas.'],
  H: ['sustain', 'Sustain', 'Aporta curación, regeneración o capacidad de seguir en combate.'],
  U: ['utility', 'Utilidad', 'Herramientas de equipo que no son daño: visión, velocidad, escudos, resurrección…'],
};

export const TABLE = {
  aatrox: 'TH|FVC|EL', ahri: 'KB|FOV|D', akali: 'VB|KF|L', akshan: 'CK|BOV|LU', alistar: 'TPD|FE|', ambessa: 'VB|FC|TL',
  amumu: 'ET|FZ|P', anivia: 'ZO|SD|FB', annie: 'BF|EK|Z', aphelios: 'C|FZS|', ashe: 'CU|KOZ|E', aurelionsol: 'CZ|OSF|',
  aurora: 'BF|ZOV|D', azir: 'CSZ|ODF|E', bard: 'UK|PED|ZH', belveth: 'CV|SL|F', blitzcrank: 'K|ED|TP', brand: 'BOZ|FC|',
  braum: 'PDT|F|E', briar: 'VE|CHF|T', caitlyn: 'CSOZ|K|', camille: 'VKL|EB|F', cassiopeia: 'CZ|DF|B', chogath: 'TK|FZD|BS',
  corki: 'OB|CS|V', darius: 'TC|F|LKB', diana: 'VB|FE|T', drmundo: 'TH|L|F', draven: 'CB|S|K', ekko: 'VB|FZK|D',
  elise: 'KB|VF|', evelynn: 'KBV||F', ezreal: 'OC|B|KS', fiddlesticks: 'EFZ|BK|U', fiora: 'LC|V|BH', fizz: 'VBK|F|D',
  galio: 'FPE|TZD|B', gangplank: 'LZ|OBU|SF', garen: 'TL|BV|F', gnar: 'FT|EOL|DZ', gragas: 'DEF|TBZ|KP', graves: 'CB|OV|TL',
  gwen: 'CL|VF|T', hecarim: 'EV|FT|B', heimerdinger: 'SZ|LOD|F', hwei: 'OZ|BFS|DKP', illaoi: 'LTZ|C|F', irelia: 'VL|CF|EB',
  ivern: 'PUH|DZ|EF', janna: 'PDU|H|E', jarvaniv: 'EV|FTZ|KP', jax: 'LC|VF|TE', jayce: 'OS|BL|D', jhin: 'OFB|SKZ|U',
  jinx: 'CS|FOZ|', ksante: 'TD|PEK|FV', kaisa: 'CB|VF|K', kalista: 'CU|PES|V', karma: 'OPU|DH|E', karthus: 'CF|BZ|O',
  kassadin: 'VB|KL|F', katarina: 'BF|V|K', kayle: 'CU|SL|P', kayn: 'VB|KF|TH', kennen: 'EFZ|BO|V', khazix: 'KB|V|F',
  kindred: 'C|UK|PV', kled: 'EV|FTL|B', kogmaw: 'CS|O|', leblanc: 'BK|VO|D', leesin: 'KV|EDF|PB', leona: 'ET|KF|P',
  lillia: 'CF|DOZ|E', lissandra: 'EZK|FBD|P', lucian: 'CB||VK', lulu: 'PUD|H|EF', lux: 'OBK|ZPS|DU', masteryi: 'CL|V|F',
  malphite: 'ETF|B|D', malzahar: 'KZS|BFC|P', maokai: 'EZT|PDK|HF', mel: 'OB|FD|S', milio: 'PUH|D|', missfortune: 'FCO|ZB|S',
  mordekaiser: 'CKT|LF|V', morgana: 'KPZ|FDU|E', naafiri: 'VBK||FL', nami: 'PHU|EDO|FK', nasus: 'LT|S|FPC', nautilus: 'EKT|FP|D',
  neeko: 'EBF|ZK|U', nidalee: 'OB|KH|LV', nilah: 'CV|FU|P', nocturne: 'VK|EUB|L', nunu: 'TE|FZU|PH', olaf: 'VCT|L|FH',
  orianna: 'ZFU|OEC|PBD', ornn: 'ETF|UZ|PD', pantheon: 'KVE|BF|L', poppy: 'DTP|EFZ|K', pyke: 'KE|BVU|D', qiyana: 'BKF|VZ|E',
  quinn: 'LK|CBU|DV', rakan: 'EPU|FDH|T', rammus: 'ET|K|FDP', reksai: 'KVE|BF|TU', rell: 'ET|FPZ|D', renata: 'PUF|DH|EK',
  renekton: 'VT|BLF|EK', rengar: 'KBV||L', riven: 'BVL|F|DE', rumble: 'FZC|TB|E', ryze: 'CL|BU|KD', samira: 'FVB|C|P',
  sejuani: 'ETF|K|PD', senna: 'COHU|SP|KF', seraphine: 'FHU|OZP|EDS', sett: 'TEF|PBC|K', shaco: 'KL|BZS|V', shen: 'PTU|ELF|DK',
  shyvana: 'VC|FLT|E', singed: 'TZ|DLK|F', sion: 'TEL|FSK|ZD', sivir: 'CSU|F|ED', skarner: 'ETK|FZ|DP', smolder: 'CO|SB|Z',
  sona: 'HUP|FO|E', soraka: 'HPU|DO|', swain: 'CTH|FZK|E', sylas: 'VBF|KHE|T', syndra: 'B|OKZF|D', tahmkench: 'TP|DKU|ELH',
  taliyah: 'ZKU|OBF|D', talon: 'KBV||LF', taric: 'PHU|TFD|E', teemo: 'ZL|OCS|K', thresh: 'KPE|DUT|FZ', tristana: 'CSB|V|DF',
  trundle: 'LT|SDC|FPH', tryndamere: 'LC|V|F', twistedfate: 'KUE|SFO|LB', twitch: 'CF|K|B', udyr: 'TC|LVE|FH', urgot: 'TC|KF|LZ',
  varus: 'OC|KSE|B', vayne: 'C|LK|PD', veigar: 'BZ|KFD|O', velkoz: 'OB|ZSF|D', vex: 'BF|VZ|', vi: 'KVE|FB|T',
  viego: 'CV|BFH|L', viktor: 'ZBS|OCF|D', vladimir: 'FHB|CL|VT', volibear: 'TEV|FCL|H', warwick: 'KVH|ETF|C', monkeyking: 'EFV|TB|DL',
  xayah: 'C|DF|P', xerath: 'OS|BKZ|D', xinzhao: 'EVT|FCD|PH', yasuo: 'CFV|DL|B', yone: 'VEC|FBL|K', yorick: 'LS|TZ|FH',
  yunara: 'C|S|F', yuumi: 'PHU|F|', zaahen: '|TVC|F', zac: 'EVT|FD|PH', zed: 'BKV|L|F', zeri: 'C|VSL|F',
  ziggs: 'OSZ|BD|', zilean: 'UPD|OHF|E', zoe: 'OKB||ZF', zyra: 'ZO|FCD|SE',
};
// perfil estratégico: teamfight, wombo-combo y skirmish (P principal, S secundaria, C condicional, N no) y afinidades de composición
export const STRAT = {
  aatrox: 'PNS scale', ahri: 'NNS pick', akali: 'SNP dive', akshan: 'SNP pick',
  alistar: 'PSN protect', ambessa: 'SNP dive', amumu: 'PPN engage,objectives', anivia: 'PNN poke,objectives',
  annie: 'PSN engage', aphelios: 'PNS scale', ashe: 'PNN scale', aurelionsol: 'PNN',
  aurora: 'NNN', azir: 'PSN poke,scale,objectives', bard: 'NNN pick', belveth: 'SNN dive',
  blitzcrank: 'SNN pick', brand: 'PNN objectives', braum: 'PCN protect,scale', briar: 'PNS dive',
  caitlyn: 'SNN poke,scale', camille: 'SNP pick,dive,split', cassiopeia: 'PNN scale', chogath: 'PNN pick',
  corki: 'SNS poke', darius: 'PNS', diana: 'PSS dive', drmundo: 'SNN',
  draven: 'SNS', ekko: 'SNP dive', elise: 'SNP pick', evelynn: 'SNP pick,dive',
  ezreal: 'SNS poke', fiddlesticks: 'PPN engage,objectives', fiora: 'SNP split', fizz: 'SNP pick,dive',
  galio: 'PSN protect,engage', gangplank: 'SNS split', garen: 'SNS split', gnar: 'PNN engage',
  gragas: 'PSN engage', graves: 'SNP', gwen: 'SNP split', hecarim: 'PCS dive',
  heimerdinger: 'SNN objectives', hwei: 'PNN poke', illaoi: 'PNN split', irelia: 'SNP dive,split',
  ivern: 'SNN protect,objectives', janna: 'SNN protect', jarvaniv: 'PSN dive', jax: 'SNP split',
  jayce: 'SNP poke,objectives', jhin: 'SCS poke', jinx: 'PNN scale', ksante: 'SNP scale,engage',
  kaisa: 'SNS scale,dive', kalista: 'SNS', karma: 'SNN poke,protect', karthus: 'PCN objectives',
  kassadin: 'SNP dive', katarina: 'SNS', kayle: 'SNN scale', kayn: 'SNP dive',
  kennen: 'PPN engage', khazix: 'NNP pick', kindred: 'NNP scale', kled: 'SNS dive',
  kogmaw: 'PNN poke,scale', leblanc: 'NNN pick', leesin: 'SNP pick,dive', leona: 'PCN engage',
  lillia: 'PSN engage', lissandra: 'PSN pick', locke: 'NNN', lucian: 'SNP',
  lulu: 'SNN protect,scale', lux: 'SNN pick,poke', masteryi: 'NNP split', malphite: 'PPN engage',
  malzahar: 'NNN pick', maokai: 'PSN engage,objectives', mel: 'SNN poke', milio: 'SNN protect,scale',
  missfortune: 'PPN poke,engage', mordekaiser: 'PNN pick', morgana: 'PCN pick,protect', naafiri: 'SNP pick,dive',
  nami: 'PSN protect', nasus: 'SNN split', nautilus: 'PSN pick', neeko: 'PPN engage',
  nidalee: 'SNP poke', nilah: 'SNP dive', nocturne: 'SCN pick,dive', nunu: 'PSN objectives',
  olaf: 'SNS dive', orianna: 'PPN scale,engage,objectives', ornn: 'PSN engage', pantheon: 'SNP pick,dive',
  poppy: 'PCN protect', pyke: 'SNN pick', qiyana: 'NNP pick', quinn: 'SNP pick,split',
  rakan: 'PSN protect', rammus: 'SCN', reksai: 'SNP pick,dive', rell: 'PPN engage,objectives',
  renata: 'PCN protect', renekton: 'SNS dive', rengar: 'SNP pick,dive', riven: 'SNP dive,split',
  rumble: 'PSN engage', ryze: 'SNN split', samira: 'SCS dive', sejuani: 'PSN scale,engage,objectives',
  senna: 'SNN poke', seraphine: 'PSN engage,protect', sett: 'PNN engage', shaco: 'SNN pick,split',
  shen: 'SNN protect', shyvana: 'SNS dive', singed: 'SNN', sion: 'SCN split',
  sivir: 'SNN scale', skarner: 'SCN pick', smolder: 'SNN poke', sona: 'PSN protect,scale',
  soraka: 'PNN protect,scale', swain: 'PNS', sylas: 'PSP dive', syndra: 'SNN',
  tahmkench: 'SNN protect', taliyah: 'PCN pick,objectives', talon: 'SNP pick,dive', taric: 'PNN protect,scale',
  teemo: 'SNN split', thresh: 'PCN pick,protect', tristana: 'SNN', trundle: 'SNP split',
  tryndamere: 'SNP split', twistedfate: 'SCN pick', twitch: 'SNN scale', udyr: 'SNS',
  urgot: 'PNS', varus: 'PNN poke,scale', vayne: 'SNS scale', veigar: 'PNN',
  velkoz: 'PNN poke', vex: 'PSN', vi: 'SCN pick,dive', viego: 'SNP dive',
  viktor: 'PNN objectives', vladimir: 'SNN', volibear: 'SNS dive', warwick: 'SNP pick,dive',
  monkeyking: 'PPN dive,engage', xayah: 'PCN scale', xerath: 'SNN poke', xinzhao: 'SNS dive',
  yasuo: 'PPS dive,engage', yone: 'PCS dive', yorick: 'SNN split', yunara: 'SNN',
  yuumi: 'SNN protect', zaahen: 'NNN', zac: 'PSN dive,engage', zed: 'SNP pick,dive',
  zeri: 'SNS scale', ziggs: 'SNN poke', zilean: 'SNN protect', zoe: 'SNN pick',
  zyra: 'SNN poke,objectives',
};
// notas de contexto por campeón
export const NOTES = {
  aatrox: "Frontline puede variar por composición/build; sustain propio es una función central.",
  alistar: "Disengage y Peel son sus aportaciones principales; W+Q permite iniciar, pero el Engage se considera secundario por depender de encontrar una ventana adecuada.",
  caitlyn: "No es iniciadora general; destaca por rango, trampas, poke y asedio.",
  elise: "Eliminar Frontline como función general.",
  evelynn: "No es frontline ni peel/protectora por función habitual.",
  ezreal: "Movilidad es una dimensión del perfil, no una función táctica. El perfil numérico 1/1/1/1/1 requiere cotejo con la fuente original; no se corrigen cifras sin validar el dato.",
  graves: "Frontline depende mucho de posición, build y contexto; no es una función universal.",
  kassadin: "Eliminar Frontline: su perfil es acceso a retaguardia y burst.",
  nunu: "Quitar Poke: su identidad es engage, frontline y control de objetivos; la bola de nieve no lo convierte en especialista de poke.",
  taric: "Protección, sustain y utilidad; destaca en counter-engage y en mantener a salvo a sus aliados, no como iniciador principal ni enchanter puro.",
  vex: "No es frontline; su entrada depende de reset/ventana de definitiva.",
  xayah: "No clasificar como frontline ni iniciadora general; su R aporta autoprotección y reposicionamiento.",
  yuumi: "Movilidad condicionada al aliado vinculado; no equipararla a movilidad autónoma.",
  zaahen: "Campeón reciente: funciones sin revisar a fondo.",
  ziggs: "No es iniciador ni debe etiquetarse como móvil por su W.",
};

const LEVEL = [1, 0.5, 0.25]; // principal, secundaria, condicionada
const SLV = { P: 1, S: 0.5, C: 0.25, N: 0 };
// { teamfight: 1, wombo: 0, skirmish: 0.5, affinity: ['dive'] }
export function strategyOf(key) {
  const row = STRAT[key];
  if (!row) return { teamfight: 0, wombo: 0, skirmish: 0, affinity: [] };
  const [lv, aff] = row.split(' ');
  return { teamfight: SLV[lv[0]], wombo: SLV[lv[1]], skirmish: SLV[lv[2]], affinity: aff ? aff.split(',') : [] };
}
const cache = new Map();
// { engage: 1, front: 0.5, ... } o null si el campeón no está en la tabla (nuevo o sin revisar)
export function functionsOf(key) {
  if (cache.has(key)) return cache.get(key);
  const row = TABLE[key];
  let out = null;
  if (row != null) {
    out = {};
    row.split('|').forEach((letters, lv) => { for (const l of letters) if (FUNCS[l]) out[FUNCS[l][0]] = LEVEL[lv]; });
  }
  cache.set(key, out);
  return out;
}
