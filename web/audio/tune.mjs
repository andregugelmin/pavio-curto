// A composição: só dados, sem som. Cada tema diz, para um compasso e um estado da partida, que notas cada camada
// toca e quanto de cada camada se ouve. Quem toca é music.mjs. Roda em Node, para dar para testar.
//
// Tudo está em Lá menor, o tom da escada da cadeia (Lá, Dó, Mi). Na partida, a faixa de 220 a 660 Hz é da cadeia:
// baixo, colchão e canto ficam abaixo dela, sinos e pratos acima, e melodia nenhuma sobe em escada.
//
// Nota: { l: camada, i: instrumento, at: semicolcheia, n: nota MIDI, d: duração em semicolcheias, v: força }.
import { random, hash } from './synth.mjs';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const rise = (x, a, b) => clamp((x - a) / (b - a));
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

// baixo e colchão de cada acorde
const CHORDS = {
  Am: [33, [45, 52, 57]], F: [29, [45, 53, 48]], C: [36, [43, 48, 52]], G: [31, [43, 47, 50]], Dm: [38, [45, 50, 53]],
  Em: [28, [43, 47, 52]], Bb: [34, [46, 50, 53]], Eb: [39, [46, 51, 55]], E: [28, [44, 47, 52]],
};
const steps = text => [...text].flatMap((c, i) => c === '.' ? [] : [[i, c === 'x' ? 1 : c === 'o' ? 0.6 : 0.35]]);
const notes = (l, i, text, { n = 0, d = 1, v = 1 } = {}) => steps(text).map(([at, k]) => ({ l, i, at, n, d, v: v * k }));
const pad = (chord, { l = 'colchão', i = 'pad', d = 16, up = 0, v = 1 } = {}) => CHORDS[chord][1].map(n => ({ l, i, at: 0, n: n + up, d, v }));

/// Quanto a partida pede de música, de 0 a 1: tempo e horda, meio a meio.
export const energy = ({ time = 0, horde = 0 }) => clamp(0.6 * clamp(time / 720) + 0.45 * clamp(horde / 6000) ** 0.6);

// ---- partida ----

// oito compassos cada; a ordem é sorteada, sem repetir a anterior
const ROADS = [
  'Am Am F F Am Am G Em', 'Am C F G Am C Dm Em', 'Am Am Dm Dm F F G G', 'F F Am Am Dm Dm Em Em',
  'Am G F F Am G Dm Em', 'Dm Dm Am Am F G Am Am', 'Am Em F C Dm Am G Em', 'F G Am Am F G C Em',
].map(r => r.split(' '));
const KICKS = [['x.......x.......', 'x.....o.x.......', 'x.......x..o....'], ['x...x...x...x...', 'x..x..o.x...x...', 'x...x..ox..x....'], ['x..ox...x..ox.o.', 'x.o.x..ox.o.x...', 'x...x.o.x..ox.oo']];
const HATS = ['..o...o...o...o.', 'o-o-o-o-o-o-o-o-', 'o-xo-ox-o-xo-ox-', '..x-..x-..x-..xo', 'o--o--o-o--o--o-'];
const SNARES = ['....x.......x...', '....x.......x..o', '....x..o....x...', '....x.......x.o.'];
// grau do baixo em cada semicolcheia: r tônica, 5 quinta, 8 oitava
const BASSES = ['r.......r.......', 'r..r..r.r..r....', 'r.r.r.r.r.r.5.r.', 'r..8..r.r..8.5..', 'r...r.8.r...5...', 'rr.rr.r.rr.r8.r.'];
// frases do canto: [início, duração, graus acima do Lá grave]; quase todas descem
const SINGS = [
  [[0, 6, 7], [6, 2, 5], [8, 8, 3]], [[0, 4, 12], [4, 4, 10], [8, 8, 7]], [[0, 12, 8], [12, 4, 7]], [[0, 3, 3], [3, 3, 2], [6, 10, 0]],
  [[4, 4, 10], [8, 4, 8], [12, 4, 7]], [[0, 8, 7], [8, 8, 3]], [[2, 6, 5], [8, 2, 3], [10, 6, 2]], [[0, 16, 0]],
];
const SCALE = [0, 2, 3, 5, 7, 8, 10, 12];
const BELLS = [81, 84, 88];   // Lá, Dó e Mi, acima da escada da cadeia

