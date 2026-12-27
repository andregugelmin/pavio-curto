// Ligação com a simulação real, no formato do marco 1a (`layout.blood`, `web/sim.mjs`).
// É o único arquivo desta pasta que conhece o formato. O início e o passo de cada seção vêm do
// cabeçalho; aqui ficam só os nomes dos campos.

import { H, Z } from '../sim.mjs';

const FIELDS = {
  missiles: { x: 0, y: 1, vx: 2, vy: 3 },
  particles: { x: 0, y: 1, vx: 2, vy: 3, life: 4, lifeMax: 5, kind: 6 },
  barrels: { x: 0, y: 1, fuse: 2 },
  throws: { x: 0, y: 1, kind: 5 },
  flashes: { x: 0, y: 1, age: 2, radius: 3 },
  puddles: { x: 0, y: 1, time: 2, radius: 3 },
  orbs: { x: 0, y: 1, value: 2 },
  picks: { x: 0, y: 1, kind: 2 },
  mines: { x: 0, y: 1, arming: 2 },
  bombs: { x: 0, y: 1, time: 2 },
  spits: { x: 0, y: 1, vx: 2, vy: 3 },
};

/// Opções de `createRenderer` para uma simulação já criada.
export function optionsFromSim(sim) {
  const layout = { zombies: { stride: sim.ZS, fields: { x: Z.x, y: Z.y, kind: Z.kind, state: Z.state, stateTime: Z.stateT, age: Z.age, fuse: Z.fuse, phase: Z.phase } } };
  for (const name in FIELDS) layout[name] = { stride: sim.sections[name].stride, fields: FIELDS[name] };
  return {
    layout,
    world: { w: sim.info.worldW, h: sim.info.worldH },
    furyAge: sim.info.furyAge,
    kinds: ['walker', 'runner', 'bloated', 'spitter'],
    // no campo do arremesso, a simulação guarda o número do item: 1 é o galão e 2, o barril
    throwKinds: ['can', 'can', 'barrel'],
  };
}

/// Preenche `frame` (o mesmo objeto a cada quadro) com o estado atual da simulação.
/// `dt` é o tempo simulado desde o último desenho: passos dados x STEP, zero em pausa.
export function frameFromSim(sim, { time, dt, zoom }, frame = {}) {
  const w = sim.w, over = w[H.over] !== 0;
  frame.time = time; frame.dt = dt;
  frame.camera = { x: w[H.px], y: w[H.py], zoom, shake: dt > 0 ? w[H.shake] : 0 };
  frame.player = { x: w[H.px], y: w[H.py], angle: w[H.aim], hurt: w[H.hurt] > 0, oiled: w[H.inOil] > 0, visible: !over };
  frame.drone = !over && sim.level(4) ? { x: w[H.droneX], y: w[H.droneY] } : null;
  frame.bait = w[H.baitT] > 0 ? { x: w[H.baitX], y: w[H.baitY], radius: sim.info.baitRadius, left: w[H.baitT] / sim.info.baitTime } : null;
  frame.zombies = { data: sim.z, offset: 0, count: w[H.nz] };
  for (const name in FIELDS) {
    const s = sim.sections[name];
    frame[name] = { data: w, offset: s.base, count: w[s.count] };
  }
  return frame;
}
