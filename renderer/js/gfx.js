// Gráficas con Apache ECharts (renderer/vendor/echarts.min.js). Cada gráfica deja un hueco en el HTML y se dibuja después de pintar la vista.

const jobs = new Map();
let seq = 0, live = [];
const BLUE = '#0acbe6', RED = '#e84057', GOLD = '#c8aa6e', MUT = '#8f8b80', GRID = 'rgba(200,170,110,.12)', TXT = '#f0e6d2';

export function chart(option, height = 240) {
  const id = `ec${++seq}`;
  jobs.set(id, option);
  return `<div class="ec" id="${id}" style="height:${height}px"></div>`;
}
export function mountCharts(root) {
  live.forEach((c) => { try { c.dispose(); } catch { /* ya liberada */ } });
  live = [];
  if (typeof window !== 'undefined' && window.echarts && root) {
    for (const el of root.querySelectorAll('.ec')) {
      const opt = jobs.get(el.id);
      if (!opt) continue;
      const c = window.echarts.init(el, null, { renderer: 'canvas' });
      c.setOption(opt); live.push(c);
    }
    if (!window.__ecResize) { window.__ecResize = true; window.addEventListener('resize', () => live.forEach((c) => c.resize())); }
  }
  jobs.clear();
}

const axis = (extra = {}) => ({ axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: MUT, fontSize: 11 }, splitLine: { lineStyle: { color: GRID } }, ...extra });
const base = (extra) => ({ backgroundColor: 'transparent', animationDuration: 500, textStyle: { fontFamily: 'Inter, Segoe UI, sans-serif' }, grid: { left: 46, right: 14, top: 18, bottom: 26 }, tooltip: { trigger: 'axis', backgroundColor: '#010a13', borderColor: GOLD, borderWidth: 1, textStyle: { color: TXT, fontSize: 12 } }, ...extra });
const fade = (color) => ({ type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: `${color}66` }, { offset: 1, color: `${color}05` }] });

// oro de ventaja medio minuto a minuto, separando victorias y derrotas
export function goldCurves(matches) {
  const sum = { w: [], l: [] };
  for (const m of matches) {
    if (!m.tl || !m.tl.g) continue;
    const ours = [], theirs = [];
    m.participants.forEach((p, i) => (p.teamId === m.us ? ours : theirs).push(i));
    const k = m.win ? 'w' : 'l';
    m.tl.g.slice(0, 36).forEach((row, t) => {
      const d = ours.reduce((s, i) => s + row[i], 0) - theirs.reduce((s, i) => s + row[i], 0), c = (sum[k][t] = sum[k][t] || { s: 0, n: 0 });
      c.s += d; c.n++;
    });
  }
  const line = (l) => { const out = []; for (let t = 0; t < 36; t++) { const c = l[t]; if (!c || c.n < 15) break; out.push(Math.round(c.s / c.n)); } return out; };
  return { win: line(sum.w), loss: line(sum.l) };
}
export function goldChart(matches, loading = false) {
  const C = goldCurves(matches), n = Math.max(C.win.length, C.loss.length);
  if (n < 10) return `<div class="empty sm ${loading ? 'cl-loading' : ''}">${loading ? 'Leyendo las líneas de tiempo de vuestras partidas…' : 'Hacen falta más partidas con línea de tiempo para esta gráfica.'}</div>`;
  const serie = (name, data, color) => ({ name, type: 'line', data, smooth: true, showSymbol: false, lineStyle: { width: 2, color }, itemStyle: { color }, areaStyle: { color: fade(color), origin: 'auto' } });
  return chart(base({
    legend: { top: 0, right: 0, textStyle: { color: MUT, fontSize: 11 }, itemWidth: 14, itemHeight: 3 },
    xAxis: axis({ type: 'category', data: Array.from({ length: n }, (_, i) => `${i}'`), splitLine: { show: false }, boundaryGap: false }),
    yAxis: axis({ type: 'value', axisLabel: { color: MUT, fontSize: 11, formatter: (v) => (v ? `${v > 0 ? '+' : ''}${Math.round(v / 100) / 10}k` : '0') } }),
    series: [serie('Victorias', C.win, BLUE), serie('Derrotas', C.loss, RED)],
  }), 230);
}

