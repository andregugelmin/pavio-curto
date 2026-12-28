// Desenho do mundo em WebGL2. A página chama `draw(frame)` uma vez por quadro; texto e interface ficam em HTML.
// Ordem do quadro: luz, chão, poças, sombras, mortos, horda, efeitos, brilho e acabamento.
// API completa e exemplo de ligação em `notas/desenho-notas.md`; o que cada coisa parece está em tabelas:
// KINDS (horde.mjs), LOOK_STYLE, THINGS e WEAPONS (aqui), BURSTS (fx.mjs), o mapa (scene.mjs) e os modelos (tools/).

import * as S from './shaders.mjs';
import { RenderError, program, finish, texture, target, drop, Batch, Ring } from './gl.mjs';
import { SHOT_HEIGHT, KINDS, LOOKS, HordeFeed } from './horde.mjs';
import { Sparks, BURSTS, PUFF } from './fx.mjs';
import { createScene } from './scene.mjs';
import { FIELD, drawArsenal, fieldFS, fieldVS } from './arsenal.mjs';

export { KINDS, RenderError };
const rgb = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 1.5);
const byte = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

/// Cada estado: cor do corpo e quanto ela cobre, contorno (largura em unidades do mapa, até 4) e quanto os dois brilham
/// sozinhos. O que o estado põe em volta do corpo (chamas, cristais, raios) está em AURA_FS.
const LOOK_STYLE = {
  none:  { fill: '#000000', mix: 0, line: '#000000', width: 0, glow: 0, shine: 0 },
  oil:   { fill: '#1b1430', mix: 0.93, line: '#b79cff', width: 1.7, glow: 0, shine: 1.25 },
  fire:  { fill: '#8a2a08', mix: 0.75, line: '#ff7a1a', width: 1.2, glow: 0.35, shine: 1.5 },
  ice:   { fill: '#58bfe4', mix: 0.82, line: '#e2fbff', width: 1.2, glow: 0.22, shine: 1.1 },
  shock: { fill: '#e8c51d', mix: 0.85, line: '#fff27a', width: 1.4, glow: 0.45, shine: 1.7 },
  fury:  { fill: '#b8322f', mix: 0.62, line: '#ff4632', width: 1.1, glow: 0.1, shine: 1.1 },
  // continua óleo; só o contorno passa à cor da fúria
  oilFury: { fill: '#1b1430', mix: 0.93, line: '#ff4632', width: 1.9, glow: 0, shine: 1.35 },
  tar:   { fill: '#11161c', mix: 0.95, line: '#5fd8ee', width: 1.7, glow: 0, shine: 1.1 },
  stun:  { fill: '#a08c3a', mix: 0.55, line: '#000000', width: 0, glow: 0, shine: 0 },
  // o pavio aceso é sempre claro; o contorno e o estouro em volta dizem a reação que vem
  fuse:       { fill: '#ffd98a', mix: 0.9, line: '#ff7a00', width: 2.4, glow: 1.3, shine: 2.2 },
  fuseIce:    { fill: '#cdf4ff', mix: 0.9, line: '#2aa7ff', width: 2.4, glow: 1.1, shine: 2 },
  fusePlasma: { fill: '#ffc2f2', mix: 0.9, line: '#ff2ad0', width: 2.4, glow: 1.2, shine: 2 },
  fuseShort:  { fill: '#fff6a0', mix: 0.9, line: '#ffe000', width: 2.4, glow: 1.2, shine: 1.8 },
  // o jogador nunca pode sumir na horda
  hero:  { fill: '#000000', mix: 0, line: '#7fd4ff', width: 1.5, glow: 0.1, shine: 1.35 },
  char:  { fill: '#1c1715', mix: 0.9, line: '#000000', width: 0, glow: 0, shine: 0 },
};
const FUSE_GLOW = ['#ff9a2f', '#4fc8ff', '#ff4fd8', '#ffe640'];
/// Modo para daltônicos: troca só o que se confunde. Os estados se separam também pela claridade, do óleo (preto,
/// contorno branco) ao choque (quase branco), e a fúria sai do vermelho contra verde.
const COLORBLIND = {
  oil:   { fill: '#08080c', line: '#ffffff', width: 2.2, shine: 1.35 },
  fire:  { fill: '#b03000', line: '#ff8a1a' },
  ice:   { fill: '#8fd4ff', mix: 0.92, line: '#0a5fa8', width: 1.8 },
  shock: { fill: '#fff04a', mix: 0.95, line: '#ffffff', glow: 0.6 },
  fury:  { fill: '#6a35c8', mix: 0.85, line: '#c49bff', width: 1.6 },
  oilFury: { fill: '#08080c', line: '#9a5cff', width: 2.6, shine: 1.35 },
};

/// Arma que o jogador segura, pelo id do item. Sem linha aqui, vale a do lança-mísseis. `tip`: distância da boca.
const WEAPONS = { missile: { tip: 20 }, flame: { tip: 22 }, tesla: { tip: 22 }, mortar: { tip: 18 } };
/// Itens do chão: peça, cor do feixe e quanto ela ilumina.
const PICKS = { kit: { name: 'kit', color: [1.1, 0.35, 0.35] }, magnet: { name: 'magnet', color: [1.1, 0.4, 0.4] }, drum: { name: 'drum', color: [0.75, 0.55, 1.5] }, chest: { name: 'chest', color: [1.6, 1.1, 0.3], beam: 1.5 } };
/// Arremessos: peça, tempo no ar, altura do arco e giros por segundo.
const THROWS = {
  can: { name: 'can', time: 0.55, rise: 62, spin: 9 }, barrel: { name: 'barrelFly', time: 0.55, rise: 62, spin: 8 }, cryo: { name: 'cryo', time: 0.55, rise: 62, spin: 11, light: [0.4, 0.9, 1.2] },
  cocktail: { name: 'cocktail', time: 0.55, rise: 66, spin: 12, light: [1.8, 0.8, 0.25] }, charge: { name: 'chargeFly', time: 0.55, rise: 60, spin: 8 }, shell: { name: 'shell', time: 0.8, rise: 170, spin: 0, light: [1.6, 0.8, 0.3] },
};
const BARRELS = { barrel: { name: 'barrel', shadow: 10 }, charge: { name: 'charge', shadow: 9 } };
const PUDDLES = ['oil', 'fire', 'ice', 'goo', 'steam'];

/// O que cada qualidade liga. `scale`: pixels desenhados por pixel da tela. `light`: divisor do mapa de luz.
export const QUALITY = {
  alta:  { scale: 1, light: 4, hdr: true, bloom: 6, waves: true, bump: 0.5, density: 1, smoke: 480, blaze: 9000, corpses: 1500, half: false },
  media: { scale: 1, light: 5, hdr: true, bloom: 4, waves: false, bump: 0, density: 0.55, smoke: 260, blaze: 5000, corpses: 700, half: false },
  baixa: { scale: 0.75, light: 8, hdr: false, bloom: 0, waves: false, bump: 0, density: 0.25, smoke: 90, blaze: 2200, corpses: 220, half: true },
  // só a escolha automática usa (quality.mjs): a baixa com as folhas de arte inteiras, para trocar sem engasgo
  leve:  { scale: 0.75, light: 8, hdr: true, bloom: 0, waves: false, bump: 0, density: 0.3, smoke: 120, blaze: 3000, corpses: 300, half: false },
};

