'use strict';
// Datos de solo queue de OP.GG a través de su servidor MCP público (https://mcp-api.op.gg/mcp).
// Se descargan UNA vez por parche, con calma (una petición cada ~1,3 s), y se guardan en el equipo de cada usuario: no se vuelven a pedir.
// Los datos no se incluyen en el repositorio ni se reparten: cada ordenador hace su propia descarga. Cada petición dice qué app la hace (lo pide OP.GG).
const URL_MCP = 'https://mcp-api.op.gg/mcp';
const POS = { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'mid', BOTTOM: 'adc', UTILITY: 'support' };

// ---- lector del formato compacto de OP.GG:  class X: a,b,c  +  X(valor, [..], Y(..)) ----
function parseCompact(text) {
  const classes = {};
  for (const m of String(text).matchAll(/^class (\w+): ([\w,]+)$/gm)) classes[m[1]] = m[2].split(',');
  const i0 = String(text).search(/^\w+\(/m);
  if (i0 < 0) return null;
  const s = String(text).slice(i0);
  let p = 0;
  const ws = () => { while (p < s.length && /\s/.test(s[p])) p++; };
  const value = () => {
    ws();
    const c = s[p];
    if (c === '"') { let q = p + 1, out = ''; while (q < s.length && s[q] !== '"') { if (s[q] === '\\') { out += s.slice(q, q + 2); q += 2; } else out += s[q++]; } const raw = s.slice(p + 1, q); p = q + 1; try { return JSON.parse('"' + raw + '"'); } catch { return raw; } }
    if (c === '[') { p++; const arr = []; ws(); while (s[p] !== ']' && p < s.length) { arr.push(value()); ws(); if (s[p] === ',') p++; ws(); } p++; return arr; }
    const m = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(s.slice(p, p + 40));
    if (m) { p += m[0].length; return +m[0]; }
    const id = /^\w+/.exec(s.slice(p, p + 60));
    if (!id) { p++; return null; }
    p += id[0].length;
    if (s[p] === '(') {
      p++; const args = []; ws();
      while (s[p] !== ')' && p < s.length) { args.push(value()); ws(); if (s[p] === ',') p++; ws(); }
      p++;
      const f = classes[id[0]];
      if (!f) return args;
      const o = {}; f.forEach((k, j) => { o[k] = args[j]; });
      return o;
    }
    return id[0] === 'null' ? null : id[0] === 'true' ? true : id[0] === 'false' ? false : id[0];
  };
  try { return value(); } catch { return null; }
}

class Opgg {
  constructor({ app = 'PremadeAnalytics/1.0', gapMs = 1300 } = {}) { this.app = app; this.gap = gapMs; this.sid = null; this.last = 0; this.id = 1; }
  async post(body) {
    const wait = this.last + this.gap - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    this.last = Date.now();
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
    if (this.sid) headers['Mcp-Session-Id'] = this.sid;
    const res = await fetch(URL_MCP, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(40000) });
    const sid = res.headers.get('mcp-session-id'); if (sid) this.sid = sid;
    if (!res.ok) throw new Error('OP.GG respondió ' + res.status);
    const raw = await res.text();
    try { return JSON.parse(raw); } catch { const m = /data: (\{.*\})/.exec(raw); if (m) return JSON.parse(m[1]); throw new Error('respuesta no válida'); }
  }
  async init() {
    if (this.sid) return;
    await this.post({ jsonrpc: '2.0', id: this.id++, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'PremadeAnalytics', version: '1' } } });
    await this.post({ jsonrpc: '2.0', method: 'notifications/initialized' }).catch(() => {});
  }
  async tool(name, args, tries = 3) {
    for (let a = 1; a <= tries; a++) {
      try {
        await this.init();
        const r = await this.post({ jsonrpc: '2.0', id: this.id++, method: 'tools/call', params: { name, arguments: { ...args, client_app: this.app } } });
        if (r.error) throw new Error(String(r.error.message || 'error'));
        const t = r.result && r.result.content && r.result.content[0] && r.result.content[0].text;
        if (r.result && r.result.isError) throw new Error(String(t || 'error').slice(0, 120));
        return /^\s*\{/.test(t || '') ? JSON.parse(t) : parseCompact(t);
      } catch (e) {
        if (a === tries) throw e;
        this.sid = null;
        await new Promise((ok) => setTimeout(ok, 2500 * a));
      }
    }
    return null;
  }
  // lista de campeones por línea (tier, win/pick/ban rate)
  async lane(role) {
    const pos = POS[role];
    const r = await this.tool('lol_list_lane_meta_champions', { position: pos, lang: 'en_US', desired_output_fields: [`data.positions.${pos}[].{champion,play,win_rate,pick_rate,ban_rate,tier,rank}`] });
    const list = r && r.data && r.data.positions && (r.data.positions[Object.keys(r.data.positions)[0]]);
    return Array.isArray(list) ? list : [];
  }
  // ficha de un campeón en una línea: estadísticas, builds, runas, hechizos, orden de habilidades y duelos
  async champion(champName, role, tier = 'all') {
    const r = await this.tool('lol_get_champion_analysis', {
      game_mode: 'ranked', champion: champName, position: POS[role], lang: 'en_US', ...(tier && tier !== 'all' ? { tier } : {}),
      desired_output_fields: ['data.summary.average_stats.{win_rate,pick_rate,ban_rate,kda,tier,play}', 'data.core_items', 'data.boots', 'data.starter_items', 'data.summoner_spells', 'data.runes', 'data.skills', 'data.strong_counters[].{champion_name,win_rate,play}', 'data.weak_counters[].{champion_name,win_rate,play}', 'data.synergies.adc[].{synergy_champion_name,win_rate,play}', 'data.synergies.jungle[].{synergy_champion_name,win_rate,play}', 'data.synergies.mid[].{synergy_champion_name,win_rate,play}', 'data.synergies.support[].{synergy_champion_name,win_rate,play}'],
    });
    return r && r.data ? r.data : null;
  }
  // duelo concreto: datos de ESA línea (hechizos, objetos y runas en el enfrentamiento)
  async matchup(my, foe, role) {
    const r = await this.tool('lol_get_lane_matchup_guide', { position: POS[role], my_champion: my, opponent_champion: foe, lang: 'en_US' });
    return r && r.data ? r.data : null;
  }
}

module.exports = { Opgg, parseCompact, POS };
