// Hechizos de invocador del rival, para mirarlos en otra pantalla en vez de escribirlos en el chat.
// Es un seguimiento MANUAL: la app no lee nada del juego para esto; tú marcas cuándo se gastó un hechizo (clic o atajo) y aquí corre la cuenta atrás.
import { S, ROLES, ROLE_NAME, esc, champ, cimg, mmss, roleGlyph } from './core.js';

// reutilización base en segundos (aproximada: cambia con los parches)
export const SPELLS = { flash: ['Flash', 300], ignite: ['Ignite', 180], teleport: ['Teleport', 360], heal: ['Curar', 240], barrier: ['Barrera', 180], exhaust: ['Extenuación', 210], cleanse: ['Limpiar', 210], ghost: ['Fantasmal', 210], smite: ['Aplastar', 90] };
const OTHER = { TOP: 'teleport', JUNGLE: 'smite', MIDDLE: 'ignite', BOTTOM: 'heal', UTILITY: 'ignite' };
const HASTE = { boots: 10, rune: 18 }; // Botas de Lucidez y Perspicacia cósmica

const U = (S.sp = S.sp || { rows: ROLES.map((r) => ({ other: OTHER[r], boots: false, rune: false, f: null, o: null })), clock: null, on: null });
export const cooldown = (spell, row) => Math.round((SPELLS[spell][1] * 100) / (100 + (row.boots ? HASTE.boots : 0) + (row.rune ? HASTE.rune : 0)));
const gameNow = () => (U.clock ? U.clock.g + (Date.now() - U.clock.at) / 1000 : null);

function start(i, which, g) {
  const row = U.rows[i], spell = which === 'f' ? 'flash' : row.other, secs = cooldown(spell, row), now = g ?? gameNow();
  row[which] = { end: Date.now() + secs * 1000, back: now == null ? null : Math.round(now + secs), spell };
}

// ---------- acciones ----------
export async function spellAction(a) {
  const [k, v] = a.split(':'), i = +v;
  if (k === 'enable') { await window.api.setConfig({ spellTimers: true }); U.on = true; }
  else if (k === 'disable') { await window.api.setConfig({ spellTimers: false }); U.on = false; }
  else if (k === 'f' || k === 'o') { const row = U.rows[i]; if (row && row[k] && row[k].end > Date.now()) row[k] = null; else if (row) start(i, k); } // un segundo clic lo cancela
  else if (k === 'boots' || k === 'rune') { const row = U.rows[i]; if (row) row[k] = !row[k]; }
  else if (k === 'reset') U.rows.forEach((r) => { r.f = null; r.o = null; });
}
export function spellSelect(i, spell) { const row = U.rows[i]; if (row && SPELLS[spell] && spell !== 'flash') { row.other = spell; row.o = null; } }
// Lo que el juego enseña de cada rival (posición, hechizos, botas): rellena su fila. Si no dice la posición, se busca por el campeón del draft.
const sameChamp = (id, name) => !!id && champ(id) && String(champ(id).id).toLowerCase() === String(name).toLowerCase();
export function spellFoes(list) {
  for (const f of list || []) {
    let i = ROLES.indexOf(f.pos);
    if (i < 0) i = ((S.draft && S.draft.theirs) || []).findIndex((id) => sameChamp(id, f.champ));
    if (i < 0) continue;
    const row = U.rows[i], other = (f.spells || []).find((s) => s !== 'flash' && SPELLS[s]);
    if (other && row.other !== other) { row.other = other; row.o = null; }
    row.boots = !!f.boots; row.insp = !!f.insp; row.champ = f.champ; row.auto = true;
  }
}
const champByRaw = (name) => Object.values(S.champs || {}).find((c) => String(c.id).toLowerCase() === String(name).toLowerCase());
// aviso desde el atajo del teclado (proceso principal): g = reloj de la partida en ese momento
export function spellMark({ kind, role, g }) {
  const i = ROLES.indexOf(role);
  if (i < 0) return;
  U.clock = { g, at: Date.now() };
  start(i, kind === 'flash' ? 'f' : 'o', g);
}

