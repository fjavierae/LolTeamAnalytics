// Enchanters de verdad (para «proteger al carry»): curan, ponen escudos o potencian a un aliado desde el support. La etiqueta «Support» de Riot no basta.
const set = (s) => new Set(s.split(' '));
export const ENCHANTERS = set('janna lulu soraka sona nami yuumi karma milio renata ivern seraphine');
export const idKey = (c) => String((c && c.id) || '').toLowerCase().replace(/[^a-z0-9]/g, '');
