// Dos eventos das reações e das armas para o desenho: anéis, lascas e raios que vivem uma fração de
// segundo. A simulação só diz que aconteceu; aqui fica o tempo de vida. Quem desenha é render/.
import { SHOT_HEIGHT } from './render/horde.mjs';
import { ARM, H, BOSS, CHARGE, EVENT, ITEM_IDS, KIND, OVER, STEP } from './sim.mjs';

/// Valores do campo `kind` da seção `effects`, os mesmos de FLASH_FS em render/shaders.mjs.
export const EFFECT = { plasma: 1, shatter: 2, vapor: 3, short: 4, tar: 5, superconductor: 6, cryo: 7, drum: 8, flame: 9, elite: 10, howl: 11, clean: 12, slam: 13, plate: 14, dig: 15, cluster: 16 };
/// Valores do campo `kind` da seção `signs`, os de SIGN_FS.
const SIGN = { lane: 1, stomp: 2, plates: 3, reach: 4 };
/// O que cada anel solta no ar: a receita em BURSTS (render/fx.mjs).
const BURST = { [EFFECT.plasma]: 'plasma', [EFFECT.shatter]: 'shatter', [EFFECT.vapor]: 'vapor', [EFFECT.short]: 'short', [EFFECT.superconductor]: 'superconductor', [EFFECT.cryo]: 'cryo', [EFFECT.flame]: 'flame', [EFFECT.elite]: 'elite', [EFFECT.slam]: 'slam', [EFFECT.plate]: 'plate', [EFFECT.dig]: 'dig' };
const MAX_BURSTS = 16;
// reações miúdas que saem às centenas numa cadeia: uma por pedaço do mapa a cada `wait` segundos já conta a história
const CROWDED = { plasma: [0.2, 90], shatter: [0.2, 80], vapor: [0.4, 120], short: [0.22, 80], tar: [0.3, 80], superconductor: [0.25, 90], howl: [0.5, 420] };
export const EFFECT_LIFE = 0.4, BOLT_LIFE = 0.22;
// tetos: numa cadeia de milhares o olho não separa mais que isto, e os novos tomam o lugar dos antigos
const MAX_EFFECTS = 600, MAX_BOLTS = 300, STRIDE = 7;
const MISSILE = ITEM_IDS.indexOf('missile'), MORTAR = ITEM_IDS.indexOf('mortar'), POWDER = ITEM_IDS.indexOf('powder'), STORM = ITEM_IDS.indexOf('storm'), FLAME = ITEM_IDS.indexOf('flame'), TESLA = ITEM_IDS.indexOf('tesla');
// golpe direto sai às centenas: por quadro, só estes acendem
const MAX_HITS = 7;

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
  signs: { stride: STRIDE, fields: { x: 0, y: 1, angle: 2, kind: 3, part: 4, radius: 5, width: 6 } },
};

