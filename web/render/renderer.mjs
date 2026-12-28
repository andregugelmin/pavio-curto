// Desenho do mundo em WebGL2. A página chama `draw(frame)` uma vez por quadro; texto e interface
// ficam em HTML por cima. Nenhum laço em JavaScript passa por zumbi ou partícula: cada seção dos
// buffers da simulação vai inteira para a placa e os shaders leem os campos.
// API completa e exemplo de ligação em `notas/desenho-notas.md`.

import * as S from './shaders.mjs';

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

/// Aparência de cada tipo de inimigo. `turns`: gira para olhar o alvo.
/// Todos em verde ou cinza apagados: cor forte é só de estado, explosão e projétil.
export const KINDS = {
  walker:  { shape: 0, radius: 8, color: '#6f9a4a', light: '#9dbb7c', turns: true },
  runner:  { shape: 1, radius: 7, color: '#97a552', light: '#c2cb8a', turns: true },
  bloated: { shape: 2, radius: 12, color: '#7d9468', light: '#b9c99c', turns: false },
  spitter: { shape: 3, radius: 9, color: '#4f8a6c', light: '#bfe08a', turns: true },
  fat:     { shape: 4, radius: 17, color: '#5c7a46', light: '#8fa878', turns: true },
  howler:  { shape: 5, radius: 11, color: '#7c9a86', light: '#dfe8d6', turns: true },
  armored: { shape: 6, radius: 12, color: '#66746a', light: '#a9b4ab', turns: true },
  cleaner: { shape: 7, radius: 11, color: '#6b9490', light: '#d5e2dc', turns: true },
  digger:  { shape: 8, radius: 11, color: '#83805a', light: '#b8b48a', turns: true },
  nest:    { shape: 9, radius: 26, color: '#566b3c', light: '#c8d8a0', turns: false },
  elite:   { shape: 10, radius: 20, color: '#5f8a45', light: '#b5cf94', turns: true, elite: true },
  boss:    { shape: 11, radius: 46, color: '#4d6640', light: '#d9dcc4', turns: true, elite: true },
};

/// Aparência de cada estado: miolo, contorno (largura em raios), detalhe e as duas cores da marca.
/// `mix` é quanto a cor do estado cobre a do tipo. A ordem é a dos shaders.
const LOOKS = ['none', 'oil', 'fire', 'ice', 'shock', 'fury', 'fuse', 'tar', 'stun', 'fuseIce', 'fusePlasma', 'fuseShort'];
const LOOK_STYLE = {
  none:  { fill: '#000000', mix: 0, line: '#000000', width: 0.14, detail: '#000000', a: '#000000', b: '#000000' },
  oil:   { fill: '#07070b', mix: 1, line: '#c9b8ff', width: 0.2, detail: '#5a4f85', a: '#ffffff', b: '#000000' },
  fire:  { fill: '#d9480f', mix: 1, line: '#6b1a02', width: 0.12, detail: '#6b1a02', a: '#ffe066', b: '#ff8a1f' },
  ice:   { fill: '#3fb4dc', mix: 0.85, line: '#125a78', width: 0.12, detail: '#125a78', a: '#f2fdff', b: '#8fe6ff' },
  shock: { fill: '#f2cf1d', mix: 1, line: '#5c4a00', width: 0.14, detail: '#3a2f00', a: '#ffffff', b: '#fff04d' },
  fury:  { fill: '#a03338', mix: 0.92, line: '#4a0f14', width: 0.14, detail: '#4a0f14', a: '#ffe14d', b: '#ff5a4a' },
  tar:   { fill: '#0d1318', mix: 1, line: '#6fd0e6', width: 0.2, detail: '#2f5a68', a: '#c9b8ff', b: '#8fe6ff' },
  stun:  { fill: '#8d7a2a', mix: 0.9, line: '#2e2600', width: 0.14, detail: '#2e2600', a: '#ffee70', b: '#ffee70' },
  // o pavio aceso é sempre claro; a cor da estrela diz a reação que vem
  fuse:  { fill: '#fff3c0', mix: 1, line: '#ff7a00', width: 0.22, detail: '#ff9a1f', a: '#ffffff', b: '#ff9a1f' },
  fuseIce:    { fill: '#e8fbff', mix: 1, line: '#2aa7d6', width: 0.22, detail: '#5cc8ea', a: '#ffffff', b: '#7fe0ff' },
  fusePlasma: { fill: '#ffe6fa', mix: 1, line: '#d62ab0', width: 0.22, detail: '#ff5cdc', a: '#ffffff', b: '#ff5cdc' },
  fuseShort:  { fill: '#fffbd0', mix: 1, line: '#b89a00', width: 0.22, detail: '#ffe83d', a: '#ffffff', b: '#ffe83d' },
};

