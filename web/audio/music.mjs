// Toca o que tune.mjs compõe: agenda um pouco à frente do relógio, abre e fecha camadas aos poucos e troca de
// tema por fusão, na batida. Cada nota é uma amostra do banco; nada aqui calcula timbre durante o jogo.
import { THEMES, INSTRUMENTS, midi } from './tune.mjs';
import { LOW_RATE, build, collect, random } from './synth.mjs';

const AHEAD = 0.35;       // quanto se agenda à frente: cobre um engasgo de quadro
const QUICK = 0.06;       // a camada da cadeia responde na hora
const HEAR = 0.02;        // camada mais baixa que isso nem é agendada
const FADE = 0.45;        // constante da fusão entre temas

/// `out`: saída da música, que a cadeia abaixa. `hot`: a da camada da cadeia, que não se abaixa com ela.
export function createMusic({ ctx, bank, out, hot, seed: first = 1 }) {
  const stats = { notes: 0, late: 0, changes: [], peakNotes: 0 };
  const dice = random(first);
  let deck = null, old = [], ends = [];

  const gain = (value, to) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
  const barSteps = theme => theme.beats ?? 16;

  function start(scene, t) {
    const theme = THEMES[scene], step = 60 / theme.bpm / 4;
    // o tema novo entra na batida do antigo
    const beat = deck ? deck.step * 4 : 0, next = deck ? deck.t0 + Math.ceil((t + 0.05 - deck.t0) / beat) * beat : t + 0.05;
    const t0 = Math.max(next, t + 0.05) + (theme.wait ?? 0), cut = Math.max(t, next - 0.02);
    if (deck) {
      for (const g of [deck.cold, deck.warm]) g.gain.setTargetAtTime(0, cut, FADE);
      deck.dies = cut + FADE * 7; deck.stop = next; old.push(deck);
    }
    const cold = gain(1, out), warm = gain(1, hot);
    if (deck && !theme.wait) for (const g of [cold, warm]) { g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(1, t0 - 0.02, 0.12); }
    deck = { scene, theme, step, t0, seed: Math.floor(dice() * 1e9), layers: {}, cold, warm, bars: new Map() };
    stats.changes.push({ scene, t: t0 });
  }

  function sampleOf(note, step) {
    const ins = INSTRUMENTS[note.i], f = ins.tuned ? midi(note.n) : 0;
    // o passo do tema entra no nome: a mesma nota dura mais num tema lento
    const s = ins.held ? Math.round(note.d * step * 20) / 20 : 0;
    return [`music ${note.i} ${ins.tuned ? `${note.n} ${s}` : ''}`, () => collect(ins.make, { f, s }, random(5)), ins.low ? LOW_RATE : undefined];
  }

  function sound(note, at, to, step) {
    const [key, make, r] = sampleOf(note, step), g = gain(INSTRUMENTS[note.i].g * note.v, to), sample = bank.get(key, make, true, r);
    if (sample) {
      const src = ctx.createBufferSource(); src.buffer = sample; src.connect(g); src.start(at);
      src.onended = () => g.disconnect(); ends.push(at + sample.duration);
    } else {
      const { layers, seconds } = make(), sources = build(ctx, layers, bank.noise, g, at, random(5));
      let left = sources.length;
      for (const s of sources) s.onended = () => { if (!--left) g.disconnect(); };
      ends.push(at + seconds);
    }
    stats.notes++;
  }

  function barOf(d, n, state) {
    if (!d.bars.has(n)) {
      // as notas de um compasso ficam decididas quando ele começa a ser agendado
      d.bars.set(n, d.theme.bar(n, state, d.seed));
      d.bars.delete(n - 3);
    }
    return d.bars.get(n);
  }

  function advance(d, t, state, stop = Infinity) {
    const levels = d.theme.levels(state), size = barSteps(d.theme);
    for (const name in levels) {
      const hotLayer = name === 'cadeia', l = d.layers[name] ??= { out: gain(0, hotLayer ? d.warm : d.cold), level: 0, next: 0, heard: 0 };
      if (Math.abs(levels[name] - l.level) > 0.015 || (!levels[name] && l.level)) {
        // no começo do tema a camada já entra no lugar; depois ela abre e fecha devagar
        l.out.gain.setTargetAtTime(levels[name], t, hotLayer ? (levels[name] ? 0.04 : 0.4) : t < d.t0 + 0.1 ? 0.01 : 1.4);
        l.level = levels[name];
        // enquanto a camada se cala, as notas dela continuam por baixo
        l.heard = t + (hotLayer ? 2 : 7);
      }
      const until = Math.floor((Math.min(stop, t + (hotLayer ? QUICK : AHEAD)) - d.t0) / d.step);
      // o que passou não se toca atrasado: a camada retoma do ponto em que a música está
      const now = Math.ceil((t - d.t0) / d.step - 1e-6);
      if (l.next < now) { if (l.level > HEAR && l.next) stats.late++; l.next = now; }
      if (l.level <= HEAR && t >= l.heard) { l.next = Math.max(l.next, until + 1); continue; }
      for (; l.next <= until; l.next++) {
        const n = Math.floor(l.next / size), at = l.next % size;
        for (const note of barOf(d, n, state)) if (note.l === name && note.at === at) sound(note, Math.max(t, d.t0 + l.next * d.step), l.out, d.step);
      }
    }
  }

  return {
    stats,
    /// `state`: { scene, time, horde, tier, boss: { hp } }. Chame a cada quadro.
    frame(t, state) {
      if (!THEMES[state.scene]) return;
      if (!deck) start(state.scene, t);
      else if (deck.scene !== state.scene) {
        // o tema de vitória ou de derrota termina a frase antes de dar lugar ao menu; uma partida nova não espera
        const bar = (t - deck.t0) / deck.step / barSteps(deck.theme);
        if (state.scene !== 'menu' || bar >= deck.theme.minBars) start(state.scene, t);
      }
      old = old.filter(d => { if (t < d.dies) return true; d.cold.disconnect(); d.warm.disconnect(); return false; });
      // o tema que sai continua tocando até a batida em que o novo entra, para não abrir buraco
      for (const d of old) if (t < d.stop) advance(d, t, d.state, d.stop);
      deck.state = state;
      advance(deck, t, state);
      ends = ends.filter(e => e > t);
      stats.peakNotes = Math.max(stats.peakNotes, ends.length);
    },
    /// Partida nova: outro sorteio de compassos, mesmo que o tema seja o mesmo.
    restart() { if (deck) { const { scene } = deck; if (scene === 'run') deck.scene = ''; } },
    get scene() { return deck?.scene; },
    /// Volume pedido a cada camada agora, para depurar e para a verificação.
    get layers() { return Object.fromEntries(Object.entries(deck?.layers ?? {}).map(([k, l]) => [k, l.level])); },
    /// Pede as amostras de todos os temas: as notas saem dos próprios compassos.
    warm() {
      for (const theme of Object.values(THEMES))
        for (let seed = 1; seed <= 3; seed++) for (let n = 0; n < 32; n++)
          for (const note of theme.bar(n, { time: seed * 300, horde: 2000 * seed, tier: 5, boss: { hp: 0 } }, seed)) {
            const [key, make, r] = sampleOf(note, 60 / theme.bpm / 4);
            bank.get(key, make, false, r);
          }
    },
  };
}
