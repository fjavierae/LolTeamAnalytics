import test from 'node:test';
import assert from 'node:assert/strict';
import { waveInsights } from '../renderer/js/waves.js';

// mid del equipo azul: en línea (x≈y), minutos 7–9 se va al río de arriba sin farmear
const mk = (away) => {
  const frames = [], cs = [];
  let c = 0;
  for (let m = 0; m <= 14; m++) {
    const out = away.includes(m), pos = Array.from({ length: 10 }, () => [7000, 7000]);
    pos[1] = out ? [4000, 10500] : [5200 + m * 200, 5200 + m * 200];
    frames.push([m * 60, pos]);
    c += out ? 0 : 8; cs.push(Array.from({ length: 10 }, (_, i) => (i === 1 ? c : 0)));
  }
  return { frames, cs, roles: ['TOP', 'MIDDLE', 'BOTTOM', 'JUNGLE', 'UTILITY', 'TOP', 'MIDDLE', 'BOTTOM', 'JUNGLE', 'UTILITY'], teams: [100, 100, 100, 100, 100, 200, 200, 200, 200, 200], us: 100, kills: [], mon: [], bld: [], name: () => 'Mid', zone: () => 'la jungla enemiga' };
};

test('viaje sin resultado: se señala con los súbditos perdidos', () => {
  const r = waveInsights(mk([7, 8, 9]));
  assert.equal(r.length, 1);
  assert.equal(r[0].tone, 'bad');
  assert.match(r[0].text, /dejó de farmear unos 24 súbditos/);
});

test('el mismo viaje con una kill suya cuenta como bueno', () => {
  const g = mk([7, 8, 9]); g.kills = [[500, 2, 6, 0]];
  const r = waveInsights(g);
  assert.equal(r[0].tone, 'good');
});

test('en línea todo el rato no sale nada', () => {
  assert.equal(waveInsights(mk([])).length, 0);
});
