// Pizarra para explicar jugadas: se pinta encima de cualquier momento de repaso (vídeo o mapa). Basta con envolverlo en un
// elemento con data-draw="clave". Los trazos se guardan en fracciones de la imagen, así que aguantan cambios de tamaño y repintados.
export const COLORS = ['#ffd34d', '#ff4d5e', '#27d3f5', '#ffffff'];
export const TOOLS = [['pen', 'Lápiz'], ['arrow', 'Flecha'], ['circle', 'Círculo']];

const store = new Map(); // clave -> trazos (mientras la app está abierta)
const drawnAt = new Map(); // en un vídeo: segundo en el que se pintó
export const strokesOf = (key) => { let s = store.get(key); if (!s) store.set(key, (s = [])); return s; };
export const undo = (key) => { strokesOf(key).pop(); };
export const clear = (key) => { strokesOf(key).length = 0; };
let tool = 'arrow', color = COLORS[0];

// s: { t, c, pts: [[x, y] de 0 a 1] } sobre un lienzo de w × h
export function paint(ctx, list, w, h) {
  ctx.clearRect(0, 0, w, h);
  const lw = Math.max(3, w * 0.006);
  for (const s of list) {
    const p = s.pts.map(([x, y]) => [x * w, y * h]), a = p[0], b = p[p.length - 1];
    // un borde oscuro debajo para que se vea sobre cualquier fondo
    for (const [style, width] of [['rgba(0,0,0,.65)', lw + 3], [s.c, lw]]) {
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      if (s.t === 'circle') ctx.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, Math.PI * 2);
      else if (s.t === 'arrow') {
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), len = lw * 4;
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        for (const d of [-0.45, 0.45]) { ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - len * Math.cos(ang + d), b[1] - len * Math.sin(ang + d)); }
      } else { ctx.moveTo(a[0], a[1]); for (const q of p.slice(1)) ctx.lineTo(q[0], q[1]); if (p.length === 1) ctx.lineTo(a[0] + 0.1, a[1]); }
      ctx.stroke();
    }
  }
}

const btn = (act, label, extra = '') => `<button type="button" data-dw="${act}" ${extra}>${label}</button>`;
function barHtml(on) {
  if (!on) return btn('on', '✏️ Pintar para explicar', 'class="dw-open"');
  return `${TOOLS.map(([k, l]) => btn(`tool:${k}`, l, k === tool ? 'class="on"' : '')).join('')}<span class="dw-sep"></span>${COLORS.map((c) => btn(`color:${c}`, '', `class="dw-c${c === color ? ' on' : ''}" style="--c:${c}" title="Color"`)).join('')}<span class="dw-sep"></span>${btn('undo', 'Deshacer')}${btn('clear', 'Borrar todo')}${window.api && window.api.shotCopy ? btn('copy', 'Copiar imagen') : ''}${btn('off', 'Cerrar')}`;
}

function attach(host) {
  const target = host.firstElementChild;
  if (!target) return;
  host.dataset.dwReady = '1';
  const key = () => host.dataset.draw;
  const stage = document.createElement('div'), cv = document.createElement('canvas'), bar = document.createElement('div');
  stage.className = 'dw-stage'; cv.className = 'dw-cv'; bar.className = 'dw-bar';
  host.insertBefore(stage, target); stage.append(target, cv); host.append(bar);
  let on = false, cur = null;
  const redraw = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    paint(cv.getContext('2d'), strokesOf(key()), w, h);
  };
  const setOn = (v) => {
    on = v; cv.classList.toggle('on', on); bar.innerHTML = barHtml(on);
    if (on && target.tagName === 'VIDEO') target.pause();
    redraw();
  };
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  cv.addEventListener('pointerdown', (e) => {
    if (!on || e.button !== 0) return;
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    if (target.tagName === 'VIDEO') drawnAt.set(key(), target.currentTime);
    cur = { t: tool, c: color, pts: [at(e)] };
    strokesOf(key()).push(cur); redraw();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!cur) return;
    if (cur.t === 'pen') cur.pts.push(at(e)); else cur.pts[1] = at(e);
    redraw();
  });
  const end = () => { cur = null; };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('click', (e) => e.stopPropagation());
  bar.addEventListener('click', async (e) => {
    e.stopPropagation();
    const b = e.target.closest('[data-dw]');
    if (!b) return;
    const [kind, v] = b.dataset.dw.split(':');
    if (kind === 'on') return setOn(true);
    if (kind === 'off') return setOn(false);
    if (kind === 'tool') tool = v;
    else if (kind === 'color') color = v;
    else if (kind === 'undo') undo(key());
    else if (kind === 'clear') clear(key());
    else if (kind === 'copy') {
      stage.scrollIntoView({ block: 'nearest' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const r = stage.getBoundingClientRect();
      const res = await window.api.shotCopy({ x: r.left, y: r.top, width: r.width, height: r.height });
      b.textContent = res && res.ok ? 'Copiada: pégala en Discord' : 'No se pudo copiar';
      return;
    }
    bar.innerHTML = barHtml(on); redraw();
  });
  // en un vídeo, lo pintado explica ese instante: al seguir reproduciendo se borra
  if (target.tagName === 'VIDEO') {
    target.addEventListener('play', () => { clear(key()); if (on) setOn(false); else redraw(); });
    // saltar a otro instante también; volver al mismo (la pantalla se ha repintado) los conserva
    target.addEventListener('seeked', () => { if (Math.abs(target.currentTime - (drawnAt.get(key()) ?? target.currentTime)) > 0.5) clear(key()); redraw(); });
  }
  new ResizeObserver(redraw).observe(stage);
  setOn(false);
}

// las pantallas se repintan enteras: se vuelve a poner la pizarra en cuanto aparece algo con data-draw
export function watchDraw() {
  let queued = false;
  const scan = () => { queued = false; document.querySelectorAll('[data-draw]:not([data-dw-ready])').forEach(attach); };
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(scan); } }).observe(document.body, { childList: true, subtree: true });
  scan();
}
