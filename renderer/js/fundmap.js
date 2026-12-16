// Mapa real de la Grieta para Fundamentos (tu base abajo a la izquierda, la rival arriba a la derecha).
// Resalta la línea elegida (o la jungla) y, si se indica la etapa, dónde se juega en ella. Coordenadas en porcentaje.
const LANES = {
  TOP: 'M9,84 L9,10 L84,9',
  MIDDLE: 'M17,83 L83,17',
  BOTTOM: 'M15,92 L90,92 L92,16',
};
LANES.UTILITY = LANES.BOTTOM;
const JUNGLE = ['M15,22 L44,48 L15,78 Z', 'M22,88 L50,58 L78,88 Z', 'M85,22 L56,50 L85,78 Z', 'M22,12 L50,42 L78,12 Z'];
// dónde se juega cada etapa en cada línea
const SPOT = {
  TOP: { early: [9, 66], mid: [10, 14], late: [52, 9] },
  JUNGLE: { early: [26, 58], mid: [38, 38], late: [72, 46] },
  MIDDLE: { early: [32, 68], mid: [50, 50], late: [68, 32] },
  BOTTOM: { early: [36, 92], mid: [62, 72], late: [92, 52] },
  UTILITY: { early: [36, 92], mid: [62, 72], late: [92, 52] },
};
export const MAP_IMG = 'assets/map_real.jpg';

// sitios para las situaciones (tu base abajo a la izquierda)
export const PLACES = {
  base: [14, 86], top: [10, 30], toplow: [28, 46], mid: [44, 56], midtower: [62, 38], bot: [62, 91],
  drake: [67, 70], baron: [34, 30], herald: [34, 30],
};
const OBJ = { drake: 'Dragón', baron: 'Barón', herald: 'Heraldo', midtower: 'Torre' };

// mapa de una situación: dónde estás tú y qué está en juego
export function caseMap({ me, obj }, size = 150) {
  const [x, y] = PLACES[me], o = PLACES[obj];
  const pin = (px, py, cls, text) => `<circle cx="${px}" cy="${py}" r="5" class="${cls}"/><text x="${px}" y="${py - 8}" class="tag">${text}</text>`;
  return `<svg class="fu-map fu-cmap" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="Mapa de la situación">
    <image href="${MAP_IMG}" x="0" y="0" width="100" height="100"/><rect width="100" height="100" class="dim"/>
    ${o ? pin(o[0], o[1], 'obj', OBJ[obj]) : ''}${pin(x, y, 'me', 'Tú')}
  </svg>`;
}

export function riftMap(role, phase, size = 220) {
  const jg = role === 'JUNGLE', lane = LANES[role], spot = (SPOT[role] || {})[phase];
  return `<svg class="fu-map" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="Mapa de la Grieta con la línea resaltada">
    <image href="${MAP_IMG}" x="0" y="0" width="100" height="100"/><rect width="100" height="100" class="dim"/>
    ${jg ? JUNGLE.map((p) => `<path d="${p}" class="jg"/>`).join('') : ''}
    ${lane ? `<path d="${lane}" class="lane"/>` : ''}
    ${spot ? `<circle cx="${spot[0]}" cy="${spot[1]}" r="9" class="spot"/><circle cx="${spot[0]}" cy="${spot[1]}" r="3" class="spot-c"/>` : ''}
  </svg>`;
}
