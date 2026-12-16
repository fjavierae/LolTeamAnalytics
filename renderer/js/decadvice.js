// Criterio de «¿Qué harías?»: según tu puesto, la fase, dónde estás, quién está vivo y el marcador, qué opciones tienen sentido,
// cuál elegiría el coach y por qué. Solo usa lo que Riot guarda: no se ven oleadas, hechizos ni visión.
const PIT = { DRAGON: [9866, 4414], ELDER_DRAGON: [9866, 4414], BARON_NASHOR: [5007, 10471], RIFTHERALD: [5007, 10471], HORDE: [5007, 10471] };
export const PITS = PIT;
export const OBJ_NAME = { DRAGON: 'Dragón', ELDER_DRAGON: 'Dragón Anciano', BARON_NASHOR: 'Barón', RIFTHERALD: 'Heraldo', HORDE: 'Larvas del vacío' };
export const phaseOf = (min) => (min < 14 ? 'early' : min < 25 ? 'mid' : 'late');
export const PHASE_NAME = { early: 'Fase de líneas', mid: 'Mitad de partida', late: 'Final de partida' };
export const respawn = (min) => Math.min(55, 8 + min * 1.5); // segundos, aproximado
const dist = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : null);
export const inBase = (p, us) => !!p && (us === 100 ? p[0] + p[1] < 4200 : p[0] + p[1] > 2 * 14820 - 4200);
export const isDead = (m, k, sec) => (m.tl.kills || []).some((e) => e[2] === k + 1 && e[0] <= sec && e[0] > sec - respawn(sec / 60));

// la situación en el minuto `at` para el jugador en la posición i de la partida
export function context(m, i, at, kind) {
  const P = m.participants, tl = m.tl, now = at * 60, row = tl.g && tl.g[at], pos = (tl.pos[at] || [])[i];
  const alive = (ours) => P.filter((p, k) => (p.teamId === m.us) === ours && !isDead(m, k, now)).length;
  const opp = P.findIndex((p) => p.teamId !== m.us && p.pos === P[i].pos);
  const drakes = (ours) => (tl.mon || []).filter((e) => e[2] === 'DRAGON' && e[0] <= now && (e[1] === m.us) === ours).length;
  const d = kind && PIT[kind] ? dist(pos, PIT[kind]) : null;
  return {
    role: P[i].pos, min: at, phase: phaseOf(at), pos, base: inBase(pos, m.us), kind: kind || null, dist: d,
    mine: alive(true), theirs: alive(false),
    oppDead: opp >= 0 && isDead(m, opp, now),
    lane: row && opp >= 0 ? row[i] - row[opp] : 0,
    team: row ? row.reduce((s, v, k) => s + (P[k].teamId === m.us ? v : -v), 0) : 0,
    drakes: [drakes(true), drakes(false)],
    baronRecently: (tl.mon || []).some((e) => e[2] === 'BARON_NASHOR' && e[0] <= now && e[0] > now - 360),
  };
}

const opt = (id, label) => ({ id, label });
const CARRY = (role) => role === 'MIDDLE' || role === 'BOTTOM';

