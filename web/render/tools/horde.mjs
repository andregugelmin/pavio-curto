// Os tipos especiais, os chefes e o ninho. Os comuns estão em people.mjs. Cada um precisa ser reconhecido pela silhueta.
import { V, hex, mixc, noise, fbm, step01 } from './sdf.mjs';
import { LOOKS as COMMON, HAIR, zombie, person, zombieHead, skin, cloth, plain, metal, glow, DARK, TOOTH, MOUTH, BONE, FLESH, SHOE, TAU, clamp } from './people.mjs';

const LIME = glow('#c8ff4a'), AMBER = glow('#ffb52e');
const breathe = (anim, t) => anim === 'walk' ? Math.sin(t * TAU) : 0;

const bloated = zombie((anim, t) => {
  const s = skin('#a9b98a', { seed: 3, spots: 0.9 }), puff = 1 + 0.03 * breathe(anim, t) + (anim === 'attack' ? 0.08 * Math.sin(t * Math.PI) : 0);
  return { leg: 7.5, hip: 5, torso: 15, belly: [9.5 * puff, 10.5 * puff], chest: [7, 8], shoulder: 9, arm: 9, limb: 2.6, stride: 3, lift: 1.6, stoop: -0.05, open: 1.5, reach: 0.6, skull: 5.6, neck: -1.5, sway: 0.16, sleeve: 0, barefoot: 1,
    mats: { skin: s, top: s, pants: cloth('#c0c0c0', { tint: true, torn: 0.4, seed: 4, under: '#a9b98a' }), shoe: SHOE },
    face: { jaw: 0.4, wide: 1.12, eyes: '#e8ff9a', hair: HAIR.sides('#4e4a3c') },
    wear(m, b) {
      const spots = [[7.6, 4.4, 1], [8.2, -3.2, 3.2], [5, -8.6, -1.4], [4, 8.8, 3], [-6.4, 4.6, 4], [-8, -3, 0], [-5.5, -7.4, 5.5], [9, 0.8, -3.6], [-7, 6.5, -2.6]];
      for (const [x, y, z] of spots) { m.ball([x * puff, y * puff, b.z + 5 + z], 2.5, plain('#c9a07a', { grime: 0.1 }), { k: 1 }); m.ball([x * 1.17 * puff, y * 1.17 * puff, b.z + 5.3 + z * 1.08], 1.5, glow('#f0e26a')); }
      m.limb([-2, -7.5, b.chest[2] + 2], [-2, 7.5, b.chest[2] + 2], 2.6, 2.6, cloth('#c8c8c8', { tint: true, torn: 0.7, seed: 8, under: '#a9b98a' }), { k: 2 });
    } };
});

const spitter = zombie((anim, t) => {
  const s = skin('#5fa07c', { seed: 6 }), full = anim === 'attack' ? 1.45 - t * 0.7 : 1 + 0.08 * breathe(anim, t);
  return { leg: 11, torso: 11, stoop: 0.42, shoulder: 5.6, arm: 11, reach: 0.4, open: 1.5, neck: 6, skull: 6.2, chest: [4, 5.4], sleeve: 0,
    mats: { skin: s, top: cloth('#b9c6c0', { torn: 0.45, seed: 3, under: '#5fa07c', blood: 0.5 }), pants: cloth('#4b5b58', { torn: 0.3, seed: 2, under: '#5fa07c' }), shoe: SHOE },
    face: { eyes: '#d6ff5a', jaw: 1.2, extra(m, r) {
      // o papo cheio e o focinho comprido são a marca dele
      m.ball([r * 0.5, 0, -r * 1.15], [r * 0.8 * full, r * 0.9 * full, r * 0.75 * full], glow('#a5e23c'), { k: 0.8 });
      m.limb([r * 0.5, 0, -r * 0.25], [r * 1.45, 0, -r * 0.2], r * 0.62, r * 0.5, s, { k: 1.4 });
      m.ball([r * 1.75, 0, -r * 0.24], [r * 0.32, r * 0.4, r * 0.36], LIME);
      for (const y of [-0.3, 0, 0.3]) m.limb([r * 1.75, y * r, -r * 0.5], [r * 1.8, y * r, -r * 0.95], 0.5, 0.3, LIME);
      for (const y of [-0.55, 0.55]) m.limb([-r * 0.6, y * r, r * 0.7], [-r * 1.3, y * r * 1.5, r * 1.2], 1, 0.4, s, { k: 0.8 });
    } } };
});

