// Os corpos: um esqueleto de duas pernas que serve a zumbis e jogadores, e o que cada tipo põe em cima dele.
import { V, hex, mixc, noise, fbm, step01 } from './sdf.mjs';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ---- materiais ----

const BLOOD = hex('#6d1414'), GRIME = hex('#2b2418');
/// Pele morta: manchada, com hematomas.
export const skin = (color, { dark = 0.72, seed = 0, spots = 0.5 } = {}) => {
  const base = hex(color), low = V.mul(base, dark), bruise = mixc(base, hex('#5b3a55'), 0.55);
  return { color: base, paint: (q, n, p) => { const f = noise(q[0] * 0.55 + seed, q[1] * 0.55, q[2] * 0.55); let c = mixc(low, base, step01(0.3, 0.55, f)); if (f > 0.78) c = mixc(c, bruise, spots); return c; } };
};
/// Tecido gasto. `tint`: a página troca a cor dele de um zumbi para o outro. `torn` diz quanto falta.
export const cloth = (color, { tint = false, torn = 0, blood = 0.3, seed = 0, under = '#7f9a5c', stripe, plaid } = {}) => {
  const base = hex(color), hole = V.mul(hex(under), 0.8);
  return { color: base, tint, paint(q) {
    const f = fbm(q[0] * 0.22 + seed, q[1] * 0.22, q[2] * 0.22 + seed), g = noise(q[0] * 0.5 + 9 + seed, q[1] * 0.5, q[2] * 0.5);
    let c = mixc(V.mul(base, 0.7), base, step01(0.3, 0.6, f));
    if (stripe && Math.abs(((q[0] / stripe.every) % 1 + 1) % 1 - 0.5) < 0.22) c = mixc(c, hex(stripe.color), 0.85);
    if (plaid && (Math.abs(((q[0] / 3.4) % 1 + 1) % 1 - 0.5) < 0.16 || Math.abs(((q[1] / 3.4) % 1 + 1) % 1 - 0.5) < 0.16)) c = V.mul(c, 0.62);
    if (g < torn * 0.45) return hole;
    if (g < torn * 0.45 + 0.05 && torn) return V.mul(base, 0.3);
    if (f > 1 - blood * 0.55) c = mixc(c, BLOOD, 0.8);
    return c;
  } };
};
export const plain = (color, { grime = 0.35, scale = 0.4, seed = 0 } = {}) => {
  const base = hex(color);
  return { color: base, paint: q => { const f = fbm(q[0] * scale + seed, q[1] * scale, q[2] * scale); return mixc(base, GRIME, grime * step01(0.5, 0.75, f)); } };
};
/// Metal riscado, com brilho pintado na parte de cima.
export const metal = (color, { rust = 0, shine = 0.35, seed = 0 } = {}) => {
  const base = hex(color), RUST = hex('#6f3a1c');
  return { color: base, paint(q, n, p) { const f = fbm(q[0] * 0.45 + seed, q[1] * 0.45, q[2] * 0.45); let c = mixc(base, RUST, step01(1 - rust, 1.05 - rust * 0.7, f + 0.15)); const s = noise(q[0] * 1.4, q[1] * 6, q[2] * 6); if (s > 0.8) c = V.mul(c, 1.25); return mixc(c, [0.88, 0.9, 0.92], shine * step01(0.55, 1, n[2])); } };
};
/// Aceso: não escurece e a página não deixa a noite apagar.
export const glow = color => ({ color: hex(color), glow: true });

const DARK = plain('#1c1a1e', { grime: 0 }), TOOTH = plain('#d8cfa8', { grime: 0.2 }), MOUTH = { color: hex('#2a0a0c') }, BONE = plain('#cfc6a4', { grime: 0.4 });
const FLESH = { color: hex('#8c2a2a'), paint: q => mixc(hex('#6b1717'), hex('#a8413a'), noise(q[0] * 1.5, q[1] * 1.5, q[2] * 1.5)) };

