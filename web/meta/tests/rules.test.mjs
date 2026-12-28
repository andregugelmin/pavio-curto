import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, BASE_BONUS, BASE_RULES, ITEMS, UPGRADES } from '../data.mjs';
import { applyResult, buildConfig, buyUpgrade, describe, hasCharacter, hasItem, newProgress, readResult, scrapFor, unlockedBy } from '../rules.mjs';
import { run, victory } from './helpers.mjs';

const freeze = o => { Object.values(o).forEach(v => typeof v === 'object' && v && freeze(v)); return Object.freeze(o); };
const rich = scrap => ({ ...newProgress(), scrap });

test('sucata soma abates, cadeia e vitória', () => {
  assert.deepEqual(scrapFor(readResult(run({ kills: 10000, bestChain: 200 }))),
    { kills: 100, chain: 40, win: 0, threat: 0, cards: 0, total: 140 });
  assert.equal(scrapFor(readResult(run({ kills: 10000, bestChain: 400, won: true }))).total, 100 + 80 + 150);
});

test('faixas da cadeia começam no valor exato', () => {
  const chain = n => scrapFor(readResult(run({ bestChain: n }))).chain;
  assert.deepEqual([9, 10, 24, 25, 59, 60, 149, 150, 399, 400, 9999].map(chain), [0, 5, 5, 10, 10, 20, 20, 40, 40, 80, 80]);
});

test('ameaça aumenta a sucata em 10% por nível acima do primeiro, menos a das cartas', () => {
  const s = scrapFor(readResult(run({ kills: 10000, bestChain: 0, threat: 6, scrap: 30 })));
  assert.deepEqual([s.threat, s.cards, s.total], [50, 30, 180]);
});

test('a cadeia que a conquista pede libera a Carga de demolição', () => {
  const goal = unlockedBy('item', 'charge').when.bestChain;
  assert.equal(hasItem(newProgress(), 'charge'), false);
  assert.equal(hasItem(applyResult(newProgress(), run({ bestChain: goal - 1 })).progress, 'charge'), false);
  const { progress, summary } = applyResult(newProgress(), run({ bestChain: goal }));
  assert.equal(hasItem(progress, 'charge'), true);
  assert.ok(summary.unlocked.some(u => u.kind === 'item' && u.id === 'charge'));
});

test('conquista só paga uma vez', () => {
  const first = applyResult(newProgress(), run({ bestChain: 25 }));
  assert.equal(first.summary.scrap.achievements, 30);
  const second = applyResult(first.progress, run({ bestChain: 25 }));
  assert.equal(second.summary.scrap.achievements, 0);
  assert.deepEqual(second.summary.unlocked, []);
  assert.equal(second.progress.scrap, first.summary.scrap.total + second.summary.scrap.total);
});

test('vencer na ameaça N libera a N + 1, e perder não libera', () => {
  assert.equal(applyResult(newProgress(), run()).progress.threat, 1);
  const { progress, summary } = applyResult(newProgress(), victory());
  assert.equal(progress.threat, 2);
  assert.ok(summary.unlocked.some(u => u.kind === 'threat' && u.id === 2));
  // repetir a ameaça 1 não anda
  assert.equal(applyResult(progress, victory()).progress.threat, 2);
  assert.equal(applyResult({ ...progress, threat: 10 }, victory({ threat: 10 })).progress.threat, 10);
});

test('condição com personagem e nível máximo é respeitada', () => {
  const ids = change => applyResult(newProgress(), victory(change)).summary.achievements;
  assert.ok(ids({ character: 'piromaniaca' }).includes('vitoria-piromaniaca'));
  assert.ok(!ids({ character: 'piromaniaca' }).includes('vitoria-sapador'));
  const { levelMax } = ACHIEVEMENTS.find(a => a.id === 'dieta').when;
  assert.ok(ids({ level: levelMax }).includes('dieta'));
  assert.ok(!ids({ level: levelMax + 1 }).includes('dieta'));
});

