// A regra de verdade e a tela de verdade: o robô joga na página até abrir um baú de elite e um de chefe, e o que a tela
// mostra tem de ser o que o jogador recebeu. node --test web/tests/bau.test.mjs   (CAPTURAS=pasta guarda fotos da animação)
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { broken, close, open, options, run, send, until } from './navegador.mjs';

before(open, { timeout: 60000 });
after(close);

const shot = async name => {
  if (!process.env.CAPTURAS) return;
  mkdirSync(process.env.CAPTURAS, { recursive: true });
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  writeFileSync(join(process.env.CAPTURAS, `${name}.jpg`), Buffer.from(data, 'base64'));
};
/// Joga até o primeiro baú que `boss` pede. Devolve os níveis e evoluções de antes e de depois do passo que o abriu.
const play = boss => run(`(async () => {
  const { EVENT, H, ITEM_IDS } = await import('/sim.mjs'), { ACHIEVEMENTS } = await import('/meta/data.mjs'), { buildConfig, newProgress } = await import('/meta/rules.mjs');
  const all = { ...newProgress(), achievements: ACHIEVEMENTS.map(a => a.id) }, base = buildConfig(all, 'sapador', 1);
  const see = () => { const w = jogo.sim.w; return { levels: [...w.slice(H.items, H.items + ITEM_IDS.length)], evolved: ITEM_IDS.map((_, i) => w[H.evolved + i]) }; };
  for (let seed = 1; seed < 12; seed++) {
    // só a vida é maior que a de um jogador: o robô tem de chegar vivo ao chefe
    jogo.recomecar(seed, { ...base, bonus: { ...base.bonus, hpMax: 40 } });
    let before = see(), after, found = false;
    await jogo.robo(480, { parar: () => { after = see(); found = jogo.sim.eventCount(EVENT.loot) === 1 && jogo.sim.chests()[0].boss === ${boss}; if (!found) before = after; return found; } });
    if (found) return { seed, time: jogo.sim.w[H.time], bosses: jogo.sim.result().bosses, chest: jogo.sim.chests()[0], before, after, baus: jogo.resultado?.().chests };
  }
  return null;
})()`);

for (const [name, boss, count] of [['elite', false, 3], ['chefe', true, 5]]) test(`baú de ${name}: ${count} colunas, com o que o jogador recebeu`, options, async t => {
  const got = await play(boss);
  assert.ok(got, 'nenhuma partida abriu o baú');
  const { drops } = got.chest;
  t.diagnostic(`semente ${got.seed}, aos ${got.time.toFixed(0)} s, chefes vencidos: ${got.bosses.join(', ') || 'nenhum'}; ${JSON.stringify(drops)}`);
  assert.equal(drops.length, count);
  // a lista, aplicada aos níveis de antes, tem de dar os de depois
  const levels = [...got.before.levels], evolved = [...got.before.evolved];
  for (const d of drops) {
    if (d.evolved) { evolved[d.item] = 1; continue; }
    if (d.item >= levels.length) continue;
    assert.equal(d.from, levels[d.item]);
    levels[d.item] = d.to;
  }
  assert.deepEqual(levels, got.after.levels);
  assert.deepEqual(evolved, got.after.evolved);

  assert.equal(await run(`document.querySelectorAll('.coluna').length`), count);
  assert.equal(await run(`document.getElementById('bau').classList.contains('chefe')`), boss);
  const frozen = await run('jogo.sim.w[jogo.H.time]');
  if (process.env.CAPTURAS) for (const at of boss ? [0.3, 0.95, 1.5, 3.5, 5, 5.8] : [0.3, 1.2, 2]) {
    await until(`!document.getElementById('bau').classList.contains('fim') && jogo.tempoDoBau() >= ${at}`);
    await shot(`${name}-${at}`);
  }
  await until(`document.getElementById('bau').classList.contains('fim')`, 20000);
  assert.equal(await run('jogo.sim.w[jogo.H.time]'), frozen, 'a partida andou durante o sorteio');
  const seen = await run(`[...document.querySelectorAll('.coluna')].map(c => [c.querySelector('strong').textContent, c.querySelector('b').textContent])`);
  const names = await run(`import('/sim.mjs').then(m => ({ items: m.ITEMS.map(i => i.name), evo: Object.fromEntries(Object.entries(m.EVOLUTIONS).map(([i, e]) => [i, e.name])) }))`);
  const wanted = [...drops.filter(d => !d.evolved), ...drops.filter(d => d.evolved)].map(d => d.evolved ? [names.evo[d.item], `Antes: ${names.items[d.item]}`]
    : d.item >= names.items.length ? ['Curativo', 'Tudo já está no máximo'] : [names.items[d.item], d.from ? `Nível ${d.from} para ${d.to}` : `Nível ${d.to}`]);
  assert.deepEqual(seen, wanted);
  await new Promise(r => setTimeout(r, 1300));
  await shot(`${name}-fim`);
});
test('pular mostra tudo de uma vez, com a conta certa', options, async () => {
  await run(`jogo.bau([['saw', 3], ['luck', 1], ['can', 5], ['drone', 2], ['missile', 'evolve']], true); 0`);
  await run(`dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter' })); jogo.bau([['saw', 3], ['luck', 1], ['can', 5], ['drone', 2], ['missile', 'evolve']], true).press(); 0`);
  assert.equal(await run(`document.querySelectorAll('.coluna.parou').length`), 5);
  await until(`document.querySelector('.conta-item b').textContent === '1' && [...document.querySelectorAll('.conta-item b')].at(-1).textContent === '3'`);
  assert.equal(await run(`document.querySelector('#bau-resumo .so-leitor').textContent`), 'Você ganhou 1 evolução, 1 passiva nova e 3 níveis a mais');
  assert.deepEqual(await run(`[document.getElementById('bau').scrollHeight <= innerHeight, document.getElementById('bau').scrollWidth <= innerWidth]`), [true, true]);
});
test('a evolução toma a tela, e com piscadas reduzidas nada treme nem chove', options, async () => {
  const items = `[['saw', 3], ['luck', 1], ['can', 5], ['drone', 2], ['missile', 'evolve']]`;
  await run(`jogo.bau(${items}, true).at(6.55); 0`);
  await until('jogo.tempoDoBau() >= 7');
  assert.equal(await run(`document.getElementById('bau-destaque').hidden`), false);
  await shot('evolucao');
  await until(`document.getElementById('bau').classList.contains('fim')`);
  await new Promise(r => setTimeout(r, 1300));
  await shot('evolucao-fim');
  await run(`(async () => { const c = jogo.bau(${items}, true); c.close();
    c.start({ boss: true, drops: (await import('/loot.mjs')).fakeDrops(${items}) }, jogo.sim, { calm: true, shake: 1 }); })()`);
  await until('jogo.tempoDoBau() >= 1.2');
  await shot('calmo');
  assert.equal(await run(`document.getElementById('bau-palco').style.transform`), '');
  assert.equal(await run(`(() => { const c = document.getElementById('bau-faiscas'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(v => v); })()`), false);
  await until(`document.getElementById('bau').classList.contains('fim')`);
});
test('nada quebrou na página', options, () => assert.deepEqual(broken, []));
