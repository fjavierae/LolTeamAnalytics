// Entorno de pruebas: datos DEMO + campeones falsos, sin Electron ni navegador.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

const NAMES = {
  TOP: ['Ornn', 'Sett', 'Camille', 'Jax', 'Aatrox', 'Malphite', 'KSante', 'Fiora', 'Gnar', 'Renekton'],
  JUNGLE: ['LeeSin', 'Viego', 'Elise', 'Graves', 'Sejuani', 'Nidalee', 'Khazix', 'Vi', 'Nocturne', 'Amumu'],
  MIDDLE: ['Ahri', 'Sylas', 'Viktor', 'Orianna', 'Syndra', 'Zed', 'Akali', 'Yasuo', 'Lux', 'Azir'],
  BOTTOM: ['Jinx', 'Kaisa', 'Ezreal', 'Jhin', 'Caitlyn', 'Ashe', 'Vayne', 'Draven', 'Xayah', 'Lucian'],
  UTILITY: ['Lulu', 'Nautilus', 'Thresh', 'Leona', 'Rakan', 'Karma', 'Yuumi', 'Pyke', 'Braum', 'Alistar'],
};
const TANKS = new Set(['Ornn', 'Malphite', 'Sejuani', 'Amumu', 'Nautilus', 'Leona', 'Braum', 'Alistar']);
const TAGS = { TOP: 'Fighter', JUNGLE: 'Fighter', MIDDLE: 'Mage', BOTTOM: 'Marksman', UTILITY: 'Support' };

export async function setup() {
  const core = await import('../renderer/js/core.js');
  const { S } = core;
  S.ver = '16.23.1';
  S.champs = {};
  let key = 1;
  for (const [role, list] of Object.entries(NAMES)) {
    for (const id of list) { S.champs[key] = { key, id, name: id, nameEn: id, tags: [TANKS.has(id) ? 'Tank' : TAGS[role]] }; key++; }
  }
  const { makeDemo } = await import('../renderer/js/demo.js');
  const data = makeDemo();
  S.profiles = data.profiles;
  S.matches = data.matches;
  S.demo = true;
  S.filters = { queue: 'all', min: 2, range: 'all', patch: 'all' };
  const A = await import('../renderer/js/analytics.js');
  A.prepare();
  A.compute();
  const C = await import('../renderer/js/coach.js');
  S.C = C.computeCoach();
  return { S, core, A, C };
}
