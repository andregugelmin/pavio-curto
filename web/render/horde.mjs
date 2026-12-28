// Da horda da simulação para a lista de sprites: quem está à vista, em que quadro, na ordem de cima para baixo.
// É o único laço em JavaScript por zumbi. Também percebe quem levou golpe e quem morreu, que a simulação não diz.

/// Aparência de cada tipo. `looks` são as figuras de tools/ (uma é sorteada por zumbi); `rate`, passos por segundo;
/// `shadow`, raio da sombra. `radius` é o do corpo na simulação, para quem só quer enquadrar.
/// `top`, `under` e `wide`: até onde a figura vai acima dos pés, abaixo deles e para os lados, medido nas folhas de arte; a mira usa.
export const KINDS = {
  walker: { looks: ['walkerA', 'walkerB', 'walkerC'], radius: 8, top: 33, under: 4, wide: 16, rate: 1.05, shadow: 8.5 },
  runner: { looks: ['runnerA', 'runnerB'], radius: 7, top: 27, under: 4, wide: 15, rate: 2.1, shadow: 8 },
  bloated: { looks: ['bloated'], radius: 12, top: 29, under: 5, wide: 18, rate: 0.9, shadow: 12.5 },
  spitter: { looks: ['spitter'], radius: 9, top: 37, under: 4, wide: 17, rate: 1, shadow: 9 },
  fat: { looks: ['fat'], radius: 17, top: 40, under: 7, wide: 26, rate: 0.75, shadow: 17 },
  howler: { looks: ['howler'], radius: 11, top: 40, under: 4, wide: 17, rate: 0.9, shadow: 8.5 },
  armored: { looks: ['armored'], radius: 12, top: 40, under: 4, wide: 18, rate: 0.9, shadow: 11.5 },
  cleaner: { looks: ['cleaner'], radius: 11, top: 36, under: 11, wide: 21, rate: 1, shadow: 10 },
  digger: { looks: ['digger'], radius: 11, top: 31, under: 5, wide: 23, rate: 1.3, shadow: 11 },
  nest: { looks: ['nest'], radius: 26, top: 26, under: 19, wide: 31, rate: 0.6, shadow: 30, still: true },
  butcher: { looks: ['butcher'], radius: 35, top: 82, under: 9, wide: 62, rate: 0.85, shadow: 30, boss: true },
  hive: { looks: ['hive'], radius: 46, top: 76, under: 28, wide: 55, rate: 0.7, shadow: 46, boss: true },
  colossus: { looks: ['colossus'], radius: 53, top: 100, under: 13, wide: 72, rate: 0.55, shadow: 44, boss: true },
  hiveling: { looks: ['hive'], radius: 28, top: 76, under: 28, wide: 55, rate: 1.1, shadow: 28, size: 0.62, boss: true },
};
/// Parte fracionária. O resto da divisão (%) em números quebrados custa dezenas de vezes mais.
const part = v => v - Math.floor(v);
/// Altura em que o tiro reto é desenhado: o meio do corpo de um andarilho.
export const SHOT_HEIGHT = 14;
/// Tamanho com que o inimigo é desenhado; `phase` é o sorteio dele.
export const sizeOf = (def, elite, phase, eliteSize) => (def.size ?? 1) * (elite > 0 && !def.boss ? eliteSize : 1) * (def.boss ? 1 : 0.93 + 0.16 * part(phase * 131));
/// Número de cada estado para o shader; os que começam por `fuse` são pavio aceso.
export const LOOKS = ['none', 'oil', 'fire', 'ice', 'shock', 'fury', 'fuse', 'tar', 'stun', 'fuseIce', 'fusePlasma', 'fuseShort', 'char', 'hero', 'oilFury'];
const OIL = 1, FURY = 5, OIL_FURY = 14, FUSE = 6, ICE = 3, STUN = 8, TAR = 7;

