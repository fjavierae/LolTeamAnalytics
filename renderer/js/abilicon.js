// Icono de una habilidad (Data Dragon) con su tecla encima
import { esc } from './core.js';

export function abilityIcon(d, s, cls = '') {
  const passive = !s.key || s.key === 'P', ver = d && d.version;
  const src = s.img && ver ? `https://ddragon.leagueoflegends.com/cdn/${esc(ver)}/img/${passive ? 'passive' : 'spell'}/${esc(s.img)}` : '';
  return `<span class="abi ${cls}" title="${esc(s.name)}">${src ? `<img src="${src}" alt="${esc(s.name)}">` : ''}<i>${passive ? 'P' : s.key}</i></span>`;
}
