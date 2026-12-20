// Las láminas del Wrapped, dibujadas en un lienzo de 1080 × 1920 (formato historia) para poder subirlas tal cual.
export const W = 1080;
export const H = 1920;
const GOLD = '#c8aa6e', CREAM = '#f0e6d2', TEAL = '#0ac8b9', RED = '#e84057', MUT = '#a8b0c0';
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const disp = (px, w = 800) => `${w} ${px}px Cinzel, serif`;
const body = (px, w = 500) => `${w} ${px}px "Inter Variable", Inter, "Segoe UI", sans-serif`;
const num = (n) => Math.round(n).toLocaleString('es-ES');
const pc = (x) => Math.round(x * 100) + '%';
const day = (t) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

function text(x, s, px, py, font, color = CREAM, { align = 'center', max = W - 120, spacing = 0 } = {}) {
  x.font = font; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'alphabetic';
  x.letterSpacing = spacing + 'px';
  let size = parseInt(/(\d+)px/.exec(font)[1], 10);
  while (x.measureText(s).width > max && size > 18) { size -= 2; x.font = font.replace(/\d+px/, size + 'px'); } // los nombres largos encogen en vez de salirse
  x.fillText(s, px, py);
  x.letterSpacing = '0px';
}
function wrap(x, s, px, py, font, color, max, lh) {
  x.font = font;
  const words = s.split(' ');
  let line = '';
  for (const w of words) {
    if (line && x.measureText(line + ' ' + w).width > max) { text(x, line, px, py, font, color, { max }); line = w; py += lh; } else line = line ? line + ' ' + w : w;
  }
  if (line) text(x, line, px, py, font, color, { max });
  return py;
}

// cada lámina tiene su color: el fondo cambia de una a otra en vez de repetir la misma ilustración oscurecida
const THEMES = { gold: ['#c8aa6e', '#3a2d12'], teal: ['#0ac8b9', '#06303a'], red: ['#e84057', '#3a0f18'], violet: ['#a77bff', '#241040'], blue: ['#4aa3ff', '#0b2342'] };
const THEME_OF = { portada: 'gold', numeros: 'teal', campeon: 'gold', podio: 'violet', partida: 'red', duo: 'blue', nemesis: 'red', ritmo: 'teal', estilo: 'violet', equipo: 'blue', resumen: 'gold' };
let theme = THEMES.gold;
// la ilustración ocupa la parte alta con un corte en diagonal; debajo, el color de la lámina y las cifras
function frame(x, art, kicker, who, year, focus = 0.5) {
  const [ac, dk] = theme;
  x.fillStyle = '#010a13'; x.fillRect(0, 0, W, H);
  const bg = x.createLinearGradient(0, 700, W, H);
  bg.addColorStop(0, dk); bg.addColorStop(0.6, '#050f1c'); bg.addColorStop(1, '#010a13');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, 780); x.lineTo(0, 900); x.closePath(); x.clip();
  if (art) { const s = Math.max(W / art.width, 1000 / art.height), w = art.width * s, h = art.height * s; x.drawImage(art, (W - w) * focus, 0, w, h); }
  const sh = x.createLinearGradient(0, 0, 0, 1000);
  sh.addColorStop(0, 'rgba(1,10,19,.55)'); sh.addColorStop(0.2, 'rgba(1,10,19,0)'); sh.addColorStop(0.62, 'rgba(1,10,19,.15)'); sh.addColorStop(1, dk);
  x.fillStyle = sh; x.fillRect(0, 0, W, 1000);
  x.restore();
  x.strokeStyle = ac; x.lineWidth = 10; x.beginPath(); x.moveTo(0, 900); x.lineTo(W, 780); x.stroke();
  x.fillStyle = ac; x.fillRect(0, 0, 18, H);
  // cabecera
  x.fillStyle = 'rgba(1,10,19,.72)'; x.fillRect(60, 96, W - 120, who ? 150 : 90);
  x.fillStyle = ac; x.fillRect(60, 96, 8, who ? 150 : 90);
  text(x, kicker.toUpperCase(), 96, 156, body(34, 800), ac, { align: 'left', spacing: 6, max: W - 200 });
  if (who) text(x, who, 96, 214, disp(44, 700), CREAM, { align: 'left', max: W - 200 });
  text(x, 'PREMADE ANALYTICS · WRAPPED ' + year, W / 2, H - 100, body(24, 800), ac, { spacing: 5 });
  text(x, 'No avalado por Riot Games', W / 2, H - 64, body(18), 'rgba(168,176,192,.7)');
}
function rule(x, y, half = 200) {
  const g = x.createLinearGradient(W / 2 - half, 0, W / 2 + half, 0);
  g.addColorStop(0, 'rgba(200,170,110,0)'); g.addColorStop(0.5, GOLD); g.addColorStop(1, 'rgba(200,170,110,0)');
  x.fillStyle = g; x.fillRect(W / 2 - half, y, half * 2, 2);
  x.save(); x.translate(W / 2, y + 1); x.rotate(Math.PI / 4); x.fillStyle = GOLD; x.fillRect(-7, -7, 14, 14); x.restore();
}
function icon(x, img, px, py, size) {
  if (img) x.drawImage(img, px, py, size, size);
  else { x.fillStyle = '#0f1c33'; x.fillRect(px, py, size, size); }
  x.strokeStyle = GOLD; x.lineWidth = 3; x.strokeRect(px, py, size, size);
}
// tres cifras en fila
function triple(x, items, y) {
  items.forEach(([v, l, color], i) => {
    const px = W / 2 + (i - 1) * 310;
    text(x, v, px, y, disp(96, 900), color || CREAM, { max: 300 });
    text(x, l.toUpperCase(), px, y + 50, body(26, 700), MUT, { spacing: 3, max: 300 });
  });
}

