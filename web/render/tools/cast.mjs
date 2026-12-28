// Os quatro jogáveis. Cores vivas e um adereço nas costas, para ninguém confundir com a horda. A arma é outra peça (things.mjs).
import { V, hex, mixc, noise } from './sdf.mjs';
import { person, skin, cloth, plain, metal, glow, HAIR, DARK, clamp } from './people.mjs';

const HOLD = [[12.5, -1.6, -5.2], [7.4, 4.6, -6.4]];
const human = (color, seed = 0) => ({ color: hex(color), paint: q => mixc(hex(color), V.mul(hex(color), 0.86), noise(q[0] * 0.4 + seed, q[1] * 0.4, q[2] * 0.4)) });

function face(m, r, { mats, dead, beard, brow = '#3b2616', smile, goggles }) {
  m.ball([0, 0, r * 0.1], [r * 0.96, r * 0.92, r * 0.98], mats.skin, { k: 1 }); m.ball([r * 0.32, 0, -r * 0.45], [r * 0.66, r * 0.66, r * 0.5], mats.skin, { k: 1.4 });
  for (const s of [-1, 1]) {
    if (!goggles) { m.ball([r * 0.84, s * r * 0.34, r * 0.12], [r * 0.16, r * 0.2, r * 0.25], plain('#f4f1e8', { grime: 0 })); if (!dead) m.ball([r * 0.98, s * r * 0.31, r * 0.1], [r * 0.08, r * 0.12, r * 0.16], DARK); }
    m.limb([r * 0.92, s * r * 0.16, r * 0.42], [r * 0.8, s * r * 0.54, r * 0.44], r * 0.09, r * 0.07, plain(brow, { grime: 0 }));
    m.ball([0, s * r * 0.92, 0], [r * 0.2, r * 0.14, r * 0.27], mats.skin);
  }
  m.ball([r * 0.99, 0, -r * 0.1], [r * 0.17, r * 0.15, r * 0.14], mats.skin, { k: 0.4 });
  if (beard) { m.ball([r * 0.42, 0, -r * 0.58], [r * 0.62, r * 0.7, r * 0.42], plain(beard, { grime: 0 }), { k: 0.6 }); }
  m.limb([r * 0.95, -r * 0.18, -r * 0.4], [r * 0.95, r * 0.2, -r * (smile ? 0.34 : 0.4)], r * 0.07, r * 0.05, { color: hex('#5a1c1c') });
}
const goggles = (m, r, frame, lens, z = 0.14) => { m.tube([0, 0, r * (z - 0.1)], [0, 0, r * (z + 0.1)], r * 1.0, plain(frame, { grime: 0 }), {}); for (const s of [-1, 1]) { m.ball([r * 0.86, s * r * 0.36, r * z], [r * 0.24, r * 0.33, r * 0.3], plain(frame, { grime: 0 })); m.ball([r * 1.0, s * r * 0.36, r * z], [r * 0.16, r * 0.24, r * 0.21], glow(lens)); } };

const hero = spec => (m, anim, t) => { const s = spec(m), armed = anim !== 'die'; person(m, { leg: 12, torso: 11.5, stoop: 0.1, skull: 6.9, stride: 6, lift: 4, bob: 1.3, sway: 0.07, limb: 2.3, hands: 2.4, foot: 3, noFingers: true, ...s, hold: armed ? HOLD : undefined, head: (mm, r) => s.top(mm, r, anim === 'die' && t > 0.4) }, anim, t); };

