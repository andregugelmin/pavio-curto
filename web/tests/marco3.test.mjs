// Dicas de primeira vez, descobertas da enciclopédia e o que a vitória vale, sobre a simulação de verdade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { iconStyle } from '../render/art.mjs';
import { BOSSES, EVENT_NAMES, EVOLUTIONS, H, HIVELING, ITEMS, ITEM_IDS, KIND, OVER, Sim } from '../sim.mjs';
import { createTips } from '../tips.mjs';
import { createDiscoveries } from '../discover.mjs';
import { EVENT_SOUNDS } from '../sound.mjs';
import { EVENTS as SOUNDS } from '../audio/sounds.mjs';
import { KINDS } from '../render/renderer.mjs';
import { optionsFromSim } from '../render/from-sim.mjs';
import { ENTRY_IDS } from '../meta/codex.mjs';
import { ACHIEVEMENTS, BOSSES as MENU_BOSSES, EVOLVED, ITEMS as MENU_ITEMS, TIP_IDS } from '../meta/data.mjs';
import { applyResult, buildConfig, newProgress, readResult } from '../meta/rules.mjs';
import { victory } from '../meta/tests/helpers.mjs';

const module = await WebAssembly.compile(readFileSync(new URL('../zumbis.wasm', import.meta.url)));
const start = (items = { missile: 1, can: 1 }) => Sim.create(module, 5, { ...buildConfig(newProgress(), 'sapador', 1), items });
const still = { mx: 2000, my: 2000 };

test('a dica da família aparece, some com o tempo, fica guardada e não volta', async () => {
  const sim = await start({ flame: 1, barrel: 1 }), learned = [], tips = createTips([], id => learned.push(id));
  tips.update(sim, true);
  assert.equal(tips.view, null, 'espera a partida guiada');
  tips.update(sim, false);
  assert.deepEqual([tips.view.id, tips.view.keys], ['fire', 'aim'], 'no automático, só a mira');
  sim.auto = false; tips.update(sim, false);
  assert.equal(tips.view.keys, 'fire');
  for (let i = 0; i < 700; i++) tips.update(sim, false);
  assert.deepEqual([learned, tips.view], [['fire'], null]);
  const again = createTips(learned, () => assert.fail('já vista'));
  again.update(sim, false);
  assert.equal(again.view, null);
});

test('o Colosso traz a dica das placas, com a cadeia que a ameaça pede', async () => {
  const sim = await Sim.create(module, 5, { ...buildConfig({ ...newProgress(), threat: 10 }, 'sapador', 10) });
  sim.w[H.time] = 899.9; sim.w[H.bossCalls] = 2;
  for (let i = 0; i < 30 && !sim.w[H.nboss]; i++) { sim.w[H.hp] = 100; sim.step(still); }
  sim.step(still);
  const tips = createTips([], () => {});
  tips.update(sim, false);
  assert.equal(tips.view.id, 'colossus');
  assert.match(tips.view.text, /120/);
});

test('toda dica está na lista que as opções desligam', () => {
  const left = [];
  createTips(TIP_IDS, id => left.push(id));
  assert.equal(new Set(TIP_IDS).size, TIP_IDS.length);
  for (const id of ['chest', 'elite', 'fire', 'ice', 'shock', 'butcher', 'hive', 'colossus']) assert.ok(TIP_IDS.includes(id), id);
});

test('o que está à vista entra na enciclopédia uma vez só, e só com verbete que existe', async () => {
  const sim = await start(), got = [], finds = createDiscoveries([], ids => got.push(...ids));
  for (let i = 0; i < 1200; i++) { sim.w[H.hp] = 100; while (sim.choosing) sim.choose(0); sim.step(still); finds.listen(sim); }
  assert.ok(got.includes('walker'), got.join());
  assert.equal(new Set(got).size, got.length);
  for (const id of got) assert.ok(ENTRY_IDS.includes(id), id);
});

