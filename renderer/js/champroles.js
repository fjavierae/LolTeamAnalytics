// Funciones tácticas de cada campeón, en tres niveles. Es un juicio de juego escrito a mano (no es un dato de Riot) y se puede corregir.
// Formato: 'principales|secundarias|condicionadas'. Una función NO se deduce de una estadística.
//   E engage · F follow-up · D disengage · P peel · T frontline · V dive · K pick · O poke · S siege
//   C DPS sostenido · B burst · L split push · Z control de zona · H sustain · U utilidad
export const ROLES_VERSION = 'revisión 1 · parche 16.23';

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
  aatrox: 'TH|FVC|EL', ahri: 'KB|FOV|D', akali: 'VB|KF|L', akshan: 'CK|BOV|LU', alistar: 'ET|PDF|Z', ambessa: 'VB|FC|TL', amumu: 'ET|FZ|P', anivia: 'ZO|SD|FB',
  annie: 'BF|EK|Z', aphelios: 'C|FZS|', ashe: 'CU|KOZ|E', aurelionsol: 'CZ|OSF|', aurora: 'BF|ZOV|D', azir: 'CSZ|ODF|E', bard: 'UK|PED|ZH', belveth: 'CV|SL|F',
  blitzcrank: 'K|ED|TP', brand: 'BOZ|FC|', braum: 'PDT|F|E', briar: 'VE|CHF|T', caitlyn: 'CSOZ||K', camille: 'VKL|EB|F', cassiopeia: 'CZ|DF|B', chogath: 'TK|FZD|BS',
  corki: 'OB|CS|V', darius: 'TC|F|LKB', diana: 'VB|FE|T', drmundo: 'TH|L|F', draven: 'CB|S|K', ekko: 'VB|FZK|D', elise: 'KB|VF|S', evelynn: 'KBV||F',
  ezreal: 'OC|B|KS', fiddlesticks: 'EFZ|BK|U', fiora: 'LC|V|BH', fizz: 'VBK|F|D', galio: 'FPE|TZD|B', gangplank: 'LZ|OBU|SF', garen: 'TL|BV|F', gnar: 'FT|EOL|DZ',
  gragas: 'DEF|TBZ|KP', graves: 'CB|OV|TL', gwen: 'CL|VF|T', hecarim: 'EV|FT|B', heimerdinger: 'SZ|LOD|F', hwei: 'OZ|BFS|DKP', illaoi: 'LTZ|C|F', irelia: 'VL|CF|EB',
  ivern: 'PUH|DZ|EF', janna: 'PDU|H|E', jarvaniv: 'EV|FTZ|KP', jax: 'LC|VF|TE', jayce: 'OS|BL|D', jhin: 'OFB|SKZ|U', jinx: 'CS|FOZ|', ksante: 'TD|PEK|FV',
  kaisa: 'CB|VF|K', kalista: 'CU|PES|V', karma: 'OPU|DH|E', karthus: 'CF|BZ|O', kassadin: 'VB|KL|F', katarina: 'BF|V|K', kayle: 'CU|SL|P', kayn: 'VB|KF|TH',
  kennen: 'EFZ|BO|V', khazix: 'KB|V|F', kindred: 'C|UK|PV', kled: 'EV|FTL|B', kogmaw: 'CS|O|', leblanc: 'BK|VO|D', leesin: 'KV|EDF|PB', leona: 'ET|KF|P',
  lillia: 'CF|DOZ|E', lissandra: 'EZK|FBD|P', lucian: 'CB||VK', lulu: 'PUD|H|EF', lux: 'OBK|ZPS|DU', masteryi: 'CL|V|F', malphite: 'ETF|B|D', malzahar: 'KZS|BFC|P',
  maokai: 'EZT|PDK|HF', mel: 'OB|FD|S', milio: 'PUH|D|', missfortune: 'FCO|ZB|S', mordekaiser: 'CKT|LF|V', morgana: 'KPZ|FDU|E', naafiri: 'VBK||FL', nami: 'PHU|EDO|FK',
  nasus: 'LT|S|FPC', nautilus: 'EKT|FP|D', neeko: 'EBF|ZK|U', nidalee: 'OB|KH|LV', nilah: 'CV|FU|P', nocturne: 'VK|EUB|L', nunu: 'TEO|FZU|PH', olaf: 'VCT|L|FH',
  orianna: 'ZFU|OEC|PBD', ornn: 'ETF|UZ|PD', pantheon: 'KVE|BF|L', poppy: 'DTP|EFZ|K', pyke: 'KE|BVU|D', qiyana: 'BKF|VZ|E', quinn: 'LK|CBU|DV', rakan: 'EPU|FDH|T',
  rammus: 'ET|K|FDP', reksai: 'KVE|BF|TU', rell: 'ET|FPZ|D', renata: 'PUF|DH|EK', renekton: 'VT|BLF|EK', rengar: 'KBV||L', riven: 'BVL|F|DE', rumble: 'FZC|TB|E',
  ryze: 'CL|BU|KD', samira: 'FVB|C|P', sejuani: 'ETF|K|PD', senna: 'COHU|SP|KF', seraphine: 'FHU|OZP|EDS', sett: 'TEF|PBC|K', shaco: 'KL|BZS|V', shen: 'PTU|ELF|DK',
  shyvana: 'VC|FLT|E', singed: 'TZ|DLK|F', sion: 'TEL|FSK|ZD', sivir: 'CSU|F|ED', skarner: 'ETK|FZ|DP', smolder: 'CO|SB|Z', sona: 'HUP|FO|E', soraka: 'HPU|DO|',
  swain: 'CTH|FZK|E', sylas: 'VBF|KHE|T', syndra: 'B|OKZF|D', tahmkench: 'TP|DKU|ELH', taliyah: 'ZKU|OBF|D', talon: 'KBV||LF', taric: 'PHU|TFD|E', teemo: 'ZL|OCS|K',
  thresh: 'KPE|DUT|FZ', tristana: 'CSB|V|DF', trundle: 'LT|SDC|FPH', tryndamere: 'LC|V|F', twistedfate: 'KUE|SFO|LB', twitch: 'CF|K|B', udyr: 'TC|LVE|FH', urgot: 'TC|KF|LZ',
  varus: 'OC|KSE|B', vayne: 'C|LK|PD', veigar: 'BZ|KFD|O', velkoz: 'OB|ZSF|D', vex: 'BF|VDZ|E', vi: 'KVE|FB|T', viego: 'CV|BFH|L', viktor: 'ZBS|OCF|D',
  vladimir: 'FHB|CL|VT', volibear: 'TEV|FCL|H', warwick: 'KVH|ETF|C', monkeyking: 'EFV|TB|DL', xayah: 'C|DF|PEZ', xerath: 'OS|BKZ|D', xinzhao: 'EVT|FCD|PH', yasuo: 'CFV|DL|B',
  yone: 'VEC|FBL|K', yorick: 'LS|TZ|FH', yunara: 'C|S|F', yuumi: 'PHU|F|E', zaahen: '|TVC|F', zac: 'EVT|FD|PH', zed: 'BKV|L|F', zeri: 'C|VSL|F',
  ziggs: 'OSZ|BD|F', zilean: 'UPD|OHF|E', zoe: 'OKB||ZF', zyra: 'ZO|FCD|SE',
};
// movilidad que no es la convencional
export const NOTES = {
  yuumi: 'Movilidad condicionada: depende de ir enganchada a un aliado.',
  zaahen: 'Campeón reciente: funciones sin revisar a fondo.',
  taric: 'Protección y utilidad; no es una enchanter pura ni un iniciador principal.',
};

const LEVEL = [1, 0.5, 0.25]; // principal, secundaria, condicionada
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