// ctx: { w (estadísticas), name, champName(id), splash(id), square(id), coach, team }
export function slides(ctx) {
  const { w, name, champName: cn, team } = ctx;
  const main = w.champs[0].key;
  const list = [];
  const add = (id, label, arts, draw) => list.push({ id, label, arts, draw: (x, A) => { theme = THEMES[THEME_OF[id]] || THEMES.gold; return draw(x, A); } });

  add('portada', 'Portada', [['splash', main]], (x, A) => {
    frame(x, A.splash(main), 'Tu año en la Grieta', '', w.year);
    text(x, String(w.year), W / 2, 1080, disp(260, 900), GOLD);
    text(x, 'WRAPPED', W / 2, 1180, disp(88), CREAM, { spacing: 24 });
    rule(x, 1250, 300);
    text(x, name, W / 2, 1370, disp(64), CREAM);
    text(x, `${num(w.g)} partidas · ${num(w.hours)} horas`, W / 2, 1440, body(36), MUT);
    text(x, `del ${day(w.from)} al ${day(w.to)}`, W / 2, 1495, body(28), MUT);
  });

  const m1 = (w.champs[1] || w.champs[0]).key, m2 = (w.champs[2] || w.champs[0]).key, m3 = (w.champs[3] || w.champs[0]).key;
  add('numeros', 'Tus números', [['splash', m1]], (x, A) => {
    frame(x, A.splash(m1), 'Le has dedicado', name, w.year, 0.7);
    text(x, num(w.hours), W / 2, 900, disp(300, 900), GOLD);
    text(x, 'HORAS', W / 2, 990, disp(70), CREAM, { spacing: 22 });
    text(x, w.hours >= 36 ? `Son ${num(w.hours / 24)} días enteros sin salir de la Grieta.` : `Eso son ${num(w.hours * 60)} minutos en la Grieta.`, W / 2, 1060, body(32), MUT);
    rule(x, 1140, 380);
    triple(x, [[num(w.g), 'partidas'], [num(w.w), 'victorias', TEAL], [pc(w.wr), 'winrate', w.wr >= 0.5 ? TEAL : RED]], 1290);
    triple(x, [[num(w.k), 'kills', TEAL], [num(w.d), 'muertes', RED], [num(w.a), 'asistencias', GOLD]], 1470);
    text(x, `KDA del año: ${w.kda.toFixed(2)}`, W / 2, 1660, disp(46, 700), CREAM);
  });

  const c = w.champs[0];
  add('campeon', 'Tu campeón', [['splash', c.key]], (x, A) => {
    frame(x, A.splash(c.key), 'Tu campeón del año', name, w.year);
    text(x, cn(c.key).toUpperCase(), W / 2, 1150, disp(130, 900), GOLD, { spacing: 4 });
    rule(x, 1210, 340);
    triple(x, [[num(c.g), 'partidas'], [pc(c.w / c.g), 'winrate', c.w * 2 >= c.g ? TEAL : RED], [((c.k + c.a) / Math.max(1, c.d)).toFixed(2), 'KDA']], 1360);
    text(x, `Una de cada ${Math.max(2, Math.round(w.g / c.g))} partidas fue con él o ella.`, W / 2, 1520, body(32), MUT);
    text(x, `Probaste ${w.champCount} campeones distintos.`, W / 2, 1580, body(32), MUT);
  });

  const five = w.champs.slice(0, 5);
  add('podio', 'Tus cinco', [['splash', (five[1] || c).key], ...five.map((q) => ['square', q.key])], (x, A) => {
    frame(x, A.splash((five[1] || c).key), 'Tus más jugados', name, w.year, 0.3);
    five.forEach((q, i) => {
      const y = 640 + i * 200;
      text(x, String(i + 1), 130, y + 100, disp(72, 900), i === 0 ? GOLD : MUT);
      icon(x, A.square(q.key), 195, y + 10, 140);
      text(x, cn(q.key), 370, y + 62, disp(50, 700), CREAM, { align: 'left', max: 600 });
      x.fillStyle = 'rgba(200,170,110,.18)'; x.fillRect(370, y + 86, 600, 14);
      x.fillStyle = i === 0 ? GOLD : '#785a28'; x.fillRect(370, y + 86, 600 * (q.g / five[0].g), 14);
      text(x, `${q.g} partidas · ${pc(q.w / q.g)} de victorias`, 370, y + 140, body(28), MUT, { align: 'left' });
    });
  });

  const b = w.bestGame;
  add('partida', 'Tu mejor partida', [['splash', b.championId]], (x, A) => {
    frame(x, A.splash(b.championId), 'Tu partida para enmarcar', name, w.year);
    text(x, `${b.k} / ${b.d} / ${b.a}`, W / 2, 1060, disp(170, 900), GOLD);
    text(x, `${cn(b.championId)} · ${day(b.start)}`, W / 2, 1135, body(38), CREAM);
    rule(x, 1200, 340);
    triple(x, [[num(w.mostKills.k), 'tu récord de kills', TEAL], [num(w.solo), 'solo kills', GOLD], [num(w.firstBlood), 'primeras sangres', RED]], 1350);
    if (w.comeback && w.comeback.gold >= 2000) {
      text(x, 'LA REMONTADA', W / 2, 1530, body(28, 700), TEAL, { spacing: 6 });
      text(x, `${num(w.comeback.gold)} de oro por debajo en el minuto ${w.comeback.min}…`, W / 2, 1590, body(32), CREAM);
      text(x, `y ganaste con ${cn(w.comeback.championId)}.`, W / 2, 1640, body(32), CREAM);
    }
  });

  if (w.duos.length) {
    const d = w.duos[0];
    add('duo', 'Tu dúo', [['splash', m1]], (x, A) => {
      frame(x, A.splash(m1), 'Tu media naranja', name, w.year, 0.2);
      text(x, d.name, W / 2, 930, disp(100, 900), GOLD);
      text(x, `${num(d.g)} partidas juntos`, W / 2, 1020, body(42, 600), CREAM);
      text(x, `${pc(d.w / d.g)} de victorias`, W / 2, 1080, body(36), d.w * 2 >= d.g ? TEAL : RED);
      rule(x, 1160, 340);
      if (w.luckyDuo && w.luckyDuo.key !== d.key) {
        text(x, 'PERO CON QUIEN MÁS GANAS ES', W / 2, 1270, body(28, 700), TEAL, { spacing: 5 });
        text(x, w.luckyDuo.name, W / 2, 1370, disp(66), CREAM);
        text(x, `${pc(w.luckyDuo.w / w.luckyDuo.g)} en ${w.luckyDuo.g} partidas`, W / 2, 1435, body(34), MUT);
      } else wrap(x, 'Y además es con quien más ganas. No lo dejes escapar.', W / 2, 1280, body(34), MUT, 800, 50);
    });
  }

  if (w.nemesis) {
    const n = w.nemesis, p = w.prey;
    add('nemesis', 'Tu némesis', [['splash', n.key], ...(p ? [['square', p.key]] : [])], (x, A) => {
      frame(x, A.splash(n.key), 'Tu pesadilla', name, w.year);
      text(x, cn(n.key).toUpperCase(), W / 2, 1070, disp(120, 900), RED);
      text(x, `Os cruzasteis ${n.g} veces y solo ganaste ${n.w}.`, W / 2, 1140, body(34), CREAM);
      rule(x, 1220, 340);
      if (!p) {
        text(x, 'Apunta el nombre:', W / 2, 1360, disp(56), CREAM);
        text(x, `en ${w.year + 1} toca revancha.`, W / 2, 1440, body(34), MUT);
      } else {
        text(x, 'EN CAMBIO, TE ENCANTA VER A', W / 2, 1330, body(28, 700), TEAL, { spacing: 5 });
        icon(x, A.square(p.key), W / 2 - 90, 1370, 180);
        text(x, cn(p.key), W / 2, 1630, disp(56), CREAM);
        text(x, `Ganaste ${p.w} de ${p.g} contra ${cn(p.key)}`, W / 2, 1690, body(30), MUT);
      }
    });
  }

  add('ritmo', 'Tu ritmo', [['splash', m2]], (x, A) => {
    frame(x, A.splash(m2), 'Tu ritmo', name, w.year, 0.5);
    text(x, `Tu mes fue ${MONTHS[w.topMonth]}`, W / 2, 640, disp(60), CREAM);
    const max = Math.max(...w.months), bw = 62, x0 = (W - 12 * bw - 11 * 14) / 2;
    w.months.forEach((v, i) => {
      const h = max ? (v / max) * 360 : 0, px = x0 + i * (bw + 14);
      x.fillStyle = i === w.topMonth ? GOLD : 'rgba(200,170,110,.3)'; x.fillRect(px, 1100 - h, bw, h);
      text(x, MONTHS[i][0].toUpperCase(), px + bw / 2, 1145, body(26, 700), i === w.topMonth ? GOLD : MUT);
    });
    rule(x, 1215, 380);
    text(x, `Los ${DAYS[w.topDay]}${/s$/.test(DAYS[w.topDay]) ? '' : 's'} a las ${w.topHour}:00 son tu hora`, W / 2, 1310, body(38, 600), CREAM);
    triple(x, [[String(w.winStreak), 'victorias seguidas', TEAL], [String(w.lossStreak), 'derrotas seguidas', RED], [num(w.night), 'de madrugada', GOLD]], 1470);
    text(x, `${num(w.cs)} súbditos farmeados · ${num(w.wards)} wards puestas`, W / 2, 1640, body(30), MUT);
  });

  add('estilo', 'Tu estilo', [['splash', m3]], (x, A) => {
    frame(x, A.splash(m3), `En ${w.year} fuiste`, name, w.year, 0.6);
    text(x, w.style.name.toUpperCase(), W / 2, 1000, disp(104, 900), GOLD);
    wrap(x, w.style.text, W / 2, 1090, body(40), CREAM, 820, 56);
    if (A.coach) { const s = 560 / A.coach.height, cw = A.coach.width * s; x.drawImage(A.coach, (W - cw) / 2, 1200, cw, 560); }
  });

  if (team) {
    add('equipo', 'Vuestro equipo', [['splash', m2]], (x, A) => {
      frame(x, A.splash(m2), 'Y juntos', 'El grupo', w.year, 0.8);
      text(x, num(team.g), W / 2, 880, disp(220, 900), GOLD);
      text(x, 'PARTIDAS EN GRUPO', W / 2, 965, disp(48), CREAM, { spacing: 10 });
      triple(x, [[num(team.hours), 'horas'], [pc(team.w / team.g), 'winrate', team.w * 2 >= team.g ? TEAL : RED], [num(team.kills), 'kills vuestras', TEAL]], 1110);
      rule(x, 1185, 380);
      const duo = (title, d, y) => {
        if (!d) return;
        text(x, title, W / 2, y, body(28, 700), TEAL, { spacing: 5 });
        text(x, d.names.join('  +  '), W / 2, y + 80, disp(52), CREAM);
        text(x, `${d.g} partidas · ${pc(d.w / d.g)} de victorias`, W / 2, y + 130, body(30), MUT);
      };
      duo('LA PAREJA INSEPARABLE', team.topDuo, 1260);
      duo('LA PAREJA QUE MÁS GANA', team.bestDuo, 1460);
      if (team.five) text(x, `Los cinco a la vez: ${team.five} partidas, ${team.fiveW} ganadas.`, W / 2, 1680, body(32, 600), GOLD);
    });
  }

  add('resumen', 'Resumen', [['splash', c.key], ...w.champs.slice(0, 3).map((q) => ['square', q.key])], (x, A) => {
    frame(x, A.splash(c.key), `Mi ${w.year} en la Grieta`, name, w.year);
    w.champs.slice(0, 3).forEach((q, i) => {
      const px = W / 2 + (i - 1) * 250 - 100;
      icon(x, A.square(q.key), px, 880, 200);
      text(x, cn(q.key), px + 100, 1130, body(28, 700), CREAM, { max: 230 });
    });
    rule(x, 1180, 380);
    triple(x, [[num(w.g), 'partidas'], [num(w.hours), 'horas'], [pc(w.wr), 'winrate', w.wr >= 0.5 ? TEAL : RED]], 1300);
    triple(x, [[w.kda.toFixed(2), 'KDA', GOLD], [String(w.winStreak), 'mejor racha', TEAL], [String(w.champCount), 'campeones']], 1450);
    if (w.duos.length) text(x, `Mi dúo: ${w.duos[0].name}`, W / 2, 1600, body(36, 600), CREAM);
    text(x, w.style.name, W / 2, 1690, disp(54), GOLD);
  });

  return list;
}
