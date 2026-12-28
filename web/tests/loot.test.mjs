import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDrops, planLoot, rarityOf, reelAt, summarize } from '../loot.mjs';

const elite = fakeDrops([['saw', 3], ['missile', 'evolve'], ['luck', 1]]);
const five = fakeDrops([['saw', 3], ['luck', 1], ['can', 5], ['missile', 'evolve'], ['heal', 0]]);

test('cada item tem a raridade do que rendeu', () => {
  assert.deepEqual(five.map(rarityOf), ['common', 'rare', 'epic', 'evolution', 'common']);
  assert.throws(() => fakeDrops([['nada', 1]]), RangeError);
});
test('a evolução para por último e nada se perde', () => {
  for (const drops of [elite, five]) for (const calm of [false, true]) {
    const plan = planLoot({ boss: drops.length > 3, drops }, calm);
    assert.ok(plan.drops.at(-1).evolved);
    assert.deepEqual(new Set(plan.drops), new Set(drops));
    assert.ok(plan.stops.every((s, i) => s > (plan.stops[i - 1] ?? plan.open)));
    assert.ok(plan.end >= plan.shows.at(-1)[1]);
  }
});
test('o suspense cresce, o de elite é rápido e o de chefe dura mais', () => {
  const plain = five.filter(d => !d.evolved), boss = planLoot({ boss: true, drops: [...plain, plain[0]] }), small = planLoot({ boss: false, drops: plain.slice(0, 3) });
  for (const { stops } of [boss, small]) { const gaps = stops.slice(1).map((s, i) => s - stops[i]); assert.ok(gaps.every((g, i) => !i || g > gaps[i - 1])); }
  assert.equal(boss.stops.length, 5);
  assert.ok(boss.end >= 6 && boss.end <= 7, `chefe ${boss.end}`);
  assert.ok(small.end >= 2.5 && small.end <= 3.2, `elite ${small.end}`);
  assert.ok(planLoot({ boss: true, drops: five }).end < 8);
});
test('a fita anda sempre para o resultado e para nele', () => {
  for (const brake of [0.7, 1.1, 1.7]) for (let t = 3; t > 0; t -= 0.01) assert.ok(reelAt(t, brake) >= reelAt(t - 0.01, brake) - 0.14);
  assert.ok(Math.abs(reelAt(0)) < 1e-9 && Math.abs(reelAt(-0.8)) < 0.001);
});
test('o resumo conta armas, passivas, níveis e evoluções', () => {
  const passive = i => i === fakeDrops([['luck', 1]])[0].item;
  assert.equal(summarize(five, passive), '1 evolução, 1 passiva nova, 2 níveis a mais e 1 cura');
  assert.equal(summarize(fakeDrops([['saw', 3]]), passive), '1 nível a mais');
  // o Trevo rende um nível a mais: conta dois
  assert.equal(summarize(fakeDrops([['saw', 4, 2]]), passive), '2 níveis a mais');
});
