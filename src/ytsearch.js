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
    if (v && /^[\w-]{11}$/.test(v.videoId)) out.push({ id: v.videoId, title: (v.title?.runs || []).map((x) => x.text).join(''), by: v.ownerText?.runs?.[0]?.text || '', secs: seconds(v.lengthText?.simpleText), years: +(/(\d+) años?/.exec(v.publishedTimeText?.simpleText || '')?.[1] || 0) });
    for (const k in o) walk(o[k]);
  })(JSON.parse(m[1]));
  return out;
}

// Repeticiones de partidas y vídeos en inglés: no explican el cruce a quien los va a ver
const REPLAY = /replays?|vods?|one ?trick|(challenger|grandmaster|master|diamond) .*patch|patch \d|\d+ \d+ \d+|full (game|gameplay)/;
const ENGLISH = /(^| )(how|guide|the|vs the|beat|beats|against|with|win|wins|best|season|gameplay|matchup guide|tips|lane)( |$)/;
const SPANISH = /(^| )(como|contra|guia|ganar|ganarle|ganas|jugar|jugando|juega|mi|por que|porque|linea|el|la|con|no|para|asi|counter de)( |$)/;

// «A vs B» (o al revés), con como mucho dos palabras entre cada nombre y el «vs»; fuera Wild Rift, cortos, antiguos, repeticiones e inglés
// Los canales «domisumReplay: Campeón» suben partidas de alto elo tituladas «A vs B (TOP) | …»: son repeticiones, pero son justo lo que se busca de cada cruce
const isDom = (v) => /^domisumreplay/.test(norm(v.by).replace(/ /g, ''));
function matchupOnly(list, a, b, max = 4, maxDom = 3) {
  const A = `(?:${aliases(a).join('|')})`, B = `(?:${aliases(b).join('|')})`, gap = '(?: [a-z0-9]+){0,2}', vs = '(?:vs|versus|contra|v|con)';
  const re = new RegExp(`(^| )(?:${A}${gap} ${vs} (?:[a-z0-9]+ ){0,2}${B}|${B}${gap} ${vs} (?:[a-z0-9]+ ){0,2}${A})( |$)`);
  const es = (v) => (SPANISH.test(norm(v.title)) ? 0 : 1);
  const ok = (v) => {
    const t = norm(v.title), all = norm(v.title + ' ' + v.by);
    if (isDom(v)) return re.test(t) && v.secs >= 60;
    return re.test(t) && !/wild ?rift/.test(all) && !REPLAY.test(all) && !(ENGLISH.test(t) && !SPANISH.test(t)) && v.secs >= 60 && !(v.years >= 5); // lo muy antiguo ya no vale
  };
  // primero los que están claramente en español; dentro de cada grupo, el orden de YouTube
  const good = list.filter(ok);
  return [...good.filter(isDom).slice(0, maxDom), ...good.filter((v) => !isDom(v)).sort((x, y) => es(x) - es(y)).slice(0, max)];
}

// dos búsquedas de explicaciones en español (una sola devuelve casi todo repeticiones) y una por cada canal domisumReplay de los dos campeones
// en la app se pasa net.fetch (Chromium), que guarda las cookies: sin ellas YouTube a veces redirige en bucle
async function searchMatchup(a, b, fetcher = fetch) {
  const get = async (q) => {
    const res = await fetcher('https://www.youtube.com/results?hl=es&gl=ES&search_query=' + encodeURIComponent(q), { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'es-ES,es', Cookie: 'SOCS=CAI' } });
    const list = res.ok ? parseResults(await res.text()) : null;
    if (!list) throw new Error('YouTube no ha respondido como se esperaba.');
    return list;
  };
  const page = async (q) => { for (let i = 0; ; i++) { try { return await get(q); } catch (e) { if (i >= 2) throw e; await new Promise((r) => setTimeout(r, 400 * (i + 1))); } } }; // hasta tres intentos
  const found = await Promise.allSettled([page(`como ganar con ${a} contra ${b} lol`), page(`${a} vs ${b} guía español lol`), page(`domisumReplay: ${a} ${a} vs ${b}`), page(`domisumReplay: ${b} ${b} vs ${a}`)]);
  if (found.every((x) => x.status === 'rejected')) throw found[0].reason; // con que responda una, vale
  const partial = found.some((x) => x.status === 'rejected'); // falta alguna búsqueda: el resultado vale, pero no conviene guardarlo
  const seen = new Map(found.flatMap((x) => x.value || []).map((v) => [v.id, v]));
  const list = matchupOnly([...seen.values()], a, b).map(({ id, title, by }) => ({ id, title, by }));
  Object.defineProperty(list, 'partial', { value: partial });
  return list;
}

module.exports = { parseResults, matchupOnly, searchMatchup };