const sapador = hero(() => {
  const blue = cloth('#2f78e6', { blood: 0, seed: 2 }), vest = plain('#ff8d1f', { grime: 0.15 }), tape = plain('#f3efcf', { grime: 0 }), s = human('#d99a6c'), hat = plain('#ffcf2e', { grime: 0.12 });
  return { mats: { skin: s, top: blue, pants: blue, shoe: plain('#4a3322'), glove: plain('#e8dcc0'), forearm: s },
    top(m, r, dead) { face(m, r, { mats: { skin: s }, dead, beard: '#4a2f1a' }); m.ball([-r * 0.04, 0, r * 0.42], [r * 1.12, r * 1.08, r * 0.82], hat); m.tube([r * 0.12, 0, r * 0.38], [r * 0.12, 0, r * 0.54], r * 1.26, hat, {}); m.limb([-r * 0.8, 0, r * 0.95], [r * 0.75, 0, r * 1.12], r * 0.17, r * 0.17, hat, { k: 0.5 }); m.tube([r * 0.95, 0, r * 0.82], [r * 1.3, 0, r * 0.78], r * 0.28, metal('#6a6f76')); m.ball([r * 1.32, 0, r * 0.78], r * 0.22, glow('#fff6c4')); },
    wear(m, b) {
      m.tube([0, 0, b.z + 3], [0, 0, b.z + 10.5], 6.3, vest, { round: 2, k: 1 }); for (const y of [-3, 3]) m.limb([5.8, y, b.z + 3], [5.4, y, b.z + 10], 0.9, 0.9, tape); m.ring([0, 0, b.z + 5], 6.3, 0.7, tape);
      // bananas de dinamite nas costas
      for (const y of [-4, -1.4, 1.4, 4]) { m.tube([-7.6, y, b.z + 1], [-7.6, y, b.z + 12], 1.5, plain('#d8352b', { grime: 0.1 })); m.limb([-7.6, y, b.z + 12], [-8, y + 0.5, b.z + 14.4], 0.35, 0.3, tape); } m.box([-7.6, 0, b.z + 6], [1.9, 6, 1], plain('#3a2a1c'), {});
    } };
});
const piromaniaca = hero(() => {
  const coat = plain('#a8321f', { grime: 0.12 }), s = human('#f0b890', 3), hair = plain('#ff5a1a', { grime: 0 }), tip = plain('#ffc02e', { grime: 0 }), tank = metal('#e2541d', { shine: 0.6 });
  return { shoulder: 6.2, hip: 3.5, chest: [4, 5.4], mats: { skin: s, top: coat, pants: plain('#2b2a35', { grime: 0.2 }), shoe: plain('#7d2a1c'), glove: plain('#ff7a2e'), forearm: coat },
    top(m, r, dead) { face(m, r, { mats: { skin: s }, dead, brow: '#a33412', smile: true }); goggles(m, r, '#3a2a26', '#ffb347', 0.62);
      for (const [x, y, z, a, b, c] of [[-0.3, 0, 0.7, 0.85, 0.95, 0.5], [-0.75, 0, 0.1, 0.5, 0.95, 0.9], [-0.9, 0.5, 0.75, 0.5, 0.4, 0.5], [-0.9, -0.5, 0.7, 0.5, 0.4, 0.5], [-0.3, 0.55, 1.1, 0.4, 0.36, 0.5], [-0.35, -0.5, 1.12, 0.4, 0.36, 0.5], [0, 0, 1.25, 0.4, 0.36, 0.5]]) m.ball([x * r, y * r, z * r], [a * r, b * r, c * r], hair, { k: 1.4 });
      for (const [x, y, z] of [[-1.25, 0.7, 1.2], [-1.25, -0.65, 1.15], [-0.45, 0.75, 1.65], [-0.5, -0.7, 1.7], [0, 0, 1.85], [-1.45, 0, 0.7]]) m.limb([x * r * 0.7, y * r * 0.75, z * r * 0.78], [x * r, y * r, z * r], r * 0.26, r * 0.07, tip, { k: 0.8 }); },
    wear(m, b) { m.tube([0, 0, b.z - 0.6], [0, 0, b.z + 1.4], 5.2, plain('#ffb52e'), {}); for (const y of [-2.7, 2.7]) { m.tube([-6.4, y, b.z + 1], [-6.4, y, b.z + 11.5], 2.5, tank, { round: 1.4 }); m.tube([-6.4, y, b.z + 11.4], [-6.4, y, b.z + 13], 0.9, metal('#8d8f94')); } m.box([4.6, 0, b.z + 8], [0.6, 0.6, 4], plain('#ffb52e'), {}); } };
});
const eletricista = hero(() => {
  const yellow = plain('#ffd91f', { grime: 0.12 }), navy = plain('#27405f', { grime: 0.15 }), s = human('#8a5a3c', 5), copper = metal('#d98a3c', { shine: 0.6 });
  return { mats: { skin: s, top: yellow, pants: navy, shoe: plain('#22252b'), glove: plain('#e0483a'), forearm: yellow },
    top(m, r, dead) { face(m, r, { mats: { skin: s }, dead, brow: '#1d120b', beard: '#1d120b' }); goggles(m, r, '#2b3440', '#8df3ff'); const hat = plain('#f4f4ee', { grime: 0.08 }); m.ball([-r * 0.04, 0, r * 0.48], [r * 1.1, r * 1.06, r * 0.8], hat); m.tube([r * 0.16, 0, r * 0.46], [r * 0.16, 0, r * 0.6], r * 1.2, hat); m.limb([r * 0.95, -r * 0.1, r * 1.0], [r * 0.95, r * 0.14, r * 0.7], r * 0.1, r * 0.1, glow('#ffd91f')); },
    wear(m, b) { m.ring([0, 0, b.z + 3.4], 6.1, 0.8, plain('#e8f0f2')); m.box([-7, 0, b.z + 6], [2.2, 4.6, 5], navy, { round: 1 });
      for (const y of [-2.6, 2.6]) { for (let i = 0; i < 4; i++) m.ring([-7.4, y, b.z + 11.6 + i * 1.5], 1.5, 0.6, copper); m.tube([-7.4, y, b.z + 11], [-7.4, y, b.z + 17], 0.8, plain('#e8e4da')); m.ball([-7.4, y, b.z + 18.4], 1.7, glow('#a8f4ff')); } } };
});
const geada = hero(() => {
  const parka = plain('#27b4d4', { grime: 0.08 }), fur = { color: hex('#eef4f4'), paint: q => mixc(hex('#c4d6dc'), hex('#ffffff'), noise(q[0] * 1.3, q[1] * 1.3, q[2] * 1.3)) }, s = human('#f2cdb2', 8), white = plain('#e8f1f4', { grime: 0.05 });
  return { chest: [5, 6.6], belly: [5, 6], shoulder: 7, limb: 2.7, mats: { skin: s, top: parka, pants: plain('#23506b', { grime: 0.1 }), shoe: white, glove: white, forearm: parka },
    top(m, r, dead) { face(m, r, { mats: { skin: s }, dead, brow: '#8a7468', smile: true }); m.ball([-r * 0.32, 0, r * 0.18], [r * 0.98, r * 1.12, r * 1.12], parka, { k: 0.8 }); m.ball([r * 0.5, 0, r * 1.0], [r * 0.32, r * 0.55, r * 0.3], plain('#dfeef4', { grime: 0 }), { k: 0.8 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; m.ball([r * 0.42, Math.cos(a) * r * 0.98, r * 0.08 + Math.sin(a) * r * 1.02], r * 0.3, fur, { k: 0.7 }); } },
    wear(m, b) { m.ring([0, 0, b.z - 0.6], 5.8, 1.5, fur); m.tube([-7.2, 0, b.z + 1.5], [-7.2, 0, b.z + 12], 3.3, metal('#dfe8ec', { shine: 0.7 }), { round: 1.6 }); m.ring([-7.2, 0, b.z + 6.5], 3.4, 0.7, glow('#7ff2ff')); m.limb([5, -5, b.z + 11], [5.6, 4.6, b.z + 2], 0.8, 0.8, white); } };
});

export const LOOKS = { sapador: { size: 1.12, build: sapador }, piromaniaca: { size: 1.12, build: piromaniaca }, eletricista: { size: 1.12, build: eletricista }, geada: { size: 1.12, build: geada } };
