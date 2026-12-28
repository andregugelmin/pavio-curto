// Shaders do módulo de desenho. Em todos eles o mundo tem y para baixo, como no canvas 2D.
// A saída é sempre com alfa pré-multiplicado: alfa 0 soma luz, alfa 1 cobre.

/// Meia largura do ladrilho das formas, em raios do zumbi.
export const TILE = 1.75;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

// Uniforms de câmera e canto do quadrado, comuns a tudo o que vive no mundo.
const CAMERA = `
uniform vec2 uCam;     // centro da tela no mapa, já com o tremor
uniform vec2 uScale;   // mapa -> clip
uniform float uZoom;   // pixels por unidade do mapa
uniform float uTime;
uniform float uBack;    // segundos entre o instante desenhado e o último passo da simulação
uniform float uCalm;    // 1: sem piscar
vec2 corner() { return vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0; }
vec4 project(vec2 p) { return vec4((p - uCam) * uScale, 0.0, 1.0); }
const vec4 NOWHERE = vec4(2.0, 2.0, 2.0, 1.0);
`;

const SDF = `
float circle(vec2 p, float r) { return length(p) - r; }
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float seg(vec2 p, vec2 a, vec2 b, float r) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)) - r; }
float hexagon(vec2 p, float r) { p = abs(p); return max(p.x * 0.866 + p.y * 0.5, p.y) - r; }
float poly(vec2 p, vec2 v[8], int n) {
  float d = dot(p - v[0], p - v[0]), s = 1.0;
  for (int i = 0, j = n - 1; i < n; j = i, i++) {
    vec2 e = v[j] - v[i], w = p - v[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
    d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
  }
  return s * sqrt(d);
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
`;

export const FULL_VS = `${HEAD}
out vec2 vUv;
void main() { vUv = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }`;

// ---- formas dos inimigos, assadas uma vez ----
// R: distância até o contorno; G: detalhe escuro; B: detalhe claro. A frente do corpo aponta para +x.
export const BODY_FS = `${HEAD}
in vec2 vUv; out vec4 o; uniform int uShape; uniform float uTexel;
${SDF}
float ink(float d) { return clamp(0.5 - d / uTexel, 0.0, 1.0); }
void main() {
  vec2 p = (vUv * 2.0 - 1.0) * ${TILE.toFixed(2)}, m = vec2(p.x, abs(p.y));
  float a = atan(p.y, p.x), len = length(p), d = len - 1.0, dark = 0.0, light = 0.0;
  vec2 v[8];
  if (uShape == 0) { // andarilho: redondo, braços esticados
    d = min(circle(p, 0.86), seg(m, vec2(0.3, 0.62), vec2(1.12, 0.5), 0.19));
    dark = ink(circle(m - vec2(0.36, 0.3), 0.16));
  } else if (uShape == 1) { // corredor: seta
    v[0] = vec2(1.35, 0.0); v[1] = vec2(-0.95, 0.88); v[2] = vec2(-0.5, 0.0); v[3] = vec2(-0.95, -0.88);
    d = poly(p, v, 4) - 0.06;
    dark = ink(seg(p, vec2(-0.2, 0.0), vec2(0.6, 0.0), 0.08));
  } else if (uShape == 2) { // inflado: bolha com pústulas
    d = len - (0.98 + 0.06 * cos(8.0 * a));
    light = ink(min(min(circle(p - vec2(-0.35, -0.38), 0.27), circle(p - vec2(0.42, -0.1), 0.2)), circle(p - vec2(-0.12, 0.45), 0.22)));
  } else if (uShape == 3) { // cuspidor: bloco com focinho
    d = min(box(p + vec2(0.2, 0.0), vec2(0.7, 0.82), 0.2), box(p - vec2(0.7, 0.0), vec2(0.55, 0.32), 0.1));
    light = ink(circle(p - vec2(0.98, 0.0), 0.2));
    dark = ink(circle(m - vec2(0.1, 0.48), 0.13));
  } else if (uShape == 4) { // gordo: largo, com dobras
    d = box(p, vec2(0.82, 1.08), 0.7);
    dark = max(ink(abs(circle(p - vec2(0.75, 0.0), 0.8)) - 0.05), ink(circle(m - vec2(0.52, 0.22), 0.09)));
  } else if (uShape == 5) { // uivador: boca aberta e ondas de som
    float mouth = dot(vec2(p.x + 0.25, m.y), vec2(-0.6, 0.8));
    d = max(circle(p, 0.98), -mouth);
    light = ink(max(min(abs(len - 0.62), abs(len - 1.0)) - 0.09, mouth + 0.12));
    dark = ink(circle(m - vec2(0.05, 0.62), 0.13));
  } else if (uShape == 6) { // blindado: octógono com placas
    vec2 q = abs(p); d = max(max(q.x, q.y), (q.x + q.y) * 0.7071) - 0.96;
    light = ink(min(box(p - vec2(0.56, 0.0), vec2(0.15, 0.62), 0.04), box(p + vec2(0.36, 0.0), vec2(0.28, 0.42), 0.04)));
    dark = ink(box(p - vec2(0.2, 0.0), vec2(0.06, 0.8), 0.0));
  } else if (uShape == 7) { // faxineiro: rodo na frente
    d = min(circle(p + vec2(0.3, 0.0), 0.68), box(p - vec2(0.85, 0.0), vec2(0.24, 1.15), 0.06));
    d = min(d, box(p - vec2(0.4, 0.0), vec2(0.3, 0.16), 0.0));
    light = ink(max(box(p - vec2(0.93, 0.0), vec2(0.12, 1.05), 0.0), 0.09 - abs(mod(p.y, 0.36) - 0.18)));
  } else if (uShape == 8) { // escavador: broca
    v[0] = vec2(1.4, 0.0); v[1] = vec2(0.05, 0.92); v[2] = vec2(-0.85, 0.55); v[3] = vec2(-0.85, -0.55); v[4] = vec2(0.05, -0.92);
    d = poly(p, v, 5) - 0.04;
    dark = ink(max(abs(mod(p.x + p.y * 0.45, 0.42) - 0.21) - 0.06, -p.x));
  } else if (uShape == 9) { // ninho: lóbulos com buracos
    d = (len - (0.98 + 0.2 * cos(6.0 * a))) * 0.8;
    float k = mod(a + 0.5236, 1.0472) - 0.5236;
    dark = max(ink(circle(p, 0.36)), ink(circle(vec2(cos(k), sin(k)) * len - vec2(0.76, 0.0), 0.15)));
    light = ink(circle(p, 0.17));
  } else if (uShape == 10) { // elite: estrela
    float k = abs(mod(a, 0.7854) - 0.3927) / 0.3927;
    d = (len - mix(0.84, 1.22, k * k)) * 0.75;
    dark = ink(seg(m, vec2(0.25, 0.42), vec2(0.5, 0.18), 0.09));
  } else { // chefe: engrenagem com mandíbula
    d = (len - (0.98 + 0.13 * smoothstep(-0.35, 0.35, cos(10.0 * a)))) * 0.9;
    dark = max(ink(abs(len - 0.74) - 0.03), ink(seg(m, vec2(0.12, 0.42), vec2(0.42, 0.16), 0.09)));
    light = ink(max(box(p - vec2(0.62, 0.0), vec2(0.13, 0.4), 0.02), 0.05 - abs(mod(p.y + 0.1, 0.2) - 0.1)));
  }
  o = vec4(0.5 - d / 1.2, dark, light, 1.0);
}`;

