// Notas de parche oficiales: listado y análisis del HTML (no hay API ni RSS). Se leen del sitio público y se guardan en caché.
// El analizador depende de la estructura actual de la página (h2#patch-*, .patch-change-block, h3.change-title, h4.change-detail-title);
// si Riot la cambia, devuelve «sin cambios reconocidos» en vez de inventar nada.
const BASE = 'https://www.leagueoflegends.com';

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ', '&apos;': "'" };
const text = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&#x27;|&#039;/g, "'").replace(/&[a-z#0-9]+;/gi, (e) => ENT[e] ?? ENT[e.toLowerCase()] ?? e).replace(/\s+/g, ' ').trim();

// Más bajo es mejor en estas magnitudes (enfriamiento, coste, retraso…)
const LOWER_IS_BETTER = /enfriamiento|cooldown|coste|cost|man[aá]|recarga|tiempo de lanzamiento|cast time|retraso|delay|windup|cargado|energ[ií]a/i;
const num = (s) => { const m = String(s).replace(/&nbsp;/g, ' ').match(/-?\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : null; };

// 'up' (mejora), 'down' (empeora) o 'adj' (cambio sin dirección clara)
function classify(label, before, after) {
  const a = num(before), b = num(after);
  if (a === null || b === null || a === b) return 'adj';
  const better = b > a;
  return (LOWER_IS_BETTER.test(label) ? !better : better) ? 'up' : 'down';
}

function nextData(html) {
  const m = String(html).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch { return null; }
}

// Lista de parches a partir de la página de etiquetas: se usan los enlaces reales (los nombres no son uniformes)
function parseListing(html, locale) {
  const re = new RegExp(`/${locale}/news/game-updates/([a-z0-9-]*patch-(\\d+)-(\\d+)-notes)`, 'g');
  const seen = new Map();
  let m;
  while ((m = re.exec(html))) seen.set(`${m[2]}.${m[3]}`, { version: `${m[2]}.${m[3]}`, slug: m[1], sort: +m[2] * 1000 + +m[3] });
  return [...seen.values()].sort((a, b) => b.sort - a.sort);
}

const SECTIONS = { 'patch-champions': 'champions', 'patch-items': 'items', 'patch-runes': 'runes', 'patch-systems': 'systems' };

function parsePatch(html) {
  const out = { title: '', date: '', version: '', champions: [], items: [], runes: [], systems: [], ok: false };
  const d = nextData(html);
  const blades = d && d.props && d.props.pageProps && d.props.pageProps.page && d.props.pageProps.page.blades;
  if (!Array.isArray(blades)) return out;
  const head = blades.find((b) => b.type === 'articleMasthead');
  if (head) { out.title = text(head.title); out.date = String(head.publishDate || '').slice(0, 10); }
  const vm = out.title.match(/(\d+\.\d+)/); if (vm) out.version = vm[1];
  const rt = blades.find((b) => b.type === 'patchNotesRichText');
  const body = rt && rt.richText && rt.richText.body;
  if (!body) return out;

  // trocear por secciones h2 y por bloques de cambios
  const parts = body.split(/<h2 id="(patch-[^"]+)"/);
  for (let i = 1; i < parts.length; i += 2) {
    const kind = SECTIONS[parts[i]];
    if (!kind) continue;
    const blocks = parts[i + 1].split('<div class="patch-change-block').slice(1);
    for (const blk of blocks) {
      const t = blk.match(/<h3 class="change-title" id="patch-([^"]+)">([\s\S]*?)<\/h3>/);
      if (!t) continue;
      const alias = (blk.match(/\/champions\/([a-z0-9-]+)\//i) || [])[1] || '';
      const context = text((blk.match(/<blockquote class="blockquote context">([\s\S]*?)<\/blockquote>/) || [])[1]);
      const details = [];
      // tras el contexto: títulos de habilidad (h4), un posible párrafo que completa el título («/Peñascazo») y listas de cambios.
      // Objetos y runas llevan la lista directamente, sin título.
      const after = blk.includes('</blockquote>') ? blk.split('</blockquote>').slice(1).join('</blockquote>') : blk.slice(blk.indexOf('</h3>'));
      const tok = /<h4 class="change-detail-title[^"]*">([\s\S]*?)<\/h4>|<ul>([\s\S]*?)<\/ul>|<p>([\s\S]*?)<\/p>/g;
      let group = '', justH4 = false, m;
      while ((m = tok.exec(after))) {
        if (m[1] !== undefined) { group = text(m[1]); justH4 = true; continue; }
        if (m[3] !== undefined) { if (justH4) group += text(m[3]); justH4 = false; continue; }
        justH4 = false;
        const changes = [...m[2].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => x[1]).map((li) => {
          const raw = text(li), lm = li.match(/<strong>([\s\S]*?)<\/strong>\s*:\s*([\s\S]*)/);
          const label = lm ? text(lm[1]) : '';
          const rest = lm ? lm[2] : li;
          const parts2 = rest.split('⇒');
          const before = parts2.length > 1 ? text(parts2[0]) : '', after2 = parts2.length > 1 ? text(parts2.slice(1).join('⇒')) : text(rest);
          return { label, before, after: after2, raw, dir: parts2.length > 1 ? classify(label, before, after2) : 'adj' };
        });
        if (changes.length) details.push({ group, changes });
      }
      const dirs = details.flatMap((x) => x.changes.map((c) => c.dir));
      const up = dirs.filter((x) => x === 'up').length, down = dirs.filter((x) => x === 'down').length;
      out[kind].push({ id: t[1], name: text(t[2]), alias, context, details, dir: up && down ? 'mixed' : up ? 'up' : down ? 'down' : 'adj', up, down });
    }
  }
  out.ok = out.champions.length + out.items.length + out.runes.length + out.systems.length > 0;
  return out;
}

// ----- red (proceso principal) con caché en disco -----
async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'PremadeAnalytics/1.0 (uso personal)' }, redirect: 'follow' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}
module.exports = { classify, parseListing, parsePatch, text, get, BASE };