// ---- esqueleto ----

/// Joelho ou cotovelo entre `a` e `b`, com o lado para onde dobra.
function bend(a, b, l1, l2, toward) {
  const d = V.sub(b, a), l = Math.min(V.len(d), (l1 + l2) * 0.999), dir = V.norm(d), x = (l * l + l1 * l1 - l2 * l2) / (2 * l || 1);
  const side = V.norm(V.sub(toward, V.mul(dir, V.dot(toward, dir))));
  return { mid: V.add(V.add(a, V.mul(dir, x)), V.mul(side, Math.sqrt(Math.max(0, l1 * l1 - x * x)))), end: V.add(a, V.mul(dir, l)) };
}

/// Medidas de um corpo comum. Tudo pode ser trocado por tipo.
const BODY = { leg: 12, hip: 3.6, torso: 11, chest: [4.3, 6.2], belly: [4, 5], shoulder: 7, arm: 13, skull: 6.6, limb: 2.1, foot: 2.6, stoop: 0.22, stride: 5, lift: 3, sway: 0.1, bob: 1, neck: 1.5, reach: 0.88, open: 0.95, hands: 2.2 };

/// Onde fica cada junta no quadro `t` (0 a 1) da animação `anim`.
function pose(b, anim, t) {
  const p = { pitch: b.stoop, roll: 0, yaw: 0, lift: 0, head: { pitch: -0.12, roll: 0.12, yaw: 0 }, feet: [], hands: [], fall: 0, slump: 0 };
  const w = anim === 'walk' ? t * TAU : 0;
  for (const s of [-1, 1]) {
    const a = w + (s > 0 ? 0 : Math.PI), drag = s > 0 && b.limp ? 0.35 : 1;
    p.feet.push([Math.cos(a) * b.stride * (anim === 'walk' ? 1 : 0.35), s * b.hip * 1.05, Math.max(0, -Math.sin(a)) * b.lift * drag * (anim === 'walk' ? 1 : 0)]);
  }
  p.lift = anim === 'walk' ? -Math.abs(Math.cos(w)) * b.bob : -0.3 * b.bob;
  p.roll = anim === 'walk' ? Math.sin(w) * b.sway : 0; p.yaw = anim === 'walk' ? Math.cos(w) * b.sway * 1.2 : 0;
  p.head.roll += anim === 'walk' ? Math.sin(w + 0.8) * 0.12 : 0;
  let raise = 0.2, open = b.open, push = b.reach;
  if (anim === 'attack') { const k = Math.sin(clamp(t) * Math.PI); raise = 0.2 + (t < 0.4 ? 0.9 : -0.35) * k; push = b.reach * (t < 0.4 ? 0.7 : 1.12); p.pitch += t < 0.4 ? -0.2 : 0.3; p.head.pitch = -0.2; }
  for (const s of [-1, 1]) {
    const swing = anim === 'walk' ? Math.sin(w + (s > 0 ? 0.6 : 2.4)) : 0;
    p.hands.push([b.arm * push * (s > 0 ? 1 : 0.86), s * b.shoulder * open * (s > 0 ? 1.1 : 0.9), b.arm * (raise + swing * 0.09 - (s < 0 ? 0.16 : 0))]);
  }
  if (anim === 'die') {
    p.fall = 1 - (1 - clamp(t * 1.25)) ** 2; p.slump = clamp(t * 1.4);
    p.hands = [[-2, -b.shoulder - b.arm * 0.7, b.arm * 0.35 * (1 - p.slump) - 1], [b.arm * 0.4, b.shoulder + b.arm * 0.62, b.arm * 0.5 * (1 - p.slump) - 1]];
    p.feet = [[b.stride * 0.9 * (1 - t) + 1, -b.hip * 1.7, 0], [2.5 * p.slump, b.hip * 1.8, 0.5]];
    p.pitch = b.stoop * (1 - p.fall); p.head.roll = 0.5 * p.fall; p.head.yaw = 0.4 * p.fall;
  }
  return p;
}