// ---------- vista ----------
const label = (t) => {
  if (!t) return ['', 'Marcar al gastarlo'];
  const left = Math.ceil((t.end - Date.now()) / 1000);
  if (left <= 0) return ['up', 'Disponible'];
  return [left <= 15 ? 'soon' : 'run', `${mmss(left)}${t.back != null ? ` · vuelve ${mmss(t.back)}` : ''}`];
};
function spellBtn(i, which, name) {
  const t = U.rows[i][which], [cls, txt] = label(t);
  return `<button class="spl-b ${cls}" data-sp="${which}:${i}" title="${t && cls !== 'up' ? 'Pulsa otra vez para cancelarlo' : 'Pulsa cuando lo gaste'}"><b>${esc(name)}</b><span class="spl-t" data-which="${which}" data-row="${i}">${esc(txt)}</span></button>`;
}
export function spellsView() {
  const on = U.on ?? !!(S.rc && S.rc.status && S.rc.status.cfg && S.rc.status.cfg.spells);
  if (!on) {
    return `<section class="panel"><header><h3>Hechizos rivales</h3></header><div class="spl-off">
      <p>Aquí marcas cuándo un rival gasta Flash (u otro hechizo) y la app te cuenta cuándo vuelve, para tenerlo en tu segunda pantalla sin escribirlo en el chat.</p>
      <p class="hint"><b>Léelo antes de activarlo:</b> las normas de Riot para aplicaciones no permiten seguir los hechizos del rival en tiempo real. Aquí la app no lee nada del juego ni dibuja nada en él: eres tú quien marca cada uso, como apuntarlo en un papel. Actívalo solo si lo aceptas; está desactivado por defecto.</p>
      <button class="btn primary" data-sp="enable">Activar</button></div></section>`;
  }
  const rows = ROLES.map((r, i) => {
    const row = U.rows[i], seen = row.champ && champByRaw(row.champ), id = (S.draft && S.draft.theirs && S.draft.theirs[i]) || (seen ? +seen.key : 0);
    const opts = Object.entries(SPELLS).filter(([k]) => k !== 'flash').map(([k, [n]]) => `<option value="${k}" ${row.other === k ? 'selected' : ''}>${n}</option>`).join('');
    return `<div class="spl-row"><div class="spl-who">${id ? cimg(id, 'md') : roleGlyph(r, 'md')}<span><b>${esc(id ? champ(id).name : ROLE_NAME[r])}</b><small>${esc(ROLE_NAME[r])} rival</small></span></div>
      ${spellBtn(i, 'f', 'Flash')}
      <div class="spl-o"><select class="sel xs" data-spsel="${i}" title="Su otro hechizo">${opts}</select>${spellBtn(i, 'o', SPELLS[row.other][0])}</div>
      <div class="spl-h"><button class="chip2 ${row.boots ? 'good' : 'mute'}" data-sp="boots:${i}" title="Botas de Lucidez: −10 % de reutilización (aprox.)${row.auto ? ' · se rellena solo con lo que ves en la partida' : ''}">Botas</button><button class="chip2 ${row.rune ? 'good' : row.insp ? 'warn' : 'mute'}" data-sp="rune:${i}" title="Perspicacia cósmica: −18 % (aprox.).${row.insp ? ' Lleva el árbol Inspiración: puede tenerla, el juego no dice la runa exacta.' : ''}">${row.insp && !row.rune ? 'Perspicacia ?' : 'Perspicacia'}</button></div></div>`;
  }).join('');
  return `<section class="panel"><header><h3>Hechizos rivales</h3><span>${U.clock ? 'Reloj de la partida: ' + mmss(Math.round(gameNow())) : 'Sin partida en curso'}</span></header>
    <div class="spl-list">${rows}</div>
    <div class="btns"><button class="btn" data-sp="reset">Limpiar todo</button><button class="btn" data-sp="disable">Desactivar</button></div>
    <p class="hint">Pulsa el botón cuando veas que lo gastan, o usa los atajos con la partida en marcha: <b>Ctrl+Alt+1…5</b> Flash del rival de top, jungla, mid, ADC y support · <b>Ctrl+Alt+Mayús+1…5</b> su otro hechizo. «Vuelve» es la hora de la partida en la que lo tendrá de nuevo (la que puedes decir en el chat). Tiempos base aproximados: cambian con los parches. Con la partida en marcha, su otro hechizo y las Botas de Lucidez se rellenan solos con lo que enseña la tabla de puntuación; la runa no la da el juego, así que Perspicacia cósmica se marca a mano (si lleva el árbol Inspiración sale «Perspicacia ?»).</p></section>`;
}

// después de pintar: la cuenta atrás se actualiza cada segundo sin repintar todo, y el reloj de la partida se pide a la app cada pocos segundos
let tick = null, poll = null;
export function spellsAfter(rerender) {
  if (!tick) tick = setInterval(() => {
    for (const el of document.querySelectorAll('.spl-t')) {
      const [cls, txt] = label(U.rows[+el.dataset.row][el.dataset.which]);
      el.textContent = txt; el.parentElement.className = 'spl-b ' + cls;
    }
  }, 1000);
  if (!poll) poll = setInterval(async () => {
    if (S.view !== 'spells' || !window.api.recStatus) return;
    const st = await window.api.recStatus().catch(() => null);
    if (!st) return;
    const was = !!U.clock;
    U.clock = st.clock != null ? { g: st.clock, at: Date.now() } : null;
    if (U.on == null && st.cfg) { U.on = !!st.cfg.spells; rerender(); } else if (was !== !!U.clock) rerender();
  }, 2500);
  if (U.on == null && window.api.recStatus) window.api.recStatus().then((st) => { if (st && st.cfg) { U.on = !!st.cfg.spells; rerender(); } }).catch(() => {});
}
