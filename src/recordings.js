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

// Cabecera HTTP Range → { start, end } o null si no es válida
function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (!m || size <= 0 || (m[1] === '' && m[2] === '')) return null;
  const start = m[1] === '' ? size - Math.min(+m[2], size) : +m[1];
  const end = m[1] === '' ? size - 1 : (m[2] === '' ? size - 1 : Math.min(+m[2], size - 1));
  if (!(start >= 0) || start > end || start >= size) return null;
  return { start, end };
}

module.exports = { loadIndex, saveIndex, newId, validId, oldRecordings, parseRange };