export function createEffects() {
  const effects = list(MAX_EFFECTS), bolts = list(MAX_BOLTS), targets = list(64), signs = list(32);
  // o que o último aviso disse: quanto falta quando ele começa e até onde alcança
  const charge = { time: 1, reach: 640 }, stomp = { time: 1, reach: 170 };
  let bursts = [], shots = [], soft = [], hits = 0, widest = 0, sim;
  const last = new Map();
  const burst = (kind, x, y, r, angle = 0) => { if (bursts.length < MAX_BURSTS) bursts.push({ kind, x, y, r, angle }); };
  const crowded = Object.fromEntries(Object.entries(CROWDED).map(([k, v]) => [EFFECT[k], v]));
  const ring = (x, y, kind, radius, rate = 1, angle = 0) => {
    const c = crowded[kind];
    if (c) { const key = kind * 1e6 + Math.floor(x / c[1]) * 1e3 + Math.floor(y / c[1]), t = sim.w[H.time]; if (t - (last.get(key) ?? -9) < c[0]) return; last.set(key, t); }
    effects.add(x, y, angle, kind, 0, radius, rate); if (BURST[kind]) burst(BURST[kind], x, y, radius, angle);
  };
  /// Tiro: na mão, o recuo e o clarão da arma; no automático, só o clarão, para a mão não dar coice à toa.
  const shoot = (x, y, angle, id) => { if (ITEM_IDS[sim.fireItem] === id) shots.push([x, y, angle, id]); else burst('puff', x + Math.cos(angle) * 20, y + Math.sin(angle) * 14 - 12, 20, angle); };
  /// O que cada arma automática solta ao disparar (evento `weapon`).
  const fired = {
    lance: (x, y, a) => burst('frostShot', x, y, 30, a), shotgun: (x, y, a) => { burst('shotgun', x, y, 90, a); if (sim.level(ITEM_IDS.indexOf('shotgun')) >= 3) burst('shotgun', x, y, 90, a + Math.PI); },
    turret: (x, y, a) => burst('tick', x + Math.cos(a) * 26, y + Math.sin(a) * 18 - 17, 14, a), swarm: (x, y, a) => burst('puff', x, y - 12, 34, a), tarball: (x, y, a) => burst('puff', x, y, 40, a),
    boomerang: (x, y, a) => burst('puff', x, y - 10, 12, a), firewall: (x, y, a) => { for (const d of [0, 0.5, -0.5]) burst('flame', x, y, 150, a + d); },
  };
  /// O raio sai da nuvem mais perto de onde caiu; o da Tempestade, do alto.
  function cloudOver(x, y) {
    const { w } = sim, s = sim.sections.arms; let best = 260, from = null;
    for (let i = 0; i < w[s.count]; i++) { const o = s.base + i * s.stride, d = Math.hypot(w[o] - x, w[o + 1] - y); if (w[o + ARM.item] === STORM && d < best) { best = d; from = [w[o] + (x - w[o]) * 0.4, w[o + 1] - 118]; } }
    return from;
  }
  /// Explosão de arma que dispara sozinha: o desenho a contém, para a cadeia continuar sendo o espetáculo.
  const quiet = (...ids) => (x, y) => { if (!ids.includes(ITEM_IDS[sim.fireItem]) && !ids.includes(ITEM_IDS[sim.prepItem])) soft.push([x, y]); };
  const on = {
    [EVENT.missileBlast]: (x, y, r) => {
      // o míssil é o estouro grande; os pedaços dele, os pequenos
      widest = Math.max(widest * 0.998, r);
      if (!sim.evolved(MISSILE) || r < widest * 0.8) return quiet('missile', 'mortar')(x, y);
      ring(x, y, EFFECT.cluster, r * 1.5, 0.9); burst('cluster', x, y, r);
    },
    [EVENT.mortarBlast]: quiet('mortar'), [EVENT.swarmBlast]: quiet('swarm'), [EVENT.mineBlast]: quiet('mines'),
    [EVENT.droneBlast]: quiet('drone'), [EVENT.barrelBlast]: quiet('barrel'), [EVENT.chargeBlast]: quiet('charge'),
    [EVENT.missile]: (x, y, angle) => shoot(x, y, angle, 'missile'),
    [EVENT.weapon]: (x, y, item, angle) => fired[ITEM_IDS[item]]?.(x, y, angle),
    [EVENT.summon]: (x, y) => burst('puff', x, y, 30),
    [EVENT.expire]: (x, y, item, r) => { const id = ITEM_IDS[item]; if (id === 'tarball') { burst('oil', x, y, r * 2); burst('puff', x, y, r * 1.4); } else if (id !== 'spikes') burst('smoke', x, y, 34); },
    [EVENT.strike]: (x, y) => { if (hits++ < MAX_HITS) burst('hit', x, y - 12, 14); },
    [EVENT.crit]: (x, y) => { if (hits++ < MAX_HITS + 3) burst('crit', x, y - 16, 30); },
    [EVENT.discharge]: (x, y, r, item) => { const ice = ITEM_IDS[item] === 'aura'; ring(x, y, ice ? EFFECT.cryo : EFFECT.short, r, 0.8); if (!ice) burst('discharge', x, y, r); },
    [EVENT.spring]: (x, y, r) => burst('spring', x, y, r),
    [EVENT.timebombBlast]: (x, y, r) => ring(x, y, EFFECT.slam, r * 1.25, 0.9),
    [EVENT.throw]: (x, y, item) => { if (item === MORTAR && sim.fireItem === MORTAR) shots.push([x, y, null, 'mortar']); },
    [EVENT.oilPool]: (x, y, r) => burst('oil', x, y, r),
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
    [EVENT.flame]: (x, y, angle, reach) => { if (!sim.evolved(FLAME)) return ring(x, y, EFFECT.flame, reach, 2.4, angle); effects.add(x, y, angle, EFFECT.flame, 0, reach, 2.4); burst('napalm', x, y, reach, angle); },
    [EVENT.tesla]: (x, y, angle, length) => { shoot(x, y, angle, 'tesla'); bolts.add(x + Math.cos(angle) * 26, y + Math.sin(angle) * 18 - SHOT_HEIGHT, x + Math.cos(angle) * length, y + Math.sin(angle) * length - SHOT_HEIGHT, 0, sim.evolved(TESLA) ? 3.2 : 2); },
    [EVENT.arc]: (x, y, tx, ty) => bolts.add(x, y, tx, ty, 0, 1),
    // o raio da Tempestade cai de cima
    [EVENT.bolt]: (x, y) => { const [fx, fy] = cloudOver(x, y) ?? [x + 40, y - 260]; bolts.add(fx, fy, x, y, 0, 2); burst('short', x, y, 40); },
    [EVENT.howl]: (x, y, r) => ring(x, y, EFFECT.howl, r, 0.6),
    [EVENT.clean]: (x, y, r) => ring(x, y, EFFECT.clean, r, 0.8),
    [EVENT.digWarning]: (x, y, time) => ring(x, y, EFFECT.dig, 44, EFFECT_LIFE / time),
    [EVENT.emerge]: (x, y) => ring(x, y, EFFECT.dig, 34, 2),
    [EVENT.nest]: (x, y) => ring(x, y, EFFECT.slam, 60),
    [EVENT.nestDeath]: (x, y) => ring(x, y, EFFECT.slam, 90),
    [EVENT.boss]: (x, y) => ring(x, y, EFFECT.slam, 320, 0.5),
    [EVENT.bossDeath]: (x, y) => ring(x, y, EFFECT.slam, 420, 0.4),
    [EVENT.split]: (x, y) => ring(x, y, EFFECT.slam, 200, 0.7),
    [EVENT.plate]: (x, y) => ring(x, y, EFFECT.plate, 180, 0.6),
    [EVENT.chargeWarning]: (x, y, angle, time) => { charge.time = time; },
    [EVENT.charge]: (x, y, angle, reach) => { charge.reach = reach; },
    [EVENT.stompWarning]: (x, y, r, time) => { stomp.reach = r; stomp.time = time; },
    [EVENT.stomp]: (x, y, r) => ring(x, y, EFFECT.slam, r, 0.8),
  };
  return {
    /// [x, y] das explosões automáticas do último passo.
    get soft() { return soft; },
    reset() { effects.count = bolts.count = targets.count = 0; bursts = []; shots = []; soft = []; last.clear(); },

    /// Depois de cada passo da simulação.
    listen(world) {
      sim = world; soft.length = 0;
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
      signs.count = 0;
      const { bosses } = sim.sections;
      for (let i = 0; i < w[bosses.count] && w[H.over] === OVER.playing; i++) {
        const o = bosses.base + i * bosses.stride, x = w[o + BOSS.x], y = w[o + BOSS.y], kind = w[o + BOSS.kind];
        const phase = w[o + BOSS.phase], left = w[o + BOSS.phaseT], plates = w[o + BOSS.plates], body = sim.radius(kind);
        if (kind === KIND.butcher && phase === CHARGE.aim) signs.add(x, y, w[o + BOSS.angle], SIGN.lane, 1 - left / charge.time, charge.reach, body + 12);
        if (kind !== KIND.colossus) continue;
        if (plates > 0) { signs.add(x, y, 0, SIGN.reach, 0, sim.info.plateReach); signs.add(x, y, 0, SIGN.plates, 0, body * 1.42, plates); }
        if (phase) signs.add(x, y, 0, SIGN.stomp, 1 - left / stomp.time, stomp.reach);
      }
      // o que nasceu desde o último quadro: sai uma vez só
      Object.assign(frame, { effects, bolts, targets, signs, bursts, shots });
      bursts = []; shots = []; hits = 0;
      return frame;
    },
  };
}
