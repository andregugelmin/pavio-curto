// Para olhar o jogo quadro a quadro no console: `const p = await import('/render/tools/passeio.mjs')`,
// `await p.comeca(42, 100)` joga com o robô até 100 s; `p.anda(30)` segue 30 quadros desenhando cada um;
// `p.ate(w => w[22] > 80)` para no quadro em que a condição vale.
import { look, strategies } from '../../robo.mjs';
let think;
const clean = () => { for (const id of ['bau', 'subir']) document.getElementById(id).hidden = true; };
export async function comeca(seed, seconds, config, strategy = 'c') { jogo.recomecar(seed, config); think = strategies[strategy].make(); const r = await jogo.robo(seconds, { estrategia: strategy }); clean(); return r; }
export function anda(frames, steps = 1) {
  think ??= strategies.c.make();
  for (let i = 0; i < frames; i++) {
    const w = jogo.sim.w, a = think(look(jogo.sim), w), k = jogo.walking;
    k.clear();
    if (a.ax > 0.3) k.add('right'); if (a.ax < -0.3) k.add('left'); if (a.ay > 0.3) k.add('down'); if (a.ay < -0.3) k.add('up');
    const zoom = Math.max(innerWidth / jogo.sim.info.viewW, innerHeight / jogo.sim.info.viewH);
    Object.assign(jogo.mouse, { sx: innerWidth / 2 + (a.mx - w[0]) * zoom, sy: innerHeight / 2 + (a.my - w[1]) * zoom, fire: !!a.fire, prep: !!a.prep, bait: !!a.bait });
    jogo.avancar(steps, 0); clean();
  }
  return { ...jogo.desenho.stats, cadeia: jogo.sim.w[22], tempo: jogo.sim.w[5] };
}
export function ate(stop, max = 3000) { for (let i = 0; i < max && !stop(jogo.sim.w); i++) anda(1); return anda(0); }
/// Lupa: um pedaço do desenho (em pixels, a partir do centro) ampliado `k` vezes por cima da tela. Sem argumentos, tira.
export function lupa(x, y, w = 400, k = 4) {
  document.getElementById('lupa')?.remove();
  if (x === undefined) return;
  const src = jogo.desenho.canvas, c = document.createElement('canvas'), h = w * innerHeight / innerWidth;
  c.id = 'lupa'; c.width = innerWidth; c.height = innerHeight; c.style.cssText = 'position:fixed;inset:0;z-index:99';
  jogo.avancar(0); clean();
  const p = c.getContext('2d'); p.imageSmoothingEnabled = k < 3;
  p.drawImage(src, src.width / 2 + x - w / 2, src.height / 2 + y - h / 2, w, h, 0, 0, c.width, c.height);
  document.body.append(c);
}
/// Mede o quadro inteiro (simulação, painel, desenho e espera da placa) com `n` zumbis em volta do jogador (um em nove congelado: óleo pegaria fogo e a horda sumiria), em 1920x1080.
/// `control`: um laço que não muda com o jogo. Só compare medições em que ele deu parecido: ele acusa a máquina ocupada.
export async function mede(n, { frames = 240, quality = 'alta' } = {}) {
  const { sim, desenho } = jogo, { H, Z } = jogo, S = sim.ZS, gl = desenho.gl, dot = new Uint8Array(4);
  await comeca(42, 60, { character: 'sapador', threat: 1, items: { missile: 5, can: 5 }, bonus: { hpMax: 1e6 }, rules: {} });
  desenho.setQuality(quality); jogo.pausar(false);
  const model = sim.z.slice(0, S), place = (o, a, r) => { sim.z.set(model, o); sim.z[o] = sim.w[H.px] + Math.cos(a) * r * 780; sim.z[o + 1] = sim.w[H.py] + Math.sin(a) * r * 430; };
  // o buffer dobra sozinho quando falta lugar; no aperto alguns saem a cada passo, então o alvo é 98%
  for (let tries = 0; sim.w[H.nz] < n * 0.98; tries++) {
    if (tries > 200) throw new Error(`a horda parou em ${sim.w[H.nz]}`);
    const from = sim.w[H.nz], to = Math.min(n, from + 1500, sim.z.length / S | 0);
    for (let i = from; i < to; i++) { place(i * S, i * 2.4, Math.sqrt(0.02 + 0.98 * (i * 0.618 % 1))); Object.assign(sim.z, { [i * S + Z.phase]: i * 0.7548 % 1, [i * S + Z.kind]: [0, 0, 0, 1, 1, 2, 3, 4, 5, 6][i % 10], [i * S + Z.hp]: 1e6, [i * S + Z.state]: i % 9 ? 0 : 3, [i * S + Z.stateT]: 60, [i * S + Z.fuse]: 0, [i * S + Z.elite]: 0 }); }
    sim.w[H.nz] = to; sim.step({ mx: 0, my: 0 }); while (sim.choosing) sim.choose(0);
  }
  const whole = [], draw = [], rules = [], control = [], size = [desenho.canvas.width, desenho.canvas.height], real = desenho.draw, tick = sim.step;
  let spent = 0, ruled = 0;
  sim.step = a => { const t = performance.now(); tick.call(sim, a); ruled += performance.now() - t; };
  desenho.draw = f => { const t = performance.now(); real.call(desenho, f); spent += performance.now() - t; };
  desenho.resize(1920, 1080);
  for (let i = 0; i < frames + 20; i++) {
    spent = ruled = 0; const t = performance.now(); jogo.avancar(1, 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); const end = performance.now();
    let x = 0; for (let k = 0; k < 2e5; k++) x += Math.sqrt(k); const c = performance.now() - end;
    if (i >= 20 && x) { whole.push(end - t); draw.push(spent); rules.push(ruled); control.push(c); }
    if (i % 30 === 29) await new Promise(r => setTimeout(r));
  }
  desenho.draw = real; sim.step = tick; desenho.resize(...size); clean();
  const at = (a, q) => +[...a].sort((x, y) => x - y)[Math.min(a.length - 1, a.length * q | 0)].toFixed(2);
  // quadros com mais que o dobro da mediana: [número, total, simulação, desenho]. Logo depois de um múltiplo de 30 a culpa é do medidor, que solta a página ali.
  const slow = whole.flatMap((v, i) => v > 2 * at(whole, 0.5) ? [[i, v, rules[i], draw[i]].map(x => +x.toFixed(1))] : []);
  return { quality, zumbis: sim.w[H.nz], naTela: desenho.stats.sprites, quadro: at(whole, 0.5), p95: at(whole, 0.95), pior: at(whole, 1), simulacao: at(rules, 0.5), desenho: at(draw, 0.5), controle: at(control, 0.5), slow };
}
