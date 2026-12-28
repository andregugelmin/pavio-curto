// Ligação com a simulação real, no formato de `layout.blood` e `web/sim.mjs`.
// É o único arquivo desta pasta que conhece o formato. O início e o passo de cada seção vêm do
// cabeçalho; aqui ficam só os nomes dos campos.

import { H, Z, KIND, HIVELING, ITEMS, ITEM_IDS, OVER, STEP } from '../sim.mjs';
import { EFFECT_LAYOUT, BOLT_LIFE, EFFECT_LIFE } from '../effects.mjs';

const FIELDS = {
  missiles: { x: 0, y: 1, vx: 2, vy: 3 },
  particles: { x: 0, y: 1, vx: 2, vy: 3, life: 4, lifeMax: 5, kind: 6 },
  barrels: { x: 0, y: 1, fuse: 2, kind: 6 },
  throws: { x: 0, y: 1, vx: 2, vy: 3, time: 4, kind: 5 },
  flashes: { x: 0, y: 1, age: 2, radius: 3 },
  puddles: { x: 0, y: 1, time: 2, radius: 3, kind: 4 },
  orbs: { x: 0, y: 1, value: 2, pull: 3 },
  picks: { x: 0, y: 1, kind: 2 },
  mines: { x: 0, y: 1, arming: 2 },
  bombs: { x: 0, y: 1, time: 2 },
  spits: { x: 0, y: 1, vx: 2, vy: 3 },
  clouds: { x: 0, y: 1, time: 2, radius: 3 },
  shards: { x: 0, y: 1, vx: 2, vy: 3 },
};
const DRONE = 4; // posição do drone na lista de itens
const GUNS = ITEMS.flatMap((item, i) => item.slot === 'detonador' ? [i] : []);

/// Opções de `createRenderer` para uma simulação já criada.
export function optionsFromSim(sim) {
  const layout = { zombies: { stride: sim.ZS, fields: { x: Z.x, y: Z.y, kx: Z.kx, ky: Z.ky, hp: Z.hp, kind: Z.kind, state: Z.state, stateTime: Z.stateT, age: Z.age, fuse: Z.fuse, phase: Z.phase, elite: Z.elite, buried: Z.aux, haste: Z.haste } }, ...EFFECT_LAYOUT };
  for (const name in FIELDS) layout[name] = { stride: sim.sections[name].stride, fields: FIELDS[name] };
  const kinds = Object.keys(KIND).sort((a, b) => KIND[a] - KIND[b]);
  kinds[HIVELING] = 'hiveling';
  return {
    layout,
    step: STEP,
    world: { w: sim.info.worldW, h: sim.info.worldH },
    // KIND usa os mesmos nomes do módulo de desenho, na ordem dos números da simulação
    kinds,
    // no campo do arremesso, a simulação guarda o número do item; o do míssil é um pedaço da Fragmentação
    throwKinds: ITEM_IDS.map(id => ({ missile: 'shell', barrel: 'barrel', cryo: 'cryo', cocktail: 'cocktail', charge: 'charge', mortar: 'shell' })[id] ?? 'can'),
    // 0 galão, 1 rastro, 2 fogo, 3 gelo da Nevasca, 4 gosma do Gordo; o vapor vem em seção própria
    puddleKinds: ['oil', 'oil', 'fire', 'ice', 'goo', 'steam'],
    eliteSize: sim.info.eliteSize, flameAngle: sim.info.flameAngle, boltLife: BOLT_LIFE, flashLife: EFFECT_LIFE,
  };
}

/// Só as seções do mundo, para `stamp`.
export function sectionsFromSim(sim, frame) {
  for (const name in FIELDS) {
    const s = sim.sections[name], to = frame[name] ??= {};
    to.data = sim.w; to.offset = s.base; to.count = sim.w[s.count];
  }
  return frame;
}

/// Monta os quadros de uma partida, com o jogador e o drone entre os dois últimos estados desenhados.
export class SimFrames {
  #was; #now; #steps = 1;
  constructor(sim) { this.sim = sim; this.frame = {}; }

  /// Partida nova: não há estado anterior.
  reset() { this.#was = this.#now = null; this.#steps = 1; }

  /// `shake`: tremor da câmera, em unidades do mapa. O da simulação não entra: feel.mjs já o leu e limitou.
  /// `steps`: passos dados desde o quadro anterior. `alpha`: fração já decorrida do passo seguinte.
  next({ time, steps, alpha, zoom, calm, shake = 0 }) {
    const { sim, frame } = this, w = sim.w, dead = w[H.over] === OVER.dead;
    if (steps > 0 || !this.#now) {
      this.#was = this.#now;
      this.#now = [w[H.px], w[H.py], w[H.droneX], w[H.droneY]];
      this.#steps = Math.max(1, steps);
    }
    const now = this.#now, was = this.#was ?? now, k = Math.max(0, 1 - (1 - alpha) / this.#steps);
    const between = i => Math.abs(now[i] - was[i]) > 100 * this.#steps ? now[i] : was[i] + (now[i] - was[i]) * k;
    const x = between(0), y = between(1);
    Object.assign(frame, {
      time, steps, alpha, calm, dt: 0, // o chão é marcado a cada passo, por `stamp`
      furyAge: sim.info.furyAge,
      camera: { x, y, zoom, shake },
      player: { x, y, angle: w[H.aim], hurt: w[H.hurt] > 0, oiled: w[H.inOil] > 0, dead,
        character: sim.config?.character, weapon: ITEM_IDS[GUNS.find(i => sim.level(i))], moving: Math.hypot(w[H.pvx], w[H.pvy]) > 12 },
      drone: !dead && sim.level(DRONE) ? { x: between(2), y: between(3) } : null,
      bait: w[H.baitT] > 0 ? { x: w[H.baitX], y: w[H.baitY], radius: sim.info.baitRadius, left: w[H.baitT] / sim.info.baitTime } : null,
      zombies: { data: sim.z, offset: 0, count: w[H.nz] },
    });
    return sectionsFromSim(sim, frame);
  }
}
