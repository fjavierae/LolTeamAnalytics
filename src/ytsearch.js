// Vídeos de un matchup en YouTube: se buscan al abrirlo (hay miles de cruces) y solo valen los que nombran a los dos campeones.
'use strict';

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// «Nunu y Willump» o «Renata Glasc» se escriben casi siempre por la primera palabra
const aliases = (name) => [...new Set([norm(name), norm(String(name).split(/ y | & /)[0]), norm(name).replace(/ /g, '')])].filter(Boolean);
const seconds = (t) => String(t || '0').split(':').reduce((a, x) => a * 60 + +x, 0);

// los resultados vienen dentro de la propia página, en el objeto ytInitialData
function parseResults(html) {
  const m = String(html).match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!m) return null;
  const out = [];
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    const v = o.videoRenderer;
    if (v && /^[\w-]{11}$/.test(v.videoId)) out.push({ id: v.videoId, title: (v.title?.runs || []).map((x) => x.text).join(''), by: v.ownerText?.runs?.[0]?.text || '', secs: seconds(v.lengthText?.simpleText) });
    for (const k in o) walk(o[k]);
  })(JSON.parse(m[1]));
  return out;
}

// «A vs B» (o al revés), con como mucho dos palabras entre cada nombre y el «vs»; fuera Wild Rift y los cortos
function matchupOnly(list, a, b, max = 4) {
  const A = `(?:${aliases(a).join('|')})`, B = `(?:${aliases(b).join('|')})`, gap = '(?: [a-z0-9]+){0,2}';
  const re = new RegExp(`(^| )(?:${A}${gap} (?:vs|versus|contra|v) (?:[a-z0-9]+ ){0,2}${B}|${B}${gap} (?:vs|versus|contra|v) (?:[a-z0-9]+ ){0,2}${A})( |$)`);
  const es = (v) => (/(^| )(como|contra|guia|ganar|ganarle|jugar|jugando|mi|por que|linea)( |$)/.test(norm(v.title)) ? 0 : 1);
  // primero los que parecen en español; dentro de cada grupo, el orden de YouTube
  return list.filter((v) => re.test(norm(v.title)) && !/wild ?rift/i.test(v.title + ' ' + v.by) && v.secs >= 60).sort((x, y) => es(x) - es(y)).slice(0, max);
}

async function searchMatchup(a, b, fetcher = fetch) {
  const url = 'https://www.youtube.com/results?hl=es&search_query=' + encodeURIComponent(`${a} vs ${b} league of legends`);
  const res = await fetcher(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'es-ES,es', Cookie: 'SOCS=CAI' } });
  const list = res.ok ? parseResults(await res.text()) : null;
  if (!list) throw new Error('YouTube no ha respondido como se esperaba.');
  return matchupOnly(list, a, b).map(({ id, title, by }) => ({ id, title, by }));
}

module.exports = { parseResults, matchupOnly, searchMatchup };
