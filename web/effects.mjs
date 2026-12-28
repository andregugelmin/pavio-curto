// Dos eventos das reações e das armas para o desenho: anéis, lascas e raios que vivem uma fração de
// segundo. A simulação só diz que aconteceu; aqui fica o tempo de vida. Quem desenha é render/.
import { H, EVENT, ITEM_IDS, STEP } from './sim.mjs';

/// Valores do campo `kind` da seção `effects`, os mesmos de FLASH_FS em render/shaders.mjs.
export const EFFECT = { plasma: 1, shatter: 2, vapor: 3, short: 4, tar: 5, superconductor: 6, cryo: 7, drum: 8, flame: 9, elite: 10 };
export const EFFECT_LIFE = 0.4, BOLT_LIFE = 0.22;
// tetos: numa cadeia de milhares o olho não separa mais que isto, e os novos tomam o lugar dos antigos
const MAX_EFFECTS = 600, MAX_BOLTS = 300, STRIDE = 7;
const MORTAR = ITEM_IDS.indexOf('mortar'), POWDER = ITEM_IDS.indexOf('powder');

/// Lista de tamanho fixo em Float32Array, no formato das seções da simulação.
function list(max) {
  const data = new Float32Array(max * STRIDE);
  let next = 0;
  return {
    data, offset: 0, count: 0,
    add(...v) {
      const i = this.count < max ? this.count++ : next = (next + 1) % max;
      data.fill(0, i * STRIDE, i * STRIDE + STRIDE);
      data.set(v, i * STRIDE);
    },
    /// Soma `rate * STEP` à idade (campo 4) e tira quem passou de `life`. O ritmo de cada um está no campo 6.
    age(life) {
      for (let i = this.count - 1; i >= 0; i--) {
        const o = i * STRIDE;
        if ((data[o + 4] += STEP * (data[o + 6] || 1)) < life) continue;
        this.count--;
        data.copyWithin(o, this.count * STRIDE, this.count * STRIDE + STRIDE);
      }
    },
  };
}

/// Como o desenho lê as listas daqui.
export const EFFECT_LAYOUT = {
  effects: { stride: STRIDE, fields: { x: 0, y: 1, angle: 2, kind: 3, age: 4, radius: 5 } },
  bolts: { stride: STRIDE, fields: { x: 0, y: 1, x2: 2, y2: 3, age: 4, power: 5 } },
  targets: { stride: STRIDE, fields: { x: 0, y: 1, time: 4, radius: 5 } },
};

export function createEffects() {
  const effects = list(MAX_EFFECTS), bolts = list(MAX_BOLTS), targets = list(64);
  const ring = (x, y, kind, radius, rate = 1, angle = 0) => effects.add(x, y, angle, kind, 0, radius, rate);
  const on = {
    [EVENT.plasma]: (x, y, r) => ring(x, y, EFFECT.plasma, r),
    [EVENT.shatter]: (x, y, r) => ring(x, y, EFFECT.shatter, r),
    [EVENT.vapor]: (x, y, r) => ring(x, y, EFFECT.vapor, r, 0.7),
    [EVENT.shortCircuit]: (x, y) => ring(x, y, EFFECT.short, 26),
    [EVENT.tar]: (x, y) => ring(x, y, EFFECT.tar, 20),
    [EVENT.superconductor]: (x, y) => ring(x, y, EFFECT.superconductor, 46),
    [EVENT.cryoBlast]: (x, y, r) => ring(x, y, EFFECT.cryo, r, 0.8),
    // o tambor varre a tela inteira, mais devagar
    [EVENT.drum]: (x, y) => ring(x, y, EFFECT.drum, 950, 0.5),
    [EVENT.elite]: (x, y) => ring(x, y, EFFECT.elite, 90, 0.5),
    [EVENT.eliteDeath]: (x, y) => ring(x, y, EFFECT.elite, 120, 0.6),
    // dez jatos por segundo: cada um dura pouco mais que o intervalo
    [EVENT.flame]: (x, y, angle, reach) => ring(x, y, EFFECT.flame, reach, 2.4, angle),
    [EVENT.tesla]: (x, y, angle, length) => bolts.add(x, y, x + Math.cos(angle) * length, y + Math.sin(angle) * length, 0, 2),
    [EVENT.arc]: (x, y, tx, ty) => bolts.add(x, y, tx, ty, 0, 1),
  };
  return {
    reset() { effects.count = bolts.count = targets.count = 0; },

    /// Depois de cada passo da simulação.
    listen(sim) {
      effects.age(EFFECT_LIFE); bolts.age(BOLT_LIFE);
      sim.eachEvent((type, x, y, value, extra) => on[type]?.(x, y, value, extra));
    },

    /// Põe as listas no quadro a desenhar.
    into(frame, sim) {
      const { w } = sim, { throws } = sim.sections;
      targets.count = 0;
      const level = sim.level(MORTAR);
      if (level) {
        const r = sim.stat(MORTAR, level, 0) * (1 + sim.stat(POWDER, sim.level(POWDER), 0)) * (sim.config?.bonus?.blastRadius ?? 1);
        for (let i = 0; i < w[throws.count]; i++) {
          const o = throws.base + i * throws.stride, left = w[o + 4];
          if (w[o + 5] === MORTAR) targets.add(w[o] + w[o + 2] * left, w[o + 1] + w[o + 3] * left, 0, 0, left, r);
        }
      }
      return Object.assign(frame, { effects, bolts, targets });
    },
  };
}
