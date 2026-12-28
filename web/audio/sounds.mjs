// As receitas dos sons. Cada evento descreve um grupo de vozes, o intervalo mínimo entre dois
// sons iguais (`gap`; o que chega antes é somado ao próximo) e como ele é feito.
// `pri` (1 se faltar) decide quem fica quando o grupo enche: 0 é o que ninguém sente falta, 3 nunca é cortado por outro.
// `flat: true` = sem lugar no mapa (interface e avisos). `make(v, o)`: v.osc e v.noise somam camadas;
// `o.count` é quantos eventos foram juntados, e o resto vem de quem chamou, arredondado (ROUND, em engine.mjs).
// A receita roda uma vez por variante e vira amostra; o que ela sorteia muda só entre as três versões guardadas.
//
// Regra do projeto: notas que sobem em escada, entre 220 e 660 Hz, são exclusivas da cadeia.
// Estouros ficam abaixo de 200 Hz e acima de 1500 Hz para deixar esse meio livre.

const many = n => Math.min(1, Math.log2(n) / 6);   // 1 evento = 0; 64 ou mais = 1

function blast(v, radius, n) {
  const s = Math.min(3, Math.max(0.4, radius / 75)), loud = Math.min(1.35, s ** 0.5) * (1 + 0.3 * many(n));
  v.noise({ type: 'lowpass', f: 2600 / s ** 0.5, to: 70, d: 0.2 + 0.28 * s ** 0.8, g: 0.75 * loud });
  v.osc({ f: 150 / s ** 0.4, to: 34, d: 0.18 + 0.24 * s ** 0.8, g: 0.8 * loud });
  v.noise({ type: 'highpass', f: 2200, a: 0.001, d: 0.05, g: 0.3 * loud });
}

/// Notas das paradas do sorteio: Lá menor uma oitava acima da cadeia, para não se passar por ela.
export const REEL = [880, 1047, 1175, 1319, 1760];

/// Instantes dos estalos do giro, em segundos: aceleram no começo e vão se espaçando até a última parada.
export function spinTicks(seconds) {
  const out = [];
  for (let t = 0; t < seconds - 0.05;) {
    const x = t / seconds, speed = Math.min(1, x / 0.2, (1 - x) / 0.55);
    out.push([t, speed]);
    t += 1 / (5 + 19 * speed);
  }
  return out;
}