/// Campos que cada seção pode ter e o atributo do shader que os recebe: [posição, valor se faltar].
/// `x` e `y` são obrigatórios; o resto pode faltar no buffer.
const FIELDS = {
  zombies: { x: [0, 0], y: [1, 0], kind: [2, 0], state: [3, 0], stateTime: [4, 99], age: [5, 0], fuse: [6, 0], phase: [7, -1], radius: [8, 0], elite: [9, 0], buried: [10, 0] },
  puddles: { x: [0, 0], y: [1, 0], time: [4, 99], radius: [5, 100], kind: [6, 0] },
  orbs: { x: [0, 0], y: [1, 0], pull: [2, 0], value: [4, 1] },
  picks: { x: [0, 0], y: [1, 0], kind: [4, 0] },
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
  throws: { x: [0, 0], y: [1, 0], vx: [2, 0], vy: [3, 0], kind: [5, 0] },
  particles: { x: [0, 0], y: [1, 0], vx: [2, 0], vy: [3, 0], life: [4, 1], lifeMax: [5, 1], kind: [6, 0] },
  flashes: { x: [0, 0], y: [1, 0], age: [4, 0], radius: [5, 60], kind: [6, 0] },
  // como os clarões, mas montados pela página a partir dos eventos; não marcam o chão
  effects: { x: [0, 0], y: [1, 0], angle: [2, 0], age: [4, 0], radius: [5, 60], kind: [6, 0] },
};
// itens únicos (jogador, drone, isca): montados aqui, seis números
const SINGLE = { stride: 6, fields: { x: 0, y: 1, vx: 2, vy: 3, a: 4, b: 5 } };
const SINGLE_FIELDS = { x: [0, 0], y: [1, 0], vx: [2, 0], vy: [3, 0], a: [4, 0], b: [5, 0] };

const DEFAULTS = {
  world: { w: 4000, h: 4000 },
  /// Aparência na ordem dos valores do campo `kind`: nome em KINDS ou { ...KINDS.x, radius: 30 }.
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
  grid: 100,
  /// Passo fixo da simulação, em segundos; só importa para quem informa `steps` e `alpha`.
  step: 1 / 60,
};
// atributos do zumbi no envio anterior
const WAS = { x: 11, y: 12, phase: 13 };

export class RenderError extends Error {
  constructor(code, message) { super(message); this.name = 'RenderError'; this.code = code; }
}

/// Cria o desenhista. Lança `RenderError` com uma mensagem pronta para mostrar ao jogador:
/// code 'sem-webgl2' quando o navegador não tem WebGL2 (o canvas ainda serve para 2D),
/// 'configuracao' quando a descrição dos buffers está errada, 'shader' quando a placa recusa um shader.
export function createRenderer(canvas, options) { return new Renderer(canvas, options); }

