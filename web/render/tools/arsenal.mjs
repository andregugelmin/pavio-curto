// Peças e ícones das armas que disparam sozinhas e das passivas do arsenal ampliado, e as evoluções delas.
// O desenho segue o de things.mjs: frente em +x, chão em z = 0. Aqui entram por `arsenal(kit)`, com os materiais de lá.
import { hex, mixc, noise, step01 } from './sdf.mjs';
import { plain, metal, glow, cloth, DARK, TAU } from './people.mjs';

const ring = (n, fn, from = 0) => { for (let i = 0; i < n; i++) { const a = from + i / n * TAU; fn(Math.cos(a), Math.sin(a), i, a); } };

export function arsenal({ flat, flame, bolt, STEEL, GUN, COPPER, GOLD, RED, WOOD, PAPER, OIL, CYAN, FIRE, HOT, ICE, VOLT }) {
  const TAR = { color: hex('#16131c'), paint: (q, n) => mixc(hex('#0c0a10'), hex('#6d7f96'), step01(0.55, 0.98, n[2] + 0.25 * noise(q[0] * 0.5, q[1] * 0.5, q[2] * 0.5))) };
  const COAL = { color: hex('#ff7a1e'), glow: true, paint: q => { const f = noise(q[0] * 0.75 + 4, q[1] * 0.75, q[2] * 0.75); return f > 0.55 ? hex('#3a1408') : mixc(hex('#ffe07a'), hex('#ff4a12'), step01(0.2, 0.55, f)); } };
  const BLADE = { ...metal('#cdd6dc', { shine: 0.8 }) }, HOTBLADE = glow('#ff8a3a'), CLOUD = c => ({ color: hex(c), paint: (q, n) => mixc(hex(c), hex('#c3cfe6'), 0.55 * step01(0.1, 1, n[2]) * noise(q[0] * 0.15, q[1] * 0.15, q[2] * 0.15)) });

  const pieces = {
    // ---- máquinas ----
    sprinkler(m) { ring(3, (c, s) => m.limb([c * 3, s * 3, 9], [c * 10, s * 10, 0.6], 1.2, 1.5, STEEL), 0.5); m.tube([0, 0, 4], [0, 0, 15], 5.2, plain('#6b58b8', { grime: 0.15 }), { round: 1.4 }); m.ring([0, 0, 8], 5.2, 0.8, GOLD); m.tube([0, 0, 15], [0, 0, 18], 3, GUN, { round: 0.8 }); m.tube([-6, 0, 18.6], [9, 0, 18.6], 1.5, STEEL, { round: 0.4 }); m.tube([8.4, 0, 18.6], [12, 0, 18.6], 2.5, GOLD, { round: 0.5 }); m.ball([-6.6, 0, 18.6], 2.4, RED); m.ball([12.4, 0, 18.2], 1.8, OIL); },
    post(m) { m.tube([0, 0, 0], [0, 0, 3], 7, metal('#4a525c', { rust: 0.2 }), { round: 1 }); m.tube([0, 0, 3], [0, 0, 26], 2.1, STEEL); for (const z of [9, 14, 19]) m.ring([0, 0, z], 3.4, 1.2, PAPER); m.ring([0, 0, 24], 3.8, 1.1, COPPER); m.ball([0, 0, 30], 4.4, VOLT); m.box([0, 0, 5.4], [3.2, 3.2, 1.6], plain('#ffcf2e', { grime: 0.2 }), { round: 0.6 }); },
    turret: tower(1, plain('#d9a32b', { grime: 0.25 }), HOT), turret2: tower(2, plain('#d9a32b', { grime: 0.25 }), HOT), turret3: tower(3, plain('#b8322a', { grime: 0.2 }), CYAN),
    timebomb(m) { ring(3, (c, s) => m.tube([c * 4.2, s * 4.2, 0], [c * 4.2, s * 4.2, 15], 3.7, RED, { round: 0.8 }), 0.4); m.ring([0, 0, 4], 7.6, 1, GUN); m.ring([0, 0, 11], 7.6, 1, GUN); clock(m, [8.4, 0, 8], 5.6); m.limb([0, 0, 15], [-2, 3, 21], 0.7, 0.6, PAPER); m.limb([-2, 3, 21], [2, 5, 23], 0.6, 0.6, PAPER); m.ball([2.4, 5.2, 23.4], 1.8, FIRE); m.ball([2.4, 5.2, 23.4], 1, HOT); },
    spike(m) { ring(6, (c, s, i) => m.limb([c * 6, s * 6, 0], [c * 8.4, s * 8.4, 11 + (i % 2) * 4], 2.4, 0.15, STEEL), 0.3); m.limb([0, 0, 0], [0, 0, 19], 3, 0.15, STEEL); m.tube([0, 0, -0.4], [0, 0, 1], 10.5, metal('#4d4038', { rust: 0.6 }), { round: 0.5 }); },
    // ---- o que voa e o que gira ----
    tarball(m) { m.ball([0, 0, 0], 13, TAR); for (let i = 0; i < 9; i++) { const u = noise(i * 4.1) * 2 - 1, a = i * 2.4, k = Math.sqrt(1 - u * u); m.ball([Math.cos(a) * k * 11, Math.sin(a) * k * 11, u * 11], 3 + 2 * noise(i * 2.7), TAR, { k: 2 }); } m.limb([4, 8, 7], [8, 13, 11], 1.2, 1.1, PAPER); m.ball([8.6, 13.6, 11.6], 1.8, PAPER); m.box([-9, -5, 9], [3, 0.8, 2], WOOD, { turn: { roll: 0.6 } }); m.tube([9, -8, 5], [12, -11, 7], 2.4, STEEL); },
    ember(m) { m.ball([0, 0, 0], [7.4, 6.6, 6.2], COAL); m.ball([4, 3, 1], 4, COAL, { k: 1 }); m.ball([-4, -2, 2], 4.2, COAL, { k: 1 }); },
    lance: spear(ICE, CYAN), lance2: spear({ color: hex('#e8fbff'), glow: true, paint: (q, n) => mixc(hex('#7fd8ff'), hex('#ffffff'), step01(-0.2, 0.8, n[2])) }, glow('#ffffff')),
    saw: saw(BLADE, RED), saw2: saw(HOTBLADE, GUN),
    boomerang: boomerang(plain('#c9762c', { grime: 0.1 }), plain('#ffd23a')), boomerang2: boomerang(glow('#7df0d0'), glow('#ffffff')),
    mini(m) { m.tube([-6, 0, 0], [3, 0, 0], 2.3, plain('#ffcf2e'), { round: 0.4 }); m.limb([3, 0, 0], [8, 0, 0], 2.4, 0.4, RED); m.tube([-2, 0, 0], [0, 0, 0], 2.45, DARK); ring(4, (c, s) => m.box([-5, c * 3, s * 3], [1.8, 0.4 + Math.abs(c) * 1.4, 0.4 + Math.abs(s) * 1.4], GUN, { round: 0.2 })); },
    cloud: cloud(CLOUD('#3f4a63')), cloud2: cloud(CLOUD('#3a2a5c')),
  };

  function tower(barrels, body, lamp) {
    return m => {
      ring(3, (c, s) => { m.limb([c * 2, s * 2, 8], [c * 11, s * 11, 1], 1.5, 1.9, GUN); m.ball([c * 11, s * 11, 1], 2.2, GUN); }, Math.PI);
      m.tube([0, 0, 7], [0, 0, 11], 4.6, STEEL, { round: 0.8 }); m.box([-1, 0, 16], [7, 6.4, 5], body, { round: 1.8 }); m.box([-8.6, 0, 16], [2.4, 4, 3.6], GUN, { round: 0.8 }); m.box([1.6, 6.6, 15], [3, 1.4, 3], GOLD, { round: 0.5 }); m.ball([4.6, -3.4, 21.4], 1.6, lamp);
      const at = barrels === 1 ? [[0, 16]] : barrels === 2 ? [[-3, 16], [3, 16]] : [[-3.2, 14.6], [3.2, 14.6], [0, 19]];
      for (const [y, z] of at) { m.tube([5, y, z], [18, y, z], 1.7, GUN); m.tube([16, y, z], [19.4, y, z], 2.5, STEEL, { round: 0.5 }); }
    };
  }
  function clock(m, [x, y, z], r) { m.tube([x - 1.4, y, z], [x + 0.6, y, z], r, GUN, { round: 0.5 }); m.tube([x, y, z], [x + 1, y, z], r - 1, PAPER); m.limb([x + 1.4, y, z], [x + 1.4, y + r * 0.1, z + r * 0.62], 0.6, 0.5, DARK); m.limb([x + 1.4, y, z], [x + 1.4, y + r * 0.45, z - r * 0.1], 0.7, 0.6, RED); }
  function spear(body, tip) { return m => { m.limb([-20, 0, 0], [8, 0, 0], 1.2, 3.8, body); m.limb([8, 0, 0], [26, 0, 0], 4, 0.15, body); m.limb([10, 0, 0], [24, 0, 1.4], 1.5, 0.1, tip); ring(4, (c, s, i) => m.limb([2 - i * 2, c * 2.4, s * 2.4], [-7 - i * 2, c * 7.5, s * 7.5], 1.7, 0.15, body), 0.6); }; }
  function saw(steel, hub) { return m => { m.tube([0, 0, 4], [0, 0, 5.6], 13, steel); ring(10, (c, s) => m.limb([c * 11.5, s * 11.5, 4.8], [c * 17 - s * 4, s * 17 + c * 4, 4.8], 2.6, 0.3, steel)); ring(6, (c, s) => m.limb([c * 5.6, s * 5.6, 5.4], [c * 9.6 - s * 1.6, s * 9.6 + c * 1.6, 5.4], 0.9, 1.1, DARK)); m.tube([0, 0, 3.4], [0, 0, 7], 4, hub, { round: 0.6 }); m.ball([0, 0, 7], 1.6, GOLD); }; }
  function boomerang(wood, band) { return m => { for (const k of [-1, 1]) { m.limb([5, 0, 5], [-7, k * 13, 5], 3.8, 2.6, wood, { k: 1 }); m.limb([-3.4, k * 9.4, 5.4], [-5, k * 11.2, 5.4], 3.3, 3.2, band); } }; }
  function cloud(mat) { return m => { m.ball([0, 0, 10], [24, 30, 9], mat, { k: 5 }); for (const [x, y, z, r] of [[-4, -24, 13, 13], [2, -9, 19, 16], [-6, 8, 21, 17], [4, 23, 14, 14], [12, 4, 13, 13], [-14, -8, 14, 14], [12, -16, 11, 11]]) m.ball([x, y, z], [r, r, r * 0.8], mat, { k: 4 }); }; }

  const on = (name, at = [0, 0, 6], turn = {}, scale = 1) => m => m.place({ to: at, turn, scale }, () => pieces[name](m));
  const jet = (m, from, to) => { m.limb(from, to, 1.4, 2.8, OIL, { k: 1 }); m.ball([to[0], to[1], to[2] - 1], 3.2, OIL, { k: 1.4 }); };
  const beam = (m, z, mat, r = 1.7) => m.limb([4, -5, z], [4, 15, z + 9], r, r, mat);
  const gunBody = m => { m.tube([0, -14, 4], [0, 11, 14], 1.9, GUN); m.tube([2.6, -14, 5], [2.6, 11, 15], 1.9, GUN); m.box([1, -9, 5.4], [2.6, 4, 3], STEEL, { turn: { roll: 0.38 }, round: 0.8 }); m.limb([1, -13, 3], [1, -20, -3], 2.6, 3.6, WOOD); };
  const rail = (m, y, z, mat, s = 1) => { m.tube([0, y, z], [0, y, z + 9 * s], 2.1 * s, mat, { round: 0.3 }); m.limb([0, y, z + 9 * s], [0, y, z + 13.6 * s], 2 * s, 0.7 * s, COPPER); };

  const items = {
    sprinkler: m => { m.place({ turn: { yaw: 1.2 } }, () => pieces.sprinkler(m)); jet(m, [5, 11, 18], [6, 18, 9]); },
    tarball: m => { on('tarball', [0, 0, 13])(m); m.ball([2, 0, 0], [13, 17, 1.4], OIL, { k: 2 }); },
    embers: m => { m.ring([0, 0, 9], 13, 0.8, FIRE, { turn: { pitch: 0.5 } }); for (const [x, y, z, s] of [[3, -13, 9, 0.8], [2, 11, 15, 0.72], [8, 5, 1, 0.95]]) { on('ember', [x, y, z], { yaw: y }, s)(m); flame(m, x, y, z + 3, 0.95 * s); } },
    firewall: m => { m.box([0, 0, 1], [3, 16, 1.4], plain('#3a2018')); [[-12, 1.5], [-6, 2.3], [0, 2.8], [6, 2.2], [12, 1.6]].forEach(([y, s], i) => flame(m, i % 2 ? 2 : -1, y, 1, s)); },
    lance: on('lance', [0, 0, 10], { yaw: Math.PI / 2, pitch: -0.7 }), aura: m => { m.ball([0, 0, 0], [14, 14, 1.2], ICE); m.ring([0, 0, 1], 15.5, 0.9, CYAN); ring(9, (c, s, i) => m.limb([c * 12, s * 12, 0], [c * 15, s * 15, 7 + (i % 3) * 3], 1.9, 0.15, ICE)); m.ball([0, 0, 6], [3.6, 3.6, 5], glow('#d8f8ff')); m.ball([0, 0, 12.6], 2.8, glow('#d8f8ff')); },
    storm: m => { m.place({ scale: 0.55, to: [0, 0, 10] }, () => pieces.cloud(m)); bolt(m, [8, -4, 3], 1.15); bolt(m, [8, 8, 4], 0.75, CYAN); },
    fence: m => { for (const y of [-12, 12]) m.place({ to: [0, y, 0], scale: 0.85 }, () => pieces.post(m)); const zig = [[-9, 21], [-5, 16], [-1, 22], [3, 15], [7, 20], [10, 17]]; for (const dz of [0, -8]) for (let i = 0; i < 5; i++) m.limb([2, zig[i][0], zig[i][1] + dz], [2, zig[i + 1][0], zig[i + 1][1] + dz], 0.9, 0.9, dz ? CYAN : VOLT); },
    saw: on('saw', [0, 0, 8], { pitch: 1.05 }), boomerang: on('boomerang', [0, 0, 10], { pitch: 1.1, yaw: 0.35 }), turret: m => m.place({ turn: { yaw: 0.75 } }, () => pieces.turret(m)),
    shotgun: m => { gunBody(m); for (const [y, z] of [[15, 18], [17, 13], [14, 22]]) m.ball([2, y, z], 1.3, HOT); m.ball([1, 12.4, 15], [2.4, 3, 3], FIRE); },
    swarm: m => { for (const [x, y, z, s] of [[0, -9, 14, 0.9], [4, 2, 19, 0.95], [6, 8, 6, 1.05]]) { m.place({ to: [x, y, z], turn: { yaw: Math.PI / 2 - 0.15, pitch: -0.45 }, scale: s }, () => { pieces.mini(m); m.limb([-7, 0, 0], [-13, 0, 0], 1.8, 0.2, FIRE); }); } },
    timebomb: pieces.timebomb, spikes: m => { for (const [x, y, s] of [[-6, 0, 0.9], [4, -10, 0.8], [4, 10, 0.8]]) m.place({ to: [x, y, 0], scale: s }, () => pieces.spike(m)); },
    laser: m => { m.box([0, -10, 4], [3.6, 6, 4], plain('#33404a'), { round: 1.2, turn: { roll: 0.42 } }); m.tube([1, -7, 5], [1, -2, 7.4], 3, STEEL, { round: 0.6 }); m.limb([2, -2, 7.4], [2, 17, 16], 2.3, 2.3, glow('#ff4a5e')); m.limb([4, -2, 7.4], [4, 17, 16], 1, 1, glow('#fff0f0')); m.ball([3, 17, 16], 3.6, glow('#ffd0d0')); m.ball([3.4, -12, 6], 1.5, glow('#ff4a5e')); },
    // ---- passivas ----
    loader: m => { m.box([0, 0, 5], [4, 12, 5], plain('#59683f', { grime: 0.2 }), { round: 1 }); for (const y of [-7.5, -2.5, 2.5, 7.5]) rail(m, y, 7, GOLD); m.box([4.2, 0, 5], [0.5, 7, 1.4], plain('#ffd23a')); },
    scope: m => { m.tube([-1, -13, 8], [-1, 9, 8], 3.6, GUN, { round: 0.6 }); m.tube([-1, 7, 8], [-1, 14, 8], 5.6, GUN, { round: 0.8 }); m.tube([-1, 13.6, 8], [-1, 14.6, 8], 4.6, CYAN); m.tube([-1, -16, 8], [-1, -11, 8], 4.6, STEEL, { round: 0.8 }); m.tube([-1, -2, 11], [-1, -2, 14.6], 2.2, GOLD, { round: 0.4 }); m.box([-1, 0, 2.6], [1.6, 6, 1.6], GUN); },
    crit: m => { m.ball([0, 0, 9], [6, 12, 7.6], flat('#f4efe2')); m.ball([4.6, 0, 9], [2.6, 5, 5], glow('#ff4a3a')); m.ball([6.6, 0, 9], [1.2, 2, 2.4], DARK); m.ring([6, 0, 9], 8.6, 0.8, RED, { turn: { pitch: Math.PI / 2 } }); ring(4, (c, s) => m.limb([7, c * 7, 9 + s * 7], [7, c * 13, 9 + s * 13], 0.9, 0.9, RED)); },
    regen: m => { m.box([0, 0, 13], [3, 7, 9], { color: hex('#dff3ea'), paint: q => q[2] < 2 ? hex('#4fd08a') : hex('#e6f7ef') }, { round: 2.4 }); m.box([3.2, 0, 15], [0.5, 1.3, 4], flat('#e0322f')); m.box([3.2, 0, 15], [0.5, 4, 1.3], flat('#e0322f')); m.tube([0, 0, 21.6], [0, 0, 24.6], 1.4, STEEL); m.ring([0, 0, 26], 2.4, 0.6, STEEL, { turn: { roll: Math.PI / 2, yaw: Math.PI / 2 } }); m.limb([1, 0, 4], [2, 3, -3], 0.9, 0.9, PAPER); m.limb([2, 3, -3], [2, 9, -5], 0.9, 0.9, PAPER); m.limb([2, 9, -5], [2, 13, 1], 0.9, 0.7, PAPER); },
    armor: m => { const plate = (x, k, mat) => { m.box([x, 0, 14], [1.6, 9.6 * k, 6.4 * k], mat, { round: 1.4 }); m.ball([x, 0, 10], [2, 10.6 * k, 12.4 * k], mat, { k: 1 }); }; plate(-1, 1.12, GOLD); plate(1, 0.94, metal('#5f86a6', { shine: 0.6 })); m.box([3.4, 0, 9], [0.8, 1.4, 8.6], PAPER); m.box([3.4, 0, 12.6], [0.8, 7, 1.4], PAPER); },
    tape: m => { m.ring([0, 0, 9], 7.6, 4, plain('#c9d1d6', { grime: 0.05 }), { turn: { pitch: 1.25 } }); m.ring([1, 0, 9], 4.6, 1.2, plain('#b98a55'), { turn: { pitch: 1.25 } }); m.box([3, 11, 2], [0.8, 7, 3], plain('#dfe5e8', { grime: 0.05 }), { turn: { roll: -0.12 }, round: 0.2 }); },
    fuel: m => { m.box([0, 0, 9], [3.8, 8.6, 9], RED, { round: 1.8 }); m.limb([0, -5, 18.6], [0, 2, 20.8], 1.2, 1.2, RED); m.limb([0, 2, 20.8], [0, 4, 18], 1.2, 1.2, RED); m.tube([0, 6, 17], [0, 9.6, 22], 1.7, GUN); flame(m, 4.6, 0, 4, 1.7); },
    icebreaker: m => { m.limb([0, -10, -1], [0, 5, 17], 1.7, 1.5, WOOD); m.limb([0, 5, 17], [0, 15, 12], 2.6, 0.2, STEEL); m.limb([0, 5, 17], [0, -5, 21], 2.6, 1.4, STEEL); for (const [y, z, s] of [[12, 1, 1], [5, 0, 0.7], [16, 5, 0.6]]) m.box([2, y, z], [3.6 * s, 3.6 * s, 3.6 * s], ICE, { turn: { yaw: y, roll: 0.5 }, round: 0.3 }); },
    luck: m => { const leaf = { color: hex('#3fae4c'), paint: (q, n) => mixc(hex('#2a7a34'), hex('#8fe07a'), step01(-0.2, 1, n[2] * 0.6 + n[0] * 0.6)) }; ring(4, (c, s) => { for (const d of [-0.27, 0.27]) { const a = Math.atan2(s, c) + d; m.ball([0, Math.cos(a) * 7.4, 12 + Math.sin(a) * 7.4], [1.8, 3.2, 3.2], leaf, { k: 0.8 }); } }, Math.PI / 4); m.limb([0, 0, 11], [0, 4, -3], 1, 1.2, leaf); m.ball([1.6, 0, 12], 1.5, GOLD); },
    echo: m => { m.tube([0, -9, 9], [0, -3, 9], 2.6, GUN, { round: 0.6 }); m.limb([0, -3, 9], [0, 3, 9], 2.6, 6.6, plain('#d23f8a', { grime: 0.05 })); [[6, 6], [9, 10], [12, 14]].forEach(([y, r], i) => { for (let k = -3; k < 3; k++) { const a = k * 0.24, b = (k + 1) * 0.24; m.limb([0, y - 4 + Math.cos(a) * r, 9 + Math.sin(a) * r], [0, y - 4 + Math.cos(b) * r, 9 + Math.sin(b) * r], 1.2 - i * 0.2, 1.2 - i * 0.2, CYAN); } }); },
  };

  const evolved = {
    lance: m => { m.place({ to: [0, 0, 11], turn: { yaw: Math.PI / 2, pitch: -0.7 }, scale: 0.95 }, () => pieces.lance2(m)); ring(9, (c, s, i) => m.limb([-2, c * 7, 10 + s * 7], [-2, c * (14 + i % 2 * 3), 10 + s * (14 + i % 2 * 3)], 1.5, 0.15, ICE), 0.2); },
    storm: m => { m.place({ scale: 0.55, to: [0, 0, 11] }, () => pieces.cloud2(m)); for (const [y, z] of [[-11, 3], [-3, -1], [12, 2]]) m.limb([6, y, z + 5], [6, y, z], 0.3, 1.9, OIL, { k: 0.6 }); bolt(m, [9, 4, 3], 1.3); bolt(m, [8, -7, 6], 0.8, CYAN); m.ball([4, 0, -6], [6, 14, 1.3], OIL); },
    saw: m => { on('saw2', [0, -3, 12], { pitch: 1.05 }, 0.82)(m); on('saw2', [5, 9, 1], { pitch: 1.05 }, 0.5)(m); for (const [y, z] of [[-14, 0], [-10, -3], [16, 14]]) m.ball([4, y, z], 1.4, HOT); },
    boomerang: m => { on('boomerang2', [0, 0, 11], { pitch: 1.1, yaw: 0.35 }, 0.95)(m); for (const [r, a0] of [[15, 0.6], [15, 3.7]]) for (let i = 0; i < 5; i++) { const a = a0 + i * 0.28, b = a + 0.28; m.limb([0, Math.cos(a) * r, 10 + Math.sin(a) * r], [0, Math.cos(b) * r, 10 + Math.sin(b) * r], 0.4 + i * 0.25, 0.65 + i * 0.25, glow('#c8fff0')); } },
    turret: m => { for (const [x, y, s] of [[-6, 0, 0.8], [5, -10, 0.66], [5, 10, 0.66]]) m.place({ to: [x, y, 0], turn: { yaw: 0.75 }, scale: s }, () => pieces.turret3(m)); },
    swarm: m => { m.ball([-2, 0, 10], [5, 6, 6], FIRE); m.ball([0, 0, 10], [4, 4, 4], HOT); ring(6, (c, s, i, a) => m.place({ to: [2, c * 13, 10 + s * 11], turn: { yaw: Math.PI / 2 }, scale: 0.72 }, () => m.place({ turn: { pitch: -a } }, () => pieces.mini(m))), 0.3); },
    laser: m => { m.limb([0, -8, 1], [0, 0, 16], 2.2, 2.2, CYAN); m.limb([0, 0, 16], [0, 8, 1], 2.2, 2.2, CYAN); m.limb([0, 8, 1], [0, -8, 1], 2.2, 2.2, CYAN); m.limb([2, -17, 5], [2, -4, 8.4], 1.1, 1.1, HOT); ['#ff4a4a', '#ff9a2e', '#ffe83d', '#5cf07a', '#4fb8ff', '#b05cff'].forEach((c, i) => m.limb([2, 4, 8.6], [2, 18, 15 - i * 3], 0.6, 1.3, glow(c))); },
  };
  return { pieces, items, evolved };
}
