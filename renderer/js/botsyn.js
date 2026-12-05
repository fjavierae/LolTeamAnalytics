// Línea de bot como pareja: sinergia ADC + support. Mezcla lo que gana el dúo en solo queue (OP.GG, solo sus mejores parejas)
// con cómo encajan sus funciones (reglas de juego, no un dato). La composición entera la valora aparte la IA.
import { champ } from './core.js';
import { traits } from './plans.js';
import { comboGain } from './wombo.js';
import { ogSyn } from './opggdata.js';

// puntuación aproximada entre -1 y 3, con el motivo principal
export function botSynergy(adc, sup) {
  if (!adc || !sup) return { v: 0, why: '' };
  const a = traits(adc), s = traits(sup), why = [];
  let v = 0;
  const add = (x, text) => { v += x; if (x > 0) why.push([x, text]); };
  const og = ogSyn(adc, 'BOTTOM', 'UTILITY', sup) || ogSyn(sup, 'UTILITY', 'BOTTOM', adc);
  if (og) add(Math.max(0.2, Math.min(1.4, 0.6 + (og.wr - 0.5) * 12)), `dúo fuerte en solo queue (${Math.round(og.wr * 100)}%)`);
  const hyper = a.carry && a.lv('dive') < 0.5, allIn = a.lv('dive') >= 0.5;
  if (hyper && (s.enchanter || s.lv('peel') >= 1)) add(1, 'carry protegido: escala con peel al lado');
  if (a.lv('poke') >= 0.5 && s.lv('poke') >= 0.5) add(0.9, 'los dos desgastan: línea de poke');
  if (allIn && s.lv('engage') >= 1) add(1.1, 'entran juntos: engage y remate');
  else if (a.lv('follow') >= 0.5 && s.lv('engage') >= 1) add(0.7, 'el support inicia y el ADC sigue');
  if (s.lv('pick') >= 1 && (a.lv('burst') >= 0.5 || a.lv('follow') >= 0.5)) add(0.5, 'una atrapada del support se convierte en kill');
  const combo = comboGain([sup], adc);
  if (combo.gain >= 0.4) add(0.9 * combo.gain, 'combo entre los dos');
  if (allIn && s.enchanter && s.lv('engage') < 0.5) add(-0.8, '');
  if (hyper && s.lv('peel') < 0.5 && !s.front) add(-0.7, ''); // un carry inmóvil sin nadie que le proteja ni aguante delante
  why.sort((x, y) => y[0] - x[0]);
  return { v: Math.max(-1, Math.min(3, v)), why: why.length ? why[0][1] : '' };
}
