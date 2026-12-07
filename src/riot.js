'use strict';
// Cliente mínimo de la API de Riot con limitador de ritmo (dev key: 20/1s y 100/2min)
const REGIONAL = {
  euw1: 'europe', eun1: 'europe', tr1: 'europe', ru: 'europe', me1: 'europe',
  na1: 'americas', br1: 'americas', la1: 'americas', la2: 'americas',
  kr: 'asia', jp1: 'asia',
  oc1: 'sea', ph2: 'sea', sg2: 'sea', th2: 'sea', tw2: 'sea', vn2: 'sea',
};

class RiotError extends Error {
  constructor(code, message, status) { super(message); this.code = code; this.status = status; }
}

class RiotClient {
  constructor({ apiKey, platform = 'euw1' }) {
    this.key = (apiKey || '').trim();
    this.platform = platform;
    this.regional = REGIONAL[platform] || 'europe';
    this.stamps = [];      // marcas de tiempo de las últimas peticiones
    this.calls = 0;
    this.cap = 95;         // tope de peticiones por 2 min (una tarea en segundo plano usa menos para dejar hueco)
    this.onWait = null;    // callback(ms) cuando toca esperar por rate limit
  }

  async throttle() {
    for (;;) {
      const now = Date.now();
      this.stamps = this.stamps.filter((t) => now - t < 120000);
      const lastSecond = this.stamps.filter((t) => now - t < 1000).length;
      let wait = 0;
      if (this.stamps.length >= this.cap) wait = Math.max(wait, 120000 - (now - this.stamps[0]) + 50);
      if (lastSecond >= 18) wait = Math.max(wait, 1000 - (now - this.stamps[this.stamps.length - 18]) + 30);
      if (wait <= 0) break;
      if (wait > 2000 && this.onWait) this.onWait(wait);
      await new Promise((r) => setTimeout(r, wait));
    }
    this.stamps.push(Date.now());
  }

  async get(host, path, attempt = 0) {
    if (!this.key) throw new RiotError('AUTH', 'No hay API key configurada', 401);
    await this.throttle();
    this.calls++;
    let res;
    try {
      res = await fetch(`https://${host}.api.riotgames.com${path}`, { headers: { 'X-Riot-Token': this.key } });
    } catch (e) {
      if (attempt < 2) { await new Promise((r) => setTimeout(r, 1500)); return this.get(host, path, attempt + 1); }
      throw new RiotError('NETWORK', 'Sin conexión con la API de Riot', 0);
    }
    if (res.status === 200) return res.json();
    if (res.status === 404) return null;
    if (res.status === 401 || res.status === 403) throw new RiotError('AUTH', 'API key inválida o caducada', res.status);
    if (res.status === 429) {
      const wait = (parseInt(res.headers.get('retry-after') || '5', 10) + 1) * 1000;
      if (this.onWait) this.onWait(wait);
      await new Promise((r) => setTimeout(r, wait));
      return this.get(host, path, attempt);
    }
    if (res.status >= 500 && attempt < 3) { await new Promise((r) => setTimeout(r, 1500)); return this.get(host, path, attempt + 1); }
    throw new RiotError('HTTP', `Riot API respondió ${res.status}`, res.status);
  }

  account(gameName, tagLine) {
    return this.get(this.regional, `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`);
  }
  summoner(puuid) { return this.get(this.platform, `/lol/summoner/v4/summoners/by-puuid/${puuid}`); }
  leagues(puuid) { return this.get(this.platform, `/lol/league/v4/entries/by-puuid/${puuid}`); }
  mastery(puuid, count = 10) { return this.get(this.platform, `/lol/champion-mastery/v4/champion-masteries/by-puuid/${puuid}/top?count=${count}`); }
  matchIds(puuid, { start = 0, count = 100, queue, startTime } = {}) {
    const q = (queue ? `&queue=${queue}` : '') + (startTime ? `&startTime=${startTime}` : '');
    return this.get(this.regional, `/lol/match/v5/matches/by-puuid/${puuid}/ids?start=${start}&count=${count}${q}`);
  }
  leagueTop(tier) { return this.get(this.platform, `/lol/league/v4/${tier}leagues/by-queue/RANKED_SOLO_5x5`); }
  match(id) { return this.get(this.regional, `/lol/match/v5/matches/${id}`); }
  timeline(id) { return this.get(this.regional, `/lol/match/v5/matches/${id}/timeline`); }
}