const game = {
  bpm: 104, minBars: 0,
  levels(s) {
    const e = energy(s), out = rise(e, 0.55, 0.8);
    return {
      colchão: 0.9 - 0.3 * e, pulso: 0.45 + 0.55 * rise(e, 0.05, 0.5), baixo: rise(e, 0.1, 0.28), chiado: rise(e, 0.26, 0.45),
      canto: rise(e, 0.38, 0.55), caixa: rise(e, 0.5, 0.66), sinos: 0.8 - 0.5 * out, tambores: rise(e, 0.68, 0.85),
      cadeia: s.tier >= 2 ? 0.4 + 0.12 * s.tier : 0,
    };
  },
  bar(n, s, seed) {
    const sec = n >> 3, at = n & 7, rs = k => random(hash(`${seed} ${k}`)), rnd = rs(`${sec}`), e = energy(s), out = [];
    // o caminho desta parte, diferente do da anterior
    let road = Math.floor(rs('road0')() * ROADS.length);
    for (let k = 1; k <= sec; k++) road = (road + 1 + Math.floor(rs(`road${k}`)() * (ROADS.length - 1))) % ROADS.length;
    const chord = ROADS[road][at], [low] = CHORDS[chord];
    const kick = pick(KICKS[e < 0.3 ? 0 : e < 0.62 ? 1 : 2], rnd), hat = pick(HATS, rnd), snare = pick(SNARES, rnd), line = pick(BASSES.slice(e < 0.4 ? 0 : 1, e < 0.4 ? 3 : 6), rnd);
    const phrases = [pick(SINGS, rnd), pick(SINGS, rnd), pick(SINGS, rnd)], shift = pick([0, 0, 2, -2], rnd);
    // uma parte em cada quatro respira: a primeira metade vem sem bateria. O canto descansa uma em cada três
    const breath = sec % 4 === 3 && at < 4, sings = sec % 3 !== 2, fill = at === 7;
    out.push(...pad(chord));
    out.push(...notes('pulso', 'kick', breath ? 'x.......o.......' : kick));
    out.push(...[...line].flatMap((c, i) => c === '.' ? [] : [{ l: 'baixo', i: 'bass', at: i, n: low + (c === '5' ? 7 : c === '8' ? 12 : 0), d: line[i + 1] === '.' ? 2 : 1, v: i % 8 ? 0.75 : 1 }]));
    if (!breath) out.push(...notes('chiado', 'hat', hat), ...notes('caixa', 'snare', fill ? '....x.....o.xoxo' : snare));
    if (sings) {
      // frase, resposta, frase, fecho
      const phrase = phrases[[0, 1, 0, 2][at >> 1]], bar = random(hash(`${seed} ${n}`));
      if (at % 2 === 0) for (const [a, d, g] of phrase) {
        let k = SCALE.indexOf(g); if (k < 0) k = 4;
        const deg = SCALE[clamp(k + (at >= 4 ? shift : 0), 0, 7)];
        out.push({ l: 'canto', i: 'horn', at: a, n: 45 + deg, d, v: 0.8 + 0.2 * bar() });
      }
    }
    const br = random(hash(`${seed} sino ${n}`));
    if (br() < 0.55) {
      // um toque, às vezes com outro mais grave depois
      const k = Math.floor(br() * 3), a = 2 * Math.floor(br() * 6);
      out.push({ l: 'sinos', i: 'bell', at: a, n: BELLS[k], d: 8, v: 0.7 });
      if (k && br() < 0.6) out.push({ l: 'sinos', i: 'bell', at: a + 3, n: BELLS[k - 1], d: 8, v: 0.5 });
    }
    out.push(...notes('tambores', 'drum', fill ? 'x..x..x.x.xxxxxx' : pick(['x..o..x..o..x.o.', 'x.....x..x..o...', 'x..x..x...o.o...'], rnd)));
    // a cadeia traz um rufo grave e um chiado em semicolcheias, longe da faixa das notas dela
    out.push(...notes('cadeia', 'tom', 'xoooxoooxoooxooo'), ...notes('cadeia', 'hat', 'x-x-x-x-x-x-x-x-'));
    return out;
  },
};

