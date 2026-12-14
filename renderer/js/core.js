// Estado global y utilidades compartidas
export const S = {
  ver: '', champs: {}, byName: {}, profiles: [], matches: [], demo: false, platform: 'euw1',
  filters: { queue: 'all', min: 2, range: 'all', patch: 'all' }, runes: {}, items: {}, sync: { running: false, done: 0, total: 0 },
  view: 'today', player: 0, role: 'BOTTOM',
  accent: [], T: null,
};

export const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
export const ROLE_NAME = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' };
export const ROLE_ICON = { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'middle', BOTTOM: 'bottom', UTILITY: 'utility' };
export const QUEUES = { 420: 'Ranked Solo', 440: 'Ranked Flex', 400: 'Normal Draft', 430: 'Normal Blind', 700: 'Clash', 490: 'Quickplay', 480: 'Swiftplay', 450: 'ARAM' };
export const TIER_ES = { IRON: 'Hierro', BRONZE: 'Bronce', SILVER: 'Plata', GOLD: 'Oro', PLATINUM: 'Platino', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Maestro', GRANDMASTER: 'Gran Maestro', CHALLENGER: 'Aspirante' };

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const pct = (x, d = 0) => (isFinite(x) ? (x * 100).toFixed(d) + '%' : '–');
export const f1 = (x, d = 1) => (isFinite(x) ? x.toFixed(d) : '–');
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const DD = 'https://ddragon.leagueoflegends.com/cdn';
const CD = 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default';
// lo que ya no puede elegir esa casilla: baneos, campeones del rival y de los compañeros
export const takenFor = (draft, pi) => new Set([...(draft.bans || []), ...(draft.theirs || []), ...(draft.ours || []).filter((_, i) => i !== pi)].filter(Boolean));
export const champ = (id) => S.champs[id] || { id: 'Aatrox', name: 'Desconocido', key: id, tags: [] };
// quién es cada uno en una partida, por su campeón (para los textos del diagnóstico)
export const champLabel = (m) => (i) => champ(m.participants[i].championId).name;
export const champByName = (n) => Object.values(S.champs || {}).find((c) => c.name === n || c.id === n) || null;
export const champIcon = (id) => `${DD}/${S.ver}/img/champion/${champ(id).id}.png`;
export const splash = (id, kind = 'splash') => `${DD}/img/champion/${kind}/${champ(id).id}_0.jpg`;
// ---------- fiabilidad: intervalo de Wilson e insignias de muestra ----------
export function wilson(w, g, z = 1.96) {
  if (!g) return [0, 1];
  const p = w / g, d = 1 + (z * z) / g, c = p + (z * z) / (2 * g), m = z * Math.sqrt((p * (1 - p)) / g + (z * z) / (4 * g * g));
  return [(c - m) / d, (c + m) / d];
}
export function sampleBadge(w, g) {
  if (!g) return '';
  const [lo, hi] = wilson(w, g), pp = Math.round(((hi - lo) / 2) * 100);
  const cls = g < 5 ? 'low' : g < 12 ? 'mid' : 'ok', txt = g < 5 ? 'muy baja' : g < 12 ? 'baja' : 'razonable';
  return `<i class="sb ${cls}" title="Muestra ${txt} (${g} partidas): el win rate real podría estar entre ${Math.round(lo * 100)}% y ${Math.round(hi * 100)}%">±${pp}</i>`;
}

// ---------- ayuda de métricas (tooltips) ----------
export const TIPS = {
  'Partidas': 'Partidas analizadas en su línea con los filtros actuales.',
  'Win rate': 'Porcentaje de victorias. Con pocas partidas es poco fiable: mira la insignia ±.',
  'KDA': '(Kills + asistencias) / muertes. Más de 3 es sólido; lo importante es no morir de más.',
  'K / D / A': 'Media de kills, muertes y asistencias por partida.',
  'CS / min': 'Súbditos y monstruos por minuto. Referencia: ~7 en línea, ~5,5 en jungla y ~1,2 en support.',
  'Daño / min': 'Daño a campeones por minuto. Depende mucho del rol: compáralo con tu línea.',
  'Visión / min': 'Puntuación de visión por minuto. Referencia: ~0,9 en línea, ~1,1 jungla, ~2,5 support.',
  'Particip. en kills': 'Porcentaje de las kills del equipo en las que participas (kills + asistencias).',
  'Partidas premade': 'Partidas con al menos el número de jugadores del equipo que marca el filtro Premade ≥.',
  'KDA del equipo': 'KDA conjunto de los cinco en las partidas premade.',
  'Duración media': 'Duración media de las partidas premade analizadas.',
  'Racha actual': 'Victorias o derrotas seguidas en las últimas partidas premade.',
  'Mejor dúo': 'Pareja de jugadores con mejor win rate jugando juntos (mínimo 3 partidas).',
  'Oro @10': 'Diferencia de oro con tu rival directo a los 10 minutos.',
  'Oro @15': 'Diferencia de oro con tu rival directo a los 15 minutos. Cerca de 0 es una línea igualada.',
  'CS @15': 'Diferencia de súbditos con tu rival directo a los 15 minutos.',
  'Línea perdida': 'Partidas en las que llegas al minuto 15 con 500 de oro o más de desventaja frente a tu rival.',
};
export const tipAttr = (label) => (TIPS[label] ? ` data-tip="${TIPS[label].replace(/"/g, '&quot;')}"` : '');

export const COACH_MOODS = ['talk', 'laugh', 'think', 'angry', 'shock', 'smug', 'cry', 'hype'];
export const coachImg = (m) => `assets/coach/${COACH_MOODS.includes(m) ? m : 'talk'}.png`;
export const profileIcon = (id) => `${DD}/${S.ver}/img/profileicon/${id}.png`;
export const roleIconUrl = (r) => `${CD}/svg/position-${ROLE_ICON[r] || 'middle'}.svg`;
export const rankEmblem = (tier) => `https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-shared-components/global/default/${String(tier).toLowerCase()}.png`;

const ROLE_SVG = {"TOP":"<path opacity=\"0.45\" fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M21,14H14v7h7V14Zm5-3V26L11.014,26l-4,4H30V7.016Z\"/><polygon fill=\"currentColor\" points=\"4 4 4.003 28.045 9 23 9 9 23 9 28.045 4.003 4 4\"/>","JUNGLE":"<path fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M25,3c-2.128,3.3-5.147,6.851-6.966,11.469A42.373,42.373,0,0,1,20,20a27.7,27.7,0,0,1,1-3C21,12.023,22.856,8.277,25,3ZM13,20c-1.488-4.487-4.76-6.966-9-9,3.868,3.136,4.422,7.52,5,12l3.743,3.312C14.215,27.917,16.527,30.451,17,31c4.555-9.445-3.366-20.8-8-28C11.67,9.573,13.717,13.342,13,20Zm8,5a15.271,15.271,0,0,1,0,2l4-4c0.578-4.48,1.132-8.864,5-12C24.712,13.537,22.134,18.854,21,25Z\"/>","MIDDLE":"<path opacity=\"0.45\" fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M30,12.968l-4.008,4L26,26H17l-4,4H30ZM16.979,8L21,4H4V20.977L8,17,8,8h8.981Z\"/><polygon fill=\"currentColor\" points=\"25 4 4 25 4 30 9 30 30 9 30 4 25 4\"/>","BOTTOM":"<path opacity=\"0.45\" fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M13,20h7V13H13v7ZM4,4V26.984l3.955-4L8,8,22.986,8l4-4H4Z\"/><polygon fill=\"currentColor\" points=\"29.997 5.955 25 11 25 25 11 25 5.955 29.997 30 30 29.997 5.955\"/>","UTILITY":"<path fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M26,13c3.535,0,8-4,8-4H23l-3,3,2,7,5-2-3-4h2ZM22,5L20.827,3H13.062L12,5l5,6Zm-5,9-1-1L13,28l4,3,4-3L18,13ZM11,9H0s4.465,4,8,4h2L7,17l5,2,2-7Z\"/>"};
export const roleGlyph = (r, cls = '') => `<svg class="role-ico ${cls}" viewBox="0 0 34 34" aria-label="${ROLE_NAME[r] || r}">${ROLE_SVG[r] || ROLE_SVG.MIDDLE}</svg>`;
export const cimg = (id, cls = '') => `<img class="cimg ${cls}" src="${champIcon(id)}" alt="${esc(champ(id).name)}" title="${esc(champ(id).name)}" loading="lazy">`;
export const pimg = (pi, cls = '') => `<img class="pimg ${cls}" src="${profileIcon(S.profiles[pi].iconId)}" alt="">`;

export const pname = (pi) => S.profiles[pi].gameName;
// El orden de los jugadores es fijo (lo usan los datos guardados) y su posición habitual puede cambiar: para ir de línea a jugador, o pintarlos de Top a Support
export const playerAt = (r) => { const i = S.profiles.findIndex((p) => p.role === ROLES[r]); return i < 0 ? r : i; };
export const roleOrder = () => S.profiles.map((_, i) => i).sort((a, b) => ROLES.indexOf(S.profiles[a].role) - ROLES.indexOf(S.profiles[b].role));
export const rankOf = (p) => (p.ranks || []).find((r) => r.queue === 'RANKED_SOLO_5x5') || (p.ranks || []).find((r) => r.queue === 'RANKED_FLEX_SR') || null;
export const rankLabel = (r) => (r ? `${TIER_ES[r.tier] || r.tier}${['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(r.tier) ? '' : ' ' + r.rank}` : 'Sin clasificar');

export function ago(ts) {
  const d = (Date.now() - ts) / 86400000;
  if (d < 1) { const h = Math.max(1, Math.round(d * 24)); return `hace ${h} h`; }
  if (d < 2) return 'ayer';
  if (d < 30) return `hace ${Math.floor(d)} días`;
  return new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// Color de acento extraído de la splash del campeón
const palCache = (() => { try { return JSON.parse(localStorage.getItem('pal2') || '{}'); } catch { return {}; } })();
export function palette(id) {
  if (palCache[id]) return Promise.resolve(palCache[id]);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = 40; c.height = 22;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, 40, 22);
        const d = x.getImageData(0, 0, 40, 22).data;
        let r = 0, g = 0, b = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
          const sat = mx ? (mx - mn) / mx : 0, wt = sat * sat * (mx / 255);
          r += d[i] * wt; g += d[i + 1] * wt; b += d[i + 2] * wt; w += wt;
        }
        let col = w > 0.5 ? [r / w, g / w, b / w] : [200, 170, 110];
        const [h, s, l] = rgb2hsl(...col);
        const out = hsl2hex(h, clamp(s, 0.55, 0.9), clamp(l, 0.52, 0.64));
        palCache[id] = out;
        try { localStorage.setItem('pal2', JSON.stringify(palCache)); } catch { /* ignore */ }
        resolve(out);
      } catch { resolve('#5b9cf6'); }
    };
    img.onerror = () => resolve('#5b9cf6');
    img.src = splash(id);
  });
}
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hsl2hex(h, s, l) {
  const f = (n) => { const k = (n + h * 12) % 12; const a = s * Math.min(l, 1 - l); const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
}