export const EVENTS = {
  // ---- detonar e preparar ----
  missile: { label: 'Disparo de míssil', group: 'arms', gap: 0.05, level: 1.5, pri: 2, make(v) {
    v.noise({ f: 700, to: 2600, q: 1.2, a: 0.012, d: 0.2, g: 0.45 });
    v.osc({ f: 190, to: 62, d: 0.12, g: 0.4 });
  } },
  explosion: { label: 'Explosão', group: 'boom', gap: 0.04, make(v, { radius = 75, count }) { blast(v, radius, count); } },
  throw: { label: 'Arremesso do galão', group: 'small', gap: 0.08, make(v) {
    v.noise({ f: 420, to: 1100, q: 1.5, a: 0.05, d: 0.16, g: 0.3 });
    v.osc({ f: 170, to: 260, at: 0.03, d: 0.08, g: 0.22 });
    v.osc({ f: 150, to: 230, at: 0.13, d: 0.09, g: 0.18 });
  } },
  oilPool: { label: 'Poça de óleo se formando', group: 'small', gap: 0.1, make(v) {
    v.noise({ type: 'lowpass', f: 1400, to: 180, a: 0.006, d: 0.28, g: 0.5 });
    for (let i = 0; i < 4; i++) {
      const f = 110 + v.rnd() * 70;
      v.osc({ f, to: f * 1.7, at: 0.07 + i * 0.075 + v.rnd() * 0.03, a: 0.01, d: 0.07, g: 0.2 });
    }
  } },
  pop: { label: 'Estouro de deflagração', group: 'pops', gap: 0.045, make(v, { count }) {
    const k = many(count), f = 1900 + v.rnd() * 1400;
    v.noise({ type: 'lowpass', f: 420, to: 80, a: 0.002, d: 0.08 + 0.14 * k, g: 0.4 + 0.35 * k });
    v.osc({ f: 130 - 30 * k, to: 42, d: 0.07 + 0.13 * k, g: 0.35 + 0.35 * k });
    v.noise({ f, q: 1.4, a: 0.001, d: 0.035 + 0.045 * k, g: 0.3 + 0.2 * k });
  } },
  barrelFuse: { label: 'Barril com pavio aceso', group: 'small', gap: 0.12, make(v, { duration = 1 }) {
    const d = Math.min(4, Math.max(0.15, duration));
    v.noise({ type: 'highpass', f: 2600, to: 5200, a: 0.02, hold: d - 0.08, d: 0.06, sweep: d, g: 0.16, am: { rate: 27, depth: 0.8 } });
    v.osc({ type: 'square', f: 1500, to: 2300, a: 0.02, hold: d - 0.08, d: 0.06, sweep: d, g: 0.025, am: { rate: 13, depth: 1 } });
  } },
  mineArm: { label: 'Mina armando', group: 'small', gap: 0.08, level: 0.8, make(v) {
    v.osc({ type: 'square', f: 1250, lp: 3000, d: 0.035, g: 0.13 });
    v.osc({ type: 'square', f: 1250, lp: 3000, at: 0.09, d: 0.05, g: 0.13 });
  } },
  mineBlast: { label: 'Mina estourando', group: 'boom', gap: 0.05, make(v, { radius = 60, count }) {
    blast(v, radius, count);
    v.osc({ type: 'triangle', f: 1730, to: 1500, a: 0.001, d: 0.16, g: 0.12 });
    v.osc({ f: 2480, a: 0.001, d: 0.1, g: 0.08 });
  } },
  droneDrop: { label: 'Drone soltando bomba', group: 'small', gap: 0.1, make(v) {
    v.osc({ f: 2100, to: 900, a: 0.02, d: 0.38, g: 0.13, vib: { rate: 22, depth: 25 } });
    v.osc({ type: 'square', f: 95, lp: 700, d: 0.05, g: 0.2 });
  } },
  decoy: { label: 'Isca', group: 'alert', gap: 0.2, make(v) {
    v.osc({ type: 'square', f: 880, lp: 2600, a: 0.02, hold: 0.55, d: 0.2, g: 0.13, vib: { rate: 7, depth: 190 } });
    v.noise({ f: 1500, q: 2, a: 0.01, d: 0.12, g: 0.15 });
  } },

  // ---- jogador e coleta ----
  xp: { label: 'Coleta de XP', group: 'small', gap: 0.045, pri: 0, flat: true, make(v, { size = 1, count }) {
    // altura quase fixa de propósito: o que sobe de tom é só a cadeia
    const f = (size >= 3 ? 1319 : size >= 2 ? 1568 : 1760) * (0.985 + v.rnd() * 0.03), k = many(count);
    v.osc({ type: 'triangle', f, a: 0.002, d: 0.06 + 0.02 * size, g: 0.07 + 0.02 * size + 0.05 * k });
    v.osc({ f: f * 2, a: 0.002, d: 0.04, g: 0.03 });
  } },
  medkit: { label: 'Kit médico', group: 'alert', gap: 0.1, flat: true, make(v) {
    v.osc({ type: 'triangle', f: 698, a: 0.015, d: 0.28, g: 0.2 });
    v.osc({ type: 'triangle', f: 1047, at: 0.12, a: 0.015, d: 0.4, g: 0.2 });
    v.osc({ f: 349, a: 0.03, d: 0.5, g: 0.16 });
  } },
  magnet: { label: 'Ímã', group: 'alert', gap: 0.2, flat: true, make(v) {
    v.noise({ f: 300, to: 4200, q: 4, a: 0.25, d: 0.45, sweep: 0.6, g: 0.55 });
    v.osc({ type: 'sawtooth', f: 90, to: 180, lp: 900, a: 0.2, d: 0.5, g: 0.2, am: { rate: 18, depth: 0.7 } });
  } },
  hurt: { label: 'Jogador ferido', group: 'alert', gap: 0.18, pri: 2, flat: true, make(v, { strength = 0.5 }) {
    const k = 0.6 + 0.6 * Math.min(1, Math.max(0, strength));
    v.osc({ type: 'sawtooth', f: 165, to: 70, lp: 900, a: 0.002, hold: 0.05, d: 0.24, g: 0.62 * k });
    v.noise({ f: 900, to: 300, q: 0.8, a: 0.001, d: 0.14, g: 0.6 * k });
  } },
  death: { label: 'Morte', group: 'alert', gap: 1, pri: 3, flat: true, make(v) {
    v.osc({ type: 'sawtooth', f: 220, to: 41, lp: 700, a: 0.01, hold: 0.2, d: 1.5, g: 0.45 });
    v.osc({ type: 'sawtooth', f: 262, to: 48, lp: 700, a: 0.01, hold: 0.2, d: 1.5, g: 0.3 });
    v.noise({ type: 'lowpass', f: 1500, to: 60, a: 0.005, d: 1.3, g: 0.5 });
  } },
  levelUp: { label: 'Subida de nível', group: 'alert', gap: 0.3, flat: true, make(v) {
    // dois acordes de metal, Fá e Sol: outro timbre e outro gesto que não o da cadeia
    for (const f of [349, 440, 523]) v.osc({ type: 'sawtooth', f, lp: 1800, a: 0.02, d: 0.2, g: 0.13 });
    for (const f of [392, 494, 587, 784]) v.osc({ type: 'sawtooth', f, lp: 2600, at: 0.15, a: 0.02, hold: 0.12, d: 0.5, g: 0.13 });
  } },

  // ---- interface ----
  cardHover: { label: 'Passar o mouse numa carta', group: 'ui', gap: 0.04, flat: true, make(v) {
    v.osc({ type: 'triangle', f: 990, a: 0.002, d: 0.035, g: 0.12 });
  } },
  cardPick: { label: 'Escolher uma carta', group: 'ui', gap: 0.05, flat: true, make(v) {
    v.noise({ f: 2400, q: 1, a: 0.001, d: 0.03, g: 0.3 });
    v.osc({ type: 'triangle', f: 587, a: 0.003, d: 0.12, g: 0.25 });
    v.osc({ type: 'triangle', f: 880, at: 0.06, a: 0.003, d: 0.25, g: 0.25 });
  } },

  // ---- ameaças ----
  enraged: { label: 'Zumbi enfurecido', group: 'small', gap: 0.3, make(v, { count }) {
    const f = 95 + v.rnd() * 30, k = many(count);
    v.osc({ type: 'sawtooth', f, to: f * 1.5, lp: 650, a: 0.05, d: 0.35, g: 0.3 + 0.15 * k, am: { rate: 31, depth: 0.8 } });
    v.noise({ f: 750, to: 1300, q: 3, a: 0.05, d: 0.3, g: 0.35 + 0.15 * k, am: { rate: 31, depth: 0.6 } });
  } },
  eliteWarning: { label: 'Aviso de elite', group: 'alert', gap: 1, flat: true, make(v) {
    for (const at of [0, 0.32]) {
      v.osc({ type: 'sawtooth', f: 294, lp: 1300, at, a: 0.02, hold: 0.13, d: 0.12, g: 0.24 });
      v.osc({ type: 'sawtooth', f: 311, lp: 1300, at, a: 0.02, hold: 0.13, d: 0.12, g: 0.2 });
    }
    v.osc({ f: 73, a: 0.02, hold: 0.3, d: 0.4, g: 0.35 });
  } },
  bossWarning: { label: 'Aviso de chefe', group: 'alert', gap: 2, pri: 3, flat: true, make(v) {
    [[110, 0], [104, 0.55], [78, 1.1]].forEach(([f, at], i) => {
      const hold = i === 2 ? 0.7 : 0.25, d = i === 2 ? 0.9 : 0.25;
      v.osc({ type: 'sawtooth', f, lp: 1000, at, a: 0.03, hold, d, g: 0.36 });
      v.osc({ type: 'sawtooth', f: f * 1.006, lp: 1000, at, a: 0.03, hold, d, g: 0.36 });
      v.osc({ type: 'square', f: f * 2, lp: 1200, at, a: 0.05, hold, d, g: 0.12 });
      v.noise({ type: 'lowpass', f: 240, to: 50, at, a: 0.004, d: 0.4, g: 0.7 });
    });
  } },

  // ---- estados: o jato repete a cada disparo da simulação, e o intervalo emenda os sons ----
  fire: { label: 'Fogo', group: 'arms', gap: 0.14, level: 1.4, make(v, { count }) {
    v.noise({ type: 'lowpass', f: 700, to: 420, a: 0.07, hold: 0.05, d: 0.18, g: 0.4 + 0.15 * many(count), am: { rate: 23, depth: 0.5 } });
    v.noise({ f: 2300, to: 1500, q: 0.8, a: 0.05, d: 0.2, g: 0.18 });
  } },
  ice: { label: 'Gelo', group: 'arms', gap: 0.08, level: 1.4, make(v) {
    for (let i = 0; i < 5; i++) {
      v.osc({ f: 2300 + v.rnd() * 2600, at: i * 0.028, a: 0.001, d: 0.1 + v.rnd() * 0.15, g: 0.1 });
    }
    v.noise({ type: 'highpass', f: 3500, to: 7000, a: 0.004, d: 0.22, g: 0.2 });
  } },
  shock: { label: 'Choque', group: 'arms', gap: 0.07, level: 1.3, make(v) {
    v.osc({ type: 'sawtooth', f: 118, to: 96, a: 0.001, d: 0.16, g: 0.2, am: { rate: 57, depth: 1 } });
    v.noise({ f: 3200, to: 1700, q: 1.5, a: 0.001, d: 0.14, g: 0.45, am: { rate: 43, depth: 1 } });
  } },

  // ---- armas e reações do marco 2 ----
  tesla: { label: 'Rifle Tesla', group: 'arms', gap: 0.08, level: 1.5, pri: 2, make(v) {
    v.noise({ type: 'highpass', f: 2600, to: 1600, a: 0.001, d: 0.05, g: 0.5 });
    v.osc({ type: 'sawtooth', f: 1900, to: 90, lp: 4200, a: 0.001, d: 0.16, g: 0.26, am: { rate: 61, depth: 0.7 } });
  } },
  shatter: { label: 'Estilhaço', group: 'pops', gap: 0.05, make(v, { count }) {
    const k = many(count);
    v.noise({ type: 'highpass', f: 3800, to: 6500, a: 0.001, d: 0.07 + 0.06 * k, g: 0.3 + 0.2 * k });
    for (let i = 0; i < 4; i++) v.osc({ f: 1900 + v.rnd() * 3000, at: 0.01 + i * 0.018, a: 0.001, d: 0.05 + v.rnd() * 0.07, g: 0.1 + 0.05 * k });
  } },
  shortCircuit: { label: 'Curto-circuito', group: 'pops', gap: 0.07, make(v, { count }) {
    const k = many(count);
    v.osc({ type: 'square', f: 100, to: 58, lp: 1500, a: 0.001, d: 0.14 + 0.12 * k, g: 0.2 + 0.14 * k, am: { rate: 50, depth: 1 } });
    v.noise({ f: 4200, to: 2200, q: 2, a: 0.001, d: 0.1 + 0.1 * k, g: 0.3 + 0.2 * k, am: { rate: 37, depth: 1 } });
  } },
  plasma: { label: 'Plasma', group: 'pops', gap: 0.06, make(v, { count }) {
    const k = many(count);
    v.osc({ type: 'sawtooth', f: 70, to: 190, lp: 900, a: 0.01, d: 0.16, g: 0.3 + 0.15 * k });
    v.noise({ f: 1700, to: 4600, q: 2.5, a: 0.01, d: 0.13, g: 0.35 + 0.15 * k });
  } },
  vapor: { label: 'Vapor', group: 'small', gap: 0.15, make(v) {
    v.noise({ type: 'highpass', f: 1800, to: 4200, a: 0.03, hold: 0.12, d: 0.5, g: 0.26 });
    v.noise({ type: 'lowpass', f: 500, to: 160, a: 0.02, d: 0.25, g: 0.25 });
  } },
  tar: { label: 'Piche', group: 'small', gap: 0.18, make(v) {
    v.osc({ f: 150, to: 62, a: 0.02, d: 0.24, g: 0.32 });
    v.noise({ type: 'lowpass', f: 600, to: 110, a: 0.02, d: 0.26, g: 0.34 });
    v.osc({ f: 2300, at: 0.05, a: 0.001, d: 0.06, g: 0.06 });
  } },
  drum: { label: 'Tambor', group: 'alert', gap: 0.3, flat: true, make(v) {
    v.osc({ f: 120, to: 44, a: 0.003, d: 0.55, g: 0.65 });
    v.osc({ type: 'triangle', f: 1660, to: 1580, a: 0.001, d: 0.3, g: 0.1 });
    v.noise({ type: 'lowpass', f: 1300, to: 170, at: 0.06, a: 0.08, d: 0.65, g: 0.5 });
  } },
  eliteDeath: { label: 'Elite derrotado', group: 'alert', gap: 0.3, make(v) {
    v.osc({ type: 'sawtooth', f: 180, to: 38, lp: 800, a: 0.005, d: 0.7, g: 0.45, am: { rate: 19, depth: 0.5 } });
    v.noise({ type: 'lowpass', f: 1600, to: 90, a: 0.003, d: 0.5, g: 0.5 });
  } },

  // ---- marco 3: chefes, inimigos novos, evolução e vitória ----
  boss: { label: 'Chefe chegou', group: 'alert', gap: 1, pri: 3, flat: true, make(v) {
    v.osc({ type: 'sawtooth', f: 92, to: 58, lp: 600, a: 0.08, hold: 0.35, d: 0.8, g: 0.45, am: { rate: 23, depth: 0.7 } });
    v.noise({ f: 520, to: 260, q: 1.6, a: 0.1, hold: 0.3, d: 0.7, g: 0.5, am: { rate: 23, depth: 0.5 } });
    v.osc({ f: 62, to: 36, a: 0.004, d: 0.9, g: 0.6 });
  } },
  bossDeath: { label: 'Chefe derrotado', group: 'alert', gap: 1, pri: 3, flat: true, make(v) {
    v.osc({ type: 'sawtooth', f: 150, to: 28, lp: 700, a: 0.005, hold: 0.1, d: 1.6, g: 0.5, am: { rate: 14, depth: 0.5 } });
    for (const at of [0, 0.22, 0.5]) v.noise({ type: 'lowpass', f: 1900, to: 60, at, a: 0.003, d: 0.7, g: 0.5 });
    v.osc({ f: 88, to: 30, at: 0.5, a: 0.004, d: 1.1, g: 0.55 });
  } },
  windup: { label: 'Chefe vai atacar', group: 'alert', gap: 0.4, pri: 3, flat: true, make(v) {
    // três toques curtos e agudos: fora da região da cadeia e diferente de qualquer estouro
    for (const at of [0, 0.16, 0.32]) v.osc({ type: 'square', f: 1480, lp: 3200, at, a: 0.002, hold: 0.04, d: 0.05, g: 0.17 });
    v.osc({ type: 'sawtooth', f: 70, to: 130, lp: 500, a: 0.3, hold: 0.3, d: 0.2, g: 0.35 });
  } },
  slam: { label: 'Pancada de chefe', group: 'boom', gap: 0.15, pri: 2, make(v) {
    v.osc({ f: 96, to: 27, a: 0.002, d: 0.6, g: 0.9 });
    v.noise({ type: 'lowpass', f: 900, to: 60, a: 0.002, d: 0.45, g: 0.8 });
    for (let i = 0; i < 4; i++) v.noise({ f: 1600 + v.rnd() * 1400, q: 3, at: 0.1 + i * 0.06, a: 0.001, d: 0.04, g: 0.2 });
  } },
  plate: { label: 'Placa do Colosso quebrou', group: 'alert', gap: 0.3, pri: 2, flat: true, make(v) {
    v.noise({ type: 'highpass', f: 1700, to: 4200, a: 0.001, d: 0.35, g: 0.5 });
    for (const [f, at] of [[1870, 0], [2610, 0.02], [1730, 0.09], [3100, 0.14]]) v.osc({ type: 'triangle', f, to: f * 0.97, at, a: 0.001, d: 0.5, g: 0.14 });
    v.osc({ f: 120, to: 32, a: 0.002, d: 0.7, g: 0.7 });
  } },
  howl: { label: 'Uivador', group: 'small', gap: 0.9, level: 0.7, make(v) {
    v.osc({ type: 'triangle', f: 700, to: 980, a: 0.18, hold: 0.1, d: 0.5, sweep: 0.3, g: 0.16, vib: { rate: 6, depth: 22 } });
    v.noise({ f: 1000, q: 5, a: 0.15, d: 0.5, g: 0.2 });
  } },
  dig: { label: 'Escavador surgindo', group: 'small', gap: 0.25, make(v) {
    v.noise({ type: 'lowpass', f: 340, to: 900, a: 0.25, d: 0.35, sweep: 0.5, g: 0.6, am: { rate: 29, depth: 0.8 } });
    v.osc({ f: 58, a: 0.1, d: 0.5, g: 0.35, am: { rate: 29, depth: 0.6 } });
  } },
  evolve: { label: 'Arma evoluiu', group: 'alert', gap: 0.5, flat: true, make(v) {
    v.noise({ f: 400, to: 5200, q: 2, a: 0.45, d: 0.15, sweep: 0.5, g: 0.5 });
    for (const f of [698, 880, 1047, 1397, 1760]) v.osc({ type: 'sawtooth', f, lp: 3400, at: 0.5, a: 0.008, hold: 0.25, d: 1.1, g: 0.11 });
    v.osc({ f: 87, at: 0.5, a: 0.004, d: 1, g: 0.55 });
    v.noise({ type: 'highpass', f: 5200, to: 9000, at: 0.5, a: 0.01, d: 0.9, g: 0.12 });
  } },
  victory: { label: 'Vitória', group: 'alert', gap: 3, pri: 3, flat: true, make(v) {
    // três acordes largos de metal, com o grave por baixo; o último fica
    [[[175, 698, 880, 1047], 0, 0.35], [[196, 784, 988, 1175], 0.5, 0.35], [[131, 784, 1047, 1319, 1568], 1, 1.7]].forEach(([notes, at, d]) => {
      for (const f of notes) v.osc({ type: 'sawtooth', f, lp: f < 220 ? 700 : 2800, at, a: 0.015, hold: 0.15, d, g: 0.12 });
      v.osc({ f: notes[0] / 2, at, a: 0.004, d, g: 0.4 });
    });
    v.noise({ type: 'highpass', f: 4000, to: 9000, at: 1, a: 0.01, d: 1.4, g: 0.14 });
  } },

  // ---- sorteio do baú (tela em web/chest.mjs): toca com o jogo pausado ----
  // `size`: 1 no baú de elite, 2 no de chefe. `rarity`: 0 nível a mais, 1 item novo, 2 nível máximo, 3 evolução.
  // `warm`: as medidas que ficam prontas de antemão.
  chest: { label: 'Baú: abrindo', group: 'chest', gap: 0.3, pri: 2, flat: true, warm: [{ size: 1 }, { size: 2 }], make(v, { size = 1 }) {
    const big = size > 1, at = big ? 0.88 : 0.55;   // a hora em que a tampa abre na tela
    v.noise({ f: 2600, q: 2, a: 0.001, d: 0.04, g: 0.4 });
    if (big) { v.noise({ f: 1900, q: 2, at: 0.3, a: 0.001, d: 0.05, g: 0.45 }); v.osc({ f: 82, to: 41, a: 0.003, d: 0.5, g: 0.5 }); }
    v.osc({ type: 'sawtooth', f: 84, to: big ? 165 : 128, lp: 700, at: 0.05, a: at * 0.7, d: at * 0.4, g: 0.26, am: { rate: 24, depth: 0.7 } });
    // quinta aberta, sem dizer ainda se é alegre: a resposta vem do sorteio
    for (const f of big ? [110, 165, 880, 1319, 1760] : [880, 1319]) v.osc({ type: f < 200 ? 'sawtooth' : 'triangle', f, lp: f < 200 ? 800 : undefined, at, a: 0.012, hold: 0.08, d: big ? 1 : 0.55, g: f < 200 ? 0.2 : 0.13 });
    v.noise({ type: 'highpass', f: 4500, to: 9000, at, a: 0.03, d: big ? 0.9 : 0.45, g: big ? 0.12 : 0.07 });
    if (big) v.osc({ f: 73, to: 36, at, a: 0.004, d: 0.8, g: 0.6 });
  } },
  // `seconds`: até a última coluna parar
  lootSpin: { label: 'Baú: colunas girando', group: 'chest', gap: 0.3, pri: 3, flat: true, fit: true, warm: [2, 2.75, 3.5, 4.5].map(seconds => ({ seconds })), make(v, { seconds = 3 }) {
    for (const [at, speed] of spinTicks(seconds)) v.noise({ f: 1500 + 1100 * speed, q: 5, at, a: 0.001, d: 0.022, g: 0.5 });
    v.noise({ f: 380, to: 900, q: 1.2, a: seconds * 0.2, hold: seconds * 0.25, d: seconds * 0.5, sweep: seconds * 0.25, g: 0.1 });
  } },
  // `step`: a coluna, de 0 a 4. O prêmio soa junto da parada, e o peso dele diz o que saiu
  lootStop: { label: 'Baú: coluna parou', group: 'chest', gap: 0.03, pri: 2, flat: true, warm: REEL.flatMap((_, step) => [0, 1, 2, 3].map(rarity => ({ step, rarity }))), make(v, { step = 0, rarity = 0 }) {
    const f = REEL[step];
    v.osc({ f: 150, to: 62, a: 0.001, d: 0.09 + 0.03 * rarity, g: 0.2 + 0.16 * rarity });
    v.noise({ f: 1900, q: 1.5, a: 0.001, d: 0.03, g: 0.3 });
    v.osc({ type: 'triangle', f, a: 0.002, d: 0.24 + 0.1 * rarity, g: rarity ? 0.24 : 0.17 });
    v.osc({ f: f * 2, a: 0.002, d: 0.2, g: 0.07 });
    if (rarity === 1) {
      for (const [k, at] of [[1.5, 0.06], [2, 0.12]]) v.osc({ type: 'triangle', f: f * k, at, a: 0.003, d: 0.45, g: 0.13 });
      v.osc({ type: 'triangle', f: f / 4, at: 0.03, a: 0.01, d: 0.5, g: 0.2 });
    }
    if (rarity === 2) {
      for (const [k, at] of [[1.5, 0.05], [2, 0.1], [3, 0.15], [4, 0.2]]) v.osc({ type: 'triangle', f: f * k, at, a: 0.003, d: 0.7, g: 0.16 });
      for (const k of [0.25, 0.375, 0.5]) v.osc({ type: 'sawtooth', f: f * k, lp: 1500, at: 0.03, a: 0.01, hold: 0.22, d: 0.75, g: 0.22 });
      v.noise({ type: 'highpass', f: 5000, to: 8500, at: 0.1, a: 0.02, d: 0.45, g: 0.08 });
    }
    // evolução: a pancada e uma subida que prende a respiração até `lootEvolve`, 0,35 s depois
    if (rarity === 3) {
      v.osc({ f: 110, to: 32, a: 0.002, d: 0.6, g: 0.6 });
      v.noise({ f: 500, to: 5200, q: 2, at: 0.04, a: 0.28, d: 0.08, sweep: 0.3, g: 0.5 });
    }
  } },
  lootEvolve: { label: 'Baú: evolução em destaque', group: 'chest', gap: 0.3, pri: 3, flat: true, make(v) {
    // Fá, Sol e Lá maior: o brilho que a trilha, em Lá menor, nunca dá
    v.osc({ f: 110, to: 32, a: 0.002, d: 0.9, g: 0.8 });
    v.noise({ type: 'lowpass', f: 2400, to: 90, a: 0.002, d: 0.4, g: 0.45 });
    [[[349, 698, 880, 1047], 0, 0.1, 0.12], [[392, 784, 988, 1175], 0.17, 0.1, 0.12], [[220, 554, 880, 1109, 1319, 1760], 0.34, 0.35, 1.2]].forEach(([notes, at, hold, d]) => {
      for (const f of notes) v.osc({ type: 'sawtooth', f, lp: 3000, at, a: 0.008, hold, d, g: 0.13 });
    });
    v.osc({ f: 55, at: 0.34, a: 0.004, hold: 0.2, d: 1, g: 0.6 });
    for (let i = 0; i < 8; i++) v.osc({ type: 'triangle', f: [1760, 2217, 2637, 3520][i & 3] * (i > 3 ? 1.5 : 1), at: 0.41 + i * 0.07, a: 0.001, d: 0.4, g: 0.07 });
    v.noise({ type: 'highpass', f: 5000, to: 9500, at: 0.34, a: 0.01, d: 1.2, g: 0.14 });
  } },
  // cala o que sobrou do sorteio e fecha: é também o som de quem pulou. `rarity`: a do melhor item
  lootEnd: { label: 'Baú: resumo', group: 'chest', gap: 0.3, pri: 3, flat: true, warm: [0, 1, 2, 3].map(rarity => ({ rarity })), make(v, { rarity = 0 }) {
    // Sol e Dó maior, onde a cadeia também descansa
    for (const f of [392, 587, 784]) v.osc({ type: 'triangle', f, a: 0.006, d: 0.22, g: 0.13 });
    for (const f of [523, 784, 1047, 262, 1568].slice(0, 3 + Math.min(2, rarity))) v.osc({ type: 'triangle', f, at: 0.16, a: 0.006, hold: 0.06, d: 0.7 + 0.25 * rarity, g: 0.13 });
    v.osc({ f: 131, to: 65, at: 0.16, a: 0.005, d: 0.5, g: 0.25 + 0.08 * rarity });
  } },

  // ---- arsenal: um som por forma de ataque ----
  // Grupo próprio, com poucas vozes: seis armas atirando sozinhas roubam voz umas das outras, nunca dos estouros.
  // São curtos e baixos; o que fica ligado (serra, feixe, jato, aura) é som contínuo, em LOOPS.
  lance: { label: 'Lança de gelo', group: 'arms', gap: 0.16, make(v) {
    v.noise({ f: 5200, to: 1700, q: 2, a: 0.004, d: 0.2, g: 0.3 });
    v.osc({ type: 'triangle', f: 3100, to: 1900, a: 0.002, d: 0.16, g: 0.1 });
  } },
  boomerang: { label: 'Bumerangue saindo', group: 'arms', gap: 0.2, make(v) {
    v.noise({ f: 900, to: 1700, q: 2.5, a: 0.03, d: 0.36, g: 0.8, am: { rate: 15, depth: 0.95 } });
  } },
  shotgun: { label: 'Escopeta', group: 'arms', gap: 0.12, make(v) {
    v.noise({ type: 'lowpass', f: 3400, to: 160, a: 0.001, d: 0.17, g: 0.62 });
    v.osc({ f: 175, to: 48, a: 0.001, d: 0.12, g: 0.5 });
    v.noise({ f: 1900, q: 3, at: 0.21, a: 0.002, d: 0.035, g: 0.16 });
    v.noise({ f: 1500, q: 3, at: 0.3, a: 0.002, d: 0.04, g: 0.16 });
  } },
  turret: { label: 'Torreta atirando', group: 'arms', gap: 0.11, pri: 0, make(v) {
    v.noise({ f: 1700 + v.rnd() * 500, q: 1.2, a: 0.001, d: 0.045, g: 0.3 });
    v.osc({ type: 'square', f: 180, to: 80, lp: 900, a: 0.001, d: 0.045, g: 0.2 });
  } },
  swarm: { label: 'Revoada de mísseis', group: 'arms', gap: 0.2, make(v) {
    for (let i = 0; i < 4; i++) v.noise({ f: 1500 + v.rnd() * 900, to: 3600, q: 2.5, at: i * 0.045, a: 0.008, d: 0.13, g: 0.22 });
  } },
  swarmBlast: { label: 'Míssil do enxame estourando', group: 'pops', gap: 0.09, pri: 0, make(v, { count }) {
    const k = many(count);
    v.noise({ type: 'lowpass', f: 1600, to: 110, a: 0.001, d: 0.12 + 0.08 * k, g: 0.42 + 0.2 * k });
    v.osc({ f: 140, to: 48, a: 0.001, d: 0.1 + 0.08 * k, g: 0.34 + 0.2 * k });
  } },
  roll: { label: 'Bola de piche rolando', group: 'arms', gap: 0.3, make(v) {
    v.noise({ type: 'lowpass', f: 210, to: 130, a: 0.08, hold: 0.25, d: 0.5, g: 0.38, am: { rate: 8, depth: 0.8 } });
    v.osc({ f: 68, to: 52, a: 0.05, hold: 0.2, d: 0.4, g: 0.17 });
  } },
  machine: { label: 'Máquina ou armadilha posta no chão', group: 'arms', gap: 0.14, make(v) {
    v.osc({ f: 130, to: 60, a: 0.001, d: 0.09, g: 0.4 });
    v.noise({ f: 2100, q: 4, at: 0.05, a: 0.001, d: 0.04, g: 0.3 });
    v.noise({ f: 2700, q: 4, at: 0.12, a: 0.001, d: 0.05, g: 0.26 });
  } },
  timer: { label: 'Bomba-relógio contando', group: 'arms', gap: 0.3, make(v) {
    // seis tiques cada vez mais juntos: a contagem de dois segundos
    for (const at of [0, 0.5, 0.9, 1.22, 1.48, 1.68, 1.82]) v.osc({ type: 'square', f: 1850, lp: 4200, at, a: 0.001, d: 0.03, g: 0.13 });
  } },
  timebomb: { label: 'Bomba-relógio estourando', group: 'boom', gap: 0.1, pri: 2, make(v, { radius = 150, count }) {
    blast(v, radius, count); v.osc({ f: 62, to: 26, a: 0.004, d: 0.75, g: 0.6 });
  } },
  discharge: { label: 'Cerca descarregando', group: 'arms', gap: 0.2, level: 1.3, pri: 2, make(v) {
    v.noise({ f: 4600, to: 700, q: 1.2, a: 0.001, d: 0.3, g: 0.55, am: { rate: 47, depth: 0.9 } });
    v.osc({ type: 'sawtooth', f: 98, to: 45, lp: 1600, a: 0.001, d: 0.35, g: 0.36, am: { rate: 50, depth: 0.8 } });
  } },
  frost: { label: 'Aura estalando', group: 'arms', gap: 0.3, level: 1.3, pri: 2, make(v) {
    v.noise({ type: 'highpass', f: 2400, to: 7000, a: 0.002, d: 0.3, g: 0.34 });
    for (let i = 0; i < 6; i++) v.osc({ f: 1700 + v.rnd() * 2600, at: i * 0.02, a: 0.001, d: 0.12 + v.rnd() * 0.16, g: 0.1 });
    v.osc({ f: 110, to: 46, a: 0.002, d: 0.22, g: 0.36 });
  } },
  spring: { label: 'Espinhos saltando', group: 'arms', gap: 0.15, level: 1.3, pri: 2, make(v) {
    for (let i = 0; i < 4; i++) v.osc({ type: 'triangle', f: 2300 + v.rnd() * 1500, to: 1700, at: i * 0.012, a: 0.001, d: 0.12, g: 0.11 });
    v.noise({ type: 'lowpass', f: 1100, to: 140, a: 0.001, d: 0.2, g: 0.5 });
  } },
  hit: { label: 'Golpe direto', group: 'arms', gap: 0.13, level: 0.6, pri: 0, make(v, { count }) {
    v.noise({ type: 'lowpass', f: 900, to: 240, a: 0.001, d: 0.06, g: 0.6 + 0.4 * many(count) });
  } },
  crit: { label: 'Acerto crítico', group: 'arms', gap: 0.16, level: 0.8, pri: 0, make(v) {
    v.osc({ type: 'triangle', f: 2090, to: 2650, a: 0.001, d: 0.09, g: 0.16 });
    v.noise({ f: 3600, q: 2, a: 0.001, d: 0.05, g: 0.24 });
  } },
};