// ---- chefes: cada um tem compasso, andamento e gesto próprios; `boss.hp` vai de 1 a 0 ----

/// Açougueiro: a investida. Colcheias em Lá com o Si bemol raspando, em grupos de 3, 3 e 2.
const butcher = {
  bpm: 138, minBars: 0,
  levels: s => ({ baixo: 1, pulso: 1, chiado: 0.8, caixa: 0.9, metal: 0.9, tambores: rise(1 - (s.boss?.hp ?? 1), 0.4, 0.6), cadeia: s.tier >= 2 ? 0.4 + 0.12 * s.tier : 0 }),
  bar(n, s, seed) {
    const at = n & 7, rnd = random(hash(`${seed} b0 ${n >> 3}`)), chord = pick([['Am', 'Am', 'Bb', 'Am', 'Am', 'Am', 'F', 'Bb'], ['Am', 'Bb', 'Am', 'G', 'Am', 'Bb', 'Dm', 'Bb'], ['Am', 'Am', 'F', 'F', 'Dm', 'Dm', 'Bb', 'Bb']], rnd)[at], [low] = CHORDS[chord];
    const riff = pick(['r.rr.rs.r.rr.rs.', 'rrs.rrs.rrs.r.s.', 'r.r.s.r.r.s.r.rs'], rnd), out = [];
    out.push(...[...riff].flatMap((c, i) => c === '.' ? [] : [{ l: 'baixo', i: 'growl', at: i, n: low + (c === 's' ? 1 : 0), d: 1, v: i % 6 ? 0.8 : 1 }]));
    out.push(...notes('pulso', 'kick', pick(['x..x..x.x..x..x.', 'x..x..x.x.x.x.x.'], rnd)), ...notes('chiado', 'hat', 'x-o-x-o-x-o-x-o-'), ...notes('caixa', 'snare', at === 7 ? '....x...x.x.xxxx' : '....x.......x...'));
    if (at % 2 === 0) out.push(...CHORDS[chord][1].map(k => ({ l: 'metal', i: 'horn', at: 0, n: k, d: 3, v: 0.7 })), { l: 'metal', i: 'horn', at: 6, n: low + 13, d: 8, v: 0.9 });
    out.push(...notes('tambores', 'drum', 'x..x..x.x..x..x.'), ...notes('cadeia', 'tom', 'xoooxoooxoooxooo'));
    return out;
  },
};

/// Colmeia: o enxame. Zumbido trêmulo com o trítono, compasso de doze e estalos agudos sem hora certa.
const hive = {
  bpm: 92, minBars: 0, beats: 12,
  levels: s => ({ zumbido: 0.9, colchão: 0.6, pulso: 0.9, insetos: 0.5 + 0.5 * (1 - (s.boss?.hp ?? 1)), baixo: 0.9, tambores: rise(1 - (s.boss?.hp ?? 1), 0.4, 0.6), cadeia: s.tier >= 2 ? 0.4 + 0.12 * s.tier : 0 }),
  bar(n, s, seed) {
    const at = n & 7, rnd = random(hash(`${seed} b1 ${n >> 3}`)), bar = random(hash(`${seed} b1 bar ${n}`)), chord = pick([['Am', 'Am', 'Eb', 'Eb', 'Am', 'Am', 'F', 'Em'], ['Am', 'Eb', 'Am', 'Eb', 'Dm', 'Dm', 'Eb', 'Em'], ['F', 'F', 'Eb', 'Eb', 'Am', 'Am', 'Eb', 'Am']], rnd)[at], [low, [a, b]] = CHORDS[chord], out = [];
    out.push({ l: 'zumbido', i: 'buzz', at: 0, n: a, d: 12, v: 1 }, { l: 'zumbido', i: 'buzz', at: pick([0, 3, 6], bar), n: b, d: 6, v: 0.7 }, ...pad(chord, { d: 12 }));
    out.push(...notes('pulso', 'kick', 'x.....o.....'), ...notes('tambores', 'drum', pick(['x..o..x..o..', 'x.xo..x.xo..'], rnd)));
    for (const [k, v] of [[0, 1], [4, 0.6], [6, 0.9], [10, 0.6]]) out.push({ l: 'baixo', i: 'bass', at: k, n: low + (k === 10 ? 1 : 0), d: 2, v });
    for (let k = 0; k < 12; k++) if (bar() < 0.45) out.push({ l: 'insetos', i: 'tick', at: k, n: 96 + Math.floor(bar() * 6), d: 1, v: 0.4 + 0.6 * bar() });
    out.push(...notes('cadeia', 'tom', 'xooxooxooxoo'));
    return out;
  },
};

