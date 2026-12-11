// Música de fondo durante el champ select: un archivo de audio del propio usuario (carpeta «musica»), con fundidos.
// La app no incluye ni descarga ninguna pista: si no hay archivo, no suena nada.
import { S } from './core.js';

S.music = S.music || { on: true, vol: 0.35, found: null, name: '' };
let audio = null, url = null, loading = null, fade = null, playing = false;

async function load() {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null; // pruebas sin ventana
  if (audio) return audio;
  if (loading) return loading;
  loading = (async () => {
    const r = window.api && window.api.musicGet ? await window.api.musicGet().catch(() => null) : null;
    S.music.found = !!r; S.music.name = r ? r.name : '';
    if (!r) return null;
    url = URL.createObjectURL(new Blob([r.data]));
    audio = new Audio(url); audio.loop = true; audio.volume = 0;
    return audio;
  })();
  const a = await loading; loading = null; return a;
}
function ramp(a, to, ms, done) {
  if (fade) clearInterval(fade);
  const from = a.volume, t0 = Date.now();
  fade = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / ms);
    a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k >= 1) { clearInterval(fade); fade = null; if (done) done(); }
  }, 50);
}

// sube la música si hay champ select (y está activada); la baja al terminar
export async function musicSync(inSelect) {
  const want = !!(inSelect && S.music.on);
  if (want === playing) return;
  playing = want;
  const a = await load();
  if (!a) return;
  if (playing) { try { await a.play(); } catch { playing = false; return; } ramp(a, S.music.vol, 2200); }
  else ramp(a, 0, 1500, () => { if (!playing) a.pause(); });
}
export function musicVolume(v) { S.music.vol = v; if (audio && playing) { if (fade) { clearInterval(fade); fade = null; } audio.volume = v; } }
// botón «Probar»: suena unos segundos aunque no haya champ select
export async function musicTest() {
  const a = await load();
  if (!a) return false;
  playing = true;
  try { await a.play(); } catch { playing = false; return false; }
  ramp(a, S.music.vol, 800);
  setTimeout(() => { if (playing && !(S.lcu && S.lcu.state === 'select')) { playing = false; ramp(a, 0, 1200, () => a.pause()); } }, 8000);
  return true;
}
export const musicInfo = async () => { await load(); return S.music; };
export const musicState = () => ({ playing, paused: audio ? audio.paused : null, vol: audio ? +audio.volume.toFixed(2) : null, loop: audio ? audio.loop : null });
