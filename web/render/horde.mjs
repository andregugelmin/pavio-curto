// Da horda da simulação para a lista de sprites: quem está à vista, em que quadro, na ordem de cima para baixo.
// É o único laço em JavaScript por zumbi. Também percebe quem levou golpe e quem morreu, que a simulação não diz.

/// Aparência de cada tipo. `looks` são as figuras de tools/ (uma é sorteada por zumbi); `rate`, passos por segundo;
/// `shadow`, raio da sombra. `radius` é o do corpo na simulação, para quem só quer enquadrar.
export const KINDS = {
  walker: { looks: ['walkerA', 'walkerB', 'walkerC'], radius: 8, rate: 1.05, shadow: 8.5 },
  runner: { looks: ['runnerA', 'runnerB'], radius: 7, rate: 2.1, shadow: 8 },
  bloated: { looks: ['bloated'], radius: 12, rate: 0.9, shadow: 12.5 },
  spitter: { looks: ['spitter'], radius: 9, rate: 1, shadow: 9 },
  fat: { looks: ['fat'], radius: 17, rate: 0.75, shadow: 17 },
  howler: { looks: ['howler'], radius: 11, rate: 0.9, shadow: 8.5 },
  armored: { looks: ['armored'], radius: 12, rate: 0.9, shadow: 11.5 },
  cleaner: { looks: ['cleaner'], radius: 11, rate: 1, shadow: 10 },
  digger: { looks: ['digger'], radius: 11, rate: 1.3, shadow: 11 },
  nest: { looks: ['nest'], radius: 26, rate: 0.6, shadow: 30, still: true },
  butcher: { looks: ['butcher'], radius: 35, rate: 0.85, shadow: 30, boss: true },
  hive: { looks: ['hive'], radius: 46, rate: 0.7, shadow: 46, boss: true },
  colossus: { looks: ['colossus'], radius: 53, rate: 0.55, shadow: 44, boss: true },
  hiveling: { looks: ['hive'], radius: 28, rate: 1.1, shadow: 28, size: 0.62, boss: true },
};
/// Número de cada estado para o shader; os que começam por `fuse` são pavio aceso.
export const LOOKS = ['none', 'oil', 'fire', 'ice', 'shock', 'fury', 'fuse', 'tar', 'stun', 'fuseIce', 'fusePlasma', 'fuseShort', 'char', 'hero', 'oilFury'];
const OIL = 1, FURY = 5, OIL_FURY = 14, FUSE = 6, ICE = 3, STUN = 8, TAR = 7;

const NEAR = 0.41421, FAR = 2.41421, ROWS = 1024, MARGIN = 150;
/// Números por sprite: x, y, altura, tamanho; quadro, giro, estado, fase; golpe, elite, opacidade, cor da roupa.
export const SPRITE = [4, 4, 4];
const S = 12;

/// Parte fracionária. O resto da divisão (%) em números quebrados custa dezenas de vezes mais.
const part = v => v - Math.floor(v);

/// Direção (0 de frente a 4 de costas) e se é espelhada. Sem arco tangente: isto roda por zumbi.
function facing(dx, dy) {
  const ax = dx < 0 ? -dx : dx, ay = dy < 0 ? -dy : dy;
  const d = ax < ay * NEAR ? 0 : ax < ay * FAR ? 1 : 2;
  return dy < 0 ? 4 - d : d;
}

export class HordeFeed {
  #at; #kinds; #states; #blocks; #o;
  // o envio anterior: posição, vida, sorteio e aparência de cada lugar do buffer
  #cap = 0; #n = 0; #x; #y; #hp; #phase; #kind; #hit; #look; #row; #index; #kx; #ky; #size; #state;
  #rows = new Int32Array(ROWS + 1); #found = new Set();
  /// Quem morreu desde o envio anterior: { x, y, kx, ky, kind, look, state, phase, size, dx, dy }.
  dead = [];