/// Colosso: o passo. Tempo lento, tambor enorme no um e no três, metais largos por cima.
const colossus = {
  bpm: 76, minBars: 0,
  levels: s => ({ passo: 1, colchão: 0.8, metal: 1, baixo: 0.9, chiado: 0.5, caixa: rise(1 - (s.boss?.hp ?? 1), 0.25, 0.45), tambores: rise(1 - (s.boss?.hp ?? 1), 0.55, 0.75), cadeia: s.tier >= 2 ? 0.4 + 0.12 * s.tier : 0 }),
  bar(n, s, seed) {
    const at = n & 7, rnd = random(hash(`${seed} b2 ${n >> 3}`)), chord = pick([['Am', 'Am', 'F', 'F', 'Dm', 'Dm', 'E', 'E'], ['Am', 'G', 'F', 'E', 'Am', 'G', 'Dm', 'E'], ['F', 'F', 'Am', 'Am', 'Dm', 'F', 'E', 'E']], rnd)[at], [low, tones] = CHORDS[chord], out = [];
    out.push(...notes('passo', 'step', 'x.......x.......'), ...notes('passo', 'kick', 'x.......x.....o.'), ...pad(chord));
    out.push({ l: 'baixo', i: 'growl', at: 0, n: low, d: 6, v: 1 }, { l: 'baixo', i: 'growl', at: 8, n: low, d: 4, v: 0.8 }, { l: 'baixo', i: 'growl', at: 14, n: low, d: 2, v: 0.7 });
    // o canto dos metais: do agudo para o grave dentro do acorde
    const sorted = [...tones].sort((x, y) => y - x);
    if (at % 2 === 0) out.push({ l: 'metal', i: 'horn', at: 0, n: sorted[0], d: 10, v: 1 }, { l: 'metal', i: 'horn', at: 10, n: sorted[1], d: 6, v: 0.8 });
    else out.push({ l: 'metal', i: 'horn', at: 0, n: sorted[2], d: 16, v: 0.9 }, { l: 'metal', i: 'horn', at: 0, n: low + 12, d: 16, v: 0.7 });
    out.push(...notes('chiado', 'hat', 'o...-...o...-.-.'), ...notes('caixa', 'snare', at === 7 ? '........x..xx.xx' : '........x.......'), ...notes('tambores', 'drum', pick(['x..xx.x.x..xx.x.', 'x.xx..x.x.xxx.x.'], rnd)), ...notes('cadeia', 'tom', 'xoooxoooxoooxooo'));
    return out;
  },
};

// ---- fora da partida: sem cadeia, a melodia pode ocupar o meio ----