test('todo inimigo da simulação tem desenho e verbete; todo chefe tem o id dos menus', async () => {
  const { kinds } = optionsFromSim(await start());
  assert.equal(kinds.length, Object.keys(KIND).length + 1);
  assert.equal(kinds[HIVELING], 'hiveling');
  for (const k of kinds) assert.ok(KINDS[k], k);
  const bossKinds = ['butcher', 'hive', 'colossus'];
  for (const k of Object.keys(KIND)) assert.ok(ENTRY_IDS.includes(k) || bossKinds.includes(k), k);
  assert.deepEqual(BOSSES.map(b => b.id), Object.keys(MENU_BOSSES));
  for (const b of BOSSES) assert.ok(ENTRY_IDS.includes(b.id));
});

test('todo som pedido por evento existe, e todo evento pedido existe', () => {
  for (const [event, make] of Object.entries(EVENT_SOUNDS)) {
    assert.ok(EVENT_NAMES.includes(event), event);
    // o som destes depende do item
    const items = ['weapon', 'summon', 'discharge'].includes(event) ? ITEM_IDS : [undefined];
    for (const id of items) { const asked = make(1, id); if (asked) assert.ok(SOUNDS[asked[0]], `${event} ${id}`); }
  }
});

test('as evoluções citam armas e passivas de verdade', () => {
  const names = Object.values(EVOLUTIONS).map(e => e.name);
  assert.ok(names.length > 0);
  assert.equal(new Set(names).size, names.length, 'cada evolução tem o seu nome');
  for (const [arm, e] of Object.entries(EVOLUTIONS)) assert.ok(ITEM_IDS[arm] && ITEM_IDS[e.passive], e.name);
});

test('os menus e a simulação têm as mesmas armas, passivas e evoluções, com os mesmos nomes', async () => {
  assert.deepEqual(Object.keys(MENU_ITEMS).sort(), [...ITEM_IDS].sort());
  ITEMS.forEach((it, i) => assert.equal(MENU_ITEMS[ITEM_IDS[i]].name, it.name));
  assert.deepEqual(Object.keys(EVOLVED).sort(), Object.keys(EVOLUTIONS).map(i => ITEM_IDS[i]).sort());
  for (const [i, e] of Object.entries(EVOLUTIONS)) { const m = EVOLVED[ITEM_IDS[i]]; assert.deepEqual([m.name, m.passive], [e.name, ITEM_IDS[e.passive]]); }
});

test('toda arma, passiva e evolução tem ícone e verbete', () => {
  for (const id of ITEM_IDS) { assert.ok(iconStyle(id, false), id); assert.ok(ENTRY_IDS.includes(`item-${id}`), id); }
  for (const id in EVOLVED) { assert.notEqual(iconStyle(id, true), iconStyle(id, false), id); assert.ok(ENTRY_IDS.includes(`evo-${id}`), id); }
  assert.equal(new Set(ENTRY_IDS).size, ENTRY_IDS.length);
});

test('o modo sem fim não tira a conquista que a vitória já valia', () => {
  const diet = ACHIEVEMENTS.find(a => a.when.levelMax);
  const level = diet.when.levelMax;
  const got = r => applyResult(newProgress(), r).summary.achievements.includes(diet.id);
  assert.ok(got(victory({ level: level + 9, wonLevel: level, time: 1400 })));
  assert.ok(!got(victory({ level: level + 9 })));
  assert.equal(readResult(victory({ level: 7 })).wonLevel, 7);
});

test('vencer, seguir sem fim e morrer dá um resultado só, ainda vencido', async () => {
  const sim = await start();
  sim.w[H.won] = 1; sim.w[H.over] = OVER.won;
  sim.endless();
  assert.deepEqual([sim.w[H.over], sim.w[H.endless]], [OVER.playing, 1]);
  sim.w[H.hp] = 0.01; sim.w[H.over] = OVER.dead;
  assert.equal(sim.result().won, true);
});
