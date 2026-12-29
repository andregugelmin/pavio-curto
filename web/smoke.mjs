// Roda a simulação sem navegador: node web/smoke.mjs
// 1. Robô de equilíbrio: partidas de 5 minutos com cada estratégia, com sementes fixas.
//    Conta também o robô descuidado e, em partidas de 8 minutos, o tempo até o nível 20.
// 2. Repetição: a mesma semente jogada duas vezes tem de terminar igual, bit a bit.
//    Contrato dos menus (web/meta) e lista de eventos.
// 3. Tempo por quadro com hordas de 1.000 a 32.000 e com uma cadeia gigante; confere o buffer dobrando.
// As partidas rodam em paralelo; as medidas de tempo da parte 3 rodam sozinhas, depois.
// Opções: --sementes 1,2,3   --segundos 300   --so a,c   --so-robo   --personagem geada   --ameaca 10   --wasm arquivo
//         --itens livres (só os itens de quem abre o jogo pela primeira vez; o normal é todos)   --sem bobina,coldblood   --oficina 5
//         --medir-itens [ids] (quanto cada item muda a taxa de vitória; com 10 sementes, uns 10 minutos)
//         --sozinhas (o que cada arma faz no nível 5, sem mais nada)
//         --marco3 (critérios da partida inteira nas ameaças 1, 5 e 10, e o tempo por quadro no fim dela; uns 5 minutos)
//         --montagem (montar com critério contra pegar cartas ao acaso)   --variedade (o que aparece, é escolhido e evolui com cartas ao acaso)
//         --maos (o que a cadeia do Sapador perde sem o Galão na mão, e sem as mãos)   --perigo (vida mínima por minuto no começo)
//         --por-ameaca (vitórias e estatísticas de 1 a 10, para acertar a progressão dos menus)
//         --ameacas 1,2 (com as duas anteriores: só estas)   --regra contactDamage=1.4 (experimenta uma regra de ameaça)
//         --botoes (todos nos botões; o normal é o ataque automático, menos para quem só atira, que não pode preparar)
//         --cheia (só a partida de 15 minutos; com --construcoes, mostra o que cada robô levou)   --linha (acompanha a primeira semente a cada 30 s)
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Sim, H, Z, BOSSES, EVOLUTIONS, OVER, ITEMS, ITEM_IDS, STATE, EVENT, EVENT_NAMES, ARSENAL } from './sim.mjs';
import { chance, look, pickCard, strategies } from './robo.mjs';
import { ACHIEVEMENTS, CHARACTERS, ITEMS as ITEM_DATA, UPGRADES } from './meta/data.mjs';
import { MAX_THREAT, buildConfig, newProgress, readResult } from './meta/rules.mjs';

const arg = (name, def) => {
  const i = process.argv.indexOf('--' + name);
  return i < 0 ? def : process.argv[i + 1];
};
const has = name => process.argv.includes('--' + name);
const module = isMainThread ? await WebAssembly.compile(readFileSync(arg('wasm', new URL('./zumbis.wasm', import.meta.url)))) : workerData.module;

// Até os 5 e 10 minutos, a partida de quem abre o jogo pela primeira vez; na de 15, com todos os itens
// liberados, como quem está perto da primeira vitória. A oficina fica zerada, salvo --oficina.
const progress = { ...newProgress(), threat: MAX_THREAT, achievements: ['eletricista', 'geada'] };
const workshop = Number(arg('oficina', 0));
progress.upgrades = Object.fromEntries(Object.entries(UPGRADES).map(([id, u]) => [id, Math.min(workshop, u.costs.length)]));
const veteran = { ...progress, achievements: ACHIEVEMENTS.map(a => a.id) };
const without = arg('sem', '').split(',');
function configFor(character, { full = arg('itens') === 'todos', threat = Number(arg('ameaca', 1)), drop = without, start, alone, deck } = {}) {
  const config = buildConfig(full ? veteran : progress, arg('personagem', character ?? 'sapador'), threat);
  // uma arma só, já no nível 5, e nenhuma carta além da cura e das armas da mão, que o robô não usa
  if (alone) { config.items[alone] = 5; config.pool = []; return config; }
  // proposta para os menus: a horda também tem 20% mais vida na ameaça 5 e 50% na 8. Quando THREATS trouxer
  // `hordeHp`, vale o que estiver lá
  if (threat >= 5) config.rules.hordeHp ??= threat >= 8 ? 1.5 : 1.2;
  // --regra contactDamage=1.4,bossHp=2: experimenta uma regra de ameaça sem mexer nos menus
  for (const r of arg('regra', '').split(',').filter(Boolean)) config.rules[r.split('=')[0]] = Number(r.split('=')[1]);
  if (start) {
    // começa também com este item no nível 1; as armas da mão continuam as do personagem (ver play)
    config.items[start] ??= 1;
  }
  // os itens do arsenal que os menus ainda não conhecem; quando conhecerem, isto não muda nada
  for (const [id, it] of Object.entries(ARSENAL)) if ((full || it.free) && !(id in ITEM_DATA)) config.pool.push(id);
  config.pool = config.pool.filter(id => !drop.includes(id) && (!deck || deck.includes(id)));
  return config;
}

