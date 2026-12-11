// Movimiento de la app: números que suben al entrar, tarjetas que reaccionan al ratón y barra de progreso al sincronizar.
// Todo se apaga con «Reducir movimiento» de Windows.
const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const NUM = /^(\d+(?:\.\d+)?)(%?)$/;

// Sube los números de las cifras principales desde 0. El valor final se pone siempre al acabar (aunque la ventana no pinte fotogramas).
export function countUp(root, ms = 900) {
  if (reduce() || !root) return;
  for (const el of root.querySelectorAll('.cl-sum b, .cl-nums b, .kpi b, .ph-ring b')) {
    if (el.children.length) continue;
    const text = el.textContent.trim(), m = NUM.exec(text);
    if (!m || !(+m[1] > 0)) continue;
    const to = +m[1], dec = (m[1].split('.')[1] || '').length, suf = m[2], t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      if (el.isConnected && k < 1) { el.textContent = (to * (1 - Math.pow(1 - k, 3))).toFixed(dec) + suf; requestAnimationFrame(step); }
    };
    el.textContent = (0).toFixed(dec) + suf;
    requestAnimationFrame(step);
    setTimeout(() => { if (el.isConnected) el.textContent = text; }, ms + 120);
  }
}

// Las tarjetas de jugador se inclinan un poco hacia el ratón y brilla la zona que apunta
export function initTilt() {
  let cur = null;
  const clear = (c) => { if (c) { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); } };
  document.addEventListener('mousemove', (e) => {
    const c = !reduce() && e.target.closest ? e.target.closest('.cl-card') : null;
    if (cur && cur !== c) clear(cur);
    cur = c;
    if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.setProperty('--ry', ((x - 0.5) * 8).toFixed(2) + 'deg');
    c.style.setProperty('--rx', ((0.5 - y) * 6).toFixed(2) + 'deg');
    c.style.setProperty('--mx', (x * 100).toFixed(0) + '%');
    c.style.setProperty('--my', (y * 100).toFixed(0) + '%');
  }, { passive: true });
  document.addEventListener('mouseleave', () => { clear(cur); cur = null; });
}
