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
import { Sim, H, Z, ITEMS, ITEM_IDS, STATE, EVENT, EVENT_NAMES } from './sim.mjs';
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
const configFor = character => buildConfig(progress, arg('personagem', character ?? 'sapador'), Number(arg('ameaca', 1)));

async function play({ make, prefer, character, every = 6 }, seed, seconds, trace, watch) {
  const lines = [];
  const sim = await Sim.create(module, seed, configFor(character)), think = make();
  const marks = {};
  // cadeia que não saiu do Tambor: ele encharca a tela por até 21 s, com Sangue frio no máximo
  let drum = -99, plain = 0;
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
    if (sim.eventCount(EVENT.drum)) drum = sim.w[H.time];
    if (sim.w[H.time] - drum > 22) plain = Math.max(plain, sim.w[H.chain]);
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
  return { sim, lines, marks, xp: w[H.xp], dropped: w[H.xpDropped], kills: w[H.kills], best: w[H.best], plain, level: w[H.level], low, lost, peak,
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

/// Uma partida com `size` zumbis já fechando em volta de um jogador que não morre, sem nascer mais ninguém.
async function crowd(size) {
  const sim = await Sim.create(module, 42);
  const quiet = () => { sim.w[H.hp] = 1e9; sim.step({}); while (sim.choosing) sim.choose(0); };
  while (sim.w[H.nz] < size) { sim.w[H.spawnAcc] = Math.min(900, size - sim.w[H.nz]); quiet(); }
  sim.w[H.spawnOn] = 0;
  for (let i = 0; i < 120; i++) quiet();
  return sim;
}

async function main() {
  const seeds = arg('sementes', '42,7,1234,99,2026,1,2,3,4,5,6,8,9,10,11,12,13,14,15,16').split(',').map(Number);
  const seconds = Number(arg('segundos', 300));
  const only = arg('so', 'a,b,c,d,e,f,g,h,i,j,k').split(',');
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
      console.log(`  semente ${String(seed).padEnd(5)} ${(r.dead ? `morreu ${clock(r.time)}` : 'sobreviveu').padEnd(11)} | nível ${String(r.level).padStart(2)} (2: ${at(2)}, 10: ${at(10)}, 20: ${at(20)}) | XP ${r.xp.toFixed(0).padStart(6)} (${(100 * r.xp / (r.dropped || 1)).toFixed(0)}% do solto) | abates ${String(r.kills).padStart(5)} | cadeia ${String(r.best).padStart(4)} (sem Tambor ${r.plain}) | vida mínima ${(r.low * 100).toFixed(0).padStart(3)}%, perdeu ${r.lost.toFixed(0)} | ${r.peak} vivos no pico, ${r.mean.toFixed(2)} ms/quadro, pior ${r.worst.toFixed(1)}`);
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

  if (seconds === 300 && ['b', 'c', 'f', 'g', 'h', 'i', 'j', 'k'].every(key => all[key])) {
    const sum = (rs, f) => rs.reduce((t, r) => t + f(r), 0) / rs.length;
    const xp = key => sum(all[key], r => r.xp), time = key => sum(all[key], r => r.time);
    console.log('Critérios do marco 2');
    for (const key of ['c', 'f', 'g', 'h']) {
      const live = all[key].filter(r => !r.dead).length;
      check(live > seeds.length / 2, `${strategies[key].name} sobrevive aos 5:00 na maioria (${live}/${seeds.length})`);
    }
    for (const key of ['f', 'g', 'h']) {
      const part = xp(key) / xp('c');
      check(part >= 0.6 && part <= 1.6, `${strategies[key].name} rende de 60% a 160% do XP do óleo (${(part * 100).toFixed(0)}%)`);
    }
    for (const [shoot, prepare] of [['b', 'c'], ['i', 'f'], ['j', 'g'], ['k', 'h']])
      check(xp(shoot) < xp(prepare) && time(shoot) < time(prepare),
        `${strategies[shoot].name} é pior que preparar: ${clock(time(shoot))} contra ${clock(time(prepare))}, ${(100 * xp(shoot) / xp(prepare)).toFixed(0)}% do XP`);
    const big = (keys, f) => keys.flatMap(key => all[key]).filter(r => f(r) >= 400).length;
    // o descuidado fica fora: ele pega a carta do meio, e às vezes ela é o Rastro de óleo, que prepara sozinho
    const prepare = ['c', 'f', 'g', 'h'], shoot = Object.keys(all).filter(key => !['a', 'e', ...prepare].includes(key));
    check(big(prepare, r => r.plain) > 0, `cadeia de 400 ou mais acontece para quem prepara, sem Tambor (${big(prepare, r => r.plain)} de ${prepare.length * seeds.length} partidas)`);
    check(big(shoot, r => r.best) === 0, `e nunca para quem só atira (a maior foi ${Math.max(...shoot.flatMap(key => all[key].map(r => r.best)))}, em ${shoot.length * seeds.length} partidas)`);
    // em 10 minutos: o critério é do óleo; as outras famílias são só informação
    const ten = await playAll(prepare.flatMap(key => seeds.map(seed => ({ key, seed, seconds: 600 }))));
    for (const [k, key] of prepare.entries()) {
      const rs = ten.slice(k * seeds.length, (k + 1) * seeds.length), live = rs.filter(r => !r.dead).length;
      const text = `${strategies[key].name}: ${live}/${seeds.length} chegam aos 10:00, média ${clock(sum(rs, r => r.time))}, nível ${sum(rs, r => r.level).toFixed(1)}`;
      if (key === 'c') check(live > seeds.length / 2, text); else console.log(`  info  ${text}`);
    }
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
      fits &&= s.w[H.spawned] > 0 && ITEMS.every((it, k) => s.level(k) === (c.items[ITEM_IDS[k]] ?? 0)) && r.character === character && r.threat === threat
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

    // o pior caso de cada reação: a horda inteira preparada, e um só zumbi, ao lado do jogador, aceso
    console.log('Uma reação gigante de cada tipo, durante 5 s');
    const cases = [
      ['deflagração', STATE.oil, STATE.none], ['curto-circuito', STATE.oil, STATE.shorting],
      ['estilhaço', STATE.ice, STATE.shattering], ['plasma', STATE.fire, STATE.plasma],
      ['todos em chamas', STATE.fire, null], ['vapor', STATE.fire, 'cryo'],
    ];
    for (const size of [16000, 32000]) for (const [name, state, spark] of cases) {
      const s = await crowd(size), { w, z, ZS } = s;
      let first = 0, near = Infinity;
      for (let i = 0; i < w[H.nz]; i++) {
        const o = i * ZS, d = Math.hypot(z[o + Z.x] - w[H.px], z[o + Z.y] - w[H.py]);
        z[o + Z.state] = state; z[o + Z.stateT] = state === STATE.fire ? 4 : 12; z[o + Z.origin] = 1e6;
        if (d < near) { near = d; first = o; }
      }
      if (typeof spark === 'number') { z[first + Z.state] = spark; z[first + Z.fuse] = 0.05; }
      if (spark === 'cryo') { w[H.items + ITEM_IDS.indexOf('can')] = 0; w[H.items + ITEM_IDS.indexOf('cryo')] = 5; w[H.prepCd] = 0; }
      const kills = w[H.kills];
      let total = 0, worst = 0;
      for (let n = 0; n < 300; n++) {
        s.w[H.hp] = 1e9;
        while (s.choosing) s.choose(0);
        const t0 = performance.now();
        s.step({ mx: s.w[H.px] + 200, my: s.w[H.py], prep: spark === 'cryo' });
        const ms = performance.now() - t0;
        total += ms; worst = Math.max(worst, ms);
      }
      console.log(`  ${String(size).padStart(5)} ${name.padEnd(15)}: ${String(s.w[H.kills] - kills).padStart(5)} mortos, média ${(total / 300).toFixed(2)} ms, pior ${worst.toFixed(1)} ms`);
    }
  }
  if (failed) process.exitCode = 1;
}