// ---- marcas de estado, assadas uma vez ----
// R: traço claro; G: segunda cor; B: contorno escuro. Não giram com o corpo: sempre em pé.
export const MARK_FS = `${HEAD}
in vec2 vUv; out vec4 o; uniform int uShape; uniform float uTexel;
${SDF}
float ink(float d) { return clamp(0.5 - d / uTexel, 0.0, 1.0); }
float flame(vec2 p, vec2 base, float h, float w) {
  vec2 q = p - base; float t = clamp(-q.y / h, 0.0, 1.0);
  return length(q + vec2(0.0, t * h)) - w * (1.0 - t);
}
float star(vec2 p, float n, float r0, float r1, float w) {
  float s = 6.28318 / n, a = mod(atan(p.y, p.x) + s * 0.5, s) - s * 0.5, l = length(p);
  vec2 q = vec2(cos(a), sin(a)) * l;
  return seg(q, vec2(r0, 0.0), vec2(r1, 0.0), w * clamp(1.3 - (l - r0) / (r1 - r0), 0.15, 1.0));
}
void main() {
  vec2 p = (vUv * 2.0 - 1.0) * ${TILE.toFixed(2)}, m = vec2(abs(p.x), p.y);
  float r = 0.0, g = 0.0, b = 0.0;
  if (uShape == 1) { // óleo: reflexo de líquido
    vec2 q = rot(0.75) * (p + vec2(0.3, 0.34));
    r = max(ink((length(q / vec2(0.42, 0.2)) - 1.0) * 0.2), ink(circle(p - vec2(0.36, 0.34), 0.1)));
  } else if (uShape == 2) { // fogo: três línguas para cima
    g = ink(min(flame(p, vec2(0.0, -0.5), 1.2, 0.6), flame(m, vec2(0.68, -0.15), 1.1, 0.46)));
    r = ink(flame(p, vec2(0.0, 0.32), 0.95, 0.34));
  } else if (uShape == 3) { // gelo: bloco hexagonal com cristal dentro
    float h = hexagon(p, 1.2);
    g = 0.3 * ink(h);
    r = max(ink(abs(h) - 0.09), ink(star(p.yx, 6.0, 0.0, 0.8, 0.09)));
  } else if (uShape == 4) { // choque: raio no meio e farpas em volta
    vec2 v[8];
    v[0] = vec2(0.3, -1.15); v[1] = vec2(-0.55, 0.15); v[2] = vec2(-0.05, 0.15); v[3] = vec2(-0.3, 1.15); v[4] = vec2(0.55, -0.2); v[5] = vec2(0.05, -0.2);
    float d = poly(p, v, 6);
    r = ink(d); b = ink(d - 0.16);
    g = ink(star(rot(0.39) * p, 8.0, 1.2, 1.6, 0.09));
  } else if (uShape == 5) { // fúria: chifres e olhos cerrados
    g = ink(flame(m, vec2(0.62, -0.62), 0.85, 0.26));
    r = ink(seg(m, vec2(0.16, 0.12), vec2(0.52, -0.14), 0.12));
  } else if (uShape == 6 || uShape > 8) { // pavio aceso: estrela de estouro; a cor diz a reação
    g = ink(star(p, 8.0, 0.8, 1.68, 0.26));
    r = ink(circle(p, 0.62));
  } else if (uShape == 7) { // piche: óleo endurecido, com placas de gelo grudadas
    g = ink(min(box(rot(0.5) * (p - vec2(-0.5, -0.62)), vec2(0.3, 0.15), 0.04), box(rot(-0.7) * (p - vec2(0.62, 0.3)), vec2(0.28, 0.14), 0.04)));
    r = ink(min(seg(p, vec2(-0.25, 0.2), vec2(0.15, -0.15), 0.07), seg(p, vec2(-0.2, 0.55), vec2(0.05, 0.4), 0.07)));
  }
  if (uShape == 8) { // atordoado: três estrelinhas girando em volta da cabeça
    for (int i = 0; i < 3; i++) {
      float a = float(i) * 2.0944 - 1.5708;
      vec2 q = p - vec2(cos(a) * 0.95, sin(a) * 0.95);
      r = max(r, ink(star(q, 4.0, 0.0, 0.42, 0.1))); b = max(b, ink(circle(q, 0.44)));
    }
  }
  o = vec4(r, g, b, 1.0);
}`;

// ---- chão ----
export const GROUND_VS = `${HEAD}${CAMERA}
out vec2 vP;
void main() { vec2 c = corner(); gl_Position = vec4(c, 0.0, 1.0); vP = uCam + c / uScale; }`;

export const GROUND_FS = `${HEAD}
in vec2 vP; out vec4 o;
uniform vec2 uWorld; uniform float uZoom; uniform float uGrid; uniform sampler2D uDecal;
uniform vec3 uGround, uOutside, uBorder;
float line(vec2 p, float step_, float px) {
  vec2 d = abs(fract(p / step_ + 0.5) - 0.5) * step_ * uZoom;
  return clamp(px * 0.5 + 0.5 - min(d.x, d.y), 0.0, 1.0);
}
void main() {
  vec2 q = max(-vP, vP - uWorld);
  float outside = max(q.x, q.y);
  vec3 c = uGround;
  c += 0.028 * line(vP, uGrid, 1.0) + 0.03 * line(vP, uGrid * 5.0, 2.0);
  // R: sangue, G: queimado. As duas saturam, então 15 minutos de partida não pintam o mapa de vermelho vivo
  vec2 mark = texture(uDecal, vP / uWorld).rg;
  c = mix(c, vec3(0.045, 0.043, 0.04), smoothstep(0.0, 1.0, mark.g) * 0.6);
  c = mix(c, vec3(0.2, 0.06, 0.05), smoothstep(0.08, 1.0, mark.r) * 0.5);
  c = mix(c, uOutside, clamp(outside * uZoom + 0.5, 0.0, 1.0));
  c = mix(c, uBorder, clamp((3.0 - abs(outside)) * uZoom + 0.5, 0.0, 1.0));
  o = vec4(c, 1.0);
}`;

