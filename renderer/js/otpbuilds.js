// Qué hacen los OTP de Master+ (datos de la API oficial de Riot, solo cifras agregadas): runas, hechizos, objetos y rival de línea.
import { S, ROLES, esc } from './core.js';

const POS = { TOP: 0, JUNGLE: 1, MIDDLE: 2, BOTTOM: 3, UTILITY: 4 };
export const SPELL = { 1: 'Purgar', 3: 'Extenuación', 4: 'Destello', 6: 'Fantasmal', 7: 'Curar', 11: 'Aplastar', 12: 'Teletransporte', 14: 'Ignición', 21: 'Barrera', 32: 'Marca' };
S.otp = S.otp || { state: 'idle', idx: null, rows: 0, status: null, prog: null };

const bump = (m, k, w) => { if (k === '' || k == null) return; const o = m.get(k) || { n: 0, w: 0 }; o.n++; if (w) o.w++; m.set(k, o); };
const top = (m, n, tot) => [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, n).map(([k, o]) => ({ k, n: o.n, share: tot ? o.n / tot : 0, wr: o.n ? o.w / o.n : NaN }));

// rows: [matchId, champ, pos, win, keystone, estilo1, estilo2, runas, hechizos, objetos, rival, parche]
export function otpIndex(rows) {
  const idx = new Map();
  for (const r of rows) {
    const ro = POS[r[2]];
    if (ro == null) continue;
    const k = `${r[1]}:${ro}`;
    let e = idx.get(k);
    if (!e) { e = { n: 0, w: 0, ks: new Map(), pages: new Map(), spells: new Map(), items: new Map(), opp: new Map(), patches: new Set() }; idx.set(k, e); }
    const win = r[3] === 1;
    e.n++; if (win) e.w++; e.patches.add(r[11]);
    bump(e.ks, r[4], win); bump(e.pages, r[7], win); bump(e.spells, r[8], win);
    for (const it of new Set(String(r[9]).split(',').filter(Boolean))) bump(e.items, it, win);
    if (r[10]) { const o = e.opp.get(r[10]) || { n: 0, w: 0, ks: new Map(), spells: new Map() }; o.n++; if (win) o.w++; bump(o.ks, r[4], win); bump(o.spells, r[8], win); e.opp.set(r[10], o); }
  }
  return idx;
}

export function otpFor(key, minN = 5) {
  const I = S.otp.idx;
  if (!I) return [];
  const out = [];
  for (let ro = 0; ro < 5; ro++) {
    const e = I.get(`${key}:${ro}`);
    if (!e || e.n < minN) continue;
    const pg = top(e.pages, 1, e.n)[0];
    out.push({
      role: ROLES[ro], n: e.n, wr: e.w / e.n, patches: [...e.patches].sort(),
      keystones: top(e.ks, 3, e.n), page: pg ? { runes: pg.k.split(',').map(Number), share: pg.share, n: pg.n } : null,
      spells: top(e.spells, 2, e.n), items: top(e.items, 8, e.n),
      opp: [...e.opp.entries()].filter(([, o]) => o.n >= 3).sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([k, o]) => ({ key: +k, n: o.n, wr: o.w / o.n, ks: top(o.ks, 1, o.n)[0], spells: top(o.spells, 1, o.n)[0] })),
    });
  }
  return out.sort((a, b) => b.n - a.n);
}

export const spellName = (k) => String(k).split(',').map((x) => SPELL[x] || 'Hechizo ' + x).join(' + ');

export function loadOtp(rerender) {
  const O = S.otp;
  if (!window.api.otpData) return;
  if (!window.__otpProg && window.api.onOtpProgress) {
    window.__otpProg = true;
    window.api.onOtpProgress((p) => {
      const O2 = S.otp;
      if (p.finished || p.error) { O2.prog = p.error ? { error: p.error } : null; O2.state = 'idle'; rerender(); return; }
      if (p.wait) { O2.prog = { ...(O2.prog || {}), wait: p.wait }; } else O2.prog = p;
      const el = document.getElementById('otp-prog');
      if (el) el.textContent = otpProgText(O2.prog);
    });
  }
  if (O.state !== 'idle') return;
  O.state = 'loading';
  Promise.all([window.api.otpData(), window.api.otpStatus()]).then(([d, st]) => {
    O.idx = otpIndex(d.rows); O.rows = d.rows.length; O.at = d.at; O.status = st; O.state = 'ok';
    if (st.running) O.prog = st.progress;
    rerender();
  }).catch(() => { O.state = 'ok'; });
}

export const otpProgText = (p) => p && p.total ? `${p.players}/${p.total} jugadores revisados · ${p.otps} OTP · ${p.rows} partidas${p.wait ? ` · esperando ${p.wait} s por el límite de la API` : ''}` : 'preparando…';
