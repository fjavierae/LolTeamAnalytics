// Emblemas propios de cada composición (dibujados para la app): hexágono con su símbolo y su color.
const HEX = '28,2 53,16.5 53,45.5 28,60 3,45.5 3,16.5';
const F = 'fill="currentColor" stroke="none"';
export const COMP_ICONS = {
  // dos espadas cruzadas: pelea 5v5
  engage: ['#ff8a3d', `<path d="M12 11h6l18 19-5 5-19-18z"/><path d="M36 11h-6L12 30l5 5 19-18z"/><path d="M28 38l10-10M33 33l6 7M20 38L10 28M15 33l-6 7"/>`],
  // arco tensado con la flecha lejos: desgaste a distancia
  poke: ['#3fd0f5', `<path d="M15 7c19 5 19 29 0 34"/><path d="M15 7v34" stroke-width="1.6"/><path d="M6 24h36M35 17l7 7-7 7M6 24l5-5M6 24l5 5"/>`],
  // escudo con la gema del carry dentro
  protect: ['#e9c66b', `<path d="M24 6l15 6v11c0 10-6 16-15 20C15 39 9 33 9 23V12z"/><path d="M24 15l7 8-7 11-7-11z" ${F}/>`],
  // mira: cazar al que se separa
  pick: ['#c77dff', `<circle cx="24" cy="24" r="12"/><path d="M24 5v11M24 32v11M5 24h11M32 24h11"/><circle cx="24" cy="24" r="3.5" ${F}/>`],
  // doble galón que cae sobre el objetivo
  dive: ['#ff5470', `<path d="M12 7l12 11L36 7M12 18l12 11 12-11"/><path d="M24 31l6 6-6 6-6-6z" ${F}/><path d="M8 37h5M35 37h5"/>`],
  // el camino que se bifurca en dos líneas
  split: ['#5fe0a0', `<path d="M24 42V29L11 16M24 29l13-13"/><path d="M10 26V15h11M27 15h11v11"/><circle cx="24" cy="42" r="3" ${F}/>`],
  // escalones que suben: cuanto más tarde, mejor
  scale: ['#8fb4ff', `<path d="M9 41v-8h8v8zM20 41V26h8v15zM31 41V19h8v22z" ${F}/><path d="M7 24l13-12 6 5L38 7M29 6h10v10"/>`],
  // estallido: todas las ultis a la vez
  wombo: ['#ffd23f', `<path d="M24 4l4.5 11.5L40 9l-5 12 10 4-11.5 4L38 42l-11-7.500L21 44l-2-12-12 4 7-10L4 20l13-3-3-11 8.500 8z"/><circle cx="24" cy="25" r="5" ${F}/>`],
  // gota con la cruz: aguantar curándose
  sustain: ['#7ee06a', `<path d="M24 5S11 21 11 30a13 13 0 0026 0C37 21 24 5 24 5z"/><path d="M24 23v14M17 30h14" stroke-width="4"/>`],
  // balanza
  balanced: ['#cdd6df', `<path d="M24 8v32M10 14h28M16 41h16"/><path d="M10 14L4 28h12zM38 14l-6 14h12z"/><circle cx="24" cy="8" r="3" ${F}/>`],
};

export function compIcon(id, cls = '') {
  const c = COMP_ICONS[id];
  if (!c) return '';
  return `<svg class="ci ${cls}" viewBox="0 0 56 62" style="color:${c[0]}" aria-hidden="true"><polygon points="${HEX}" class="ci-hex" stroke="currentColor"/><g transform="translate(10 12) scale(.75)" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${c[1]}</g></svg>`;
}
