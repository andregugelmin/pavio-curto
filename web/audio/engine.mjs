// Motor de som: vozes, prioridades, agrupamento de eventos, cadeia, fundo, armas ligadas, música e limitador.
// Funciona igual num AudioContext (jogo) e num OfflineAudioContext (verificação):
// todo instante sai de `now()`, nunca do relógio do contexto direto.
import { EVENTS, LOOPS, chainTick, chainUp, chainReward } from './sounds.mjs';
import { LOW_RATE, bankFor, build, collect, random } from './synth.mjs';
import { createMusic } from './music.mjs';

/// Faixas do multiplicador (GDD, seção 5). Quem manda é `mult`; `from` só serve quando ele não vem.
export const TIERS = [
  { from: 0, mult: 1 }, { from: 10, mult: 1.5 }, { from: 25, mult: 2 },
  { from: 60, mult: 3 }, { from: 150, mult: 4 }, { from: 400, mult: 5 },
];
// Lá menor subindo: A3 C4 E4 A4 C5 E5
const STEPS = [0, 3, 7, 12, 15, 19];
export const tierFreq = tier => 220 * 2 ** (STEPS[tier] / 12);

/// Vozes simultâneas por grupo. Cada grupo só rouba voz dele mesmo, então nem a pior enxurrada de
/// estouros cala a cadeia ou um aviso. A soma é o teto do jogo, fora a música.
export const VOICES = { chain: 12, pops: 6, boom: 7, small: 8, arms: 5, alert: 6, chest: 10, ui: 3 };
/// Volume de cada grupo. As armas ficam por baixo de tudo: são seis atirando o tempo inteiro.
// a música cheia já fica um pouco abaixo dos efeitos
const MUSIC = 0.75;
const LEVELS = { chain: 1.35, pops: 1, boom: 1, small: 0.8, arms: 0.4, alert: 1.1, chest: 1, ui: 1 };
/// Distância mínima entre dois sons quaisquer do grupo, em segundos.
const GROUP_GAP = { arms: 0.035 };

/// Pico máximo na saída, com o volume no máximo: -1 dBFS.
export const CEILING = 0.891;
const KNEE = 0.6;
const CHEST_MUSIC = 0.35;  // a música enquanto o baú sorteia

const CHAIN_MIN = 5;      // menos abates que isso não soa como cadeia
const TIER_GAP = 0.1;     // distância mínima entre dois degraus, para cada um ser ouvido
const TICK_GAP = 0.06;
const STALE = 0.25;       // evento acumulado há mais tempo que isso é esquecido
const HEAR_MAX = 1600;    // além disso o som não toca

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const last = (list, ok) => { let i = list.length - 1; while (i > 0 && !ok(list[i])) i--; return i; };

export const tierOf = (count, mult) => mult === undefined
  ? last(TIERS, t => count >= t.from)
  : last(TIERS, t => mult >= t.mult);

// ---- variantes: cada medida é arredondada para poucos valores, e cada combinação é uma amostra ----
const near = (list, x) => list.reduce((a, b) => Math.abs(Math.log(b / x)) < Math.abs(Math.log(a / x)) ? b : a);
const ROUND = {
  count: x => near([1, 8, 64], x),
  radius: x => near([32, 45, 60, 75, 100, 135, 180, 240], Math.max(1, x)),
  size: x => clamp(Math.round(x), 1, 3),
  strength: x => near([0.3, 0.6, 1], Math.max(0.01, x)),
  duration: x => clamp(Math.round(x * 4) / 4, 0.25, 4),
  seconds: x => clamp(Math.round(x * 4) / 4, 0.5, 12),
  step: x => clamp(Math.round(x), 0, 4),
  rarity: x => clamp(Math.round(x), 0, 3),
};
const TAKES = 3;   // receita com sorteio ganha três versões