/// Monta um corpo. `s.mats`: { skin, top, pants, shoe, sleeve }. `s.head(m, r, b)`, `s.wear(m, b)` e `s.hand(m, s)` completam.
/// `hold`: mãos em pontos fixos, relativos ao peito, para quem segura arma.
export function person(m, s, anim, t) {
  const b = { ...BODY, ...s }, p = pose(b, anim, t), { mats } = s, hip = b.leg + p.lift;
  if (s.hold) p.hands = s.hold;
  const whole = () => {
    const pelvis = [0, 0, hip];
    m.ball([0, 0, hip], [b.belly[0] * 0.92, b.belly[1] * 0.95, 3], mats.pants, { k: 1.5 });
    for (const i of [0, 1]) {
      const side = i ? 1 : -1, foot = V.add(p.feet[i], [0, 0, b.foot * 0.75]), top = [0, side * b.hip, hip], j = bend(top, foot, b.leg * 0.55, b.leg * 0.56, [1, 0, 0.1]);
      m.limb(top, j.mid, b.limb * 1.35, b.limb * 1.05, mats.pants, { k: 1 });
      m.limb(j.mid, j.end, b.limb * 1.05, b.limb * 0.85, s.shorts && i === s.shorts - 1 ? mats.skin : mats.pants, { k: 0.8 });
      m.limb(V.add(j.end, [-0.6, 0, -0.4]), V.add(j.end, [b.foot * 1.25, side * 0.4, -0.7]), b.foot * 0.78, b.foot * 0.7, s.barefoot && i === s.barefoot - 1 ? mats.skin : mats.shoe, {});
    }
    m.place({ pivot: pelvis, turn: { pitch: p.pitch, roll: p.roll, yaw: p.yaw } }, () => {
      const z = hip, chest = [0, 0, z + b.torso * 0.72];
      m.limb([0, 0, z + 1.5], [0, 0, z + b.torso * 0.45], b.belly[0], b.belly[0] * 1.02, mats.top, { k: 3 });
      m.ball([0, 0, z + b.torso * 0.32], [b.belly[0], b.belly[1], b.torso * 0.4], mats.top, { k: 2.5 });
      m.ball(chest, [b.chest[0], b.chest[1], b.torso * 0.4], mats.top, { k: 2.5 });
      s.wear?.(m, { ...b, z, chest, p, t, anim });
      for (const i of [0, 1]) {
        const side = i ? 1 : -1, a = [0.4, side * b.shoulder, z + b.torso * 0.86], to = V.add([0, 0, a[2]], p.hands[i]), j = bend(a, to, b.arm * 0.52, b.arm * 0.52, [0, side * 0.9, -0.9]);
        const bare = s.sleeve === 0 || (s.sleeve === 1 && i === 0), stump = s.stump === i + 1;
        m.limb(a, j.mid, b.limb * 1.25, b.limb, mats.sleeve ?? mats.top, { k: 1.6 });
        if (stump) { m.ball(j.mid, b.limb * 1.05, FLESH); m.limb(j.mid, V.mix(j.mid, j.end, 0.22), 0.8, 0.7, BONE); continue; }
        m.limb(V.mix(a, j.mid, 0.72), j.mid, b.limb * 1.02, b.limb * 0.98, bare ? mats.skin : mats.sleeve ?? mats.top, { k: 0.5 });
        m.limb(j.mid, j.end, b.limb * 0.95, b.limb * 0.82, mats.forearm ?? mats.skin, { k: 0.5 });
        m.ball(j.end, b.hands, mats.glove ?? mats.skin, { k: 0.8 });
        if (!s.hold && !s.noFingers) for (const f of [-1, 0, 1]) { const dir = V.norm(V.sub(j.end, j.mid)); m.limb(j.end, V.add(j.end, V.add(V.mul(dir, b.hands * 1.65), [0, f * b.hands * 0.72, f === 0 ? 0.4 : -0.5])), b.hands * 0.42, b.hands * 0.3, mats.glove ?? mats.skin, { k: 0.4 }); }
        s.hand?.(m, { i, side, at: j.end, from: j.mid, ...b });
      }
      const neck = [0.8, 0, z + b.torso * 1.02];
      m.limb([0.3, 0, z + b.torso * 0.9], V.add(neck, [0.6, 0, b.neck]), b.limb * 1.2, b.limb * 1.1, mats.skin, { k: 1 });
      const c = V.add(neck, [1.4, 0, b.neck + b.skull * 0.78]);
      m.place({ pivot: neck, turn: { pitch: -p.pitch * 0.75 + p.head.pitch, roll: p.head.roll, yaw: p.head.yaw } }, () => m.place({ to: c }, () => s.head(m, b.skull, { ...b, anim, t })));
    });
  };
  if (p.fall > 0) m.place({ pivot: [0, 0, 0], to: [6 * p.fall, 0, 1 + 3.4 * p.fall], turn: { pitch: -1.5 * p.fall, yaw: 0 } }, whole); else whole();
}

