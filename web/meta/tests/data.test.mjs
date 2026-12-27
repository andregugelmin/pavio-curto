import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, BASE_BONUS, BASE_RULES, CHARACTERS, ITEMS, SLOTS, THREATS, UPGRADES } from '../data.mjs';
import { describe, meets, newProgress, runBonus, unlockedBy } from '../rules.mjs';
import { victory } from './helpers.mjs';

test('o arsenal tem as armas e passivas do GDD', () => {
  const by = slot => Object.values(ITEMS).filter(i => i.slot === slot).length;
  assert.deepEqual(Object.keys(SLOTS).map(by), [4, 4, 6, 10]);
});

test('todo item e personagem vem liberado ou tem exatamente uma conquista que o libera', () => {
  for (const [kind, table] of [['item', ITEMS], ['character', CHARACTERS]]) {
    for (const id in table) {
      const sources = ACHIEVEMENTS.filter(a => a.unlocks?.[kind] === id).length;
      assert.equal(sources, table[id].free ? 0 : 1, id);
    }
    for (const a of ACHIEVEMENTS) if (a.unlocks?.[kind]) assert.ok(table[a.unlocks[kind]], a.id);
  }
});

test('são 30 conquistas, sem id repetido, e cada uma dá uma coisa só', () => {
  assert.equal(ACHIEVEMENTS.length, 30);
  assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, 30);
  for (const a of ACHIEVEMENTS) assert.ok(Boolean(a.unlocks) !== Boolean(a.scrap), a.id);
});

test('toda conquista é alcançável e tem condição escrita', () => {
  for (const a of ACHIEVEMENTS) {
    const best = victory({ time: 1300, kills: 1e6, bestChain: 1e4, threat: 10, level: a.when.levelMax ?? 50,
      character: a.when.character ?? 'sapador' });
    assert.ok(meets(best, a.when), a.id);
    assert.match(describe(a.when), /^\p{Lu}.+[^ ]$/u, a.id);
  }
});

test('nenhuma conquista exige um personagem que só ela libera', () => {
  for (const id of ['eletricista', 'geada']) assert.equal(unlockedBy('character', id).when.character, undefined);
});

test('são dez ameaças, e cada uma depois da primeira muda exatamente uma regra que existe', () => {
  assert.equal(THREATS.length, 10);
  THREATS.forEach((t, i) => {
    const keys = Object.keys(t.set);
    assert.equal(keys.length, i === 0 ? 0 : 1, t.name);
    for (const k of keys) assert.ok(k in BASE_RULES && t.set[k] !== BASE_RULES[k], k);
  });
  assert.equal(new Set(THREATS.flatMap(t => Object.keys(t.set))).size, 9);
});

test('melhoria permanente nunca passa de 15% e custa cada vez mais', () => {
  const p = newProgress();
  for (const id in UPGRADES) p.upgrades[id] = UPGRADES[id].costs.length;
  const bonus = runBonus(p, 'eletricista');
  for (const k of ['hpMax', 'blastRadius', 'pickupRadius']) assert.equal(bonus[k], 1.15);
  assert.equal(bonus.cooldown, 0.85);
  assert.equal(bonus.rerolls, 3);
  for (const u of Object.values(UPGRADES)) {
    assert.ok(u.bonus in BASE_BONUS);
    u.costs.forEach((c, i) => assert.ok(c > (u.costs[i - 1] ?? 0)));
  }
});
