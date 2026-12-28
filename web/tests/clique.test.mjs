// Ninguém escolhe carta, pula baú nem atira sem querer: node --test web/tests/clique.test.mjs
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { broken, click, close, key, mouse, open, options, run, spot, until, wait } from './navegador.mjs';

const DARK = `document.documentElement.classList.contains('apagada')`, CARDS = `!document.getElementById('subir').hidden`, CHEST = `!document.getElementById('bau').hidden`;
const LEVEL = 'jogo.sim.w[jogo.H.level]';
/// Partida nova, correndo de verdade. O ponto do primeiro cartão fica guardado antes, para o tiro ser bem em cima dele.
async function start() {
  await run(`jogo.recomecar(7); jogo.sim.w[jogo.H.rerolls] = 3; 0`);
  await until(`${CARDS} === false && jogo.sim.w[jogo.H.time] > 0.1`);
}
const levelUp = async () => { await run(`jogo.sim.w[jogo.H.xpCur] = jogo.sim.w[jogo.H.xpNeed]; 0`); await until(CARDS); };

before(open, { timeout: 60000 });
after(close);

test('clique segurado durante a subida de nível não escolhe carta', options, async () => {
  await start(); await levelUp();
  const card = await spot('.carta');
  await start();
  await mouse('mousePressed', card);
  await until('jogo.mouse.fire');
  await levelUp();
  await until(`!${DARK}`);
  await mouse('mouseReleased', card);
  await wait(100);
  assert.equal(await run(CARDS), true);
  await click(card);
  await until(`!(${CARDS})`);
});
test('quem segue clicando não escolhe; depois da pausa o clique novo vale', options, async () => {
  await start(); await levelUp();
  const card = await spot('.carta');
  for (let i = 0; i < 6; i++) { await click(card); await wait(90); }
  assert.equal(await run(CARDS), true);
  await until(`!${DARK}`);
  await click(card);
  await until(`!(${CARDS})`);
});
test('tecla que já estava apertada não escolhe, nem repetindo', options, async () => {
  for (const [code, name] of [['Enter', 'Enter'], ['Space', ' '], ['Digit1', '1']]) {
    await start();
    await key('keyDown', code, name);
    await levelUp(); await until(`!${DARK}`);
    for (let i = 0; i < 3; i++) await key('keyDown', code, name, { autoRepeat: true });
    await key('keyUp', code, name);
    await wait(60);
    assert.equal(await run(CARDS), true, code);
    await key('keyDown', code, name); await key('keyUp', code, name);
    await until(`!(${CARDS})`);
  }
});
test('trocar as cartas apaga de novo, e a mesma tecla segurada não troca duas vezes', options, async () => {
  await start(); await levelUp(); await until(`!${DARK}`);
  await key('keyDown', 'KeyT', 't');
  for (let i = 0; i < 3; i++) await key('keyDown', 'KeyT', 't', { autoRepeat: true });
  assert.equal(await run(DARK), true);
  await key('keyUp', 'KeyT', 't');
  assert.equal(await run('jogo.sim.w[jogo.H.rerolls]'), 2);
});
test('o tiro em curso não pula o baú, e o clique que pulou não o fecha', options, async () => {
  await start();
  const middle = [683, 600];
  await mouse('mousePressed', middle);
  await run(`jogo.bau([['saw', 3], ['drone', 1], ['luck', 2]]); 0`);
  await until(`!${DARK}`);
  await mouse('mouseReleased', middle);
  assert.equal(await run(`${CHEST} && !document.getElementById('bau').classList.contains('fim')`), true);
  await click(middle);
  await click(middle);
  assert.equal(await run(`${CHEST} && document.getElementById('bau').classList.contains('fim')`), true);
  await until(`!${DARK}`);
  await click(middle);
  await until(`!(${CHEST})`);
});
test('fechar a tela com o botão ainda apertado não atira', options, async () => {
  await start(); await levelUp();
  const card = await spot('.carta');
  await start();
  await mouse('mousePressed', card);
  await levelUp(); await until(`!${DARK}`);
  await key('keyDown', 'Digit1', '1'); await key('keyUp', 'Digit1', '1');
  await until(`!(${CARDS})`);
  await wait(120);
  assert.deepEqual(await run('[jogo.mouse.fire, jogo.mouse.tapFire, jogo.mouse.prep]'), [false, false, false]);
  await mouse('mouseReleased', card);
  await mouse('mousePressed', card);
  assert.equal(await run('jogo.mouse.fire'), true);
  await mouse('mouseReleased', card);
  assert.ok(await run(LEVEL) > 1);
});
test('nada quebrou na página', options, () => assert.deepEqual(broken, []));