/// Cabeça de zumbi: crânio, queixo caído, dentes, olhos acesos. `hair`, `bald`, `brain` e `hat` variam.
export function zombieHead(m, r, { mats, eyes = '#ffe27a', hair, brain, jaw = 0.5, ears = true, wide = 1, extra, dead }) {
  const E = dead ? DARK : glow(eyes);
  m.ball([0, 0, 0.2 * r], [r * 0.98, r * 0.93 * wide, r * 0.95], mats.skin, { k: 1 });
  m.ball([r * 0.35, 0, -r * 0.42], [r * 0.7, r * 0.68 * wide, r * 0.5], mats.skin, { k: 1.6 });
  // boca aberta, com o queixo solto
  m.ball([r * 0.8, 0, -r * 0.44], [r * 0.34, r * 0.42 * wide, r * (0.16 + 0.24 * jaw)], MOUTH);
  m.limb([r * 0.45, -r * 0.34, -r * (0.72 + 0.3 * jaw)], [r * 0.45, r * 0.34, -r * (0.72 + 0.3 * jaw)], r * 0.33, r * 0.33, mats.skin, { k: 1.4 });
  for (const y of [-0.24, -0.02, 0.2]) m.box([r * 1.02, y * r * wide, -r * 0.27], [r * 0.07, r * 0.085, r * 0.1], TOOTH, { round: 0.1 });
  for (const y of [-0.13, 0.12]) m.box([r * 0.92, y * r * wide, -r * (0.55 + 0.22 * jaw)], [r * 0.07, r * 0.08, r * 0.1], TOOTH, { round: 0.1 });
  for (const s of [-1, 1]) {
    m.ball([r * 0.78, s * r * 0.36 * wide, r * 0.2], [r * 0.24, r * 0.3, r * 0.29], DARK);
    m.ball([r * 0.95, s * r * 0.36 * wide, r * 0.2], r * (s > 0 ? 0.19 : 0.15), E);
    m.limb([r * 0.86, s * r * 0.12, r * 0.4], [r * 0.72, s * r * 0.62 * wide, r * 0.56], r * 0.13, r * 0.11, mats.skin, { k: 0.5 });
    if (ears) m.ball([-r * 0.05, s * r * 0.95 * wide, 0], [r * 0.2, r * 0.13, r * 0.27], mats.skin);
  }
  m.ball([r * 1.0, 0, -r * 0.02], [r * 0.13, r * 0.12, r * 0.13], DARK);
  if (hair) hair(m, r);
  if (brain) { m.ball([-r * 0.12, r * 0.42, r * 0.74], [r * 0.5, r * 0.44, r * 0.36], FLESH); m.limb([-r * 0.3, r * 0.4, r * 1.06], [r * 0.2, r * 0.45, r * 0.98], r * 0.09, r * 0.09, { color: hex('#c96f68') }, { k: 0.3 }); }
  extra?.(m, r);
}