// ---- marcas permanentes ----
// Lê os mesmos buffers das partículas (sangue no fim da vida) e dos clarões (recém-nascidos).
export const DECAL_VS = `${HEAD}
layout(location=0) in float aX; layout(location=1) in float aY;
layout(location=4) in float aA; layout(location=5) in float aB; layout(location=6) in float aC;
uniform vec2 uWorld; uniform float uWindow; uniform int uLayer; uniform int uKindMap[32];
out vec2 vUv; flat out vec2 vInk; flat out float vSeed;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0, p = vec2(aX, aY);
  bool on; float r;
  float h = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  if (uLayer == 0) { on = uKindMap[clamp(int(aC), 0, 31)] == 0 && aA < uWindow; r = 3.0 + 4.0 * h; vInk = vec2(0.3, 0.0); }
  else { on = aA < uWindow; r = aB * 0.95; vInk = vec2(0.0, 0.16); }
  vUv = c; vSeed = h * 6.28;
  gl_Position = on ? vec4((p + c * r) / uWorld * 2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const DECAL_FS = `${HEAD}
in vec2 vUv; flat in vec2 vInk; flat in float vSeed; out vec4 o;
void main() {
  float a = atan(vUv.y, vUv.x), l = length(vUv) * (1.0 + 0.12 * sin(a * 5.0 + vSeed) + 0.07 * sin(a * 11.0 - vSeed));
  o = vec4(vInk * (vInk.x > 0.0 ? smoothstep(1.0, 0.6, l) : smoothstep(1.0, 0.15, l)), 0.0, 1.0);
}`;

// ---- poças ----
// Duas passadas: todas as bordas e depois todos os miolos. Poças encostadas viram uma mancha só, sem anéis.
export const PUDDLE_VS = `${HEAD}${CAMERA}
layout(location=0) in float aX; layout(location=1) in float aY; layout(location=4) in float aA; layout(location=5) in float aB; layout(location=6) in float aC;
uniform float uGrow; uniform int uKindMap[32], uFrom, uTo; // só os tipos entre uFrom e uTo
out vec2 vP; flat out vec3 vC; flat out float vR;
void main() {
  int kind = uKindMap[clamp(int(aC), 0, 31)];
  vC = vec3(aX, aY, float(kind));
  vR = aB * smoothstep(0.0, 1.0, clamp(aA / 1.2, 0.0, 1.0)) + uGrow; // some encolhendo
  vP = vC.xy + corner() * (vR * 1.06 + 2.0);
  gl_Position = vR > uGrow && kind >= uFrom && kind <= uTo ? project(vP) : NOWHERE;
}`;
export const PUDDLE_FS = `${HEAD}
in vec2 vP; flat in vec3 vC; flat in float vR; out vec4 o;
uniform float uZoom, uTime, uGrow; uniform vec3 uFill, uLine;
void main() {
  vec2 q = vP - vC.xy; float a = atan(q.y, q.x), s = vC.x + vC.y;
  float d = length(q) - vR * (1.0 + 0.022 * sin(a * 5.0 + s) + 0.014 * sin(a * 9.0 - s));
  float cov = clamp(0.5 - d * uZoom, 0.0, 1.0);
  vec3 c = uLine;
  if (uGrow == 0.0) {
    // reflexo preso ao mapa, contínuo de uma poça para a outra
    float w = sin(vP.x * 0.021 + 1.7 * sin(vP.y * 0.017 + uTime * 0.25)) * sin(vP.y * 0.027 - vP.x * 0.011);
    c = uFill + uLine * (0.20 * smoothstep(0.55, 0.72, w) + 0.12 * smoothstep(0.86, 0.9, w));
  }
  o = vec4(c, 1.0) * cov;
}`;

// Fogo, gelo e gosma no chão, por baixo da horda; vapor, por cima e transparente.
// Mesmo vértice das poças. Tipos: 1 fogo, 2 gelo, 3 gosma, 4 vapor.
export const AREA_FS = `${HEAD}
in vec2 vP; flat in vec3 vC; flat in float vR; out vec4 o;
uniform float uZoom, uTime, uCalm;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 q = vP - vC.xy; float a = atan(q.y, q.x), s = vC.x + vC.y, l = length(q); int kind = int(vC.z);
  float d = l - vR * (1.0 + 0.03 * sin(a * 5.0 + s) + 0.02 * sin(a * 11.0 - s));
  float cov = clamp(0.5 - d * uZoom, 0.0, 1.0);
  if (kind == 1) {
    // línguas que sobem; a base escura separa o chão em fogo do zumbi em fogo
    float t = uTime * mix(1.0, 0.35, uCalm);
    float n = noise(vP * 0.06 + vec2(0.0, t * 3.0)) * 0.6 + noise(vP * 0.13 + vec2(3.0, t * 5.0)) * 0.4;
    float heat = n + 0.25 * smoothstep(vR, 0.0, l);
    vec3 c = mix(vec3(0.2, 0.035, 0.01), vec3(0.5, 0.13, 0.02), smoothstep(0.42, 0.66, heat));
    c = mix(c, vec3(0.78, 0.36, 0.07), smoothstep(0.72, 0.86, heat));
    c = mix(c, vec3(1.0, 0.45, 0.1), clamp((d + 2.5) * uZoom, 0.0, 1.0));
    o = vec4(c, 1.0) * cov * (0.55 + 0.4 * smoothstep(0.4, 0.65, heat));
  } else if (kind == 2) {
    vec2 g = vP * 0.03, id = floor(g); float near = 9.0, next = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 k = id + vec2(x, y); float e = length(k + vec2(hash(k), hash(k + 7.0)) - g);
      if (e < near) { next = near; near = e; } else next = min(next, e);
    }
    float crack = smoothstep(0.09, 0.02, next - near);
    vec3 c = mix(vec3(0.16, 0.38, 0.47), vec3(0.72, 0.94, 1.0), max(crack * 0.7, clamp((d + 2.5) * uZoom, 0.0, 1.0)));
    o = vec4(c, 1.0) * cov * mix(0.55, 0.9, crack);
  } else if (kind == 3) {
    float b = noise(vP * 0.07 + uTime * 0.2);
    vec3 c = mix(vec3(0.21, 0.27, 0.08), vec3(0.5, 0.6, 0.2), max(smoothstep(0.72, 0.78, b), clamp((d + 2.5) * uZoom, 0.0, 1.0)));
    o = vec4(c, 1.0) * cov * 0.85;
  } else {
    float n = noise(vP * 0.022 + vec2(uTime * 0.35, 0.0)) * 0.6 + noise(vP * 0.05 - vec2(uTime * 0.5, uTime * 0.2)) * 0.4;
    o = vec4(0.82, 0.88, 0.9, 1.0) * smoothstep(vR, vR * 0.55, l + 40.0 * (0.5 - n)) * (0.18 + 0.42 * n);
  }
}`;

// ---- raios ----
// Cada raio é um quadrado esticado entre dois pontos; o zigue-zague é do fragmento.
export const BOLT_VS = `${HEAD}${CAMERA}
layout(location=0) in float aX; layout(location=1) in float aY; layout(location=2) in float aVx; layout(location=3) in float aVy; layout(location=4) in float aA; layout(location=5) in float aB;
uniform float uLife;
out vec2 vP; flat out vec3 vL; flat out float vW;
void main() {
  vec2 a = vec2(aX, aY), e = vec2(aVx, aVy) - a, c = corner();
  float len = max(length(e), 1.0), f = (aA - uBack) / uLife;
  vec2 dir = e / len;
  vW = aB;
  vP = vec2((c.x * 0.5 + 0.5) * (len + 12.0) - 6.0, c.y * 12.0 * vW);
  vL = vec3(len, clamp(1.0 - f, 0.0, 1.0), aX * 0.7 + aY * 1.3);
  gl_Position = f < 1.0 ? project(a + dir * vP.x + vec2(-dir.y, dir.x) * vP.y) : NOWHERE;
}`;
export const BOLT_FS = `${HEAD}
in vec2 vP; flat in vec3 vL; flat in float vW; out vec4 o; uniform float uZoom, uTime, uCalm;
float hash(float x) { return fract(sin(x * 91.7) * 43758.5453); }
void main() {
  // o desenho do raio troca 20 vezes por segundo; com menos piscadas, fica parado
  float s = vL.z + (uCalm > 0.0 ? 0.0 : floor(uTime * 20.0) * 3.1), k = vP.x / 13.0, i = floor(k);
  float ends = smoothstep(0.0, 14.0, vP.x) * smoothstep(0.0, 14.0, vL.x - vP.x);
  float y = mix(hash(i + s), hash(i + 1.0 + s), fract(k)) - 0.5;
  float d = abs(vP.y - y * 15.0 * vW * ends) * 0.8;
  float in_ = step(0.0, vP.x) * step(vP.x, vL.x);
  float edge = clamp((1.4 + 2.0 * vW - d) * uZoom + 0.5, 0.0, 1.0) * in_, core = clamp((0.5 + 1.2 * vW - d) * uZoom + 0.5, 0.0, 1.0) * in_;
  o = vec4(mix(vec3(0.36, 0.28, 0.0), vec3(1.0, 0.97, 0.55), core), 1.0) * edge * vL.y;
  o.rgb += vec3(1.0, 0.85, 0.2) * 0.25 * smoothstep(10.0 * vW, 0.0, d) * vL.y * in_;
}`;

// ---- zumbis ----
export const ZOMBIE_VS = `${HEAD}${CAMERA}
layout(location=0) in float aX; layout(location=1) in float aY;
layout(location=2) in float aKind; layout(location=3) in float aState; layout(location=4) in float aStateT;
layout(location=5) in float aAge; layout(location=6) in float aFuse; layout(location=7) in float aPhase;
layout(location=8) in float aRadius; layout(location=9) in float aElite; layout(location=10) in float aBuried;
// o mesmo zumbi no envio anterior, se ele ainda estiver na mesma posição do buffer
layout(location=11) in float aWasX; layout(location=12) in float aWasY; layout(location=13) in float aWasPhase;
uniform float uMix;        // 0: envio anterior, 1: último
uniform vec2 uTarget; uniform float uFury, uEliteSize; uniform int uPass;
uniform vec4 uKind[16];    // forma, raio, gira, elite
uniform vec3 uKindFill[16], uKindLight[16];
uniform int uLook[32];     // valor do estado -> aparência
uniform vec4 uFill[12];     // a: quanto cobre a cor do tipo
uniform vec4 uLine[12];     // a: largura do contorno, em raios
uniform vec3 uDetail[12];
uniform vec3 uFuryLine;
out vec2 vBody, vMark;
flat out vec4 vFill;       // a: tamanho de um pixel em raios
flat out vec4 vLine;       // a: largura do contorno
flat out vec3 vDetail, vLight;
flat out vec4 vIds;        // forma, aparência, elite, opacidade
void main() {
  int kind = clamp(int(aKind), 0, 15);
  vec4 k = uKind[kind];
  int state = uLook[clamp(int(aState), 0, 15)];
  bool fury = aAge > uFury;
  bool lit = aFuse > 0.0;
  // com o pavio aceso, o estado diz a reação; sem estado, é a deflagração
  int look = lit ? (state > 8 ? state : 6) : state > 0 ? state : fury ? 5 : 0;
  bool elite = k.w > 0.0 || aElite > 0.0;
  // quem tem estado, elite e chefe saem na segunda passada, por cima da horda comum
  bool top = (look != 0 && look != 5) || elite;
  vec2 pos = vec2(aX, aY), was = vec2(aWasX, aWasY);
  // outro zumbi veio para este lugar, ou este reapareceu longe: não há de onde interpolar
  if (aPhase >= 0.0 && aWasPhase == aPhase && distance(was, pos) < 80.0) pos = mix(was, pos, uMix);
  float phase = aPhase >= 0.0 ? aPhase : fract(float(gl_InstanceID) * 0.61803);
  float r = aRadius > 0.0 ? aRadius : k.y * (aElite > 0.0 ? uEliteSize : 1.0);
  float ext = look > 1 || elite ? ${TILE.toFixed(2)} : 1.45;
  vec2 lim = abs(pos - uCam) - r * ext * 1.3;
  if (top != (uPass == 1) || any(greaterThan(lim * uScale * vec2(1.0, -1.0), vec2(1.0)))) { gl_Position = NOWHERE; return; }
  if (lit) r *= 1.12 + 0.1 * (1.0 - uCalm) * sin(uTime * 45.0 + phase * 6.28);
  vec2 c = corner() * ext;
  vMark = c;
  vec2 dir = uTarget - pos;
  float a = k.z > 0.0 ? atan(dir.y, dir.x) : 0.0;
  if (look != 3 && look != 8 && k.z > 0.0) a += 0.13 * sin(uTime * 9.0 + phase * 6.28); // cambaleia; congelado não
  float cs = cos(a), sn = sin(a);
  vBody = vec2(c.x * cs + c.y * sn, c.y * cs - c.x * sn);
  float aa = 1.0 / (r * uZoom);
  vec4 f = uFill[look], l = uLine[look];
  vFill = vec4(mix(uKindFill[kind], f.rgb, f.a), aa);
  if (look == 4) vFill.rgb = mix(vFill.rgb, vec3(1.0), 0.75 * (1.0 - uCalm) * step(0.35, sin(uTime * 28.0 + phase * 6.28)));
  vLine = vec4(look == 0 ? uKindFill[kind] * 0.36 : fury && state > 0 && !lit ? uFuryLine : l.rgb, max(l.a, 1.2 * aa));
  // o contorno pisca quando o estado está acabando
  if (state > 0 && !lit && look != 4 && aStateT < 1.0) vLine.rgb *= 0.7 + 0.3 * (1.0 - uCalm) * sin(uTime * 14.0);
  vDetail = look == 0 ? uKindFill[kind] * 0.3 : uDetail[look];
  vLight = mix(uKindLight[kind], uDetail[look], f.a);
  vIds = vec4(k.x, float(look), elite ? 1.0 + aElite : 0.0, aBuried > 0.0 ? 0.35 : 1.0);
  gl_Position = project(pos + c * r);
}`;

export const ZOMBIE_FS = `${HEAD}
in vec2 vBody, vMark;
flat in vec4 vFill, vLine, vIds; flat in vec3 vDetail, vLight;
uniform highp sampler2DArray uBody, uMarks;
uniform vec3 uMarkA[12], uMarkB[12];
uniform vec3 uGold;
uniform float uTime;
out vec4 o;
vec4 over(vec4 c, vec3 k, float a) { return c * (1.0 - a) + vec4(k * a, a); }
void main() {
  const float S = ${(0.5 / TILE).toFixed(6)};
  float aa = vFill.a;
  int look = int(vIds.y);
  vec3 b = texture(uBody, vec3(vBody * S + 0.5, vIds.x), -0.5).rgb;
  vec3 m = texture(uMarks, vec3(vMark * S + 0.5, vIds.y), -0.5).rgb;
  float d = (0.5 - b.r) * 1.2;
  float cov = clamp(0.5 - d / aa, 0.0, 1.0), inner = clamp(0.5 - (d + vLine.a) / aa, 0.0, 1.0);
  vec4 c = vec4(0.0);
  if (vIds.z > 0.0) { // elite: anel dourado com dentes
    // o modificador muda a cor e o desenho do anel: 1 veloz, 2 regenerador, 3 explosivo, 4 isolante, 5 escoltado
    int mod_ = int(vIds.z) - 1;
    float l = length(vMark), t = atan(vMark.y, vMark.x), a = t + uTime * (mod_ == 1 ? 5.0 : 0.7);
    float ring = abs(l - 1.48) - 0.07;
    vec3 k = uGold;
    if (mod_ == 1) { ring = max(ring - 0.05, -cos(a * 3.0) * 0.4); k = vec3(1.0, 1.0, 0.95); }
    else if (mod_ == 2) { vec2 q = vec2(cos(mod(a, 1.5708) - 0.7854), sin(mod(a, 1.5708) - 0.7854)) * l - vec2(1.48, 0.0); ring = min(ring + 0.03, min(max(abs(q.x) - 0.2, abs(q.y) - 0.07), max(abs(q.x) - 0.07, abs(q.y) - 0.2))); k = vec3(0.45, 1.0, 0.5); }
    else if (mod_ == 3) { ring -= 0.16 * pow(max(0.0, cos(a * 6.0)), 4.0); k = vec3(1.0, 0.48, 0.12); }
    else if (mod_ == 4) { ring = min(abs(l - 1.36), abs(l - 1.58)) - 0.05; k = vec3(0.72, 0.86, 1.0); }
    else if (mod_ == 5) { ring = length(vec2(cos(mod(a, 0.5236) - 0.2618), sin(mod(a, 0.5236) - 0.2618)) * l - vec2(1.48, 0.0)) - 0.13; }
    else ring -= 0.1 * step(0.8, cos(a * 8.0));
    c = over(c, vec3(0.04), clamp(0.5 - (ring - 0.07) / aa, 0.0, 1.0));
    c = over(c, k, clamp(0.5 - ring / aa, 0.0, 1.0));
  }
  // chamas, chifres e farpas ficam atrás do corpo, para o tipo continuar legível; o gelo, na frente
  bool behind = look != 3;
  if (behind) c = over(c, uMarkB[look], m.g);
  c = over(c, mix(vLine.rgb, vFill.rgb, inner), cov);
  c = over(c, vDetail, b.g * inner);
  c = over(c, vLight, b.b);
  if (!behind) c = over(c, uMarkB[look], m.g);
  c = over(c, vDetail, m.b);
  c = over(c, uMarkA[look], m.r);
  o = c * vIds.w;
}`;

// ---- itens, barris, projéteis, jogador ----
// Uma camada por chamada (uLayer); as medidas são em unidades do mapa.
export const LAYER = { orbs: 0, picks: 1, mines: 2, barrels: 3, throws: 4, bombs: 5, missiles: 6, spits: 7, player: 8, drone: 9, bait: 10, charges: 11, shards: 12, targets: 5 };
export const THING_VS = `${HEAD}${CAMERA}
layout(location=0) in float aX; layout(location=1) in float aY; layout(location=2) in float aVx; layout(location=3) in float aVy;
layout(location=4) in float aA; layout(location=5) in float aB;
uniform int uLayer; uniform vec2 uTarget;
out vec2 vP; flat out vec2 vAB; flat out float vSeed;
void main() {
  vec2 pos = vec2(aX, aY), c = corner(); float ext = 16.0, a = 0.0, extra = 0.0;
  if (uLayer == 4 || uLayer == 6 || uLayer == 7) pos -= vec2(aVx, aVy) * uBack;
  if (uLayer == 0) {
    ext = 13.0;
    if (aVx > 0.0) pos -= normalize(uTarget - pos + 0.001) * aVx * uBack; // puxado pelo jogador
  }
  else if (uLayer == 1) { pos.y += sin(uTime * 4.0 + aX) * 2.0; ext = 18.0; }
  else if (uLayer == 4) { a = uTime * 12.0; ext = 15.0; }
  else if (uLayer == 5) { extra = uBack; ext = max(26.0 + (aA + extra) * 170.0, aB + 4.0); }
  else if (uLayer == 6) { a = atan(aVy, aVx); ext = 34.0; }
  else if (uLayer == 7) { a = atan(aVy, aVx); ext = 20.0; }
  else if (uLayer == 8) { a = atan(aVy, aVx); ext = 34.0; }
  else if (uLayer == 12) { pos -= vec2(aVx, aVy) * uBack; a = uTime * 25.0 + aX; ext = 10.0; }
  else if (uLayer == 10) ext = aA + 6.0;
  vP = c * ext;
  vec2 q = vec2(vP.x * cos(a) - vP.y * sin(a), vP.x * sin(a) + vP.y * cos(a));
  vAB = vec2(aA + extra, aB); vSeed = aX * 0.37 + aY * 0.11;
  gl_Position = project(pos + q);
}`;
export const THING_FS = `${HEAD}
in vec2 vP; flat in vec2 vAB; flat in float vSeed; out vec4 o;
uniform int uLayer; uniform float uZoom, uTime, uCalm; uniform int uKindMap[32];
${SDF}
vec4 c = vec4(0.0);
void ink(float d, vec3 k, float a) { a *= clamp(0.5 - d * uZoom, 0.0, 1.0); c = c * (1.0 - a) + vec4(k * a, a); }
void rim(float d, float w, vec3 k, vec3 line) { ink(d, line, 1.0); ink(d + w, k, 1.0); }
void glow(vec3 k, float a) { c.rgb += k * max(a, 0.0); }
const vec3 DARK = vec3(0.05, 0.055, 0.05), RED = vec3(0.84, 0.19, 0.2), PAPER = vec3(0.95, 0.95, 0.92);
float poly3(vec2 p) { p.x = abs(p.x); return max(p.x * 0.86 + p.y * -0.5 - 1.8, p.y - 3.5); }
void barrel(vec2 p, float r, bool hot) {
  rim(circle(p, r), 2.2, hot ? vec3(1.0, 0.95, 0.66) : vec3(0.72, 0.2, 0.15), vec3(0.28, 0.06, 0.04));
  ink(abs(circle(p, r * 0.55)) - 0.8, vec3(0.28, 0.06, 0.04), 0.8);
  ink(box(p, vec2(r * 0.62, r * 0.2), 0.0), vec3(0.95, 0.77, 0.1), 1.0);
}
void main() {
  vec2 p = vP; float len = length(p);
  int kind = uKindMap[clamp(int(uLayer == 1 ? vAB.x : vAB.y), 0, 31)];
  if (uLayer == 0) { // XP: losango, três tamanhos
    float r = vAB.x < 3.0 ? 4.5 : vAB.x < 25.0 ? 7.0 : 10.5;
    vec3 k = vAB.x < 3.0 ? vec3(0.27, 0.6, 0.88) : vAB.x < 25.0 ? vec3(0.45, 0.76, 1.0) : vec3(0.86, 0.95, 1.0);
    float d = (abs(p.x) * 1.35 + abs(p.y) - r) * 0.6;
    rim(d - 1.0, 1.2, k, DARK);
    if (p.x + p.y * 0.2 < 0.0) ink(d + 1.0, vec3(1.0), 0.3);
  } else if (uLayer == 1 && kind == 0) { // kit médico
    rim(box(p, vec2(12.0, 10.0), 2.5), 1.6, PAPER, DARK);
    ink(min(box(p, vec2(2.4, 6.4), 0.0), box(p, vec2(6.4, 2.4), 0.0)), RED, 1.0);
  } else if (uLayer == 1 && kind == 2) { // tambor: o único item redondo e lilás, como o óleo
    float beat = 0.5 + 0.5 * sin(uTime * 4.0) * (1.0 - uCalm);
    ink(abs(circle(p, 15.5)) - 0.9, vec3(0.79, 0.72, 1.0), 0.35 + 0.5 * beat);
    rim(circle(p, 11.5), 2.2, vec3(0.06, 0.06, 0.09), vec3(0.79, 0.72, 1.0));
    ink(length(p - vec2(0.0, 1.5)) - 4.2, vec3(0.79, 0.72, 1.0), 1.0);
    ink(poly3(p - vec2(0.0, -3.0)), vec3(0.79, 0.72, 1.0), 1.0);
  } else if (uLayer == 1 && kind == 3) { // baú
    vec3 wood = vec3(0.5, 0.3, 0.1), gold = vec3(0.98, 0.78, 0.26);
    glow(gold, 0.35 * pow(clamp(1.0 - len / 22.0, 0.0, 1.0), 2.0));
    rim(box(p, vec2(15.0, 11.0), 2.5), 1.6, wood, DARK);
    ink(abs(box(p, vec2(13.0, 9.0), 1.5)) - 1.2, gold, 1.0);
    ink(box(p + vec2(0.0, 1.0), vec2(13.0, 1.0), 0.0), gold, 1.0);
    ink(box(p, vec2(3.2, 4.0), 0.8), gold, 1.0); ink(circle(p, 1.4), DARK, 1.0);
  } else if (uLayer == 1) { // ímã
    float u = p.y < 0.0 ? abs(len - 8.0) - 3.4 : box(vec2(abs(p.x) - 8.0, p.y - 4.0), vec2(3.4, 5.0), 0.0);
    ink(u - 1.4, DARK, 1.0); ink(u, p.y > 4.0 ? PAPER : RED, 1.0);
  } else if (uLayer == 2) { // mina: disco com pinos; a luz acende quando arma
    float a = mod(atan(p.y, p.x), 1.0472) - 0.5236;
    float d = min(circle(p, 7.0), seg(vec2(cos(a), sin(a)) * len, vec2(6.0, 0.0), vec2(9.0, 0.0), 1.2));
    rim(d - 1.0, 1.6, vec3(0.23, 0.26, 0.28), vec3(0.62, 0.66, 0.7));
    ink(circle(p, 2.8), vAB.x > 0.0 ? vec3(0.4) : uCalm > 0.0 || sin(uTime * 9.0 + vSeed) > 0.0 ? vec3(1.0, 0.3, 0.22) : vec3(0.42, 0.13, 0.1), 1.0);
  } else if (uLayer == 3 && kind == 0) barrel(p, 12.0, vAB.x > 0.0 && (uCalm > 0.0 || sin(uTime * 90.0) > 0.0));
  else if (uLayer == 4 && kind == 1) barrel(p, 11.0, false);
  else if (uLayer == 4 && kind == 2) { // granada criogênica
    rim(circle(p, 8.0), 2.0, vec3(0.25, 0.7, 0.86), vec3(0.95, 1.0, 1.0));
    ink(min(min(seg(p, vec2(-5.0, 0.0), vec2(5.0, 0.0), 0.8), seg(p, vec2(-2.5, -4.3), vec2(2.5, 4.3), 0.8)), seg(p, vec2(2.5, -4.3), vec2(-2.5, 4.3), 0.8)), vec3(1.0), 1.0);
  } else if (uLayer == 4 && kind == 3) { // coquetel
    glow(vec3(1.0, 0.5, 0.1), 0.8 * smoothstep(9.0, 0.0, length(p + vec2(0.0, 9.0))));
    rim(min(box(p - vec2(0.0, 2.0), vec2(4.6, 6.0), 1.5), box(p + vec2(0.0, 6.0), vec2(1.8, 3.5), 0.5)), 1.4, vec3(0.92, 0.42, 0.1), DARK);
  } else if (uLayer == 4 && kind == 5) { // granada do morteiro
    glow(vec3(1.0, 0.6, 0.2), 0.7 * smoothstep(15.0, 6.0, len));
    rim(circle(p, 8.5), 2.0, vec3(0.2, 0.21, 0.2), vec3(1.0, 0.72, 0.3));
    ink(box(p, vec2(1.6, 6.0), 0.5), vec3(1.0, 0.72, 0.3), 1.0);
  } else if (uLayer == 12) { // estilhaço da passiva: lasca de metal
    ink(max(abs(p.x) * 0.9 + abs(p.y) * 2.6 - 7.5, abs(p.x) - 7.5), DARK, 1.0);
    ink(max(abs(p.x) * 0.9 + abs(p.y) * 2.6 - 5.5, abs(p.x) - 5.5), vec3(1.0, 0.93, 0.76), 1.0);
  } else if (uLayer == 3 || uLayer == 11 || (uLayer == 4 && kind == 4)) { // carga de demolição: três bananas e um visor
    rim(box(p, vec2(12.0, 9.0), 2.0), 1.6, vec3(0.75, 0.16, 0.12), DARK);
    ink(abs(abs(p.y) - 3.0) - 0.7, vec3(0.35, 0.05, 0.04), step(abs(p.x), 10.5));
    ink(box(p, vec2(4.0, 5.5), 1.0), DARK, 1.0);
    ink(circle(p, 2.4), vAB.x > 0.0 && uLayer != 4 ? vec3(1.0, 0.95, 0.66) : vec3(1.0, 0.6, 0.15), 1.0);
  } else if (uLayer == 4) { // galão de óleo no ar
    rim(box(p, vec2(8.0, 10.5), 2.0), 2.0, vec3(0.06, 0.06, 0.09), vec3(0.79, 0.72, 1.0));
    ink(box(p + vec2(0.0, 3.0), vec2(3.4, 1.4), 0.0), vec3(0.79, 0.72, 1.0), 1.0);
  } else if (uLayer == 5) { // bomba do drone: o alvo fecha até ela cair
    // o morteiro diz o raio: o alvo inteiro aparece e a mira fecha dentro dele
    if (vAB.y > 0.0) { ink(len - vAB.y, vec3(1.0, 0.7, 0.28), 0.1); ink(abs(len - vAB.y) - 1.4, vec3(1.0, 0.7, 0.28), 0.8); }
    ink(abs(len - 8.0 - vAB.x * 90.0) - 1.2, vec3(1.0, 0.7, 0.28), 0.9);
    rim(circle(p + vec2(0.0, vAB.x * 160.0), 8.0), 1.6, vec3(0.17, 0.19, 0.21), vec3(1.0, 0.7, 0.28));
  } else if (uLayer == 6) { // míssil: ogiva vermelha e rastro
    float t = clamp((-p.x - 10.0) / 22.0, 0.0, 1.0);
    if (p.x < -10.0) glow(vec3(1.0, 0.55, 0.15), (1.0 - t) * smoothstep(4.5 * (1.0 - t) + 0.5, 0.0, abs(p.y)));
    rim(seg(p, vec2(-9.0, 0.0), vec2(5.0, 0.0), 4.2), 1.4, p.x > 2.0 ? RED : PAPER, DARK);
  } else if (uLayer == 7) { // cuspe: gota verde-limão, a única coisa dessa cor
    float t = clamp((-p.x) / 16.0, 0.0, 1.0);
    rim(length(p + vec2(t * 16.0, 0.0)) - 7.5 * (1.0 - t * 0.85), 1.8, vec3(0.8, 1.0, 0.3), vec3(0.12, 0.2, 0.03));
    ink(circle(p - vec2(1.5, -1.5), 2.0), vec3(1.0), 0.9);
  } else if (uLayer == 8) { // jogador: único azul cheio, com halo para não sumir na horda
    glow(vec3(0.22, 0.42, 0.75), 0.4 * pow(clamp(1.0 - len / 34.0, 0.0, 1.0), 2.0));
    rim(box(p - vec2(13.0, 0.0), vec2(11.0, 4.2), 1.2), 1.5, vec3(0.85, 0.87, 0.9), DARK);
    ink(circle(p, 13.0), DARK, 1.0);
    rim(circle(p, 11.6), 2.4, mix(vec3(0.16, 0.48, 1.0), vec3(1.0, 0.45, 0.45), step(0.001, vAB.x)), vAB.y > 0.0 ? vec3(0.79, 0.72, 1.0) : vec3(1.0));
    ink(seg(p, vec2(2.0, 0.0), vec2(5.0, 0.0), 1.6), vec3(1.0), 1.0);
  } else if (uLayer == 9) { // drone: quatro hélices
    vec2 q = abs(p);
    ink(seg(q, vec2(0.0), vec2(8.0), 1.4), DARK, 1.0);
    ink(abs(circle(q - vec2(8.0), 4.0)) - 0.8, vec3(0.85, 0.87, 0.9), 0.9);
    rim(box(p, vec2(5.5), 1.5), 1.4, vec3(1.0, 0.7, 0.28), DARK);
  } else { // isca: alcance tracejado, onda que fecha e tempo que resta
    vec3 k = vec3(0.31, 0.76, 0.79); float a = atan(p.x, -p.y), R = vAB.x;
    if (sin(a * R * 0.15 + uTime) > 0.0) ink(abs(len - R) - 1.0, k, 0.55);
    float w = 1.0 - fract(uTime * 1.5);
    ink(abs(len - R * w) - 1.0, k, 0.5 * w);
    ink(circle(p, 9.0), k, 1.0);
    if ((a + 3.14159) / 6.28318 < vAB.y) ink(abs(len - 16.0) - 2.0, k, 1.0);
  }
  o = c;
}`;

// ---- partículas ----
export const PARTICLE_VS = `${HEAD}${CAMERA}
layout(location=0) in float aX; layout(location=1) in float aY; layout(location=2) in float aVx; layout(location=3) in float aVy;
layout(location=4) in float aA; layout(location=5) in float aB; layout(location=6) in float aC;
uniform int uKindMap[32]; uniform float uDim;
out vec2 vUv; flat out vec4 vColor; flat out float vSoft;
void main() {
  int kind = uKindMap[clamp(int(aC), 0, 31)];
  float f = clamp(aA / max(aB, 0.001), 0.0, 1.0); // 1 ao nascer, 0 no fim
  vec2 c = corner(), side = vec2(1.0, 0.0); vec2 r;
  if (kind == 0) { r = vec2(2.2); vColor = vec4(0.62, 0.07, 0.07, 1.0); vSoft = 0.35; }
  else if (kind == 1) {
    // alfa parcial: muitas chamas juntas chegam no laranja, não num borrão branco
    r = vec2(4.0 + 9.0 * f); vSoft = 1.0;
    vec3 k = mix(vec3(0.75, 0.12, 0.02), vec3(1.0, 0.72, 0.22), f);
    vColor = vec4(k, 0.85) * 0.85 * f * uDim;
  } else if (kind == 2) { r = vec2(7.0 + (1.0 - f) * 24.0); vSoft = 1.0; vColor = vec4(vec3(0.17), 1.0) * 0.42 * f; }
  else if (kind == 4) { r = vec2(3.6, 1.8); side = normalize(vec2(aVx, aVy) + 0.01); vSoft = 0.3; vColor = vec4(0.7, 0.94, 1.0, 1.0) * f; }
  else if (kind == 5) { r = vec2(9.0 + (1.0 - f) * 18.0); vSoft = 1.0; vColor = vec4(0.8, 0.86, 0.88, 1.0) * 0.28 * f; }
  else {
    float v = length(vec2(aVx, aVy)); side = v > 1.0 ? vec2(aVx, aVy) / v : side;
    r = vec2(2.0 + min(v * 0.02, 9.0), 1.4); vSoft = 0.6; vColor = vec4(1.0, 0.82, 0.4, 0.6) * (0.4 + 0.6 * f);
  }
  r = max(r, vec2(0.8 / uZoom));
  vUv = c;
  vec2 q = c * r;
  gl_Position = project(vec2(aX, aY) - vec2(aVx, aVy) * uBack + side * q.x + vec2(-side.y, side.x) * q.y);
}`;
export const PARTICLE_FS = `${HEAD}
in vec2 vUv; flat in vec4 vColor; flat in float vSoft; out vec4 o;
void main() { o = vColor * smoothstep(1.0, 1.0 - vSoft, length(vUv)); }`;

// ---- clarão e onda de choque ----
// Tipos: 0 explosão, 1 plasma, 2 estilhaço, 3 vapor, 4 curto-circuito, 5 piche, 6 supercondutor,
// 7 granada criogênica, 8 tambor, 9 jato do lança-chamas, 10 elite.
export const FLASH_VS = `${HEAD}${CAMERA}
layout(location=0) in float aX; layout(location=1) in float aY; layout(location=4) in float aA; layout(location=5) in float aB; layout(location=6) in float aC; layout(location=2) in float aVx;
uniform float uLife;
out vec2 vP; flat out vec2 vFR; flat out int vKind; flat out float vAng;
void main() {
  float f = clamp((aA - uBack) / uLife, 0.0, 1.0);
  vP = corner() * (aB * 1.25 + 4.0); vFR = vec2(f, aB); vKind = int(aC); vAng = aVx;
  gl_Position = f < 1.0 ? project(vec2(aX, aY) + vP) : NOWHERE;
}`;
export const FLASH_FS = `${HEAD}
in vec2 vP; flat in vec2 vFR; flat in int vKind; flat in float vAng; out vec4 o;
uniform float uZoom, uDim, uCalm, uCone;
void main() {
  float f = vFR.x, r = vFR.y, g = 1.0 - f, l = length(vP);
  float fill = pow(g, 3.0) * smoothstep(r * (0.55 + f * 0.5), 0.0, l);
  fill *= 1.0 - 0.55 * uCalm;
  float core = (1.0 - uCalm) * pow(g, 7.0) * smoothstep(r * 0.5, 0.0, l);
  if (vKind > 0) {
    float a = atan(vP.y, vP.x), reach = r * (0.35 + 0.65 * sqrt(f)), d;
    vec3 k; float soft = 0.25;
    if (vKind == 9) { // as partículas da simulação dão a textura; aqui, só o contorno do alcance
      float off = abs(mod(a - vAng + 3.14159, 6.28318) - 3.14159) - uCone, side = off * l;
      float in_ = clamp(0.5 - max(side, l - r) * uZoom * 0.2, 0.0, 1.0) * smoothstep(10.0, 40.0, l);
      o = vec4(1.0, 0.42, 0.08, 0.6) * in_ * g * (0.1 + 0.25 * (1.0 - l / r));
      return;
    }
    if (vKind == 1) { k = vec3(1.0, 0.36, 0.86); d = abs(l - reach) - 2.0 - 3.0 * g; soft = 0.45; }         // plasma: anel magenta
    else if (vKind == 2) { k = vec3(0.7, 0.95, 1.0); float s = abs(mod(a, 0.7854) - 0.3927) * l; d = max(s - 3.2 * g * (1.0 - l / (r * 1.1)) - 0.4, abs(l - reach * 0.7) - r * 0.3); } // estilhaço: oito lascas
    else if (vKind == 3) { k = vec3(0.86, 0.92, 0.94); d = abs(l - reach) - 7.0 * g; soft = 0.35; }          // vapor: bafo claro
    else if (vKind == 4) { k = vec3(1.0, 0.92, 0.25); float z = abs(fract(a * 1.9099) - 0.5) * 2.0; d = abs(l - reach + (z - 0.5) * 10.0) - 1.8; } // curto: anel em zigue-zague
    else if (vKind == 5) { k = vec3(0.42, 0.72, 0.8); d = abs(l - r * (1.0 - 0.5 * f)) - 2.0; soft = 0.1; } // piche: fecha em vez de abrir
    else if (vKind == 6) { k = mix(vec3(0.6, 0.95, 1.0), vec3(1.0, 0.95, 0.3), step(0.5, fract(a * 1.2732))); float s = abs(mod(a, 0.7854) - 0.3927) * l; d = s - 4.0 * g * (1.0 - l / reach); soft = 0.4; } // lascas ciano e amarelas
    else if (vKind == 7) { k = vec3(0.6, 0.93, 1.0); d = min(abs(l - reach) - 2.5, max(abs(mod(a, 1.0472) - 0.5236) * l - 1.6, l - reach)); soft = 0.35; } // floco de seis pontas
    else if (vKind == 8) { k = vec3(0.6, 0.5, 0.95); d = abs(l - r * f) - 10.0; soft = 0.0; }              // onda de óleo
    else { k = vec3(1.0, 0.42, 0.38); d = min(abs(l - reach), abs(l - reach * 0.75)) - 2.5; soft = 0.15; }
    float line = g * clamp(0.5 - d * uZoom, 0.0, 1.0);
    o = vec4(k, 1.0) * line * mix(uDim, 1.0, 0.25) + vec4(k * 0.9, 0.7) * fill * soft * uDim;
    return;
  }
  float w = 1.5 + 4.0 * g, ring = g * clamp((w - abs(l - r * (0.3 + 0.85 * sqrt(f)))) * uZoom + 0.5, 0.0, 1.0);
  // o alfa parcial põe um teto na soma: cor / alfa é aonde chegam muitos clarões juntos (laranja, não branco)
  o = vec4(1.0, 0.5, 0.13, 0.85) * fill * 0.8 * uDim + vec4(1.0, 0.92, 0.7, 0.8) * core * uDim * uDim
    + vec4(1.0, 0.8, 0.5, 0.75) * ring * 0.7 * mix(uDim, 1.0, 0.2);
}`;