const TUNES = {   // melodias de caixinha de música: [compasso, semicolcheia, nota]
  menu: [
    [[0, 0, 76], [0, 6, 74], [0, 8, 72], [1, 0, 69], [2, 0, 77], [2, 6, 76], [2, 8, 72], [3, 0, 69], [4, 0, 74], [4, 6, 72], [4, 8, 69], [5, 0, 65], [6, 0, 71], [6, 8, 67], [7, 0, 64]],
    [[0, 4, 69], [0, 8, 72], [0, 12, 76], [1, 4, 74], [2, 4, 72], [2, 8, 69], [3, 0, 65], [4, 4, 69], [4, 8, 74], [4, 12, 77], [5, 4, 76], [6, 4, 74], [6, 8, 71], [7, 0, 76]],
    [[0, 0, 81], [0, 8, 76], [2, 0, 77], [2, 8, 72], [4, 0, 74], [4, 8, 69], [6, 0, 71], [6, 12, 72], [7, 0, 71]],
  ],
  won: [
    [[0, 0, 67], [0, 4, 72], [0, 8, 76], [1, 0, 79], [2, 0, 77], [2, 4, 76], [2, 8, 72], [3, 0, 69], [4, 0, 72], [4, 4, 76], [4, 8, 79], [5, 0, 81], [6, 0, 79], [6, 8, 74], [7, 0, 76]],
    [[0, 0, 79], [0, 6, 77], [0, 8, 76], [1, 0, 72], [2, 0, 81], [2, 6, 79], [2, 8, 77], [3, 0, 72], [4, 0, 76], [4, 8, 72], [5, 0, 69], [6, 0, 74], [6, 8, 79], [7, 0, 72]],
  ],
};
const tune = (list, n, sec) => list[sec % list.length].filter(([b]) => b === (n & 7)).map(([, at, k]) => ({ l: 'melodia', i: 'bell', at, n: k, d: 8, v: 0.9 }));

const menu = {
  bpm: 72, minBars: 0,
  levels: () => ({ colchão: 1, melodia: 0.9, baixo: 0.7, chiado: 0.35 }),
  bar(n, s, seed) {
    const sec = n >> 3, rnd = random(hash(`${seed} m ${sec}`)), chord = ['Am', 'Am', 'F', 'F', 'Dm', 'Dm', 'G', 'Em'][n & 7], out = pad(chord);
    // a melodia folga uma parte em cada quatro, para o menu aberto não martelar
    if (sec % 4 !== 3) out.push(...tune(TUNES.menu, n, sec + (seed & 3)));
    out.push({ l: 'baixo', i: 'bass', at: 0, n: CHORDS[chord][0], d: 4, v: 0.9 }, { l: 'baixo', i: 'bass', at: 10, n: CHORDS[chord][0] + (rnd() < 0.5 ? 7 : 12), d: 3, v: 0.5 });
    out.push(...notes('chiado', 'hat', '-...-...-...-.-.'));
    return out;
  },
};
const victory = {
  bpm: 88, minBars: 8, wait: 2.3,
  levels: () => ({ colchão: 1, melodia: 1, baixo: 0.9, metal: 0.7, pulso: 0.6, chiado: 0.6 }),
  bar(n) {
    const chord = ['C', 'C', 'F', 'F', 'Am', 'F', 'G', 'C'][n & 7], [low, tones] = CHORDS[chord], out = pad(chord, { up: 0 });
    out.push(...tune(TUNES.won, n, n >> 3), { l: 'baixo', i: 'bass', at: 0, n: low, d: 4, v: 1 }, { l: 'baixo', i: 'bass', at: 8, n: low + 7, d: 4, v: 0.7 });
    if (n % 2 === 0) out.push(...tones.map(k => ({ l: 'metal', i: 'horn', at: 0, n: k, d: 14, v: 0.6 })));
    out.push(...notes('pulso', 'kick', 'x.......x.......'), ...notes('chiado', 'hat', '..o...o...o...o.'));
    return out;
  },
};
const defeat = {
  bpm: 58, minBars: 4, wait: 0.9,
  levels: () => ({ colchão: 1, melodia: 0.8, passo: 0.6 }),
  bar(n) {
    const k = n & 3, chord = ['Am', 'F', 'Dm', 'E'][k], out = pad(chord);
    // Lá Sol Mi, Ré Dó Lá: só desce
    out.push(...[[[0, 81], [8, 79]], [[0, 76], [8, 72]], [[0, 74], [8, 69]], [[0, 68], [8, 64]]][k].map(([at, m]) => ({ l: 'melodia', i: 'bell', at, n: m, d: 8, v: 0.8 })));
    if (k % 2 === 0) out.push(...notes('passo', 'step', 'o...............'));
    return out;
  },
};

export const THEMES = { menu, run: game, boss0: butcher, boss1: hive, boss2: colossus, victory, defeat };

