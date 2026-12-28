// O mínimo de WebGL2 que o desenhista repete: programas, texturas, alvos e listas de instâncias.

export class RenderError extends Error {
  constructor(code, message) { super(message); this.name = 'RenderError'; this.code = code; }
}

export function program(gl, vs, fs) {
  const id = gl.createProgram();
  const shaders = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s);
    return s;
  });
  gl.linkProgram(id);
  return { id, shaders, u: null };
}
/// Separado de `program` para a placa compilar todos ao mesmo tempo antes de alguém esperar por um.
export function finish(gl, p) {
  if (!gl.getProgramParameter(p.id, gl.LINK_STATUS) && !gl.isContextLost()) {
    const log = p.shaders.map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p.id);
    throw new RenderError('shader', `A placa de vídeo recusou um shader do jogo. ${log}`);
  }
  for (const s of p.shaders) gl.deleteShader(s);
  p.u = {};
  for (let i = 0, n = gl.getProgramParameter(p.id, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const name = gl.getActiveUniform(p.id, i).name.replace('[0]', '');
    p.u[name] = gl.getUniformLocation(p.id, name);
  }
}

export function texture(gl, { format, w, h, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, levels = 1 }) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, levels, format, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return t;
}
export function target(gl, format, w, h, filter = gl.LINEAR) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const tex = texture(gl, { format, w, h, filter }), fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fbo, w, h };
}
export function drop(gl, t) { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); } }

/// Lista de instâncias em Float32Array: `sizes` são os atributos, em ordem, cada um de 1 a 4 números.
export class Batch {
  constructor(gl, sizes, max) {
    this.gl = gl; this.sizes = sizes; this.stride = sizes.reduce((a, b) => a + b); this.count = 0;
    this.data = new Float32Array(max * this.stride); this.buffer = gl.createBuffer(); this.vao = gl.createVertexArray(); this.room = 0;
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    let at = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, this.stride * 4, at * 4); gl.vertexAttribDivisor(i, 1); at += n; });
    gl.bindVertexArray(null);
  }
  get max() { return this.data.length / this.stride; }
  /// Garante espaço para `n`; o conteúdo se perde.
  reserve(n) { if (n > this.max) this.data = new Float32Array(Math.ceil(n * 1.5) * this.stride); }
  // `arguments` e laço, e não lista com set: isto roda milhares de vezes por quadro
  add() { if (this.count >= this.max) return; const d = this.data; for (let i = 0, o = this.count++ * this.stride; i < arguments.length; i++) d[o + i] = arguments[i]; }
  upload() {
    const { gl } = this, need = this.count * this.stride;
    if (!need) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    if (need > this.room) this.room = this.data.length;
    gl.bufferData(gl.ARRAY_BUFFER, this.room * 4, gl.STREAM_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, need);
  }
  /// Desenha as instâncias de `from` até antes de `to`.
  draw(from = 0, to = this.count) {
    if (to <= from) return;
    const { gl } = this;
    gl.bindVertexArray(this.vao);
    if (from) { gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer); this.#shift(from); }
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
    if (from) this.#shift(0);
  }
  #shift(first) { let at = 0; this.sizes.forEach((n, i) => { this.gl.vertexAttribPointer(i, n, this.gl.FLOAT, false, this.stride * 4, (first * this.stride + at) * 4); at += n; }); }
}

/// Lista circular de coisas que nascem e se animam sozinhas na placa, pela hora do nascimento.
export class Ring extends Batch {
  #next = 0; #dirty = null;
  constructor(gl, sizes, max) {
    super(gl, sizes, max);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
  }
  add() {
    const i = this.#next, d = this.data;
    for (let k = 0, o = i * this.stride; k < arguments.length; k++) d[o + k] = arguments[k];
    this.#next = (i + 1) % this.max; this.count = Math.max(this.count, i + 1);
    if (!this.#dirty) this.#dirty = [i, i];
    else if (i === 0 && this.#dirty[1] === this.max - 1) this.#dirty = [0, this.max - 1];
    else { this.#dirty[0] = Math.min(this.#dirty[0], i); this.#dirty[1] = Math.max(this.#dirty[1], i); }
  }
  clear() { this.count = this.#next = 0; this.#dirty = null; }
  upload() {
    if (!this.#dirty) return;
    const { gl } = this, [a, b] = this.#dirty;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, a * this.stride * 4, this.data, a * this.stride, (b - a + 1) * this.stride);
    this.#dirty = null;
  }
}
