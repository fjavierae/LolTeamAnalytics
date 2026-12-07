// Teclado: lo pulsable que no es un botón (filas de partidas, tarjetas…) recibe foco y responde a Intro y Espacio.
const NATIVE = 'button,a[href],input,select,textarea,label,summary';

export function keyboardSupport(selector) {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  const mark = () => {
    for (const el of document.body.querySelectorAll(selector)) {
      if (el.matches(NATIVE) || el.hasAttribute('tabindex') || el.querySelector(NATIVE)) continue;
      el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button'); el.dataset.kb = '1';
    }
  };
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; setTimeout(() => { queued = false; mark(); }, 30); }).observe(document.body, { childList: true, subtree: true });
  mark();
  document.addEventListener('keydown', (e) => {
    const el = e.target;
    if ((e.key !== 'Enter' && e.key !== ' ') || !el || !el.dataset || !el.dataset.kb) return;
    e.preventDefault(); el.click();
  });
}
