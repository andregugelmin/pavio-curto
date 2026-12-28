// Quantos tiros acertam o que está desenhado sob o cursor, antes e depois de aim.mjs: node web/tests/mira-medida.mjs
import { HIVELING, KIND } from '../sim.mjs';
import { ground } from '../aim.mjs';
import { KINDS } from '../render/horde.mjs';
import { scene, shoot } from './alvo.mjs';

const WAYS = { lado: [1, 0], cima: [0, -1], baixo: [0, 1], diagonal: [0.7, -0.7] }, PARTS = { pés: 0, tronco: 0.45, cabeça: 0.88 }, N = 8;
const raw = (sim, x, y) => ({ x, y }), now = (sim, x, y) => ground(sim, x, y, false);
async function rate(kind, how, { dist = [120, 250], ways = Object.values(WAYS), parts = Object.values(PARTS), level = 1, top = 33 } = {}) {
  let hit = 0, all = 0;
  for (const d of dist) for (const [a, b] of ways) for (const part of parts) for (let seed = 1; seed <= N; seed++) {
    const c = await scene({ kind, dx: a * d, dy: b * d, seed, level });
    all++; hit += shoot(c, sim => how(sim, c.at.x, c.at.y - part * top));
  }
  return `${Math.round(hit / all * 100)}%`;
}
const names = Object.entries({ ...KIND, hiveling: HIVELING });
console.log('| inimigo | desenhado acima dos pés | raio de acerto do míssil | pés | tronco | cabeça | depois, em qualquer parte |\n|---|---|---|---|---|---|---|');
for (const [name, kind] of names) {
  const { sim } = await scene({}), k = KINDS[name], top = k.top * (k.size ?? 1), opts = p => ({ ways: [WAYS.lado, WAYS.diagonal], parts: [PARTS[p]], top });
  console.log(`| ${name} | ${Math.round(top)} | ${sim.radius(kind) + 3} | ${await rate(kind, raw, opts('pés'))} | ${await rate(kind, raw, opts('tronco'))} | ${await rate(kind, raw, opts('cabeça'))} | ${await rate(kind, now, { top })} |`);
}
console.log('\nAndarilho sozinho, mira perfeita nos pés, por nível da arma e distância:');
for (const level of [1, 2, 3, 4, 5]) console.log(`nível ${level}: ${(await Promise.all([80, 120, 200, 300, 400, 550].map(async d => `${d}: ${await rate(0, raw, { dist: [d], parts: [0], level })}`))).join('   ')}`);
