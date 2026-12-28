// Motor de som: vozes, grupos, agrupamento de eventos, cadeia, fundo e limitador.
// Funciona igual num AudioContext (jogo) e num OfflineAudioContext (verificação):
// todo instante sai de `now()`, nunca do relógio do contexto direto.
import { EVENTS, LOOPS, chainTick, chainUp, chainReward } from './sounds.mjs';

/// Faixas do multiplicador (GDD, seção 5). Quem manda é `mult`; `from` só serve quando ele não vem.
export const TIERS = [
  { from: 0, mult: 1 }, { from: 10, mult: 1.5 }, { from: 25, mult: 2 },
  { from: 60, mult: 3 }, { from: 150, mult: 4 }, { from: 400, mult: 5 },
];
// Lá menor subindo: A3 C4 E4 A4 C5 E5
const STEPS = [0, 3, 7, 12, 15, 19];
export const tierFreq = tier => 220 * 2 ** (STEPS[tier] / 12);

/// Vozes simultâneas por grupo. Cada grupo só rouba voz dele mesmo, então nem
/// a pior enxurrada de estouros cala a cadeia ou um aviso. A soma é o teto do jogo.
export const VOICES = { chain: 12, pops: 6, boom: 8, small: 10, arms: 6, alert: 6, ui: 4 };

/// Pico máximo na saída, com o volume no máximo: -1 dBFS.
export const CEILING = 0.891;
const KNEE = 0.6;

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