// que medidas a receita lê, e se ela sorteia: descoberto rodando a receita uma vez
const traits = new Map();
function traitsOf(name) {
  if (!traits.has(name)) {
    const reads = new Set();
    const { random: dice } = collect(EVENTS[name].make, new Proxy({ count: 1 }, { get(o, k) { reads.add(k); return o[k]; } }), () => 0.5);
    traits.set(name, { reads: [...reads].filter(k => ROUND[k]).sort(), takes: dice ? TAKES : 1 });
  }
  return traits.get(name);
}

/// Abaixa um ganho por um tempo e o devolve. Quem chega no meio nunca encurta quem já estava.
function ducker(param) {
  let until = 0;
  return (to, at, hold, back = 1, tau = 0.12) => {
    until = Math.max(until, at + hold);
    param.cancelScheduledValues(at);
    param.setTargetAtTime(to, at, 0.012);
    param.setTargetAtTime(back, until, tau);
  };
}

/// `now`: relógio usado para agendar. `limiter: false` existe só para medir o que chegaria à saída sem ele.
export function createEngine(ctx, { now = () => ctx.currentTime, limiter = true, seed = 1 } = {}) {
  const gain = (value, to) => { const g = ctx.createGain(); g.gain.value = value; if (to) g.connect(to); return g; };
  const bank = bankFor(ctx.sampleRate), rnd = random(seed);

  // ---- saída: soma → compressor → teto rígido → mudo e volume geral ----
  const master = gain(1, ctx.destination);
  const sum = gain(1);
  if (limiter) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 12;
    comp.attack.value = 0.002; comp.release.value = 0.16;
    // o compressor deixa passar o começo dos ataques; a curva garante o teto. Reta até KNEE, depois dobra.
    const shaper = ctx.createWaveShaper(), n = 4097, curve = new Float32Array(n), range = 4;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) * 2 - 1) * range, a = Math.abs(x), room = CEILING - KNEE;
      curve[i] = a <= KNEE ? x : Math.sign(x) * (KNEE + room * Math.tanh((a - KNEE) / room));
    }
    shaper.curve = curve;
    // o compressor soma um ganho automático de uns 7,6 dB, que o `trim` devolve em parte
    const trim = gain(0.65 / range);
    sum.connect(comp).connect(trim).connect(shaper).connect(master);
  } else sum.connect(master);

  const sfx = gain(1, sum), bedVolume = gain(1, sum), musicVolume = gain(1, sum);
  const world = gain(1, sfx);          // o que a pausa cala
  const duck = gain(1, world);         // o que se abaixa quando a cadeia sobe de faixa
  const under = gain(1, duck);         // o que ainda se abaixa sob explosão, ferimento e aviso
  const musicChest = gain(1, musicVolume), musicPause = gain(MUSIC, musicChest), musicDuck = gain(1, musicPause);
  const parent = { chain: world, pops: duck, boom: duck, small: under, arms: under, alert: sfx, chest: sfx, ui: sfx };
  const buses = Object.fromEntries(Object.keys(VOICES).map(k => [k, gain(LEVELS[k], parent[k])]));
  const dip = ducker(duck.gain), dipUnder = ducker(under.gain), dipMusic = ducker(musicDuck.gain);

  // ---- vozes ----
  const live = Object.fromEntries(Object.keys(VOICES).map(k => [k, []])), lastOf = {};
  const stats = { calls: 0, voices: 0, merged: 0, stolen: 0, dropped: 0, synthesized: 0, peakVoices: 0, steady: 0, tiers: [], ticks: 0 };

  function kill(v, t) {
    v.out.gain.setTargetAtTime(0, t, 0.006);
    for (const s of v.sources) s.stop(t + 0.04);
    v.end = t;
  }

  /// Toca uma receita. `key` nomeia a amostra; enquanto ela não fica pronta, o som é calculado na hora.
  function voice(group, t, key, sound, { level = 1, pan = 0, dist = 0, pri = 1, rate = 1 } = {}) {
    const list = live[group] = live[group].filter(v => v.end > t);
    while (list.length >= VOICES[group]) {
      // sai quem importa menos e, entre iguais, o mais antigo; quem chega valendo menos que todos não entra
      const v = list.reduce((a, b) => b.pri < a.pri ? b : a);
      if (v.pri > pri) { stats.dropped++; return; }
      kill(v, t); list.splice(list.indexOf(v), 1); stats.stolen++;
    }
    const out = gain(level);
    let tail = out;
    if (dist > 400) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = Math.max(900, 14000 * Math.exp(-(dist - 250) / 350));
      tail = tail.connect(f);
    }
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; tail = tail.connect(p); }
    tail.connect(buses[group]);
    const v = { out, pri, end: t, sources: [] }, sample = bank.get(key, sound);
    if (sample) {
      const src = ctx.createBufferSource(); src.buffer = sample; src.playbackRate.value = rate;
      src.connect(out); src.start(t);
      v.sources.push(src); v.end = t + sample.duration / rate;
      src.onended = () => tail.disconnect();
    } else {
      const { layers, seconds } = sound();
      v.sources = build(ctx, layers, bank.noise, out, t, rnd); v.end = t + seconds;
      let left = v.sources.length;
      for (const s of v.sources) s.onended = () => { if (!--left) tail.disconnect(); };
      stats.synthesized++;
    }
    list.push(v);
    stats.voices++;
    let n = 0;
    for (const g in live) for (const x of live[g]) if (x.end > t) n++;
    stats.peakVoices = Math.max(stats.peakVoices, n);
    return v;
  }

  // ---- eventos, com agrupamento ----
  const queue = {};   // por evento: última vez que soou e o que chegou depois disso
  const clear = q => { q.n = q.x = q.y = 0; q.opts = {}; };
  const due = (name, q, t) => {
    const def = EVENTS[name];
    return t - q.last >= (def.gap ?? 0.05) && t - (lastOf[def.group] ?? -1e9) >= (GROUP_GAP[def.group] ?? 0);
  };

  const sampleOf = (name, opts, take) => {
    const { reads } = traitsOf(name), o = {};
    for (const k of reads) if (opts[k] !== undefined) o[k] = ROUND[k](opts[k]);
    o.count ??= 1;
    const key = `${name} ${reads.map(k => o[k] ?? '').join(' ')} ${take}`;
    return [key, () => collect(EVENTS[name].make, o, random(1 + take * 7919))];
  };

  function fire(name, q, t) {
    const def = EVENTS[name], o = { ...q.opts, count: q.n }, dx = q.x / q.n, dy = q.y / q.n;
    q.last = t; clear(q);
    const dist = def.flat ? 0 : Math.hypot(dx, dy);
    if (dist > HEAR_MAX) return;
    if (name === 'lootEnd') cutChest(t);
    const { takes } = traitsOf(name);
    const v = voice(def.group, t, ...sampleOf(name, o, Math.floor(rnd() * takes)), {
      level: (def.level ?? 1) * (o.level ?? 1) / (1 + (dist / 500) ** 2), pan: def.flat ? 0 : clamp(dx / 800, -0.85, 0.85), dist, pri: def.pri,
      // um fio de variação na altura, para tiros seguidos não soarem carimbados
      // `fit`: a amostra tem duração arredondada, e o ritmo acerta a diferença
      rate: def.fit && o.seconds ? clamp(ROUND.seconds(o.seconds) / o.seconds, 0.8, 1.25) : def.flat ? 1 : 0.97 + 0.06 * rnd(),
    });
    if (!v) return;
    lastOf[def.group] = t;
    if (name === 'chest') hushMusic(true, t);
    if (name === 'lootEnd') hushMusic(false, t + 0.9);
    if (def.group === 'alert') {
      const hold = Math.min(1.2, (v.end - t) * 0.6);
      dipUnder(0.4, t, hold); dipMusic(0.45, t, hold, chainBack(), 0.3);
    } else if (def.group === 'boom') dipUnder(0.6, t, 0.12);
  }

  function play(name, { dx = 0, dy = 0, count = 1, ...opts } = {}) {
    const def = EVENTS[name];
    if (!def) { console.warn(`som desconhecido: ${name}`); return false; }
    if (!(count > 0)) return false;
    const t = now(), q = queue[name] ??= { last: -1e9, since: 0, n: 0, x: 0, y: 0, opts: {} };
    stats.calls++;
    if (q.n && t - q.since > STALE) clear(q);
    if (!q.n) q.since = t;
    // junta com o que já esperava: soma a contagem, tira a média do lugar e fica com o maior de cada medida
    q.n += count; q.x += dx * count; q.y += dy * count;
    for (const k in opts) if (opts[k] !== undefined) q.opts[k] = Math.max(q.opts[k] ?? -Infinity, opts[k]);
    if (!due(name, q, t)) { stats.merged++; return true; }
    fire(name, q, t);
    return true;
  }

  // ---- sorteio do baú ----
  let hushed = false;
  function hushMusic(on, at) {
    if (on === hushed) return;
    hushed = on;
    musicChest.gain.cancelScheduledValues(at);
    musicChest.gain.setTargetAtTime(on ? CHEST_MUSIC : 1, at, on ? 0.12 : 0.5);
  }
  /// Cala na hora tudo o que é do sorteio: o resumo chegou, porque acabou ou porque pularam, ou a tela fechou.
  function cutChest(t) {
    for (const v of live.chest) if (v.end > t) kill(v, t);
    live.chest = [];
    for (const name in queue) if (EVENTS[name].group === 'chest' && name !== 'lootEnd') delete queue[name];
  }

  function flush(t) {
    for (const name in queue) {
      const q = queue[name];
      if (!q.n) continue;
      if (t - q.since > STALE) clear(q);
      else if (due(name, q, t)) fire(name, q, t);
    }
  }

  // ---- cadeia ----
  let run = { count: 0, tier: 0, next: 0, tick: 0 };
  // enquanto uma cadeia corre, a música não volta inteira
  const chainBack = () => run.tier > 0 ? 0.6 : 1;
  const chainUpSound = k => [`chainUp ${k}`, () => collect(v => chainUp(v, k, tierFreq(k)))];
  const chainRewardSound = k => [`chainReward ${k}`, () => collect(v => chainReward(v, k))];
  const chainTickSound = (k, part) => [`chainTick ${k} ${part}`, () => collect(v => chainTick(v, part / 2, tierFreq(k)))];

  function chain(count, mult) {
    const t = now();
    if (count < run.count) {
      const at = Math.max(t, run.next), v = run.tier > 0 && voice('chain', at, ...chainRewardSound(run.tier), { pri: 3 });
      // se sobrou outra cadeia menor correndo, ela é adotada sem repetir os degraus
      run = { count, tier: count ? tierOf(count, mult) : 0, next: t, tick: t };
      if (v) dipMusic(0.6, at, (v.end - at) * 0.6, chainBack(), 0.5);
      return;
    }
    if (count === run.count) return;
    const tier = tierOf(count, mult);
    // numa onda grande as faixas passam em menos de 0,2 s; os degraus entram em fila para soar um a um
    for (let k = run.tier + 1; k <= tier; k++) {
      const at = Math.max(t, run.next);
      run.tier = k;
      voice('chain', at, ...chainUpSound(k), { pri: 3 });
      dip(0.4, at, 0.13);
      dipMusic(0.3, at, 0.3, 0.6, 0.25);
      stats.tiers.push({ tier: k, t: at });
      run.next = at + TIER_GAP; run.tick = run.next;
    }
    run.tier = Math.max(run.tier, tier); run.count = count;
    if (count >= CHAIN_MIN && t >= run.next && t - run.tick >= TICK_GAP) {
      const from = TIERS[run.tier].from, to = TIERS[run.tier + 1]?.from ?? 1000;
      voice('chain', t, ...chainTickSound(run.tier, Math.round(2 * clamp((count - from) / (to - from), 0, 1))), { pri: 1 });
      run.tick = t; stats.ticks++;
    }
  }

  // ---- sons contínuos: amostras que emendam, e que param de verdade quando se calam ----
  /// Devolve uma função que acerta o volume; ela liga e desliga a fonte sozinha.
  function steady(key, seconds, graph, bus, r) {
    let src, out, level = 0, off = 0;
    return (to, t, tau) => {
      if (src && !level && t > off) { src.stop(t); out.disconnect(); src = out = undefined; stats.steady--; }
      if (!src) {
        if (!to) return;
        const sample = bank.loop(key, seconds, graph, r);
        if (!sample) return;   // ainda sendo preparada: tenta de novo no próximo quadro
        out = gain(0, bus); src = ctx.createBufferSource(); src.buffer = sample; src.loop = true;
        src.connect(out); src.start(t, rnd() * sample.duration * 0.9);
        level = 0; stats.steady++;
      }
      if (Math.abs(to - level) < 0.002 && (to || !level)) return;
      level = to; off = t + tau * 7;
      out.gain.setTargetAtTime(to, t, tau);
    };
  }

  const osc = (c, type, f, to) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
  const amp = (c, g, to) => { const n = c.createGain(); n.gain.value = g; n.connect(to); return n; };
  const filt = (c, type, f, q, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const hiss = (c, to, rate = 1) => { const s = c.createBufferSource(); s.buffer = bank.noise; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(); };

  const drone = cut => (c, to) => {
    const low = filt(c, 'lowpass', cut, 0.5, amp(c, 0.5, to));
    for (const [f, g] of [[55, 0.5], [55.37, 0.5], [82.6, 0.3], [110.3, 0.25]]) osc(c, 'sawtooth', f, amp(c, g, low));
  };
  // o gemido: ruído em duas faixas que ondulam fora de compasso
  const moan = (c, to) => {
    for (const [f, rate] of [[240, 0.23], [410, 0.31]]) {
      const wave = amp(c, 0.6, to);
      osc(c, 'sine', rate, amp(c, 0.4, wave.gain)); hiss(c, filt(c, 'bandpass', f, 5, wave), 0.7);
    }
  };
  const bed = { low: steady('bed low', 8, drone(120), bedVolume, LOW_RATE), high: steady('bed high', 8, drone(500), bedVolume, LOW_RATE), moan: steady('bed moan', 13, moan, bedVolume) };
  let bedTime = -1e9, paused = false, horde = 0;

  function setBed(t) {
    // escala logarítmica: 20 zumbis já se ouvem, 10.000 é o máximo
    const k = clamp(Math.log(1 + horde / 20) / Math.log(501), 0, 1), g = 0.22 * k * (paused ? 0.35 : 1);
    bed.low(g * (1 - k * k), t, 0.6);
    bed.high(g * k * k, t, 0.6);
    bed.moan(g * 1.6 * k * k, t, 0.6);
  }

  const loopGraph = def => (c, to) => {
    const beat = amp(c, 1 - def.depth / 2, to);
    osc(c, 'sine', def.rate, amp(c, def.depth / 2, beat.gain));
    hiss(c, filt(c, def.type ?? 'bandpass', def.f, def.q, beat));
    if (def.tone) osc(c, def.tone.type, def.tone.f, filt(c, 'lowpass', def.tone.lp, 0.7, amp(c, def.tone.g / def.g, beat)));
  };
  const loops = Object.fromEntries(Object.entries(LOOPS).map(([name, def]) => [name, steady(`loop ${name}`, 4, loopGraph(def), buses.arms)]));
  /// `on`: { saw: 0 a 1, ... }, o quanto cada uma está perto. Várias juntas dividem o volume, para não virar ruído.
  function setLoops(t, on) {
    const share = 2 / Math.sqrt(Math.max(1, Object.keys(on).length));
    for (const name in LOOPS) loops[name]((on[name] ?? 0) * LOOPS[name].g * share, t, 0.08);
  }

  const music = createMusic({ ctx, bank, out: musicDuck, hot: musicPause, seed });

  return {
    ctx, stats, bank, music, output: master, play, chain,
    /// Uma vez por quadro do jogo: solta o que ficou agrupado, acerta o fundo e toca a música.
    /// `music`: { scene, time, boss }, de `musicOf` em web/sound.mjs. Sem ele a música não toca.
    frame(state = {}) {
      const t = now();
      flush(t);
      if (state.chain !== undefined) chain(state.chain, state.mult);
      if (state.horde !== undefined) horde = state.horde;
      if (state.loops) setLoops(t, state.loops);
      if (t - bedTime >= 0.25) { bedTime = t; setBed(t); }
      if (state.music) music.frame(t, { ...state.music, horde, tier: run.tier });
    },
    pause(on) {
      if (on === paused) return;
      const t = now();
      paused = on;
      world.gain.setTargetAtTime(on ? 0 : 1, t, 0.04);
      musicPause.gain.setTargetAtTime(on ? 0.6 * MUSIC : MUSIC, t, 0.25);
      if (!on) { cutChest(t); hushMusic(false, t); }   // o baú fechou, com ou sem resumo
      bedTime = t; setBed(t);
    },
    /// Partida nova: cala tudo o que é do jogo e esquece a cadeia. A música recomeça com outro sorteio.
    reset() {
      const t = now();
      for (const g in live) { live[g].forEach(v => v.end > t && kill(v, t)); live[g] = []; }
      for (const name in queue) delete queue[name];
      run = { count: 0, tier: 0, next: 0, tick: 0 };
      dipMusic(1, t, 0);
      setLoops(t, {});
      hushMusic(false, t);
      horde = 0; this.pause(false);
      music.restart();
    },
    setGains({ master: m, sfx: s, bed: b, music: u = 1 }) {
      const t = now();
      for (const [node, v] of [[master, m], [sfx, s], [bedVolume, b], [musicVolume, u]]) node.gain.setTargetAtTime(v, t, 0.015);
    },
    /// Prepara as amostras mais usadas. Leva um ou dois segundos, fora da linha principal.
    warm() {
      for (let k = 0; k < TIERS.length; k++) {
        if (k) { bank.get(...chainUpSound(k), false); bank.get(...chainRewardSound(k), false); }
        for (let p = 0; p <= 2; p++) bank.get(...chainTickSound(k, p), false);
      }
      for (const [name, s, g, r] of [['bed low', 8, drone(120), LOW_RATE], ['bed high', 8, drone(500), LOW_RATE], ['bed moan', 13, moan]]) bank.loop(name, s, g, r);
      for (const name in LOOPS) bank.loop(`loop ${name}`, 4, loopGraph(LOOPS[name]));
      for (const name in EVENTS) {
        const { reads, takes } = traitsOf(name);
        if (EVENTS[name].warm) { for (const o of EVENTS[name].warm) bank.get(...sampleOf(name, o, 0), false); continue; }
        for (const count of reads.includes('count') ? [1, 8, 64] : [1])
          for (const size of reads.includes('size') ? [1, 2, 3] : [undefined])
            for (const strength of reads.includes('strength') ? [0.3, 0.6, 1] : [undefined])
              for (let take = 0; take < takes; take++) bank.get(...sampleOf(name, { count, size, strength }, take), false);
      }
      music.warm();
      return bank.idle();
    },
  };
}
