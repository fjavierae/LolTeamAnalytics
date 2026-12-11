// Live Client Data API (oficial, documentada por Riot): datos de la partida EN CURSO en https://127.0.0.1:2999.
// Solo se usa para detectar que hay una partida y para guardar sus eventos como marcadores del vídeo. No se muestra nada durante la partida.
// De los jugadores solo se guarda el nombre del propio usuario y los campeones (nunca los nombres de los demás).
const https = require('https');

const base = (n) => String(n || '').split('#')[0];

function get(urlPath, timeout = 1500) {
  return new Promise((resolve, reject) => {
    const req = https.request({ host: '127.0.0.1', port: +process.env.LTA_LIVE_PORT || 2999, path: urlPath, method: 'GET', timeout, rejectUnauthorized: false }, (res) => {
      let b = ''; res.on('data', (c) => { b += c; if (b.length > 4e6) req.destroy(); });
      res.on('end', () => { try { resolve({ status: res.statusCode, json: b ? JSON.parse(b) : null }); } catch { resolve({ status: res.statusCode, json: null }); } });
    });
    req.on('timeout', () => req.destroy(new Error('timeout'))); req.on('error', reject); req.end();
  });
}

// { state: 'ingame', gameTime } cuando hay una partida; { state: 'none' } si no
async function snapshot() {
  try {
    const r = await get('/liveclientdata/gamestats');
    if (r.status !== 200 || !r.json || typeof r.json.gameTime !== 'number') return { state: 'none' };
    return { state: 'ingame', gameTime: r.json.gameTime, mode: r.json.gameMode || '' };
  } catch { return { state: 'none' }; }
}

// Quién eres y quién está en cada equipo: solo se conservan campeones y equipos
async function roster() {
  try {
    const [n, p] = await Promise.all([get('/liveclientdata/activeplayername'), get('/liveclientdata/playerlist')]);
    if (p.status !== 200 || !Array.isArray(p.json)) return null;
    const me = base(typeof n.json === 'string' ? n.json : '');
    const teamOf = {}, champOf = {};
    for (const x of p.json) { const nm = base(x.riotIdGameName || x.summonerName); if (nm) { teamOf[nm] = x.team; champOf[nm] = x.championName || ''; } }
    return { me, myTeam: teamOf[me] || '', teamOf, champOf, champion: champOf[me] || '' };
  } catch { return null; }
}

// Rivales tal y como los enseña la tabla de puntuación del juego: posición, campeón, hechizos y si llevan Botas de Lucidez (nunca nombres).
// Las runas solo dan el árbol, no la runa concreta: sirve para sospechar de Perspicacia cósmica (árbol Inspiración), no para saberlo.
const SPELL_ID = { SummonerFlash: 'flash', SummonerDot: 'ignite', SummonerTeleport: 'teleport', SummonerHeal: 'heal', SummonerBarrier: 'barrier', SummonerExhaust: 'exhaust', SummonerBoost: 'cleanse', SummonerHaste: 'ghost', SummonerSmite: 'smite' };
const spellKey = (s) => { const t = String((s && (s.rawDisplayName || s.displayName)) || ''), k = Object.keys(SPELL_ID).find((x) => t.includes(x)); return k ? SPELL_ID[k] : null; };
const POSITIONS = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'], IONIAN_BOOTS = 3158, INSPIRATION = 8300;
function foesFrom(players, meName) {
  const list = Array.isArray(players) ? players : [], mine = list.find((x) => base(x.riotIdGameName || x.summonerName) === meName);
  if (!mine) return [];
  return list.filter((x) => x.team !== mine.team).map((x) => ({
    champ: String(x.rawChampionName || '').replace(/^game_character_displayname_/, ''),
    pos: POSITIONS.includes(x.position) ? x.position : '',
    spells: [x.summonerSpells && x.summonerSpells.summonerSpellOne, x.summonerSpells && x.summonerSpells.summonerSpellTwo].map(spellKey).filter(Boolean),
    boots: (x.items || []).some((i) => i && i.itemID === IONIAN_BOOTS),
    insp: [x.runes && x.runes.primaryRuneTree, x.runes && x.runes.secondaryRuneTree].some((t) => t && (t.id === INSPIRATION || /inspiration/i.test(t.displayName || ''))),
  }));
}
async function foes() {
  try {
    const [n, p] = await Promise.all([get('/liveclientdata/activeplayername'), get('/liveclientdata/playerlist')]);
    return p.status === 200 ? foesFrom(p.json, base(typeof n.json === 'string' ? n.json : '')) : [];
  } catch { return []; }
}