/// Campos que cada seção pode ter e o atributo do shader que os recebe: [posição, valor se faltar].
/// `x` e `y` são obrigatórios; o resto pode faltar no buffer.
const FIELDS = {
  zombies: { x: 0, y: 0, kx: 0, ky: 0, hp: 0, kind: 0, state: 0, stateTime: 0, age: 0, fuse: 0, phase: 0, radius: 0, elite: 0, buried: 0, haste: 0 },
  puddles: { x: [0, 0], y: [1, 0], time: [4, 99], radius: [5, 100], kind: [6, 0], tame: [2, 0] },
  orbs: { x: [0, 0], y: [1, 0], pull: [2, 0], value: [4, 1] },
  picks: { x: [0, 0], y: [1, 0], kind: [4, 0], big: [5, 0] },
  mines: { x: [0, 0], y: [1, 0], arming: [4, 0] },
  barrels: { x: [0, 0], y: [1, 0], fuse: [4, 0], kind: [5, 0] },
  spits: { x: [0, 0], y: [1, 0], vx: [2, 1], vy: [3, 0] },
  bombs: { x: [0, 0], y: [1, 0], time: [4, 0], radius: [5, 0] },
  charges: { x: [0, 0], y: [1, 0], fuse: [4, 0] },
  // onde vai cair o tiro do morteiro
  targets: { x: [0, 0], y: [1, 0], time: [4, 0], radius: [5, 0] },
  shards: { x: [0, 0], y: [1, 0], vx: [2, 0], vy: [3, 0] },
  // vapor; sem `kind`, vale o sexto nome de puddleKinds
  clouds: { x: [0, 0], y: [1, 0], time: [4, 99], radius: [5, 70], kind: [6, 5] },
  // raio entre (x, y) e (x2, y2)
  bolts: { x: [0, 0], y: [1, 0], x2: [2, 0], y2: [3, 0], age: [4, 0], power: [5, 1] },
  missiles: { x: [0, 0], y: [1, 0], vx: [2, 1], vy: [3, 0] },
  throws: { x: [0, 0], y: [1, 0], vx: [2, 0], vy: [3, 0], time: [4, 0.2], kind: [5, 0] },
  particles: { x: [0, 0], y: [1, 0], vx: [2, 0], vy: [3, 0], life: [4, 1], lifeMax: [5, 1], kind: [6, 0] },
  flashes: { x: [0, 0], y: [1, 0], age: [4, 0], radius: [5, 60], kind: [6, 0] },
  // montados pela página a partir dos eventos; não marcam o chão
  effects: { x: [0, 0], y: [1, 0], angle: [2, 0], age: [4, 0], radius: [5, 60], kind: [6, 0] },
  // avisos dos chefes, por cima da horda. `part` vai de 0 a 1; `kind` está em SIGN_FS
  signs: { x: [0, 0], y: [1, 0], angle: [2, 0], width: [3, 0], part: [4, 0], radius: [5, 60], kind: [6, 0] },
};
// seções que vão inteiras para a placa; as outras são poucas e viram sprites aqui
const WHOLE = ['puddles', 'clouds', 'bolts', 'particles', 'flashes', 'effects', 'signs'];

const DEFAULTS = {
  world: { w: 4000, h: 4000 },
  /// Aparência na ordem dos valores do campo `kind`: nome em KINDS ou { ...KINDS.x, size: 2 }.
  kinds: Object.keys(KINDS),
  /// Aparência na ordem dos valores do campo `state`. As que começam por `fuse` só valem com o pavio aceso.
  states: ['none', 'oil', 'fire', 'ice', 'shock', 'tar', 'stun', 'none', 'fuseIce', 'fusePlasma', 'fuseShort'],
  particleKinds: ['blood', 'fire', 'smoke', 'spark'],
  pickKinds: ['kit', 'magnet', 'drum', 'chest'],
  throwKinds: ['can', 'barrel', 'cryo', 'cocktail', 'charge', 'shell'],
  barrelKinds: ['barrel', 'charge'],
  puddleKinds: ['oil', 'oil', 'fire', 'ice', 'goo', 'steam'],
  /// Idade em segundos a partir da qual o zumbi aparece enfurecido.
  furyAge: 40,
  /// Quanto tempo dura um clarão, em segundos.
  flashLife: 0.4,
  boltLife: 0.22,
  /// Quantas vezes o corpo de um elite é maior que o do tipo dele.
  eliteSize: 2.2,
  /// Meia abertura do jato do lança-chamas, em radianos.
  flameAngle: 0.38,
  /// Pixels da textura de marcas por unidade do mapa.
  decalScale: 0.5,
  /// Passo fixo da simulação, em segundos.
  step: 1 / 60,
  quality: 'alta',
  /// Luz da noite, longe dos postes.
  ambient: [0.54, 0.59, 0.78],
  /// Sem cenário, o chão é só asfalto (retratos).
  scenery: true,
};
/// Lado do respiro em volta do jogador, em partes do menor lado da tela.
const BREATH = 0.34;
const TAU = Math.PI * 2, TILT_SIN = 0.597, TILT_COS = 0.802, CORPSE_LIFE = 9, AURAS = 3500, HERO = LOOKS.indexOf('hero');

/// Cria o desenhista. `options.art`: o que `loadArt()` devolve. Lança `RenderError` com uma mensagem pronta para
/// mostrar ao jogador: code 'sem-webgl2', 'configuracao' (a descrição dos buffers está errada) ou 'shader'.
export function createRenderer(canvas, options) { return new Renderer(canvas, options); }

