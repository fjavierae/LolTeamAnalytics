// Gráficos SVG propios (sin dependencias)
import { RADAR_AXES } from './analytics.js';

export function radar(series, { size = 300, axes = RADAR_AXES, labels = true } = {}) {
  const c = size / 2, R = size / 2 - (labels ? 46 : 14), n = axes.length;
  const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [c + Math.cos(a) * R * v, c + Math.sin(a) * R * v]; };
  let g = '';
  for (const lv of [0.25, 0.5, 0.75, 1]) g += `<polygon points="${axes.map((_, i) => pt(i, lv).join(',')).join(' ')}" class="rg"/>`;
  axes.forEach((_, i) => { const [x, y] = pt(i, 1); g += `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" class="rg"/>`; });
  if (labels) axes.forEach((l, i) => {
    const [x, y] = pt(i, 1.2); const anchor = Math.abs(x - c) < 6 ? 'middle' : x > c ? 'start' : 'end';
    g += `<text x="${x}" y="${y + 4}" text-anchor="${anchor}" class="rl">${l}</text>`;
  });
  series.forEach((s, k) => {
    const pts = s.values.map((v, i) => pt(i, Math.max(0.02, v / 100)).join(',')).join(' ');
    g += `<polygon points="${pts}" fill="${s.color}" fill-opacity="${s.fill ?? 0.18}" stroke="${s.color}" stroke-width="${s.width ?? 2}" stroke-linejoin="round" style="animation-delay:${k * 80}ms" class="rpoly"/>`;
    if (s.dots !== false) s.values.forEach((v, i) => { const [x, y] = pt(i, Math.max(0.02, v / 100)); g += `<circle cx="${x}" cy="${y}" r="3" fill="${s.color}"/>`; });
  });
  return `<svg viewBox="0 0 ${size} ${size}" class="radar">${g}</svg>`;
}

export function ring(value, { size = 96, stroke = 9, color = 'var(--gold)', label = '', sub = '' } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value || 0));
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v)}" transform="rotate(-90 ${size / 2} ${size / 2})" class="ring-arc" style="--c:${c}"/></svg>
    <div class="ring-t"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
}

export function spark(values, { w = 120, h = 34, color = 'var(--gold)' } = {}) {
  if (values.length < 2) return '';
  const mx = Math.max(...values), mn = Math.min(...values), rg = mx - mn || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 3 - ((v - mn) / rg) * (h - 6)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="spark"><path d="${d} L${w} ${h} L0 ${h} Z" fill="${color}" opacity=".15"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

// Color de win rate: rojo → neutro → verde/teal
export const wrColor = (wr) => (wr >= 0.55 ? 'var(--win)' : wr >= 0.47 ? 'var(--gold)' : 'var(--loss)');
export function bar(value, { color, max = 1, h = 8 } = {}) {
  return `<div class="bar" style="height:${h}px"><i style="width:${Math.max(0, Math.min(1, value / max)) * 100}%;background:${color || wrColor(value)}"></i></div>`;
}
