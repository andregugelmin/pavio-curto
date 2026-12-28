// Mede a progressão com partidas de verdade. São minutos de conta: rode em segundo plano, com a máquina livre: usa quase todos os núcleos (NUCLEOS=4 limita).
//   node web/meta/tools/carreira.mjs [carreiras] [partidas] [semente] [arquivo.json]
//     com o arquivo, guarda os resultados que ../tests/pacing.test.mjs reproduz com as tabelas atuais
//   node web/meta/tools/carreira.mjs --possivel [sementes] [estratégia] [personagem]
//     vitórias de cada personagem com tudo liberado e a oficina cheia, nas ameaças 1, 3, 6 e 10
// Cada carreira começa do zero e joga seguido, com os robôs de ../../robo.mjs no lugar de alguém que aprende:
// três partidas descuidadas, três só atirando e depois preparando e detonando. Compra a melhoria mais barata
// e joga na maior ameaça liberada, um degrau abaixo depois de duas derrotas seguidas nela.
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Sim, H, OVER } from '../../sim.mjs';
import { createTally } from '../../result.mjs';
import { look, pickCard, strategies } from '../../robo.mjs';
import { ACHIEVEMENTS, CHARACTERS, ITEMS, UPGRADES } from '../data.mjs';
import { MAX_THREAT, applyResult, buildConfig, buyUpgrade, canBuy, hasCharacter, hasItem, newProgress, upgradeCost } from '../rules.mjs';

const SHOOT = { sapador: 'b', piromaniaca: 'i', eletricista: 'k', geada: 'j' };
const PREPARE = { sapador: 'c', piromaniaca: 'f', eletricista: 'h', geada: 'g' };
const LIMIT = 1300; // ninguém fica mais que isto numa partida

/// Uma partida inteira. Vencendo, uma em cada três segue no modo sem fim.
async function play(module, config, key, seed, endless) {
  // os robôs jogam pelos botões
  const sim = await Sim.create(module, seed, { ...config, auto: false }), { prefer, make, every = 6 } = strategies[key], think = make(), tally = createTally();
  let act, wonLevel;
  for (let i = 0; sim.w[H.time] < LIMIT; i++) {
    if (sim.w[H.over] === OVER.dead) break;
    if (sim.w[H.over] === OVER.won) { wonLevel = sim.w[H.level]; if (!endless) break; sim.endless(); }
    while (sim.choosing) sim.choose(pickCard(sim, prefer));
    if (i % every === 0) act = think(look(sim), sim.w);
    sim.step(act);
    tally.listen(sim);
  }
  return { ...tally.result(sim), ...(wonLevel && { wonLevel }) };
}

async function career(module, seed, runs) {
  let p = newProgress(), lost = 0;
  const log = [], done = {}, results = [];
  for (let n = 1; n <= runs; n++) {
    const cast = Object.keys(CHARACTERS).filter(c => hasCharacter(p, c)), character = cast[n % cast.length];
    const key = n <= 3 ? 'e' : (n <= 6 ? SHOOT : PREPARE)[character];
    const threat = Math.max(1, p.threat - (lost >= 2 ? 1 : 0));
    const r = await play(module, buildConfig(p, character, threat), key, seed * 1000 + n, n % 3 === 0);
    results.push({ character: r.character, threat: r.threat, won: r.won, time: Math.round(r.time), kills: r.kills, bestChain: r.bestChain,
      level: r.level, ...(r.wonLevel && { wonLevel: r.wonLevel }), bosses: r.bosses, scrap: r.scrap, chests: r.chests, evolved: r.evolved });
    lost = r.won ? 0 : lost + 1;
    const out = applyResult(p, r);
    p = out.progress;
    for (;;) {
      const id = Object.keys(UPGRADES).filter(u => canBuy(p, u)).sort((a, b) => upgradeCost(p, a) - upgradeCost(p, b))[0];
      if (!id) break;
      p = buyUpgrade(p, id);
    }
    log.push({ n, key, character, threat, won: r.won, time: Math.round(r.time), kills: r.kills, chain: r.bestChain, level: r.wonLevel ?? r.level,
      bosses: r.bosses.length, scrap: out.summary.scrap.total, got: out.summary.achievements });
    done.content ??= Object.keys(ITEMS).every(i => hasItem(p, i)) && Object.keys(CHARACTERS).every(c => hasCharacter(p, c)) ? n : undefined;
    done.workshop ??= Object.keys(UPGRADES).every(u => upgradeCost(p, u) === null) ? n : undefined;
    done.threat ??= p.threat === 10 ? n : undefined;
    done.achievements ??= p.achievements.length === ACHIEVEMENTS.length ? n : undefined;
  }
  return { seed, results, log, done, threat: p.threat, scrap: p.scrap };
}

