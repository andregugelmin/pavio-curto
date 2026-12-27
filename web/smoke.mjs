// Roda a simulação sem navegador: node web/smoke.mjs
// 1. Robô de equilíbrio: joga 3 minutos com cada estratégia, com sementes fixas.
// 2. Horda sem jogador: mede o crescimento da horda e o buffer de zumbis dobrando.
// Opções: --sementes 1,2,3   --segundos 180   --so-robo   --linha (acompanha a primeira semente a cada 15 s)
import { readFileSync } from 'node:fs';

const arg = (name, def) => {
  const i = process.argv.indexOf('--' + name);
  return i < 0 ? def : process.argv[i + 1];
};
const has = name => process.argv.includes('--' + name);
const module = await WebAssembly.compile(readFileSync(new URL('./zumbis.wasm', import.meta.url)));

// posições do cabeçalho e do zumbi, as mesmas de sim.blood
const H = { px: 0, py: 1, hp: 2, kills: 3, spawned: 4, time: 5, nz: 7, canCd: 14, over: 19, xp: 21, best: 24, npud: 25, pending: 28 };
const Z = { state: 7 };
const DT = 1 / 60;

async function newGame(seed) {
  const e = (await WebAssembly.instantiate(module, {})).exports;
  e.__wasm_call_ctors();
  const wl = e.zb_world_len(), ZS = e.zb_zombie_stride(), ncell = e.zb_ncell();
  const wp = e.blood_alloc(wl * 4, 16) >>> 0;
  let cap = 0, zp = 0, gp = 0;
  const game = { ZS, grows: 0, w: null, z: null, worst: 0, total: 0, frames: 0 };
  const views = () => {
    game.w = new Float32Array(e.memory.buffer, wp, wl);
    game.z = new Float32Array(e.memory.buffer, zp, cap * ZS);
  };
  const grow = n => {
    const nzp = e.blood_alloc(n * ZS * 4, 16) >>> 0;
    const ngp = e.blood_alloc((ncell + n) * 4, 16) >>> 0;
    if (zp) {
      new Float32Array(e.memory.buffer, nzp, cap * ZS).set(new Float32Array(e.memory.buffer, zp, cap * ZS));
      e.blood_free(zp, cap * ZS * 4);
      e.blood_free(gp, (ncell + cap) * 4);
      game.grows++;
    }
    zp = nzp; gp = ngp; cap = n;
    views();
  };
  grow(4096);
  e.zb_init(wp, wl, seed);
  views();
  game.capacity = () => cap;
  game.step = (ax, ay, mx, my, fire, can) => {
    if (cap - game.w[H.nz] < 1024) grow(cap * 2);
    const a = performance.now();
    e.zb_tick(wp, wl, zp, cap * ZS, gp, ncell + cap, ax, ay, mx, my, fire ? 1 : 0, can ? 1 : 0, DT);
    const ms = performance.now() - a;
    game.worst = Math.max(game.worst, ms); game.total += ms; game.frames++;
    if (game.w.buffer !== e.memory.buffer) views();
  };
  return game;
}

// ---- percepção e movimento, iguais para todos os robôs ----

const W = 1600, HH = 900, B = 50, BW = W / B, BH = HH / B;

/// O que o robô enxerga: zumbi mais próximo e quantos há por quadrado de 50, no total e encharcados.
function look(game) {
  const { w, z, ZS } = game;
  const all = new Float32Array(BW * BH), oil = new Float32Array(BW * BH);
  const px = w[H.px], py = w[H.py];
  let near = null, nd = Infinity, oiled = 0;
  for (let i = 0, n = w[H.nz]; i < n; i++) {
    const x = z[i * ZS], y = z[i * ZS + 1];
    if (x < 0 || y < 0 || x >= W || y >= HH) continue;
    const c = (y / B | 0) * BW + (x / B | 0);
    all[c]++;
    if (z[i * ZS + Z.state] === 1) { oil[c]++; oiled++; }
    const d = Math.hypot(x - px, y - py);
    if (d < nd) { nd = d; near = { x, y, d }; }
  }
  return { px, py, all, oil, oiled, near };
}