/// Segundo em que --maos tira as armas da mão, com a construção já montada.
const CUT = 360;

/// Joga igual, sem usar as armas da mão nem a isca; com `fire`, só o preparador fica parado.
/// `since`: só a partir deste segundo.
const handsOff = (think, fire = false, since = 0) => (s, w) => { const a = think(s, w); return w[H.time] < since ? a : { ...a, fire: fire && (a.fire || a.prep), prep: false, bait: false }; };

async function play({ make, auto, prefer, pick, suit, character, every = 6 }, seed, seconds, trace, watch, options) {
  const lines = [];
  // sem as mãos, ou com uma arma só, os botões ficam com o robô: no automático não haveria como soltá-los
  const byHand = !auto || options?.alone || options?.hands || options?.buttons || has('botoes');
  const config = { ...configFor(character, options), auto: !byHand }, sim = await Sim.create(module, seed, config);
  const hand = CHARACTERS[config.character].items.map(id => ITEM_IDS.indexOf(id));
  sim.w[H.fireItem] = hand[0]; sim.w[H.prepItem] = hand[1];
  const think = !byHand ? auto() : options?.alone || (options?.hands && options.hands !== 'both') ? handsOff(make(), options.hands === 'fire', options.since) : make(), roll = chance(seed);
  const marks = {};
  // cadeia que não saiu do Tambor: ele encharca a tela por até 21 s, com Sangue frio no máximo
  let drum = -99, plain = 0;
  const bossAt = {}, evolved = [], plates = [];
  // por item: quantas vezes saiu nas cartas e quantas foi escolhido; por minuto: a menor vida
  const offered = ITEMS.map(() => 0), picked = ITEMS.map(() => 0), lows = [], chains = [];
  let before = { xp: 0, chains: 0 }, act, lost = 0, low = 1, worst = 0, total = 0, frames = 0, peak = 0;
  for (let i = 0; i < seconds * 60 && !sim.w[H.over]; i++) {
    while (sim.choosing) {
      marks[sim.w[H.level]] = sim.w[H.time];
      const cards = sim.cards(), i = pickCard(sim, { prefer, pick, suit, first: ITEM_IDS.indexOf(options?.start) }, roll);
      cards.forEach(c => { if (c.item < ITEMS.length) offered[c.item]++; });
      if (cards[i].item < ITEMS.length) picked[cards[i].item]++;
      sim.choose(i);
    }
    // o robô decide 10 vezes por segundo, perto do tempo de reação de uma pessoa; o descuidado, 2,5 vezes
    if (i % every === 0) act = think(look(sim), sim.w);
    const hp = sim.w[H.hp], t0 = performance.now();
    sim.step(act);
    const ms = performance.now() - t0;
    watch?.(sim, ms);
    if (sim.eventCount(EVENT.bossDeath) || sim.eventCount(EVENT.evolve) || sim.eventCount(EVENT.chainEnd)) sim.eachEvent((type, x, y, value, extra) => {
      if (type === EVENT.chainEnd && extra >= 60) chains.push(extra);
      if (type === EVENT.bossDeath) bossAt[BOSSES[value].id] ??= { at: sim.w[H.time], best: sim.w[H.best] };
      if (type === EVENT.evolve) evolved.push(EVOLUTIONS[value].name);
    });
    if (sim.w[H.time] < CUT) before = { xp: sim.w[H.xp], chains: chains.length };
    if (sim.eventCount(EVENT.plate)) plates.push(sim.w[H.time]);
    if (sim.eventCount(EVENT.drum)) drum = sim.w[H.time];
    if (sim.w[H.time] - drum > 22) plain = Math.max(plain, sim.w[H.chain]);
    worst = Math.max(worst, ms); total += ms; frames++;
    const w = sim.w;
    peak = Math.max(peak, w[H.nz]);
    lost += Math.max(0, hp - w[H.hp]);
    low = Math.min(low, w[H.hp] / w[H.hpMax]);
    const minute = Math.floor(w[H.time] / 60);
    lows[minute] = Math.min(lows[minute] ?? 1, w[H.hp] / w[H.hpMax]);
    if (trace && (i + 1) % 1800 === 0) {
      const inv = ITEMS.map((it, k) => [it.name, sim.level(k)]).filter(x => x[1]).map(x => x.join(' ')).join(', ');
      lines.push(`    ${(i + 1) / 60}s: nível ${w[H.level]}, vida ${w[H.hp].toFixed(0)}/${w[H.hpMax]}, ${w[H.nz]} vivos, ${w[H.kills]} abates, XP ${w[H.xp].toFixed(0)} de ${w[H.xpDropped].toFixed(0)}, cadeia ${w[H.best]} | ${inv}`);
    }
  }
  const w = sim.w;
  const build = ITEM_IDS.flatMap((id, k) => sim.level(k) ? [[id, sim.level(k)]] : []);
  return { sim, before, lines, marks, build, offered, picked, lows, chains, bossAt, evolved, plates, won: !!w[H.won], hpMax: w[H.hpMax], xp: w[H.xp], dropped: w[H.xpDropped], kills: w[H.kills], best: w[H.best], plain, level: w[H.level], low, lost, peak,
    dead: w[H.over] === OVER.dead, time: w[H.time], worst, mean: total / frames };
}