class Renderer {
  #o; #layout = {}; #res = null; #lost = false; #target = [0, 0]; #lastSteps = 1;
  #single = new Float32Array(6);
  #singleSection = { data: this.#single, offset: 0, count: 1 };

  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.#o = { ...DEFAULTS, ...options };
    this.setLayout(options.layout ?? {});
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new RenderError('sem-webgl2', 'Este navegador não oferece WebGL2, que o jogo usa para desenhar a horda. Atualize o navegador ou ative a aceleração por hardware nas configurações dele.');
    this.gl = gl;
    this.#build();
    // a placa pode reiniciar no meio do jogo: tudo volta sozinho, menos as marcas no chão
    canvas.addEventListener('webglcontextlost', this.#onLost);
    canvas.addEventListener('webglcontextrestored', this.#onRestored);
  }

  #onLost = ev => { ev.preventDefault(); this.#lost = true; };
  #onRestored = () => { this.#build(); this.#lost = false; };

  /// Verdadeiro enquanto a placa está reiniciando; `draw` não faz nada nesse tempo.
  get lost() { return this.#lost; }

  /// Diz como ler cada seção: { zombies: { stride: 16, fields: { x: 0, y: 1, kind: 5, ... } }, ... }.
  /// Pode ser chamado de novo se o formato mudar.
  setLayout(layout) {
    for (const [name, { stride, fields }] of Object.entries(layout)) {
      const known = FIELDS[name];
      const fail = why => { throw new RenderError('configuracao', `Formato da seção "${name}": ${why}.`); };
      if (!known) fail('seção desconhecida');
      if (!(stride >= 2 && stride <= 63)) fail('o passo precisa ter de 2 a 63 campos');
      if (fields.x === undefined || fields.y === undefined) fail('faltam x e y');
      for (const [f, at] of Object.entries(fields)) {
        if (!known[f]) fail(`campo desconhecido "${f}"`);
        if (!(Number.isInteger(at) && at >= 0 && at < stride)) fail(`o campo "${f}" está fora do passo`);
      }
      this.#layout[name] = { stride, fields };
      this.#res?.layers.delete(name);
    }
  }

  /// Tamanho do desenho em pixels da tela (já multiplicado por devicePixelRatio).
  resize(width, height) {
    width = Math.max(1, Math.round(width)); height = Math.max(1, Math.round(height));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }

  /// Ponto do mapa sob um pixel do desenho, sem o tremor (para a mira não tremer junto).
  toWorld(px, py, camera) {
    return { x: camera.x + (px - this.canvas.width / 2) / camera.zoom, y: camera.y + (py - this.canvas.height / 2) / camera.zoom };
  }

  /// Esquece a partida anterior: marcas no chão e posições para interpolar. Chame ao recomeçar.
  reset() {
    const { gl } = this, r = this.#res;
    if (this.#lost) return;
    r.fresh = true;
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.decalFbo);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /// Só marca o chão com o que aconteceu neste passo, sem desenhar. Para quem anda vários passos por desenho.
  stamp(frame) {
    if (this.#lost) return;
    this.#upload('particles', frame.particles); this.#upload('flashes', frame.flashes);
    // o desenho seguinte pode vir sem passo novo
    this.gl.enable(this.gl.BLEND);
    this.#stamp(frame, this.#o.step);
  }

  /// Desenha um quadro. Ver o formato de `frame` nas notas.
  draw(frame) {
    if (this.#lost) return;
    const { gl, canvas } = this, r = this.#res, o = this.#o;
    const { camera, player, dt = 0 } = frame;
    const time = (frame.time ?? 0) % 3600;
    const flashes = frame.flashes?.count ?? 0;
    const dim = Math.max(0.3, Math.min(1, 12 / (flashes || 1)));

    // sem passo novo a simulação não mudou: a placa já tem tudo
    const steps = frame.steps ?? 1, alpha = frame.steps === undefined ? 1 : Math.min(1, frame.alpha ?? 1);
    if (steps > 0 || r.fresh) {
      for (const name in FIELDS) if (name !== 'zombies') this.#upload(name, frame[name]);
      this.#uploadHorde(frame.zombies);
      this.#lastSteps = Math.max(1, steps); r.fresh = false;
    }
    // o envio anterior pode estar a mais de um passo de distância
    const blend = Math.max(0, 1 - (1 - alpha) / this.#lastSteps), back = (1 - alpha) * o.step;
    const target = frame.target ?? player;
    if (target) { this.#target[0] = target.x; this.#target[1] = target.y; }

    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    if (dt > 0) this.#stamp(frame, dt);

    const calm = frame.calm ? 1 : 0, shake = calm ? 0 : camera.shake ?? 0;
    const cx = camera.x + shake * 0.5 * Math.sin(time * 91 + 1.3) * Math.cos(time * 37);
    const cy = camera.y + shake * 0.5 * Math.sin(time * 83) * Math.cos(time * 43 + 0.7);
    const z = camera.zoom;
    const view = p => {
      gl.useProgram(p.id);
      gl.uniform2f(p.u.uCam, cx, cy);
      gl.uniform2f(p.u.uScale, 2 * z / canvas.width, -2 * z / canvas.height);
      gl.uniform1f(p.u.uZoom, z);
      gl.uniform1f(p.u.uTime, time);
      gl.uniform1f(p.u.uBack, back);
      gl.uniform1f(p.u.uCalm, calm);
    };
    gl.viewport(0, 0, canvas.width, canvas.height);

    // chão, com as marcas
    gl.disable(gl.BLEND);
    view(r.ground);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, r.decal);
    gl.bindVertexArray(r.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const areas = (from, to, name = 'puddles') => {
      view(r.area);
      gl.uniform1i(r.area.u.uFrom, from); gl.uniform1i(r.area.u.uTo, to);
      this.#run(name, frame[name]);
    };
    if (frame.puddles?.count) {
      view(r.puddle);
      gl.uniform1i(r.puddle.u.uFrom, 0); gl.uniform1i(r.puddle.u.uTo, 0);
      gl.uniform1f(r.puddle.u.uGrow, 2.5); this.#run('puddles', frame.puddles);
      gl.uniform1f(r.puddle.u.uGrow, 0); this.#run('puddles', frame.puddles);
      // o fogo por cima do óleo que ele queima
      areas(1, 3);
    }

    view(r.thing);
    gl.uniform2f(r.thing.u.uTarget, this.#target[0], this.#target[1]);
    const things = name => {
      if (!frame[name]?.count) return;
      gl.uniform1i(r.thing.u.uLayer, S.LAYER[name]);
      const map = r.kindMaps[name];
      if (map) gl.uniform1iv(r.thing.u.uKindMap, map);
      this.#run(name, frame[name]);
    };
    things('charges');
    if (frame.bait) this.#one('bait', frame.bait.x, frame.bait.y, 0, 0, frame.bait.radius, frame.bait.left ?? 1);
    things('orbs'); things('mines'); things('barrels');

    if (frame.zombies?.count) {
      view(r.zombie);
      gl.uniform1f(r.zombie.u.uMix, blend);
      gl.uniform2f(r.zombie.u.uTarget, this.#target[0], this.#target[1]);
      gl.uniform1f(r.zombie.u.uFury, frame.furyAge ?? o.furyAge);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, r.bodies);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, r.marks);
      // a horda comum primeiro; quem tem estado por cima, para o óleo nunca ficar escondido
      gl.uniform1i(r.zombie.u.uPass, 0); this.#run('zombies', frame.zombies);
      gl.uniform1i(r.zombie.u.uPass, 1); this.#run('zombies', frame.zombies);
    }

    if (frame.puddles?.count) areas(4, 4);
    if (frame.clouds?.count) areas(4, 4, 'clouds');
    gl.useProgram(r.thing.id);
    // kit, tambor e baú por cima da horda: quem precisa deles tem de achar
    things('picks'); things('spits'); things('bombs'); things('targets'); things('shards'); things('missiles'); things('throws');
    if (player && player.visible !== false) this.#one('player', player.x, player.y, Math.cos(player.angle ?? 0), Math.sin(player.angle ?? 0), player.hurt ? 1 : 0, player.oiled ? 1 : 0);
    if (frame.drone) this.#one('drone', frame.drone.x, frame.drone.y, 0, 0, 0, 0);

    if (frame.particles?.count) {
      view(r.particle);
      gl.uniform1f(r.particle.u.uDim, Math.max(0.5, dim));
      this.#run('particles', frame.particles);
    }
    if (flashes) {
      view(r.flash);
      gl.uniform1f(r.flash.u.uDim, dim);
      this.#run('flashes', frame.flashes);
    }
    if (frame.effects?.count) {
      view(r.flash);
      gl.uniform1f(r.flash.u.uDim, Math.max(0.15, Math.min(1, 30 / frame.effects.count)));
      this.#run('effects', frame.effects);
    }
    if (frame.bolts?.count) { view(r.bolt); this.#run('bolts', frame.bolts); }
    gl.bindVertexArray(null);
  }

  /// Solta tudo o que está na placa.
  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.#onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.#onRestored);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.#lost = true;
  }

  // ---- por dentro ----

  /// Marca o chão com o sangue que está para sumir e com as explosões que acabaram de nascer.
  #stamp(frame, dt) {
    const { gl } = this, r = this.#res;
    if (!frame.particles?.count && !frame.flashes?.count) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.decalFbo);
    gl.viewport(0, 0, r.decalW, r.decalH);
    // soma que satura em 1
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    gl.useProgram(r.stamp.id);
    gl.uniform1f(r.stamp.u.uWindow, dt * 1.01);
    if (frame.particles?.count) { gl.uniform1i(r.stamp.u.uLayer, 0); this.#run('particles', frame.particles); }
    if (frame.flashes?.count) { gl.uniform1i(r.stamp.u.uLayer, 1); this.#run('flashes', frame.flashes); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  #upload(name, section) {
    if (!section?.count) return;
    const { gl } = this, layer = this.#layer(name);
    gl.bindBuffer(gl.ARRAY_BUFFER, layer.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, section.data, gl.STREAM_DRAW, section.offset ?? 0, section.count * layer.stride);
  }

  /// A horda alterna entre dois buffers: o envio anterior fica na placa e serve para interpolar.
  #uploadHorde(section) {
    if (!section?.count) return;
    const { gl } = this, layer = this.#layer('zombies'), need = section.count * layer.stride;
    layer.now ^= 1;
    if (need > layer.size || this.#res.fresh) {
      // cresceu ou é outra partida: o anterior fica zerado e este quadro sai sem interpolar
      layer.size = Math.max(layer.size, Math.ceil(need * 1.5));
      gl.bindBuffer(gl.ARRAY_BUFFER, layer.buffers[layer.now ^ 1]);
      gl.bufferData(gl.ARRAY_BUFFER, layer.size * 4, gl.STREAM_DRAW);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, layer.buffers[layer.now]);
    gl.bufferData(gl.ARRAY_BUFFER, layer.size * 4, gl.STREAM_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, section.data, section.offset ?? 0, need);
  }

  /// Buffer e atributos de uma seção, montados na primeira vez que ela aparece.
  #layer(name) {
    const { layers } = this.#res;
    if (layers.has(name)) return layers.get(name);
    const { gl } = this, layout = name === 'single' ? SINGLE : this.#layout[name];
    if (!layout) throw new RenderError('configuracao', `A seção "${name}" foi desenhada, mas o formato dela não foi informado em layout.`);
    const known = name === 'single' ? SINGLE_FIELDS : FIELDS[name];
    const horde = name === 'zombies', twice = horde ? [0, 1] : [0];
    const buffers = twice.map(() => gl.createBuffer()), vaos = twice.map(() => gl.createVertexArray());
    const layer = { buffers, vaos, now: 0, size: 0, buffer: buffers[0], stride: layout.stride, missing: [] };
    const read = (slot, at) => {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, 1, gl.FLOAT, false, layout.stride * 4, at * 4);
      gl.vertexAttribDivisor(slot, 1);
    };
    for (const [field, [slot, fallback]] of Object.entries(known)) if (layout.fields[field] === undefined) layer.missing.push(slot, fallback);
    if (horde && layout.fields.phase === undefined) for (const slot of Object.values(WAS)) layer.missing.push(slot, -2);
    for (const i of twice) {
      gl.bindVertexArray(vaos[i]); gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i]);
      for (const field in layout.fields) read(known[field][0], layout.fields[field]);
      if (!horde || layout.fields.phase === undefined) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i ^ 1]);
      for (const field in WAS) read(WAS[field], layout.fields[field]);
    }
    gl.bindVertexArray(null);
    layers.set(name, layer);
    return layer;
  }

