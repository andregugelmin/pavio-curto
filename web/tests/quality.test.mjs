import test from 'node:test';
import assert from 'node:assert/strict';
import { createQualityKeeper } from '../quality.mjs';

const run = (k, seconds, cost) => { for (let t = 0; t < seconds; t += 1 / 60) k.frame(1 / 60, typeof cost === 'function' ? cost(t) : cost); };
const make = (quality = 'alta', auto = true) => { const seen = [], k = createQualityKeeper((name, fell) => seen.push([name, fell])); k.set(quality, auto); return [k, seen]; };

test('quadro caro sustentado baixa um degrau de cada vez, até o mais leve', () => {
  const [k] = make();
  run(k, 2, 20); assert.equal(k.now, 'media');
  run(k, 10, 20); assert.equal(k.now, 'leve');
});
test('um engasgo solto não baixa nada', () => {
  const [k] = make();
  run(k, 30, t => (t % 1 < 0.05 ? 60 : 7));
  assert.equal(k.now, 'alta');
});
test('volta quando sobra tempo, e demora mais a cada queda', () => {
  const [k] = make();
  const fall = () => { for (let i = 0; i < 600 && k.now === 'alta'; i++) k.frame(1 / 60, 20); assert.equal(k.now, 'media'); };
  fall(); run(k, 20, 5); assert.equal(k.now, 'media', 'cedo demais');
  run(k, 6, 5); assert.equal(k.now, 'alta');
  fall(); run(k, 40, 5); assert.equal(k.now, 'media');
});
test('nunca passa da escolha do jogador, e desligado não mexe', () => {
  const [k] = make('media');
  run(k, 60, 3); assert.equal(k.now, 'media');
  const [off, seen] = make('alta', false);
  run(off, 20, 40); assert.deepEqual(seen, [['alta', false]]);
});
test('partida nova volta à escolha; aba parada não conta', () => {
  const [k] = make();
  run(k, 2, 20); k.reset(); assert.equal(k.now, 'alta');
  for (let i = 0; i < 100; i++) k.frame(1, 40);
  assert.equal(k.now, 'alta');
});