async function events() {
  try {
    const r = await get('/liveclientdata/eventdata');
    return r.status === 200 && r.json && Array.isArray(r.json.Events) ? r.json.Events : [];
  } catch { return []; }
}

const OBJ = { DragonKill: 'dragon', HeraldKill: 'herald', BaronKill: 'baron', HordeKill: 'grubs', AtakhanKill: 'atakhan' };
const OBJ_ES = { dragon: 'dragón', herald: 'heraldo', baron: 'barón', grubs: 'larvas del Vacío', atakhan: 'Atakhan' };

// Convierte un evento de la API en un marcador del vídeo (sin nombres de otros jugadores)
function toMarker(e, ctx) {
  const t = Math.round((+e.EventTime || 0) * 10) / 10, id = e.EventID;
  const k = base(e.KillerName), side = (nm) => ctx.teamOf[nm] || '';
  const mine = (nm) => !!ctx.me && nm === ctx.me;
  switch (e.EventName) {
    case 'ChampionKill': {
      const v = base(e.VictimName), as = (e.Assisters || []).map(base);
      const rel = mine(k) ? 'kill' : mine(v) ? 'death' : as.includes(ctx.me) ? 'assist' : '';
      const good = rel === 'kill' || rel === 'assist' || (!rel && !!side(v) && side(v) !== ctx.myTeam);
      const kc = ctx.champOf[k] || (/^(Turret|Minion|SRU|Sru)/.test(k) ? 'Torre/súbdito' : 'Jugador'), vc = ctx.champOf[v] || 'Jugador';
      const label = rel === 'kill' ? `Matas a ${vc}` : rel === 'death' ? `${kc} te mata` : rel === 'assist' ? `Asistes: ${kc} mata a ${vc}` : `${kc} mata a ${vc}`;
      return { id, t, type: 'kill', rel, good, label };
    }
    case 'FirstBlood': return { id, t, type: 'firstblood', rel: '', good: !!side(base(e.Recipient)) && side(base(e.Recipient)) === ctx.myTeam, label: 'Primera sangre' };
    case 'Multikill': return { id, t, type: 'multikill', rel: mine(k) ? 'kill' : '', good: mine(k) || (!!side(k) && side(k) === ctx.myTeam), label: ['', '', 'Doble kill', 'Triple kill', 'Cuádruple kill', 'Pentakill'][Math.min(5, +e.KillStreak || 2)] || 'Multikill' };
    case 'Ace': return { id, t, type: 'ace', rel: '', good: e.AcingTeam === ctx.myTeam, label: e.AcingTeam === ctx.myTeam ? 'Ace vuestro' : 'Ace rival' };
    case 'TurretKilled': case 'InhibKilled': {
      const nm = String(e.TurretKilled || e.InhibKilled || ''), blue = /_T1_/.test(nm), destroyed = blue ? 'ORDER' : /_T2_/.test(nm) ? 'CHAOS' : '';
      const good = !!destroyed && destroyed !== ctx.myTeam, inh = e.EventName === 'InhibKilled';
      return { id, t, type: inh ? 'inhib' : 'turret', rel: '', good, label: `${good ? 'Destruís' : 'Pierden'} ${inh ? 'un inhibidor' : 'una torre'}` };
    }
    case 'GameEnd': return { id, t, type: 'end', rel: '', good: e.Result === 'Win', label: e.Result === 'Win' ? 'Victoria' : 'Derrota' };
    default: {
      const kind = OBJ[e.EventName];
      if (!kind) return null;
      const good = !!side(k) && side(k) === ctx.myTeam;
      return { id, t, type: kind, rel: '', good, label: `${good ? 'Tomáis' : 'El rival toma'} el ${OBJ_ES[kind]}${e.Stolen === 'True' || e.Stolen === true ? ' (robado)' : ''}` };
    }
  }
}
const toMarkers = (evs, ctx) => (evs || []).map((e) => toMarker(e, ctx)).filter(Boolean);

module.exports = { snapshot, roster, foes, foesFrom, events, toMarker, toMarkers, base };