// win rate móvil de las últimas partidas juntos
export function formChart(matches, win = 30) {
  const list = [...matches].sort((a, b) => (a.start || 0) - (b.start || 0));
  if (list.length < win + 5) return '<div class="empty sm">Hacen falta más partidas para ver la evolución.</div>';
  const pts = [];
  for (let i = win; i <= list.length; i++) pts.push({ t: list[i - 1].start, v: Math.round((list.slice(i - win, i).filter((m) => m.win).length / win) * 1000) / 10 });
  const last = pts.slice(-220); // por partidas, no por fechas: los parones no estiran la línea
  return chart(base({
    xAxis: axis({ type: 'category', boundaryGap: false, splitLine: { show: false }, data: last.map((p) => new Date(p.t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })) }),
    yAxis: axis({ type: 'value', min: (v) => Math.max(0, Math.floor(v.min / 10) * 10), max: (v) => Math.min(100, Math.ceil(v.max / 10) * 10), axisLabel: { color: MUT, fontSize: 11, formatter: '{value}%' } }),
    tooltip: { trigger: 'axis', backgroundColor: '#010a13', borderColor: GOLD, textStyle: { color: TXT, fontSize: 12 }, valueFormatter: (v) => `${v}% en las ${win} partidas hasta ahí` },
    series: [{ type: 'line', data: last.map((p) => p.v), showSymbol: false, smooth: 0.25, lineStyle: { width: 2, color: GOLD }, itemStyle: { color: GOLD }, areaStyle: { color: fade(GOLD) }, markLine: { silent: true, symbol: 'none', lineStyle: { color: MUT, type: 'dashed' }, label: { show: false }, data: [{ yAxis: 50 }] } }],
  }), 230);
}

// porcentajes sueltos: un hexágono por dato, con el borde relleno hasta el win rate (azul gana, rojo pierde)
const HEX = '50,4 92,27 92,73 50,96 8,73 8,27';
export function gem(label, wr, g, sub) {
  const has = g > 0, v = has ? Math.round(wr * 100) : 0;
  return `<div class="gem ${has ? '' : 'off'}"><svg viewBox="0 0 100 100"><polygon points="${HEX}" class="gem-bg"/>${has ? `<polygon points="${HEX}" fill="none" stroke="${wr >= 0.5 ? BLUE : RED}" stroke-width="7" pathLength="100" stroke-dasharray="${v} 100"/>` : ''}<text x="50" y="59" text-anchor="middle">${has ? `${v}%` : '–'}</text></svg><b>${label}</b><small>${sub ?? `${g} partidas`}</small></div>`;
}
export const gems = (items) => (items.some((x) => x.g) ? `<div class="gems">${items.map((x) => gem(x.label, x.wr, x.g, x.sub)).join('')}</div>` : '<div class="empty sm">Sin datos.</div>');

// categorías en orden (duración, día, hora): columnas desde el 50%, arriba se gana y abajo se pierde
export function deltaChart(items, height = 250) {
  if (!items.some((x) => x.g)) return '<div class="empty sm">Sin datos.</div>';
  const data = items.map((x) => { const v = x.g ? Math.round(x.wr * 100) : null, up = v >= 50; return { value: v == null ? null : v - 50, g: x.g, wr: v, itemStyle: { color: up ? BLUE : RED, opacity: x.g < 40 ? 0.45 : 1 }, label: { position: up ? 'top' : 'bottom' } }; });
  const span = Math.max(8, ...data.map((d) => Math.abs(d.value || 0))) + 6;
  return chart(base({
    grid: { left: 6, right: 6, top: 8, bottom: 38 },
    tooltip: { trigger: 'item', backgroundColor: '#010a13', borderColor: GOLD, textStyle: { color: TXT, fontSize: 12 }, formatter: (p) => `${items[p.dataIndex].label}<br><b>${p.data.wr}%</b> de victorias · ${p.data.g} partidas` },
    xAxis: { type: 'category', data: items.map((x) => `{a|${x.label}}\n{b|${x.g}}`), axisLine: { show: false }, axisTick: { show: false }, position: 'bottom', axisLabel: { interval: 0, margin: 6, rich: { a: { color: TXT, fontSize: 11, lineHeight: 16 }, b: { color: MUT, fontSize: 10 } } } },
    yAxis: { type: 'value', min: -span, max: span, show: false },
    series: [{ type: 'bar', barMaxWidth: 30, data, label: { show: true, color: TXT, fontWeight: 700, fontSize: 12, formatter: (p) => `${p.data.wr}%` }, markLine: { silent: true, symbol: 'none', lineStyle: { color: GOLD, type: 'solid', width: 1 }, label: { show: false }, data: [{ yAxis: 0 }] } }],
  }), height);
}

