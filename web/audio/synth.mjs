// Síntese e banco de amostras. Uma receita vira uma lista de camadas (dados); as camadas viram nós.
// Calcular osciladores e filtros a cada estouro é o que pesava no jogo. Por isso o banco renderiza cada som
// uma vez, em segundo plano, e depois só repete a amostra. Nada vem de arquivo.

/// Sorteio com semente. `hash` tira a semente de um nome, para a amostra não depender da ordem em que foi feita.
export function random(seed) {
  let s = seed % 2147483647 || 1;
  return () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
}
export function hash(text) {
  let h = 7;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) >>> 0;
  return h;
}

/// Roda a receita sem som: devolve as camadas, a duração e se ela usa sorteio.
export function collect(make, opts, rnd) {
  const layers = [];
  let random = false, seconds = 0;
  const add = kind => o => { layers.push({ kind, ...o }); seconds = Math.max(seconds, (o.at ?? 0) + (o.a ?? 0.003) + (o.hold ?? 0) + (o.d ?? 0.1) + 0.012); };
  make({ osc: add('osc'), noise: add('noise'), rnd() { random = true; return rnd(); } }, opts);
  return { layers, seconds, random };
}

const node = (ctx, type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
const gainOf = (ctx, value, to) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };

/// Liga as camadas em `out`, a partir do instante `t`. Devolve as fontes, para quem quiser calá-las antes.
export function build(ctx, layers, noise, out, t, rnd) {
  const sources = [];
  for (const l of layers) {
    const { at = 0, a = 0.003, hold = 0, d = 0.1, g = 0.3, am, vib } = l;
    const s = t + at, end = s + a + hold + d, env = gainOf(ctx, 0, out), p = env.gain;
    p.setValueAtTime(0, s);
    p.linearRampToValueAtTime(g, s + a);
    if (hold) p.setValueAtTime(g, s + a + hold);
    p.exponentialRampToValueAtTime(g * 0.001, end);
    const lfo = (rate, param, depth) => {
      const o = ctx.createOscillator(); o.frequency.value = rate; o.connect(gainOf(ctx, depth, param)); o.start(s); o.stop(end); sources.push(o);
    };
    let to = env, src, sweep;
    if (am) { to = gainOf(ctx, 1 - am.depth / 2, env); lfo(am.rate, to.gain, am.depth / 2); }   // tremor de volume
    if (l.kind === 'osc') {
      src = ctx.createOscillator(); src.type = l.type ?? 'sine';
      if (l.lp) { const f = node(ctx, 'lowpass', l.lp, 0.7); f.connect(to); to = f; }
      src.connect(to); sweep = src.frequency;
      if (vib) lfo(vib.rate, src.frequency, vib.depth);
      src.start(s);
    } else {
      src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      const f = node(ctx, l.type ?? 'bandpass', l.f, l.q ?? 0.7); f.connect(to); src.connect(f); sweep = f.frequency;
      src.start(s, rnd() * 1.9);   // cada ruído começa num ponto
    }
    sweep.setValueAtTime(l.f, s);
    if (l.to) sweep.exponentialRampToValueAtTime(l.to, s + (l.sweep ?? hold + d));
    src.stop(end + 0.01);
    sources.push(src);
  }
  return sources;
}

/// Ritmo das amostras graves, cortadas bem abaixo de 2 kHz: um terço da memória.
export const LOW_RATE = 16000;

const AT_ONCE = 4, banks = new Map();

/// O banco de um ritmo de amostragem. É um só por página: a verificação e o jogo repartem as mesmas amostras.
export function bankFor(rate) {
  if (banks.has(rate)) return banks.get(rate);
  const ready = new Map(), waiting = [], asked = new Set(), stats = { samples: 0, bytes: 0, failed: 0 };
  let busy = 0, idle = [];

  const noise = new AudioBuffer({ numberOfChannels: 1, length: rate * 2, sampleRate: rate });
  { const d = noise.getChannelData(0), rnd = random(1); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }

  function pump() {
    while (busy < AT_ONCE && waiting.length) {
      const { key, work } = waiting.shift();
      busy++;
      work().then(b => { ready.set(key, b); stats.samples++; stats.bytes += b.length * 4; }, e => { stats.failed++; console.warn(`som não preparado: ${key}`, e); })
        .finally(() => { busy--; pump(); });
    }
    if (!busy && !waiting.length) { idle.forEach(f => f()); idle = []; }
  }
  const ask = (key, work, first) => {
    if (asked.has(key)) return;
    asked.add(key); waiting[first ? 'unshift' : 'push']({ key, work });
    // fora da pilha de quem pediu: durante um quadro do jogo só se anota o pedido
    queueMicrotask(pump);
  };
  const offline = (seconds, r) => new OfflineAudioContext(1, Math.max(1, Math.ceil(seconds * r)), r);

  const bank = {
    noise, stats,
    /// A amostra pronta, ou undefined; nesse caso ela é pedida. `sound`: função que devolve { layers, seconds }.
    /// `r`: ritmo da amostra. Som grave cabe num ritmo menor e ocupa menos memória.
    get(key, sound, first = true, r = rate) {
      const b = ready.get(key);
      if (!b) ask(key, () => {
        const { layers, seconds } = sound(), ctx = offline(seconds, r);
        build(ctx, layers, noise, ctx.destination, 0, random(hash(key)));
        return ctx.startRendering();
      }, first);
      return b;
    },
    /// Som contínuo que emenda: `graph(ctx, saída)` monta os nós, e o fim é fundido com o começo.
    loop(key, seconds, graph, r = rate) {
      const b = ready.get(key);
      if (!b) ask(key, async () => {
        const blend = 0.4, ctx = offline(seconds + blend, r);
        graph(ctx, ctx.destination);
        const x = (await ctx.startRendering()).getChannelData(0), n = Math.ceil(seconds * r), m = Math.floor(blend * r);
        const out = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: r }), y = out.getChannelData(0);
        y.set(x.subarray(0, n));
        for (let i = 0; i < m && n + i < x.length; i++) { const k = i / m * Math.PI / 2; y[i] = x[i] * Math.sin(k) + x[n + i] * Math.cos(k); }
        return out;
      }, true);
      return b;
    },
    /// Espera tudo o que foi pedido ficar pronto.
    idle: () => busy || waiting.length || asked.size > ready.size + stats.failed ? new Promise(f => { idle.push(f); queueMicrotask(pump); }) : Promise.resolve(),
    has: key => ready.has(key),
  };
  banks.set(rate, bank);
  return bank;
}
