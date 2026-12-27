// Roda a simulação sem navegador: node web/smoke.mjs
// 1. Robô de equilíbrio: partidas de 5 minutos com cada estratégia, com sementes fixas.
//    Conta também o robô descuidado e, em partidas de 8 minutos, o tempo até o nível 20.
// 2. Repetição: a mesma semente jogada duas vezes tem de terminar igual, bit a bit.
//    Contrato dos menus (web/meta) e lista de eventos.
// 3. Tempo por quadro com hordas de 1.000 a 32.000 e com uma cadeia gigante; confere o buffer dobrando.
// As partidas rodam em paralelo; as medidas de tempo da parte 3 rodam sozinhas, depois.
// Opções: --sementes 1,2,3   --segundos 300   --so a,c   --so-robo   --personagem geada   --ameaca 10   --wasm arquivo
//         --linha (acompanha a primeira semente a cada 30 s)
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Sim, H, Z, ITEMS, EVENT, EVENT_NAMES } from './sim.mjs';
import { look, pickCard, strategies } from './robo.mjs';
import { CHARACTERS } from './meta/data.mjs';
import { MAX_THREAT, buildConfig, newProgress, readResult } from './meta/rules.mjs';

const arg = (name, def) => {
  const i = process.argv.indexOf('--' + name);
  return i < 0 ? def : process.argv[i + 1];
};
const has = name => process.argv.includes('--' + name);
const module = isMainThread ? await WebAssembly.compile(readFileSync(arg('wasm', new URL('./zumbis.wasm', import.meta.url)))) : workerData.module;

// a partida de quem abre o jogo pela primeira vez, salvo --personagem e --ameaca
const progress = { ...newProgress(), threat: MAX_THREAT, achievements: ['eletricista', 'geada'] };
const config = buildConfig(progress, arg('personagem', 'sapador'), Number(arg('ameaca', 1)));

async function play({ make, prefer, every = 6 }, seed, seconds, trace, watch) {
  const lines = [];
  const sim = await Sim.create(module, seed, config), think = make();
  const marks = {};
  let act, lost = 0, low = 1, worst = 0, total = 0, frames = 0, peak = 0;
  for (let i = 0; i < seconds * 60 && !sim.w[H.over]; i++) {
    while (sim.choosing) {
      marks[sim.w[H.level]] = sim.w[H.time];
      sim.choose(pickCard(sim, prefer));
    }
    // o robô decide 10 vezes por segundo, perto do tempo de reação de uma pessoa; o descuidado, 2,5 vezes
    if (i % every === 0) act = think(look(sim), sim.w);
    const hp = sim.w[H.hp], t0 = performance.now();
    sim.step(act);
    const ms = performance.now() - t0;
    watch?.(sim);
    worst = Math.max(worst, ms); total += ms; frames++;
    const w = sim.w;
    peak = Math.max(peak, w[H.nz]);
    lost += Math.max(0, hp - w[H.hp]);
    low = Math.min(low, w[H.hp] / w[H.hpMax]);
    if (trace && (i + 1) % 1800 === 0) {
      const inv = ITEMS.map((it, k) => [it.name, sim.level(k)]).filter(x => x[1]).map(x => x.join(' ')).join(', ');
      lines.push(`    ${(i + 1) / 60}s: nível ${w[H.level]}, vida ${w[H.hp].toFixed(0)}/${w[H.hpMax]}, ${w[H.nz]} vivos, ${w[H.kills]} abates, XP ${w[H.xp].toFixed(0)} de ${w[H.xpDropped].toFixed(0)}, cadeia ${w[H.best]} | ${inv}`);
    }
  }
  const w = sim.w;
  return { sim, lines, marks, xp: w[H.xp], dropped: w[H.xpDropped], kills: w[H.kills], best: w[H.best], level: w[H.level], low, lost, peak,
    dead: !!w[H.over], time: w[H.time], worst, mean: total / frames };
}

/// Reparte as partidas entre trabalhadores e devolve os resultados na ordem pedida.
function playAll(jobs) {
  const results = new Array(jobs.length);
  let next = 0, left = jobs.length;
  return new Promise((resolve, reject) => {
    for (let k = 0; k < Math.min(jobs.length, 8, Math.max(1, availableParallelism() - 2)); k++) {
      const worker = new Worker(new URL(import.meta.url), { workerData: { module }, argv: process.argv.slice(2) });
      const give = () => next < jobs.length ? worker.postMessage({ id: next, ...jobs[next++] }) : worker.terminate();
      worker.on('message', ({ id, r }) => { results[id] = r; if (--left === 0) resolve(results); give(); });
      worker.on('error', reject);
      give();
    }
  });
}