const NEAR = 0.41421, FAR = 2.41421, ROWS = 1024, MARGIN = 150;
/// Números por sprite: x, y, altura, tamanho; quadro, giro, estado, fase; golpe, elite, opacidade, cor da roupa.
export const SPRITE = [4, 4, 4];
const S = 12;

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
    const cap = Math.max(4096, n * 2), f = a => { const b = new Float32Array(cap); if (a) b.set(a.subarray(0, this.#n)); return b; }, u = a => { const b = new Uint8Array(cap); if (a) b.set(a.subarray(0, this.#n)); return b; };
    this.#x = f(this.#x); this.#y = f(this.#y); this.#hp = f(this.#hp); this.#phase = f(this.#phase); this.#kind = u(this.#kind); this.#hit = f(this.#hit); this.#look = u(this.#look); this.#kx = f(this.#kx); this.#ky = f(this.#ky); this.#size = f(this.#size); this.#state = u(this.#state);
    this.#row = new Int32Array(cap); this.#index = new Int32Array(cap); this.#cap = cap;
    this.#wasX = new Float32Array(cap); this.#wasY = new Float32Array(cap);
  }
  #wasX; #wasY; #struck = 0;

  /// Lê o envio novo: guarda o anterior para interpolar e descobre mortos e feridos. `clock` em segundos de jogo.
  take(section, clock) {
    const n = section?.count ?? 0, { data, offset = 0 } = section ?? {}, a = this.#at, step = a.stride;
    if (n > this.#cap) this.#grow(n);
    const X = this.#x, Y = this.#y, P = this.#phase, HP = this.#hp, HIT = this.#hit, was = this.#n, gone = this.dead, found = this.#found, states = this.#states;
    const hasHp = a.hp !== undefined, moved = [];
    // sem o sorteio no buffer, vale a posição na lista
    const PH = a.phase, phase = PH === undefined ? (o, i) => part(i * 0.61803) : o => data[o + PH];
    gone.length = 0; found.clear();
    for (let i = 0, end = Math.max(n, was), o = offset; i < end; i++, o += step) {
      const p = i < n ? PH === undefined ? phase(o, i) : data[o + PH] : -1;
      if (i < was && i < n && P[i] === p) continue;
      if (i < was) moved.push(i);
      if (i < n) found.add(p);
    }
    for (const i of moved) if (!found.has(P[i])) {
      const k = this.#kinds[this.#kind[i]];
      gone.push({ x: X[i], y: Y[i], kx: this.#kx[i], ky: this.#ky[i], kind: this.#kind[i], look: this.#look[i], state: this.#state[i], phase: P[i], size: this.#size[i], shadow: k.shadow });
    }
    const WX = this.#wasX, WY = this.#wasY, KX = this.#kx, KY = this.#ky, STATE = this.#state, KIND = this.#kind, { x: AX, y: AY, hp: AHP, kx: AKX, ky: AKY, fuse: AF, state: AS } = a, pushed = AKX !== undefined;
    for (let i = 0, o = offset; i < n; i++, o += step) {
      const p = PH === undefined ? phase(o, i) : data[o + PH], x = data[o + AX], y = data[o + AY], same = i < was && P[i] === p, hp = hasHp ? data[o + AHP] : 0;
      const lit = AF !== undefined && data[o + AF] > 0, st = states[data[o + AS] | 0] ?? 0;
      STATE[i] = lit ? (st > STUN ? st : FUSE) : st > STUN ? 0 : st;
      if (pushed) { KX[i] = data[o + AKX]; KY[i] = data[o + AKY]; }
      const dx = same ? x - X[i] : 0, dy = same ? y - Y[i] : 0, near = dx * dx + dy * dy < 6400;
      WX[i] = same && near ? X[i] : x; WY[i] = same && near ? Y[i] : y;
      if (!same) HIT[i] = -9; else if (hasHp && HP[i] - hp > 6) HIT[i] = clock;
      X[i] = x; Y[i] = y; HP[i] = hp;
      // figura e tamanho saem do sorteio e do tipo: só quem é novo aqui precisa da conta
      if (same && KIND[i] === (data[o + a.kind] | 0)) continue;
      const elite = a.elite === undefined ? 0 : data[o + a.elite], kind = data[o + a.kind] | 0, def = this.#kinds[kind] ?? this.#kinds[0];
      P[i] = p; KIND[i] = kind;
      this.#look[i] = def.looks.length > 1 ? part(p * 7919) * def.looks.length | 0 : 0;
      this.#size[i] = sizeOf(def, elite, p, this.#o.eliteSize);
    }
    this.#n = n;
  }

  /// Monta em `batch` os sprites à vista, de cima para baixo. `glow(x, y, estado, fase, tamanho)` recebe quem tem algo em volta do corpo.
  build(batch, section, { mix, clock, camera, view, target, furyAge, windups, glow, mound }) {
    const n = this.#n, { data, offset = 0 } = section, a = this.#at, step = a.stride, rows = this.#rows, row = this.#row, index = this.#index;
    const x0 = camera.x - view.w / 2 - 70, x1 = camera.x + view.w / 2 + 70, y0 = camera.y - view.h / 2 - 30, y1 = camera.y + view.h / 2 + MARGIN, k = ROWS / (y1 - y0);
    // tudo o que o laço lê fica em variável local: por zumbi, cada campo do objeto pesa
    const X = this.#x, Y = this.#y, WX = this.#wasX, WY = this.#wasY, SIZE = this.#size, KIND = this.#kind, LOOK = this.#look, STATE = this.#state, HIT = this.#hit, P = this.#phase, kinds = this.#kinds;
    const { age: AA, haste: AH, elite: AE, buried: AB } = a, { x: goalX, y: goalY } = target, any = windups?.length > 0;
    rows.fill(0);
    let seen = 0;
    for (let i = 0; i < n; i++) {
      const x = WX[i] + (X[i] - WX[i]) * mix, y = WY[i] + (Y[i] - WY[i]) * mix;
      if (y < y0) continue;
      if (x < x0 || x > x1 || y > y1) {
        // só quem é grande ainda aparece de fora da janela
        if (SIZE[i] <= 1.4 && !kinds[KIND[i]].boss || x < x0 - 130 || x > x1 + 130 || y > y1 + 130) continue;
      }
      const r = Math.min(ROWS - 1, (y - y0) * k | 0);
      row[seen] = r; index[seen++] = i; rows[r + 1]++;
    }
    for (let r = 1; r <= ROWS; r++) rows[r] += rows[r - 1];
    batch.reserve(seen); batch.count = seen;
    const d = batch.data, soft = Math.max(0.2, Math.min(1, 60 / (this.#struck + 1))); let struck = 0; // golpe em centenas ao mesmo tempo: o clarão branco baixa, senão a horda some nele
    for (let s = 0; s < seen; s++) {
      const i = index[s], o = offset + i * step, q = rows[row[s]]++ * S, p = P[i], def = kinds[KIND[i]] ?? kinds[0];
      const x = WX[i] + (X[i] - WX[i]) * mix, y = WY[i] + (Y[i] - WY[i]) * mix, tx = goalX - x, ty = goalY - y, dist = tx * tx + ty * ty;
      const age = AA === undefined ? 0 : data[o + AA], haste = AH === undefined ? 0 : data[o + AH], elite = AE === undefined ? 0 : data[o + AE];
      let look = STATE[i], block = def.blocks[LOOK[i]].walk, frame, size = SIZE[i];
      if (age > furyAge) look = look === 0 ? FURY : look === OIL ? OIL_FURY : look;
      const buried = AB === undefined ? 0 : data[o + AB];
      if (!def.boss && buried > 0.5 && buried < 2.5) {
        // sob o chão: só a terra que se levanta
        look = 0; size = (buried > 1.5 ? 1.5 : 1) * (1 + 0.07 * Math.sin(clock * 30 + p * 9)); d[q + 4] = mound;
      } else {
        const still = look === ICE || look === STUN, t = still ? p * 8 : clock * def.rate * (haste > 0 ? 1.6 : look === FURY || look === OIL_FURY ? 1.3 : 1) + p * 8, reach = def.radius * size + 26;
        let raised = null;
        if (any && def.boss) for (const w of windups) if (Math.abs(w.x - X[i]) < 6 && Math.abs(w.y - Y[i]) < 6) raised = w;
        if (raised) { block = def.blocks[0].attack; frame = raised.part > 0.92 ? 1 : 0; }
        else if (!still && !def.still && dist < reach * reach) { block = def.blocks[LOOK[i]].attack; frame = part(t * 1.9) * block[2] | 0; }
        else frame = part(t) * block[2] | 0;
        let dir = 0;
        if (block[1] > 1) dir = facing(tx, ty);
        const cell = block[0] + dir * block[2] + frame;
        d[q + 4] = tx < 0 && dir > 0 && dir < 4 ? -1 - cell : cell;
      }
      d[q] = x; d[q + 1] = y; d[q + 2] = 0; d[q + 3] = size;
      d[q + 5] = 0; d[q + 6] = look; d[q + 7] = p;
      // chefe leva golpe o tempo todo: com o clarão cheio ele viraria um vulto branco
      const hit = Math.max(0, 1 - (clock - HIT[i]) * 7); if (hit) struck++;
      d[q + 8] = hit * (def.boss ? 0.25 : soft);
      // o anel no chão: no elite, 1 + modificador; no chefe, 7; no resto, nenhum
      d[q + 9] = def.boss ? 7 : elite > 0 ? 1 + elite : 0; d[q + 10] = 1; d[q + 11] = haste > 0 ? -1 - def.shadow : def.shadow;
      if (look > 1 && look !== FURY && look !== TAR && look !== OIL_FURY) glow(x, y, look, p, size * def.radius / 8);
    }
    this.#struck = struck;
  }
}