const tuft = (color, list) => { const mat = plain(color, { grime: 0.1 }); return (m, r) => { for (const [x, y, z, a, b, c] of list) m.ball([x * r, y * r, z * r], [a * r, b * r, c * r], mat, { k: 0.9 }); }; };
const HAIR = {
  messy: c => tuft(c, [[-0.3, 0, 0.75, 0.75, 0.85, 0.42], [-0.7, 0, 0.2, 0.42, 0.8, 0.7], [0.35, 0.3, 0.98, 0.35, 0.3, 0.22], [0.42, -0.25, 1.0, 0.3, 0.3, 0.24], [-0.3, -0.7, 0.9, 0.3, 0.3, 0.3]]),
  long: c => tuft(c, [[-0.25, 0, 0.72, 0.82, 0.95, 0.5], [-0.72, 0, -0.1, 0.42, 0.95, 1.0], [-0.2, 0.92, -0.2, 0.5, 0.24, 0.9], [-0.2, -0.92, -0.1, 0.5, 0.24, 0.8], [-0.8, 0.3, -0.9, 0.3, 0.45, 0.55]]),
  sides: c => tuft(c, [[-0.45, 0.8, 0.15, 0.5, 0.28, 0.42], [-0.45, -0.8, 0.15, 0.5, 0.28, 0.42], [-0.85, 0, 0.05, 0.28, 0.7, 0.4]]),
  mohawk: c => tuft(c, [[0.45, 0, 0.98, 0.3, 0.16, 0.4], [0, 0, 1.2, 0.36, 0.18, 0.5], [-0.45, 0, 1.05, 0.36, 0.18, 0.5], [-0.8, 0, 0.6, 0.3, 0.16, 0.45]]),
};

// ---- os zumbis ----

const GREEN = '#86ab5a', SHOE = plain('#2c2622'), JEANS = '#46566e';
const zombie = spec => (m, anim, t) => {
  const s = typeof spec === 'function' ? spec(anim, t) : spec;
  person(m, { ...s, head: (mm, r, b) => { (s.headOver ?? zombieHead)(mm, r, { mats: s.mats, ...s.face, jaw: anim === 'attack' ? 1 : s.face?.jaw ?? 0.5, dead: anim === 'die' && t > 0.4, anim, t }); } }, anim, t);
};
const ribs = (m, b) => { for (const k of [0, 1, 2]) m.limb([b.chest[0] - 0.2 + (3.2 - Math.abs(k - 1) * 0.4), -4.4, b.chest[2] - 1.6 + k * 2 - 1], [b.chest[0] + 3.9, -1.6, b.chest[2] - 2 + k * 2 - 1], 0.55, 0.5, BONE); };
const wound = (m, b, y = 2.4, z = 0) => m.ball([b.chest[0] + 3.1, y, b.chest[2] + z], [1.7, 2.1, 2], FLESH, { k: 0.4 });