  #run(name, section) {
    const { gl } = this, layer = this.#layer(name);
    gl.bindVertexArray(layer.vaos[layer.now]);
    // campo que o buffer não tem vira um valor constante
    for (let i = 0; i < layer.missing.length; i += 2) gl.vertexAttrib1f(layer.missing[i], layer.missing[i + 1]);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, section.count);
  }

  #one(name, x, y, vx, vy, a, b) {
    const s = this.#single;
    s[0] = x; s[1] = y; s[2] = vx; s[3] = vy; s[4] = a; s[5] = b;
    this.#upload('single', this.#singleSection);
    this.gl.uniform1i(this.#res.thing.u.uLayer, S.LAYER[name]);
    this.#run('single', this.#singleSection);
  }

  #program(vs, fs) {
    const { gl } = this, id = gl.createProgram();
    const shaders = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s);
      return s;
    });
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) {
      const log = shaders.map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(id);
      throw new RenderError('shader', `A placa de vídeo recusou um shader do jogo. ${log}`);
    }
    for (const s of shaders) gl.deleteShader(s);
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const name = gl.getActiveUniform(id, i).name.replace('[0]', '');
      u[name] = gl.getUniformLocation(id, name);
    }
    return { id, u };
  }

  /// Assa um desenho por camada numa textura em lista, com versões menores para o zoom afastado.
  #bake(fs, count) {
    const { gl } = this, size = 256, levels = 9;
    const p = this.#program(S.FULL_VS, fs), tex = gl.createTexture(), fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, size, size, count);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.useProgram(p.id); gl.uniform1f(p.u.uTexel, 2 * S.TILE / size);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, i);
      gl.uniform1i(p.u.uShape, i);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fbo); gl.deleteProgram(p.id);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    return tex;
  }

  #build() {
    const { gl } = this, o = this.#o;
    gl.disable(gl.BLEND);
    const r = this.#res = { layers: new Map(), empty: gl.createVertexArray(), fresh: true };
    gl.bindVertexArray(r.empty);
    r.bodies = this.#bake(S.BODY_FS, 12);
    r.marks = this.#bake(S.MARK_FS, LOOKS.length);

    r.ground = this.#program(S.GROUND_VS, S.GROUND_FS);
    r.puddle = this.#program(S.PUDDLE_VS, S.PUDDLE_FS);
    r.area = this.#program(S.PUDDLE_VS, S.AREA_FS);
    r.bolt = this.#program(S.BOLT_VS, S.BOLT_FS);
    r.thing = this.#program(S.THING_VS, S.THING_FS);
    r.zombie = this.#program(S.ZOMBIE_VS, S.ZOMBIE_FS);
    r.particle = this.#program(S.PARTICLE_VS, S.PARTICLE_FS);
    r.flash = this.#program(S.FLASH_VS, S.FLASH_FS);
    r.stamp = this.#program(S.DECAL_VS, S.DECAL_FS);

    // marcas permanentes do mapa inteiro: dois canais, 8 MB num mapa de 4000 x 4000 a 0,5
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const k = Math.min(o.decalScale, max / o.world.w, max / o.world.h);
    r.decalW = Math.round(o.world.w * k); r.decalH = Math.round(o.world.h * k);
    r.decal = gl.createTexture(); r.decalFbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, r.decal);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, r.decalW, r.decalH);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.decalFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.decal, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this.#constants();
  }

  /// Uniforms que não mudam de um quadro para o outro.
  #constants() {
    const { gl } = this, r = this.#res, o = this.#o;
    const index = (names, all, what) => {
      const m = new Int32Array(32);
      names.forEach((n, i) => {
        m[i] = all.indexOf(n);
        if (m[i] < 0 || i > 31) throw new RenderError('configuracao', `${what} desconhecido ou além de 32: "${n}".`);
      });
      return m;
    };
    r.kindMaps = {
      picks: index(o.pickKinds, ['kit', 'magnet', 'drum', 'chest'], 'Item'),
      throws: index(o.throwKinds, ['can', 'barrel', 'cryo', 'cocktail', 'charge', 'shell'], 'Arremesso'),
      barrels: index(o.barrelKinds, ['barrel', 'charge'], 'Barril'),
    };
    const particleMap = index(o.particleKinds, ['blood', 'fire', 'smoke', 'spark', 'ice', 'steam'], 'Tipo de partícula');
    const puddleMap = index(o.puddleKinds, ['oil', 'fire', 'ice', 'goo', 'steam'], 'Tipo de poça');
    if (o.kinds.length > 16) throw new RenderError('configuracao', 'O módulo aceita até 16 tipos de inimigo.');

    let p = r.ground;
    gl.useProgram(p.id);
    gl.uniform2f(p.u.uWorld, o.world.w, o.world.h); gl.uniform1f(p.u.uGrid, o.grid);
    gl.uniform3fv(p.u.uGround, rgb('#22271c')); gl.uniform3fv(p.u.uOutside, rgb('#0b0d0a')); gl.uniform3fv(p.u.uBorder, rgb('#6b705c'));

    p = r.area; gl.useProgram(p.id); gl.uniform1iv(p.u.uKindMap, puddleMap);
    p = r.bolt; gl.useProgram(p.id); gl.uniform1f(p.u.uLife, o.boltLife);
    p = r.puddle; gl.useProgram(p.id); gl.uniform1iv(p.u.uKindMap, puddleMap);
    gl.uniform3fv(p.u.uFill, rgb('#0a0a10')); gl.uniform3fv(p.u.uLine, rgb('#6f5fa8'));

    p = r.particle; gl.useProgram(p.id); gl.uniform1iv(p.u.uKindMap, particleMap);
    p = r.flash; gl.useProgram(p.id); gl.uniform1f(p.u.uLife, o.flashLife); gl.uniform1f(p.u.uCone, o.flameAngle);
    p = r.stamp; gl.useProgram(p.id); gl.uniform1iv(p.u.uKindMap, particleMap); gl.uniform2f(p.u.uWorld, o.world.w, o.world.h);

    const kinds = o.kinds.map(k => {
      const style = typeof k === 'string' ? KINDS[k] : k;
      if (!style) throw new RenderError('configuracao', `Tipo de inimigo desconhecido: "${k}".`);
      return style;
    });
    const looks = LOOKS.map(n => LOOK_STYLE[n]);
    p = r.zombie; gl.useProgram(p.id);
    gl.uniform1f(p.u.uEliteSize, o.eliteSize);
    gl.uniform1i(p.u.uBody, 0); gl.uniform1i(p.u.uMarks, 1);
    gl.uniform4fv(p.u.uKind, kinds.flatMap(k => [k.shape, k.radius, k.turns ? 1 : 0, k.elite ? 1 : 0]));
    gl.uniform3fv(p.u.uKindFill, kinds.flatMap(k => rgb(k.color)));
    gl.uniform3fv(p.u.uKindLight, kinds.flatMap(k => rgb(k.light)));
    gl.uniform1iv(p.u.uLook, index(o.states, LOOKS, 'Estado'));
    gl.uniform4fv(p.u.uFill, looks.flatMap(l => [...rgb(l.fill), l.mix]));
    gl.uniform4fv(p.u.uLine, looks.flatMap(l => [...rgb(l.line), l.width]));
    gl.uniform3fv(p.u.uDetail, looks.flatMap(l => rgb(l.detail)));
    gl.uniform3fv(p.u.uMarkA, looks.flatMap(l => rgb(l.a)));
    gl.uniform3fv(p.u.uMarkB, looks.flatMap(l => rgb(l.b)));
    gl.uniform3fv(p.u.uFuryLine, rgb('#ff5a4a')); gl.uniform3fv(p.u.uGold, rgb('#f0c040'));
  }
}