  constructor({ fields, stride }, kinds, states, blocks, options) {
    this.#at = { ...fields, stride }; this.#states = states; this.#blocks = blocks; this.#o = options;
    const first = (look, anim) => (blocks[`${look}/${anim}`] ?? blocks['walkerA/walk']);
    this.#kinds = kinds.map(k => { const def = typeof k === 'string' ? KINDS[k] : k; return { size: 1, ...def, blocks: def.looks.map(l => ({ walk: first(l, 'walk'), attack: first(l, 'attack'), die: first(l, 'die') })) }; });
  }
  reset() { this.#n = 0; this.dead.length = 0; }
  kindOf(i) { return this.#kinds[i]; }

  #grow(n) {
    const cap = Math.max(4096, n * 2), f = a => { const b = new Float32Array(cap); if (a) b.set(a.subarray(0, this.#n)); return b; };
    this.#x = f(this.#x); this.#y = f(this.#y); this.#hp = f(this.#hp); this.#phase = f(this.#phase); this.#kind = f(this.#kind); this.#hit = f(this.#hit); this.#look = f(this.#look); this.#kx = f(this.#kx); this.#ky = f(this.#ky); this.#size = f(this.#size); this.#state = f(this.#state);
    this.#row = new Int32Array(cap); this.#index = new Int32Array(cap); this.#cap = cap;
    this.#wasX = new Float32Array(cap); this.#wasY = new Float32Array(cap);
  }
  #wasX; #wasY;

  /// Lê o envio novo: guarda o anterior para interpolar e descobre mortos e feridos. `clock` em segundos de jogo.
  take(section, clock) {
    const n = section?.count ?? 0, { data, offset = 0 } = section ?? {}, a = this.#at, step = a.stride;
    if (n > this.#cap) this.#grow(n);
    const X = this.#x, Y = this.#y, P = this.#phase, HP = this.#hp, HIT = this.#hit, was = this.#n, gone = this.dead, found = this.#found, states = this.#states;
    const hasHp = a.hp !== undefined, moved = [];
    // sem o sorteio no buffer, vale a posição na lista
    const phase = a.phase === undefined ? (o, i) => part(i * 0.61803) : o => data[o + a.phase];
    gone.length = 0; found.clear();
    for (let i = 0; i < Math.max(n, was); i++) {
      const o = offset + i * step, p = i < n ? phase(o, i) : -1;
      if (i < was && i < n && P[i] === p) continue;
      if (i < was) moved.push(i);
      if (i < n) found.add(p);
    }
    for (const i of moved) if (!found.has(P[i])) {
      const k = this.#kinds[this.#kind[i]];
      gone.push({ x: X[i], y: Y[i], kx: this.#kx[i], ky: this.#ky[i], kind: this.#kind[i], look: this.#look[i], state: this.#state[i], phase: P[i], size: this.#size[i], shadow: k.shadow });
    }
    for (let i = 0; i < n; i++) {
      const o = offset + i * step, p = phase(o, i), x = data[o + a.x], y = data[o + a.y], same = i < was && P[i] === p, hp = hasHp ? data[o + a.hp] : 0;
      const dx = same ? x - X[i] : 0, dy = same ? y - Y[i] : 0, near = dx * dx + dy * dy < 6400;
      this.#wasX[i] = same && near ? X[i] : x; this.#wasY[i] = same && near ? Y[i] : y;
      if (!same) HIT[i] = -9; else if (hasHp && HP[i] - hp > 6) HIT[i] = clock;
      const elite = a.elite === undefined ? 0 : data[o + a.elite], kind = data[o + a.kind] | 0, def = this.#kinds[kind] ?? this.#kinds[0];
      X[i] = x; Y[i] = y; P[i] = p; HP[i] = hp; this.#kind[i] = kind;
      this.#look[i] = def.looks.length > 1 ? part(p * 7919) * def.looks.length | 0 : 0;
      this.#size[i] = def.size * (elite > 0 && !def.boss ? this.#o.eliteSize : 1) * (def.boss ? 1 : 0.93 + 0.16 * part(p * 131));
      if (a.kx !== undefined) { this.#kx[i] = data[o + a.kx]; this.#ky[i] = data[o + a.ky]; }
      const lit = a.fuse !== undefined && data[o + a.fuse] > 0, st = states[data[o + a.state] | 0] ?? 0;
      this.#state[i] = lit ? (st > STUN ? st : FUSE) : st > STUN ? 0 : st;
    }
    this.#n = n;
  }

  /// Monta em `batch` os sprites à vista, de cima para baixo. `glow(x, y, estado, fase, tamanho)` recebe quem tem algo em volta do corpo.
  build(batch, section, { mix, clock, camera, view, target, furyAge, windups, glow, mound }) {
    const n = this.#n, { data, offset = 0 } = section, a = this.#at, step = a.stride, rows = this.#rows, row = this.#row, index = this.#index;
    const x0 = camera.x - view.w / 2 - 70, x1 = camera.x + view.w / 2 + 70, y0 = camera.y - view.h / 2 - 30, y1 = camera.y + view.h / 2 + MARGIN, k = ROWS / (y1 - y0);
    const X = this.#x, Y = this.#y, WX = this.#wasX, WY = this.#wasY;
    rows.fill(0);
    let seen = 0;
    for (let i = 0; i < n; i++) {
      const x = WX[i] + (X[i] - WX[i]) * mix, y = WY[i] + (Y[i] - WY[i]) * mix, big = this.#size[i] > 1.4 || this.#kinds[this.#kind[i]].boss ? 130 : 0;
      if (x < x0 - big || x > x1 + big || y < y0 || y > y1 + big) continue;
      const r = Math.min(ROWS - 1, (y - y0) * k | 0);
      row[seen] = r; index[seen++] = i; rows[r + 1]++;
    }
    for (let r = 1; r <= ROWS; r++) rows[r] += rows[r - 1];
    batch.reserve(seen); batch.count = seen;
    const d = batch.data;
    for (let s = 0; s < seen; s++) {
      const i = index[s], o = offset + i * step, q = rows[row[s]]++ * S, p = this.#phase[i], def = this.#kinds[this.#kind[i]] ?? this.#kinds[0];
      const x = WX[i] + (X[i] - WX[i]) * mix, y = WY[i] + (Y[i] - WY[i]) * mix, tx = target.x - x, ty = target.y - y, dist = tx * tx + ty * ty;
      const age = a.age === undefined ? 0 : data[o + a.age], haste = a.haste === undefined ? 0 : data[o + a.haste], elite = a.elite === undefined ? 0 : data[o + a.elite];
      let look = this.#state[i], block = def.blocks[this.#look[i]].walk, frame, size = this.#size[i];
      if (age > furyAge) look = look === 0 ? FURY : look === OIL ? OIL_FURY : look;
      const buried = a.buried === undefined ? 0 : data[o + a.buried];
      if (!def.boss && buried > 0.5 && buried < 2.5) {
        // sob o chão: só a terra que se levanta
        look = 0; size = (buried > 1.5 ? 1.5 : 1) * (1 + 0.07 * Math.sin(clock * 30 + p * 9)); d[q + 4] = mound;
      } else {
        const still = look === ICE || look === STUN, t = still ? p * 8 : clock * def.rate * (haste > 0 ? 1.6 : look === FURY || look === OIL_FURY ? 1.3 : 1) + p * 8, reach = def.radius * size + 26;
        let raised = null;
        if (def.boss && windups) for (const w of windups) if (Math.abs(w.x - X[i]) < 6 && Math.abs(w.y - Y[i]) < 6) raised = w;
        if (raised) { block = def.blocks[0].attack; frame = raised.part > 0.92 ? 1 : 0; }
        else if (!still && !def.still && dist < reach * reach) { block = def.blocks[this.#look[i]].attack; frame = part(t * 1.9) * block[2] | 0; }
        else frame = part(t) * block[2] | 0;
        let dir = 0;
        if (block[1] > 1) dir = facing(tx, ty);
        const cell = block[0] + dir * block[2] + frame;
        d[q + 4] = tx < 0 && dir > 0 && dir < 4 ? -1 - cell : cell;
      }
      d[q] = x; d[q + 1] = y; d[q + 2] = 0; d[q + 3] = size;
      d[q + 5] = 0; d[q + 6] = look; d[q + 7] = p;
      // chefe leva golpe o tempo todo: com o clarão cheio ele viraria um vulto branco
      d[q + 8] = Math.max(0, 1 - (clock - this.#hit[i]) * 7) * (def.boss ? 0.25 : 1);
      // o anel no chão: no elite, 1 + modificador; no chefe, 7; no resto, nenhum
      d[q + 9] = def.boss ? 7 : elite > 0 ? 1 + elite : 0; d[q + 10] = 1; d[q + 11] = haste > 0 ? -1 - def.shadow : def.shadow;
      if (look > 1 && look !== FURY && look !== TAR && look !== OIL_FURY) glow(x, y, look, p, size * def.radius / 8);
    }
  }
}