const fat = zombie((anim, t) => {
  const s = skin('#7ea05f', { seed: 11 }), w = breathe(anim, t);
  return { leg: 9.5, hip: 7, torso: 20, belly: [12, 14.5 + 0.4 * w], chest: [9.5, 12.5], shoulder: 14, arm: 16, limb: 4.4, foot: 3.8, hands: 3.8, stride: 4.4, lift: 2, stoop: 0.08, open: 1.2, reach: 0.62, skull: 7.8, neck: -1.4, sway: 0.14, sleeve: 0, noFingers: false,
    mats: { skin: s, top: cloth('#e2dccb', { torn: 0.35, seed: 6, blood: 0.75, under: '#7ea05f' }), sleeve: s, pants: cloth('#4a4f63', { torn: 0.15, seed: 3 }), shoe: SHOE },
    face: { wide: 1.2, jaw: 0.6, hair: HAIR.sides('#3a2c20'), extra(m, r) { m.ball([r * 0.25, 0, -r * 0.95], [r * 0.85, r * 1.05, r * 0.45], s, { k: 1.4 }); } },
    wear(m, b) {
      // a barriga escapa da camiseta e pinga gosma
      m.ball([4, 0, b.z + 3.5], [10.5, 12.5, 6.4], s, { k: 1.2 });
      m.ball([14.3, 0, b.z + 3.4], [0.8, 1, 1.2], DARK);
      for (const [y, l] of [[-5, 5], [2, 7], [7, 4]]) m.limb([13, y, b.z + 1], [13.2, y, b.z + 1 - l], 1.4, 0.8, plain('#b4c03e', { grime: 0 }), { k: 0.8 });
    } };
});

const howler = zombie((anim, t) => {
  const cry = anim === 'attack' ? 1 : 0.6 + 0.2 * breathe(anim, t), s = skin('#c3d2bd', { seed: 5, dark: 0.62 });
  return { leg: 15, torso: 12, hip: 3, shoulder: 6, arm: 14, limb: 1.6, chest: [3.4, 5], belly: [2.8, 3.8], stoop: 0.02, reach: 0.5, open: 1.9, neck: 3.5, skull: 6.8, sleeve: 0, stride: 4,
    mats: { skin: s, top: cloth('#cfc9d6', { torn: 0.5, seed: 9, under: '#c3d2bd', blood: 0.25 }), pants: cloth('#cfc9d6', { torn: 0.5, seed: 1, under: '#c3d2bd', blood: 0.25 }), shoe: s },
    face: { eyes: '#ffffff', hair: HAIR.long('#e6e4e8'), jaw: 1 + cry, extra(m, r) { m.ball([r * 0.82, 0, -r * 0.62], [r * 0.42, r * 0.5, r * (0.45 + 0.35 * cry)], MOUTH); m.ball([r * 0.98, 0, -r * 0.62], [r * 0.3, r * 0.24, r * (0.22 + 0.2 * cry)], glow('#ff5a4a')); } },
    wear(m, b) { m.tube([0, 0, b.z - 9], [0, 0, b.z], 5.2, cloth('#cfc9d6', { torn: 0.65, seed: 9, under: '#3a3440', blood: 0.25 }), { round: 1.4, k: 2 }); } };
});

