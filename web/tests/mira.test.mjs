// Na página, com o mouse de verdade: clicar na cabeça ou no peito de um zumbi parado o acerta. node --test web/tests/mira.test.mjs
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { broken, close, mouse, open, options, run, until, wait } from './navegador.mjs';

before(async () => { await open(); if (!options.skip) await run('jogo.store.setPrefs({ auto: false }); 0'); }, { timeout: 60000 });
after(close);

/// Um andarilho preso em (dx, dy) do jogador, que nunca morre; `ferido` conta os golpes.
const pose = (dx, dy) => run(`(async () => {
  const { H, Z } = await import('/sim.mjs');
  jogo.recomecar(7); clearInterval(window.preso); window.ferido = 0;
  const sim = jogo.sim, x = sim.w[H.px], y = sim.w[H.py];
  const hold = () => { const { w, z } = sim; if (!w[H.nz]) return; if (w[H.time] > 0.2 && z[Z.hp] < 1e6 && z[Z.phase] === window.quem) window.ferido++;
    w[H.nz] = 1; w[H.xpCur] = 0; w[H.hp] = w[H.hpMax]; w[H.px] = x; w[H.py] = y; window.quem = z[Z.phase];
    Object.entries({ x: x + ${dx}, y: y + ${dy}, kx: 0, ky: 0, kind: 0, elite: 0, state: 0, fuse: 0, speed: 0, hp: 1e6 }).forEach(([k, v]) => { z[Z[k]] = v; }); };
  window.preso = setInterval(hold, 4);
  await new Promise(r => setTimeout(r, 500)); window.ferido = 0;
  const s = Math.max(innerWidth / sim.info.viewW, innerHeight / sim.info.viewH);
  return [innerWidth / 2 + ${dx} * s, innerHeight / 2 + ${dy} * s, s];
})()`);

test('clicar em qualquer parte do corpo desenhado acerta', options, async () => {
  const missed = [];
  for (const [side, dx, dy] of [['direita', 230, 0], ['esquerda', -230, 0], ['cima', 40, -170]]) for (const [part, up] of [['pés', 0], ['peito', 16], ['cabeça', 29]]) {
    const [x, y, s] = await pose(dx, dy), at = [x, y - up * s];
    await mouse('mouseMoved', at); await mouse('mousePressed', at); await mouse('mouseReleased', at);
    await wait(700);
    if (!await run('window.ferido')) missed.push(`${part}, ${side}`);
  }
  assert.deepEqual(missed, []);
});
test('o anel aparece nos pés de quem está na mira, e some fora dele', options, async () => {
  const [x, y, s] = await pose(230, 0);
  await mouse('mouseMoved', [x, y - 29 * s]);
  await until(`!document.getElementById('pes').hidden`);
  const ring = await run(`(() => { const r = document.getElementById('pes').getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; })()`);
  assert.ok(Math.hypot(ring[0] - x, ring[1] - y) < 6, `${ring} longe de ${[x, y]}`);
  await mouse('mouseMoved', [x + 120, y - 120]);
  await until(`document.getElementById('pes').hidden`);
});
test('nada quebrou na página', options, () => assert.deepEqual(broken, []));
