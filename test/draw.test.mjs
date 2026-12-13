import test from 'node:test';
import assert from 'node:assert/strict';

const D = await import('../renderer/js/draw.js');

test('los trazos se guardan por momento, se deshacen, se borran y se pintan escalados', () => {
  const a = D.strokesOf('rec:1');
  a.push({ t: 'arrow', c: '#fff', pts: [[0, 0], [0.5, 0.5]] }, { t: 'circle', c: '#fff', pts: [[0.2, 0.2], [0.6, 0.8]] });
  assert.equal(D.strokesOf('rec:2').length, 0);
  const calls = [];
  const ctx = new Proxy({}, { get: (_t, k) => (...args) => calls.push([k, ...args]), set: () => true });
  D.paint(ctx, a, 1000, 500);
  assert.ok(calls.some((c) => c[0] === 'lineTo' && c[1] === 500 && c[2] === 250), 'la flecha acaba en la mitad del lienzo');
  const el = calls.find((c) => c[0] === 'ellipse');
  assert.deepEqual(el.slice(1, 5), [400, 250, 200, 150]);
  D.undo('rec:1');
  assert.equal(D.strokesOf('rec:1').length, 1);
  D.clear('rec:1');
  assert.equal(D.strokesOf('rec:1').length, 0);
});