/// Quem já tem tudo, no melhor do robô de preparar: diz se dá para vencer, não quão fácil é.
async function attempt(module, { character, threat, seed, key }) {
  const p = { ...newProgress(), threat: MAX_THREAT, achievements: ACHIEVEMENTS.map(a => a.id),
    upgrades: Object.fromEntries(Object.entries(UPGRADES).map(([id, u]) => [id, u.costs.length])) };
  const r = await play(module, buildConfig(p, character, threat), key ?? PREPARE[character], seed, false);
  return { character, threat, won: r.won, time: r.time, chain: r.bestChain, level: r.wonLevel ?? r.level };
}

/// Um processo por tarefa, deixando dois núcleos livres para a máquina.
async function pool(tasks) {
  const module = await WebAssembly.compile(readFileSync(new URL('../../zumbis.wasm', import.meta.url)));
  const queue = [...tasks.entries()], out = [];
  await Promise.all(Array.from({ length: Math.min(queue.length, Number(process.env.NUCLEOS) || Math.max(1, availableParallelism() - 2)) }, async () => {
    for (let next; (next = queue.shift());) {
      const [i, task] = next;
      out[i] = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { module, ...task } }).once('message', ok).once('error', no));
    }
  }));
  return out;
}

if (!isMainThread) {
  const { module, seed, runs } = workerData;
  parentPort.postMessage(runs ? await career(module, seed, runs) : await attempt(module, workerData));
} else if (process.argv[2] === '--possivel') {
  const seeds = Number(process.argv[3] ?? 9), key = process.argv[4], threats = [1, 3, 6, 10];
  const cast = process.argv[5] ? [process.argv[5]] : Object.keys(PREPARE);
  const all = await pool(cast.flatMap(character => threats.flatMap(threat =>
    Array.from({ length: seeds }, (_, i) => ({ character, threat, key, seed: 9000 + i })))));
  console.log('vitórias, maior cadeia e nível mais alto (menor nível numa vitória)');
  for (const c of cast) console.log(c.padEnd(12), threats.map(t => {
    const g = all.filter(r => r.character === c && r.threat === t), w = g.filter(r => r.won);
    return `am. ${t}: ${w.length}/${g.length}, ${Math.max(...g.map(r => r.chain))}, ${Math.max(...g.map(r => r.level))} (${w.length ? Math.min(...w.map(r => r.level)) : '–'})`;
  }).join('   '));
} else {
  const [careers, runs, first] = [12, 25, 1].map((def, i) => Number(process.argv[i + 2] ?? def));
  const all = await pool(Array.from({ length: careers }, (_, i) => ({ seed: first + i, runs })));
  if (process.argv[5]) writeFileSync(process.argv[5], '[\n' + all.map(c => '[\n' + c.results.map(r => JSON.stringify(r)).join(',\n') + '\n]').join(',\n') + '\n]\n');
  const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  console.log('partida  vitórias  tempo  abates  cadeia  nível  sucata (medianas)');
  for (let i = 0; i < runs; i++) {
    const at = k => mid(all.map(c => c.log[i][k]));
    console.log(`${String(i + 1).padStart(7)}  ${all.filter(c => c.log[i].won).length}/${careers}  ${at('time')}  ${at('kills')}  ${at('chain')}  ${at('level')}  ${at('scrap')}`);
  }
  console.log('\nTudo liberado na partida (– = não chegou):');
  for (const k of ['content', 'workshop', 'threat', 'achievements']) console.log(`  ${k}: ${all.map(c => c.done[k] ?? '–').join(' ')}`);
  console.log('Maior ameaça no fim:', all.map(c => c.threat).join(' '));
  console.log('\nConquista: carreiras que a fizeram, e em que partida (mediana)');
  for (const a of ACHIEVEMENTS) {
    const when = all.map(c => c.log.find(r => r.got.includes(a.id))?.n).filter(Boolean);
    console.log(`  ${a.id.padEnd(20)} ${when.length}/${careers}  ${when.length ? mid(when) : '–'}`);
  }
}