/// Armas que ficam ligadas. `f`/`q`/`type`: a cor do ruído; `tone`: um oscilador por baixo; `rate`/`depth`: o giro ou a batida; `g`: volume.
export const LOOPS = {
  saw: { label: 'Serra girando', f: 3100, q: 3, rate: 21, depth: 0.55, g: 0.12, tone: { type: 'sawtooth', f: 138, lp: 900, g: 0.05 } },
  laser: { label: 'Feixe', f: 1900, q: 6, rate: 7, depth: 0.2, g: 0.06, tone: { type: 'sawtooth', f: 92, lp: 1500, g: 0.11 } },
  embers: { label: 'Brasas', f: 700, q: 0.7, type: 'lowpass', rate: 5.5, depth: 0.5, g: 0.15 },
  sprinkler: { label: 'Aspersor', f: 1500, q: 0.8, rate: 4.2, depth: 0.7, g: 0.13 },
  storm: { label: 'Chuva', f: 4200, q: 0.5, type: 'highpass', rate: 0.6, depth: 0.2, g: 0.045 },
  fence: { label: 'Cerca elétrica', f: 3400, q: 5, rate: 50, depth: 0.9, g: 0.06, tone: { type: 'square', f: 100, lp: 700, g: 0.05 } },
  aura: { label: 'Aura de gelo', f: 5600, q: 6, rate: 1.7, depth: 0.6, g: 0.07 },
};

