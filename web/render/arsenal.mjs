// Como cada arma automática aparece no mapa. `drawArsenal` recebe as peças de uma vez, já com nome, e escolhe sprite,
// luz e os quadrados que FIELD_FS pinta: áreas no chão (por baixo da horda) e feixes, jatos e rastros (por cima).
// Arma nova: uma linha em DRAW com o id do item. As peças 3D estão em tools/arsenal.mjs.
import { PUFF } from './fx.mjs';

const TAU = Math.PI * 2, TILT_SIN = 0.597;
/// Desenhos de FIELD_FS.
export const FIELD = { frost: 0, rain: 1, jet: 2, beam: 3, arc: 4, ground: 5, countdown: 6, reach: 7, sweep: 8, streak: 9, pull: 10, snow: 11, spread: 12, pad: 13 };

export const fieldVS = (head, camera, lit) => `${head}${camera}${lit}
layout(location=0) in vec4 aA; // centro e meios lados
layout(location=1) in vec4 aB; // desenho, ângulo, parte, semente
layout(location=2) in vec4 aC; // cor e força
out vec2 vP; flat out vec4 vA; flat out vec4 vB; flat out vec4 vC; flat out vec3 vLit;
void main() { vP = corner() * aA.zw; float k = cos(aB.y), s = sin(aB.y); vA = aA; vB = aB; vC = aC; vLit = lightAt(project(aA.xy)); gl_Position = project(aA.xy + vec2(vP.x * k - vP.y * s, vP.x * s + vP.y * k)); }`;
export const fieldFS = head => `${head}
in vec2 vP; flat in vec4 vA; flat in vec4 vB; flat in vec4 vC; flat in vec3 vLit; out vec4 o;
uniform sampler2D uDetail; uniform float uZoom, uTime, uCalm;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float edge(float d) { return clamp(0.5 - d * uZoom, 0.0, 1.0); }
void main() {
  int kind = int(vB.x); float part = vB.z, seed = vB.w, l = length(vP), r = vA.z - 8.0, a = atan(vP.y, vP.x), t = uTime; vec3 k = vC.rgb; vec2 m = vA.xy + vP;
  vec4 c = vec4(0.0); vec3 light = 0.3 + 0.7 * min(vLit, vec3(1.4));
  if (kind == 0) { // geada no chão em volta do jogador, com pontas que crescem para fora
    float n = texture(uDetail, m / 240.0).b, f = texture(uDetail, m / 95.0).b, rim = r * (1.0 - 0.05 * abs(sin(a * 14.0)) - 0.03 * abs(sin(a * 23.0 + 1.0))), d = l - rim, q = clamp(l / r, 0.0, 1.0);
    float ice = smoothstep(0.45, 1.0, n * 0.6 + f * 0.5) * (0.25 + 0.75 * q);
    c = vec4(mix(k * 0.45, vec3(0.85, 1.0, 1.05), ice) * light, 1.0) * edge(d) * (0.13 + 0.22 * q * q + 0.3 * ice);
    c += vec4(k * 1.2, 0.8) * edge(abs(d + 1.5) - 1.3) * 0.75;
    float wave = r * fract(t * 0.35); c += vec4(k, 0.3) * edge(abs(l - wave) - 1.0) * 0.35 * (1.0 - wave / r) * (1.0 - uCalm);
  } else if (kind == 1) { // sombra da nuvem e chuva batendo no chão
    float d = l - r; c = vec4(k * 0.12, 1.0) * smoothstep(r, r * 0.55, l) * 0.42;
    for (int i = 0; i < 2; i++) { vec2 g = m / 17.0 + float(i) * 7.3, id = floor(g), w = fract(g) - 0.5; float h = hash(id), f = fract(t * 2.2 + h * 9.0); float drop = abs(length((w - (vec2(hash(id + 3.0), hash(id + 5.0)) - 0.5) * 0.5) * vec2(1.0, 1.6)) - f * 0.34) - 0.035; if (h > 0.45) c += vec4(k * 1.3, 0.6) * smoothstep(0.03, 0.0, drop) * (1.0 - f) * edge(d + 8.0) * 0.8; }
    c += vec4(k, 0.6) * edge(abs(d) - 1.0) * step(0.0, sin(a * r * 0.12 + t)) * 0.55;
  } else if (kind == 2) { // jato de óleo
    float u = (vP.x + vA.z) / (2.0 * vA.z), w = mix(2.5, vA.w * 0.8, sqrt(u)), n = texture(uDetail, vec2(vP.x / 90.0 - t * 2.2, vP.y / 60.0 + seed)).a, f = texture(uDetail, vec2(vP.x / 40.0 - t * 3.6, vP.y / 26.0 + seed)).r;
    float body = abs(vP.y) - w * (0.35 + 0.75 * n) , broken = smoothstep(0.75, 1.0, u) * 0.5; float cov = smoothstep(1.2, -1.2, body) * step(broken, f) * smoothstep(1.0, 0.94, u);
    c = vec4(mix(vec3(0.035, 0.025, 0.06), k, smoothstep(0.55, 0.75, f) * 0.6 + smoothstep(-2.6, -0.4, body) * 0.75) * light, 1.0) * cov * 0.95;
  } else if (kind == 3) { // feixe: miolo branco, cor em volta; com parte 1, as cores correm por ele
    float half_ = vA.w / 4.0, y = abs(vP.y), u = (vP.x + vA.z) / (2.0 * vA.z), n = texture(uDetail, vec2(vP.x / 120.0 - t * 3.0, seed)).r;
    if (part > 0.5) k = mix(k, 0.15 + 1.5 * clamp(abs(fract(vP.x / 190.0 - t * 1.4 + vP.y / vA.w * 0.22 + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0), 0.78);
    float w = half_ * (0.85 + 0.3 * n * (1.0 - uCalm)), ends = smoothstep(0.0, 0.03, u) * smoothstep(1.0, 0.97, u);
    c = vec4(k * 1.5, 0.5) * exp(-y * y / (w * w * 1.6)) * ends * 0.9 + vec4(vec3(2.4), 1.0) * smoothstep(w * 0.55, w * 0.2, y) * ends;
    c += vec4(k * 0.55, 0.0) * exp(-y / (half_ * 1.3)) * ends * 0.5;
  } else if (kind == 4) { // fio de eletricidade entre dois postes
    float s = seed * 13.0 + (uCalm > 0.0 ? 0.0 : floor(t * 18.0) * 3.7), x = (vP.x + vA.z) / 12.0, i = floor(x), ends = min(1.0, (vA.z - abs(vP.x)) / 14.0);
    float y = (mix(hash(vec2(i, s)), hash(vec2(i + 1.0, s)), fract(x)) - 0.5) * 17.0 * ends + sin(vP.x / 21.0 + t * 7.0 + seed * 2.0) * 1.5, d = abs(vP.y - y) * 0.85;
    c = vec4(k * 0.8, 0.12) * exp(-d / 3.2) + vec4(k * 1.6, 1.0) * edge(d - 1.5) + vec4(vec3(1.9), 1.0) * edge(d - 0.55);
  } else if (kind == 5) { // chão rachado do campo de espinhos
    float n = texture(uDetail, m / 150.0).b, d = l - r * (1.0 + 0.04 * sin(a * 7.0 + seed) + 0.03 * sin(a * 13.0)); vec3 soil = mix(vec3(0.09, 0.045, 0.03), vec3(0.34, 0.2, 0.13), texture(uDetail, m / 60.0).r);
    c = vec4(mix(soil, vec3(0.02, 0.01, 0.01), smoothstep(0.72, 0.95, n)) * light, 1.0) * edge(d) * 0.62; c = mix(c, vec4(k, 1.0), edge(abs(d + 2.5) - 2.2) * step(-0.2, sin(a * r * 0.18)) * 0.95);
  } else if (kind == 6) { // contagem: o setor enche e a borda pisca mais depressa no fim
    float beat = uCalm > 0.0 ? 0.7 : 0.55 + 0.45 * sin(t * mix(9.0, 40.0, part)), q = fract(a / 6.28318 + 0.25), d = l - r;
    c = vec4(k * 0.7, 0.8) * edge(d) * (0.05 + 0.13 * step(q, part)) + vec4(k * 1.4, 1.0) * edge(abs(d) - 1.6) * (0.45 + 0.5 * beat) + vec4(k * 1.6, 1.0) * edge(abs(l - 25.0) - 2.2) * step(q, part);
  } else if (kind == 7) { c = vec4(k, 0.7) * edge(abs(l - r) - 0.9) * step(0.2, sin(a * r * 0.09 + t * 0.7)) * 0.6; } // alcance de máquina
  else if (kind == 8) { // rastro de quem anda em círculo: a parte é quanto da volta; a semente, a meia largura
    float R = vA.z - seed - 2.0, back = mod(-a, 6.28318), f = 1.0 - back / part, y = abs(l - R) / (seed * (0.25 + 0.75 * max(f, 0.0)));
    c = vec4(k, 0.25) * step(0.0, f) * f * f * exp(-y * y * 2.2) + vec4(k * 1.2, 0.6) * step(0.0, f) * f * edge(abs(l - R - seed * 0.72 * f) - 0.8) * 0.8;
  } else if (kind == 9) { // risco que afina para trás; a ponta está em +x
    float u = (vP.x + vA.z) / (2.0 * vA.z), w = vA.w * (0.15 + 0.85 * u), y = vP.y / w; c = (vec4(k, 0.2) * exp(-y * y * 3.0) + vec4(vec3(1.4), 0.8) * exp(-y * y * 26.0) * u * part) * u * u * smoothstep(1.0, 0.93, u);
  } else if (kind == 10) { // anéis que fecham: puxa
    for (int i = 0; i < 3; i++) { float f = fract(t * 0.9 + float(i) / 3.0), R = r * (1.0 - f); c += vec4(k, 0.4) * edge(abs(l - R) - 1.4) * smoothstep(0.0, 0.25, f) * 0.6 * step(0.25, abs(sin(a * 6.0))); }
  } else if (kind == 13) { // base da máquina: disco escuro com faixa listrada, para ela se achar no meio da horda
    float ring = edge(abs(l - r * 0.84) - r * 0.13), stripe = smoothstep(-0.08, 0.08, sin(a * 12.0 + t * 0.8 * (1.0 - uCalm)));
    c = vec4(vec3(0.05, 0.05, 0.06), 1.0) * edge(l - r) * 0.8; c = mix(c, vec4(mix(vec3(0.05), k, stripe) * 1.1, 1.0), ring * 0.95); c += vec4(k, 0.0) * 0.22 * smoothstep(r, 0.0, l);
  } else if (kind == 12) { // óleo que se espalha: ondas para fora e bolhas
    for (int i = 0; i < 3; i++) { float f = fract(t * 0.32 + float(i) / 3.0 + seed), R = r * (0.35 + 0.72 * f) * (1.0 + 0.04 * sin(a * 5.0 + seed * 9.0)), w = l - R; c += vec4(k, 0.25) * (exp(-w * w / 60.0) * 0.5 + edge(abs(w) - 1.3)) * (1.0 - f) * smoothstep(0.0, 0.15, f) * 0.9; }
    vec2 g = m / 26.0, id = floor(g), e = fract(g) - 0.5; float h = hash(id), b = fract(t * 0.8 + h * 7.0); c += vec4(k * 1.2, 0.5) * edge(26.0 * (abs(length(e) - 0.32 * b) - 0.04)) * step(0.7, h) * (1.0 - b) * step(l, r);
  } else { // nevasca: flocos que giram em volta do centro
    for (int i = 0; i < 3; i++) { float s = float(i), w = t * (1.3 + s * 0.5), q = cos(w), z = sin(w); vec2 g = mat2(q, z, -z, q) * vP / (15.0 + s * 6.0) + s * 3.7, id = floor(g), e = fract(g) - 0.5; float h = hash(id); if (h > 0.5) c += vec4(k * 1.3, 0.9) * smoothstep(0.16, 0.04, length(e - (vec2(h, hash(id + 2.0)) - 0.5) * 0.6)) * 0.85; }
    float sw = texture(uDetail, vec2(a / 6.28318 * 2.0 + l / r * 0.5 - t * 0.35, l / 260.0)).r; c += vec4(vec3(0.75, 0.92, 1.0) * light, 1.0) * smoothstep(0.5, 0.8, sw) * 0.35; c *= smoothstep(r, r * 0.7, l);
  }
  o = c * vC.a;
}`;