/// Reparte as partidas entre trabalhadores e devolve os resultados na ordem pedida.
function playAll(jobs) {
  const results = new Array(jobs.length);
  let next = 0, left = jobs.length;
  return new Promise((resolve, reject) => {
    for (let k = 0; k < Math.min(jobs.length, 16, Math.max(1, availableParallelism() - 2)); k++) {
      const worker = new Worker(new URL(import.meta.url), { workerData: { module }, argv: process.argv.slice(2) });
      const give = () => next < jobs.length ? worker.postMessage({ id: next, ...jobs[next++] }) : worker.terminate();
      worker.on('message', ({ id, r }) => { results[id] = r; if (--left === 0) resolve(results); give(); });
      worker.on('error', reject);
      give();
    }
  });
}

/// Uma partida com `size` zumbis já fechando em volta de um jogador que não morre, sem nascer mais ninguém.
async function crowd(size) {
  const sim = await Sim.create(module, 42);
  sim.auto = false;
  const quiet = () => { sim.w[H.hp] = 1e9; sim.step({}); while (sim.choosing) sim.choose(0); };
  while (sim.w[H.nz] < size) { sim.w[H.spawnAcc] = Math.min(900, size - sim.w[H.nz]); quiet(); }
  sim.w[H.spawnOn] = 0;
  for (let i = 0; i < 120; i++) quiet();
  return sim;
}

const clock = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;

/// Partidas inteiras: vitórias por estratégia, com as estatísticas que os menus usam para acertar a progressão.
async function fullMatches(keys, seeds, options, seconds = 1080) {
  const jobs = keys.flatMap(key => seeds.map(seed => ({ key, seed, seconds, options, trace: has('linha') && seed === seeds[0] })));
  const played = await playAll(jobs);
  return Object.fromEntries(keys.map((key, k) => [key, played.slice(k * seeds.length, (k + 1) * seeds.length)]));
}

const range = (rs, f, show = v => v.toFixed(0)) => {
  const v = rs.map(f).sort((a, b) => a - b);
  return `${show(v.reduce((a, b) => a + b, 0) / v.length)} (${show(v[0])} a ${show(v.at(-1))})`;
};

function report(key, rs) {
  const beat = id => rs.filter(r => r.bossAt[id]).length;
  const forms = {};
  rs.forEach(r => r.evolved.forEach(n => { forms[n] = (forms[n] ?? 0) + 1; }));
  console.log(strategies[key].name);
  rs.forEach(r => r.lines.forEach(l => console.log(l)));
  console.log(`  venceu ${rs.filter(r => r.won).length}/${rs.length}; chefes vencidos: ${BOSSES.map(b => `${b.name} ${beat(b.id)}`).join(', ')}`);
  console.log(`  tempo ${range(rs, r => r.time, clock)}, abates ${range(rs, r => r.kills)}, maior cadeia ${range(rs, r => r.best)}, nível ${range(rs, r => r.level)}`);
  console.log(`  mortes: ${rs.filter(r => !r.won).map(r => clock(r.time)).sort().join(' ') || 'nenhuma'}`);
  console.log(`  chefes caem aos: ${BOSSES.map(b => { const t = rs.map(r => r.bossAt[b.id]?.at).filter(Boolean); return `${b.name} ${t.length ? clock(t.reduce((x, y) => x + y) / t.length) : '—'}`; }).join(', ')}; evoluções: ${Object.entries(forms).map(e => e.join(' ')).join(', ') || 'nenhuma'}`);
  if (has('construcoes')) rs.forEach(r => console.log(`    ${r.won ? 'venceu' : 'morreu'} ${clock(r.time)}, cadeia ${r.best} (sem Tambor ${r.plain}): ${r.build.map(b => b.join(' ')).join(', ')}`));
  console.log(`  pico de ${range(rs, r => r.peak)} vivos, ${range(rs, r => r.mean, v => v.toFixed(2))} ms por quadro, pior quadro ${Math.max(...rs.map(r => r.worst)).toFixed(1)} ms`);
}

const winRate = rs => 100 * rs.filter(r => r.won).length / rs.length;
/// Os robôs de cada personagem: com um plano de cartas, montando com o que vem e pegando cartas ao acaso.
const PARTIES = { óleo: ['c', 'cm', 'cr'], fogo: ['f', 'fm', 'fr'], gelo: ['g', 'gm', 'gr'], choque: ['h', 'hm', 'hr'] };
const party = all => Object.values(PARTIES).map(keys => keys.flatMap(k => all[k]));
const FAMILIES = ['c', 'f', 'g', 'h'];
// armas que preparam sozinhas: quem leva uma delas prepara, mesmo sem usar o botão direito
const PREPARING = ['can', 'cryo', 'trail', 'sprinkler', 'tarball', 'lance', 'aura', 'pulse', 'coil', 'storm', 'fence', 'tesla', 'cocktail', 'embers', 'firewall', 'flame', 'charge', 'barrel'];
/// Quanto duas construções têm em comum, de 0 a 1: itens nas duas sobre itens em qualquer uma, sem o par da mão.
const alike = (p, q) => {
  const a = new Set(p.build.map(b => b[0])), b = new Set(q.build.map(x => x[0]));
  const both = [...a].filter(x => b.has(x)).length;
  return both / (a.size + b.size - both);
};