// ---- instrumentos: receitas como as dos efeitos; `f` em Hz, `s` em segundos ----
// `tuned`: tem altura; `held`: dura o que a nota durar; `low`: grave, guardado em ritmo menor.
export const INSTRUMENTS = {
  kick: { g: 0.5, make: v => { v.osc({ f: 118, to: 44, a: 0.002, d: 0.24, g: 1 }); v.noise({ type: 'lowpass', f: 900, a: 0.001, d: 0.02, g: 0.4 }); } },
  step: { g: 0.62, make: v => { v.osc({ f: 78, to: 31, a: 0.003, d: 0.9, g: 1 }); v.noise({ type: 'lowpass', f: 420, to: 70, a: 0.003, d: 0.5, g: 0.8 }); } },
  drum: { g: 0.36, make: v => { v.osc({ f: 128, to: 66, a: 0.002, d: 0.26, g: 1 }); v.noise({ type: 'lowpass', f: 500, a: 0.002, d: 0.08, g: 0.6 }); } },
  tom: { g: 0.3, make: v => { v.osc({ f: 100, to: 62, a: 0.002, d: 0.13, g: 1 }); } },
  snare: { g: 0.22, make: v => { v.noise({ f: 2100, q: 0.6, a: 0.001, d: 0.15, g: 1 }); v.osc({ f: 190, to: 140, a: 0.001, d: 0.08, g: 0.6 }); } },
  hat: { g: 0.1, make: v => { v.noise({ type: 'highpass', f: 7500, a: 0.001, d: 0.045, g: 1 }); } },
  tick: { g: 0.035, tuned: true, make: (v, { f }) => { v.osc({ type: 'square', f, a: 0.001, d: 0.025, g: 1 }); } },
  bass: { g: 0.3, tuned: true, low: true, held: true, make: (v, { f, s }) => { v.osc({ type: 'sawtooth', f, lp: 420, a: 0.006, hold: s * 0.6, d: 0.14, g: 0.7 }); v.osc({ f, a: 0.006, hold: s * 0.6, d: 0.16, g: 0.6 }); } },
  growl: { g: 0.26, tuned: true, low: true, held: true, make: (v, { f, s }) => { v.osc({ type: 'sawtooth', f, lp: 900, a: 0.004, hold: s * 0.6, d: 0.1, g: 0.6 }); v.osc({ type: 'square', f: f * 1.007, lp: 600, a: 0.004, hold: s * 0.6, d: 0.1, g: 0.4 }); v.osc({ f, a: 0.004, hold: s * 0.6, d: 0.12, g: 0.5 }); } },
  pad: { g: 0.075, tuned: true, low: true, held: true, make: (v, { f, s }) => { for (const k of [0.9965, 1.0035]) v.osc({ type: 'sawtooth', f: f * k, lp: 620, a: 0.45, hold: Math.max(0.05, s - 0.45), d: 1.1, g: 1 }); } },
  horn: { g: 0.12, tuned: true, low: true, held: true, make: (v, { f, s }) => { v.osc({ type: 'sawtooth', f, lp: 760, a: 0.05, hold: s * 0.75, d: 0.35, g: 1, vib: { rate: 5, depth: f * 0.006 } }); v.osc({ type: 'triangle', f, a: 0.05, hold: s * 0.75, d: 0.35, g: 0.7 }); } },
  buzz: { g: 0.1, tuned: true, low: true, held: true, make: (v, { f, s }) => { for (const k of [1, 1.011]) v.osc({ type: 'sawtooth', f: f * k, lp: 1100, a: 0.15, hold: s * 0.7, d: 0.5, g: 0.8, am: { rate: 15, depth: 0.9 } }); } },
  bell: { g: 0.075, tuned: true, make: (v, { f }) => { v.osc({ f, a: 0.002, d: 1.5, g: 1 }); v.osc({ f: f * 2.76, a: 0.001, d: 0.45, g: 0.25 }); v.osc({ f: f * 2, a: 0.002, d: 0.8, g: 0.2 }); } },
};
export const midi = n => 440 * 2 ** ((n - 69) / 12);