const armored = zombie((anim, t) => {
  const steel = metal('#5b6673', { rust: 0.25 }), black = plain('#30343c', { grime: 0.3 }), push = anim === 'attack' ? 3 * Math.sin(t * Math.PI) : 0;
  return { leg: 12, hip: 4.4, torso: 13, belly: [5, 6.4], chest: [5.4, 7.6], shoulder: 9, arm: 12, limb: 2.8, foot: 3.2, stoop: 0.12, stride: 4.4, reach: 0.7, open: 0.85, skull: 7,
    mats: { skin: skin('#86a06a'), top: black, pants: plain('#3a4152', { grime: 0.4 }), shoe: black, glove: black, forearm: black },
    face: { eyes: '#ff6a4a', extra(m, r) {
      m.ball([-r * 0.08, 0, r * 0.3], [r * 1.12, r * 1.1, r * 1.02], steel); m.box([-r * 0.9, 0, -r * 0.4], [r * 0.3, r * 0.8, r * 0.55], steel, { round: 1 });
      m.box([r * 0.92, 0, r * 0.78], [r * 0.12, r * 0.84, r * 0.34], metal('#8fa6b8', { shine: 0.8 }), { round: 0.6, turn: { pitch: -0.7 } });
      m.limb([-r * 0.9, 0, r * 0.98], [r * 0.7, 0, r * 1.2], 0.8, 0.8, plain('#c23a2e'));
    } },
    wear(m, b) {
      m.box([1, 0, b.chest[2] - 1], [6.2, 7.4, 5.6], steel, { round: 1.6 }); m.box([7, 0, b.chest[2] + 0.5], [0.8, 4.6, 1.3], plain('#d9d4c4'), { round: 0.4 });
      for (const y of [-1, 1]) m.ball([0, y * 9.6, b.chest[2] + 3.4], [4, 3.4, 3], steel);
    },
    hand(m, b) { if (b.i !== 0) return; // escudo da tropa de choque
      m.box([b.at[0] + 3 + push, b.at[1] + 2, b.at[2] - 1.5], [0.9, 7.4, 11], metal('#6d7c8c', { rust: 0.35, seed: 4 }), { round: 1.6 });
      m.box([b.at[0] + 4 + push, b.at[1] + 2, b.at[2] + 4.8], [0.4, 5, 1.7], { color: hex('#1a2028') }, { round: 0.3 }); m.box([b.at[0] + 4.1 + push, b.at[1] + 2, b.at[2] - 3], [0.4, 5.4, 1.1], plain('#d8b23a'), { round: 0.3 }); } };
});

const cleaner = zombie((anim, t) => {
  const teal = cloth('#3f9c95', { torn: 0.15, seed: 4, blood: 0.2 }), yellow = plain('#e2b93b', { grime: 0.2 }), sweep = anim === 'die' ? 0 : Math.sin(t * TAU) * 0.45, gone = anim === 'die';
  return { torso: 12, stoop: 0.18, stride: 4, reach: 0.72, open: 0.5,
    mats: { skin: skin('#8fb08a', { seed: 2 }), top: teal, pants: teal, shoe: yellow, glove: yellow, forearm: yellow },
    face: { eyes: '#bffcff', extra(m, r) { m.ball([-r * 0.05, 0, r * 0.55], [r * 1.02, r * 1.0, r * 0.6], teal); m.box([r * 0.95, 0, r * 0.55], [r * 0.5, r * 0.7, r * 0.1], teal, { round: 0.4 }); } },
    wear(m, b) {
      m.box([5.2, 2.4, b.chest[2] + 1], [0.4, 1.6, 1], plain('#e9e6da'), { round: 0.2 }); m.tube([-6, 0, b.z + 2], [-6, 0, b.z + 11], 3.8, metal('#c8d2d6', { rust: 0.2 }), {}); m.ring([-6, 0, b.z + 11], 3.8, 0.6, metal('#8d999e')); m.ball([-6, 0, b.z + 10.8], [3.4, 3.4, 1.2], glow('#7fe8ea'));
      if (gone) return;
      // o rodo largo, varrendo o chão na frente
      m.place({ pivot: [6, 0, 0], turn: { yaw: sweep } }, () => { m.limb([5, 0, b.z + 10], [19, 0, -1.5 + 1], 0.8, 0.8, plain('#a9743a')); m.box([20, 0, 1.4], [1.8, 11, 1.5], plain('#c23f3a'), { round: 0.6 }); for (let i = -4; i <= 4; i++) m.limb([20.4, i * 2.4, 1], [22.4, i * 2.6, -0.4], 1.1, 0.8, plain('#e6e2d2'), { k: 0.5 }); });
    } };
});

