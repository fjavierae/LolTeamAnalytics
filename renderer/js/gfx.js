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
const fadeBar = (color) => ({ type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color }, { offset: 1, color: `${color}33` }] });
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

// columnas de win rate: azul por encima del 50%, rojo por debajo
export function wrChart(items, height = 220) {
  if (!items.some((x) => x.g)) return '<div class="empty sm">Sin datos.</div>';
  return chart(base({
    grid: { left: 8, right: 8, top: 26, bottom: 40 },
    tooltip: { trigger: 'item', backgroundColor: '#010a13', borderColor: GOLD, textStyle: { color: TXT, fontSize: 12 }, formatter: (p) => `${p.name.replace('\n', ' · ')}<br><b>${p.data.value ?? '–'}%</b>` },
    xAxis: axis({ type: 'category', splitLine: { show: false }, axisLabel: { color: MUT, fontSize: 10.5, interval: 0, lineHeight: 14, width: 90, overflow: 'break' }, data: items.map((x) => `${x.label}\n${x.g} part.`) }),
    yAxis: { type: 'value', min: 0, max: (v) => Math.min(100, Math.max(70, Math.ceil(v.max / 10) * 10)), show: false },
    series: [{ type: 'bar', barMaxWidth: 34, data: items.map((x) => ({ value: x.g ? Math.round(x.wr * 100) : null, itemStyle: { color: fadeBar(x.wr >= 0.5 ? BLUE : RED) } })), label: { show: true, position: 'top', color: TXT, fontWeight: 700, fontSize: 12, formatter: '{c}%' }, markLine: { silent: true, symbol: 'none', lineStyle: { color: GOLD, type: 'dashed', opacity: 0.5 }, label: { show: false }, data: [{ yAxis: 50 }] } }],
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

export function sizeChart(sizes) {
  const l = sizes.filter((s) => s.g);
  if (!l.length) return '<div class="empty sm">Sin datos.</div>';
  return chart(base({
    grid: { left: 92, right: 60, top: 6, bottom: 6 }, tooltip: { show: false },
    xAxis: { type: 'value', max: 100, show: false },
    yAxis: axis({ type: 'category', inverse: true, data: l.map((s) => `${s.n} del grupo`), splitLine: { show: false } }),
    series: [{ type: 'bar', barWidth: 12, showBackground: true, backgroundStyle: { color: 'rgba(255,255,255,.05)' }, data: l.map((s) => ({ value: Math.round(s.wr * 100), g: s.g, itemStyle: { color: s.wr >= 0.5 ? BLUE : RED } })), label: { show: true, position: 'right', color: TXT, fontWeight: 700, formatter: (p) => `${p.value}%  {s|${p.data.g}}`, rich: { s: { color: MUT, fontSize: 10, fontWeight: 400 } } } }],
  }), 40 + l.length * 34);
}
