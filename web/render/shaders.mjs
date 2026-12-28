// Shaders do desenho. Em todos eles o mundo tem y para baixo, como no canvas 2D, e a saída tem alfa
// pré-multiplicado: alfa 0 soma luz, alfa 1 cobre. As cores passam de 1 onde há fogo: o brilho vem daí.

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

// Câmera e canto do quadrado, comuns a tudo o que vive no mundo.
export const CAMERA = `
uniform vec2 uCam;     // centro da tela no mapa, já com o tremor
uniform vec2 uScale;   // mapa -> clip
uniform float uZoom;   // pixels por unidade do mapa
uniform float uTime;   // relógio do jogo: anda devagar na câmera lenta e para na pausa
uniform float uBack;   // segundos entre o instante desenhado e o último passo da simulação
uniform float uCalm;   // 1: sem piscar
vec2 corner() { return vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0; }
vec4 project(vec2 p) { return vec4((p - uCam) * uScale, 0.0, 1.0); }
const vec4 NOWHERE = vec4(2.0, 2.0, 2.0, 1.0);
`;
export const LIT = `
uniform sampler2D uLight;
// teto suave: muitas luzes juntas chegam perto de 1,7 e param, sem lavar a cena de laranja
vec3 lightAt(vec4 clip) { vec3 c = textureLod(uLight, clip.xy * 0.5 + 0.5, 0.0).rgb; float m = max(c.r, max(c.g, c.b)), k = max(m - 1.0, 0.0); return c * (min(m, 1.0) + 0.7 * k / (k + 0.7)) / max(m, 0.001); }
`;
// R: nuvens suaves; G: grão fino; B: perto de 1 na borda entre células; A: outra nuvem
const DETAIL = `
uniform sampler2D uDetail;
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

// ---- ruído que se repete sem emenda, feito uma vez ----
export const DETAIL_FS = `${HEAD}
in vec2 vUv; out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p, float n) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  #define H(x, y) hash(mod(i + vec2(x, y), n) + n)
  return mix(mix(H(0, 0), H(1, 0), f.x), mix(H(0, 1), H(1, 1), f.x), f.y);
}
float fbm(vec2 u, float n) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * noise(u * n, n); n *= 2.0; a *= 0.5; } return v; }
void main() {
  float warp = fbm(vUv + 0.37, 8.0), near = 9.0, next = 9.0; const float C = 9.0;
  vec2 g = (vUv + 0.05 * (vec2(warp, fbm(vUv + 0.71, 8.0)) - 0.5)) * C, id = floor(g);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 k = id + vec2(x, y), w = mod(k, C); float e = length(k + vec2(hash(w + 3.1), hash(w + 17.7)) - g);
    if (e < near) { next = near; near = e; } else next = min(next, e);
  }
  o = vec4(clamp((fbm(vUv, 4.0) - 0.5) * 1.5 + 0.5, 0.0, 1.0), noise(vUv * 256.0, 256.0) * 0.6 + noise(vUv * 128.0, 128.0) * 0.4, smoothstep(0.07, 0.0, next - near), clamp((warp - 0.5) * 1.6 + 0.5, 0.0, 1.0));
}`;

// ---- chão ----
export const GROUND_VS = `${HEAD}${CAMERA}
out vec2 vP, vUv;
void main() { vec2 c = corner(); gl_Position = vec4(c, 0.0, 1.0); vP = uCam + c / uScale; vUv = c * 0.5 + 0.5; }`;

export const GROUND_FS = `${HEAD}${DETAIL}
in vec2 vP, vUv; out vec4 o;
uniform vec2 uWorld; uniform float uZoom, uBump; uniform sampler2D uDecal, uLand, uPaint, uLight;
void main() {
  vec4 a = texture(uDetail, vP / 700.0), b = texture(uDetail, vP / 233.0 + 0.31), f = texture(uDetail, vP / 97.0);
  float wide = texture(uDetail, vP / 2600.0).r;
  vec2 uv = vP / uWorld;
  // R grama, G terra, B concreto; o resto é asfalto. A borda se desfaz com o ruído
  vec3 land = smoothstep(0.36, 0.64, texture(uLand, uv).rgb + (a.r - 0.5) * 0.55 + (f.r - 0.5) * 0.35);
  float height = f.g * 0.5 + b.r * 0.5;
  // asfalto: remendos, grão e rachaduras
  vec3 c = vec3(0.225, 0.23, 0.25) * (0.72 + 0.5 * a.r + 0.25 * (wide - 0.5)) * (0.86 + 0.28 * f.g);
  float crack = 0.8 * texture(uDetail, vP / 410.0 + 0.17).b * smoothstep(0.58, 0.8, a.a + 0.3 * (wide - 0.4)) + b.b * smoothstep(0.68, 0.9, a.r);
  c *= 1.0 - 0.42 * clamp(crack, 0.0, 1.0);
  c *= 1.0 + 0.16 * (step(0.6, texture(uDetail, vP / 1500.0 + 0.5).a) - 0.4); // remendos de outra cor
  c += vec3(0.05, 0.075, 0.02) * smoothstep(0.35, 0.9, crack) * smoothstep(0.55, 0.7, f.r);
  // concreto: placas com junta
  vec2 slab = abs(fract(vP / 96.0) - 0.5) * 96.0; float joint = smoothstep(46.2, 47.6, max(slab.x, slab.y));
  vec2 id = floor(vP / 96.0); float tone = fract(sin(dot(id, vec2(12.9, 78.2))) * 4375.5);
  vec3 k = vec3(0.41, 0.4, 0.385) * (0.72 + 0.34 * a.r + 0.14 * tone) * (0.9 + 0.2 * f.g); k *= 1.0 - 0.45 * joint; k *= 1.0 - 0.4 * texture(uDetail, vP / 330.0).b * step(0.7, tone);
  c = mix(c, k, land.b);
  height = mix(height, height * 0.6 - joint, land.b);
  // terra e grama
  vec3 dirt = mix(vec3(0.215, 0.155, 0.1), vec3(0.34, 0.255, 0.165), b.r) * (0.75 + 0.5 * f.g); dirt *= 1.0 - 0.16 * smoothstep(0.5, 0.85, f.a);
  c = mix(c, dirt, land.g);
  float blade = texture(uDetail, vP * vec2(1.0 / 41.0, 1.0 / 97.0)).g;
  vec3 grass = mix(vec3(0.12, 0.185, 0.075), vec3(0.29, 0.35, 0.14), clamp(b.r * 0.75 + (blade - 0.4) * 0.9, 0.0, 1.0)); grass = mix(grass, vec3(0.32, 0.29, 0.14), smoothstep(0.6, 0.85, a.a) * 0.55);
  c = mix(c, grass, land.r); height = mix(height, blade * 1.4 + b.r, land.r);
  // tinta: R branca, G amarela, B óleo velho e pneu
  vec3 paint = texture(uPaint, uv).rgb; float wear = 0.3 + 0.55 * f.r + 0.3 * (b.g - 0.5) + 0.25 * crack;
  c = mix(c, vec3(0.7, 0.7, 0.66) * (0.8 + 0.3 * f.g), 0.85 * smoothstep(wear, wear + 0.14, paint.r));
  c = mix(c, vec3(0.74, 0.52, 0.12) * (0.8 + 0.3 * f.g), 0.85 * smoothstep(wear, wear + 0.14, paint.g));
  c *= 1.0 - 0.55 * smoothstep(0.1, 0.9, paint.b * (0.6 + 0.8 * b.r));
  // sangue (R) e queimado (G): a borda se parte no ruído, e as duas saturam
  vec2 mark = texture(uDecal, uv).rg;
  float blood = smoothstep(0.17, 0.4, mark.r + (f.r - 0.5) * 0.34 + (f.g - 0.5) * 0.12) * step(0.015, mark.r);
  c = mix(c, mix(vec3(0.21, 0.02, 0.018), vec3(0.085, 0.012, 0.013), smoothstep(0.3, 0.9, mark.r)) * (0.7 + 0.5 * b.r), blood * (0.8 - 0.3 * smoothstep(0.5, 1.0, mark.r)));
  float burn = smoothstep(0.12, 0.85, mark.g + (b.r - 0.5) * 0.5 * step(0.01, mark.g));
  c = mix(c, vec3(0.032, 0.028, 0.027) * (0.6 + 0.9 * f.g), burn * 0.86); blood *= 1.0 - burn;
  // luz; o relevo pega a direção de onde ela vem
  vec3 light = texture(uLight, vUv).rgb;
  // o mesmo teto suave dos corpos (lightAt), mais baixo: o chão ocupa a tela e é ele que vira mancha
  float top = max(light.r, max(light.g, light.b)), extra = max(top - 1.05, 0.0); light *= (min(top, 1.05) + 0.35 * extra / (extra + 0.6)) / max(top, 0.001);
  light = mix(light, vec3(dot(light, vec3(0.35, 0.5, 0.15))), 0.5 * smoothstep(1.2, 2.6, top));
  if (uBump > 0.0) {
    vec3 w = vec3(0.4, 0.45, 0.3); vec2 e = 2.0 / vec2(textureSize(uLight, 0));
    vec2 way = vec2(dot(texture(uLight, vUv + vec2(e.x, 0.0)).rgb - texture(uLight, vUv - vec2(e.x, 0.0)).rgb, w), dot(texture(uLight, vUv - vec2(0.0, e.y)).rgb - texture(uLight, vUv + vec2(0.0, e.y)).rgb, w));
    way = way / (length(way) + 0.05) + vec2(-0.25, -0.35);
    vec2 slope = vec2(dFdx(height), -dFdy(height)) * uZoom;
    light *= clamp(1.0 - dot(way, slope) * uBump, 0.55, 1.6);
    // sangue fresco brilha molhado
    light += light * blood * 0.5 * pow(clamp(0.5 + f.r - dot(way, slope), 0.0, 1.0), 6.0);
  }
  c *= light;
  vec2 q = max(-vP, vP - uWorld); float outside = max(q.x, q.y);
  c = mix(c, c * 0.16, clamp(outside * uZoom + 0.5, 0.0, 1.0));
  float tape = step(0.5, fract((vP.x + vP.y) / 44.0));
  c = mix(c, mix(vec3(0.06), vec3(0.85, 0.62, 0.1), tape) * light, clamp((4.0 - abs(outside)) * uZoom + 0.5, 0.0, 1.0));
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
  if (uLayer == 0) { on = uKindMap[clamp(int(aC), 0, 31)] == 0 && aA < uWindow; r = 3.0 + 6.0 * h * h; vInk = vec2(0.2, 0.0); }
  else { on = aA < uWindow; r = aB * 0.95; vInk = vec2(0.0, 0.3); }
  vUv = c; vSeed = h * 6.28;
  gl_Position = on ? vec4((p + c * r) / uWorld * 2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const DECAL_FS = `${HEAD}
in vec2 vUv; flat in vec2 vInk; flat in float vSeed; out vec4 o;
void main() {
  float a = atan(vUv.y, vUv.x), l = length(vUv) * (1.0 + 0.12 * sin(a * 5.0 + vSeed) + 0.07 * sin(a * 11.0 - vSeed));
  o = vec4(vInk * (vInk.x > 0.0 ? smoothstep(1.0, 0.6, l) : smoothstep(1.0, 0.15, l)), 0.0, 1.0);
}`;

export const DRY_FS = `${HEAD}
out vec4 o;
void main() { o = vec4(1.6 / 255.0, 1.0 / 255.0, 0.0, 0.0); }`;

// ---- poças ----
// Duas passadas: todas as bordas e depois todos os miolos. Poças encostadas viram uma mancha só, sem anéis.
export const PUDDLE_VS = `${HEAD}${CAMERA}
layout(location=0) in float aX; layout(location=1) in float aY; layout(location=4) in float aA; layout(location=5) in float aB; layout(location=6) in float aC; layout(location=2) in float aTame; // 1: não faz mal ao jogador
uniform float uGrow; uniform int uKindMap[32], uFrom, uTo; // só os tipos entre uFrom e uTo
out vec2 vP; flat out vec3 vC; flat out float vR, vTame;
void main() {
  int kind = uKindMap[clamp(int(aC), 0, 31)]; vTame = aTame;
  vC = vec3(aX, aY, float(kind));
  vR = aB * smoothstep(0.0, 1.0, clamp(aA / 1.2, 0.0, 1.0)) + uGrow; // some encolhendo
  vP = vC.xy + corner() * (vR * 1.06 + 2.0);
  gl_Position = vR > uGrow && kind >= uFrom && kind <= uTo ? project(vP) : NOWHERE;
}`;
export const PUDDLE_FS = `${HEAD}${DETAIL}${LIT}
in vec2 vP; flat in vec3 vC; flat in float vR, vTame; out vec4 o;
uniform float uZoom, uTime, uGrow, uRim; uniform vec2 uScale, uCam; uniform vec3 uLine;
void main() {
  vec2 q = vP - vC.xy; float a = atan(q.y, q.x), s = vC.x + vC.y;
  float d = length(q) - vR * (1.0 + 0.03 * sin(a * 5.0 + s) + 0.02 * sin(a * 9.0 - s));
  float cov = clamp(0.5 - d * uZoom, 0.0, 1.0);
  vec3 c = uLine;
  // a poça que atrasa o jogador tem borda cheia e clara; a que não faz mal, borda apagada e tracejada
  if (uGrow > 0.0) { if (vTame > 0.5) { cov *= step(0.0, sin(a * vR * 0.16)); c *= 0.6; } else c *= 1.25; }
  if (uGrow == 0.0) {
    // ondas lentas presas ao mapa, contínuas de uma poça para a outra: refletem a luz em volta com cor de óleo
    vec2 w = vec2(texture(uDetail, vP / 260.0 + uTime * 0.012).r, texture(uDetail, vP / 310.0 - uTime * 0.01).a) - 0.5;
    vec3 light = lightAt(vec4((vP + w * 150.0 - uCam) * uScale, 0.0, 1.0));
    float sheen = texture(uDetail, vP / 420.0 + w * 0.35 + uTime * 0.006).r, band = sheen * 14.0;
    vec3 rainbow = 0.5 + 0.5 * cos(band + vec3(0.0, 2.1, 4.2));
    float film = smoothstep(0.47, 0.62, sheen) * smoothstep(0.78, 0.6, sheen);
    c = vec3(0.012, 0.011, 0.022) + light * (vec3(0.05, 0.045, 0.085) + rainbow * vec3(0.17, 0.11, 0.24) * film);
    vec2 g = vec2(texture(uDetail, vP / vec2(150.0, 75.0) + uTime * 0.012).r, texture(uDetail, vP / vec2(170.0, 80.0) - uTime * 0.01).a);
    float glint = smoothstep(0.115, 0.0, abs(g.x - g.y)) * smoothstep(0.55, 0.75, g.x) * 2.0; c += light * vec3(0.7, 0.62, 0.95) * glint * 0.2;
    c += uLine * 0.34 * uRim * smoothstep(-6.0, 0.0, d);
  }
  o = vec4(c, 1.0) * cov;
}`;

// Fogo, gelo e gosma no chão, por baixo da horda; vapor, por cima e transparente.
// Mesmo vértice das poças. Tipos: 1 fogo, 2 gelo, 3 gosma, 4 vapor.
export const AREA_FS = `${HEAD}${DETAIL}${LIT}
in vec2 vP; flat in vec3 vC; flat in float vR, vTame; out vec4 o;
uniform float uZoom, uTime, uCalm; uniform vec2 uScale, uCam;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 q = vP - vC.xy; float a = atan(q.y, q.x), s = vC.x + vC.y, l = length(q); int kind = int(vC.z);
  float d = l - vR * (1.0 + 0.03 * sin(a * 5.0 + s) + 0.02 * sin(a * 11.0 - s));
  vec3 light = lightAt(vec4((vP - uCam) * uScale, 0.0, 1.0));
  if (kind == 1) {
    // brasa no chão com línguas que sobem; as chamas altas são outra passada
    float t = uTime * mix(1.0, 0.35, uCalm);
    float n = texture(uDetail, vP / 190.0 + vec2(0.0, t * 0.55)).r * 0.6 + texture(uDetail, vP / 85.0 + vec2(0.3, t * 0.9)).a * 0.4;
    float heat = n + 0.34 * smoothstep(vR, 0.0, l) - 0.2 + 0.06 * sin(t * 7.0 + s), edge = smoothstep(4.0, -22.0, d + (n - 0.5) * 34.0);
    vec3 c = mix(vec3(0.1, 0.015, 0.0), vec3(1.0, 0.2, 0.02), smoothstep(0.34, 0.5, heat));
    c = mix(c, vec3(1.9, 0.75, 0.12), smoothstep(0.48, 0.62, heat)); c = mix(c, vec3(2.6, 1.7, 0.6), smoothstep(0.62, 0.78, heat));
    o = vec4(c, 0.75) * edge * (0.35 + 0.65 * smoothstep(0.3, 0.5, heat));
    // o dele mesmo é apagado, com tracinhos do azul do anel do jogador; o que fere ganha borda e hachura em DANGER_FS
    if (vTame > 0.5) o = o * 0.3 + vec4(0.3, 0.62, 1.3, 0.6) * clamp(0.5 - (abs(d + 3.0) - 1.0) * uZoom, 0.0, 1.0) * step(0.2, sin(a * vR * 0.16)) * 0.5;
  } else if (kind == 2) {
    float cov = clamp(0.5 - (d + (texture(uDetail, vP / 60.0).b) * 5.0) * uZoom * 0.5, 0.0, 1.0);
    vec4 k = texture(uDetail, vP / 330.0 + 0.2); float crack = k.b + 0.5 * texture(uDetail, vP / 150.0).b;
    float spark = pow(texture(uDetail, vP / 43.0).g, 9.0) * (0.6 + 0.4 * sin(uTime * 3.0 * (1.0 - uCalm) + vP.x * 0.2)) * 14.0;
    vec3 c = mix(vec3(0.16, 0.42, 0.56), vec3(0.62, 0.9, 1.0), clamp(crack * 0.8 + k.r * 0.35 + smoothstep(-9.0, 0.0, d) * 0.8, 0.0, 1.0)) * (0.35 + 0.75 * light) + light * spark * vec3(0.7, 0.95, 1.0);
    o = vec4(c, 1.0) * cov * mix(0.62, 0.92, clamp(crack, 0.0, 1.0));
  } else if (kind == 3) {
    float cov = clamp(0.5 - d * uZoom, 0.0, 1.0), b = texture(uDetail, vP / 120.0 + uTime * 0.015).r, pop = smoothstep(0.62, 0.66, b) - 0.6 * smoothstep(0.68, 0.72, b);
    vec3 c = mix(vec3(0.17, 0.22, 0.05), vec3(0.42, 0.52, 0.13), max(pop, smoothstep(-5.0, 0.0, d))) * (0.3 + 0.8 * min(light, vec3(1.1))); c += min(light, vec3(1.2)) * 0.2 * smoothstep(0.7, 0.74, b);
    o = vec4(c, 1.0) * cov * 0.78;
  } else {
    float n = texture(uDetail, vP / 520.0 + vec2(uTime * 0.03, 0.0)).r * 0.6 + texture(uDetail, vP / 260.0 - vec2(uTime * 0.035, uTime * 0.015)).a * 0.4;
    float m = smoothstep(vR, vR * 0.45, l + 70.0 * (0.5 - n)) * (0.12 + 0.62 * smoothstep(0.3, 0.75, n));
    o = vec4(vec3(0.66, 0.74, 0.8) * (0.35 + 0.7 * light), 1.0) * m;
  }
}`;

// ---- o que fere o jogador ----
// Primeiro, num alvo pequeno, a que distância da borda está cada ponto: R fogo que fere, G gosma. Vale o maior, então poças
// encostadas viram uma mancha só. Depois, por cima dos efeitos, a mancha ganha hachura e borda, como a investida e o pisão.
const RISK_REACH = 16.0;
export const RISK_GROW = 14;
export const RISK_FS = `${HEAD}
in vec2 vP; flat in vec3 vC; flat in float vR, vTame; out vec4 o; uniform float uGrow; uniform vec2 uKeep; // o que mostrar: fogo, gosma
void main() {
  if (vTame > 0.5) discard;
  vec2 q = vP - vC.xy; float a = atan(q.y, q.x), s = vC.x + vC.y;
  float d = length(q) - (vR - uGrow) * (1.0 + 0.03 * sin(a * 5.0 + s) + 0.02 * sin(a * 11.0 - s)), v = clamp(0.5 - d / ${(RISK_REACH * 2).toFixed(1)}, 0.0, 1.0);
  o = vec4(vC.z == 1.0 ? v * uKeep.x : 0.0, vC.z == 3.0 ? v * uKeep.y : 0.0, 0.0, 1.0);
}`;
export const DANGER_FS = `${HEAD}
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uCam, uScale; uniform float uZoom, uTime, uCalm;
vec4 c = vec4(0.0);
void ink(float d, vec3 k, float a) { a *= clamp(0.5 - d * uZoom, 0.0, 1.0); c = c * (1.0 - a) + vec4(k * a, a); }
const vec3 RED = vec3(0.95, 0.08, 0.12), WHITE = vec3(1.0, 0.96, 0.92), DARK = vec3(0.04, 0.02, 0.02);
void main() {
  vec2 far = texture(uTex, vUv).rg, p = uCam + (vUv * 2.0 - 1.0) / uScale;
  if (far.r + far.g < 0.01) discard;
  if (far.g > 0.0) {
    float d = (0.5 - far.g) * ${(RISK_REACH * 2).toFixed(1)}; vec2 g = fract(p / 17.0 + vec2(0.0, 0.5 * floor(p.x / 17.0))) - 0.5;
    ink(max(d + 5.0, length(g) * 17.0 - 3.2), vec3(0.1, 0.16, 0.02), 0.6);
    ink(abs(d + 2.0) - 3.6, DARK, 0.75); ink(abs(d + 2.0) - 1.7, vec3(0.72, 0.95, 0.2), 0.95);
  }
  if (far.r > 0.0) {
    float d = (0.5 - far.r) * ${(RISK_REACH * 2).toFixed(1)}, stripe = abs(fract((p.x + p.y) / 34.0 - uTime * 0.35 * (1.0 - uCalm)) - 0.5) * 24.0 - 3.6;
    ink(d, vec3(0.45, 0.0, 0.03), 0.3); ink(max(d + 6.0, stripe), DARK, 0.5);
    ink(abs(d + 1.5) - 6.5, DARK, 0.9); ink(abs(d + 1.5) - 4.8, RED, 1.0); ink(abs(d + 1.5) - 1.8, WHITE, 1.0);
  }
  o = c;
}`;
// O respiro: devolve, em volta do jogador, a cena de antes dos efeitos das armas.
export const BREATH_VS = `${HEAD}${CAMERA}
uniform vec3 uAt; out vec2 vP;
void main() { vP = corner(); gl_Position = vec4(uAt.xy + vP * uAt.z * vec2(uScale.x, abs(uScale.y)), 0.0, 1.0); }`;
export const BREATH_FS = `${HEAD}
in vec2 vP; out vec4 o; uniform sampler2D uTex; uniform float uGain;
void main() { float m = uGain * smoothstep(1.0, 0.45, length(vP)); o = vec4(texture(uTex, vP * 0.5 + 0.5).rgb * m, m); }`;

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

// ---- sprites: zumbis, mortos, jogador, armas, projéteis e peças do posto ----
const SPRITE = `
layout(location=0) in vec4 aA; // x, y, altura, tamanho
layout(location=1) in vec4 aB; // quadro (negativo: espelhado), giro, aparência, fase
layout(location=2) in vec4 aC; // golpe, elite, opacidade, raio da sombra (negativo: acelerado)
`;
export const SPRITE_VS = `${HEAD}${CAMERA}${LIT}${SPRITE}
uniform sampler2D uCells; uniform vec4 uSheets; uniform float uWorldFrom;
out vec2 vUv, vUvN; flat out vec3 vLight; flat out vec4 vWay, vInfo; flat out vec3 vTint; flat out float vFoot; out float vUp;
void main() {
  int id = int(aB.x); bool flip = id < 0; if (flip) id = -1 - id;
  ivec2 at = ivec2((id & 511) * 2, id >> 9);
  vec4 r = texelFetch(uCells, at, 0), k = texelFetch(uCells, at + ivec2(1, 0), 0);
  bool world = float(id) >= uWorldFrom;
  vec2 u = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)), p = (u * r.zw - k.xy) / k.z;
  // leva o golpe: achata e estica
  p *= vec2(1.0 + 0.16 * aC.x, 1.0 - 0.13 * aC.x) * aA.w;
  if (flip) p.x = -p.x;
  float s = sin(aB.y), c = cos(aB.y);
  vec2 foot = aA.xy, pos = foot + vec2(p.x * c - p.y * s, p.x * s + p.y * c) - vec2(0.0, aA.z);
  gl_Position = project(pos);
  vUv = (r.xy + u * r.zw) / (world ? uSheets.zw : uSheets.xy); vUvN = vUv;
  // a luz e de onde ela vem, no meio do corpo
  vec4 mid = project(foot - vec2(0.0, 12.0)); vec2 e = vec2(46.0) * abs(uScale);
  vec3 w = vec3(0.4, 0.45, 0.3), L = lightAt(mid);
  vec2 way = vec2(dot(lightAt(mid + vec4(e.x, 0.0, 0.0, 0.0)) - lightAt(mid - vec4(e.x, 0.0, 0.0, 0.0)), w), dot(lightAt(mid - vec4(0.0, e.y, 0.0, 0.0)) - lightAt(mid + vec4(0.0, e.y, 0.0, 0.0)), w));
  float power = length(way);
  vLight = L; vWay = vec4(way / (power + 0.12), min(power / (dot(L, w) + 0.1), 1.5), flip ? -1.0 : 1.0);
  vInfo = vec4(aC.x, aB.z, aC.z, world ? 1.0 : 0.0);
  float h = aB.w; vTint = aC.y > 6.5 ? vec3(1.0) : aC.y > 0.0 ? vec3(1.12, 0.95, 0.72) : 0.74 + 0.52 * vec3(fract(h * 17.3), fract(h * 41.7), fract(h * 73.1));
  if (world) vTint = vec3(1.0);
  if (aC.w < 0.0) vLight *= 1.35;
  vFoot = aC.y; vUp = -p.y;
}`;
export const SPRITE_FS = `${HEAD}
in vec2 vUv, vUvN; flat in vec3 vLight; flat in vec4 vWay, vInfo; flat in vec3 vTint; flat in float vFoot; in float vUp;
uniform sampler2D uHorde, uHordeN, uWorldTex, uWorldN, uDetail; uniform float uTime, uCalm;
uniform vec4 uTintOf[15];  // cor do estado e quanto ela cobre
uniform vec4 uLineOf[15];  // cor do contorno e largura
uniform vec2 uGlowOf[15];  // quanto brilha sozinho; quanto o contorno brilha
uniform float uBlaze;      // o mesmo para os corpos em chamas
uniform float uCrowd;      // 1: poucos pavios acesos; perto de 0, centenas, e cada um brilha menos para a horda continuar legível
out vec4 o;
void main() {
  vec2 dx = dFdx(vUv), dy = dFdy(vUv);
  bool world = vInfo.w > 0.5;
  vec4 c = world ? textureGrad(uWorldTex, vUv, dx, dy) : textureGrad(uHorde, vUv, dx, dy);
  vec3 n = world ? textureGrad(uWorldN, vUv, dx, dy).rgb : textureGrad(uHordeN, vUv, dx, dy).rgb;
  int look = int(vInfo.y); vec4 tint = uTintOf[look], line = uLineOf[look]; vec2 glow = uGlowOf[look];
  if (look == 6 || (look >= 9 && look <= 11)) { tint.a *= 0.3 + 0.7 * uCrowd; glow.x *= 0.05 + 0.95 * uCrowd; glow.y *= 0.5 + 0.5 * uCrowd; line.a *= 0.65 + 0.35 * uCrowd; }
  if (look == 2) { tint.a *= 0.55 + 0.45 * uBlaze; glow *= 0.35 + 0.65 * uBlaze; line.a *= 0.75 + 0.25 * uBlaze; }
  vec2 nn = (n.xy * 2.0 - 1.0) * vec2(vWay.w, 1.0);
  c.rgb *= mix(vec3(1.0), vTint, clamp((n.z - 0.72) / 0.28, 0.0, 1.0));
  float lum = dot(c.rgb, vec3(0.35, 0.5, 0.15));
  vec3 dyed = tint.rgb * (c.a * 0.24 + lum * 1.5);
  c.rgb = mix(c.rgb, dyed, tint.a);
  // de cima e da luz mais próxima
  float face = dot(nn, vWay.xy);
  vec3 lit = vLight * (0.8 + 0.2 * -nn.y + vWay.z * 0.95 * face);
  // perto do fogo a cor do corpo não pode lavar: a luz satura
  lit = 1.75 * (1.0 - exp(-max(lit, vec3(0.08)) / 1.45)); if (look == 13) lit = mix(lit, vec3(1.0), 0.45);
  if (look == 6 || (look >= 9 && look <= 11)) lit = mix(vec3(min(dot(lit, vec3(0.35, 0.5, 0.15)), 1.0)), lit, uCrowd);
  if (look == 2) lit = mix(vec3(dot(lit, vec3(0.4, 0.45, 0.15))) * vec3(0.95, 0.75, 0.62), lit, uBlaze);
  vec3 base = c.rgb;
  c.rgb = base * lit + min(vLight, vec3(2.0)) * c.a * vWay.z * 0.2 * pow(max(face, 0.0), 3.0);
  if (look == 1 || look == 7 || look == 14) { // molhado de óleo: reflexo que escorre
    float wet = pow(clamp(dot(nn, normalize(vec2(-0.5, -0.75))), 0.0, 1.0), 5.0) + 0.7 * pow(clamp(face, 0.0, 1.0), 6.0);
    c.rgb += c.a * wet * (vLight * 0.6 + 0.12) * (look != 7 ? vec3(0.72, 0.62, 1.0) : vec3(0.5, 0.85, 1.0));
  } else if (look == 3) { // gelo: borda clara e brilho duro
    float rim = smoothstep(0.55, 1.0, length(nn));
    c.rgb += c.a * (vec3(0.35, 0.62, 0.75) * rim * (0.3 + 0.7 * vLight) + vLight * step(0.93, dot(nn, vec2(-0.5, -0.8)) + 0.25 * texture(uDetail, vUv * 60.0).r));
  } else if (look == 2) { // em chamas: carvão com brasa
    float e = texture(uDetail, vUv * vec2(70.0, 50.0) + vec2(0.0, uTime * 0.35)).r;
    c.rgb = mix(c.rgb, c.a * vec3(2.2, 0.62, 0.08), smoothstep(mix(0.58, 0.5, uBlaze), 0.68, e) * 0.8);
  } else if (look == 12) {
    float e = texture(uDetail, vUv * vec2(90.0, 65.0)).r; e = pow(1.0 - min(1.0, abs(e - 0.5) * 7.0), 2.0); c.rgb += c.a * vec3(1.15, 0.3, 0.05) * e * vInfo.x * vInfo.x;
  }
  c.rgb += mix(base, dyed, step(0.01, tint.a)) * glow.x;
  if (look != 12) c.rgb = mix(c.rgb, vec3(1.7, 1.5, 1.35) * c.a, vInfo.x * 0.75);
  if (line.a > 0.0) {
    float at = 0.5 * (1.0 - line.a / 5.0), w = max(fwidth(n.z), 0.02), edge = smoothstep(at - w, at + w, n.z) * (1.0 - c.a);
    vec3 k = line.rgb * glow.y * (look == 4 ? 0.7 + 0.5 * (1.0 - uCalm) * step(0.3, sin(uTime * 28.0 + vInfo.x)) : 1.0);
    c += vec4(k, 1.0) * edge;
  }
  o = c * vInfo.z;
}`;

/// Sombra no chão e, nos elites, o anel que diz o modificador: 1 veloz, 2 regenerador, 3 explosivo, 4 isolante, 5 escoltado; 6 é chefe.
export const SHADOW_VS = `${HEAD}${CAMERA}${LIT}${SPRITE}
out vec2 vP; flat out vec4 vS; flat out float vSoft;
void main() {
  float r = abs(aC.w) * aA.w * (1.0 + aA.z * 0.006), wide = aC.y > 0.0 ? 1.9 : 1.5;
  vec2 c = corner();
  vP = c * wide; vS = vec4(r, aC.y, aC.z, 1.0 / (r * uZoom)); vSoft = 1.0 / (1.0 + aA.z * 0.03);
  gl_Position = r > 0.0 ? project(aA.xy + vec2(1.5, 0.0) + c * vec2(r, r * 0.62) * wide) : NOWHERE;
}`;
export const SHADOW_FS = `${HEAD}
in vec2 vP; flat in vec4 vS; flat in float vSoft; uniform float uTime; out vec4 o;
void main() {
  float l = length(vP), k = 1.0 - smoothstep(0.35, 1.35, l);
  o = vec4(0.0, 0.0, 0.01, 1.0) * k * 0.6 * vS.z * vSoft;
  if (vS.y > 0.0) {
    int m = int(vS.y) - 1; float a = atan(vP.y, vP.x) + uTime * (m == 1 ? 4.0 : 0.6), ring = abs(l - 1.5) - 0.07; vec3 c = vec3(1.5, 1.05, 0.25);
    if (m == 1) { ring = max(ring - 0.04, -cos(a * 3.0) * 0.4); c = vec3(1.4, 1.4, 1.3); }
    else if (m == 2) { float t = mod(a, 1.5708) - 0.7854; vec2 q = vec2(cos(t), sin(t)) * l - vec2(1.5, 0.0); ring = min(ring + 0.03, min(max(abs(q.x) - 0.22, abs(q.y) - 0.08), max(abs(q.x) - 0.08, abs(q.y) - 0.22))); c = vec3(0.5, 1.6, 0.55); }
    else if (m == 3) { ring -= 0.18 * pow(max(0.0, cos(a * 6.0)), 4.0); c = vec3(1.8, 0.7, 0.12); }
    else if (m == 4) { ring = min(abs(l - 1.36), abs(l - 1.62)) - 0.05; c = vec3(0.9, 1.15, 1.5); }
    else if (m == 5) { float t = mod(a, 0.5236) - 0.2618; ring = length(vec2(cos(t), sin(t)) * l - vec2(1.5, 0.0)) - 0.13; }
    else if (m == 6) { ring = min(abs(l - 1.42) - 0.045, max(abs(l - 1.52) - 0.1, 0.8 - cos(a * 8.0))); c = vec3(1.9, 1.25, 0.2); }
    float aa = vS.w * 1.5, on = clamp(0.5 - ring / aa, 0.0, 1.0), under = clamp(0.5 - (ring - 0.07) / aa, 0.0, 1.0);
    o = o * (1.0 - under) + vec4(vec3(0.02), 1.0) * under * 0.7; o = o * (1.0 - on) + vec4(c, 1.0) * on;
  }
}`;

// ---- o que cada estado põe em volta do corpo: a forma também diz o estado, não só a cor ----
export const AURA_VS = `${HEAD}${CAMERA}
layout(location=0) in vec4 aA; // x, y, tamanho, aparência
layout(location=1) in float aB; // fase
out vec2 vP; flat out vec3 vI;
void main() {
  vec2 c = corner(); int look = int(aA.w); float s = aA.z;
  vec2 half_ = look == 2 ? vec2(19.0, 30.0) : look == 8 ? vec2(15.0, 8.0) : look == 3 ? vec2(17.0, 15.0) : look == 4 ? vec2(21.0, 26.0) : vec2(30.0);
  vec2 mid = look == 2 ? vec2(0.0, -21.0) : look == 8 ? vec2(0.0, -39.0) : look == 3 ? vec2(0.0, -6.0) : vec2(0.0, -17.0);
  vP = c * half_; vI = vec3(aA.w, aB, 1.0 / (s * uZoom));
  gl_Position = project(aA.xy + (mid + vP) * s);
}`;
export const AURA_FS = `${HEAD}${DETAIL}
in vec2 vP; flat in vec3 vI; out vec4 o; uniform float uTime, uCalm; uniform vec3 uFuse[4];
${SDF}
float hash(float x) { return fract(sin(x * 91.7) * 43758.5453); }
void main() {
  int look = int(vI.x); float h = vI.y, aa = vI.z, t = uTime * mix(1.0, 0.3, uCalm);
  if (look == 2) { // labaredas
    vec2 u = vec2(vP.x / 19.0, (30.0 - vP.y) / 60.0); // y: 0 na base, 1 na ponta
    float n = texture(uDetail, vec2(vP.x / 95.0 + h * 7.0, vP.y / 120.0 + t * 0.95 + h * 3.0)).r, m = texture(uDetail, vec2(vP.x / 46.0 + h * 5.0, vP.y / 62.0 + t * 1.5)).a;
    float body = 1.0 - abs(u.x + (n - 0.5) * 0.9 * u.y) * (1.05 + u.y * 1.3) - u.y * 0.95 + (n * 0.75 + m * 0.5 - 0.62) * (0.5 + u.y);
    body *= smoothstep(0.0, 0.1, u.y);
    vec3 c = mix(vec3(0.9, 0.12, 0.01), vec3(2.0, 0.7, 0.08), smoothstep(0.16, 0.36, body)); c = mix(c, vec3(3.0, 2.0, 0.75), smoothstep(0.42, 0.68, body));
    float a = smoothstep(0.1, 0.24, body);
    o = vec4(c, 0.55) * a * 0.88;
  } else if (look == 3) { // cristais presos ao chão
    float d = 1e3, face = 0.0;
    for (int i = 0; i < 5; i++) { float f = float(i), x = (f - 2.0) * 5.4 + hash(h + f) * 3.0, H = 8.0 + 11.0 * hash(h * 3.0 + f), y = 9.0 - abs(f - 2.0) * 1.6, lean = (f - 2.0) * 0.22;
      vec2 q = vP - vec2(x, y); q.x -= lean * -q.y; float up = -q.y, w = 3.3 * (1.0 - smoothstep(H * 0.55, H, up)); float e = max(abs(q.x) - w, max(-up, up - H)); if (e < d) { d = e; face = q.x > 0.0 ? 0.0 : 1.0; } }
    float in_ = clamp(0.5 - d / aa, 0.0, 1.0), rim = clamp(0.5 - (d - 1.1) / aa, 0.0, 1.0);
    o = vec4(0.05, 0.22, 0.34, 1.0) * rim * 0.85; o = o * (1.0 - in_) + vec4(mix(vec3(0.3, 0.68, 0.9), vec3(0.85, 1.05, 1.15), face), 1.0) * in_ * 0.92;
  } else if (look == 4) { // choque: raios que pulam em volta
    float tick = uCalm > 0.0 ? 1.0 : floor(uTime * 16.0 + h * 9.0), d = 1e3;
    for (int i = 0; i < 3; i++) { float k = float(i) + tick * 3.7 + h * 31.0; vec2 a = vec2(hash(k) * 34.0 - 17.0, hash(k + 0.3) * 40.0 - 20.0), b = a;
      for (int j = 1; j < 4; j++) { vec2 e = a + vec2(hash(k + float(j)) - 0.5, hash(k + float(j) * 1.7) - 0.5) * 17.0; d = min(d, seg(vP, a, e, 0.0)); a = e; } }
    o = vec4(vec3(2.6, 2.3, 0.7), 0.9) * clamp(0.5 - (d - 0.75) / aa, 0.0, 1.0) + vec4(1.0, 0.8, 0.15, 0.0) * 0.45 * smoothstep(5.0, 0.0, d);
  } else if (look == 8) { // atordoado: estrelas girando em cima da cabeça
    o = vec4(0.0);
    for (int i = 0; i < 3; i++) { float a = float(i) * 2.0944 + uTime * 4.0 * (1.0 - uCalm); vec2 q = vP - vec2(cos(a) * 10.0, sin(a) * 3.6); float l = length(q), k = atan(q.y, q.x); float d = l - 4.4 * (0.55 + 0.45 * cos(k * 5.0 + 1.57));
      o = max(o, vec4(0.2, 0.14, 0.0, 1.0) * clamp(0.5 - (d - 1.2) / aa, 0.0, 1.0) * 0.9); float on = clamp(0.5 - d / aa, 0.0, 1.0); o = o * (1.0 - on) + vec4(1.7, 1.45, 0.4, 1.0) * on; }
  } else { // pavio aceso: estouro em volta; a cor diz a reação e as pontas também
    int k = look == 6 ? 0 : look - 8; float l = length(vP), a = atan(vP.y, vP.x), beat = 0.8 + 0.2 * (1.0 - uCalm) * sin(uTime * 45.0 + h * 6.28);
    float rays = k == 0 ? 4.0 : k == 1 ? 3.0 : k == 2 ? 0.0 : 2.0, ray = rays > 0.0 ? pow(abs(cos(a * rays + h * 3.0)), 10.0) : 0.0, ring = k == 2 ? smoothstep(3.0, 0.0, abs(l - 22.0)) : 0.0;
    float g = pow(max(0.0, 1.0 - l / 29.0), 2.0) * 0.55 + ray * pow(max(0.0, 1.0 - l / 30.0), 1.3) * 0.8 + ring * 0.8;
    o = vec4(uFuse[k] * g * 1.5 * beat, g * 0.12);
  }
}`;

// ---- efeitos que nascem e se animam sozinhos ----
// Tipos: 0 fumaça, 1 bola de fogo, 2 brasa, 3 estilhaço, 4 clarão, 5 onda de choque, 6 vapor, 7 lasca de gelo, 8 poeira, 9 plasma.
export const FX_VS = `${HEAD}${CAMERA}${LIT}
layout(location=0) in vec4 aA; // x, y, vx, vy
layout(location=1) in vec4 aB; // nascimento, vida, tamanho ao nascer e no fim
layout(location=2) in vec4 aC; // tipo, sorteio, subida, freio
uniform float uDistort; // 1: só as ondas, para o mapa de distorção
out vec2 vUv; flat out vec4 vI; flat out vec3 vL;
void main() {
  float t = uTime - aB.x, f = t / aB.y; int kind = int(aC.x);
  if (t < 0.0 || f >= 1.0 || (uDistort > 0.0 && kind != 5)) { gl_Position = NOWHERE; return; }
  float slip = aC.w > 0.0 ? (1.0 - exp(-aC.w * t)) / aC.w : t;
  vec2 p = aA.xy + aA.zw * slip, c = corner(), dir = vec2(1.0, 0.0);
  float size = mix(aB.z, aB.w, 1.0 - (1.0 - f) * (1.0 - f)), long_ = 1.0;
  vUv = c;
  if (kind == 0 || kind == 1 || kind == 6 || kind == 8 || kind == 9 || kind == 10) { p.y -= aC.z * t; p.x += (kind == 0 ? 9.0 : 0.0) * t * t * 0.4; float a = aC.y * 6.283 + (aC.y - 0.5) * t * 1.4; dir = vec2(cos(a), sin(a)); }
  else if (kind == 2) { p.y -= aC.z * t; vec2 v = aA.zw * exp(-aC.w * t) - vec2(0.0, aC.z); p.x += sin(t * 5.0 + aC.y * 40.0) * 5.0 * f; float s = length(v); dir = s > 1.0 ? v / s : dir; long_ = 1.0 + min(s * 0.016, 5.0); }
  else if (kind == 3 || kind == 7) { // sobe, cai e quica uma vez
    float T = max(aC.z / 260.0, 0.05), k = mod(t, 2.0 * T), n = floor(t / (2.0 * T)), h = n < 1.0 ? aC.z * k - 130.0 * k * k : n < 2.0 ? 0.3 * (aC.z * k - 130.0 * k * k) : 0.0;
    p.y -= max(h, 0.0); float a = aC.y * 6.283 + (n < 2.0 ? t * (aC.y * 22.0 - 11.0) : aC.y * 9.0); dir = vec2(cos(a), sin(a)); long_ = 1.6; }
  vec2 q = c * vec2(size * long_, size);
  gl_Position = project(p + dir * q.x + vec2(-dir.y, dir.x) * q.y);
  vI = vec4(aC.x, f, aC.y, aB.y); vL = lightAt(project(p));
  // no quadrado sem giro a onda sabe para onde empurra
}`;
export const FX_FS = `${HEAD}${DETAIL}
in vec2 vUv; flat in vec4 vI; flat in vec3 vL; out vec4 o; uniform float uTime, uCalm, uDistort, uHeat; // uHeat: menor quando muitas bolas de fogo se somam
void main() {
  int kind = int(vI.x); float f = vI.y, g = 1.0 - f, s = vI.z, l = length(vUv);
  if (kind == 5) {
    float r = 0.94, w = 0.05 + 0.13 * g, d = (l - r + w) / w, band = exp(-d * d * 3.0) * smoothstep(1.0, 0.94, l);
    if (uDistort > 0.0) { o = vec4(vUv / max(l, 0.01) * band * g * vec2(1.0, -1.0), 0.0, 0.0); return; }
    o = vec4(vec3(1.5, 1.05, 0.65) * band * g * g * 0.5, band * g * 0.05); return;
  }
  if (kind == 2) { float k = smoothstep(1.0, 0.1, l), blink = 0.65 + 0.35 * sin(uTime * 23.0 * (1.0 - uCalm) + s * 60.0); o = vec4(mix(vec3(2.6, 0.55, 0.06), vec3(3.4, 2.2, 0.9), g * g) * k * g * blink, 0.0); return; }
  if (kind == 3 || kind == 7) {
    float d = max(abs(vUv.x) * 0.9 + abs(vUv.y) * (0.75 + 0.5 * s), abs(vUv.y)) - 0.86; float a = smoothstep(0.08, -0.08, d) * smoothstep(1.0, 0.8, f);
    vec3 c = kind == 7 ? mix(vec3(0.35, 0.75, 0.95), vec3(1.1, 1.3, 1.4), step(vUv.y, 0.0)) * (0.4 + vL) : mix(vec3(0.13, 0.11, 0.1), vec3(0.34, 0.3, 0.27), step(vUv.y, -0.1)) * vL + vec3(1.8, 0.5, 0.08) * pow(g, 7.0);
    o = vec4(c, 1.0) * a; return;
  }
  if (kind == 4) { float star = pow(max(0.0, 1.0 - abs(vUv.x) * 1.0), 3.0) * exp(-abs(vUv.y) * 26.0) + pow(max(0.0, 1.0 - abs(vUv.y)), 3.0) * exp(-abs(vUv.x) * 26.0); float k = pow(max(0.0, 1.0 - l), 2.6); o = vec4(vec3(3.4, 2.5, 1.5) * (k + star * 0.7) * g * g * mix(1.0, 0.3, uCalm), 0.0); return; }
  vec2 u = vUv * 0.21 + vec2(s * 7.0, s * 13.0); float n = texture(uDetail, u + vec2(0.0, f * 0.05)).r, m = texture(uDetail, u * 2.3 + f * 0.12).a, puff = n * 0.65 + m * 0.35;
  if (kind == 1 || kind == 9 || kind == 10) {
    // o calor cai com o tempo e o ruído come a bola pelas bordas
    float heat = (1.0 - l * l) * 1.25 + (puff - 0.5) * 1.9 - f * f * 0.9 - f * 0.95 - 0.1, a = smoothstep(-0.02, 0.2, heat);
    heat += (m - 0.5) * 0.9 * smoothstep(0.0, 0.3, heat);
    vec3 c = mix(vec3(0.045, 0.03, 0.03), vec3(0.75, 0.1, 0.012), smoothstep(0.1, 0.36, heat)); c = mix(c, vec3(1.9, 0.52, 0.05), smoothstep(0.3, 0.52, heat)); c = mix(c, vec3(2.8, 1.35, 0.24), smoothstep(0.5, 0.75, heat)); c = mix(c, vec3(3.8, 2.9, 1.5), smoothstep(0.75, 1.15, heat));
    c = mix(c * vec3(0.95, 0.72, 0.55), c, uHeat) * (0.4 + 0.6 * uHeat);
    if (kind == 10) c = mix(c.bgr * vec3(1.0, 1.0, 1.25) + vec3(0.0, 0.05, 0.2), c, smoothstep(0.2, 0.62, f + (s - 0.5) * 0.2));
    if (kind == 9) c = c.grb * vec3(0.35, 0.3, 1.0) + c.brg * vec3(0.7, 0.2, 0.7) + c.r * vec3(0.55, 0.06, 0.5);
    o = vec4(c, 1.0) * a * smoothstep(1.0, 0.82, l) * mix(0.96, 0.75, uCalm) * (0.6 + 0.4 * uHeat); return;
  }
  float dense = smoothstep(1.0, 0.1, l + (0.5 - puff) * 1.5) * smoothstep(0.0, 0.06, f);
  // a luz de cima desenha o volume da nuvem
  float up = texture(uDetail, u + vec2(0.0, 0.02)).r - n, shade = clamp(0.62 + up * 5.0 - vUv.y * 0.22, 0.15, 1.3);
  if (kind == 0) { vec3 c = vec3(0.17, 0.155, 0.16) * shade * (vL * 1.15 + 0.05) + vec3(1.1, 0.27, 0.03) * pow(g, 9.0) * puff; o = vec4(c, 1.0) * dense * 0.72 * pow(g, 1.25); }
  else if (kind == 8) o = vec4(vec3(0.42, 0.37, 0.3) * shade * vL, 1.0) * dense * 0.42 * g * g;
  else o = vec4(vec3(0.7, 0.78, 0.84) * shade * (0.3 + 0.8 * vL), 1.0) * dense * 0.44 * g;
}`;

// ---- desenhos que não têm sprite: mira, alcance, cuspe, lascas, feixe dos itens ----
// Tipos: 0 brilho, 1 alvo que fecha, 2 cuspe, 3 lasca, 4 alcance da isca, 5 feixe de item, 6 marca do jogador, 7 rastro do míssil.
export const GLYPH_VS = `${HEAD}${CAMERA}
layout(location=0) in vec4 aA; // x, y, raio, tipo
layout(location=1) in vec4 aB; // cor e força
layout(location=2) in vec2 aC; // ângulo, parte
out vec2 vP; flat out vec4 vC; flat out vec3 vI;
void main() {
  int kind = int(aA.w); vec2 c = corner(), e = vec2(aA.z + 4.0), mid = vec2(0.0);
  if (kind == 5) { e = vec2(aA.z, aA.z * 3.0); mid.y = -aA.z * 2.4; } else if (kind == 7) { e = vec2(aA.z, aA.z * 0.24); mid.x = -aA.z; }
  if (kind == 6) e.y *= 0.62;
  vP = c * e; float k = cos(aC.x), s = sin(aC.x); vec2 q = vP + mid; q = vec2(q.x * k - q.y * s, q.x * s + q.y * k);
  if (kind == 6) vP.y /= 0.62;
  vC = aB; vI = vec3(aA.w, aA.z, aC.y); gl_Position = project(aA.xy + q);
}`;
export const GLYPH_FS = `${HEAD}
in vec2 vP; flat in vec4 vC; flat in vec3 vI; out vec4 o; uniform float uZoom, uTime, uCalm;
vec4 c = vec4(0.0);
void ink(float d, vec3 k, float a) { a *= clamp(0.5 - d * uZoom, 0.0, 1.0); c = c * (1.0 - a) + vec4(k * a, a); }
void main() {
  int kind = int(vI.x); float l = length(vP), r = vI.y, part = vI.z; vec3 k = vC.rgb;
  if (kind == 0) c = vec4(k, 0.0) * vC.a * pow(max(0.0, 1.0 - l / r), 2.0);
  else if (kind == 1) { float a = atan(vP.y, vP.x); ink(l - r, k, 0.1); ink(abs(l - r) - 1.3, k, 0.85); ink(max(abs(l - r * (0.12 + 0.88 * part)) - 1.2, 0.35 - abs(sin(a * 2.0 + uTime * 2.0))), k, 0.95); ink(min(max(abs(vP.x), abs(vP.y) * 6.0), max(abs(vP.y), abs(vP.x) * 6.0)) - 7.0, k, 0.9); }
  else if (kind == 2) { float t = clamp(-vP.x / (r * 0.9), 0.0, 1.0), d = length(vP + vec2(t * r * 0.9, 0.0)) - r * 0.42 * (1.0 - t * 0.85); c = vec4(k, 0.0) * 0.35 * pow(max(0.0, 1.0 - l / r), 2.0); ink(d, vec3(0.08, 0.14, 0.02), 1.0); ink(d + 1.6, k, 1.0); ink(length(vP - vec2(1.5, -1.8)) - 1.7, vec3(1.6), 0.9); }
  else if (kind == 3) { float d = abs(vP.x) * 0.45 + abs(vP.y) * 2.4 - r * 0.45; ink(d - 1.0, vec3(0.05), 1.0); ink(d, k, 1.0); }
  else if (kind == 4) { float a = atan(vP.x, -vP.y), w = 1.0 - fract(uTime * 1.2); if (sin(a * r * 0.15 + uTime) > 0.0) ink(abs(l - r) - 1.0, k, 0.6); ink(abs(l - r * w) - 1.0, k, 0.5 * w); if ((a + 3.14159) / 6.28318 < part) ink(abs(l - 22.0) - 2.0, k * 1.3, 1.0); }
  else if (kind == 5) { float y = vP.y / (r * 3.0), w = r * 0.42; c = vec4(k, 0.0) * vC.a * exp(-vP.x * vP.x / (w * w)) * smoothstep(-1.0, 1.0, y) * smoothstep(1.0, 0.86, y) * (0.8 + 0.2 * sin(uTime * 3.0)); }
  else if (kind == 6) { ink(abs(l - r) - 1.2, k, vC.a); ink(max(abs(l - r) - 3.4, abs(vP.y) * 1.2 - vP.x + r * 0.55), k, vC.a); }
  else { float t = clamp((r - vP.x) / (2.0 * r), 0.0, 1.0); c = vec4(mix(vec3(3.0, 2.0, 1.0), k, t), 0.1) * pow(1.0 - t, 1.6) * smoothstep((0.24 * r) * (1.0 - 0.7 * t), 0.0, abs(vP.y)); }
  o = c;
}`;

// ---- luz ----
export const LIGHT_VS = `${HEAD}${CAMERA}
layout(location=0) in vec4 aA; // x, y, raio, meia abertura do facho (0: em volta toda)
layout(location=1) in vec4 aB; // cor, ângulo
out vec2 vP; flat out vec3 vC; flat out vec2 vA;
void main() { vP = corner(); vC = aB.rgb; vA = vec2(aA.w, aB.a); gl_Position = project(aA.xy + vP * aA.z * vec2(1.0, 0.86)); }`;
export const LIGHT_FS = `${HEAD}
in vec2 vP; flat in vec3 vC; flat in vec2 vA; out vec4 o;
void main() {
  float l2 = dot(vP, vP), k = max(0.0, 1.0 - l2); k = k * k / (1.0 + 5.0 * l2);
  if (vA.x > 0.0) { float off = abs(mod(atan(vP.y, vP.x) - vA.y + 3.14159, 6.28318) - 3.14159); k *= smoothstep(vA.x, vA.x * 0.25, off) * smoothstep(0.0, 0.03, l2) * 1.7; }
  o = vec4(vC * k, 1.0);
}`;

// ---- partículas ----
export const PARTICLE_VS = `${HEAD}${CAMERA}${LIT}
layout(location=0) in float aX; layout(location=1) in float aY; layout(location=2) in float aVx; layout(location=3) in float aVy;
layout(location=4) in float aA; layout(location=5) in float aB; layout(location=6) in float aC;
uniform int uKindMap[32]; uniform float uDim;
out vec2 vUv; flat out vec4 vColor; flat out float vSoft;
void main() {
  int kind = uKindMap[clamp(int(aC), 0, 31)];
  vec3 vLit = 0.25 + lightAt(project(vec2(aX, aY)));
  float f = clamp(aA / max(aB, 0.001), 0.0, 1.0); // 1 ao nascer, 0 no fim
  vec2 c = corner(), side = vec2(1.0, 0.0); vec2 r;
  if (kind == 0) { r = vec2(2.2); vColor = vec4(vec3(0.5, 0.035, 0.03) * vLit, 1.0); vSoft = 0.35; }
  else if (kind == 1) {
    // alfa parcial: muitas chamas juntas chegam no laranja, não num borrão branco
    r = vec2(4.0 + 9.0 * f); vSoft = 1.0;
    vec3 k = mix(vec3(1.2, 0.16, 0.02), vec3(2.2, 1.2, 0.35), f);
    vColor = vec4(k, 0.85) * 0.85 * f * uDim;
  } else if (kind == 2) { r = vec2(7.0 + (1.0 - f) * 24.0); vSoft = 1.0; vColor = vec4(vec3(0.13) * vLit, 1.0) * 0.34 * f; }
  else if (kind == 4) { r = vec2(3.6, 1.8); side = normalize(vec2(aVx, aVy) + 0.01); vSoft = 0.3; vColor = vec4(0.7, 0.94, 1.0, 1.0) * f; }
  else if (kind == 5) { r = vec2(9.0 + (1.0 - f) * 18.0); vSoft = 1.0; vColor = vec4(0.8, 0.86, 0.88, 1.0) * 0.28 * f; }
  else {
    float v = length(vec2(aVx, aVy)); side = v > 1.0 ? vec2(aVx, aVy) / v : side;
    r = vec2(2.0 + min(v * 0.02, 9.0), 1.4); vSoft = 0.6; vColor = vec4(2.8, 1.7, 0.6, 0.3) * (0.3 + 0.7 * f);
  }
  r = max(r, vec2(0.8 / uZoom));
  vUv = c;
  vec2 q = c * r;
  gl_Position = project(vec2(aX, aY) - vec2(aVx, aVy) * uBack + side * q.x + vec2(-side.y, side.x) * q.y);
}`;
export const PARTICLE_FS = `${HEAD}
in vec2 vUv; flat in vec4 vColor; flat in float vSoft; out vec4 o;
void main() { o = vColor * smoothstep(1.0, 1.0 - vSoft, length(vUv)); }`;

// ---- anéis das reações ----
// Tipos: 0 explosão, 1 plasma, 2 estilhaço, 3 vapor, 4 curto-circuito, 5 piche, 6 supercondutor,
// 7 granada criogênica, 8 tambor, 9 jato do lança-chamas, 10 elite, 11 uivo, 12 limpeza do Faxineiro,
// 13 pancada no chão, 14 placa quebrada, 15 terra que se abre, 16 fragmentação.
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
    else if (vKind == 11) { k = vec3(0.87, 0.91, 0.84); d = min(min(abs(l - reach), abs(l - reach * 0.8)), abs(l - reach * 0.6)) - 1.0; soft = 0.0; }
    else if (vKind == 12) { k = vec3(0.55, 0.85, 0.82); d = max(abs(l - reach) - 5.0, abs(fract(a * 3.8197) - 0.5) * 2.0 - 0.6); soft = 0.12; }
    else if (vKind == 13) { k = vec3(0.86, 0.78, 0.64); d = abs(l - reach) - 9.0 * g; soft = 0.4; }
    else if (vKind == 14) { k = vec3(0.85, 0.9, 0.86); float s = abs(mod(a + 0.3, 0.5236) - 0.2618) * l; d = max(s - 9.0 * g * (1.0 - l / (r * 1.1)), abs(l - reach) - r * 0.18); soft = 0.3; }
    else if (vKind == 16) { k = vec3(1.0, 0.3, 0.42); float s = abs(mod(a - 0.2, 0.7854) - 0.3927); s = (0.3927 - s) * l; d = min(max(s - 5.0 * g * (1.0 - l / (r * 1.2)), l - r * 1.15), abs(l - reach) - 3.0 * g); soft = 0.0; } // fragmentação: estrela de oito pontas e anel
    else if (vKind == 15) { k = vec3(0.72, 0.58, 0.38); d = max(abs(l - r * (1.0 - 0.6 * f)) - 2.0, abs(fract(a * 1.2732) - 0.5) * 2.0 - 0.6); soft = 0.0; }
    else { k = vec3(1.0, 0.42, 0.38); d = min(abs(l - reach), abs(l - reach * 0.75)) - 2.5; soft = 0.15; }
    float line = g * clamp(0.5 - d * uZoom, 0.0, 1.0);
    k *= 1.7;
    o = vec4(k, 0.6) * line * mix(uDim, 1.0, 0.25) + vec4(k * 0.9, 0.7) * fill * soft * uDim;
    return;
  }
  float w = 1.5 + 4.0 * g, ring = g * clamp((w - abs(l - r * (0.3 + 0.85 * sqrt(f)))) * uZoom + 0.5, 0.0, 1.0);
  // o alfa parcial põe um teto na soma: cor / alfa é aonde chegam muitos clarões juntos (laranja, não branco)
  o = vec4(1.0, 0.5, 0.13, 0.85) * fill * 0.8 * uDim + vec4(1.0, 0.92, 0.7, 0.8) * core * uDim * uDim
    + vec4(1.0, 0.8, 0.5, 0.75) * ring * 0.7 * mix(uDim, 1.0, 0.2);
}`;

// ---- avisos dos chefes ----
// Tipos: 1 faixa da investida (`radius` é o comprimento, `width` a meia largura), 2 pisão,
// 3 placas do Colosso (`width` diz quantas restam), 4 até onde a cadeia conta contra as placas.
export const SIGN_VS = `${HEAD}${CAMERA}
layout(location=0) in float aX; layout(location=1) in float aY; layout(location=2) in float aVx; layout(location=3) in float aVy;
layout(location=4) in float aA; layout(location=5) in float aB; layout(location=6) in float aC;
out vec2 vP; flat out vec4 vS;
void main() {
  vec2 c = corner(), q; int kind = int(aC);
  vS = vec4(aC, aA, aB, aVy);
  if (kind == 1) { vP = vec2((c.x * 0.5 + 0.5) * (aB + 16.0) - 8.0, c.y * (aVy + 8.0)); float s = sin(aVx), k = cos(aVx); q = vec2(vP.x * k - vP.y * s, vP.x * s + vP.y * k); }
  else { vP = c * (aB + 14.0); q = vP; }
  gl_Position = project(vec2(aX, aY) + q);
}`;
export const SIGN_FS = `${HEAD}
in vec2 vP; flat in vec4 vS; out vec4 o;
uniform float uZoom, uTime, uCalm;
vec4 c = vec4(0.0);
void ink(float d, vec3 k, float a) { a *= clamp(0.5 - d * uZoom, 0.0, 1.0); c = c * (1.0 - a) + vec4(k * a, a); }
const vec3 RED = vec3(0.95, 0.16, 0.16), WHITE = vec3(1.0, 0.96, 0.92), DARK = vec3(0.05, 0.03, 0.03);
void main() {
  int kind = int(vS.x); float part = vS.y, r = vS.z, w = vS.w, len = length(vP), a = atan(vP.y, vP.x);
  if (kind == 1) {
    // a faixa enche até a ponta: cheia, ele corre
    float d = max(abs(vP.x - r * 0.5) - r * 0.5, abs(vP.y) - w);
    ink(d, RED, 0.2); ink(max(d, vP.x - r * part), RED, 0.28);
    float arrow = mod(vP.x + abs(vP.y) - uTime * 220.0 * (1.0 - uCalm), 90.0) - 14.0;
    ink(max(max(arrow, -arrow - 14.0), d + 8.0), WHITE, 0.5);
    ink(abs(d + 2.0) - 4.0, DARK, 0.7); ink(abs(d + 2.0) - 2.2, WHITE, 1.0);
  } else if (kind == 2) {
    float d = len - r;
    ink(d, RED, 0.16); ink(len - r * part, RED, 0.28);
    ink(abs(d + 2.0) - 4.0, DARK, 0.7); ink(abs(d + 2.0) - 2.2, WHITE, 1.0);
  } else if (kind == 3) {
    // três arcos de pedra; a que quebrou vira só um risco
    float t = mod(a + 1.5708 + 6.28318, 6.28318) / 2.0944, i = floor(t), gap = (0.5 - abs(fract(t) - 0.5)) * 2.0944 * len;
    float d = max(abs(len - r) - 6.0, 5.0 - gap);
    if (i < w) {
      ink(d - 2.0, DARK, 1.0); ink(d, vec3(0.72, 0.77, 0.73), 1.0);
      ink(max(abs(len - r - 3.0) - 1.2, 9.0 - gap), WHITE, 0.9);
    } else ink(max(abs(len - r) - 1.0, 8.0 - gap), vec3(0.72, 0.77, 0.73), 0.35);
  } else if (sin(a * 48.0) > 0.0) { ink(abs(len - r) - 2.6, DARK, 0.5); ink(abs(len - r) - 1.2, vec3(0.85, 0.9, 0.86), 0.75); }
  o = c;
}`;

// ---- acabamento ----
export const DOWN_FS = `${HEAD}
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform float uFirst;
void main() {
  vec2 e = 1.0 / vec2(textureSize(uTex, 0));
  vec3 c = texture(uTex, vUv).rgb * 4.0 + texture(uTex, vUv + e * vec2(-1, -1)).rgb + texture(uTex, vUv + e * vec2(1, -1)).rgb + texture(uTex, vUv + e * vec2(-1, 1)).rgb + texture(uTex, vUv + e).rgb;
  c *= 0.125;
  // só o que passa do claro normal brilha
  if (uFirst > 0.0) { float m = max(c.r, max(c.g, c.b)); c = min(c * max(0.0, m - uFirst) / max(m, 0.001), vec3(4.0)); }
  o = vec4(c, 1.0);
}`;
export const UP_FS = `${HEAD}
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform float uGain;
void main() {
  vec2 e = 1.0 / vec2(textureSize(uTex, 0)); vec3 c = texture(uTex, vUv).rgb * 4.0;
  c += 2.0 * (texture(uTex, vUv + e * vec2(1, 0)).rgb + texture(uTex, vUv - e * vec2(1, 0)).rgb + texture(uTex, vUv + e * vec2(0, 1)).rgb + texture(uTex, vUv - e * vec2(0, 1)).rgb);
  c += texture(uTex, vUv + e).rgb + texture(uTex, vUv - e).rgb + texture(uTex, vUv + e * vec2(1, -1)).rgb + texture(uTex, vUv + e * vec2(-1, 1)).rgb;
  o = vec4(c / 16.0 * uGain, 1.0);
}`;
export const FINISH_FS = `${HEAD}
in vec2 vUv; out vec4 o; uniform sampler2D uScene, uBloom, uWaves; uniform vec3 uHow; // brilho, distorção, vinheta
void main() {
  vec2 uv = vUv;
  if (uHow.y > 0.0) uv -= clamp(texture(uWaves, vUv).rg, -1.2, 1.2) * uHow.y * vec2(1.0, float(textureSize(uScene, 0).x) / float(textureSize(uScene, 0).y));
  vec3 c = texture(uScene, uv).rgb;
  if (uHow.x > 0.0) c += texture(uBloom, uv).rgb * uHow.x;
  // sombras puxam para o azul e as luzes para o quente; acima de 0,75 comprime sem estourar
  float m = max(c.r, max(c.g, c.b)), y = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(c, c * vec3(0.9, 0.98, 1.16), smoothstep(0.35, 0.0, y) * 0.7);
  if (m > 0.75) { float k = 0.75 + 0.25 * (1.0 - exp(-(m - 0.75) / 0.6)); c = mix(c * k / m, vec3(k), 0.22 * smoothstep(1.4, 5.0, m)); }
  vec2 q = vUv - 0.5; c *= 1.0 - uHow.z * smoothstep(0.12, 0.62, dot(q, q) * 1.35);
  o = vec4(c, 1.0);
}`;
