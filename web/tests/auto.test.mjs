// O ataque automático na página, com mouse e teclado de verdade. node --test web/tests/auto.test.mjs
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { broken, close, key, mouse, open, options, run, until, wait } from './navegador.mjs';

before(open, { timeout: 60000 });
after(close);

/// Partida nova que conta os disparos: { missile, throw, decoy } e a direção de cada um.
const start = auto => run(`jogo.store.setPrefs({ auto: ${auto} }); jogo.recomecar(7); (async () => {
  const { EVENT } = await import('/sim.mjs'), s = jogo.sim, H = jogo.H, names = { [EVENT.missile]: 'missile', [EVENT.throw]: 'throw', [EVENT.decoy]: 'decoy' };
  window.shots = []; const step = Object.getPrototypeOf(s).step;
  s.step = a => { const r = step.call(s, a); s.w[H.xpCur] = 0; s.w[H.hp] = s.w[H.hpMax]; window.input = a; s.eachEvent((t, x, y, v) => { if (names[t]) window.shots.push([names[t], v]); }); return r; };
})()`);
const count = name => run(`window.shots.filter(s => s[0] === '${name}').length`);

test('sem tocar em nada, os dois ataques saem, o principal para onde se mira', options, async () => {
  await start(true);
  await mouse('mouseMoved', [1200, 384]);
  await run('window.shots.length = 0; 0');
  await until(`window.shots.filter(s => s[0] === 'missile').length > 2 && window.shots.some(s => s[0] === 'throw')`);
  assert.ok(Math.abs(await run('jogo.sim.w[jogo.H.aim]')) < 0.2);
});
test('os botões do mouse não disparam nada, e a isca continua na tecla', options, async () => {
  await start(true);
  for (const button of ['left', 'right']) { await mouse('mousePressed', [900, 300], { button }); await wait(100); }
  assert.equal(await run('window.input.fire || window.input.prep'), false);
  for (const button of ['left', 'right']) await mouse('mouseReleased', [900, 300], { button });
  assert.equal(await count('decoy'), 0);
  await key('keyDown', 'Space', ' '); await key('keyUp', 'Space', ' ');
  await until(`window.shots.some(s => s[0] === 'decoy')`);
});
test('o cursor perde o arco do segundo ataque, e um círculo mostra onde ele cai', options, async () => {
  await start(true);
  await until(`[...document.querySelectorAll('.queda')].some(e => !e.hidden)`);
  assert.equal(await run(`getComputedStyle(document.querySelector('#mira .preparo')).display`), 'none');
});
test('desligado, nada sai sozinho e os botões disparam', options, async () => {
  await start(false);
  await wait(1200);
  assert.deepEqual([await count('missile'), await count('throw')], [0, 0]);
  assert.notEqual(await run(`getComputedStyle(document.querySelector('#mira .preparo')).display`), 'none');
  await mouse('mousePressed', [900, 300]); await until(`window.shots.some(s => s[0] === 'missile')`); await mouse('mouseReleased', [900, 300]);
});
test('nas opções, os botões dos ataques só aparecem com o automático desligado', options, async () => {
  const rows = () => run(`['fire', 'prep', 'bait'].map(id => !!document.querySelector('[data-do="listen"][data-id="' + id + '"]'))`);
  await run(`jogo.store.setPrefs({ auto: true }); jogo.pausar(true); jogo.menus.open('options'); 0`);
  assert.deepEqual(await rows(), [false, false, true]);
  await run(`document.querySelector('[data-do="toggle"][data-id="auto"]').click(); 0`);
  assert.deepEqual(await rows(), [true, true, true]);
  assert.equal(await run('jogo.store.prefs.auto'), false);
  // vale na partida em curso, sem recomeçar
  assert.equal(await run('jogo.sim.auto'), false);
});
test('nada quebrou na página', options, () => assert.deepEqual(broken, []));
