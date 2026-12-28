// Ponte entre o JavaScript e a simulação em Blood. A página e o robô usam este mesmo arquivo:
// é o único lugar em JavaScript que conhece as posições dos buffers.

/// Passo fixo da simulação, o mesmo STEP de layout.blood.
export const STEP = 1 / 60;

/// Posições do cabeçalho de `w` (layout.blood, H_*).
export const H = {
  px: 0, py: 1, hp: 2, kills: 3, spawned: 4, time: 5, nz: 7, nb: 8, np: 9, nr: 10, ncan: 11, nx: 12,
  fireCd: 13, prepCd: 14, spawnAcc: 15, spawnOn: 16, shake: 18, over: 19, aim: 20, xp: 21, chain: 22, mult: 23, best: 24,
  npud: 25, pending: 28, hpMax: 30, level: 31, xpCur: 32, xpNeed: 33, choosing: 34, rerolls: 35, cards: 36,
  norb: 45, npick: 46, nmine: 47, nbomb: 48, nspit: 49, baitX: 50, baitY: 51, baitT: 52, baitCd: 53,
  pvx: 54, pvy: 55, droneX: 58, droneY: 59, prepMax: 63, inOil: 64, hurt: 65, xpDropped: 66, recycled: 68, items: 200,
  nev: 83, surgeT: 84, ncloud: 85, nfrag: 86, nelite: 87, eliteT: 88, eliteMod: 89, flameOn: 94, inFire: 95, layout: 96,
};

/// Campos do zumbi em `z` (layout.blood, Z_*).
export const Z = { x: 0, y: 1, kx: 2, ky: 3, hp: 4, kind: 5, speed: 6, state: 7, stateT: 8, age: 9, fuse: 11, phase: 12, cd: 13, mark: 14, elite: 15 };

/// Valores de Z.state. De 8 em diante o pavio está aceso e o número diz qual reação vem.
export const STATE = { none: 0, oil: 1, fire: 2, ice: 3, shock: 4, tar: 5, stun: 6, shattering: 8, plasma: 9, shorting: 10 };

/// Modificadores de elite, na ordem de Z.elite; o primeiro é o zumbi comum.
export const ELITES = [null, 'Veloz', 'Regenerador', 'Explosivo', 'Isolante', 'Escoltado'];
export const PUDDLE = { oil: 0, trail: 1, fire: 2 };
export const PICK = { kit: 0, magnet: 1, drum: 2, chest: 3 };

export const KIND = { walker: 0, runner: 1, bloated: 2, spitter: 3 };
export const CARD = { fresh: 0, upgrade: 1, swap: 2, heal: 3 };