test('condições viram texto', () => {
  assert.equal(describe({ won: true, character: 'piromaniaca' }), 'Vença a partida com a Piromaníaca');
  assert.equal(describe({ boss: 'colmeia', threat: 3 }), 'Derrote a Colmeia na ameaça 3 ou maior');
  assert.equal(describe({ kills: 25000 }), 'Abata 25.000 zumbis');
});

test('recordes guardam o melhor de cada estatística', () => {
  const a = applyResult(newProgress(), run({ time: 200, kills: 50 }));
  const b = applyResult(a.progress, run({ time: 100, kills: 80 }));
  assert.deepEqual(b.summary.records, ['kills']);
  assert.deepEqual([b.progress.records.time, b.progress.records.kills], [200, 80]);
  assert.equal(b.progress.runs, 2);
});

test('nenhuma regra altera o progresso recebido', () => {
  const p = freeze(rich(5000));
  applyResult(p, freeze(victory()));
  buyUpgrade(p, 'hp');
  buildConfig(p, 'sapador', 1);
});

test('comprar melhoria desconta, sobe o nível e para no máximo', () => {
  const { costs } = UPGRADES.hp;
  let p = buyUpgrade(rich(costs[0] + 1), 'hp');
  assert.deepEqual([p.scrap, p.upgrades.hp], [1, 1]);
  assert.equal(buyUpgrade(p, 'hp'), p);
  p = rich(1e6);
  for (let i = 0; i < 20; i++) p = buyUpgrade(p, 'hp');
  assert.deepEqual([p.scrap, p.upgrades.hp], [1e6 - costs.reduce((a, b) => a + b), costs.length]);
});

test('primeira partida: arma do personagem, só o que vem liberado e regras normais', () => {
  const c = buildConfig(newProgress(), 'sapador', 1);
  assert.deepEqual(c.items, { missile: 1, can: 1 });
  assert.deepEqual(c.pool, Object.keys(ITEMS).filter(id => ITEMS[id].free));
  assert.deepEqual(c.bonus, { ...BASE_BONUS, blastRadius: 1.1 });
  assert.deepEqual(c.rules, BASE_RULES);
  assert.deepEqual(JSON.parse(JSON.stringify(c)), c);
});

test('oficina e traço se multiplicam', () => {
  const p = newProgress();
  p.upgrades.blast = 5;
  assert.equal(buildConfig(p, 'sapador', 1).bonus.blastRadius, 1.265);
  assert.equal(buildConfig(p, 'piromaniaca', 1).bonus.groundFireImmune, true);
});

test('regras de ameaça se acumulam', () => {
  const { rules } = buildConfig({ ...newProgress(), threat: 5 }, 'sapador', 4);
  assert.deepEqual(rules, { ...BASE_RULES, zombieSpeed: 1.1, cleanerAt: 300, kitChance: 0.5 });
});

test('arma inicial entra no sorteio mesmo sem estar liberada', () => {
  const p = applyResult(newProgress(), run({ bosses: ['colmeia'] })).progress;
  assert.ok(hasCharacter(p, 'eletricista') && !hasItem(p, 'tesla'));
  assert.ok(buildConfig(p, 'eletricista', 1).pool.includes('tesla'));
  assert.ok(!buildConfig(p, 'sapador', 1).pool.includes('tesla'));
});

test('não monta partida com o que não foi liberado', () => {
  assert.throws(() => buildConfig(newProgress(), 'geada', 1), RangeError);
  assert.throws(() => buildConfig(newProgress(), 'toString', 1), RangeError);
  for (const t of [0, 2, 1.5, NaN]) assert.throws(() => buildConfig(newProgress(), 'sapador', t), RangeError);
});

test('resultado: arredonda para baixo e recusa o que não cumpre o contrato', () => {
  const r = readResult(run({ time: 61.9, bosses: ['colmeia', 'colmeia'] }));
  assert.deepEqual([r.time, r.bosses, r.scrap], [61, ['colmeia'], 0]);
  for (const bad of [{ time: NaN }, { kills: undefined }, { character: 'x' }, { won: 1 }, { bosses: null }, { bosses: ['x'] }, { level: '3' }]) {
    assert.throws(() => readResult(run(bad)), TypeError, JSON.stringify(bad));
  }
  assert.throws(() => readResult(null), TypeError);
});
