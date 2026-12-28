// Capturas da tela cheia para comparar a leitura dos perigos: node web/tests/perigo-fotos.mjs pasta prefixo
// Seis armas evoluídas, horda grande e, em volta do jogador, fogo que fere, fogo e óleo dele, gelo, gosma, pisão e investida.
import { writeFileSync } from 'node:fs';
import { close, open, run, send, wait } from './navegador.mjs';

const [dir, prefix] = process.argv.slice(2);
/// Monta a cena na página. `dx`: a que distância do fogo que fere está o jogador (0: dentro dele).
export const crowded = `async ({ dx = 0, hp = 1, seconds = 420, still = true } = {}) => {
  const { H, ITEM_IDS } = await import('/sim.mjs');
  jogo.recomecar(5);
  jogo.dar({ missile: 5, can: 5, saw: 5, embers: 5, storm: 5, firewall: 5, sprinkler: 5 }, 5, true);
  jogo.sim.w[H.hpMax] = jogo.sim.w[H.hp] = 1e6;
  await jogo.robo(seconds, { parar: w => w[H.over] });
  const s = jogo.sim, w = s.w, p = s.sections.puddles, x = w[H.px], y = w[H.py];
  const put = (px, py, r, kind, tame) => { const n = w[p.count]; if (n >= 220) return; w.set([px, py, 6, r, kind, -1, tame], p.base + n * p.stride); w[p.count] = n + 1; };
  put(x + dx, y, 85, 2, 0); put(x + dx + 90, y + 50, 70, 2, 0); put(x + dx + 60, y - 70, 60, 2, 0);
  put(x - 190, y + 40, 85, 2, 1); put(x - 120, y - 120, 70, 0, 1); put(x - 60, y + 170, 75, 3, 1); put(x + 250, y - 150, 70, 4, 0);
  w[H.hpMax] = 100; w[H.hp] = 100 * hp;
  return { zumbis: w[H.nz], tempo: w[H.time] };
}`;
if (process.argv[1]?.endsWith('perigo-fotos.mjs')) {
  await open();
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  const shot = async name => writeFileSync(`${dir}/${prefix}-${name}.jpg`, Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).data, 'base64'));
  for (const [name, opts, steps] of [['dentro', {}, 24], ['ao-lado', { dx: 135 }, 12], ['vida-baixa', { dx: 420, hp: 0.22 }, 12]]) {
    console.log(name, JSON.stringify(await run(`(${crowded})(${JSON.stringify(opts)})`)));
    // vida que não acaba durante a foto, mas cai de verdade
    await run(`(async () => { for (let i = 0; i < ${steps}; i++) { jogo.avancar(1, 0); await new Promise(r => setTimeout(r, 16)); } })()`);
    await wait(60);
    console.log(await run(`JSON.stringify({ vida: jogo.sim.w[jogo.H.hp], fogo: jogo.sim.w[jogo.H.inFire], fim: jogo.sim.w[jogo.H.over] })`));
    await shot(name);
  }
  await close();
}
