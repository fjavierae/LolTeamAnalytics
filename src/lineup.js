// Banquillo: los cinco puestos del equipo son fijos (Top … Support); la «alineación» dice qué suplente ocupa cuál hoy.
const keyOf = (p) => `${p.gameName}#${p.tagLine}`.toLowerCase();

// starters: los cinco titulares; bench: suplentes; lineup: cinco entradas («nombre#tag» de un suplente, o nada = titular).
// Cada suplente ocupa como mucho un puesto y juega con la posición de ese puesto.
function seat(starters, bench, lineup) {
  const used = new Set();
  return (starters || []).map((p, i) => {
    const want = String((lineup && lineup[i]) || '').toLowerCase();
    const sub = want && (bench || []).find((b) => keyOf(b) === want);
    if (!sub || used.has(want)) return p;
    used.add(want);
    return { ...sub, role: p.role, sub: true };
  });
}

module.exports = { seat, keyOf };
