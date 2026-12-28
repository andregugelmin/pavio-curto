// Para olhar o jogo quadro a quadro no console: `const p = await import('/render/tools/passeio.mjs')`,
// `await p.comeca(42, 100)` joga com o robô até 100 s; `p.anda(30)` segue 30 quadros desenhando cada um;
// `p.ate(w => w[22] > 80)` para no quadro em que a condição vale.
import { look, strategies } from '../../robo.mjs';
let think;
const clean = () => { document.getElementById('cortina').getAnimations().forEach(a => a.cancel()); for (const id of ['bau', 'subir']) document.getElementById(id).hidden = true; };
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
/// Mostruário: uma ou mais armas no nível dado, com o jogador parado sem atirar e `horde` zumbis resistentes em volta.
/// Anda `seconds` de jogo, desenha e devolve quantos eventos de cada tipo houve. `each(sim)` roda depois de cada passo.
export async function mostra(items, { level = 5, evolved = false, seconds = 4, horde = 220, seed = 7, hp = 4000, character = 'sapador', hands = { missile: 1, can: 1 }, stop, each } = {}) {
  const { Sim, EVENT_NAMES } = await import('../../sim.mjs'), { sim, H, Z } = jogo, S = sim.ZS, seen = {}, arms = new Set();
  jogo.recomecar(seed, { character, threat: 1, items: hands, auto: false, pool: [], bonus: { hpMax: 1e6 }, rules: {} });
  jogo.pausar(true); jogo.dar(typeof items === 'string' ? { [items]: level } : items, level, evolved);
  if (evolved && typeof items !== 'string') for (const id in items) try { jogo.dar(id, items[id], true); } catch { /* sem evolução */ }
  for (let i = 0; i < 30; i++) { sim.step({ mx: 0, my: 0 }); while (sim.choosing) sim.choose(0); }
  const model = sim.z.slice(0, S), n = Math.min(horde, (sim.z.length / S | 0) - 1100);
  for (let i = 0; i < n; i++) { const o = i * S, a = i * 2.4, r = 120 + 420 * Math.sqrt((i + 0.5) / n); sim.z.set(model, o); Object.assign(sim.z, { [o]: sim.w[H.px] + Math.cos(a) * r, [o + 1]: sim.w[H.py] + Math.sin(a) * r * 0.75, [o + Z.hp]: hp, [o + Z.kind]: [0, 0, 1, 0, 4][i % 5], [o + Z.state]: 0, [o + Z.fuse]: 0, [o + Z.elite]: 0, [o + Z.phase]: i * 0.7548 % 1 }); }
  sim.w[H.nz] = n;
  const tick = sim.step; sim.step = a => { tick.call(sim, { mx: sim.w[H.px] + 400, my: sim.w[H.py] }); sim.eachEvent(t => { const k = EVENT_NAMES[t]; seen[k] = (seen[k] ?? 0) + 1; }); const s = sim.sections.arms; for (let i = 0; i < sim.w[s.count]; i++) arms.add(jogo.dar()[sim.w[s.base + i * s.stride + 5]] + sim.w[s.base + i * s.stride + 10]); each?.(sim, a); };
  try { for (let i = 0; i < seconds * 60; i += 2) { jogo.avancar(2, 0); if (stop?.(sim, i / 60)) break; } } finally { sim.step = tick; }
  clean();
  let hit = 0; for (let i = 0; i < n; i++) if (sim.z[i * S + Z.hp] < hp || sim.z[i * S + Z.state]) hit++;
  return { pecas: [...arms].join(' '), eventos: seen, atingidos: hit + n - Math.min(n, sim.w[H.nz]) };
}
/// O que prova que a arma agiu: evento dela no passo (as outras têm peça própria em `arms`).
const PROOF = { missile: 'missile', flame: 'flame', tesla: 'tesla', mortar: 'mortarBlast', can: 'oilPool', barrel: 'throw', cryo: 'cryoBlast', charge: 'throw', mines: 'mineBlast', drone: 'droneBlast', coil: 'arc', pulse: 'freeze', cocktail: 'firePool', firewall: 'weapon' };
/// Folha de amostras: cada arma sozinha, sem ninguém atirar, parada no meio da ação. Mostra na tela e devolve o que cada uma fez.
export async function vitrine(ids, { evolved = false, level = 5, cols = 5, seconds = 6, w = 860 } = {}) {
  document.getElementById('lupa')?.remove();
  const { EVENT } = await import('../../sim.mjs'), { ITEMS, EVOLVED } = await import('../../meta/data.mjs'), c = document.createElement('canvas'), src = jogo.desenho.canvas, out = {}, all = jogo.dar();
  const rows = Math.ceil(ids.length / cols), tw = innerWidth / cols, th = innerHeight / rows, p = c.getContext('2d');
  c.id = 'lupa'; c.width = innerWidth; c.height = innerHeight; c.style.cssText = 'position:fixed;inset:0;z-index:99'; p.font = '700 19px system-ui';
  for (const [n, id] of ids.entries()) {
    const at = all.indexOf(id), proof = EVENT[PROOF[id]]; let fresh = 0;
    const r = await mostra(id, { level, evolved, seconds, hands: {}, horde: 200, each: sim => { fresh = proof !== undefined && sim.eventCount(proof) ? 5 : fresh - 1; },
      stop: (sim, t) => { const s = sim.sections.arms; let piece = false; for (let i = 0; i < sim.w[s.count]; i++) piece ||= sim.w[s.base + i * s.stride + 5] === at; return t > 2.6 && (proof === undefined ? piece || id === 'trail' : fresh > 0 && fresh < 3); } });
    jogo.avancar(0); clean();
    const h = w * th / tw, x = n % cols * tw, y = (n / cols | 0) * th;
    p.drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, x, y, tw - 3, th - 3);
    p.lineWidth = 5; p.strokeStyle = '#0b0d0a'; p.fillStyle = '#ffe08a'; const name = evolved ? EVOLVED[id].name : ITEMS[id].name; p.strokeText(name, x + 8, y + 24); p.fillText(name, x + 8, y + 24);
    out[id] = `${r.atingidos} atingidos; ${r.pecas || 'sem peça'}; ${Object.entries(r.eventos).filter(([k]) => !['hurt', 'xp'].includes(k)).map(e => e.join(' ')).join(', ')}`;
    await new Promise(r => setTimeout(r));
  }
  document.body.append(c);
  return out;
}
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
/// `items`: o que o jogador carrega, tudo já evoluído quando `evolved`; por exemplo SEIS, seis armas no nível máximo.
export const SEIS = { missile: 5, can: 5, saw: 5, storm: 5, lance: 5, swarm: 5, loader: 5, scope: 5, icebreaker: 5, echo: 5, powder: 5, mix: 5 };
export async function mede(n, { frames = 240, quality = 'alta', items = { missile: 5, can: 5 }, evolved = false } = {}) {
  const { sim, desenho } = jogo, { H, Z } = jogo, S = sim.ZS, gl = desenho.gl, dot = new Uint8Array(4);
  await comeca(42, 60, { character: 'sapador', threat: 1, items, bonus: { hpMax: 1e6 }, rules: {} });
  jogo.dar(items); if (evolved) for (const id in items) jogo.dar(id, 5, true);
  desenho.setQuality(quality); jogo.pausar(false);
  const model = sim.z.slice(0, S), place = (o, a, r) => { sim.z.set(model, o); sim.z[o] = sim.w[H.px] + Math.cos(a) * r * 780; sim.z[o + 1] = sim.w[H.py] + Math.sin(a) * r * 430; };
  // o buffer dobra sozinho quando falta lugar; no aperto alguns saem a cada passo, então o alvo é 98%
  for (let tries = 0; sim.w[H.nz] < n * 0.98; tries++) {
    if (tries > 200) throw new Error(`a horda parou em ${sim.w[H.nz]}`);
    const from = sim.w[H.nz], to = Math.min(n, from + 1500, sim.z.length / S | 0);
    for (let i = from; i < to; i++) { place(i * S, i * 2.4, Math.sqrt(0.02 + 0.98 * (i * 0.618 % 1))); Object.assign(sim.z, { [i * S + Z.phase]: i * 0.7548 % 1, [i * S + Z.kind]: [0, 0, 0, 1, 1, 2, 3, 4, 5, 6][i % 10], [i * S + Z.hp]: 1e6, [i * S + Z.state]: i % 9 ? 0 : 3, [i * S + Z.stateT]: 60, [i * S + Z.fuse]: 0, [i * S + Z.elite]: 0 }); }
    sim.w[H.nz] = to; sim.step({ mx: 0, my: 0 }); while (sim.choosing) sim.choose(0);
  }
  const whole = [], busy = [], draw = [], rules = [], control = [], size = [desenho.canvas.width, desenho.canvas.height], real = desenho.draw, tick = sim.step;
  let spent = 0, ruled = 0;
  sim.step = a => { const t = performance.now(); tick.call(sim, a); ruled += performance.now() - t; };
  desenho.draw = f => { const t = performance.now(); real.call(desenho, f); spent += performance.now() - t; };
  desenho.resize(1920, 1080);
  for (let i = 0; i < frames + 20; i++) {
    spent = ruled = 0; const t = performance.now(); jogo.avancar(1, 0); const cpu = performance.now() - t; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); const end = performance.now();
    let x = 0; for (let k = 0; k < 2e5; k++) x += Math.sqrt(k); const c = performance.now() - end;
    if (i >= 20 && x) { whole.push(end - t); busy.push(cpu); draw.push(spent); rules.push(ruled); control.push(c); }
    if (i % 30 === 29) await new Promise(r => setTimeout(r));
  }
  desenho.draw = real; sim.step = tick; desenho.resize(...size); clean();
  const at = (a, q) => +[...a].sort((x, y) => x - y)[Math.min(a.length - 1, a.length * q | 0)].toFixed(2);
  // quadros com mais que o dobro da mediana: [número, total, simulação, desenho]. Logo depois de um múltiplo de 30 a culpa é do medidor, que solta a página ali.
  const slow = whole.flatMap((v, i) => v > 2 * at(whole, 0.5) ? [[i, v, rules[i], draw[i]].map(x => +x.toFixed(1))] : []);
  const arms = sim.sections.arms;
  return { quality, pecas: sim.w[arms.count], tiros: sim.w[sim.sections.missiles.count], pocas: sim.w[sim.sections.puddles.count], zumbis: sim.w[H.nz], naTela: desenho.stats.sprites, quadro: at(whole, 0.5), p95: at(whole, 0.95), pior: at(whole, 1), processador: at(busy, 0.5), procP95: at(busy, 0.95), simulacao: at(rules, 0.5), simP95: at(rules, 0.95), desenho: at(draw, 0.5), controle: at(control, 0.5), slow };
}