/// Itens na ordem de ITEM_* (data.blood). `about` recebe a função que lê a tabela no nível da carta.
const pct = v => `${Math.round(v * 100)}%`;
const dec = (v, n = 1) => v.toFixed(n).replace('.', ',');
export const ITEMS = [
  { name: 'Lança-mísseis', slot: 'detonador', about: s => `Raio ${dec(s(0), 0)}, dano ${dec(s(1), 0)}, um tiro a cada ${dec(s(2), 2)} s` },
  { name: 'Galão de óleo', slot: 'preparador', about: s => `Poça de raio ${dec(s(0), 0)} por ${dec(s(2), 0)} s, recarga de ${dec(s(1))} s` },
  { name: 'Barril', slot: 'preparador', about: s => `Barril explosivo no cursor: raio ${dec(s(0), 0)}, recarga de ${dec(s(2))} s. Ele também fere você` },
  { name: 'Minas', slot: 'automática', about: s => `Planta uma mina atrás de você a cada ${dec(s(2), 2)} s, raio ${dec(s(0), 0)}` },
  { name: 'Drone', slot: 'automática', about: s => `Bomba no maior aglomerado a cada ${dec(s(2))} s, raio ${dec(s(0), 0)}` },
  { name: 'Rastro de óleo', slot: 'automática', about: s => `Você deixa óleo por onde anda: raio ${dec(s(0), 0)}, dura ${dec(s(1), 0)} s` },
  { name: 'Pólvora', slot: 'passiva', about: s => `Explosões ${pct(s(0))} maiores` },
  { name: 'Pavio rápido', slot: 'passiva', about: s => `Recargas ${pct(s(0))} mais curtas` },
  { name: 'Mistura instável', slot: 'passiva', about: s => `${pct(s(0))} de chance de um zumbi sem óleo também deflagrar` },
  { name: 'Ímã', slot: 'passiva', about: s => `Alcance de coleta ${pct(s(0))} maior` },
  { name: 'Botas', slot: 'passiva', about: s => `Você anda ${pct(s(0))} mais rápido` },
  { name: 'Colete', slot: 'passiva', about: s => `${dec(s(0), 0)} de vida máxima a mais` },
  { name: 'Lança-chamas', slot: 'detonador', about: s => `Jato contínuo de alcance ${dec(s(0), 0)}: põe fogo na horda e acende óleo e barris` },
  { name: 'Rifle Tesla', slot: 'detonador', about: s => `Raio que atravessa ${dec(s(0), 0)} zumbis e dá choque, dano ${dec(s(1), 0)}, um tiro a cada ${dec(s(2), 2)} s` },
  { name: 'Morteiro', slot: 'detonador', about: s => `Cai no cursor depois de 0,8 s: raio ${dec(s(0), 0)}, dano ${dec(s(1), 0)}, recarga de ${dec(s(2), 2)} s` },
  { name: 'Granada criogênica', slot: 'preparador', about: s => `Congela no raio ${dec(s(0), 0)} por ${dec(s(2))} s, recarga de ${dec(s(1))} s` },
  { name: 'Carga de demolição', slot: 'preparador', about: s => `Gruda no chão e explode com fogo ou explosão: raio ${dec(s(0), 0)}, recarga de ${dec(s(2))} s. Não fere você` },
  { name: 'Bobina', slot: 'automática', about: s => `Choque no zumbi mais próximo a cada ${dec(s(2), 2)} s, com ${dec(s(0), 0)} saltos` },
  { name: 'Pulso criogênico', slot: 'automática', about: s => `Congela em volta de você a cada ${dec(s(1))} s: raio ${dec(s(0), 0)}, por ${dec(s(2))} s` },
  { name: 'Coquetéis', slot: 'automática', about: s => `Fogo no chão da horda a cada ${dec(s(2))} s: raio ${dec(s(0), 0)}, por ${dec(s(1))} s` },
  { name: 'Sangue frio', slot: 'passiva', about: s => `Estados duram ${pct(s(0))} mais` },
  { name: 'Capacitor', slot: 'passiva', about: s => `${dec(s(0), 0)} ${s(0) > 1 ? 'saltos' : 'salto'} de choque a mais` },
  { name: 'Estilhaços', slot: 'passiva', about: s => `Mortos por explosão lançam ${dec(s(0), 0)} fragmentos, dano ${dec(s(1), 0)}` },
  { name: 'Ganância', slot: 'passiva', about: s => `Faixas do multiplicador ${pct(s(0))} menores` },
];
export const HEAL_CARD = { name: 'Curativo', slot: 'cura', about: () => 'Recupera 30 de vida' };

/// Tipos de evento, na ordem de EV_* (run.blood). O que `value` e `extra` trazem está no AGENTS.md.
export const EVENT_NAMES = ['missile', 'throw', 'oilPool', 'missileBlast', 'barrelBlast', 'mineBlast', 'droneBlast', 'bloatedBlast',
  'pop', 'barrelFuse', 'mineArm', 'droneDrop', 'decoy', 'xp', 'medkit', 'magnet', 'hurt', 'death', 'levelUp', 'enraged',
  'chainUp', 'chainEnd', 'surge',
  'flame', 'ignite', 'freeze', 'cryoBlast', 'tesla', 'arc', 'mortarBlast', 'chargeBlast', 'shortCircuit', 'tar', 'vapor', 'plasma',
  'superconductor', 'shatter', 'firePool', 'eliteWarning', 'elite', 'eliteDeath', 'chest', 'drum'];
export const EVENT = Object.fromEntries(EVENT_NAMES.map((name, i) => [name, i]));