const digger = zombie((anim, t) => {
  const s = skin('#9a7f57', { seed: 7 }), claw = metal('#b9b4a4', { rust: 0.4 });
  return { leg: 8.5, hip: 4.2, torso: 11, stoop: 0.62, shoulder: 8.4, arm: 14, limb: 2.7, stride: 5, reach: 0.72, open: 1.15, skull: 6.4, noFingers: true, sleeve: 0,
    mats: { skin: s, top: cloth('#7b6240', { torn: 0.4, seed: 2, under: '#9a7f57' }), pants: cloth('#4e4433', { torn: 0.2, seed: 5 }), shoe: SHOE, glove: plain('#5b4a33') },
    face: { eyes: '#ffd23a', jaw: 0.7, extra(m, r) { const c = plain('#e0a92c', { grime: 0.4 }); m.ball([-r * 0.05, 0, r * 0.5], [r * 1.08, r * 1.06, r * 0.72], c); m.tube([0, 0, r * 0.38], [0, 0, r * 0.52], r * 1.28, c, {}); m.tube([r * 0.8, 0, r * 0.95], [r * 1.25, 0, r * 0.9], r * 0.3, metal('#70757a')); m.ball([r * 1.28, 0, r * 0.9], r * 0.25, glow('#fff3b0')); } },
    hand(m, b) { const d = V.norm(V.sub(b.at, b.from)); m.ball(b.at, 3.4, plain('#5b4a33')); for (const y of [-1.3, -0.45, 0.45, 1.3]) m.limb(V.add(b.at, [0, y * 2, 0]), V.add(b.at, V.add(V.mul(d, 9), [0, y * 3.4, -2])), 1.15, 0.35, claw); },
    wear(m, b) { m.box([-5.6, 0, b.chest[2]], [2.4, 4.4, 4.6], plain('#5d4a2e'), { round: 1.2 }); } };
});

// ---- ninho: não anda, pulsa ----
const nest = (m, anim, t) => {
  const die = anim === 'die' ? t : 0, beat = 1 + 0.05 * Math.sin(t * TAU) * (die ? 0 : 1), flat = 1 - 0.72 * step01(0, 0.8, die);
  const meat = { color: hex('#6f4a4a'), paint: q => { const f = fbm(q[0] * 0.13, q[1] * 0.13, q[2] * 0.2), v = Math.abs(noise(q[0] * 0.2 + 5, q[1] * 0.2, q[2] * 0.2) - 0.5); return mixc(mixc(hex('#4b3a34'), hex('#8a5a50'), step01(0.3, 0.65, f)), hex('#4a1526'), step01(0.05, 0.0, v)); } };
  const egg = { color: hex('#b9c06a'), paint: q => mixc(hex('#8f9d48'), hex('#dfe08e'), step01(-2, 4, q[2])) };
  m.ball([0, 0, 1], [27 + die * 5, 25 + die * 4, 8], meat, { k: 4 });
  m.ball([-1, 0, 8 * flat], [19 * beat, 18 * beat, 17 * flat], meat, { k: 6 });
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3; m.limb([Math.cos(a) * 16, Math.sin(a) * 15, 6 * flat], [Math.cos(a) * 32, Math.sin(a) * 29, 0.5], 3.6, 1.2, meat, { k: 3 }); }
  // buracos por onde eles saem
  for (const [a, z, r] of [[1.4, 10, 5.4], [0.1, 13, 4.6], [2.9, 12, 4.6], [-1.3, 12, 4.4]]) { const x = Math.cos(a) * 16.5 * beat, y = Math.sin(a) * 15.5 * beat; m.ball([x, y, z * flat], [r, r, r * flat], { color: hex('#25090f') }); m.ball([x * 1.07, y * 1.07, z * flat], [r * 0.5, r * 0.5, r * 0.5 * flat], die > 0.3 ? DARK : glow('#ff7a3a')); }
  for (const [x, y, z, r] of [[10, 17, 3, 5], [18, 9, 3, 4.4], [-13, 15, 3, 5], [-19, 6, 3, 4], [4, 21, 2, 3.8], [16, -10, 4, 4.4], [-15, -12, 4, 4.8]]) m.ball([x, y, z * flat + 1], [r, r, r * 1.25 * flat], egg);
  m.ball([0, 1, 24 * flat], [7 * beat, 7 * beat, 5 * flat], FLESH, { k: 3 });
};