class Renderer {
  #o; #layout = {}; #res = null; #lost = false; #target = { x: 0, y: 0 }; #lastSteps = 1;
  #colorblind = false; #clock = 0; #feed; #cells; #blocks; #corpses = []; #corpse = 0; #died = 0; #walk = 0; #walkedAt; #drying = 0; #scene; #puffed;
  #stats = {};

  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.#o = { ...DEFAULTS, ...options };
    if (!this.#o.art) throw new RenderError('configuracao', 'Faltam as folhas de arte: passe `art: await loadArt()`.');
    this.#index();
    this.setLayout(options.layout ?? {});
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new RenderError('sem-webgl2', 'Este navegador não oferece WebGL2, que o jogo usa para desenhar a horda. Atualize o navegador ou ative a aceleração por hardware nas configurações dele.');
    this.gl = gl;
    this.#scene = this.#o.scenery ? createScene(this.#o.world) : null;
    this.#build();
    // a placa pode reiniciar no meio do jogo: tudo volta sozinho, menos as marcas no chão
    canvas.addEventListener('webglcontextlost', this.#onLost);
    canvas.addEventListener('webglcontextrestored', this.#onRestored);
  }

  #onLost = ev => { ev.preventDefault(); this.#lost = true; };
  #onRestored = () => { this.#build(); this.#lost = false; };

  /// Verdadeiro enquanto a placa está reiniciando; `draw` não faz nada nesse tempo.
  get lost() { return this.#lost; }
  /// Quantos sprites, mortos e luzes saíram no último quadro.
  get stats() { return this.#stats; }

  /// Diz como ler cada seção: { zombies: { stride: 18, fields: { x: 0, y: 1, kind: 5, ... } }, ... }.
  setLayout(layout) {
    for (const [name, { stride, fields }] of Object.entries(layout)) {
      const known = FIELDS[name];
      const fail = why => { throw new RenderError('configuracao', `Formato da seção "${name}": ${why}.`); };
      if (!known) fail('seção desconhecida');
      if (!(stride >= 2 && stride <= 63)) fail('o passo precisa ter de 2 a 63 campos');
      if (fields.x === undefined || fields.y === undefined) fail('faltam x e y');
      for (const [f, at] of Object.entries(fields)) {
        if (known[f] === undefined) fail(`campo desconhecido "${f}"`);
        if (!(Number.isInteger(at) && at >= 0 && at < stride)) fail(`o campo "${f}" está fora do passo`);
      }
      this.#layout[name] = { stride, fields };
      this.#res?.layers.delete(name);
    }
    if (this.#layout.zombies) {
      const o = this.#o, kinds = o.kinds.map(k => { if (typeof k === 'string' && !KINDS[k]) throw new RenderError('configuracao', `Tipo de inimigo desconhecido: "${k}".`); return k; });
      this.#feed = new HordeFeed(this.#layout.zombies, kinds, this.#indices(o.states, LOOKS, 'Estado'), this.#blocks, o);
    }
  }

  /// Tamanho do desenho em pixels da tela (já multiplicado por devicePixelRatio).
  resize(width, height) {
    width = Math.max(1, Math.round(width)); height = Math.max(1, Math.round(height));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }

  /// 'alta', 'media' ou 'baixa'. As marcas no chão e os mortos ficam.
  setQuality(name) {
    if (!QUALITY[name]) name = 'alta';
    if (this.#o.quality === name) return;
    const half = QUALITY[this.#o.quality].half !== QUALITY[name].half;
    this.#o.quality = name;
    if (this.#lost) return;
    if (half) this.#sheets();
    this.#sparks();
    this.#frameTargets(true);
  }
  get quality() { return this.#o.quality; }
  setColorblind(on) {
    if (this.#colorblind === !!on) return;
    this.#colorblind = !!on;
    if (!this.#lost) this.#constants();
  }

  /// Ponto do mapa sob um pixel do desenho, sem o tremor (para a mira não tremer junto).
  toWorld(px, py, camera) {
    return { x: camera.x + (px - this.canvas.width / 2) / camera.zoom, y: camera.y + (py - this.canvas.height / 2) / camera.zoom };
  }

  /// Esquece a partida anterior: marcas no chão, mortos, fumaça e posições para interpolar. Chame ao recomeçar.
  reset() {
    this.#clock = 0; this.#corpses.length = 0; this.#corpse = 0; this.#died = 0; this.#feed?.reset();
    if (this.#lost) return;
    const { gl } = this, r = this.#res;
    r.fresh = true; r.sparks.clear();
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.decal.fbo);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // do quadro anterior: quantos em chamas, e de 0 a 1 o quanto cada pavio aceso pode brilhar
  #flames = 0; #crowd = 1;
  /// Uma vez por passo da simulação: marca o chão e solta o fogo do que explodiu nele, sem desenhar.
  stamp(frame) {
    if (this.#lost) return;
    this.#clock += this.#o.step;
    this.#upload('particles', frame.particles); this.#upload('flashes', frame.flashes);
    this.#mark(frame, this.#o.step);
    this.#blasts(frame.flashes, this.#o.step, frame.soft);
  }

  /// Solta um efeito de BURSTS (fx.mjs) no mapa. Nome desconhecido não faz nada.
  burst(name, x, y, radius = 40, angle = 0) { if (!this.#lost && BURSTS[name]) { const s = this.#res.sparks; s.now = this.#clock; BURSTS[name](s, x, y, radius, angle); } }

  /// Desenha um quadro. Ver o formato de `frame` nas notas.
  draw(frame) {
    if (this.#lost) return;
    const { gl, canvas } = this, r = this.#res, o = this.#o, q = QUALITY[o.quality];
    this.#frameTargets();
    const { camera, player, dt = 0 } = frame, calm = frame.calm ? 1 : 0;
    const steps = frame.steps ?? 1, alpha = frame.steps === undefined ? 1 : Math.min(1, frame.alpha ?? 1);
    const target = frame.target ?? player;
    if (target) { this.#target.x = target.x; this.#target.y = target.y; }
    if (dt > 0) { this.#clock += dt; this.#upload('particles', frame.particles); this.#upload('flashes', frame.flashes); this.#mark(frame, dt); this.#blasts(frame.flashes, dt); }

    // sem passo novo a simulação não mudou: a placa já tem tudo
    if (steps > 0 || r.fresh) {
      for (const name of WHOLE) this.#upload(name, frame[name]);
      this.#feed?.take(frame.zombies, this.#clock);
      this.#bury(frame.zombies);
      this.#lastSteps = Math.max(1, steps); r.fresh = false;
    }
    for (const b of frame.bursts ?? []) this.burst(b.kind, b.x, b.y, b.r, b.angle);
    for (const [x, y, angle, weapon] of frame.shots ?? []) this.shot(x, y, angle ?? player?.angle ?? 0, weapon);
    // o envio anterior pode estar a mais de um passo de distância
    const mix = Math.max(0, 1 - (1 - alpha) / this.#lastSteps), back = (1 - alpha) * o.step, clock = this.#clock - back;
    const shake = calm ? 0 : camera.shake ?? 0, t = (frame.time ?? 0) % 3600, z = camera.zoom;
    const cam = { x: camera.x + shake * 0.5 * Math.sin(t * 91 + 1.3) * Math.cos(t * 37), y: camera.y + shake * 0.5 * Math.sin(t * 83) * Math.cos(t * 43 + 0.7) };
    const view = { w: canvas.width / z, h: canvas.height / z };
    const seen = (x, y, pad) => Math.abs(x - cam.x) < view.w / 2 + pad && Math.abs(y - cam.y) < view.h / 2 + pad;
    const ctx = { frame, back, clock, calm, cam, view, seen, q, mix };

    this.#compose(ctx);
    for (const b of [r.sprites, r.horde, r.lights, r.auras, r.glyphs, r.alerts, r.low, r.over, r.smoke, r.blaze]) b.upload();

    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    const use = p => {
      gl.useProgram(p.id);
      gl.uniform2f(p.u.uCam, cam.x, cam.y); gl.uniform2f(p.u.uScale, 2 * z / canvas.width, -2 * z / canvas.height);
      // em qualidade baixa há menos pixels por unidade
      gl.uniform1f(p.u.uZoom, z * q.scale); gl.uniform1f(p.u.uTime, clock); gl.uniform1f(p.u.uBack, back); gl.uniform1f(p.u.uCalm, calm);
      return p.u;
    };
    const into = (t, blend) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h); if (blend) gl.enable(gl.BLEND); else gl.disable(gl.BLEND); };
    const over = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    // luz
    into(r.light, true); gl.blendFunc(gl.ONE, gl.ONE);
    const night = o.ambient; gl.clearColor(...night, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    use(r.p.light); r.lights.draw();
    // ondas que entortam a imagem
    if (r.waves) { into(r.waves, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!calm) { const u = use(r.p.fx); gl.uniform1f(u.uDistort, 1); r.blaze.draw(); } }

    // chão
    into(r.scene, false);
    this.#bind(0, r.light.tex); this.#bind(1, r.detail); this.#bind(2, r.decal.tex); this.#bind(3, r.land); this.#bind(4, r.paint);
    this.#bind(5, r.cells); this.#bind(6, r.sheet.horde); this.#bind(7, r.sheet.hordeN); this.#bind(8, r.sheet.world); this.#bind(9, r.sheet.worldN);
    gl.uniform1f(use(r.p.ground).uBump, q.bump);
    gl.bindVertexArray(r.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); over();
    const sprites = (batch, from, to) => { const u = use(r.p.sprite); gl.uniform1f(u.uCrowd, this.#crowd); gl.uniform1f(u.uBlaze, Math.min(1, 14 / (this.#flames + 1))); batch.draw(from, to); }, shadows = (batch, from, to) => { use(r.p.shadow); batch.draw(from, to); };
    const { range } = r;
    shadows(r.sprites, 0, range.props); sprites(r.sprites, 0, range.props);

    const areas = (from, to, name = 'puddles') => { const u = use(r.p.area); gl.uniform1i(u.uFrom, from); gl.uniform1i(u.uTo, to); gl.uniform1f(u.uGrow, from === 1 && to === 1 ? 6 : 0); this.#run(name, frame[name]); };
    if (frame.puddles?.count) {
      const u = use(r.p.puddle);
      gl.uniform1i(u.uFrom, 0); gl.uniform1i(u.uTo, 0);
      // a beirada de dentro de dezenas de poças vira uma teia que esconde o resto
      gl.uniform1f(u.uRim, Math.min(1, 6 / frame.puddles.count));
      gl.uniform1f(u.uGrow, 2.2); this.#run('puddles', frame.puddles);
      gl.uniform1f(u.uGrow, 0); this.#run('puddles', frame.puddles);
      // o fogo por cima do óleo que ele queima
      areas(2, 3); areas(1, 1);
    }
    sprites(r.sprites, range.props, range.dead);
    if (r.low.count) { use(r.p.field); r.low.draw(); }
    shadows(r.sprites, range.dead, range.low); if (frame.zombies?.count) shadows(r.horde); shadows(r.sprites, range.low, range.hero);
    sprites(r.sprites, range.dead, range.low);
    if (frame.zombies?.count) sprites(r.horde);
    // guarda o que está em volta do jogador antes dos efeitos das armas
    const { breath } = r, midX = r.scene.w / 2, midY = r.scene.h / 2, hx = midX + (player ? player.x - cam.x : 0) * z * q.scale, hy = midY - (player ? player.y - 14 - cam.y : 0) * z * q.scale;
    const full = Math.min(1, (r.auras.count + r.over.count * 6 + (frame.effects?.count ?? 0) * 3) / 120) * 0.68;
    if (player && !player.dead) { gl.activeTexture(gl.TEXTURE0 + 10); gl.bindTexture(gl.TEXTURE_2D, breath.tex); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, Math.round(hx - breath.w / 2), Math.round(hy - breath.h / 2), breath.w, breath.h); }
    if (r.auras.count) { use(r.p.aura); r.auras.draw(); }
    if (frame.clouds?.count) areas(4, 4, 'clouds');
    { const u = use(r.p.fx); gl.uniform1f(u.uDistort, 0); r.smoke.draw(); }
    if (frame.particles?.count) { gl.uniform1f(use(r.p.particle).uDim, Math.max(0.5, Math.min(1, 40 / ((frame.flashes?.count ?? 0) + 1)))); this.#run('particles', frame.particles); }
    { const u = use(r.p.fx); gl.uniform1f(u.uDistort, 0); gl.uniform1f(u.uHeat, r.heat); r.blaze.draw(); }
    if (frame.effects?.count) { gl.uniform1f(use(r.p.flash).uDim, Math.max(0.15, Math.min(1, 30 / frame.effects.count))); this.#run('effects', frame.effects); }
    if (frame.bolts?.count) { use(r.p.bolt); this.#run('bolts', frame.bolts); }
    if (r.over.count) { use(r.p.field); r.over.draw(); }
    if (r.glyphs.count) { use(r.p.glyph); r.glyphs.draw(); }
    // itens do chão, projéteis e postes por cima de tudo: quem precisa deles tem de achar
    shadows(r.sprites, range.hero, range.high); sprites(r.sprites, range.hero, range.high);
    if (player && !player.dead && full > 0) {
      const u = use(r.p.breath); gl.uniform1i(u.uTex, 10); gl.uniform1f(u.uGain, full); gl.uniform3f(u.uAt, hx / midX - 1, hy / midY - 1, breath.w / 2 / (z * q.scale));
      gl.bindVertexArray(r.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // o que fere o jogador, por cima das armas dele: poças, investida e pisão, cuspe
    if (frame.puddles?.count) this.#danger(frame, use, into, over);
    if (frame.signs?.count) { use(r.p.sign); this.#run('signs', frame.signs); }
    if (r.alerts.count) { use(r.p.glyph); r.alerts.draw(); }
    // o jogador por cima do fogo e dos próprios tiros: é por ele que se joga
    sprites(r.sprites, range.low, range.hero);

    // brilho: encolhe em cadeia e volta somando
    gl.bindVertexArray(r.empty); gl.activeTexture(gl.TEXTURE0);
    const pass = (p, tex, to) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, tex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    if (r.bloom.length) {
      gl.disable(gl.BLEND); gl.useProgram(r.p.down.id);
      r.bloom.forEach((b, i) => { if (i < 2) gl.uniform1f(r.p.down.u.uFirst, i ? 0 : 0.95); pass(r.p.down, i ? r.bloom[i - 1].tex : r.scene.tex, b); });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(r.p.up.id); gl.uniform1f(r.p.up.u.uGain, 0.85);
      for (let i = r.bloom.length - 1; i > 0; i--) pass(r.p.up, r.bloom[i].tex, r.bloom[i - 1]);
    }
    gl.disable(gl.BLEND); gl.useProgram(r.p.finish.id);
    gl.uniform3f(r.p.finish.u.uHow, r.bloom.length ? 0.42 / Math.sqrt(r.bloom.length) * (calm ? 0.7 : 1) * (0.6 + 0.4 * r.heat) : 0, r.waves && !calm ? 0.0065 : 0, o.scenery ? 0.42 : 0);
    if (r.bloom.length) this.#bind(1, r.bloom[0].tex);
    if (r.waves) this.#bind(2, r.waves.tex);
    this.#bind(0, r.scene.tex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    // nenhuma textura que será alvo pode ficar ligada como fonte no quadro seguinte
    for (let i = 0; i < 3; i++) this.#bind(i, null);
    this.#stats = { sprites: r.horde.count, corpses: range.dead - range.props, lights: r.lights.count, auras: r.auras.count };
  }

  /// Borda e hachura das poças que ferem ou prendem o jogador.
  #danger(frame, use, into, over) {
    const { gl } = this, r = this.#res;
    into(r.risk, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendEquation(gl.MAX);
    const u = use(r.p.risk); gl.uniform1i(u.uFrom, 1); gl.uniform1i(u.uTo, 3); gl.uniform1f(u.uGrow, S.RISK_GROW);
    // a quem o fogo não fere, ele não é perigo
    gl.uniform2f(u.uKeep, frame.fireproof ? 0 : 1, 1); this.#run('puddles', frame.puddles);
    gl.blendEquation(gl.FUNC_ADD); into(r.scene, true); over();
    use(r.p.danger); gl.uniform1i(r.p.danger.u.uTex, 10); this.#bind(10, r.risk.tex);
    gl.bindVertexArray(r.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); this.#bind(10, null);
  }

  /// Solta tudo o que está na placa.
  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.#onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.#onRestored);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.#lost = true;
  }

  // ---- o que entra no quadro ----

  /// Explosões que nasceram neste passo: clarão com idade menor que um passo e meio. `soft`: [x, y] das de armas automáticas.
  #blasts(section, dt = this.#o.step, soft) {
    if (!section?.count) return;
    const sparks = this.#res.sparks, fresh = this.#list('flashes', section).filter(f => f.age < dt * 1.05), share = Math.min(1, 7 / Math.max(1, fresh.length));
    sparks.now = this.#clock;
    for (const f of fresh) sparks.blast(f.x, f.y, f.radius, share, !!soft?.some(p => Math.abs(p[0] - f.x) < 1 && Math.abs(p[1] - f.y) < 1));
  }

  /// Quem morreu desde o último envio vira corpo no chão, empurrado para onde foi atingido.
  #bury(section) {
    const feed = this.#feed;
    if (!feed || !section) return;
    const max = QUALITY[this.#o.quality].corpses, sparks = this.#res.sparks; sparks.now = this.#clock;
    for (const d of feed.dead) {
      const def = feed.kindOf(d.kind), look = LOOKS[d.state];
      if (look === 'ice' || look === 'fuseIce') { if (sparks.free(2, d.x, d.y, 0.25, 60)) BURSTS.shatter(sparks, d.x, d.y, 22 * d.size); continue; }
      const burnt = look.startsWith('fuse') || look === 'fire', block = def.blocks[d.look].die;
      const speed = Math.hypot(d.kx, d.ky), push = Math.min(1, 420 / (speed || 1)), side = d.kx > 0 || (speed < 10 && d.phase > 0.5);
      // cai de costas para onde foi empurrado
      const a = speed > 30 ? Math.abs(d.ky) > Math.abs(d.kx) * 2.4 ? (d.ky > 0 ? 4 : 0) : Math.abs(d.kx) > Math.abs(d.ky) * 2.4 ? 2 : d.ky > 0 ? 3 : 1 : (d.phase * 977 | 0) % 5;
      const dir = Math.min(a, block[1] - 1), corpse = { x: d.x, y: d.y, kx: d.kx * push, ky: d.ky * push, born: this.#clock, cell: block[0] + dir * block[2], frames: block[2], flip: side && dir > 0 && dir < 4, size: d.size, look: burnt ? 12 : d.state === 1 || d.state === 7 ? d.state : 0, phase: d.phase, hop: speed > 60 ? Math.min(34, speed * 0.09) * (0.6 + 0.8 * Math.random()) : 0, shadow: d.shadow };
      // ao baixar a qualidade cabem menos: a lista encurta e a volta recomeça, sem deixar buraco
      if (this.#corpses.length > max) this.#corpses.length = max;
      if (this.#corpses.length < max) this.#corpses.push(corpse); else this.#corpses[this.#corpse % max] = corpse;
      this.#corpse++;
    }
  }

  /// Uma peça de tools/things.mjs no lote de sprites.
  #thing(batch, name, x, y, { h = 0, angle, spin = 0, size = 1, look = 0, hit = 0, alpha = 1, shadow = 0, frame = 0, anim = 'still' } = {}) {
    const b = this.#blocks[`${name}/${anim}`];
    if (!b) return;
    const d = angle === undefined || b[1] === 1 ? 0 : ((Math.round((Math.PI / 2 - angle) / TAU * b[1]) % b[1]) + b[1]) % b[1];
    batch.add(x, y, h, size, b[0] + d * b[2] + frame, spin, look, 0, hit, 0, alpha, shadow);
  }
  /// Figura com meia volta assada: do lado esquerdo é espelhada.
  #figure(batch, key, x, y, angle, frame, opts = {}) {
    const b = this.#blocks[key];
    if (!b) return;
    const left = Math.cos(angle) < 0, a = left ? Math.PI - angle : angle, s = Math.atan2(Math.sin(a), Math.cos(a));
    const d = Math.max(0, Math.min(b[1] - 1, Math.round((Math.PI / 2 - s) / Math.PI * (b[1] - 1)))), cell = b[0] + d * b[2] + frame;
    batch.add(x, y, opts.h ?? 0, 1, left ? -1 - cell : cell, 0, opts.look ?? 0, 0, opts.hit ?? 0, 0, 1, opts.shadow ?? 0);
  }

  #compose({ frame, back, clock, calm, cam, view, seen, q, mix }) {
    const r = this.#res, s = r.sprites, { lights, auras, glyphs } = r, o = this.#o, range = r.range, scene = this.#scene;
    s.count = lights.count = auras.count = glyphs.count = r.alerts.count = r.low.count = r.over.count = 0;
    const evolved = id => !!frame.evolved?.has(id), grow = Math.min(3, (clock - (this.#puffed ?? clock)) * 60) * q.density; this.#puffed = clock;
    const light = (x, y, radius, [a, b, c], k = 1, cone = 0, angle = 0) => { if (seen(x, y, radius)) lights.add(x, y, radius, cone, a * k, b * k, c * k, angle); };
    const flicker = (seed, much = 0.12) => calm ? 1 : 1 - much * (0.5 + 0.5 * Math.sin(clock * 17 + seed * 7) * Math.sin(clock * 11.3 + seed * 3));

    // cenário
    for (const p of scene?.props ?? []) if (seen(p.x, p.y, 110)) this.#thing(s, `s:${p.name}`, p.x, p.y, { angle: p.angle });
    range.props = s.count;
    const lamp = l => !l.faulty || calm ? 1 : Math.sin(clock * 2.1 + l.seed) + Math.sin(clock * 5.7 + l.seed * 2) > -0.9 ? 1 : Math.sin(clock * 60) > 0 ? 0.9 : 0.12;
    for (const l of scene?.lamps ?? []) light(l.x + (l.flip ? -28 : 28), l.y - 4, 430, l.color, 0.9 * lamp(l));

    // mortos
    for (const c of this.#corpses) {
      const t = clock - c.born;
      if (t > CORPSE_LIFE || t < 0) continue;
      const slip = (1 - Math.exp(-5 * t)) / 5, x = c.x + c.kx * slip, y = c.y + c.ky * slip;
      if (!seen(x, y, 70 * c.size)) continue;
      const u = t / 0.42, h = u < 1 ? 4 * c.hop * u * (1 - u) : 0, cell = c.cell + Math.min(c.frames - 1, t * 9 | 0);
      s.add(x, y, h, c.size, c.flip ? -1 - cell : cell, 0, c.look, c.phase, c.look === 12 ? Math.max(0, 1 - t / 2.5) : 0, 0, Math.min(1, (CORPSE_LIFE - t) / 1.5), 0);
    }
    range.dead = s.count;

    // coisas baixas, por baixo da horda
    const each = (name, fn) => { for (const v of this.#list(name, frame[name])) if (seen(v.x, v.y, 200)) fn(v); };
    if (frame.bait) {
      const b = frame.bait, beat = calm ? 1 : 1 + 0.06 * Math.abs(Math.sin(clock * 9));
      glyphs.add(b.x, b.y, b.radius, 4, 0.4, 1.1, 1.15, 1, 0, b.left ?? 1); this.#thing(s, 'bait', b.x, b.y, { size: beat, shadow: 11, angle: 1.2 }); light(b.x, b.y, 190, [0.9, 0.5, 1.1]);
    }
    each('orbs', v => {
      // o fragmento puxado anda para o jogador entre dois passos
      const d = Math.hypot(this.#target.x - v.x, this.#target.y - v.y) || 1, k = v.pull > 0 ? v.pull * back / d : 0, big = v.value < 3 ? 0 : v.value < 25 ? 1 : 2;
      this.#thing(s, ['xpS', 'xpM', 'xpL'][big], v.x - (this.#target.x - v.x) * k, v.y - (this.#target.y - v.y) * k, { h: 2 + (calm ? 0 : 1.6 * Math.sin(clock * 3 + v.x)), shadow: 4 + big * 2 });
      if (big > 1) light(v.x, v.y, 90, [0.9, 0.4, 1.2], 0.5);
    });
    each('mines', v => { const on = !(v.arming > 0); this.#thing(s, on ? 'mine' : 'mineOff', v.x, v.y, { shadow: 9 }); if (on) { const k = calm ? 0.7 : Math.max(0, Math.sin(clock * 6 + v.x)), pull = evolved('mines'); glyphs.add(v.x, v.y - 5, pull ? 20 : 13, 0, ...(pull ? [1.5, 0.35, 1.7] : [1.6, 0.25, 0.15]), k, 0, 0); light(v.x, v.y, pull ? 95 : 60, pull ? [1, 0.3, 1.2] : [1.1, 0.2, 0.1], k); if (pull) r.over.add(v.x, v.y, 78, 78, FIELD.pull, 0, 0, 0, 1.1, 0.4, 1.3, 0.75); } });
    const lit = (v, def) => { const on = v.fuse > 0; this.#thing(s, def.name, v.x, v.y, { shadow: def.shadow, hit: on && (calm || Math.sin(clock * 60) > 0) ? 0.8 : 0 }); if (on) light(v.x, v.y, 150, [2, 1, 0.3]); };
    each('barrels', v => lit(v, BARRELS[r.names.barrels[v.kind | 0]] ?? BARRELS.barrel)); each('charges', v => lit(v, BARRELS.charge));
    range.low = s.count;

    // jogador e a arma: atrás do corpo quando aponta para cima
    const { player, drone } = frame, live = player && !player.dead;
    if (player && player.visible !== false) {
      const who = this.#blocks[`${player.character}/walk`] ? player.character : 'sapador', a = player.angle ?? 0, look = HERO;
      this.#walk += player.moving ? (clock - (this.#walkedAt ?? clock)) * 1.9 : 0; this.#walkedAt = clock;
      if (live) {
        this.#died = 0;
        const step = player.moving ? ((this.#walk % 1 + 1) % 1) * 8 | 0 : 1, weapon = WEAPONS[player.weapon] ? player.weapon : 'missile', kick = Math.max(0, 1 - (clock - (r.kick ?? -9)) * 9) * 5, bob = Math.sin(this.#walk * TAU * 2) * (player.moving ? 1 : 0.2);
        const gx = player.x + Math.cos(a) * (10 - kick), gy = player.y + Math.sin(a) * (10 - kick) * TILT_SIN, gun = () => this.#figure(s, `hand:${weapon}/still`, gx, gy, a, 0, { h: 17.5 * TILT_COS + bob, look: 0 });
        r.alerts.add(player.x, player.y + 1, this.#crowd < 0.3 ? 24 : 17, 6, ...(player.oiled ? [0.95, 0.75, 1.6] : [0.45, 0.85, 1.7]), 0.85, a, 0);
        if (Math.sin(a) < -0.25) gun();
        this.#figure(s, `${who}/walk`, player.x, player.y, a, step, { look, hit: player.hurt ? (calm ? 0.15 : 0.16 + 0.16 * Math.sin(clock * 40)) : 0, shadow: 10 });
        if (Math.sin(a) >= -0.25) gun();
        // o halo mostra o que encosta; a lanterna, o que vem na mira
        light(player.x, player.y, 330, [0.85, 0.8, 0.72]); light(player.x, player.y - 8, 760, [1.15, 1.05, 0.85], 0.8, 0.52, a);
      } else {
        this.#died ||= clock;
        this.#figure(s, `${who}/die`, player.x, player.y, a, Math.min(4, (clock - this.#died) * 8 | 0), { look, shadow: 12 });
        light(player.x, player.y, 260, [0.9, 0.45, 0.4]);
      }
    }
    range.hero = s.count;

    // por cima da horda
    each('picks', v => { const def = PICKS[r.names.picks[v.kind | 0]] ?? PICKS.kit, k = (def.beam ?? 1) * (v.big > 0 ? 1.5 : 1); glyphs.add(v.x, v.y, 26 * k, 5, ...def.color, 0.42 * k, 0, 0); this.#thing(s, def.name, v.x, v.y, { size: v.big > 0 ? 1.7 : 1, h: 3 + (calm ? 0 : 2 * Math.sin(clock * 3.4 + v.x)), shadow: v.big > 0 ? 18 : 11, angle: 1.1 }); light(v.x, v.y, 130 * k, def.color, 0.9); });
    each('missiles', v => { const big = evolved('missile'), x = v.x - v.vx * back, y = v.y - v.vy * back, a = Math.atan2(v.vy, v.vx), n = Math.hypot(v.vx, v.vy) || 1; glyphs.add(x - v.vx / n * 9, y - v.vy / n * 9 - SHOT_HEIGHT, big ? 40 : 26, 7, ...(big ? [2, 0.25, 0.5] : [1.7, 0.5, 0.08]), 1, a, 0); this.#thing(s, 'missile', x, y, { h: SHOT_HEIGHT, angle: a, size: big ? 1.4 : 1, shadow: 5 }); light(x, y, big ? 210 : 150, [1.7, 0.85, 0.3]); if (Math.random() < 0.55 * q.density) { r.sparks.now = clock; r.sparks.cloud(PUFF.smoke, x, y - 12, -v.vx * 0.05, -v.vy * 0.05, 0, 0.75, 3, 11, 6); } });
    each('throws', v => {
      const def = THROWS[r.names.throws[v.kind | 0]] ?? THROWS.can, left = v.time + back, u = Math.max(0, Math.min(1, 1 - left / def.time)), h = 14 * (1 - u) + 4 * def.rise * u * (1 - u), x = v.x - v.vx * back, y = v.y - v.vy * back;
      this.#thing(s, def.name, x, y, { h, spin: def.spin ? clock * def.spin : Math.atan2(v.vy - 4 * def.rise * (1 - 2 * u) / def.time, v.vx), shadow: 9, angle: def.spin ? undefined : 0 });
      if (def.light) light(x, y, 150, def.light);
      if (def.name === 'shell' && evolved('missile') && !evolved('mortar')) { const a = Math.atan2(v.vy, v.vx); glyphs.add(x, y - h, 24, 0, 2, 0.3, 0.5, 1, 0, 0); glyphs.add(x - Math.cos(a) * 12, y - h - Math.sin(a) * 12, 34, 7, 2, 0.25, 0.5, 1, a, 0); }
      if (def.name === 'shell' && evolved('mortar')) glyphs.add(x, y - h, 26, 0, 2, 0.7, 0.2, 0.9, 0, 0);
    });
    each('shards', v => glyphs.add(v.x - v.vx * back, v.y - v.vy * back - 8, 11, 3, 2, 1.5, 0.9, 1, Math.atan2(v.vy, v.vx), 0));
    each('spits', v => { const x = v.x - v.vx * back, y = v.y - v.vy * back - 10; r.alerts.add(x, y, 20, 2, 0.95, 1.5, 0.3, 1, Math.atan2(v.vy, v.vx), 0); light(x, y, 80, [0.5, 0.9, 0.15]); });
    each('bombs', v => { const left = v.time + back; glyphs.add(v.x, v.y, 34, 1, 1.5, 0.95, 0.35, 1, 0, Math.min(1, left / 0.45)); this.#thing(s, 'bomb', v.x, v.y, { h: left * 260, shadow: 7 }); });
    each('targets', v => glyphs.add(v.x, v.y, v.radius, 1, 1.5, 0.95, 0.35, 0.9, 0, Math.min(1, (v.time + back) / 0.8)));
    // a Esquadrilha voa em formação: a simulação só diz onde está o primeiro
    if (drone) for (const [i, dx, dy] of evolved('drone') ? [[0, 0, 0], [1, -52, 30], [2, 52, 30]] : [[0, 0, 0]]) { const h = 62 + (calm ? 0 : 4 * Math.sin(clock * 2.6 + i * 2)), x = drone.x + dx, y = drone.y + dy; this.#thing(s, 'drone', x, y, { h, spin: calm ? 0 : 0.07 * Math.sin(clock * 3.1 + i), size: evolved('drone') ? 1.2 : 1, shadow: 10 }); light(x, y, 120, [1.1, 0.55, 0.3], 0.7); }
    const clouds = [];
    if (live && frame.arms?.length) drawArsenal(frame.arms, {
      seen, clock, calm: calm > 0, px: player.x, py: player.y, light, flicker,
      low: (x, y, radius, kind, angle, c, k = 1, seed = 0) => r.low.add(x, y, radius + 8, radius + 8, kind, angle, 0, seed, ...c, k),
      over: (x, y, hx, hy, kind, angle, part, seed, c, k = 1) => r.over.add(x, y, hx, hy || hx, kind, angle, part, seed, ...c, k),
      // o que passa por cima do jogador fica translúcido: ele nunca some
      thing: (name, x, y, opts) => { const gap = Math.hypot(x - player.x, (y - player.y) * 1.2); this.#thing(s, name, x, y, gap < 52 ? { ...opts, alpha: (opts.alpha ?? 1) * (0.3 + 0.7 * Math.max(0, (gap - 26) / 26)) } : opts); }, last: (...a) => clouds.push(a),
      halo: (x, y, radius, c, k) => glyphs.add(x, y, radius, 0, ...c, k, 0, 0),
      flame: (x, y, size, phase) => { if (auras.count < AURAS) auras.add(x, y, size, 2, phase % 1); },
      // o que solta no ar sai por segundo de jogo, não por quadro: parado, não sai nada
      puff: (n, kind, x, y, life, from, to, rise) => { if (Math.random() < n * grow) { r.sparks.now = clock; r.sparks.cloud(kind, x, y, 0, 0, 0, life, from, to, rise); } },
      ember: (n, x, y, vx, vy) => { if (Math.random() < n * grow) { r.sparks.now = clock; r.sparks.spark(PUFF.ember, x, y, vx * (0.6 + Math.random()), vy * (0.6 + Math.random()), 0, 0.3 + 0.4 * Math.random(), 1.8, 0.5, 26, 2.4); } },
      shard: (n, x, y) => { if (Math.random() < n * grow) { r.sparks.now = clock; r.sparks.spark(PUFF.ice, x, y, 90 * (Math.random() - 0.5), 90 * (Math.random() - 0.5), 0, 0.6, 2.6, 1, 50, 2); } },
      // a máquina pisca no último segundo e meio
      fade: v => v.life > 1.5 || calm ? 1 : 0.6 + 0.4 * Math.sin(clock * 22),
      orbit: v => Math.hypot(v.x - player.x, v.y - player.y),
    });
    for (const l of scene?.lamps ?? []) if (seen(l.x, l.y, 140)) { const b = this.#blocks['s:lamp/still']; s.add(l.x, l.y, 0, 1, l.flip ? -1 - b[0] - 1 : b[0] + 1, 0, 0, 0, 0, 0, 1, 5); glyphs.add(l.x, l.y - 106, 26, 0, ...l.color, 1.1 * lamp(l), 0, 0); }
    // a nuvem passa por cima de tudo
    for (const c of clouds) this.#thing(s, ...c);
    range.high = s.count;

    // horda, com o que cada estado põe em volta do corpo
    // muita gente em chamas: labaredas mais baixas, senão viram um mar que esconde a horda
    let burning = 0, flames = 0, fuses = 0; const low = Math.max(0.42, Math.min(1, 1.1 - this.#flames / 90)), calmer = 0.55 + 0.45 * this.#crowd;
    if (this.#feed && frame.zombies?.count) {
      const windups = [];
      if (frame.signs?.count) for (const v of this.#list('signs', frame.signs)) if (v.kind < 3) windups.push(v);
      this.#feed.build(r.horde, frame.zombies, { mix, clock, camera: cam, view, target: this.#target, furyAge: frame.furyAge ?? o.furyAge, windups, mound: this.#blocks['mound/still'][0],
        glow: (x, y, look, phase, body) => {
          const size = (body > 1.6 ? 1.6 + (body - 1.6) * 0.62 : body) * (look === 2 && ++flames ? low : look >= 6 && look !== 8 && ++fuses ? calmer : 1);
          // com muitos em chamas, só um em cada dois tem labareda; o corpo em brasa já diz o estado
          // centenas de pavios: só uma parte leva o estouro em volta e a luz, sempre os mesmos corpos (pelo sorteio)
          if (look >= 6 && look !== 8 && look !== 7 && look < 12 && phase * 613 % 1 > this.#crowd * 1.2 + 0.04) return;
          if (auras.count < AURAS && !(look === 2 && this.#flames > 40 && phase * 977 % 1 > 0.5)) auras.add(x, y, look === 3 ? Math.max(0.75, size * 0.85) : size, look, phase);
          // um em cada três basta para iluminar: chamas andam juntas
          if (look === 2 && burning++ % (this.#flames > 40 ? 6 : 3) === 0 && lights.count < 900) light(x, y - 10, 120 * Math.sqrt(size), [1.6, 0.68, 0.2], 0.75 * flicker(phase * 9, 0.3));
          else if (look === 4 && burning++ % 4 === 0 && lights.count < 900) light(x, y - 10, 90, [1.1, 1, 0.35], flicker(phase * 9, 0.8));
          else if (look >= 6 && look !== 8 && lights.count < 1300) light(x, y - 10, 110, look === 9 ? [0.4, 0.9, 1.3] : look === 10 ? [1.4, 0.4, 1.2] : [1.7, 1.1, 0.4], 0.8);
        } });
      this.#flames = flames; this.#crowd = Math.min(1, 45 / (fuses + 1));
    } else r.horde.count = 0;

    // fogo no chão, raios e explosões
    // poças do próprio jogador que se cobrem dividem as labaredas e a luz
    const tamed = this.#list('puddles', frame.puddles).filter(v => v.tame > 0.5 && r.names.puddles[v.kind | 0] === 'fire');
    const pipes = evolved('can') ? this.#list('puddles', frame.puddles).filter(v => v.radius > 60 && r.names.puddles[v.kind | 0] === 'oil') : [];
    each('puddles', v => {
      if (r.names.puddles[v.kind | 0] !== 'fire') { if (r.names.puddles[v.kind | 0] === 'ice') { light(v.x, v.y, v.radius * 1.7, [0.3, 0.7, 0.95], 0.8); r.over.add(v.x, v.y, v.radius + 14, v.radius + 14, FIELD.snow, 0, 0, 0, 0.6, 0.95, 1.1, 0.8 * Math.min(1, v.time)); } else if (pipes.length && v.radius > 60 && r.names.puddles[v.kind | 0] === 'oil') r.low.add(v.x, v.y, v.radius * 1.12 + 8, v.radius * 1.12 + 8, FIELD.spread, 0, 0, v.x % 1, 0.62, 0.5, 1.3, Math.min(1, v.time) / (1 + 0.9 * pipes.reduce((n, o) => n + (Math.hypot(o.x - v.x, o.y - v.y) < v.radius * 1.3), -1))); return; }
      const k = Math.min(1, v.time * 1.5), tame = v.tame > 0.5, over = tame ? tamed.reduce((n, o) => n + (Math.hypot(o.x - v.x, o.y - v.y) < v.radius), -1) : 0; light(v.x, v.y, v.radius * 2.6, [1.9, 0.82, 0.24], k * flicker(v.x) * (tame ? 0.4 / (1 + over * 0.6) : 1));
      // labaredas altas espalhadas pela poça; as do próprio jogador são mais baixas, mais raras e não passam na frente dele
      const n = Math.min(tame ? tamed.length > 12 ? 1 : 2 : 9, 2 + v.radius / 16 | 0) * (q.density > 0.5 ? 1 : 0.5); for (let i = 0; i < n && auras.count < AURAS; i++) { const a = i * 2.4 + v.x, d = v.radius * 0.78 * Math.sqrt((i + 0.4) / n); const fx = v.x + Math.cos(a) * d, fy = v.y + Math.sin(a) * d * 0.9; if (tame && Math.abs(fx - player.x) < 34 && fy > player.y - 14 && fy < player.y + 62) continue; auras.add(fx, fy, k * (tame ? 0.42 : 0.7) * (1 + 0.7 * ((i * 0.37 + v.y) % 1)), 2, (i * 0.31 + v.x * 0.01) % 1); }
    });
    for (const b of this.#list('bolts', frame.bolts)) { const k = Math.max(0, 1 - b.age / o.boltLife); light((b.x + b.x2) / 2, (b.y + b.y2) / 2, 100 + Math.hypot(b.x2 - b.x, b.y2 - b.y) * 0.7, [1.5, 1.4, 0.7], k * 0.7); }
    const alive = r.sparks.lights, crowd = 1 / (1 + Math.max(0, alive.length - 12) * 0.012); r.heat = Math.max(0, 1 - Math.max(0, alive.length - 10) / 70);
    for (let i = alive.length - 1; i >= 0; i--) {
      const l = alive[i], f = (clock - l.born) / l.life;
      if (f >= 1) { alive[i] = alive[alive.length - 1]; alive.pop(); continue; }
      const g = 1 - Math.max(0, f); light(l.x, l.y, l.r * (0.75 + 0.25 * g), l.color, l.power * g * g * crowd * (calm ? 0.5 : 1));
    }
  }

  /// O recuo e o clarão do tiro.
  shot(x, y, angle, weapon = 'missile') { const tip = (WEAPONS[weapon] ?? WEAPONS.missile).tip + 10; if (this.#lost) return; this.#res.kick = this.#clock; this.burst('muzzle', x + Math.cos(angle) * tip, y + Math.sin(angle) * tip * TILT_SIN - 14, 30, angle); }

  // ---- por dentro ----

  #indices(names, all, what) {
    const m = new Int32Array(32);
    names.forEach((n, i) => { m[i] = all.indexOf(n); if (m[i] < 0 || i > 31) throw new RenderError('configuracao', `${what} desconhecido ou além de 32: "${n}".`); });
    return m;
  }
  /// As duas folhas viram uma lista só de quadros: primeiro a da horda, depois a do mundo.
  #index() {
    const { horde, world } = this.#o.art, from = horde.cells.length / 6, all = [...horde.cells, ...world.cells], n = all.length / 6;
    this.#blocks = { ...horde.blocks };
    for (const [k, b] of Object.entries(world.blocks)) this.#blocks[k] = [b[0] + from, ...b.slice(1)];
    const scale = new Float32Array(n);
    for (const b of Object.values(this.#blocks)) scale.fill(b[3], b[0], b[0] + b[1] * b[2]);
    const rows = Math.ceil(n / 512), data = new Float32Array(1024 * rows * 4);
    for (let i = 0; i < n; i++) data.set([...all.slice(i * 6, i * 6 + 6), scale[i], 0], i * 8);
    this.#cells = { data, rows, from };
  }

  /// A seção como lista de objetos. Só para as pequenas.
  #list(name, section) {
    const known = FIELDS[name], layout = this.#layout[name], out = [];
    if (!section?.count) return out;
    if (!layout) throw new RenderError('configuracao', `A seção "${name}" foi desenhada, mas o formato dela não foi informado em layout.`);
    for (let i = 0; i < section.count; i++) { const o = (section.offset ?? 0) + i * layout.stride, v = {}; for (const f in known) v[f] = layout.fields[f] === undefined ? known[f][1] : section.data[o + layout.fields[f]]; out.push(v); }
    return out;
  }

  #mark(frame, dt) {
    const { gl } = this, r = this.#res;
    if (!frame.particles?.count && !frame.flashes?.count) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.decal.fbo); gl.viewport(0, 0, r.decal.w, r.decal.h);
    // soma que satura em 1
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    gl.useProgram(r.p.stamp.id); gl.uniform1f(r.p.stamp.u.uWindow, dt * 1.01);
    if (frame.particles?.count) { gl.uniform1i(r.p.stamp.u.uLayer, 0); this.#run('particles', frame.particles); }
    if (frame.flashes?.count) { gl.uniform1i(r.p.stamp.u.uLayer, 1); this.#run('flashes', frame.flashes); }
    // o chão seca: tudo clareia um passo a cada meio segundo, então quinze minutos não viram um tapete vermelho
    if (++this.#drying % 24 === 0) { gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(r.p.dry.id); gl.bindVertexArray(r.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.blendEquation(gl.FUNC_ADD); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  #upload(name, section) {
    if (!section?.count) return;
    const { gl } = this, layer = this.#layer(name);
    gl.bindBuffer(gl.ARRAY_BUFFER, layer.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, section.data, gl.STREAM_DRAW, section.offset ?? 0, section.count * layer.stride);
  }
  /// Buffer e atributos de uma seção, montados na primeira vez que ela aparece.
  #layer(name) {
    const { layers } = this.#res;
    if (layers.has(name)) return layers.get(name);
    const { gl } = this, layout = this.#layout[name], known = FIELDS[name];
    if (!layout) throw new RenderError('configuracao', `A seção "${name}" foi desenhada, mas o formato dela não foi informado em layout.`);
    const layer = { buffer: gl.createBuffer(), vao: gl.createVertexArray(), stride: layout.stride, missing: [] };
    gl.bindVertexArray(layer.vao); gl.bindBuffer(gl.ARRAY_BUFFER, layer.buffer);
    for (const [field, [slot, fallback]] of Object.entries(known)) {
      if (layout.fields[field] === undefined) { layer.missing.push(slot, fallback); continue; }
      gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, 1, gl.FLOAT, false, layout.stride * 4, layout.fields[field] * 4); gl.vertexAttribDivisor(slot, 1);
    }
    gl.bindVertexArray(null);
    layers.set(name, layer);
    return layer;
  }
  #run(name, section) {
    const { gl } = this, layer = this.#layer(name);
    gl.bindVertexArray(layer.vao);
    // campo que o buffer não tem vira um valor constante
    for (let i = 0; i < layer.missing.length; i += 2) gl.vertexAttrib1f(layer.missing[i], layer.missing[i + 1]);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, section.count);
  }
  #bind(unit, tex) { const { gl } = this; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }

  /// Alvos do tamanho da tela; refeitos quando ela ou a qualidade muda.
  #frameTargets(force) {
    const { gl, canvas } = this, r = this.#res, q = QUALITY[this.#o.quality], w = Math.round(canvas.width * q.scale), h = Math.round(canvas.height * q.scale);
    if (!force && r.scene?.w === w && r.scene.h === h) return;
    for (const t of [r.scene, r.light, r.waves, r.risk, r.breath, ...r.bloom]) drop(gl, t);
    const wide = q.hdr && r.float ? gl.RGBA16F : gl.RGBA8;
    r.scene = target(gl, wide, w, h); r.light = target(gl, r.float ? gl.RGBA16F : gl.RGBA8, w / q.light, h / q.light);
    r.waves = q.waves && r.float ? target(gl, gl.RGBA16F, w / 4, h / 4) : null; r.bloom = [];
    r.risk = target(gl, gl.RGBA8, w / 2, h / 2); r.breath = target(gl, wide, Math.min(w, h) * BREATH, Math.min(w, h) * BREATH);
    const thin = r.float ? gl.R11F_G11F_B10F : gl.RGBA8;
    for (let i = 1; i <= q.bloom && Math.min(w, h) >> i > 3; i++) r.bloom.push(target(gl, r.packed ? thin : wide, w >> i, h >> i));
  }
  #sparks() {
    const { gl } = this, r = this.#res, q = QUALITY[this.#o.quality], sizes = [4, 4, 4];
    for (const b of [r.smoke, r.blaze]) if (b) { gl.deleteBuffer(b.buffer); gl.deleteVertexArray(b.vao); }
    r.smoke = new Ring(gl, sizes, q.smoke); r.blaze = new Ring(gl, sizes, q.blaze);
    r.sparks = new Sparks(r.smoke, r.blaze, q.density);
  }
  /// As folhas de arte na placa; em qualidade baixa, com metade do tamanho.
  #sheets() {
    const { gl } = this, r = this.#res, { horde, world } = this.#o.art, skip = QUALITY[this.#o.quality].half ? 1 : 0;
    for (const t of Object.values(r.sheet ?? {})) gl.deleteTexture(t);
    const up = (img, premultiplied) => {
      const levels = 4, t = texture(gl, { format: gl.RGBA8, w: img.width, h: img.height, levels });
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, premultiplied ? skip : 0); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 2);
      return t;
    };
    r.sheet = { horde: up(horde.color, true), hordeN: up(horde.normal), world: up(world.color, true), worldN: up(world.normal) };
  }

  #build() {
    const { gl } = this, o = this.#o;
    const r = this.#res = { layers: new Map(), empty: gl.createVertexArray(), fresh: true, bloom: [], range: {} };
    r.float = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); r.packed = !!gl.getExtension('EXT_color_buffer_float');
    r.p = {
      detail: program(gl, S.FULL_VS, S.DETAIL_FS), ground: program(gl, S.GROUND_VS, S.GROUND_FS), stamp: program(gl, S.DECAL_VS, S.DECAL_FS), dry: program(gl, S.FULL_VS, S.DRY_FS), puddle: program(gl, S.PUDDLE_VS, S.PUDDLE_FS), area: program(gl, S.PUDDLE_VS, S.AREA_FS),
      sprite: program(gl, S.SPRITE_VS, S.SPRITE_FS), shadow: program(gl, S.SHADOW_VS, S.SHADOW_FS), aura: program(gl, S.AURA_VS, S.AURA_FS), fx: program(gl, S.FX_VS, S.FX_FS), glyph: program(gl, S.GLYPH_VS, S.GLYPH_FS), field: program(gl, fieldVS(S.HEAD, S.CAMERA, S.LIT), fieldFS(S.HEAD)), light: program(gl, S.LIGHT_VS, S.LIGHT_FS),
      particle: program(gl, S.PARTICLE_VS, S.PARTICLE_FS), flash: program(gl, S.FLASH_VS, S.FLASH_FS), sign: program(gl, S.SIGN_VS, S.SIGN_FS), bolt: program(gl, S.BOLT_VS, S.BOLT_FS), risk: program(gl, S.PUDDLE_VS, S.RISK_FS), danger: program(gl, S.FULL_VS, S.DANGER_FS), breath: program(gl, S.BREATH_VS, S.BREATH_FS),
      down: program(gl, S.FULL_VS, S.DOWN_FS), up: program(gl, S.FULL_VS, S.UP_FS), finish: program(gl, S.FULL_VS, S.FINISH_FS),
    };
    for (const p of Object.values(r.p)) finish(gl, p);

    // ruído do chão, da fumaça e do fogo
    gl.disable(gl.BLEND); gl.bindVertexArray(r.empty);
    const size = 1024, noise = target(gl, gl.RGBA8, size, size); gl.deleteTexture(noise.tex);
    r.detail = texture(gl, { format: gl.RGBA8, w: size, h: size, wrap: gl.REPEAT, levels: 11 });
    gl.bindFramebuffer(gl.FRAMEBUFFER, noise.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.detail, 0);
    gl.viewport(0, 0, size, size); gl.useProgram(r.p.detail.id); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(noise.fbo); gl.bindTexture(gl.TEXTURE_2D, r.detail); gl.generateMipmap(gl.TEXTURE_2D);

    // materiais e tinta do mapa
    const picture = canvas => {
      if (!canvas) { const t = texture(gl, { format: gl.RGBA8, w: 1, h: 1 }); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return t; }
      const t = texture(gl, { format: gl.RGBA8, w: canvas.width, h: canvas.height, levels: 3 }); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); return t;
    };
    r.land = picture(this.#scene?.land); r.paint = picture(this.#scene?.paint);
    r.cells = texture(gl, { format: gl.RGBA32F, w: 1024, h: this.#cells.rows, filter: gl.NEAREST });
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, this.#cells.rows, gl.RGBA, gl.FLOAT, this.#cells.data);
    this.#sheets();

    // marcas permanentes do mapa inteiro: dois canais, 8 MB num mapa de 4000 x 4000 a 0,5
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE), k = Math.min(o.decalScale, max / o.world.w, max / o.world.h);
    r.decal = target(gl, gl.RG8, o.world.w * k, o.world.h * k);
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.decal.fbo); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    r.horde = new Batch(gl, [4, 4, 4], 4096); r.sprites = new Batch(gl, [4, 4, 4], 6000); r.lights = new Batch(gl, [4, 4], 1500); r.auras = new Batch(gl, [4, 1], AURAS); r.glyphs = new Batch(gl, [4, 4, 2], 1600); r.alerts = new Batch(gl, [4, 4, 2], 300); r.low = new Batch(gl, [4, 4, 4], 256); r.over = new Batch(gl, [4, 4, 4], 1000);
    this.#sparks();
    this.#constants();
  }

  /// Uniforms que não mudam de um quadro para o outro.
  #constants() {
    const { gl } = this, r = this.#res, o = this.#o, p = r.p;
    // o número que a simulação guarda vira nome, e o nome acha a linha da tabela
    r.names = { picks: o.pickKinds, throws: o.throwKinds, barrels: o.barrelKinds, puddles: o.puddleKinds };
    const particles = this.#indices(o.particleKinds, ['blood', 'fire', 'smoke', 'spark', 'ice', 'steam'], 'Tipo de partícula'), puddles = this.#indices(o.puddleKinds, PUDDLES, 'Tipo de poça');
    // cada textura mora sempre na mesma unidade
    const units = { uLight: 0, uDetail: 1, uDecal: 2, uLand: 3, uPaint: 4, uCells: 5, uHorde: 6, uHordeN: 7, uWorldTex: 8, uWorldN: 9, uTex: 0, uScene: 0, uBloom: 1, uWaves: 2 };
    for (const { id, u } of Object.values(p)) { gl.useProgram(id); for (const n in units) if (u[n]) gl.uniform1i(u[n], units[n]); }
    const set = (q, fn) => { gl.useProgram(q.id); fn(q.u); }, world = u => gl.uniform2f(u.uWorld, o.world.w, o.world.h);
    set(p.ground, world); set(p.stamp, u => { world(u); gl.uniform1iv(u.uKindMap, particles); }); set(p.particle, u => gl.uniform1iv(u.uKindMap, particles));
    for (const q of [p.puddle, p.area, p.risk]) set(q, u => gl.uniform1iv(u.uKindMap, puddles));
    set(p.puddle, u => gl.uniform3fv(u.uLine, byte(this.#colorblind ? '#d8d8e8' : '#8a73d8')));
    set(p.bolt, u => gl.uniform1f(u.uLife, o.boltLife)); set(p.flash, u => { gl.uniform1f(u.uLife, o.flashLife); gl.uniform1f(u.uCone, o.flameAngle); });
    const looks = LOOKS.map(n => ({ ...LOOK_STYLE[n], ...(this.#colorblind && COLORBLIND[n]) }));
    set(p.sprite, u => {
      const { horde, world: w } = o.art;
      gl.uniform4f(u.uSheets, horde.w, horde.h, w.w, w.h); gl.uniform1f(u.uWorldFrom, this.#cells.from);
      gl.uniform4fv(u.uTintOf, looks.flatMap(l => [...rgb(l.fill), l.mix])); gl.uniform4fv(u.uLineOf, looks.flatMap(l => [...byte(l.line), l.width])); gl.uniform2fv(u.uGlowOf, looks.flatMap(l => [l.glow, l.shine]));
    });
    set(p.aura, u => gl.uniform3fv(u.uFuse, FUSE_GLOW.flatMap(rgb)));
  }
}
