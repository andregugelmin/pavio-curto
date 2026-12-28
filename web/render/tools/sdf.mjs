// O escultor: figuras feitas de cápsulas, elipsoides e caixas, vistas de cima em diagonal, com contorno de tinta.
// Só o Node usa. x é para a frente do corpo, y para a direita dele, z para cima; as medidas são unidades do mapa.
// Cada ponto sai com cor, normal vista da tela e distância até a silhueta, para a página iluminar e contornar.

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const matMul = (a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]); return o; };
const apply = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
/// Giros em radianos: `yaw` em volta de z, `pitch` inclina para a frente (de z para x), `roll` para a direita (de z para y).
export function rot({ yaw = 0, pitch = 0, roll = 0 } = {}) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  return matMul([cy, -sy, 0, sy, cy, 0, 0, 0, 1], matMul([cp, 0, sp, 0, 1, 0, -sp, 0, cp], [1, 0, 0, 0, cr, sr, 0, -sr, cr]));
}

export const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
export const mixc = V.mix;
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/// Ruído suave de 0 a 1.
export function noise(x, y = 0, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k);
  const l = (a, b, t) => a + (b - a) * t;
  const q = c => l(l(hash(i, j, c), hash(i + 1, j, c), u), l(hash(i, j + 1, c), hash(i + 1, j + 1, c), u), v);
  return l(q(k), q(k + 1), w);
}
export const fbm = (x, y, z = 0) => noise(x, y, z) * 0.55 + noise(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 3, z * 4.3) * 0.15;
export const step01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const BALL = 0, BOX = 1, LIMB = 2, TUBE = 3, RING = 4;

/// Uma figura em montagem. `mat` é { color, tint, glow, paint(q, n, p) => cor }: `q` é o ponto preso à peça.
export class Model {
  prims = []; #m = ID; #t = [0, 0, 0]; #scale = 1;