const OIL = [0.56, 0.47, 1], ICE = [0.42, 0.88, 1.05], FIRE = [1.9, 0.62, 0.12], VOLT = [1.25, 1.1, 0.32], RED = [1.3, 0.24, 0.18], STEEL = [0.75, 0.85, 0.95], HOT = [2, 0.75, 0.25], MINT = [0.35, 1.3, 1.05];

/// O que desenhar para cada peça. `v`: { item, x, y, vx, vy, life, angle, radius, aux, part, evolved }. `d`: as mãos do desenhista.
const DRAW = {
  sprinkler(v, d) {
    const n = Math.max(1, v.aux | 0), a = Math.atan2(v.vy, v.vx);
    d.thing('sprinkler', v.x, v.y, { angle: a, shadow: 13, size: 1.35, alpha: d.fade(v) });
    for (let i = 0; i < n; i++) { const b = a + i / n * TAU, half = (v.radius - 14) / 2; d.over(v.x + Math.cos(b) * (half + 14), v.y + Math.sin(b) * (half + 14) - 7, half, 13, FIELD.jet, b, 0, i * 0.37, OIL); }
    d.low(v.x, v.y, v.radius, FIELD.reach, 0, OIL, 0.7); d.light(v.x, v.y, 110, [0.7, 0.55, 1.3], 0.6);
  },
  tarball(v, d) {
    const r = v.radius * (1.4 - 0.4 * v.life / 2.4), a = Math.atan2(v.vy, v.vx);
    d.thing('tarball', v.x, v.y, { h: r * 0.55, spin: (Math.cos(a) < 0 ? -1 : 1) * d.clock * 7, size: r / 13, shadow: r * 0.9 });
    d.puff(0.7, PUFF.dust, v.x - Math.cos(a) * r * 0.7, v.y - Math.sin(a) * r * 0.6, 0.6, r * 0.3, r * 0.75, 6); d.light(v.x, v.y, 90, [0.45, 0.5, 0.75], 0.6);
  },
  embers(v, d) {
    d.over(d.px, d.py - 6, d.orbit(v) + 14, 0, FIELD.sweep, v.angle, 0.85, 12, FIRE, 0.85);
    d.thing('ember', v.x, v.y, { h: 9 + (d.calm ? 0 : 2 * Math.sin(d.clock * 5 + v.aux)), spin: d.clock * 2 + v.aux, size: v.radius / 10, shadow: 9 });
    d.flame(v.x, v.y - 2, v.radius / 15, v.aux * 0.21); d.light(v.x, v.y, 135, [2, 0.85, 0.25]); d.ember(0.6, v.x, v.y - 10, -Math.sin(v.angle) * 40, Math.cos(v.angle) * 40);
  },
  lance(v, d) {
    const a = Math.atan2(v.vy, v.vx), c = Math.cos(a), s = Math.sin(a), k = v.radius / 13 * (v.evolved ? 1.9 : 1.15);
    if (v.evolved) { d.over(v.x - c * 130, v.y - s * 130 - 8, 150, 34, FIELD.streak, a, 0, 0, [0.35, 0.8, 1.15], 0.8); d.over(v.x, v.y - 10, 62, 62, FIELD.snow, 0, 0, 0, [0.9, 1.3, 1.5], 0.9); d.halo(v.x + c * 30, v.y + s * 30 - 12, 34, [0.8, 1.5, 1.9], 0.9); }
    d.over(v.x - c * 58 * k, v.y - s * 58 * k - 12, 60 * k, 9 * k, FIELD.streak, a, v.evolved ? 1 : 0.4, 0, v.evolved ? [1.2, 1.7, 2] : ICE);
    d.thing(v.evolved ? 'lance2' : 'lance', v.x, v.y, { h: 12, angle: a, size: k, shadow: 8 }); d.light(v.x, v.y, 130 * k, [0.5, 1.2, 1.6]);
    d.puff(v.evolved ? 0.9 : 0.45, PUFF.steam, v.x - c * 20, v.y - s * 20 - 10, 0.5, 3, 11 * k, 4); if (v.evolved) for (let i = 0; i < 3; i++) d.shard(0.9, v.x - c * 20 * i, v.y - s * 20 * i - 10);
  },
  aura(v, d) { d.low(d.px, d.py, v.radius, FIELD.frost, 0, ICE, 1); d.over(d.px, d.py, v.radius + 8, v.radius + 8, FIELD.snow, 0, 0, 0, ICE, 0.32); d.light(d.px, d.py, v.radius * 1.5, [0.25, 0.6, 0.8], 0.55); },
  storm(v, d) {
    const up = 128 + (d.calm ? 0 : 5 * Math.sin(d.clock * 1.4 + v.aux * 2)), k = v.radius / 62;
    d.low(v.x, v.y, v.radius, FIELD.rain, 0, v.evolved ? OIL : [0.55, 0.72, 1], 1);
    // em cima do jogador a nuvem fica quase transparente
    const near = Math.hypot(v.x - d.px, (v.y - up * 0.8 - d.py) * 1.3) / (62 * k), alpha = 0.2 + 0.6 * Math.max(0, Math.min(1, (near - 0.7) / 0.6));
    d.last(v.evolved ? 'cloud2' : 'cloud', v.x, v.y, { h: up, size: k, alpha, shadow: 0 }); d.light(v.x, v.y - 20, v.radius * 1.6, v.evolved ? [0.7, 0.45, 1.3] : [0.45, 0.6, 1], 0.45);
  },
  fence(v, d) {
    const x2 = v.x + v.vx, y2 = v.y + v.vy, a = Math.atan2(v.vy, v.vx), len = Math.hypot(v.vx, v.vy) / 2, mx = v.x + v.vx / 2, my = v.y + v.vy / 2, up = Math.min(1, d.fade(v));
    for (const [i, h] of [7, 17, 27].entries()) d.over(mx, my - h * TILT_SIN * 1.3, len, 15, FIELD.arc, a, 0, i + v.x * 0.01, i === 1 ? [0.5, 1, 1.3] : VOLT, up);
    for (const [x, y] of [[v.x, v.y], [x2, y2]]) { d.thing('post', x, y, { shadow: 9, size: 1.15, alpha: up }); d.halo(x, y - 28, 17, VOLT, 0.8 * d.flicker(x)); }
    for (const k of [0.1, 0.5, 0.9]) d.light(v.x + v.vx * k, v.y + v.vy * k, 125, [1.2, 1.1, 0.5], d.flicker(k * 9 + v.x) * 0.8);
  },
  saw(v, d) {
    const hot = v.evolved, k = v.radius / 15, R = d.orbit(v);
    d.over(d.px, d.py - 5, R + v.radius + 2, 0, FIELD.sweep, v.angle, hot ? 1.5 : 1, v.radius, hot ? HOT : STEEL, hot ? 0.9 : 0.6);
    d.thing(hot ? 'saw2' : 'saw', v.x, v.y, { h: 9, angle: -d.clock * (hot ? 23 : 17), size: k * (hot ? 1.15 : 1), shadow: v.radius * 0.7 });
    if (hot) { d.light(v.x, v.y, 120, [1.8, 0.7, 0.2]); d.ember(1.3, v.x, v.y - 8, -Math.sin(v.angle) * 190, Math.cos(v.angle) * 190); } else d.light(v.x, v.y, 70, [0.7, 0.8, 0.9], 0.5);
  },
  boomerang(v, d) {
    const a = Math.atan2(v.vy, v.vx), c = Math.cos(a), s = Math.sin(a), k = v.radius / 14;
    d.over(v.x - c * 34 * k, v.y - s * 34 * k - 12, 36 * k, v.radius * 0.8, FIELD.streak, a, 0, 0, v.evolved ? MINT : [0.95, 0.6, 0.22], v.evolved ? 1 : 0.6);
    d.thing(v.evolved ? 'boomerang2' : 'boomerang', v.x, v.y, { h: 14, angle: d.clock * 19, size: k * (v.evolved ? 1.25 : 1), shadow: 10 });
    if (v.evolved) { d.over(v.x, v.y - 12, v.radius * 1.7 + 8, v.radius * 1.7 + 8, FIELD.snow, 0, 0, 0, MINT, 0.45); d.light(v.x, v.y, 130, [0.3, 1.2, 1]); } else d.light(v.x, v.y, 80, [1, 0.7, 0.3], 0.5);
  },
  turret(v, d) {
    if (v.part) { const a = Math.atan2(v.vy, v.vx), c = Math.cos(a), s = Math.sin(a), k = v.evolved ? 2 : 1.5; d.over(v.x - c * 13 * k, v.y - s * 13 * k - 15, 19 * k, 4.2 * k, FIELD.streak, a, 1, 0, v.evolved ? [0.4, 1.4, 1.8] : [2, 1.35, 0.4]); return; }
    d.thing(v.evolved ? 'turret3' : v.level >= 3 ? 'turret2' : 'turret', v.x, v.y, { angle: v.angle, shadow: 15, size: v.evolved ? 2 : 1.7, alpha: d.fade(v) });
    const tone = v.evolved ? [0.35, 1.1, 1.4] : [1.25, 0.85, 0.2]; d.low(v.x, v.y + 2, v.evolved ? 40 : 33, FIELD.pad, 0, tone, 1); d.halo(v.x, v.y - (v.evolved ? 40 : 34), v.evolved ? 24 : 18, tone, d.calm ? 0.8 : 0.6 + 0.4 * Math.sin(d.clock * 5));
    d.low(v.x, v.y, v.radius, FIELD.reach, 0, tone, 0.6); d.light(v.x, v.y, 170, tone, 0.8);
  },
  shotgun(v, d) { const a = Math.atan2(v.vy, v.vx), c = Math.cos(a), s = Math.sin(a); d.over(v.x - c * 16, v.y - s * 16 - 13, 20, 4.4, FIELD.streak, a, 1, 0, [2.1, 1.1, 0.35]); if (v.i % 3 === 0) d.light(v.x, v.y, 70, [1.6, 0.9, 0.35], 0.7); },
  swarm(v, d) {
    const a = v.angle, c = Math.cos(a), s = Math.sin(a), k = v.evolved ? 1.45 : 1.2;
    d.over(v.x - c * 19, v.y - s * 19 - 14, 15, 5, FIELD.streak, a, 1, 0, v.evolved ? [1.5, 0.5, 2] : [2, 0.8, 0.2]);
    d.thing('mini', v.x, v.y, { h: 14, angle: a, size: k, shadow: 4 }); d.puff(0.4, PUFF.smoke, v.x - c * 10, v.y - s * 10 - 13, 0.55, 2, 8, 6); if (v.i % 2 === 0) d.light(v.x, v.y, 95, v.evolved ? [1.4, 0.6, 1.8] : [1.7, 0.8, 0.3], 0.8);
  },
  timebomb(v, d) {
    const total = v.aux >= 1 ? 0.6 : 2, part = Math.max(0, Math.min(1, 1 - v.life / total)), beat = d.calm ? 0 : Math.max(0, Math.sin(d.clock * (8 + 34 * part))) * 0.6 * part;
    d.over(v.x, v.y, v.radius + 8, v.radius + 8, FIELD.countdown, 0, part, 0, RED, 0.9); if (v.level >= 3 && v.life < 1) d.over(v.x, v.y, v.radius * 1.5 + 8, v.radius * 1.5 + 8, FIELD.pull, 0, 0, 0, [1.2, 0.4, 1.3]);
    d.thing('timebomb', v.x, v.y, { size: 1.5 + 0.3 * beat, hit: beat, shadow: 13, angle: 1.2 }); d.light(v.x, v.y, 170, [1.7, 0.35, 0.2], 0.5 + 0.5 * beat);
  },
  spikes(v, d) {
    const n = 6 + v.radius / 8 | 0, up = d.fade(v); d.light(v.x, v.y, v.radius * 1.5, [1.2, 0.5, 0.35], 0.6 * up); d.low(v.x, v.y, v.radius, FIELD.ground, 0, [1.6, 0.5, 0.25], up, v.x % 6);
    for (let i = 0; i < n; i++) { const a = i * 2.4 + v.x, r = v.radius * 0.86 * Math.sqrt((i + 0.3) / n); d.thing('spike', v.x + Math.cos(a) * r, v.y + Math.sin(a) * r, { size: 1.1 + 0.4 * ((i * 0.37) % 1), alpha: up, shadow: 9 }); }
  },
  laser(v, d) {
    const len = Math.hypot(v.vx, v.vy), a = v.angle, c = Math.cos(a), s = Math.sin(a), k = v.evolved ? 1.35 : 1, at = u => [d.px + c * len * u, d.py + s * len * u - 10], [x, y] = at(0.5);
    d.over(x + c * 7, y + s * 7, len / 2 - 7, v.radius * 4 * (v.evolved ? 1.12 : 0.85), FIELD.beam, a, v.evolved ? 1 : 0, v.aux * 0.3, [1.6, 0.22, 0.34]);
    for (const u of [0.25, 0.6, 0.95]) { const [lx, ly] = at(u); d.light(lx, ly, 115, v.evolved ? [1.3, 1.1, 1.5] : [1.7, 0.4, 0.45], 0.9); }
    const [ex, ey] = at(1); d.halo(ex, ey, 26 * k, v.evolved ? [1.6, 1.6, 2] : [2, 0.6, 0.5], 0.9); d.ember(v.evolved ? 1 : 0.5, ex, ey, c * 120, s * 120);
  },
};

/// `d`: { low, over, thing, last, light, halo, flame, puff, ember, shard, fade, orbit, flicker, clock, calm, px, py }.
export function drawArsenal(list, d) { for (const v of list) if (d.seen(v.x, v.y, (v.radius || 0) + 300)) DRAW[v.item]?.(v, d); }