/// Os critérios do marco 3. Sai com erro se algum falhar.
async function fullCriteria(seeds) {
  let failed = false;
  const check = (ok, text) => { console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${text}`); if (!ok) failed = true; };
  const every = [];
  const at = async (threat, keys) => {
    const all = await fullMatches(keys, seeds, { full: true, threat });
    console.log(`\nAmeaça ${threat}, ${seeds.length} sementes, todos os itens liberados, oficina ${workshop}`);
    for (const key of keys) { report(key, all[key]); every.push(...all[key]); }
    return all;
  };
  const keys = Object.values(PARTIES).flat(), shoot = ['b', 'd', 'e', 'i', 'j', 'k'];
  const threats = arg('ameacas', '1,5,10').split(',').map(Number), got = {};
  for (const t of threats) got[t] = await at(t, t === 1 ? [...keys, ...shoot] : keys);
  const rates = all => party(all).map(winRate), list = v => v.map(r => `${r.toFixed(0)}%`).join(', ');
  const size = seeds.length * 3, one = got[1], five = got[5], ten = got[10];
  console.log(`\nCritérios da partida inteira (óleo, fogo, gelo, choque; ${size} partidas cada)`);
  if (one) {
    check(rates(one).every(r => r >= 25 && r <= 75), `ameaça 1: cada personagem vence de 25% a 75% (${list(rates(one))})`);
    const wins = shoot.flatMap(k => one[k]).filter(r => r.won);
    const bare = shoot.flatMap(k => one[k].map(r => [k, r])).filter(([k, r]) => {
      const pair = CHARACTERS[strategies[k].character ?? 'sapador'].items;
      return r.won && !r.build.some(([id]) => PREPARING.includes(id) && !pair.includes(id));
    });
    check(bare.length === 0, `quem não prepara nem leva arma que prepare não vence (0 de ${shoot.length * seeds.length} partidas; com uma arma dessas entre as automáticas, ${wins.length} venceram)`);
    const luck = Object.values(PARTIES).map(k => one[k[2]]);
    const pairs = luck.flatMap(rs => rs.flatMap((p, i) => rs.slice(i + 1).map(q => alike(p, q))));
    const same = pairs.reduce((x, y) => x + y) / pairs.length, times = luck.flat().map(r => r.time).sort((x, y) => x - y);
    check(same < 0.5, `cartas ao acaso: duas construções do mesmo personagem têm em média ${(same * 100).toFixed(0)}% dos itens em comum; os tempos vão de ${clock(times[0])} a ${clock(times.at(-1))}`);
  }
  const beaten = every.flatMap(r => Object.values(r.bossAt)), least = Math.min(...beaten.map(b => b.best));
  check(least >= 60, `nenhum chefe cai sem uma cadeia de 60 antes (${beaten.length} chefes vencidos, a menor cadeia foi ${least})`);
  if (five) check(rates(five).every(r => r >= 5 && r <= 40), `ameaça 5: de 5% a 40% (${list(rates(five))})`);
  if (ten) check(rates(ten).every(r => r < 15) && rates(ten).some(r => r > 0), `ameaça 10: abaixo de 15%, e não zero para todas (${list(rates(ten))})`);
  if (!one) { if (failed) process.exitCode = 1; return; }

  // sozinha, sem outras partidas disputando o processador
  console.log('\nTempo por quadro no fim da partida, uma partida de cada vez');
  for (const key of FAMILIES) {
    const seed = seeds[one[key].findIndex(r => r.won)];
    if (seed === undefined) continue;
    const last = [];
    let peak = 0;
    await play(strategies[key], seed, 1080, false, (s, ms) => { peak = Math.max(peak, s.w[H.nz]); if (s.w[H.time] > 840) last.push(ms); }, { full: true, threat: 1 });
    last.sort((a, b) => a - b);
    console.log(`  ${strategies[key].name}, semente ${seed}: pico de ${peak} vivos; dos 14:00 até o fim, média ${(last.reduce((a, b) => a + b, 0) / last.length).toFixed(2)} ms, 99% dos quadros até ${last[Math.floor(last.length * 0.99)].toFixed(2)} ms, pior ${last.at(-1).toFixed(2)} ms`);
  }
  if (failed) process.exitCode = 1;
}

/// As quatro famílias juntas em cada ameaça: média e, entre parênteses, os 80% do meio.
async function threatTable(seeds) {
  const mid = (rs, f, show = v => v.toFixed(0)) => {
    const v = rs.map(f).sort((a, b) => a - b), q = p => v[Math.floor((v.length - 1) * p)];
    return `${show(v.reduce((a, b) => a + b, 0) / v.length)} (${show(q(0.1))} a ${show(q(0.9))})`;
  };
  console.log(`Partida inteira por ameaça: 4 personagens, ${3 * seeds.length} partidas cada, todos os itens, oficina ${workshop}. Média (10% a 90% das partidas)\n`);
  console.log('| Ameaça | Vitórias: óleo, fogo, gelo, choque | Tempo | Abates | Maior cadeia | Nível | Chefes vencidos, média |\n|---|---|---|---|---|---|---|');
  for (const threat of arg('ameacas', '1,2,3,4,5,6,7,8,9,10').split(',').map(Number)) {
    const all = await fullMatches(Object.values(PARTIES).flat(), seeds, { full: true, threat }), rs = Object.values(all).flat();
    const row = (name, rs) => `| ${name} | ${mid(rs, r => r.time, clock)} | ${mid(rs, r => r.kills)} | ${mid(rs, r => r.best)} | ${mid(rs, r => r.level)} | ${(rs.reduce((t, r) => t + Object.keys(r.bossAt).length, 0) / rs.length).toFixed(1)} |`;
    console.log(row(`${threat} | ${party(all).map(rs => `${winRate(rs).toFixed(0)}%`).join(', ')}`, rs));
    const won = rs.filter(r => r.won), lost = rs.filter(r => !r.won);
    if (won.length) console.log(row(`${threat} | só as ${won.length} vitórias`, won));
    if (lost.length) console.log(row(`${threat} | só as ${lost.length} derrotas`, lost));
  }
}

/// Quanto cada item muda a taxa de vitória: quem monta com o que vem começa também com ele e o sobe sempre que aparece.
/// Sem esse começo sorteado de fora, os itens de quem sobrevive mais pareceriam melhores só por ele ter mais cartas.
async function measureItems(seeds) {
  const value = arg('medir-itens'), keys = arg('so', 'cm,fm,gm,hm').split(',');
  const names = value && !value.startsWith('--') ? value.split(',') : ITEM_IDS;
  const threat = Number(arg('ameaca', 1));
  const jobs = [undefined, ...names].flatMap(start => keys.flatMap(key => seeds.map(seed => ({ key, seed, seconds: 1080, options: { full: true, threat, start } }))));
  const played = await playAll(jobs), size = keys.length * seeds.length;
  const rows = [undefined, ...names].map((id, i) => ({ id, rs: played.slice(i * size, (i + 1) * size) }));
  const stats = rs => ({ win: winRate(rs), time: rs.reduce((t, r) => t + Math.min(r.time, 900), 0) / rs.length });
  const base = stats(rows[0].rs);
  console.log(`Vitórias de quem começa também com o item, ameaça ${threat}, ${size} partidas cada; sem nada a mais: ${base.win.toFixed(0)}%, ${clock(base.time)} de vida`);
  console.log('| Item | Vitórias | Diferença | Tempo vivo, até 15:00 | ' + keys.join(' | ') + ' |\n|---' .repeat(1) + '|---'.repeat(3 + keys.length) + '|');
  for (const { id, rs } of rows.slice(1).sort((x, y) => winRate(y.rs) - winRate(x.rs))) {
    const v = stats(rs);
    console.log(`| ${ITEMS[ITEM_IDS.indexOf(id)].name} | ${v.win.toFixed(0)}% | ${(v.win - base.win).toFixed(0)} | ${clock(v.time)} | ${keys.map((_, k) => winRate(rs.slice(k * seeds.length, (k + 1) * seeds.length)).toFixed(0) + '%').join(' | ')} |`);
  }
}

/// O que cada arma faz sem nada em volta: nível 5, automática, com o robô só desviando.
async function measureAlone(seeds) {
  const names = ITEM_IDS.filter((_, k) => ITEMS[k].slot !== 'passiva');
  const jobs = names.flatMap(alone => seeds.map(seed => ({ key: CHARACTERS.sapador.items.includes(alone) ? 'g' : 'c', seed, seconds: 900, options: { alone, full: true } })));
  const played = await playAll(jobs);
  console.log(`Uma arma só, nível 5 desde o começo, sem mira, isca nem cartas, ${seeds.length} sementes`);
  console.log('| Arma | Tempo vivo | Abates por segundo | Maior cadeia | Chegou aos 15:00 |\n|---|---|---|---|---|');
  const rows = names.map((id, i) => ({ id, rs: played.slice(i * seeds.length, (i + 1) * seeds.length) }));
  const time = rs => rs.reduce((t, r) => t + r.time, 0) / rs.length;
  for (const { id, rs } of rows.sort((x, y) => time(y.rs) - time(x.rs)))
    console.log(`| ${ITEMS[ITEM_IDS.indexOf(id)].name} | ${range(rs, r => r.time, clock)} | ${(rs.reduce((t, r) => t + r.kills, 0) / rs.reduce((t, r) => t + r.time, 0)).toFixed(1)} | ${range(rs, r => r.best)} | ${rs.filter(r => !r.dead).length}/${rs.length} |`);
}

const average = (rs, f) => rs.reduce((t, r) => t + f(r), 0) / rs.length;

/// Montar com critério contra pegar qualquer carta: mesmo personagem, mesmas sementes, mesma mão.
async function compareBuilders(seeds) {
  const threat = Number(arg('ameaca', 1)), kinds = arg('so', 'cm,fm,gm,hm,cr,fr,gr,hr').split(',');
  const all = await fullMatches(kinds, seeds, { full: true, threat });
  console.log(`Montar × acaso, ameaça ${threat}, ${seeds.length} sementes por robô\n| Robô | Vitórias | Tempo, até 15:00 | Evoluções | Nível | Maior cadeia |\n|---|---|---|---|---|---|`);
  const row = (name, rs) => console.log(`| ${name} | ${winRate(rs).toFixed(0)}% (${rs.filter(r => r.won).length}/${rs.length}) | ${clock(average(rs, r => Math.min(r.time, 900)))} | ${average(rs, r => r.evolved.length).toFixed(1)} | ${average(rs, r => r.level).toFixed(1)} | ${average(rs, r => r.best).toFixed(0)} |`);
  for (const k of kinds) row(strategies[k].name, all[k]);
  const rates = [['m', 'montando'], ['r', 'ao acaso']].map(([end, name]) => {
    const rs = kinds.filter(k => k.endsWith(end)).flatMap(k => all[k]);
    if (rs.length) row(`**todos, ${name}**`, rs);
    return rs.length ? winRate(rs) : NaN;
  });
  const gap = rates[0] - rates[1];
  if (Number.isNaN(gap)) return;
  console.log(`  ${gap >= 20 ? 'ok   ' : 'FALHA'} montar com critério vence pelo menos 20 pontos a mais que o acaso (${gap.toFixed(0)})`);
  if (gap < 20) process.exitCode = 1;
}

/// Com que frequência cada item sai nas cartas, é escolhido, chega ao nível 5 e evolui, para quem pega qualquer carta.
async function variety(seeds) {
  const keys = arg('so', 'cr,fr,gr,hr').split(','), all = await fullMatches(keys, seeds, { full: true, threat: Number(arg('ameaca', 1)) });
  const rs = Object.values(all).flat(), pct = f => `${(100 * rs.filter(f).length / rs.length).toFixed(0)}%`;
  console.log(`${rs.length} partidas (${keys.join(', ')}), ameaça ${arg('ameaca', 1)}: média de ${average(rs, r => r.evolved.length).toFixed(1)} evoluções por partida; ${pct(r => r.evolved.length > 0)} têm ao menos uma`);
  console.log('| Item | Saiu nas cartas | Foi escolhido | Chegou ao nível 5 | Evoluiu |\n|---|---|---|---|---|');
  const rows = ITEMS.map((it, k) => ({ it, k, seen: rs.filter(r => r.offered[k]).length })).sort((a, b) => b.seen - a.seen);
  for (const { it, k } of rows) console.log(`| ${it.name}${it.slot === 'passiva' ? ' (passiva)' : ''} | ${pct(r => r.offered[k])} | ${pct(r => r.picked[k])} | ${pct(r => r.build.some(([id, n]) => id === ITEM_IDS[k] && n === 5))} | ${EVOLUTIONS[k] ? `${EVOLUTIONS[k].name}: ${pct(r => r.evolved.includes(EVOLUTIONS[k].name))}` : ''} |`);
}

/// A cadeia de óleo é da mão do jogador? A mesma construção com as duas armas da mão, só com o detonador e sem
/// nenhuma: desde o começo, e tirando as mãos com a construção já montada, que é a comparação justa com as automáticas.
async function handsMatter(seeds) {
  const keys = arg('so', 'c,cm,cr').split(','), rows = [];
  for (const [since, hands, name] of [[0, undefined, 'no automático, mirando'], [0, 'both', 'encharca e detona à mão'], [0, 'fire', 'só detona'], [0, 'none', 'só as automáticas'],
    [CUT, 'fire', `só detona, depois dos ${clock(CUT)}`], [CUT, 'none', `só as automáticas, depois dos ${clock(CUT)}`]]) {
    const jobs = keys.flatMap(key => seeds.map(seed => ({ key, seed, seconds: 1080, options: { full: true, threat: 1, hands, since } })));
    rows.push([name, await playAll(jobs)]);
  }
  console.log(`Sapador, ${keys.join(', ')}, ${seeds.length} sementes cada\n| Mãos | Vitórias | Tempo, até 15:00 | Maior cadeia | XP por minuto depois dos ${clock(CUT)} | Cadeias de 400+ por minuto, idem | Quanto ainda dura quem passou dos ${clock(CUT)} |\n|---|---|---|---|---|---|---|`);
  for (const [name, rs] of rows) {
    const on = rs.filter(r => r.time > CUT + 5), min = on.reduce((t, r) => t + r.time - CUT, 0) / 60;
    const rate = f => on.length ? (on.reduce((t, r) => t + f(r), 0) / min) : NaN, show = (v, n) => Number.isNaN(v) ? '—' : v.toFixed(n);
    const after = r => r.chains.slice(r.before.chains);
    console.log(`| ${name} | ${winRate(rs).toFixed(0)}% | ${clock(average(rs, r => Math.min(r.time, 900)))} | ${average(rs, r => r.best).toFixed(0)} | ${show(rate(r => r.xp - r.before.xp), 0)} | ${show(rate(r => after(r).filter(n => n >= 400).length), 1)} | ${on.length ? `${clock(average(on, r => Math.min(r.time, 900) - CUT))} (${on.length} partidas)` : '—'} |`);
  }
}

/// Quanto quem prepara chega perto de morrer nos primeiros minutos.
async function danger(seeds) {
  const keys = arg('so', 'c,f,g,h,cm,fm,gm,hm,cr,fr,gr,hr,b,e').split(','), full = arg('itens') === 'todos';
  const all = await fullMatches(keys, seeds, { full, threat: Number(arg('ameaca', 1)) }, 330);
  console.log(`Menor vida em cada minuto (média), e partidas que ficam abaixo de metade entre 1:00 e 5:00; ${seeds.length} sementes, itens ${full ? 'todos' : 'livres'}`);
  console.log('| Robô | 0–1 | 1–2 | 2–3 | 3–4 | 4–5 | Abaixo de metade | Morre antes dos 5:00 |\n|---|---|---|---|---|---|---|---|');
  for (const key of keys) {
    const rs = all[key];
    console.log(`| ${strategies[key].name} | ${[0, 1, 2, 3, 4].map(m => { const v = rs.map(r => r.lows[m]).filter(x => x !== undefined); return v.length ? `${(100 * v.reduce((a, b) => a + b, 0) / v.length).toFixed(0)}%` : '—'; }).join(' | ')} | ${(100 * rs.filter(r => Math.min(...r.lows.slice(1, 5)) < 0.5).length / rs.length).toFixed(0)}% | ${(100 * rs.filter(r => r.dead && r.time < 300).length / rs.length).toFixed(0)}% |`);
  }
}

/// Baralhos fechados: o robô só recebe cartas destes itens, e pega qualquer uma. Separa a força da construção da escolha.
/// --baralhos "c:can+missile+powder;f:flame+barrel"
async function compareDecks(seeds) {
  const decks = arg('baralhos').split(';').map(d => { const [key, ids] = d.split(':'); return { key, deck: ids.split('+') }; });
  const played = await playAll(decks.flatMap(({ key, deck }) => seeds.map(seed => ({ key: key + 'r', seed, seconds: 1080, options: { full: true, threat: Number(arg('ameaca', 1)), deck } }))));
  decks.forEach(({ key, deck }, i) => {
    const rs = played.slice(i * seeds.length, (i + 1) * seeds.length);
    console.log(`${key} ${winRate(rs).toFixed(0).padStart(3)}% ${clock(average(rs, r => Math.min(r.time, 900)))} evo ${average(rs, r => r.evolved.length).toFixed(1)} cadeia ${average(rs, r => r.best).toFixed(0).padStart(4)} | ${deck.join(' ')}`);
  });
}

/// Baralhos sorteados: 4 armas e 6 passivas além das da mão, um por partida. Imprime uma linha por partida, para
/// uma regressão separar o efeito de cada item (--sorteados 200: tantos por personagem).
async function randomDecks() {
  const n = Number(arg('sorteados')), jobs = [];
  for (const key of arg('so', 'c,f,g,h').split(',')) for (let i = 0; i < n; i++) {
    const roll = chance(7919 * i + key.charCodeAt(0)), hand = CHARACTERS[strategies[key].character ?? 'sapador'].items;
    const draw = (list, k) => { const from = [...list], out = []; while (out.length < k) out.push(...from.splice(Math.floor(roll() * from.length), 1)); return out; };
    const passive = id => ITEMS[ITEM_IDS.indexOf(id)].slot === 'passiva';
    const deck = [...hand, ...draw(ITEM_IDS.filter(id => !passive(id) && !hand.includes(id)), 4), ...draw(ITEM_IDS.filter(passive), 6)];
    jobs.push({ key: key + 'r', seed: 9000 + i, seconds: 1080, options: { full: true, threat: Number(arg('ameaca', 1)), deck } });
  }
  const played = await playAll(jobs);
  jobs.forEach((j, i) => { const r = played[i]; console.log(`${j.key[0]} ${r.won ? 1 : 0} ${Math.min(r.time, 900).toFixed(0)} ${r.best} ${j.options.deck.join('+')}`); });
}

const MODES = ['por-ameaca', 'baralhos', 'sorteados', 'montagem', 'variedade', 'maos', 'perigo', 'marco3', 'sozinhas', 'medir-itens', 'cheia'];

async function main() {
  const some = [42, 7, 1234, 99, 2026, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  // com 20 sementes, vários critérios de 5 minutos ficam na margem e mudam de lado por sorte: ali são 100
  const brief = !MODES.some(has), many = [...some, ...Array.from({ length: 80 }, (_, i) => 100 + i)];
  const seeds = arg('sementes') ? arg('sementes').split(',').map(Number) : brief ? many : some;
  const seconds = Number(arg('segundos', 300));
  const only = arg('so', 'a,b,c,d,e,f,g,h,i,j,k').split(',');
  if (has('por-ameaca')) return threatTable(seeds);
  if (has('baralhos')) return compareDecks(seeds);
  if (has('sorteados')) return randomDecks();
  if (has('montagem')) return compareBuilders(seeds);
  if (has('variedade')) return variety(seeds);
  if (has('maos')) return handsMatter(seeds);
  if (has('perigo')) return danger(seeds);
  if (has('marco3')) return fullCriteria(seeds);
  if (has('sozinhas')) return measureAlone(seeds);
  if (has('medir-itens')) return measureItems(seeds);
  if (has('cheia')) {
    const keys = arg('so', 'c,f,g,h').split(',');
    const all = await fullMatches(keys, seeds, { full: arg('itens') !== 'livres' });
    console.log(`Partida inteira, ameaça ${arg('ameaca', 1)}, ${seeds.length} sementes`);
    for (const key of keys) report(key, all[key]);
    return;
  }
  console.log(`Robô de equilíbrio: até ${clock(seconds)} por partida, ${seeds.length} sementes`);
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
    // uma linha por partida só quando são poucas
    if (seeds.length <= 20) for (const [i, seed] of seeds.entries()) {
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
    const part = (rs, f) => 100 * rs.filter(f).length / rs.length, pct = v => `${v.toFixed(0)}%`;
    check(part(all.b, r => r.dead) > 50, `quem só atira com o Lança-mísseis, mesmo com armas automáticas em volta, morre antes dos 5:00 na maioria (${pct(part(all.b, r => r.dead))})`);
    check(part(all.c, r => !r.dead) > 50, `encharcar e detonar sobrevive aos 5:00 na maioria (${pct(part(all.c, r => !r.dead))})`);
    check(mean(all.c, r => r.xp) >= 2 * mean(all.b, r => r.xp), `e junta pelo menos o dobro do XP de quem só atira (${(mean(all.c, r => r.xp) / mean(all.b, r => r.xp)).toFixed(1)} vezes)`);
    const good = FAMILIES.filter(k => all[k]).map(k => all[k]);
    // o começo ensina: um minuto quase sem perder vida, e daí em diante os cercos põem em perigo até quem joga bem
    const calm = good.map(rs => 100 * mean(rs, r => r.lows[0]));
    check(calm.every(v => v >= 85), `o primeiro minuto é calmo para quem prepara: a menor vida nele fica, em média, em 85% ou mais (${calm.map(pct).join(', ')})`);
    const scared = good.map(rs => part(rs, r => Math.min(...r.lows.slice(1, 5)) < 0.5));
    check(scared.every(v => v >= 33) && scared.reduce((x, y) => x + y) / scared.length > 50,
      `entre 1:00 e 5:00, quem prepara fica abaixo de metade da vida em mais da metade das partidas, e em ao menos um terço com cada personagem (${scared.map(pct).join(', ')})`);
    if (all.e) {
      // nos botões ele só atira; no automático o preparador sai sozinho, então aprende por mais tempo, mas não vence assim
      const runs = async (options, seconds) => (await playAll(seeds.map(seed => ({ key: 'e', seed, seconds, options })))).sort((p, q) => p.time - q.time);
      const buttons = (await runs({ buttons: true }, 480))[seeds.length >> 1].time, whole = await runs({}, 1080);
      check(buttons >= 150 && buttons <= 210, `descuidado, nos botões, dura cerca de 3 minutos (metade passa de ${clock(buttons)})`);
      check(part(whole, r => r.time >= 180) >= 90 && part(whole, r => r.won) <= 10,
        `descuidado, no automático, quase sempre passa dos 3:00 e quase nunca vence (${pct(part(whole, r => r.time >= 180))}, ${pct(part(whole, r => r.won))}; metade passa de ${clock(whole[seeds.length >> 1].time)})`);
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
      // as partidas param aos 5:00, então o tempo pode empatar
      check(xp(shoot) < 0.7 * xp(prepare) && time(shoot) <= time(prepare),
        `${strategies[shoot].name} é pior que preparar: ${clock(time(shoot))} contra ${clock(time(prepare))}, ${(100 * xp(shoot) / xp(prepare)).toFixed(0)}% do XP`);
    const big = (keys, f) => keys.flatMap(key => all[key]).filter(r => f(r) >= 400).length;
    // o descuidado fica fora: ele pega a carta do meio, e às vezes ela é o Rastro de óleo, que prepara sozinho
    const prepare = ['c', 'f', 'g', 'h'], shoot = Object.keys(all).filter(key => !['a', 'e', ...prepare].includes(key));
    check(big(prepare, r => r.plain) > 0, `cadeia de 400 ou mais acontece para quem prepara, sem Tambor (${big(prepare, r => r.plain)} de ${prepare.length * seeds.length} partidas)`);
    // desde o arsenal de 30 armas, quem só atira também leva neutras que explodem, e às vezes uma que prepara
    const often = (keys, f) => big(keys, f) / (keys.length * seeds.length);
    check(often(shoot, r => r.plain) < often(prepare, r => r.plain) / 4, `e é pelo menos 4 vezes mais rara para quem só atira (${big(shoot, r => r.plain)} de ${shoot.length * seeds.length})`);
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
    sim.auto = false;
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
      if (spark === 'cryo') { w[H.items + ITEM_IDS.indexOf('can')] = 0; w[H.items + ITEM_IDS.indexOf('cryo')] = 5; w[H.prepItem] = ITEM_IDS.indexOf('cryo'); w[H.prepCd] = 0; }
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

if (!isMainThread) {
  parentPort.on('message', async ({ id, key, seed, seconds, trace, options }) => {
    const { sim, ...r } = await play(strategies[key], seed, seconds, trace, null, options);
    parentPort.postMessage({ id, r });
  });
} else {
  await main();
}