// ---- cadeia ----

/// O tique enquanto o contador anda dentro da faixa: mesma nota, mais forte perto da próxima.
export function chainTick(v, part, f) {
  v.osc({ type: 'triangle', f, a: 0.002, d: 0.085, g: 0.13 + 0.09 * part });
  v.osc({ f: f * 2, a: 0.002, d: 0.05, g: 0.04 + 0.05 * part });
}

/// O degrau de uma faixa para a outra.
export function chainUp(v, tier, f) {
  const g = 0.42 + 0.03 * tier;
  v.osc({ type: 'triangle', f, a: 0.003, d: 0.34, g });
  v.osc({ f: f * 2, a: 0.003, d: 0.24, g: g * 0.45 });
  v.osc({ f: f * 3, a: 0.002, d: 0.14, g: g * 0.05 * tier });
}

/// O prêmio do fim: Dó maior subindo, com uma nota a mais, mais corpo e mais cauda a cada faixa.
export function chainReward(v, tier) {
  const notes = [0, 4, 7, 12, 16, 19].slice(0, tier + 1).map(n => 523.25 * 2 ** (n / 12));
  notes.forEach((f, i) => {
    const end = i === notes.length - 1;
    v.osc({ type: 'triangle', f, at: i * 0.07, a: 0.003, d: end ? 0.3 + 0.2 * tier : 0.25, g: 0.17 + 0.025 * tier });
    v.osc({ f: f * 2, at: i * 0.07, a: 0.003, d: 0.2, g: 0.05 });
  });
  const at = (notes.length - 1) * 0.07;
  if (tier >= 2) v.osc({ type: 'triangle', f: 261.6, at, a: 0.01, d: 0.3 + 0.2 * tier, g: 0.05 * tier });
  if (tier >= 3) v.osc({ type: 'triangle', f: 392, at, a: 0.01, d: 0.3 + 0.2 * tier, g: 0.04 * tier });
  if (tier >= 4) v.noise({ type: 'highpass', f: 4000, to: 9000, at, a: 0.02, d: 0.25 * tier, g: 0.05 * (tier - 2) });
  if (tier >= 5) v.osc({ f: 131, to: 65.4, at, a: 0.005, d: 1.1, g: 0.5 });
}
