// Ritmo: quantas partidas até liberar tudo. As partidas são de verdade: careers.json guarda carreiras
// jogadas pelos robôs na simulação (como regravar: ../tools/carreira.mjs). Aqui só a economia é refeita,
// com as tabelas atuais, então mudar preço, conquista ou sucata mostra o efeito na hora. RITMO=1 imprime tudo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACHIEVEMENTS, CHARACTERS, ITEMS, UPGRADES } from '../data.mjs';
import { applyResult, buyUpgrade, canBuy, hasCharacter, hasItem, newProgress, upgradeCost } from '../rules.mjs';

const CAREERS = JSON.parse(readFileSync(new URL('./careers.json', import.meta.url)));
const NEVER = Infinity;
const median = a => [...a].sort((x, y) => x - y)[a.length >> 1];

function replay(results) {
  let p = newProgress();
  const done = { content: NEVER, workshop: NEVER }, got = {}, news = [];
  results.forEach((r, i) => {
    const n = i + 1, out = applyResult(p, r);
    let fresh = out.summary.unlocked.length;
    p = out.progress;
    for (const id of out.summary.achievements) got[id] = n;
    for (;;) {
      const id = Object.keys(UPGRADES).filter(u => canBuy(p, u)).sort((a, b) => upgradeCost(p, a) - upgradeCost(p, b))[0];
      if (!id) break;
      p = buyUpgrade(p, id);
      fresh++;
    }
    news.push(fresh);
    if (done.content === NEVER && Object.keys(ITEMS).every(id => hasItem(p, id)) && Object.keys(CHARACTERS).every(c => hasCharacter(p, c))) done.content = n;
    if (done.workshop === NEVER && Object.keys(UPGRADES).every(u => upgradeCost(p, u) === null)) done.workshop = n;
  });
  return { done, got, news, threat: p.threat };
}

const all = CAREERS.map(replay);

test('nas cinco primeiras partidas, quase sempre a partida libera ou compra algo', () => {
  for (let n = 0; n < 5; n++) {
    const empty = all.filter(c => !c.news[n]).length;
    assert.ok(empty <= all.length / 4, `partida ${n + 1}: ${empty} de ${all.length} sem novidade`);
  }
});

test('armas, personagens e oficina se fecham em cerca de 20 partidas', t => {
  const content = all.map(c => c.done.content), workshop = all.map(c => c.done.workshop);
  t.diagnostic(`conteúdo: ${content.join(' ')}; oficina: ${workshop.join(' ')}; ameaça no fim: ${all.map(c => c.threat).join(' ')}`);
  if (process.env.RITMO) for (const a of ACHIEVEMENTS) {
    const when = all.map(c => c.got[a.id]).filter(Boolean);
    t.diagnostic(`${a.id}: ${when.length} de ${all.length}, partida ${when.length ? median(when) : '–'}`);
  }
  assert.ok(median(content) >= 10 && median(content) <= 20, `conteúdo na partida ${median(content)}`);
  assert.ok(median(workshop) >= 17 && median(workshop) <= 24, `oficina na partida ${median(workshop)}`);
});

test('nenhuma conquista sai sozinha: só a de boas-vindas vem na primeira partida de todos', () => {
  for (const a of ACHIEVEMENTS) {
    const first = all.filter(c => c.got[a.id] === 1).length;
    if (a.id !== 'primeira-faisca') assert.ok(first <= all.length / 2, `${a.id}: ${first} de ${all.length} na primeira`);
  }
});