  /// Tudo o que `fn` montar é girado por `turn` em volta de `pivot` e levado a `to` (o próprio pivô, se faltar).
  place({ pivot = [0, 0, 0], to = pivot, turn = {}, scale = 1 }, fn) {
    const was = [this.#m, this.#t, this.#scale], r = Array.isArray(turn) ? turn : rot(turn);
    // p' = m (r (p - pivot) s + to) + t
    const shift = V.sub(to, V.mul(apply(r, pivot), scale));
    this.#t = V.add(V.mul(apply(this.#m, shift), this.#scale), this.#t);
    this.#m = matMul(this.#m, r); this.#scale *= scale;
    fn(this);
    [this.#m, this.#t, this.#scale] = was;
    return this;
  }
  #p(v) { return V.add(V.mul(apply(this.#m, v), this.#scale), this.#t); }
  #add(type, mat, c, half, r, turn, o) {
    const s = this.#scale, m = matMul(this.#m, turn ? (Array.isArray(turn) ? turn : rot(turn)) : ID);
    const [hx, hy, hz] = half;
    const reach = type === BALL ? Math.max(hx, hy, hz) : type === RING ? hx + r : Math.hypot(hx, hy, hz) + (type === BOX ? 0 : r);
    this.prims.push({ type, mat, c: this.#p(c), h: [hx * s, hy * s, hz * s], r: r * s, m, k: (o.k ?? 0) * s, reach: reach * s, scale: s, cut: !!o.cut });
    return this;
  }
  ball(c, r, mat, o = {}) { return this.#add(BALL, mat, c, Array.isArray(r) ? r : [r, r, r], 0, o.turn, o); }
  box(c, half, mat, o = {}) { return this.#add(BOX, mat, c, half, o.round ?? 0.4, o.turn, o); }
  /// Cápsula de `a` a `b`, com um raio em cada ponta.
  limb(a, b, r1, r2, mat, o = {}) { return this.#axis(LIMB, a, b, r1, r2, mat, o); }
  /// Cilindro de `a` a `b`, com as pontas retas.
  tube(a, b, r, mat, o = {}) { return this.#axis(TUBE, a, b, r, o.round ?? 0.2, mat, o); }
  #axis(type, a, b, r1, r2, mat, o) {
    const d = V.sub(b, a), l = V.len(d) || 1e-6, x = V.mul(d, 1 / l);
    const side = V.norm(Math.abs(x[2]) > 0.98 ? V.cross([0, 1, 0], x) : V.cross([0, 0, 1], x)), up = V.cross(x, side);
    const m = [x[0], side[0], up[0], x[1], side[1], up[1], x[2], side[2], up[2]], s = this.#scale;
    this.#add(type, mat, V.mix(a, b, 0.5), [l / 2, 0, 0], Math.max(r1, r2), m, o);
    const p = this.prims.at(-1);
    p.r1 = r1 * s; p.r2 = r2 * s;
    if (type === TUBE) p.reach = Math.hypot(l / 2, r1) * s;
    return this;
  }
  /// Argola deitada no plano xy da peça.
  ring(c, R, r, mat, o = {}) { return this.#add(RING, mat, c, [R, R, r], r, o.turn, o); }
}

function distance(p, x, y, z) {
  const c = p.c, m = p.m, dx = x - c[0], dy = y - c[1], dz = z - c[2];
  const lx = m[0] * dx + m[3] * dy + m[6] * dz, ly = m[1] * dx + m[4] * dy + m[7] * dz, lz = m[2] * dx + m[5] * dy + m[8] * dz, h = p.h;
  switch (p.type) {
    case BALL: {
      const a = lx / h[0], b = ly / h[1], e = lz / h[2], k0 = Math.sqrt(a * a + b * b + e * e);
      if (k0 < 1e-6) return -Math.min(h[0], h[1], h[2]);
      const g = a / h[0], i = b / h[1], j = e / h[2];
      return k0 * (k0 - 1) / Math.sqrt(g * g + i * i + j * j);
    }
    case BOX: {
      const r = p.r, qx = Math.abs(lx) - h[0] + r, qy = Math.abs(ly) - h[1] + r, qz = Math.abs(lz) - h[2] + r;
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
      return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
    }
    case LIMB: {
      const t = Math.max(0, Math.min(1, (lx + h[0]) / (2 * h[0]))), ax = lx + h[0] - t * 2 * h[0];
      return Math.sqrt(ax * ax + ly * ly + lz * lz) - p.r1 - (p.r2 - p.r1) * t;
    }
    case TUBE: {
      const r = p.r2, qx = Math.abs(lx) - h[0] + r, qr = Math.sqrt(ly * ly + lz * lz) - p.r1 + r, ox = Math.max(qx, 0), or = Math.max(qr, 0);
      return Math.sqrt(ox * ox + or * or) + Math.min(Math.max(qx, qr), 0) - r;
    }
    default: {
      const q = Math.sqrt(lx * lx + ly * ly) - h[0];
      return Math.sqrt(q * q + lz * lz) - p.r;
    }
  }
}

let hitPrim = null;
/// Distância à figura; `hitPrim` fica com a peça mais próxima.
function field(list, x, y, z) {
  let d = 1e9, near = 1e9; hitPrim = null;
  for (let i = 0; i < list.length; i++) {
    const p = list[i], e = distance(p, x, y, z);
    if (p.cut) { if (-e > d) { d = -e; } continue; }
    if (e < near) { near = e; hitPrim = p; }
    const k = p.k;
    if (k > 0 && d < 1e8) { const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; } else if (e < d) d = e;
  }
  return d;
}

/// Inclinação da câmera, em radianos acima do chão.
export const TILT = 0.64;
const SIN = Math.sin(TILT), COS = Math.cos(TILT);
const OVER = 2; // amostras por ponto, em cada eixo
/// Até onde, em unidades, a distância à silhueta é guardada.
export const HALO = 5;

/// Desenha a figura olhando para `angle` (0 é a direita da tela, com y para baixo).
/// `cell`: { w, h, x, y } em unidades, com (x, y) o ponto dos pés dentro do quadro. `scale`: pontos por unidade.
/// Devolve { w, h, color (RGBA), normal (RGB: normal x, normal y, silhueta e tecido) }.
export function render(model, angle, cell, scale, { ink = 0.75, crease = 1.1, tilt = TILT } = {}) {
  const sin = tilt === TILT ? SIN : Math.sin(tilt), cos = tilt === TILT ? COS : Math.cos(tilt);
  const w = Math.round(cell.w * scale), h = Math.round(cell.h * scale), W = w * OVER, H = h * OVER, step = 1 / (scale * OVER);
  const ca = Math.cos(angle), sa = Math.sin(angle);
  // a direção do olhar e os eixos da tela, já no espaço da figura
  const inv = v => [v[0] * ca + v[1] * sa, -v[0] * sa + v[1] * ca, v[2]];
  const look = inv([0, -cos, -sin]), right = inv([1, 0, 0]), down = inv([0, sin, -cos]);
  const flat = model.prims.map(p => ({ p, sx: V.dot(p.c, right), sy: V.dot(p.c, down), sz: V.dot(p.c, look), r: p.reach + p.k }));
  let zMin = 1e9, zMax = -1e9;
  for (const f of flat) { if (f.p.cut) continue; zMin = Math.min(zMin, f.sz - f.r); zMax = Math.max(zMax, f.sz + f.r); }
  const depth = new Float32Array(W * H).fill(1e9), rgb = new Float32Array(W * H * 3), nor = new Float32Array(W * H * 2), kind = new Uint8Array(W * H);
  const near = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const sx = (i + 0.5) * step - cell.x, sy = (j + 0.5) * step - cell.y;
    near.length = 0; let from = 1e9, to = -1e9, solid = false;
    for (const f of flat) {
      const dx = sx - f.sx, dy = sy - f.sy, r = f.r + 0.6, q = r * r - dx * dx - dy * dy;
      if (q <= 0) continue;
      near.push(f.p);
      if (f.p.cut) continue;
      solid = true; const e = Math.sqrt(q); from = Math.min(from, f.sz - e); to = Math.max(to, f.sz + e);
    }
    if (!solid) continue;
    const ox = right[0] * sx + down[0] * sy, oy = right[1] * sx + down[1] * sy, oz = right[2] * sx + down[2] * sy;
    let t = from, d = 0, n = 0;
    for (; n < 90 && t < to; n++) { d = field(near, ox + look[0] * t, oy + look[1] * t, oz + look[2] * t); if (d < 0.02) break; t += Math.max(d * 0.85, 0.02); }
    if (d >= 0.06 || t >= to) continue;
    const x = ox + look[0] * t, y = oy + look[1] * t, z = oz + look[2] * t, prim = hitPrim, e = 0.05;
    let N = [field(near, x + e, y, z) - field(near, x - e, y, z), field(near, x, y + e, z) - field(near, x, y - e, z), field(near, x, y, z + e) - field(near, x, y, z - e)];
    N = V.norm(N);
    const at = j * W + i, mat = prim.mat, m = prim.m, c = prim.c, s = 1 / prim.scale;
    const dx = (x - c[0]) * s, dy = (y - c[1]) * s, dz = (z - c[2]) * s;
    const q = [m[0] * dx + m[3] * dy + m[6] * dz, m[1] * dx + m[4] * dy + m[7] * dz, m[2] * dx + m[5] * dy + m[8] * dz];
    let col = mat.paint ? mat.paint(q, [m[0] * N[0] + m[3] * N[1] + m[6] * N[2], m[1] * N[0] + m[4] * N[1] + m[7] * N[2], m[2] * N[0] + m[5] * N[1] + m[8] * N[2]], [x, y, z]) : mat.color;
    if (!mat.glow) {
      // cantos escuros: quanto há de figura perto deste ponto, para fora
      let shade = 0;
      for (const [r, k] of [[1.2, 0.5], [3, 0.35]]) shade += k * Math.max(0, 1 - field(near, x + N[0] * r, y + N[1] * r, z + N[2] * r) / r);
      const light = (1 - 0.75 * Math.min(1, shade)) * (0.86 + 0.14 * N[2]);
      col = [Math.min(0.88, col[0] * light), Math.min(0.88, col[1] * light), Math.min(0.88, col[2] * light)];
    }
    depth[at] = t; kind[at] = mat.tint ? 2 : 1;
    rgb[at * 3] = col[0]; rgb[at * 3 + 1] = col[1]; rgb[at * 3 + 2] = col[2];
    nor[at * 2] = V.dot(N, right); nor[at * 2 + 1] = V.dot(N, down);
  }
  return finish({ W, H, w, h, depth, rgb, nor, kind, step, ink, crease });
}

/// Distância, em amostras, até a silhueta mais próxima. Duas varreduras com vetores, boa o bastante para contorno.
function outside(kind, W, H) {
  const vx = new Int16Array(W * H).fill(9999), vy = new Int16Array(W * H).fill(9999), at = (x, y) => y * W + x;
  for (let i = 0; i < W * H; i++) if (kind[i]) vx[i] = vy[i] = 0;
  const pull = (i, x, y, ox, oy) => {
    if (x + ox < 0 || x + ox >= W || y + oy < 0 || y + oy >= H) return;
    const j = at(x + ox, y + oy); if (vx[j] === 9999) return;
    const a = vx[j] + ox, b = vy[j] + oy;
    if (vx[i] === 9999 || a * a + b * b < vx[i] * vx[i] + vy[i] * vy[i]) { vx[i] = a; vy[i] = b; }
  };
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) { const i = at(x, y); pull(i, x, y, -1, 0); pull(i, x, y, 0, -1); pull(i, x, y, -1, -1); pull(i, x, y, 1, -1); } for (let x = W - 1; x >= 0; x--) pull(at(x, y), x, y, 1, 0); }
  for (let y = H - 1; y >= 0; y--) { for (let x = W - 1; x >= 0; x--) { const i = at(x, y); pull(i, x, y, 1, 0); pull(i, x, y, 0, 1); pull(i, x, y, 1, 1); pull(i, x, y, -1, 1); } for (let x = 0; x < W; x++) pull(at(x, y), x, y, -1, 0); }
  return i => (vx[i] === 9999 ? 9999 : Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]));
}

function finish({ W, H, w, h, depth, rgb, nor, kind, step, ink, crease }) {
  const far = outside(kind, W, H), alpha = new Float32Array(W * H), INK = [0.045, 0.04, 0.055];
  for (let i = 0; i < W * H; i++) {
    if (!kind[i]) { alpha[i] = Math.max(0, Math.min(1, (ink - far(i) * step) / step + 0.5)); rgb.set(INK, i * 3); continue; }
    alpha[i] = 1;
    // dobra: uma peça na frente de outra ganha um traço, do lado de trás
    if (crease) {
      const x = i % W, y = (i / W) | 0; let gap = 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (x + a >= 0 && x + a < W && y + b >= 0 && y + b < H && kind[i + a + b * W]) gap = Math.max(gap, depth[i] - depth[i + a + b * W]);
      if (gap > crease) for (let c = 0; c < 3; c++) rgb[i * 3 + c] *= 0.3;
    }
  }
  const color = new Uint8Array(w * h * 4), normal = new Uint8Array(w * h * 3), n = OVER * OVER;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0, r = 0, g = 0, b = 0, nx = 0, ny = 0, inside = 0, tint = 0, d = 0;
    for (let j = 0; j < OVER; j++) for (let i = 0; i < OVER; i++) {
      const at = (y * OVER + j) * W + x * OVER + i, q = alpha[at];
      a += q; r += rgb[at * 3] * q; g += rgb[at * 3 + 1] * q; b += rgb[at * 3 + 2] * q;
      if (kind[at]) { inside++; nx += nor[at * 2]; ny += nor[at * 2 + 1]; tint += kind[at] === 2; }
      d += Math.min(HALO, far(at) * step);
    }
    const o = (y * w + x) * 4, u = (y * w + x) * 3;
    if (a > 0) { color[o] = r / a * 255; color[o + 1] = g / a * 255; color[o + 2] = b / a * 255; } else { color[o] = INK[0] * 255; color[o + 1] = INK[1] * 255; color[o + 2] = INK[2] * 255; }
    color[o + 3] = Math.round(a / n * 255);
    normal[u] = inside ? 127.5 + 127 * nx / inside : 128; normal[u + 1] = inside ? 127.5 + 127 * ny / inside : 128;
    // até metade: fora do corpo, crescendo até a silhueta. Acima: pele (0,65) ou tecido que muda de cor (1)
    normal[u + 2] = Math.round(255 * (inside > n / 2 ? 0.65 + 0.35 * tint / inside : 0.5 * (1 - d / n / HALO)));
  }
  return { w, h, color, normal };
}

/// Pinta uma figura pronta sobre uma folha RGBA, com luz de exemplo, para conferir sem abrir o jogo.
export function preview(sheet, sw, img, x0, y0, { tint = [0.75, 0.75, 0.75], zoom = 1, sun = [-0.5, -0.6] } = {}) {
  for (let y = 0; y < img.h * zoom; y++) for (let x = 0; x < img.w * zoom; x++) {
    const i = ((y / zoom) | 0) * img.w + ((x / zoom) | 0), a = img.color[i * 4 + 3] / 255, X = x0 + x, Y = y0 + y;
    if (a <= 0 || X >= sw || Y * sw * 4 >= sheet.length) continue;
    const nx = img.normal[i * 3] / 127.5 - 1, ny = img.normal[i * 3 + 1] / 127.5 - 1, m = Math.max(0, img.normal[i * 3 + 2] / 255 - 0.65) / 0.35;
    const lit = 0.72 + 0.6 * Math.max(-0.4, nx * sun[0] + ny * sun[1]), o = (Y * sw + X) * 4;
    for (let c = 0; c < 3; c++) { const v = img.color[i * 4 + c] * (1 + (tint[c] / 0.75 - 1) * m) * lit; sheet[o + c] = Math.min(255, sheet[o + c] * (1 - a) + v * a); }
    sheet[o + 3] = 255;
  }
}