/// Os id de item do contrato dos menus, na ordem de ITEM_*.
export const ITEM_IDS = ['missile', 'can', 'barrel', 'mines', 'drone', 'trail', 'powder', 'fuse', 'mix', 'magnet', 'boots', 'vest',
  'flame', 'tesla', 'mortar', 'cryo', 'charge', 'coil', 'pulse', 'cocktail', 'coldblood', 'capacitor', 'shrapnel', 'greed'];
// posições da configuração a partir de zb_config_base (run.blood, CFG_*)
const CFG = { items: 16, pool: 40 };
const CFG_BONUS = { hpMax: 0, blastRadius: 1, cooldown: 2, pickupRadius: 3, rerolls: 4, fireDuration: 10, groundFireImmune: 11, shockJumps: 12, shatterRadius: 13 };
const CFG_RULES = { zombieSpeed: 5, kitChance: 6, furyAge: 7, contactDamage: 8, spawnRate: 9, elitesPerWave: 14 };

// ordem das seções na tabela que a simulação publica a partir de H.layout: início e passo de cada uma
const SECTIONS = ['missiles', 'particles', 'barrels', 'throws', 'flashes', 'puddles', 'orbs', 'picks', 'mines', 'bombs', 'spits'];
const COUNTS = [H.nb, H.np, H.nr, H.ncan, H.nx, H.npud, H.norb, H.npick, H.nmine, H.nbomb, H.nspit];
// as que vieram depois: contador e onde o par início, passo está, contado a partir do fim de `info`
const LATER = { clouds: [H.ncloud, 11], shards: [H.nfrag, 13], elites: [H.nelite, 15] };

export class Sim {
  /// `source`: um WebAssembly.Module já compilado.
  /// `config`: o que `buildConfig` dos menus devolve. Sem ela, a partida é neutra.
  static async create(source, seed, config) {
    const instance = await WebAssembly.instantiate(source, {});
    return new Sim(instance.exports, seed, config);
  }

  constructor(e, seed, config) {
    this.e = e;
    e.__wasm_call_ctors();
    this.wl = e.zb_world_len();
    this.ZS = e.zb_zombie_stride();
    this.ncell = e.zb_ncell();
    this.wp = e.blood_alloc(this.wl * 4, 16) >>> 0;
    if (!this.wp) throw new Error('não foi possível alocar a memória do jogo');
    this.zp = 0; this.gp = 0; this.cap = 0; this.grows = 0;
    this.#grow(4096);
    this.restart(seed, config);
  }

  /// Partida nova. Sem `config`, repete a da partida anterior.
  restart(seed, config = this.config) {
    this.config = config;
    this.e.zb_default_config(this.wp, this.wl);
    this.#views();
    if (config) this.#configure(config);
    this.e.zb_begin(this.wp, this.wl, seed >>> 0);
    this.#views();
    const at = i => this.w[H.layout + i];
    /// Para cada seção: `count` (posição do contador no cabeçalho), `base` e `stride`.
    this.sections = Object.fromEntries(SECTIONS.map((name, i) => [name, { count: COUNTS[i], base: at(i * 2), stride: at(i * 2 + 1) }]));
    const k = SECTIONS.length * 2;
    this.info = { worldW: at(k), worldH: at(k + 1), viewW: at(k + 2), viewH: at(k + 3),
      furyAge: at(k + 4), baitCooldown: at(k + 5), baitTime: at(k + 6), baitRadius: at(k + 7) };
    for (const [name, [count, i]] of Object.entries(LATER)) this.sections[name] = { count, base: at(k + i), stride: at(k + i + 1) };
    Object.assign(this.info, { flameAngle: at(k + 17), eliteSize: at(k + 18), eliteEvery: at(k + 19) });
    this.events = { count: H.nev, base: at(k + 8), stride: at(k + 9), totals: at(k + 10) };
  }