/// Cada aparência de zumbi: `size` é a escala do corpo inteiro.
export const LOOKS = {
  walkerA: { size: 1, build: zombie({ limp: true, sleeve: 1, shorts: 1, barefoot: 1,
    mats: { skin: skin(GREEN), top: cloth('#c2c2c2', { tint: true, torn: 0.75, plaid: true, under: GREEN }), pants: cloth(JEANS, { torn: 0.4, seed: 3, under: GREEN }), shoe: SHOE },
    face: { hair: HAIR.messy('#3b2a1c') }, wear: (m, b) => wound(m, b) }) },
  walkerB: { size: 0.95, build: zombie({ limp: true, sleeve: 0, hip: 3.4, shoulder: 6.2, chest: [4, 5.4], stride: 4.4, shorts: 1, barefoot: 2,
    mats: { skin: skin('#92b06b', { seed: 4 }), top: cloth('#cacaca', { tint: true, torn: 0.55, seed: 7, under: GREEN }), pants: cloth('#c0c0c0', { tint: true, torn: 0.5, seed: 9, under: GREEN }), shoe: plain('#7a2f36') },
    face: { hair: HAIR.long('#5b3b22'), jaw: 0.7 },
    wear: (m, b) => { m.tube([0, 0, b.z - 5], [0, 0, b.z + 1], 5.4, cloth('#c0c0c0', { tint: true, torn: 0.6, seed: 9, under: GREEN }), { round: 1.2, k: 1.5 }); } }) },
  walkerC: { size: 1.06, build: zombie({ limp: true, sleeve: 1, stump: 1, belly: [4.7, 5.6], skull: 6.4,
    mats: { skin: skin('#7d9e60', { seed: 8 }), top: cloth('#d6d2c4', { torn: 0.35, seed: 5, under: GREEN, blood: 0.8 }), pants: cloth('#c4c4c4', { tint: true, torn: 0.3, seed: 2, under: GREEN }), shoe: SHOE },
    face: { hair: HAIR.sides('#4a4440'), brain: true, jaw: 0.8 },
    wear: (m, b) => { const o = cloth('#c4c4c4', { tint: true, torn: 0.2, seed: 2 }); m.box([b.chest[0] + 3.7, 0, b.chest[2] - 2.6], [0.8, 3.4, 3.6], o, { round: 0.7 }); for (const y of [-2.6, 2.6]) m.limb([b.chest[0] + 3.4, y, b.chest[2]], [-3, y, b.chest[2] + 3.6], 0.8, 0.8, o); } }) },
  runnerA: { size: 0.92, build: zombie({ leg: 13, torso: 10, chest: [3.6, 5], belly: [3, 3.9], limb: 1.75, stoop: 0.62, stride: 9, lift: 6, bob: 2.2, sway: 0.16, arm: 13, reach: 0.72, skull: 6.2, sleeve: 0,
    mats: { skin: skin('#b4ba62', { seed: 2 }), top: cloth('#c8c8c8', { tint: true, torn: 0.6, seed: 12, under: '#b4ba62' }), pants: cloth('#3a3f47', { torn: 0.3, stripe: null, seed: 4, under: '#b4ba62' }), shoe: plain('#b9b3a6') },
    face: { eyes: '#ff8a4a', hair: HAIR.mohawk('#a3372a'), jaw: 1 }, wear: ribs }) },
  runnerB: { size: 0.92, build: zombie({ leg: 13, torso: 10, chest: [3.6, 5], belly: [3, 3.9], limb: 1.75, stoop: 0.62, stride: 9, lift: 6, bob: 2.2, sway: 0.16, arm: 13, reach: 0.72, skull: 6.2, sleeve: 1,
    mats: { skin: skin('#a9b45a', { seed: 6 }), top: cloth('#c8c8c8', { tint: true, torn: 0.2, seed: 15, stripe: { every: 5, color: '#e8e4d8' }, under: '#a9b45a' }), pants: cloth('#c0c0c0', { tint: true, torn: 0.3, seed: 5, under: '#a9b45a' }), shoe: plain('#b9b3a6') },
    face: { eyes: '#ff8a4a', jaw: 1, extra(m, r) { const c = cloth('#c8c8c8', { tint: true, seed: 3, blood: 0.1 }); m.ball([-r * 0.18, 0, r * 0.3], [r * 1.0, r * 1.02, r * 0.95], c, { k: 0.6 }); m.ball([-r * 0.75, 0, -r * 0.5], [r * 0.55, r * 0.8, r * 0.5], c, { k: 1 }); } } }) },
};
export { HAIR, zombie, ribs, wound, DARK, TOOTH, MOUTH, BONE, FLESH, SHOE, JEANS, GREEN, BODY, TAU, clamp, bend };