// ---- chefes ----
const butcher = zombie((anim, t) => {
  const s = skin('#a5826a', { seed: 12, spots: 0.9 }), blade = metal('#c4cad0', { rust: 0.15, shine: 0.7 }), wood = plain('#5b3a22');
  const apron = cloth('#e6dcc6', { torn: 0.12, seed: 8, blood: 1.05, under: '#6d1414' }), chop = anim === 'attack' ? Math.sin(t * Math.PI) : 0;
  return { leg: 11, hip: 6.5, torso: 21, belly: [10.5, 12.5], chest: [10, 14.5], shoulder: 16, arm: 18, limb: 4.8, foot: 4.2, hands: 4, stride: 6, lift: 3, stoop: 0.2, open: 1.35, reach: 0.68, skull: 8, neck: -1, sway: 0.12, sleeve: 0, noFingers: true,
    mats: { skin: s, top: s, pants: cloth('#33343f', { seed: 4 }), shoe: plain('#1e1a1a') },
    // máscara de porco costurada
    headOver(mm, r, o) { zombieHead(mm, r, { ...o, eyes: '#ff3a2a', jaw: 0.2 }); const pig = plain('#d99a8c', { grime: 0.5, scale: 0.3 }); mm.ball([r * 0.12, 0, r * 0.25], [r * 1.02, r * 1.05, r * 0.95], pig); mm.tube([r * 0.8, 0, -r * 0.05], [r * 1.42, 0, -r * 0.08], r * 0.42, pig, { round: 0.8 });
      for (const y of [-1, 1]) { mm.ball([r * 1.42, y * r * 0.16, -r * 0.05], [r * 0.08, r * 0.09, r * 0.14], DARK); mm.ball([r * 1.0, y * r * 0.42, r * 0.42], r * 0.24, DARK); mm.ball([r * 1.14, y * r * 0.42, r * 0.42], r * 0.15, o.dead ? DARK : glow('#ff3a2a')); mm.ball([-r * 0.1, y * r * 0.85, r * 1.05], [r * 0.22, r * 0.36, r * 0.42], pig, { turn: { roll: y * 0.5 } }); }
      for (let i = -3; i <= 3; i++) mm.limb([r * 0.6, i * r * 0.2, r * 1.08 - Math.abs(i) * 0.4], [r * 0.35, i * r * 0.2 + 0.5, r * 1.18 - Math.abs(i) * 0.4], 0.35, 0.35, DARK); },
    wear(m, b) {
      m.box([9.2, 0, b.z + 4], [2.4, 10, 11], apron, { round: 2.2, k: 1 }); m.box([8, 0, b.chest[2] + 2], [2.6, 6.6, 5], apron, { round: 2, k: 1 });
      for (const y of [-1, 1]) m.limb([7.5, y * 5.5, b.chest[2] + 6], [-6, y * 5, b.chest[2] + 7], 1.2, 1.2, wood);
      m.limb([-11, -12, b.z + 3], [-11, 12, b.z + 3], 1.6, 1.6, wood); for (const y of [-7, 0, 7]) m.limb([-12.5, y, b.z + 3], [-12.5, y, b.z - 4], 0.8, 0.6, blade);
    },
    hand(m, b) { const up = 0.35 + chop * (t < 0.4 ? 1 : -0.7) + (b.i ? 0.12 : 0); if (anim === 'die' && t > 0.5) return;
      m.place({ to: b.at, turn: { pitch: -up, yaw: b.side * 0.15 } }, () => { m.limb([-4, 0, 0], [6, 0, 0], 1.5, 1.4, wood); m.box([15, 0, 1.5], [9.5, 0.9, 6.5], blade, { round: 0.7 }); m.box([15, 0, -4.2], [9.4, 0.7, 1], plain('#8c1a1a'), { round: 0.4 }); m.ball([21.5, 0, 5.4], [1.4, 1.6, 1.4], DARK); }); } };
});

