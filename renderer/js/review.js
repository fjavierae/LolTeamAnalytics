// "Qué partidas revisar": las partidas con más aprendizaje, con minuto exacto, pregunta guiada y notas propias
import { S, ROLE_NAME, esc, pct, champ, cimg, pname, ago, mmss } from './core.js';

const KEY = 'review_state_v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignore */ } };
export const getState = (id) => load()[id] || {};
export const allNotes = () => load();
export const setNote = (id, text) => { const s = load(); (s[id] ||= {}).note = text; save(s); };
export const toggleDone = (id) => { const s = load(); (s[id] ||= {}).done = !s[id].done; save(s); };

const Q = {
  throw: ['¿Qué decisión cambió la partida justo después del pico de ventaja? ¿Había objetivo o fue una pelea sin necesidad?', '¿Quién llevaba el mando en ese momento y qué señales se ignoraron (ultis, visión, summoners)?'],
  early: ['¿Qué sabías un segundo antes de morir? ¿Dónde estaba el jungla rival?', '¿Había visión en el río o en el arbusto desde el que te atacaron?'],
  obj: ['Antes del objetivo rival: ¿quién faltaba y por qué murió? ¿Se podía ceder el objetivo?', '¿La visión profunda estaba puesta a tiempo?'],
  role: { TOP: 'Top: ¿gestionaste la oleada antes de tradear y tenías el TP para el objetivo?', JUNGLE: 'Jungla: ¿tu ruta de clear y los ganks siguieron un plan o fueron reacciones?', MIDDLE: 'Mid: ¿roameaste con la oleada empujada?', BOTTOM: 'ADC: ¿te cazaron por falta de peel o de posicionamiento?', UTILITY: 'Support: ¿pusiste control wards antes de dragón y barón?' },
};

export function reviewCandidates() {
  // se aprende de lo que aún se recuerda: las tres últimas semanas (o las 20 últimas partidas si hay pocas)
  const all = (S.T ? S.T.team : []).filter((m) => m.tl && m.tl.kills).sort((a, b) => b.start - a.start);
  const recent = all.filter((m) => m.start >= Date.now() - 21 * 864e5);
  const ms = recent.length >= 10 ? recent : all.slice(0, 20);
  const out = [];
  for (const m of ms) {
    const ours = new Map();
    m.participants.forEach((p, i) => { if (p.teamId === m.us) ours.set(i + 1, m.members.find((x) => x.p === p)); });
    const reasons = []; let score = 0;
    // 1) partidas tiradas
    const th = (S.C && S.C.throws ? S.C.throws : []).find((t) => t.m === m);
    if (th) { score += 4 + th.peak / 1500; reasons.push({ kind: 'throw', t: th.peakMin * 60, text: `Ibais +${Math.round(th.peak).toLocaleString('es-ES')} de oro al min ${th.peakMin} y se perdió. ${th.cause}.`, q: Q.throw }); }
    // 2) muertes tempranas
    const early = m.tl.kills.filter((k) => ours.has(k[2]) && k[0] < 600).sort((a, b) => a[0] - b[0]);
    if (early.length >= 2) {
      const f = early[0], who = ours.get(f[2]);
      score += 1.5 + early.length * 0.8;
      reasons.push({ kind: 'early', t: f[0], pi: who ? who.pi : null, text: `${early.length} muertes antes del min 10; la primera a los ${mmss(f[0])}${who ? ' (' + pname(who.pi) + ')' : ''}.`, q: Q.early, role: who ? S.profiles[who.pi].role : null });
    }
    // 3) muertes justo antes de un objetivo rival
    const dm = m.tl.mon.filter((e) => e[1] !== m.us && ['DRAGON', 'BARON_NASHOR', 'ELDER_DRAGON', 'RIFTHERALD'].includes(e[2]));
    const pre = dm.map((e) => ({ e, d: m.tl.kills.filter((k) => ours.has(k[2]) && k[0] >= e[0] - 45 && k[0] <= e[0] + 5) })).filter((x) => x.d.length);
    if (pre.length >= 2) { const p0 = pre[0]; score += 1 + pre.length * 0.7; reasons.push({ kind: 'obj', t: p0.e[0], text: `${pre.length} objetivos rivales tomados justo tras una muerte vuestra (el primero a los ${mmss(p0.e[0])}).`, q: Q.obj }); }
    if (reasons.length) out.push({ m, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 5);
}

export function reviewPanel() {
  const list = reviewCandidates(), st = load();
  if (!S.C || !S.C.ready) return '';
  if (!list.length) return `<section class="panel"><header><h3>Partidas para revisar</h3><span>Las que más enseñan</span></header><div class="empty">No he encontrado partidas con throws, muertes tempranas repetidas o objetivos cedidos tras muertes.</div></section>`;
  const done = list.filter(({ m }) => st[m.id] && st[m.id].done).length;
  const cards = list.map(({ m, reasons }) => {
    const s = st[m.id] || {};
    const roles = [...new Set(reasons.map((r) => r.role).filter(Boolean))].map((r) => Q.role[r]);
    const qs = [...new Set(reasons.flatMap((r) => r.q))].slice(0, 3);
    const first = Math.min(...reasons.map((r) => r.t));
    return `<div class="rv ${s.done ? 'done' : ''}"><div class="rv-h"><div class="chs">${m.members.map((x) => cimg(x.p.championId, 'sm')).join('')}</div>
      <div><b class="${m.win ? 'up' : 'dn'}">${m.win ? 'Victoria' : 'Derrota'}</b><small>${ago(m.start)} · ${mmss(m.dur)} · ${m.n} premade</small></div>
      <button class="btn rv-an" data-match="${m.id}">Analizar partida</button><label class="rv-ck"><input type="checkbox" data-rev="done:${m.id}" ${s.done ? 'checked' : ''}> Revisada</label></div>
      <ul class="rv-r">${reasons.map((r) => `<li><span class="rv-t">${mmss(r.t)}</span>${esc(r.text)}</li>`).join('')}</ul>
      <div class="rv-q"><b>Mira el replay desde el ${mmss(Math.max(0, first - 45))}</b> (Cliente → Historial → esta partida) y responde:<ul>${qs.map((q) => `<li>${esc(q)}</li>`).join('')}${roles.slice(0, 2).map((q) => `<li>${esc(q)}</li>`).join('')}</ul></div>
      <textarea class="rv-note" data-rev-note="${m.id}" placeholder="Tus conclusiones de esta partida…" rows="2">${esc(s.note || '')}</textarea></div>`;
  }).join('');
  return `<section class="panel"><header><h3>Partidas para revisar</h3><span>De vuestras partidas recientes · ${done}/${list.length} revisadas · mejor 2-3 bien revisadas que 10 por encima</span></header><div class="rvs">${cards}</div></section>`;
}
export { champ, pct, ROLE_NAME };