function objective(c) {
  const name = OBJ_NAME[c.kind], botSide = c.kind === 'DRAGON' || c.kind === 'ELDER_DRAGON';
  const big = c.kind === 'BARON_NASHOR' || c.kind === 'ELDER_DRAGON';
  // tu puesto, ¿está en el lado contrario del objetivo?
  const far = !big && c.phase === 'early' && (botSide ? c.role === 'TOP' : c.role === 'BOTTOM' || c.role === 'UTILITY');
  let options;
  if (far) {
    options = [opt('stay', c.role === 'TOP' ? 'Seguir arriba y guardar el teletransporte para la pelea' : c.role === 'UTILITY' ? 'Quedarme abajo con mi tirador' : 'Seguir en mi línea: súbditos y placas'),
      opt('push', 'Empujar la oleada y bajar o subir andando'), opt('go', `Ir ya hacia ${name}`)];
  } else if (c.role === 'JUNGLE') {
    options = [opt('go', 'Posicionarme ya y preparar el foso'), opt('gank', 'Gankear una línea antes, para llegar con ventaja'), opt('trade', 'Darlo y coger algo al otro lado')];
  } else if (c.role === 'UTILITY') {
    options = [opt('go', 'Ir con mi jungla a poner y quitar visión'), opt('stay', 'Quedarme con mi tirador hasta que pueda venir'), opt('trade', 'No disputarlo y cubrir a los míos')];
  } else {
    options = [opt('push', 'Empujar mi oleada y luego ir'), opt('go', 'Ir ya al foso'), opt('trade', 'No ir: sacar torre u oleadas en otro lado')];
  }
  if (!c.base) options.push(opt('reset', 'Volver a base a comprar y salir desde allí'));

  const why = [];
  let rec;
  const soul = botSide && c.drakes[1] >= 3, ourSoul = botSide && c.drakes[0] >= 3;
  if (c.mine < c.theirs) {
    rec = options.some((o) => o.id === 'trade') ? 'trade' : options[0].id;
    why.push(`Sois ${c.mine} contra ${c.theirs}: pelear el objetivo con menos gente suele acabar en más muertes y el objetivo perdido igual.`);
    if (soul) why.push('Ojo: es su cuarto dragón. Solo compensa si podéis robarlo o pillar a alguien antes.');
  } else if (far) {
    rec = c.role === 'TOP' || c.base ? 'stay' : 'push';
    if (c.base) rec = 'stay';
    why.push('El objetivo está en el otro lado del mapa y es fase de líneas: si dejas la tuya regalas súbditos y placas.');
    why.push(c.role === 'TOP' ? 'Como top, tu forma de llegar es el teletransporte, y solo si hay pelea.' : rec === 'push' ? 'Empuja primero: así, si hay que ir, la oleada no se pierde.' : 'Que el resto juegue ese lado con ventaja de tu presión.');
  } else if (c.role === 'JUNGLE' || c.role === 'UTILITY') {
    rec = 'go';
    why.push(c.role === 'JUNGLE' ? 'Los objetivos son tu responsabilidad: llegar el primero decide quién ve a quién.' : 'Tu visión es lo que permite pelear el objetivo: sin ella el equipo entra a ciegas.');
  } else if (c.phase === 'late' || big) {
    rec = 'go';
    why.push('Con este objetivo en juego y a estas alturas, una muerte antes de la pelea puede costar la partida: junto a tu equipo, no a solas.');
  } else {
    rec = c.base || (c.dist != null && c.dist < 4000) ? 'go' : 'push';
    why.push(rec === 'go' ? (c.base ? 'Sales de base con todo comprado: ve directo.' : 'Ya estás cerca: coge sitio antes que ellos.') : 'La oleada empujada te cubre: el rival tiene que elegir entre recogerla o ir a pelear.');
  }
  if (rec === 'go' && ourSoul) why.push('Además es vuestro cuarto dragón: el alma vale más que cualquier otra cosa del mapa.');
  if (rec === 'go' && c.mine > c.theirs) why.push(`Y sois ${c.mine} contra ${c.theirs}: es el momento de forzarlo.`);
  if (c.team <= -4000 && rec === 'go') why.push('Vais bastante por detrás: entrad solo si veis antes dónde están.');
  return { options, rec, why };
}