// una métrica semana a semana
export function trendChart(labels, values, games, show) {
  return chart(base({
    grid: { left: 56, right: 18, top: 16, bottom: 28 },
    tooltip: { trigger: 'axis', backgroundColor: '#010a13', borderColor: GOLD, textStyle: { color: TXT, fontSize: 12 }, formatter: (l) => { const i = l[0].dataIndex; return `${labels[i]}<br><b>${Number.isNaN(values[i]) ? '–' : show(values[i])}</b> · ${games[i]} partidas`; } },
    xAxis: axis({ type: 'category', boundaryGap: false, splitLine: { show: false }, data: labels }),
    yAxis: axis({ type: 'value', scale: true, axisLabel: { color: MUT, fontSize: 11, formatter: (v) => show(v) } }),
    series: [{ type: 'line', connectNulls: true, data: values.map((v) => (Number.isNaN(v) ? null : v)), symbol: 'diamond', symbolSize: 10, lineStyle: { width: 2, color: GOLD }, itemStyle: { color: GOLD }, areaStyle: { color: fade(GOLD), origin: 'start' } }],
  }), 250);
}

// LP a lo largo del tiempo: línea continua con las fotos reales y discontinua con la parte estimada
export function lpChart(points, label, ticks) {
  const real = points.filter((p) => p.real), est = points.filter((p) => !p.real);
  const join = est.length && real.length ? [est[est.length - 1], real[0]] : [];
  const ser = (name, arr, dashed) => ({ name, type: 'line', data: arr.map((p) => [p.t, Math.round(p.v)]), symbol: dashed ? 'none' : 'circle', symbolSize: 7, smooth: false, lineStyle: { width: 2, color: dashed ? MUT : GOLD, type: dashed ? 'dashed' : 'solid' }, itemStyle: { color: GOLD }, areaStyle: dashed ? undefined : { color: fade(GOLD), origin: 'start' } });
  const series = [ser('Estimado', est, true), ser('Real', real, false)];
  if (join.length) series.push({ type: 'line', data: join.map((p) => [p.t, Math.round(p.v)]), symbol: 'none', lineStyle: { width: 2, color: MUT, type: 'dashed' }, tooltip: { show: false } });
  return chart(base({
    grid: { left: 92, right: 18, top: 16, bottom: 28 },
    tooltip: { trigger: 'axis', backgroundColor: '#010a13', borderColor: GOLD, textStyle: { color: TXT, fontSize: 12 }, formatter: (l) => { const x = l.find((q) => q.seriesName); if (!x) return ''; return `${new Date(x.value[0]).toLocaleDateString('es-ES')}<br><b>${label(x.value[1])}</b>${x.seriesName === 'Estimado' ? ' <span style="color:#8f8b80">(estimado)</span>' : ''}`; } },
    xAxis: axis({ type: 'time', splitLine: { show: false } }),
    yAxis: axis({ type: 'value', scale: true, interval: 100, axisLabel: { color: MUT, fontSize: 11, formatter: (v) => ticks(v) } }),
    series,
  }), 260);
}

export function sizeChart(sizes) {
  return gems(sizes.map((s) => ({ ...s, label: `${s.n} del grupo` })));
}
