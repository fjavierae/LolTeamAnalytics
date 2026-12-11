// Índice de grabaciones (JSON en la carpeta de datos del programa) y utilidades puras.
const fs = require('fs');
const path = require('path');

const loadIndex = (f) => { try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return Array.isArray(j) ? j : []; } catch { return []; } };
function saveIndex(f, list) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(list)); fs.renameSync(tmp, f); // escritura atómica
}
const newId = () => 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
const validId = (id) => /^r[a-z0-9]{3,20}$/.test(String(id));

// Grabaciones antiguas: no se borra nada que tenga notas o esté marcado para conservar
function oldRecordings(list, days, now = Date.now()) {
  if (!days || days <= 0) return [];
  const cut = now - days * 864e5;
  return list.filter((r) => r.startedAt < cut && !r.keep && !(r.notes && r.notes.length));
}

// Qué borrar para respetar «conservar N días» y «ocupar como mucho N bytes» (0 = sin límite).
// Primero lo que pasa de días; luego, las más antiguas hasta entrar en el límite. Nunca lo marcado «conservar», lo que tiene notas
// ni la grabación más reciente. `over` es lo que seguiría sobrando por esa causa.
function planPrune(list, { days = 0, maxBytes = 0, now = Date.now() } = {}) {
  const locked = (r) => r.keep || (r.notes && r.notes.length);
  const drop = new Set(oldRecordings(list, days, now));
  const left = list.filter((r) => !drop.has(r));
  let total = left.reduce((s, r) => s + (r.size || 0), 0);
  if (maxBytes > 0 && total > maxBytes) {
    const newest = left.reduce((b, r) => (!b || r.startedAt > b.startedAt ? r : b), null);
    for (const r of [...left].sort((a, b) => a.startedAt - b.startedAt)) {
      if (total <= maxBytes) break;
      if (locked(r) || r === newest) continue;
      drop.add(r); total -= r.size || 0;
    }
  }
  return { drop: [...drop], total, over: maxBytes > 0 ? Math.max(0, total - maxBytes) : 0 };
}

// Atajos para marcar momentos MIENTRAS se juega. Solo guardan la hora en el vídeo: no muestran nada en pantalla ni cuentan tiempos
// durante la partida (Riot no permite seguir los hechizos del rival en directo); el repaso se ve después, sobre la grabación.
const FOES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
const FOE_ES = { TOP: 'top', JUNGLE: 'jungla', MIDDLE: 'mid', BOTTOM: 'ADC', UTILITY: 'support' };
const markKeys = () => [
  ...FOES.map((role, i) => ({ accel: `Control+Alt+${i + 1}`, kind: 'flash', role })),
  ...FOES.map((role, i) => ({ accel: `Control+Alt+Shift+${i + 1}`, kind: 'spell', role })),
  { accel: 'Control+Alt+0', kind: 'review', role: '' },
];
function makeMark(kind, role, t) {
  const id = 'k' + Math.round(t * 10).toString(36) + (kind === 'review' ? 'r' : String(role).slice(0, 2).toLowerCase() + kind[0]);
  if (kind === 'review') return { id, t, type: 'review', rel: '', good: null, label: 'Revisar este momento' };
  if (!FOE_ES[role]) return null;
  return { id, t, type: 'spell', rel: '', good: null, spell: kind === 'flash' ? 'flash' : 'other', foe: role, label: `${kind === 'flash' ? 'Flash' : 'Hechizo'} del rival (${FOE_ES[role]})` };
}

// Cabecera HTTP Range → { start, end } o null si no es válida
function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (!m || size <= 0 || (m[1] === '' && m[2] === '')) return null;
  const start = m[1] === '' ? size - Math.min(+m[2], size) : +m[1];
  const end = m[1] === '' ? size - 1 : (m[2] === '' ? size - 1 : Math.min(+m[2], size - 1));
  if (!(start >= 0) || start > end || start >= size) return null;
  return { start, end };
}

module.exports = { loadIndex, saveIndex, newId, validId, oldRecordings, planPrune, markKeys, makeMark, parseRange };