  // o que a simulação ainda não tem (faxineiro, chefes) é ignorado
  #configure({ items = {}, pool, bonus = {}, rules = {} }) {
    const c = this.w.subarray(this.e.zb_config_base());
    const put = (map, from) => {
      for (const [key, i] of Object.entries(map)) if (Number.isFinite(from[key]) || typeof from[key] === 'boolean') c[i] = Number(from[key]);
    };
    put(CFG_BONUS, bonus);
    put(CFG_RULES, rules);
    const start = Object.entries(items).filter(([id]) => ITEM_IDS.includes(id));
    ITEM_IDS.forEach((id, i) => {
      c[CFG.items + i] = Math.max(0, ...start.filter(s => s[0] === id).map(s => s[1]));
      // a arma inicial sempre pode subir de nível
      c[CFG.pool + i] = !pool || pool.includes(id) || c[CFG.items + i] > 0 ? 1 : 0;
    });
  }

  /// Chama `fn(tipo, x, y, valor, extra)` para cada evento do último passo, na ordem em que aconteceram.
  /// Cada passo apaga os do anterior: com vários passos por quadro, chame depois de cada um.
  eachEvent(fn) {
    const { w } = this, { count, base, stride } = this.events;
    for (let i = 0, n = w[count]; i < n; i++) {
      const o = base + i * stride;
      fn(w[o], w[o + 1], w[o + 2], w[o + 3], w[o + 4]);
    }
  }

  /// Quantos eventos de um tipo houve no último passo, mesmo os que passaram do teto de 128 por tipo.
  eventCount(type) { return this.w[this.events.totals + type]; }

  /// O resultado da partida, no formato que `menus.finish` espera.
  result() {
    const { w } = this;
    return {
      character: this.config?.character ?? 'sapador', threat: this.config?.threat ?? 1,
      won: false, time: w[H.time], kills: w[H.kills], bestChain: w[H.best], level: w[H.level], bosses: [], scrap: 0,
    };
  }

  // a memória pode crescer e trocar de buffer, então as vistas são refeitas quando isso acontece
  #views() {
    const m = this.e.memory.buffer;
    if (this.w?.buffer === m && this.z.byteOffset === this.zp) return;
    this.w = new Float32Array(m, this.wp, this.wl);
    this.z = new Float32Array(m, this.zp, this.cap * this.ZS);
  }

  #grow(cap) {
    const { e, ZS, ncell } = this;
    const zp = e.blood_alloc(cap * ZS * 4, 16) >>> 0;
    const gp = e.blood_alloc((ncell + cap) * 4, 16) >>> 0;
    if (!zp || !gp) throw new Error('faltou memória para a horda');
    if (this.zp) {
      const m = e.memory.buffer;
      new Float32Array(m, zp, this.cap * ZS).set(new Float32Array(m, this.zp, this.cap * ZS));
      e.blood_free(this.zp, this.cap * ZS * 4);
      e.blood_free(this.gp, (ncell + this.cap) * 4);
      this.grows++;
    }
    this.zp = zp; this.gp = gp; this.cap = cap;
    this.#views();
  }

  /// Um passo de 1/60 s. A mira é em coordenadas do mapa.
  step({ ax = 0, ay = 0, mx = 0, my = 0, fire = false, prep = false, bait = false }) {
    // dobra o espaço dos zumbis antes que ele acabe: a horda não tem teto
    if (this.cap - this.w[H.nz] < 1024) this.#grow(this.cap * 2);
    this.e.zb_tick(this.wp, this.wl, this.zp, this.cap * this.ZS, this.gp, this.ncell + this.cap,
      ax, ay, mx, my, (fire ? 1 : 0) | (prep ? 2 : 0) | (bait ? 4 : 0));
    this.#views();
  }

  get choosing() { return this.w[H.choosing] !== 0; }
  choose(i) { this.e.zb_choose(this.wp, this.wl, i); }
  reroll() { this.e.zb_reroll(this.wp, this.wl); }
  level(item) { return this.w[H.items + item]; }
  stat(item, level, column) { return this.e.zb_item_stat(item, level, column); }

  /// As três cartas abertas: item, nível que ele terá, tipo e texto pronto.
  cards() {
    return [0, 1, 2].map(i => {
      const o = H.cards + i * 3, item = this.w[o], level = this.w[o + 1], type = this.w[o + 2];
      const def = ITEMS[item] ?? HEAL_CARD;
      return { item, level, type, name: def.name, slot: def.slot, about: def.about(k => this.stat(item, level, k)) };
    });
  }
}