function lane(c) {
  let options;
  if (c.role === 'UTILITY') options = [opt('farm', 'Quedarme con mi tirador'), opt('roam', 'Ir a ayudar al mid o al jungla'), opt('vision', 'Poner visión en el río y volver')];
  else if (c.role === 'BOTTOM') options = [opt('farm', 'Quedarme y recoger la oleada'), opt('roam', 'Empujar y rotar con mi support'), opt('rush', 'Ir ya a la pelea, sin recoger la oleada')];
  else options = [opt('farm', 'Quedarme y recoger la oleada'), opt('roam', 'Empujar la oleada y moverme'), opt('rush', 'Moverme ya, sin recoger la oleada')];
  if (!c.base) options.push(opt('base', 'Volver a base'));
  const why = [];
  let rec;
  if (c.oppDead) {
    rec = 'roam';
    why.push(c.role === 'UTILITY' ? 'Tu rival está muerto: tu tirador está a salvo y puedes moverte.' : 'Tu rival está muerto: empuja la oleada y ese tiempo es tuyo para placas o moverte.');
  } else if (c.mine < c.theirs) {
    rec = 'farm';
    why.push(`Sois ${c.mine} contra ${c.theirs}: moverse ahora es llegar a una pelea en inferioridad.`);
  } else if (c.lane <= -700) {
    rec = 'farm';
    why.push(`Vas ${Math.round(-c.lane)} de oro por detrás de tu rival: irte le deja la línea y la diferencia crece.`);
  } else if (c.role === 'UTILITY') {
    rec = c.min >= 8 && c.lane >= 0 ? 'vision' : 'farm';
    why.push(rec === 'vision' ? 'Tu línea no va mal: un viaje corto a por visión ayuda a todos sin dejar solo a tu tirador mucho rato.' : 'A este minuto tu tirador solo es un blanco fácil: quédate.');
  } else {
    rec = 'farm';
    why.push('Sin nada concreto que ganar (rival muerto, pelea con ventaja u objetivo), los súbditos valen más que el paseo.');
    if (c.lane >= 700) why.push('Vas por delante: aprovéchalo en tu línea; si sales, que sea empujando primero.');
  }
  return { options, rec, why };
}

function fight(c) {
  const won = c.theirs < c.mine, sup = c.role === 'UTILITY';
  const why = [];
  let options, rec;
  if (won) {
    const baron = c.min >= 20 && !c.baronRecently;
    options = [opt('big', baron ? 'Ir a por el Barón' : 'Ir a por el dragón'), opt('tower', 'Empujar a por torres e inhibidor'), opt('reset', 'Volver a base y gastar el oro'),
      opt('side', sup ? 'Meter visión en su jungla' : 'Recoger las oleadas de los lados')];
    if (c.mine <= 2) { rec = 'reset'; why.push(`Solo quedáis ${c.mine} vivos: con tan poca gente no se toma nada seguro. Gasta y preparad lo siguiente.`); }
    else if (baron && c.mine - c.theirs >= 2) { rec = 'big'; why.push(`Sois ${c.mine} contra ${c.theirs} y hay Barón: es lo que más cuesta conseguir sin ventaja de gente.`); }
    else if (c.phase === 'late' && c.mine - c.theirs >= 2) { rec = 'tower'; why.push(`Final de partida y sois ${c.mine} contra ${c.theirs}: los rivales tardan mucho en volver, podéis acabar.`); }
    else { rec = 'tower'; why.push(`Sois ${c.mine} contra ${c.theirs}: convierte la pelea en algo del mapa antes de que vuelvan.`); }
  } else {
    options = [opt('defend', 'Defender y limpiar oleadas desde nuestra torre'), opt('contest', 'Disputar el siguiente objetivo igualmente'),
      opt('side', sup ? 'Acompañar al que vaya a farmear' : 'Irme solo a farmear un lado'), opt('vision', 'Retroceder y poner visión en nuestra jungla')];
    rec = sup || c.phase !== 'early' && c.mine <= 3 ? 'defend' : 'vision';
    why.push(`Sois ${c.mine} contra ${c.theirs}: ahora toca no regalar nada hasta que reaparezcan los vuestros.`);
    if (c.phase === 'late') why.push('En el final, salir a farmear solo es la muerte que acaba partidas.');
  }
  return { options, rec, why };
}

export const advise = (type, c) => (type === 'obj' ? objective(c) : type === 'lane' ? lane(c) : fight(c));
