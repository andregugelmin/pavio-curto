// Mirar em qualquer parte do corpo desenhado acerta. node --test web/tests/aim.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { H, HIVELING, KIND } from '../sim.mjs';
import { ground, under } from '../aim.mjs';
import { KINDS, SHOT_HEIGHT } from '../render/horde.mjs';
import { scene, shoot } from './alvo.mjs';

const WAYS = [[1, 0], [-1, 0], [0, -1], [0, 1], [0.7, -0.7], [0.7, 0.7]], PARTS = [0, 0.45, 0.88];
/// Atira em cada parte do corpo, de todos os lados, e lista o que não acertou.
async function misses(options, button, lob, dist = 200) {
  const out = [], k = options.kind === HIVELING ? KINDS.hiveling : KINDS[Object.keys(KIND).find(n => KIND[n] === (options.kind ?? 0))];
  for (const [a, b] of WAYS) for (const part of PARTS) {
    const c = await scene({ ...options, dx: a * dist, dy: b * dist }), y = c.at.y - part * k.top * (k.size ?? 1);
    if (!shoot(c, sim => ground(sim, c.at.x, y, lob), { button })) out.push(`${a},${b} em ${part}`);
  }
  return out;
}
for (const [name, kind] of [...Object.entries(KIND), ['hiveling', HIVELING]]) test(`o míssil acerta onde se mira: ${name}`, async () => assert.deepEqual(await misses({ kind }, 'fire', false), []));
test('raio e chamas acertam onde se mira', async () => {
  assert.deepEqual(await misses({ character: 'eletricista' }, 'fire', false, 150), []);
  assert.deepEqual(await misses({ character: 'piromaniaca' }, 'fire', false, 90), []);
});
test('morteiro e granada caem nos pés de quem está sob o cursor', async () => {
  assert.deepEqual(await misses({ character: 'geada' }, 'fire', true), []);
  assert.deepEqual(await misses({ character: 'geada' }, 'prep', true), []);
});
test('no vazio o arremesso cai no cursor, e o tiro reto passa por ele', async () => {
  const { sim } = await scene({ dx: 200 });
  assert.deepEqual(ground(sim, 1500, 1500, true), { x: 1500, y: 1500, radius: 0, body: false });
  assert.equal(ground(sim, 1500, 1500, false).y - SHOT_HEIGHT, 1500);
});
test('entre dois corpos sobrepostos vale o da frente; morto e o que está fora do desenho não contam', async () => {
  const { sim, at } = await scene({ dx: 200 }), { z, w, ZS } = sim;
  z.copyWithin(ZS, 0, ZS); w[H.nz] = 2; z[ZS + 1] = at.y + 12;
  assert.equal(under(sim, at.x, at.y - 8).y, at.y + 12);
  z[ZS + 4] = 0;
  assert.equal(under(sim, at.x, at.y - 8).y, at.y);
  assert.equal(under(sim, at.x + 40, at.y - 8), null);
  assert.equal(under(sim, at.x, at.y - 50), null);
});