/// `now`: relógio usado para agendar. `limiter: false` existe só para medir o que chegaria à saída sem ele.
export function createEngine(ctx, { now = () => ctx.currentTime, limiter = true } = {}) {
  const gain = (value, to) => { const g = ctx.createGain(); g.gain.value = value; if (to) g.connect(to); return g; };

  // sorteio próprio com semente fixa: a verificação dá sempre os mesmos números
  let seed = 1;
  const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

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

  const sfx = gain(1, sum), bedVolume = gain(1, sum);
  const world = gain(1, sfx);          // o que a pausa cala
  const duck = gain(1, world);         // o que se abaixa quando a cadeia sobe de faixa
  const buses = {
    chain: gain(1, world), pops: gain(1, duck), boom: gain(1, duck), small: gain(1, duck), arms: gain(0.55, duck),
    alert: gain(1, sfx), ui: gain(1, sfx),
  };

  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = noiseBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }

  // ---- vozes ----
  const live = Object.fromEntries(Object.keys(VOICES).map(k => [k, []]));
  const stats = { calls: 0, voices: 0, merged: 0, stolen: 0, peakVoices: 0, tiers: [], ticks: 0 };

  function kill(v, t) {
    v.out.gain.setTargetAtTime(0, t, 0.006);
    for (const s of v.sources) s.stop(t + 0.04);
    v.end = t;
  }

  /// Uma voz é um som completo, com quantos osciladores e ruídos precisar.
  function voice(group, t, { level = 1, pan = 0, dist = 0 } = {}) {
    const list = live[group] = live[group].filter(v => v.end > t);
    while (list.length >= VOICES[group]) { kill(list.shift(), t); stats.stolen++; }
    const out = gain(level);
    let tail = out;
    if (dist > 250) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = Math.max(900, 14000 * Math.exp(-(dist - 250) / 350));
      tail = tail.connect(f);
    }
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; tail = tail.connect(p); }
    tail.connect(buses[group]);
    const v = { out, t, end: t, sources: [], rnd };

    const shape = (src, node, { at = 0, a = 0.003, hold = 0, d = 0.1, g = 0.3, am }) => {
      const s = t + at, end = s + a + hold + d, env = gain(0, out), p = env.gain;
      p.setValueAtTime(0, s);
      p.linearRampToValueAtTime(g, s + a);
      if (hold) p.setValueAtTime(g, s + a + hold);
      p.exponentialRampToValueAtTime(g * 0.001, end);
      if (am) {   // tremor de volume: { rate, depth }
        const trem = gain(1 - am.depth / 2, env), depth = gain(am.depth / 2, trem.gain), lfo = ctx.createOscillator();
        lfo.frequency.value = am.rate; lfo.connect(depth); lfo.start(s); lfo.stop(end); v.sources.push(lfo);
        node.connect(trem);
      } else node.connect(env);
      if (src.buffer) src.start(s, rnd() * 1.9); else src.start(s);   // cada ruído começa num ponto
      src.stop(end + 0.01);
      v.sources.push(src);
      if (end > v.end) { v.end = end; v.longest = src; }
      return s;
    };
    const filter = (src, type, f, q) => {
      const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; src.connect(b); return b;
    };
    const glide = (param, from, to, s, time) => {
      param.setValueAtTime(from, s);
      if (to) param.exponentialRampToValueAtTime(to, s + time);
    };
    /// Oscilador: f → to em `sweep` segundos; `lp` põe um passa-baixas; `vib` é { rate, depth em Hz }.
    v.osc = o => {
      const src = ctx.createOscillator(); src.type = o.type ?? 'sine';
      const s = shape(src, o.lp ? filter(src, 'lowpass', o.lp, 0.7) : src, o);
      glide(src.frequency, o.f, o.to, s, o.sweep ?? (o.hold ?? 0) + (o.d ?? 0.1));
      if (o.vib) {
        const lfo = ctx.createOscillator(); lfo.frequency.value = o.vib.rate;
        lfo.connect(gain(o.vib.depth, src.frequency)); lfo.start(s); lfo.stop(v.end + 0.01); v.sources.push(lfo);
      }
      return v;
    };
    /// Ruído filtrado: o filtro anda de f → to.
    v.noise = o => {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer; src.loop = true;
      const b = filter(src, o.type ?? 'bandpass', o.f, o.q ?? 0.7);
      const s = shape(src, b, o);
      glide(b.frequency, o.f, o.to, s, o.sweep ?? (o.hold ?? 0) + (o.d ?? 0.1));
      return v;
    };
    v.done = () => {
      if (v.longest) v.longest.onended = () => tail.disconnect();
      live[group].push(v);
      stats.voices++;
      const n = Object.values(live).reduce((sum, l) => sum + l.filter(x => x.end > t).length, 0);
      stats.peakVoices = Math.max(stats.peakVoices, n);
    };
    return v;
  }

  // ---- eventos, com agrupamento ----
  const queue = {};   // por evento: última vez que soou e o que chegou depois disso

  function fire(name, q, t) {
    const def = EVENTS[name], o = { ...q.opts, count: q.n };
    const dx = q.x / q.n, dy = q.y / q.n;
    q.last = t; q.n = q.x = q.y = 0; q.opts = {};
    const dist = def.flat ? 0 : Math.hypot(dx, dy);
    if (dist > HEAR_MAX) return;
    const v = voice(def.group, t, {
      level: (def.level ?? 1) * (o.level ?? 1) / (1 + (dist / 500) ** 2), pan: def.flat ? 0 : clamp(dx / 800, -0.85, 0.85), dist,
    });
    def.make(v, o);
    v.done();
  }

  function play(name, { dx = 0, dy = 0, count = 1, ...opts } = {}) {
    const def = EVENTS[name];
    if (!def) { console.warn(`som desconhecido: ${name}`); return false; }
    if (!(count > 0)) return false;
    const t = now(), q = queue[name] ??= { last: -1e9, since: 0, n: 0, x: 0, y: 0, opts: {} };
    stats.calls++;
    if (q.n && t - q.since > STALE) { q.n = q.x = q.y = 0; q.opts = {}; }
    if (!q.n) q.since = t;
    // junta com o que já esperava: soma a contagem, tira a média do lugar e fica com o maior de cada medida
    q.n += count; q.x += dx * count; q.y += dy * count;
    for (const k in opts) if (opts[k] !== undefined) q.opts[k] = Math.max(q.opts[k] ?? -Infinity, opts[k]);
    if (t - q.last < (def.gap ?? 0.05)) { stats.merged++; return true; }
    fire(name, q, t);
    return true;
  }

  function flush(t) {
    for (const name in queue) {
      const q = queue[name];
      if (!q.n) continue;
      if (t - q.since > STALE) { q.n = q.x = q.y = 0; q.opts = {}; }
      else if (t - q.last >= (EVENTS[name].gap ?? 0.05)) fire(name, q, t);
    }
  }

  // ---- cadeia ----
  let run = { count: 0, tier: 0, next: 0, tick: 0 };

  function chain(count, mult) {
    const t = now();
    if (count < run.count) {
      const v = run.tier > 0 && voice('chain', Math.max(t, run.next));
      if (v) { chainReward(v, run.tier); v.done(); }
      // se sobrou outra cadeia menor correndo, ela é adotada sem repetir os degraus
      run = { count, tier: count ? tierOf(count, mult) : 0, next: t, tick: t };
      return;
    }
    if (count === run.count) return;
    const tier = tierOf(count, mult);
    // numa onda grande as faixas passam em menos de 0,2 s; os degraus entram em fila para soar um a um
    for (let k = run.tier + 1; k <= tier; k++) {
      const at = Math.max(t, run.next), v = voice('chain', at);
      chainUp(v, k, tierFreq(k)); v.done();
      duck.gain.cancelScheduledValues(at);
      duck.gain.setTargetAtTime(0.4, at, 0.01);
      duck.gain.setTargetAtTime(1, at + 0.13, 0.12);
      stats.tiers.push({ tier: k, t: at });
      run.next = at + TIER_GAP; run.tick = run.next;
    }
    run.tier = Math.max(run.tier, tier); run.count = count;
    if (count >= CHAIN_MIN && t >= run.next && t - run.tick >= TICK_GAP) {
      const from = TIERS[run.tier].from, to = TIERS[run.tier + 1]?.from ?? 1000;
      const v = voice('chain', t);
      chainTick(v, clamp((count - from) / (to - from), 0, 1), tierFreq(run.tier)); v.done();
      run.tick = t; stats.ticks++;
    }
  }

  // ---- fundo da horda ----
  let bed, bedTime = -1e9, paused = false;

  function makeBed(t) {
    const out = gain(0, bedVolume);
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 120; low.Q.value = 0.5;
    const drone = gain(0.5, out); low.connect(drone);
    for (const [f, g] of [[55, 0.5], [55.37, 0.5], [82.6, 0.3], [110.3, 0.25]]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(gain(g, low)); o.start(t);
    }
    // o gemido: ruído em duas faixas que ondulam fora de compasso
    const moan = gain(0, out);
    for (const [f, rate] of [[240, 0.23], [410, 0.31]]) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer; src.loop = true; src.playbackRate.value = 0.7;
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 5;
      const wave = gain(0.6, moan), lfo = ctx.createOscillator(); lfo.frequency.value = rate;
      lfo.connect(gain(0.4, wave.gain)); src.connect(b).connect(wave); src.start(t); lfo.start(t);
    }
    return { out, low, moan };
  }

  function setBed(t, horde) {
    // escala logarítmica: 20 zumbis já se ouvem, 10.000 é o máximo
    const k = clamp(Math.log(1 + horde / 20) / Math.log(501), 0, 1);
    bed ??= makeBed(t);
    bed.out.gain.setTargetAtTime(0.3 * k * (paused ? 0.35 : 1), t, 0.6);
    bed.low.frequency.setTargetAtTime(110 + 420 * k * k, t, 0.6);
    bed.moan.gain.setTargetAtTime(1.6 * k * k, t, 0.6);
  }

  // ---- armas que ficam ligadas ----
  const loops = {};

  function makeLoop(name, t) {
    const def = LOOPS[name], out = gain(0, buses.arms), beat = gain(1 - def.depth / 2, out);
    const lfo = ctx.createOscillator(); lfo.frequency.value = def.rate; lfo.connect(gain(def.depth / 2, beat.gain)); lfo.start(t);
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = def.type ?? 'bandpass'; f.frequency.value = def.f; f.Q.value = def.q; src.connect(f).connect(beat); src.start(t, rnd());
    if (def.tone) { const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(); o.type = def.tone.type; o.frequency.value = def.tone.f; lp.type = 'lowpass'; lp.frequency.value = def.tone.lp; o.connect(lp).connect(gain(def.tone.g / def.g, beat)); o.start(t); }
    return { out, level: 0 };
  }
  /// `on`: { serra: 0 a 1, ... }, o quanto cada uma está perto. Várias juntas dividem o volume, para não virar ruído.
  function setLoops(t, on) {
    const n = Object.keys(on).length, share = 1 / Math.sqrt(Math.max(1, n));
    for (const name in LOOPS) {
      const level = (on[name] ?? 0) * LOOPS[name].g * share;
      if (!loops[name] && !level) continue;
      const l = loops[name] ??= makeLoop(name, t);
      if (Math.abs(l.level - level) < 0.002 && (level || !l.level)) continue;
      l.level = level; l.out.gain.setTargetAtTime(level * 2, t, 0.08);
    }
  }

  // ---- por quadro e estado geral ----
  let horde = 0;

  return {
    ctx, stats, output: master, play, chain,
    /// Uma vez por quadro do jogo: solta o que ficou agrupado e acerta o fundo.
    frame(state = {}) {
      const t = now();
      flush(t);
      if (state.chain !== undefined) chain(state.chain, state.mult);
      if (state.horde !== undefined) horde = state.horde;
      if (state.loops) setLoops(t, state.loops);
      if (t - bedTime >= 0.25) { bedTime = t; setBed(t, horde); }
    },
    pause(on) {
      if (on === paused) return;
      const t = now();
      paused = on;
      world.gain.setTargetAtTime(on ? 0 : 1, t, 0.04);
      bedTime = t; setBed(t, horde);
    },
    /// Partida nova: cala tudo o que é do jogo e esquece a cadeia.
    reset() {
      const t = now();
      for (const g in live) { live[g].forEach(v => v.end > t && kill(v, t)); live[g] = []; }
      for (const name in queue) delete queue[name];
      run = { count: 0, tier: 0, next: 0, tick: 0 };
      setLoops(t, {});
      horde = 0; this.pause(false);
    },
    setGains({ master: m, sfx: s, bed: b }) {
      const t = now();
      master.gain.setTargetAtTime(m, t, 0.015);
      sfx.gain.setTargetAtTime(s, t, 0.015);
      bedVolume.gain.setTargetAtTime(b, t, 0.015);
    },
  };
}