/// Quadrado mais cheio, contando os vizinhos.
function densest(map, px, py, min, max) {
  let best = null;
  for (let cy = 0; cy < BH; cy++) for (let cx = 0; cx < BW; cx++) {
    let n = 0, sx = 0, sy = 0;
    for (let y = Math.max(0, cy - 1); y <= Math.min(BH - 1, cy + 1); y++)
      for (let x = Math.max(0, cx - 1); x <= Math.min(BW - 1, cx + 1); x++) {
        const v = map[y * BW + x];
        n += v; sx += v * (x + 0.5) * B; sy += v * (y + 0.5) * B;
      }
    if (!n || (best && n <= best.n)) continue;
    const x = sx / n, y = sy / n, d = Math.hypot(x - px, y - py);
    if (d >= min && d <= max) best = { x, y, n, d };
  }
  return best;
}

/// Escolhe, entre 16 direções, a que passa por menos zumbis; `bias` puxa para a volta pela arena.
function flee(s, bias) {
  let best = [0, 0], cost = Infinity;
  for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, dx = Math.cos(a), dy = Math.sin(a);
    let c = bias ? -(dx * bias.x + dy * bias.y) * bias.k : 0;
    for (const r of [35, 75, 130, 200, 280]) {
      const x = s.px + dx * r, y = s.py + dy * r;
      if (x < 25 || y < 25 || x > W - 25 || y > HH - 25) { c += 500 / r; continue; }
      const cx = x / B | 0, cy = y / B | 0;
      for (let yy = Math.max(0, cy - 1); yy <= Math.min(BH - 1, cy + 1); yy++)
        for (let xx = Math.max(0, cx - 1); xx <= Math.min(BW - 1, cx + 1); xx++)
          c += s.all[yy * BW + xx] * (xx === cx && yy === cy ? 3 : 1) * 30 / r;
    }
    if (c < cost) { cost = c; best = [dx, dy]; }
  }
  return best;
}

/// Volta pela arena: é andando em círculo que a horda se junta atrás do jogador.
function lap(s) {
  const a = Math.atan2((s.py - HH / 2) / 270, (s.px - W / 2) / 520) + 0.5;
  const tx = W / 2 + Math.cos(a) * 520, ty = HH / 2 + Math.sin(a) * 270;
  const d = Math.hypot(tx - s.px, ty - s.py) || 1;
  return { x: (tx - s.px) / d, y: (ty - s.py) / d, k: 6 };
}

// ---- estratégias: recebem o que o robô vê e devolvem movimento, mira e botões ----

const strategies = {
  'a) só mísseis no mais próximo': () => s => {
    const t = s.near;
    return { move: flee(s), aim: t ?? { x: s.px, y: s.py - 1 }, fire: !!t, can: false };
  },
  'b) preparar e detonar': () => {
    let last = 0, thrown = -99, firing = 0;
    return (s, w) => {
      const now = w[H.time], move = flee(s, lap(s));
      const oil = densest(s.oil, s.px, s.py, 0, 700);
      // segura o dedo enquanto a horda encharca. Solta quando juntou bastante, quando a horda
      // está em cima, ou quando o óleo está para secar; para assim que a reação pega
      const enough = oil && now - thrown > 1 && (oil.n >= 15 + 0.5 * now || now - last > 8 || (s.near && s.near.d < 60 && oil.n >= 10));
      if (!firing && enough) firing = now;
      if (firing && (!oil || w[H.pending] > 0 || now - firing > 2)) { firing = 0; last = now; }
      if (firing) return { move, aim: oil, fire: true, can: false };
      const crowd = densest(s.all, s.px, s.py, 120, 600);
      const can = !!crowd && w[H.canCd] <= 0;
      if (can) thrown = now;
      // mira um pouco à frente do aglomerado, que está vindo na direção do jogador
      const lead = crowd ? Math.min(40 / crowd.d, 0.5) : 0;
      const aim = crowd ? { x: crowd.x + (s.px - crowd.x) * lead, y: crowd.y + (s.py - crowd.y) * lead } : { x: s.px, y: s.py - 1 };
      return { move, aim, fire: false, can };
    };
  },
  // controle: mesma movimentação e mesma mira em aglomerado de (b), mas sem óleo. Separa o ganho
  // de mirar bem do ganho de preparar.
  'c) controle: mísseis no aglomerado, sem óleo': () => s => {
    const t = densest(s.all, s.px, s.py, 0, 700);
    return { move: flee(s, lap(s)), aim: t ?? { x: s.px, y: s.py - 1 }, fire: !!t, can: false };
  },
};