// Reduce una partida de Match-v5 a lo que usa el dashboard (menos peso en caché e IPC)
function slimMatch(m) {
  const info = m && m.info;
  if (!info) return null;
  if (info.mapId !== 11 || info.gameMode !== 'CLASSIC') return { skip: true };
  const participants = info.participants || [];
  if (participants.some((p) => p.gameEndedInEarlySurrender) && info.gameDuration < 330) return { skip: true };
  const dur = info.gameEndTimestamp ? info.gameDuration : Math.round(info.gameDuration / 1000);
  return {
    id: m.metadata.matchId,
    queue: info.queueId,
    start: info.gameStartTimestamp,
    dur,
    version: (info.gameVersion || '').split('.').slice(0, 2).join('.'),
    teams: (info.teams || []).map((t) => ({
      teamId: t.teamId,
      win: t.win,
      bans: (t.bans || []).map((b) => b.championId).filter((x) => x > 0),
      obj: {
        baron: t.objectives?.baron?.kills || 0,
        dragon: t.objectives?.dragon?.kills || 0,
        herald: t.objectives?.riftHerald?.kills || 0,
        grubs: t.objectives?.horde?.kills || 0,
        tower: t.objectives?.tower?.kills || 0,
        inhib: t.objectives?.inhibitor?.kills || 0,
        firstDragon: !!t.objectives?.dragon?.first,
        firstBaron: !!t.objectives?.baron?.first,
        firstTower: !!t.objectives?.tower?.first,
        firstBlood: !!t.objectives?.champion?.first,
      },
    })),
    participants: participants.map((p) => ({
      puuid: p.puuid,
      name: p.riotIdGameName || p.summonerName || '',
      tag: p.riotIdTagline || '',
      championId: p.championId,
      champ: p.championName,
      teamId: p.teamId,
      pos: p.teamPosition || p.individualPosition || '',
      win: !!p.win,
      k: p.kills, d: p.deaths, a: p.assists,
      cs: (p.totalMinionsKilled || 0) + (p.neutralMinionsKilled || 0),
      gold: p.goldEarned,
      dmg: p.totalDamageDealtToChampions,
      taken: p.totalDamageTaken,
      vis: p.visionScore,
      wards: p.wardsPlaced,
      cwards: p.visionWardsBoughtInGame,
      lvl: p.champLevel,
      fb: !!p.firstBloodKill,
      solo: p.challenges?.soloKills || 0,
      obj: p.damageDealtToObjectives || 0,
      cc: p.timeCCingOthers || 0,
      heal: (p.totalHealsOnTeammates || 0) + (p.totalDamageShieldedOnTeammates || 0),
      perk: (p.perks && p.perks.styles && p.perks.styles[0] && p.perks.styles[0].selections && p.perks.styles[0].selections[0] && p.perks.styles[0].selections[0].perk) || 0,
      items: [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5].filter(Boolean),
    })),
  };
}

// Reduce la timeline: oro/xp/cs por minuto de los 10 jugadores + kills, monstruos épicos y estructuras
function slimTimeline(t) {
  const frames = t && t.info && t.info.frames;
  if (!frames || !frames.length) return null;
  const g = [], x = [], c = [], pos = [], kills = [], mon = [], bld = [], wd = [], wk = [];
  for (const f of frames) {
    const pf = f.participantFrames || {};
    const gg = [], xx = [], cc = [], pp = [];
    for (let i = 1; i <= 10; i++) {
      const p = pf[i] || pf[String(i)] || {};
      gg.push(p.totalGold || 0); xx.push(p.xp || 0); cc.push((p.minionsKilled || 0) + (p.jungleMinionsKilled || 0));
      pp.push(p.position ? [Math.round(p.position.x), Math.round(p.position.y)] : null); // dónde estaba cada uno en ese minuto
    }
    g.push(gg); x.push(xx); c.push(cc); pos.push(pp);
    for (const e of f.events || []) {
      const ts = Math.round(e.timestamp / 1000);
      if (e.type === 'CHAMPION_KILL') kills.push([ts, e.killerId || 0, e.victimId, (e.assistingParticipantIds || []).length, e.position ? e.position.x : null, e.position ? e.position.y : null]);
      else if (e.type === 'WARD_PLACED') wd.push([ts, e.creatorId || 0, e.wardType || '']);
      else if (e.type === 'WARD_KILL') wk.push([ts, e.killerId || 0, e.wardType || '']);
      else if (e.type === 'ELITE_MONSTER_KILL') mon.push([ts, e.killerTeamId || 0, e.monsterType, e.monsterSubType || '']);
      else if (e.type === 'BUILDING_KILL') bld.push([ts, e.teamId, e.buildingType]);
    }
  }
  return { v: 3, g, x, c, pos, kills, mon, bld, wd, wk }; // v3 añade las posiciones; las timelines v2 ya guardadas siguen valiendo, sin ellas
}

module.exports = { RiotClient, RiotError, slimMatch, slimTimeline, REGIONAL };