const hive = (m, anim, t) => {
  const die = anim === 'die' ? t : 0, beat = 1 + 0.03 * Math.sin(t * TAU), flat = 1 - 0.6 * step01(0.1, 0.9, die);
  const wax = { color: hex('#a87b2e'), paint(q, n) {
    // favos na casca: o miolo de cada um é escuro, com mel em alguns
    const a = Math.atan2(q[1], q[0]) * 9 / TAU * 3.2, b = q[2] / 4.2, row = Math.floor(b), u = a + (row & 1) * 0.5, i = Math.floor(u), x = (u - i - 0.5) * 1.05, y = b - row - 0.5, d = Math.max(Math.abs(x) * 0.866 + Math.abs(y) * 0.5, Math.abs(y)), h = noise(i * 3.1, row * 5.7);
    const f = fbm(q[0] * 0.12, q[1] * 0.12, q[2] * 0.12), shell = mixc(hex('#7a5520'), hex('#d9a441'), step01(0.3, 0.7, f));
    return d > 0.36 ? shell : h > 0.62 && !die ? mixc(hex('#ffb52e'), hex('#ffe07a'), h) : mixc(hex('#3a2208'), hex('#5b390f'), h);
  } };
  const s = skin('#93a05c', { seed: 9 }), leg = plain('#4b3a22');
  for (let i = 0; i < 6; i++) { const side = i % 2 ? 1 : -1, row = Math.floor(i / 2) - 1, w = anim === 'walk' ? Math.sin(t * TAU + i * 2.1) : 0, x = row * 13, foot = [x * 1.7 + w * 4, side * (33 - Math.abs(row) * 3), Math.max(0, w) * 3]; const knee = [x * 1.4, side * 27, 21 * flat]; m.limb([x, side * 15, 12 * flat], knee, 3.8, 2.6, leg); m.limb(knee, foot, 2.6, 0.9, leg); }
  m.ball([0, 0, 13 * flat], [25 * beat, 22 * beat, 13 * flat], wax, { k: 5 });
  m.ball([-2, 0, 29 * flat], [22 * beat, 20 * beat, 15 * flat], wax, { k: 5 });
  m.ball([-3, 0, 45 * flat], [14 * beat, 13 * beat, 11 * flat], wax, { k: 5 });
  m.ball([-3, 0, 56 * flat], [6, 6, 5 * flat], wax, { k: 4 });
  // a boca, com a cabeça de quem morava ali
  m.ball([20, 0, 24 * flat], [6, 9, 9 * flat], { color: hex('#2a1204') });
  m.place({ to: [25, 0, 23 * flat], turn: { pitch: 0.1 } }, () => zombieHead(m, 8.6, { mats: { skin: s }, eyes: '#ffcf3a', jaw: anim === 'attack' ? 1.4 : 0.8, dead: die > 0.4, ears: false }));
  for (const y of [-1, 1]) { const w = anim === 'walk' ? Math.sin(t * TAU + y) * 2 : 0; m.limb([19, y * 11, 21 * flat], [31, y * 13, 15 * flat + w], 2.6, 2, s); m.ball([32, y * 13, 15 * flat + w], 2.9, s, { k: 1 }); }
  for (const [a, z] of [[0.9, 34], [-1.1, 38], [2.2, 30], [3.6, 40], [-2.2, 28]]) m.limb([Math.cos(a) * 18, Math.sin(a) * 17, z * flat], [Math.cos(a) * 20, Math.sin(a) * 19, (z - 9) * flat], 2.4, 1.2, AMBER, { k: 1 });
};