async function play(make, seed, seconds, trace) {
  const game = await newGame(seed), think = make();
  let act, lost = 0, low = 100;
  for (let i = 0; i < seconds * 60 && !game.w[H.over]; i++) {
    // o robô decide 10 vezes por segundo, perto do tempo de reação de uma pessoa
    if (i % 6 === 0) act = think(look(game), game.w);
    const hp = game.w[H.hp];
    game.step(act.move[0], act.move[1], act.aim.x, act.aim.y, act.fire, act.can);
    lost += Math.max(0, hp - game.w[H.hp]);
    low = Math.min(low, game.w[H.hp]);
    if (trace && (i + 1) % 900 === 0) {
      const w = game.w;
      console.log(`    ${(i + 1) / 60}s: ${w[H.nz]} vivos, ${w[H.kills]} abates, XP ${w[H.xp]}, maior cadeia ${w[H.best]}, vida ${w[H.hp].toFixed(0)}`);
    }
  }
  const w = game.w;
  return { xpm: w[H.xp] / (w[H.time] / 60), kills: w[H.kills], best: w[H.best], hp: w[H.hp], low, lost,
    dead: !!w[H.over], time: w[H.time], worst: game.worst, mean: game.total / game.frames };
}

const seeds = arg('sementes', '42,7,1234,99,2026').split(',').map(Number);
const seconds = Number(arg('segundos', 180));
console.log(`Robô de equilíbrio: ${seconds} s por partida, sementes ${seeds.join(', ')}`);
const avg = {};
for (const [name, make] of Object.entries(strategies)) {
  console.log(name);
  const rs = [];
  for (const seed of seeds) {
    const r = await play(make, seed, seconds, has('linha') && seed === seeds[0]);
    rs.push(r);
    console.log(`  semente ${String(seed).padEnd(5)} XP/min ${r.xpm.toFixed(0).padStart(5)} | abates ${String(r.kills).padStart(5)} | maior cadeia ${String(r.best).padStart(4)} | vida final ${r.hp.toFixed(0).padStart(3)} (mínima ${r.low.toFixed(0)}, perdeu ${r.lost.toFixed(0)}) | ${r.dead ? `morreu aos ${r.time.toFixed(0)} s` : 'sobreviveu'} | ${r.mean.toFixed(2)} ms/quadro, pior ${r.worst.toFixed(1)}`);
  }
  const m = f => rs.reduce((t, r) => t + f(r), 0) / rs.length;
  avg[name[0]] = { xpm: m(r => r.xpm), dead: rs.filter(r => r.dead).length };
  console.log(`  média: XP/min ${m(r => r.xpm).toFixed(0)}, abates ${m(r => r.kills).toFixed(0)}, maior cadeia ${m(r => r.best).toFixed(0)}, vida final ${m(r => r.hp).toFixed(0)}, mortes ${avg[name[0]].dead}/${rs.length}`);
}
console.log(`(b) rende ${(avg.b.xpm / avg.a.xpm).toFixed(2)}x o XP/min de (a) e ${(avg.b.xpm / avg.c.xpm).toFixed(2)}x o de (c); mortes: a ${avg.a.dead}, b ${avg.b.dead}, c ${avg.c.dead}`);

if (!has('so-robo')) {
  const game = await newGame(42);
  const frames = 60 * 300;
  console.log('Horda sem jogador, 5 minutos');
  for (let i = 0; i < frames; i++) {
    game.step(0, 0, 800, 450, 0, 0);
    if ((i + 1) % 3600 === 0) console.log(`  ${(i + 1) / 60}s: ${game.w[H.nz]} zumbis vivos, ${game.w[H.spawned]} nascidos, capacidade ${game.capacity()}`);
  }
  console.log(`  media ${(game.total / frames).toFixed(3)} ms/quadro, pior ${game.worst.toFixed(2)} ms, buffer dobrou ${game.grows}x, fim de jogo ${game.w[H.over]}`);
}