if (!isMainThread) {
  parentPort.on('message', async ({ id, key, seed, seconds, trace }) => {
    const { sim, ...r } = await play(strategies[key], seed, seconds, trace);
    parentPort.postMessage({ id, r });
  });
} else {
  await main();
}

async function main() {
  const seeds = arg('sementes', '42,7,1234,99,2026,1,2,3,4,5,6,8,9,10,11,12,13,14,15,16').split(',').map(Number);
  const seconds = Number(arg('segundos', 300));
  const only = arg('so', 'a,b,c,d,e').split(',');
  const clock = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;
  console.log(`Robô de equilíbrio: até ${clock(seconds)} por partida, sementes ${seeds.join(', ')}`);
  // quando se chega a um nível, na média das partidas que chegaram
  const reach = (rs, n) => {
    const t = rs.map(r => r.marks[n]).filter(Boolean);
    return t.length ? `nível ${n} aos ${clock(t.reduce((x, y) => x + y) / t.length)} (${t.length}/${rs.length})` : `nível ${n}: ninguém`;
  };
  const all = {};
  const jobs = only.flatMap(key => seeds.map(seed => ({ key, seed, seconds, trace: has('linha') && seed === seeds[0] })));
  const played = await playAll(jobs);
  for (const key of only) {
    const strategy = strategies[key];
    console.log(strategy.name);
    const rs = all[key] = played.filter((_, i) => jobs[i].key === key);
    for (const [i, seed] of seeds.entries()) {
      const r = rs[i];
      r.lines.forEach(l => console.log(l));
      const at = n => r.marks[n] ? clock(r.marks[n]) : '—';
      console.log(`  semente ${String(seed).padEnd(5)} ${(r.dead ? `morreu ${clock(r.time)}` : 'sobreviveu').padEnd(11)} | nível ${String(r.level).padStart(2)} (2: ${at(2)}, 10: ${at(10)}, 20: ${at(20)}) | XP ${r.xp.toFixed(0).padStart(6)} (${(100 * r.xp / (r.dropped || 1)).toFixed(0)}% do solto) | abates ${String(r.kills).padStart(5)} | cadeia ${String(r.best).padStart(4)} | vida mínima ${(r.low * 100).toFixed(0).padStart(3)}%, perdeu ${r.lost.toFixed(0)} | ${r.peak} vivos no pico, ${r.mean.toFixed(2)} ms/quadro, pior ${r.worst.toFixed(1)}`);
    }
    const m = f => rs.reduce((t, r) => t + f(r), 0) / rs.length;
    console.log(`  média: tempo ${clock(m(r => r.time))}, nível ${m(r => r.level).toFixed(1)}, XP ${m(r => r.xp).toFixed(0)}, abates ${m(r => r.kills).toFixed(0)}, mortes ${rs.filter(r => r.dead).length}/${rs.length}, ${[10, 20].map(n => reach(rs, n)).join(', ')}`);
  }

  let failed = false;
  const check = (ok, text) => { console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${text}`); if (!ok) failed = true; };
  if (seconds === 300 && all.a && all.b && all.c) {
    const most = rs => rs.length / 2, mean = (rs, f) => rs.reduce((t, r) => t + f(r), 0) / rs.length;
    console.log('Critérios do marco 1');
    check(all.a.every(r => r.dead && r.time >= 30 && r.time <= 60), 'parado morre entre 0:30 e 1:00 em todas as sementes');
    check(all.b.filter(r => r.dead).length > most(all.b), 'só mísseis morre antes dos 5:00 na maioria');
    check(all.c.filter(r => !r.dead).length > most(all.c), 'preparar e detonar sobrevive aos 5:00 na maioria');
    check(all.c.filter(r => !r.dead && r.low < 0.5).length > most(all.c), 'e nessas partidas chega a ficar com menos de metade da vida');
    check(mean(all.c, r => r.level) >= mean(all.b, r => r.level) + 3, 'e termina com nível claramente maior (3 ou mais) que o de só mísseis');
    if (all.e) {
      const t = mean(all.e, r => r.time);
      check(t >= 150 && t <= 210, `descuidado dura cerca de 3 minutos (${clock(t)})`);
    }
    const long = await playAll(seeds.map(seed => ({ key: 'c', seed, seconds: 480 })));
    const got = long.map(r => r.marks[20]).filter(Boolean), at20 = mean(got, t => t);
    check(got.length > most(long) && at20 >= 330 && at20 <= 390, `em partidas de 8 minutos, preparar e detonar chega ao nível 20 perto dos 6:00 (${reach(long, 20)})`);
  }

  if (!has('so-robo')) {
    console.log('Repetição');
    const [r1, r2] = [await play(strategies.c, 42, 90), await play(strategies.c, 42, 90)];
    const same = (x, y) => Buffer.compare(Buffer.from(x.buffer, x.byteOffset, x.byteLength), Buffer.from(y.buffer, y.byteOffset, y.byteLength)) === 0;
    const live = s => s.z.subarray(0, s.w[H.nz] * s.ZS);
    check(same(r1.sim.w, r2.sim.w) && same(live(r1.sim), live(r2.sim)), 'a mesma semente com a mesma entrada termina igual, bit a bit');

    console.log('Contrato dos menus');
    let fits = true;
    for (const character of Object.keys(CHARACTERS)) for (const threat of [1, MAX_THREAT]) {
      const c = buildConfig(progress, character, threat);
      const s = await Sim.create(module, 42, c);
      for (let i = 0; i < 120; i++) s.step({ mx: s.w[H.px] + 200, my: s.w[H.py], fire: true, prep: true });
      const r = readResult(s.result());
      // todo personagem começa com um detonador e um preparador que funcionam
      fits &&= s.w[H.spawned] > 0 && s.level(0) === 1 && s.level(1) + s.level(2) === 1 && r.character === character && r.threat === threat
        && Math.abs(s.info.furyAge - c.rules.furyAge) < 1e-3 && s.w[H.rerolls] === c.bonus.rerolls;
    }
    check(fits, 'os quatro personagens começam e terminam nas ameaças 1 e 10');

    console.log('Eventos, somados em 90 s de preparar e detonar');
    const seen = EVENT_NAMES.map(() => 0);
    let listed = 0, chainTop = 0, xp = 0;
    const last = await play(strategies.c, 42, 90, false, s => {
      s.eachEvent((type, x, y, value, extra) => {
        listed++;
        if (type === EVENT.xp) xp += value;
        if (type === EVENT.chainEnd) chainTop = Math.max(chainTop, extra);
      });
      seen.forEach((_, i) => { seen[i] += s.eventCount(i); });
    });
    console.log('  ' + EVENT_NAMES.map((n, i) => `${n} ${seen[i]}`).join(', '));
    check(listed === seen.reduce((x, y) => x + y) && Math.abs(xp - last.xp) < 1 && chainTop === last.best && seen[EVENT.levelUp] === last.level - 1,
      'a lista bate com o estado: XP recolhido, níveis e maior cadeia');

    console.log('Tempo da simulação por quadro, com a horda fechando em volta de um jogador que não morre');
    const sim = await Sim.create(module, 42);
    let born = 0;
    for (const size of [1000, 4000, 8000, 16000, 32000]) {
      // o acumulador de nascimento cria de uma vez quantos zumbis faltam para o tamanho pedido
      while (sim.w[H.nz] < size) {
        sim.w[H.hp] = 1e9;
        sim.w[H.spawnAcc] = Math.min(900, size - sim.w[H.nz]);
        sim.step({});
        while (sim.choosing) sim.choose(0);
      }
      sim.w[H.spawnOn] = 0;
      let total = 0, worst = 0;
      const frames = size > 16000 ? 90 : 240;
      for (let i = 0; i < frames; i++) {
        sim.w[H.hp] = 1e9;
        const t0 = performance.now();
        sim.step({});
        const ms = performance.now() - t0;
        total += ms; worst = Math.max(worst, ms);
      }
      sim.w[H.spawnOn] = 1;
      born = sim.w[H.spawned];
      console.log(`  ${String(size).padStart(5)} zumbis: média ${(total / frames).toFixed(2)} ms, pior ${worst.toFixed(1)} ms (capacidade ${sim.cap})`);
    }
    check(sim.w[H.nz] === born && sim.grows >= 3, `nenhum zumbi se perdeu nas ${sim.grows} vezes que o buffer dobrou`);

    // o pior caso do jogo: a tela inteira encharcada e um míssil
    let oiled = 0;
    for (let i = 0; i < sim.w[H.nz]; i++) {
      sim.z[i * sim.ZS + Z.state] = 1; sim.z[i * sim.ZS + Z.stateT] = 12; oiled++;
    }
    const kills = sim.w[H.kills];
    let total = 0, worst = 0, n = 0;
    sim.w[H.spawnOn] = 0;
    for (; n < 300; n++) {
      sim.w[H.hp] = 1e9;
      while (sim.choosing) sim.choose(0);
      const t0 = performance.now();
      sim.step({ mx: sim.w[H.px] + 200, my: sim.w[H.py], fire: n < 5 });
      const ms = performance.now() - t0;
      total += ms; worst = Math.max(worst, ms);
    }
    console.log(`  ${oiled} encharcados e um míssil: ${sim.w[H.kills] - kills} mortos em 5 s, média ${(total / n).toFixed(2)} ms, pior ${worst.toFixed(1)} ms`);
  }
  if (failed) process.exitCode = 1;
}