const colossus = zombie((anim, t) => {
  const stone = { color: hex('#6c7078'), paint(q) { const f = fbm(q[0] * 0.14, q[1] * 0.14, q[2] * 0.14), v = Math.abs(noise(q[0] * 0.16 + 3, q[1] * 0.16, q[2] * 0.16) - 0.5); const c = mixc(hex('#484b52'), hex('#83878e'), step01(0.25, 0.7, f)); return v < 0.022 ? hex('#ff6a1e') : v < 0.045 ? V.mul(c, 0.4) : c; } };
  const hood = metal('#a33a30', { rust: 0.55, shine: 0.5 }), plate = metal('#7d8890', { rust: 0.35 }), core = glow('#ff7a26'), stripe = { color: hex('#d8a928'), paint: q => Math.abs(((q[1] + q[2]) / 7 % 1 + 1) % 1 - 0.5) < 0.25 ? hex('#d8a928') : hex('#22201c') };
  return { leg: 15, hip: 9, torso: 24, belly: [11, 14], chest: [13, 19], shoulder: 21, arm: 25, limb: 6.4, foot: 6.5, hands: 7, stride: 7, lift: 4, stoop: 0.24, open: 1.25, reach: 0.55, skull: 8.4, neck: -4, sway: 0.09, noFingers: true,
    mats: { skin: stone, top: stone, pants: stone, shoe: stone, glove: stone },
    headOver(mm, r, o) { mm.box([0, 0, 0], [r * 0.95, r * 0.95, r * 0.85], stone, { round: 2.4 }); mm.box([r * 0.7, 0, -r * 0.6], [r * 0.5, r * 0.75, r * 0.32], stone, { round: 1.2 }); for (const y of [-1, 1]) mm.box([r * 0.95, y * r * 0.42, r * 0.2], [r * 0.12, r * 0.26, r * 0.13], o.dead ? DARK : glow('#ffb03a'), { round: 0.4 }); mm.box([r * 0.75, 0, r * 0.52], [r * 0.35, r * 0.95, r * 0.18], stone, { round: 0.8 }); },
    wear(m, b) {
      m.box([12, 0, b.chest[2] - 1], [2.4, 11, 8], hood, { round: 2, turn: { pitch: -0.12 } }); m.ball([14.4, 0, b.chest[2] - 1], [1.6, 4, 4], core); m.ring([14.6, 0, b.chest[2] - 1], 4.4, 1, plate, { turn: { pitch: Math.PI / 2 } });
      for (const y of [-1, 1]) { m.box([-1, y * 21, b.chest[2] + 8], [9, 7.5, 3.2], y > 0 ? hood : plate, { round: 1.8, turn: { roll: y * 0.4 } }); m.box([-1, y * 25, b.chest[2] + 6.5], [5, 0.9, 2], stripe, { round: 0.4, turn: { roll: y * 0.4 } }); }
      m.limb([-9, -8, b.chest[2] + 5], [-17, -13, b.chest[2] + 19], 1.6, 1.4, metal('#59626a', { rust: 0.6 })); m.limb([-9, 6, b.chest[2] + 5], [-15, 8, b.chest[2] + 15], 1.4, 1.2, metal('#59626a', { rust: 0.6 }));
      m.box([-11, 0, b.chest[2] - 2], [3, 10, 8], plate, { round: 1.6 });
    },
    hand(m, b) { m.box(b.at, [7.4, 7.2, 7], stone, { round: 2.6, k: 1 }); for (const y of [-3.6, 0, 3.6]) m.box(V.add(b.at, [6, y, -1]), [2.4, 1.6, 3], stone, { round: 0.9 }); } };
});

export const LOOKS = { ...COMMON,
  bloated: { size: 1.05, build: bloated }, spitter: { size: 1.06, build: spitter }, fat: { size: 1.1, build: fat }, howler: { size: 1.08, build: howler },
  armored: { size: 1.12, build: armored }, cleaner: { size: 1.1, build: cleaner }, digger: { size: 1.12, build: digger },
  nest: { size: 1, build: nest, cell: 84 }, butcher: { size: 1.75, build: butcher, cell: 72 }, hive: { size: 1.5, build: hive, cell: 92 }, colossus: { size: 1.95, build: colossus, cell: 96 },
};
