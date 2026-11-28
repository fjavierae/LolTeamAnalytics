// Cuaderno: todas las notas en un sitio (objetivos del plan, partidas revisadas, grabaciones y notas libres) con búsqueda.
import { S, esc, ago, mmss, pname } from './core.js';
import { loadGoals, saveGoals, goalTitle, goalWho } from './plan.js';
import { allNotes } from './review.js';

const KEY = 'lta_notes_v1';
const load = () => { try { const j = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(j) ? j : []; } catch { return []; } };
const save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v.slice(0, 1000))); } catch { /* ignore */ } };
const TAGS = { train: 'Entrenamiento', draft: 'Draft', game: 'Partida', gen: 'General' };
S.nt = S.nt || { q: '', src: 'all' };

export function addNote(text, tag) {
  const t = String(text || '').trim();
  if (!t) return false;
  save([{ id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: Date.now(), text: t.slice(0, 4000), tag: TAGS[tag] ? tag : 'gen' }, ...load()]);
  return true;
}
export const delNote = (id) => save(load().filter((n) => n.id !== id));
export function setGoalNote(goalId, text) {
  const g = loadGoals(), x = g.find((q) => q.id === goalId);
  if (!x) return false;
  x.note = String(text || '').slice(0, 4000); x.noteAt = Date.now(); saveGoals(g); return true;
}

// Reúne las notas de todas las fuentes en una sola lista ordenada por fecha
export function collect() {
  const out = [];
  for (const n of load()) out.push({ id: n.id, src: 'free', at: n.at, text: n.text, tag: n.tag, title: TAGS[n.tag] || 'General' });
  for (const g of loadGoals()) if (g.note) out.push({ id: g.id, src: 'goal', at: g.noteAt || g.since, text: g.note, title: `${goalTitle(g)} · ${goalWho(g)}`, go: 'plan' });
  const rs = allNotes();
  for (const [id, st] of Object.entries(rs)) {
    if (!st || !st.note) continue;
    const m = (S.matches || []).find((x) => x.id === id);
    out.push({ id, src: 'match', at: m ? m.start : 0, text: st.note, title: m ? `Partida ${m.win ? 'ganada' : 'perdida'} · ${ago(m.start)}` : 'Partida', match: id });
  }
  for (const r of (S.rc && S.rc.list) || []) for (const n of r.notes || []) out.push({ id: n.id, src: 'rec', at: n.at || r.startedAt, text: n.text, title: `Grabación ${r.champion || ''} · ${mmss(n.t)}`, rec: r.id });
  return out.sort((a, b) => b.at - a.at);
}

const SRC = { free: 'Libre', goal: 'Objetivo', match: 'Partida', rec: 'Grabación' };
export function notesView() {
  const N = S.nt, q = N.q.trim().toLowerCase();
  const all = collect(), shown = all.filter((n) => (N.src === 'all' || n.src === N.src) && (!q || (n.text + ' ' + n.title).toLowerCase().includes(q)));
  const seg = `<div class="seg wrap">${[['all', 'Todas'], ['free', 'Libres'], ['goal', 'Objetivos'], ['match', 'Partidas'], ['rec', 'Grabaciones']].map(([k, l]) => `<button class="${N.src === k ? 'on' : ''}" data-nt="src:${k}">${l}</button>`).join('')}</div>`;
  const cards = shown.map((n) => `<div class="nt-c"><div class="nt-h"><span class="chip2 mute">${SRC[n.src]}</span><b>${esc(n.title)}</b><small>${n.at ? ago(n.at) : ''}</small>${n.src === 'free' ? `<button class="x sm" data-nt="del:${n.id}" title="Borrar">×</button>` : n.go ? `<button class="lnk" data-view="${n.go}">Ver objetivo</button>` : n.match ? `<button class="lnk" data-match="${n.match}">Ver partida</button>` : n.rec ? `<button class="lnk" data-nt="rec:${n.rec}">Ver grabación</button>` : ''}</div><p>${esc(n.text)}</p></div>`).join('');
  return `<section class="panel"><header><h3>Nueva nota</h3><span>Para ti: lo que quieres recordar</span></header>
      <div class="nt-add"><textarea id="nt-text" rows="3" placeholder="Qué has aprendido, qué quieres probar en la próxima partida, qué te dijo el equipo…"></textarea>
      <div class="chips" style="margin-top:8px">${['Salió bien:', 'Salió mal:', 'Probar la próxima:', 'Me dijeron:'].map((t) => `<button class="chip2 mute" data-nt="tpl:${t}">+ ${t.replace(':', '')}</button>`).join('')}</div>
      <div class="nt-row"><select id="nt-tag">${Object.entries(TAGS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button class="btn primary" data-nt="add">Guardar nota</button></div></div></section>
    <section class="panel"><header><h3>Cuaderno</h3><span>${all.length} notas</span></header>
      <div class="ce-top"><input id="ntq" type="search" placeholder="Buscar en las notas…" value="${esc(N.q)}" autocomplete="off">${seg}</div>
      ${cards || '<div class="empty">Aún no hay notas. Escribe una arriba, o añade notas en un objetivo del plan, en una partida revisada o en una grabación.</div>'}
      <p class="hint">Aquí se reúnen las notas de todas partes. Se guardan en tu equipo.</p></section>`;
}
export { pname };
