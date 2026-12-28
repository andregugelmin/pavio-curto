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
  won: 162, endless: 163, nboss: 164, bossDead: 165, bossCalls: 168, plates: 175, nests: 180, inGoo: 185, fireItem: 188, prepItem: 189, narm: 190, nloot: 197, evolved: 264,
  harm: 70, heat: 76, shieldT: 77, recentHarm: 78, killer: 79,
};

/// Campos do zumbi em `z` (layout.blood, Z_*).
export const Z = { x: 0, y: 1, kx: 2, ky: 3, hp: 4, kind: 5, speed: 6, state: 7, stateT: 8, age: 9, origin: 10, fuse: 11, phase: 12, cd: 13, mark: 14, elite: 15, haste: 16, aux: 17, sore: 18 };

/// Valores de Z.state. De 8 em diante o pavio está aceso e o número diz qual reação vem.
export const STATE = { none: 0, oil: 1, fire: 2, ice: 3, shock: 4, tar: 5, stun: 6, shattering: 8, plasma: 9, shorting: 10 };

/// Modificadores de elite, na ordem de Z.elite; o primeiro é o zumbi comum.
export const ELITES = [null, 'Veloz', 'Regenerador', 'Explosivo', 'Isolante', 'Escoltado'];
export const PUDDLE = { oil: 0, trail: 1, fire: 2, ice: 3, goo: 4 };
/// Campos de `sim.sections.arms`, os engenhos do arsenal novo. `part`: 0 a peça, 1 o projétil dela.
export const ARM = { x: 0, y: 1, vx: 2, vy: 3, life: 4, item: 5, angle: 6, radius: 7, origin: 8, aux: 9, part: 10 };
/// De onde veio o dano no jogador, na ordem de HARM_* (hazards.blood): contato, fogo no chão, zumbi em chamas encostado,
/// cuspe, explosão (Inflado, elite Explosivo, barril), golpe de chefe.
export const HARMS = ['contact', 'groundFire', 'burning', 'spit', 'explosion', 'boss'];
export const PICK = { kit: 0, magnet: 1, drum: 2, chest: 3 };

export const KIND = { walker: 0, runner: 1, bloated: 2, spitter: 3, fat: 4, howler: 5, armored: 6, cleaner: 7, digger: 8,
  nest: 9, butcher: 10, hive: 11, colossus: 12 };
/// As três partes em que a Colmeia se divide. Fora de KIND porque o desenho dela é o da Colmeia, menor.
export const HIVELING = 13;
/// Z.aux do Escavador: em 1 e 2 ele está sob o chão, não fere nem é ferido.
export const DIG = { out: 0, under: 1, rising: 2 };
/// Os chefes na ordem em que chegam (valor dos eventos), com o id do contrato dos menus.
export const BOSSES = [{ id: 'acougueiro', name: 'Açougueiro' }, { id: 'colmeia', name: 'Colmeia' }, { id: 'colosso', name: 'Colosso' }];
/// Campos de `sim.sections.bosses`. `phase`: no Açougueiro, CHARGE; no Colosso, 1 com o pisão armado.
export const BOSS = { x: 0, y: 1, hp: 2, hpMax: 3, kind: 4, phase: 5, phaseT: 6, angle: 7, plates: 8 };
export const CHARGE = { walk: 0, aim: 1, run: 2, rest: 3 };
/// Valores de H.over.
export const OVER = { playing: 0, dead: 1, won: 2 };
/// `swap` não sai mais: toda arma nova entra num espaço livre.
export const CARD = { fresh: 0, upgrade: 1, swap: 2, heal: 3 };
/// Quantas armas (contando as da mão) e quantas passivas cabem numa partida.
export const CARRY = { weapons: 6, passives: 6 };

/// Itens na ordem de ITEM_* (data.blood). `about` recebe a função que lê a tabela no nível da carta.
const pct = v => `${Math.round(v * 100)}%`;
const dec = (v, n = 1) => v.toFixed(n).replace('.', ',');
const at = (s, three, five = three) => s(3) >= 5 ? five : s(3) >= 3 ? three : '';
export const ITEMS = [
  { name: 'Lança-mísseis', slot: 'detonador', about: s => `${at(s, 'Dois mísseis lado a lado. ', 'Três mísseis em leque. ')}Raio ${dec(s(0), 0)}, dano ${dec(s(1), 0)}, a cada ${dec(s(2), 2)} s` },
  { name: 'Galão de óleo', slot: 'preparador', about: s => `Poça de raio ${dec(s(0), 0)} por ${dec(s(2), 0)} s${at(s, ', que respinga em duas menores', ', que respinga em quatro menores')}. Recarga de ${dec(s(1))} s` },
  { name: 'Barril', slot: 'preparador', about: s => `${at(s, 'Dois barris', 'Três barris') || 'Barril'} de raio ${dec(s(0), 0)}, recarga de ${dec(s(2))} s. Também ferem você` },
  { name: 'Minas', slot: 'automática', about: s => `Planta ${at(s, 'duas minas', 'três minas') || 'uma mina'} atrás de você a cada ${dec(s(2), 2)} s, raio ${dec(s(0), 0)}` },
  { name: 'Drone', slot: 'automática', about: s => `${at(s, 'Duas bombas', 'Duas bombas que deixam óleo') || 'Bomba no maior aglomerado'} a cada ${dec(s(2))} s, raio ${dec(s(0), 0)}` },
  { name: 'Rastro de óleo', slot: 'automática', about: s => `Você deixa ${at(s, 'duas faixas de óleo', 'duas faixas de óleo e cargas') || 'óleo'} por onde anda: raio ${dec(s(0), 0)}, dura ${dec(s(1), 0)} s` },
  { name: 'Pólvora', slot: 'passiva', about: s => `Explosões ${pct(s(0))} maiores` },
  { name: 'Pavio rápido', slot: 'passiva', about: s => `Recargas ${pct(s(0))} mais curtas` },
  { name: 'Mistura instável', slot: 'passiva', about: s => `${pct(s(0))} de chance de um zumbi sem óleo também deflagrar` },
  { name: 'Ímã', slot: 'passiva', about: s => `Alcance de coleta ${pct(s(0))} maior, e fragmentos valem ${pct(s(1))} mais XP` },
  { name: 'Botas', slot: 'passiva', about: s => `Você anda ${pct(s(0))} mais rápido` },
  { name: 'Colete', slot: 'passiva', about: s => `${dec(s(0), 0)} de vida máxima a mais` },
  { name: 'Lança-chamas', slot: 'detonador', about: s => `Jato de alcance ${dec(s(0), 0)} que põe fogo na horda${at(s, '. Outro, curto, para as costas', '. Outros, curtos, para os três lados')}` },
  { name: 'Rifle Tesla', slot: 'detonador', about: s => `${at(s, 'Dois raios', 'Três raios') || 'Raio'} de choque: ${dec(s(0), 0)} alvos cada um, dano ${dec(s(1), 0)}, a cada ${dec(s(2), 2)} s` },
  { name: 'Morteiro', slot: 'detonador', about: s => `Raio ${dec(s(0), 0)}, dano ${dec(s(1), 0)}, recarga de ${dec(s(2), 2)} s${at(s, '. Quica uma vez', '. Quica duas vezes')}` },
  { name: 'Granada criogênica', slot: 'preparador', about: s => `Congela no raio ${dec(s(0), 0)} por ${dec(s(2))} s, recarga de ${dec(s(1))} s${at(s, '. Quica uma vez', '. Quica duas vezes')}` },
  { name: 'Carga de demolição', slot: 'preparador', about: s => `${at(s, 'Duas cargas', 'Três cargas') || 'Carga'} de raio ${dec(s(0), 0)}, recarga de ${dec(s(2))} s. Não ferem você` },
  { name: 'Bobina', slot: 'automática', about: s => `Choque em ${at(s, 'dois zumbis próximos', 'três zumbis próximos') || 'um zumbi próximo'} a cada ${dec(s(2), 2)} s, com ${dec(s(0), 0)} saltos` },
  { name: 'Pulso criogênico', slot: 'automática', about: s => `Congela em volta de você a cada ${dec(s(1))} s, raio ${dec(s(0), 0)}${at(s, '. Outro pulso, maior, logo depois', '. Pulso duplo que empurra a horda')}` },
  { name: 'Coquetéis', slot: 'automática', about: s => `${at(s, 'Dois focos', 'Três focos') || 'Um foco'} de fogo na horda a cada ${dec(s(2))} s: raio ${dec(s(0), 0)}, por ${dec(s(1))} s` },
  { name: 'Sangue frio', slot: 'passiva', about: s => `Estados duram ${pct(s(0))} mais, e quem está preparado fere ${pct(s(1))} menos ao encostar` },
  { name: 'Capacitor', slot: 'passiva', about: s => `${dec(s(0), 0)} ${s(0) > 1 ? 'saltos' : 'salto'} de choque a mais` },
  { name: 'Estilhaços', slot: 'passiva', about: s => `Mortos por explosão lançam ${dec(s(0), 0)} fragmentos, dano ${dec(s(1), 0)}` },
  { name: 'Ganância', slot: 'passiva', about: s => `Faixas do multiplicador ${pct(s(0))} menores` },
  { name: 'Aspersor', slot: 'automática', about: s => `Máquina que gira ${at(s, 'dois jatos', 'três jatos') || 'um jato'} de óleo por ${dec(s(1), 0)} s, alcance ${dec(s(0), 0)}${at(s, '', '. Deixa uma poça')}` },
  { name: 'Bola de piche', slot: 'automática', about: s => `Rola pela horda, esmaga e cobre de piche: raio ${dec(s(0), 0)}, a cada ${dec(s(2))} s${at(s, '. Deixa rastro de óleo', '. Deixa rastro e arrebenta em poça')}` },
  { name: 'Brasas', slot: 'automática', about: s => `${at(s, 'Quatro', 'Seis') || 'Três'} brasas em órbita põem fogo em quem encosta${at(s, '', '. A roda abre e fecha')}` },
  { name: 'Muralha de fogo', slot: 'automática', about: s => `${at(s, 'Duas linhas de fogo, na frente e atrás,', 'Um anel de fogo em volta de você') || 'Linha de fogo na frente da horda'} a cada ${dec(s(2))} s, por ${dec(s(1))} s` },
  { name: 'Lança de gelo', slot: 'automática', about: s => `${at(s, 'Duas lanças atravessam', 'Três lanças atravessam') || 'Atravessa'} a fila e ${at(s, 'congelam') || 'congela'} todos por ${dec(s(0))} s, a cada ${dec(s(2), 2)} s` },
  { name: 'Aura gélida', slot: 'automática', about: s => `Congela aos poucos quem fica a ${dec(s(0), 0)} de você${at(s, ', e na hora quem encosta', '. A cada 4 s estilhaça os congelados')}` },
  { name: 'Nuvem de tempestade', slot: 'automática', about: s => `${at(s, 'Nuvem que segue a horda, com dois raios', 'Duas nuvens, com dois raios cada,') || 'Nuvem que segue a horda, com um raio'} a cada ${dec(s(2), 2)} s, dano ${dec(s(1), 0)}` },
  { name: 'Cerca elétrica', slot: 'automática', about: s => `${at(s, 'Cerca', 'Duas cercas em cruz') || 'Cerca'} de ${dec(s(0), 0)} que ${at(s, 'dá', 'dão') || 'dá'} choque em quem cruza${at(s, ' e descarrega em volta ao acabar', ' e descarregam em volta ao acabar')}` },
  { name: 'Serra', slot: 'automática', about: s => `${at(s, 'Três lâminas', 'Quatro lâminas') || 'Duas lâminas'} giram em volta de você: ${dec(s(1), 0)} de dano por segundo` },
  { name: 'Bumerangue', slot: 'automática', about: s => `${at(s, 'Dois vão', 'Quatro vão, em cruz,') || 'Vai'} e volta${at(s, 'm')} atravessando todos: dano ${dec(s(1), 0)}, a cada ${dec(s(2), 2)} s` },
  { name: 'Torreta', slot: 'automática', about: s => `${at(s, 'Torreta de cano duplo', 'Até duas torretas de cano duplo') || 'Torreta'}: alcance ${dec(s(0), 0)}, dano ${dec(s(1), 0)}, uma bala a cada ${dec(s(2), 2)} s` },
  { name: 'Escopeta', slot: 'automática', about: s => `Leque de ${dec(s(0), 0)} chumbos que empurra, dano ${dec(s(1), 0)}, a cada ${dec(s(2), 2)} s${at(s, '. Atira também para trás', '. Para os dois lados, e atravessa')}` },
  { name: 'Enxame', slot: 'automática', about: s => `${at(s, 'Cinco', 'Oito') || 'Três'} mísseis pequenos que perseguem: raio ${dec(s(0), 0)}, dano ${dec(s(1), 0)}, a cada ${dec(s(2))} s` },
  { name: 'Bomba-relógio', slot: 'automática', about: s => `Fica onde você estava e estoura em 2 s: raio ${dec(s(0), 0)}, dano ${dec(s(1), 0)}${at(s, '. Puxa a horda antes', '. Puxa a horda e estoura duas vezes')}` },
  { name: 'Campo de espinhos', slot: 'automática', about: s => `Chão que fere e atrasa: raio ${dec(s(0), 0)}, ${dec(s(1), 0)} por segundo${at(s, '. Salta ao acabar', '. Salta ao acabar, e outro nasce na horda')}` },
  { name: 'Feixe', slot: 'automática', about: s => `${at(s, 'Dois feixes contínuos', 'Três feixes contínuos') || 'Feixe contínuo'}, de mira lenta: alcance ${dec(s(0), 0)}, ${dec(s(1), 0)} de dano por segundo` },
  { name: 'Carregador', slot: 'passiva', about: s => `${s(0) >= 1 ? 'Um projétil a mais por disparo' : `${pct(s(0))} de chance de um projétil a mais por disparo`}${s(0) > 1 ? `, e ${pct(s(0) - 1)} de chance de outro` : ''}` },
  { name: 'Luneta', slot: 'passiva', about: s => `Armas que não explodem alcançam ${pct(s(0))} mais e ficam maiores` },
  { name: 'Olho clínico', slot: 'passiva', about: s => `${pct(s(0))} de chance de um golpe direto ferir o triplo` },
  { name: 'Soro', slot: 'passiva', about: s => `Recupera ${dec(s(0), 2)} de vida por segundo` },
  { name: 'Couraça', slot: 'passiva', about: s => `Você sofre ${pct(s(0))} menos dano` },
  { name: 'Fita isolante', slot: 'passiva', about: s => `Poças, fogo no chão e máquinas duram ${pct(s(0))} mais e ficam ${pct(s(1))} maiores` },
  { name: 'Combustível', slot: 'passiva', about: s => `Reações ferem ${pct(s(0))} mais, e cada uma adianta a recarga do seu preparador` },
  { name: 'Quebra-gelo', slot: 'passiva', about: s => `${pct(s(0))} mais dano em quem está preso por gelo, piche ou choque` },
  { name: 'Trevo', slot: 'passiva', about: s => `Itens caem ${pct(s(0))} mais, e o baú tem ${pct(s(0))} de chance de render dois níveis` },
  { name: 'Eco', slot: 'passiva', about: s => `${pct(s(0))} de chance de uma arma automática disparar de novo em seguida` },
];
export const HEAL_CARD = { name: 'Curativo', slot: 'cura', about: () => 'Recupera 30 de vida' };

/// Tipos de evento, na ordem de EV_* (run.blood). O que `value` e `extra` trazem está no AGENTS.md.
export const EVENT_NAMES = ['missile', 'throw', 'oilPool', 'missileBlast', 'barrelBlast', 'mineBlast', 'droneBlast', 'bloatedBlast',
  'pop', 'barrelFuse', 'mineArm', 'droneDrop', 'decoy', 'xp', 'medkit', 'magnet', 'hurt', 'death', 'levelUp', 'enraged',
  'chainUp', 'chainEnd', 'surge',
  'flame', 'ignite', 'freeze', 'cryoBlast', 'tesla', 'arc', 'mortarBlast', 'chargeBlast', 'shortCircuit', 'tar', 'vapor', 'plasma',
  'superconductor', 'shatter', 'firePool', 'eliteWarning', 'elite', 'eliteDeath', 'chest', 'drum',
  'bossWarning', 'boss', 'bossDeath', 'chargeWarning', 'charge', 'stompWarning', 'stomp', 'plate', 'split', 'nest', 'nestDeath',
  'howl', 'clean', 'goo', 'digWarning', 'emerge', 'evolve', 'bolt', 'victory',
  'weapon', 'summon', 'expire', 'strike', 'crit', 'swarmBlast', 'timebombBlast', 'discharge', 'spring', 'loot'];
export const EVENT = Object.fromEntries(EVENT_NAMES.map((name, i) => [name, i]));

/// Os id de item do contrato dos menus, na ordem de ITEM_*.
export const ITEM_IDS = ['missile', 'can', 'barrel', 'mines', 'drone', 'trail', 'powder', 'fuse', 'mix', 'magnet', 'boots', 'vest',
  'flame', 'tesla', 'mortar', 'cryo', 'charge', 'coil', 'pulse', 'cocktail', 'coldblood', 'capacitor', 'shrapnel', 'greed',
  'sprinkler', 'tarball', 'embers', 'firewall', 'lance', 'aura', 'storm', 'fence', 'saw', 'boomerang', 'turret', 'shotgun', 'swarm', 'timebomb', 'spikes', 'laser',
  'loader', 'scope', 'crit', 'regen', 'armor', 'tape', 'fuel', 'icebreaker', 'luck', 'echo'];
/// Itens do arsenal ampliado, para os menus: família e se já vem liberado. Os outros ficam para conquistas.
export const ARSENAL = {
  sprinkler: { family: 'óleo', free: true }, tarball: { family: 'óleo', free: true },
  embers: { family: 'fogo', free: true }, firewall: { family: 'fogo', free: true },
  lance: { family: 'gelo', free: true }, aura: { family: 'gelo', free: true },
  storm: { family: 'choque', free: false }, fence: { family: 'choque', free: true },
  saw: { family: 'neutra', free: true }, boomerang: { family: 'neutra', free: true }, turret: { family: 'neutra', free: true },
  shotgun: { family: 'neutra', free: true }, swarm: { family: 'neutra', free: false }, timebomb: { family: 'neutra', free: false },
  spikes: { family: 'neutra', free: true }, laser: { family: 'neutra', free: false },
  loader: { free: true }, scope: { free: true }, crit: { free: false }, regen: { free: true }, armor: { free: true }, tape: { free: true },
  fuel: { free: false }, icebreaker: { free: true }, luck: { free: false }, echo: { free: false },
};
/// Evoluções: arma (posição em ITEMS) → nome novo, passiva que ela pede e o que muda.
export const EVOLUTIONS = {
  0: { name: 'Fragmentação', passive: 6, about: 'Cada explosão solta quatro menores' },
  12: { name: 'Napalm', passive: 20, about: 'O jato deixa fogo no chão' },
  13: { name: 'Tempestade', passive: 21, about: 'Raios caem em volta do alvo' },
  14: { name: 'Bombardeio', passive: 22, about: 'Três disparos por vez' },
  1: { name: 'Oleoduto', passive: 8, about: 'A poça se espalha sozinha' },
  15: { name: 'Nevasca', passive: 20, about: 'A área continua congelando' },
  3: { name: 'Campo minado', passive: 7, about: 'As minas puxam os zumbis' },
  4: { name: 'Esquadrilha', passive: 6, about: 'Três drones' },
  28: { name: 'Zero absoluto', passive: 47, about: 'A lança estilhaça quem já estava congelado' },
  30: { name: 'Supercélula', passive: 41, about: 'Chove óleo embaixo das nuvens' },
  32: { name: 'Moedor', passive: 40, about: 'As lâminas varrem de perto até longe' },
  33: { name: 'Vendaval', passive: 10, about: 'Sai de novo ao voltar, três vezes' },
  34: { name: 'Sentinela', passive: 45, about: 'Três torretas de pé, com balas que atravessam' },
  36: { name: 'Praga', passive: 49, about: 'Cada explosão solta outro míssil' },
  39: { name: 'Prisma', passive: 42, about: 'O feixe acende encharcados e estilhaça congelados' },
};
// posições da configuração a partir de zb_config_base (run.blood, CFG_*)
const CFG = { items: 24, pool: 88, autoFire: 19, autoPrep: 20 };
const CFG_BONUS = { hpMax: 0, blastRadius: 1, cooldown: 2, pickupRadius: 3, rerolls: 4, fireDuration: 10, groundFireImmune: 11, shockJumps: 12, shatterRadius: 13 };
const CFG_RULES = { zombieSpeed: 5, kitChance: 6, furyAge: 7, contactDamage: 8, spawnRate: 9, elitesPerWave: 14, cleanerAt: 15, bossHp: 16, colossusChain: 17, hordeHp: 18 };

// ordem das seções na tabela que a simulação publica a partir de H.layout: início e passo de cada uma
const SECTIONS = ['missiles', 'particles', 'barrels', 'throws', 'flashes', 'puddles', 'orbs', 'picks', 'mines', 'bombs', 'spits'];
const COUNTS = [H.nb, H.np, H.nr, H.ncan, H.nx, H.npud, H.norb, H.npick, H.nmine, H.nbomb, H.nspit];
// as que vieram depois: contador e onde o par início, passo está, contado a partir do fim de `info`
const LATER = { clouds: [H.ncloud, 11], shards: [H.nfrag, 13], elites: [H.nelite, 15], bosses: [H.nboss, 20], arms: [H.narm, 25], loot: [H.nloot, 27] };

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
    Object.assign(this.info, { flameAngle: at(k + 17), eliteSize: at(k + 18), eliteEvery: at(k + 19),
      colossusChain: at(k + 22), plateReach: at(k + 23), bossEvery: at(k + 24) });
    this.events = { count: H.nev, base: at(k + 8), stride: at(k + 9), totals: at(k + 10) };
  }

  #configure({ items = {}, pool, bonus = {}, rules = {}, auto = true, autoFire = auto, autoPrep = auto }) {
    const c = this.w.subarray(this.e.zb_config_base());
    c[CFG.autoFire] = autoFire ? 1 : 0;
    c[CFG.autoPrep] = autoPrep ? 1 : 0;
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

  /// Os baús abertos no último passo, na ordem: [{ x, y, boss, drops: [{ item, from, to, evolved }] }].
  /// `item` igual a ITEMS.length é cura. Leia depois de cada `step`, como os eventos.
  chests() {
    const { w } = this, { base, stride } = this.sections.loot, out = [];
    let o = base;
    this.eachEvent((type, x, y, count, boss) => {
      if (type !== EVENT.loot) return;
      const drops = [];
      for (let i = 0; i < count; i++, o += stride) drops.push({ item: w[o], from: w[o + 1], to: w[o + 2], evolved: w[o + 3] === 1 });
      out.push({ x, y, boss: boss === 1, drops });
    });
    return out;
  }

  /// O que feriu o jogador no último passo, da pior fonte para a menor: [{ source, damage }], com `source` de HARMS.
  /// Leia depois de cada `step`, como os eventos.
  harm() {
    return HARMS.map((source, i) => ({ source, damage: this.w[H.harm + i] })).filter(h => h.damage > 0).sort((a, b) => b.damage - a.damage);
  }

  /// O que deu o golpe final (de HARMS), ou null com o jogador vivo ou vencedor.
  get killer() { return this.w[H.over] === OVER.dead ? HARMS[this.w[H.killer]] : null; }

  /// O resultado da partida, no formato que `menus.finish` espera.
  result() {
    const { w } = this;
    return {
      character: this.config?.character ?? 'sapador', threat: this.config?.threat ?? 1,
      won: w[H.won] !== 0, time: w[H.time], kills: w[H.kills], bestChain: w[H.best], level: w[H.level],
      bosses: BOSSES.filter((_, i) => w[H.bossDead + i]).map(b => b.id), scrap: 0,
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

  /// O detonador da mão sai sozinho para onde se mira, e o preparador sozinho para um lado ao acaso com zumbis.
  /// Com cada um ligado, `fire` ou `prep` de `step` é ignorado. Vale já no próximo passo.
  get autoFire() { return this.w[this.e.zb_config_base() + CFG.autoFire] !== 0; }
  set autoFire(on) { this.w[this.e.zb_config_base() + CFG.autoFire] = on ? 1 : 0; }
  get autoPrep() { return this.w[this.e.zb_config_base() + CFG.autoPrep] !== 0; }
  set autoPrep(on) { this.w[this.e.zb_config_base() + CFG.autoPrep] = on ? 1 : 0; }
  /// Os dois juntos: `config.auto` da partida.
  get auto() { return this.autoFire && this.autoPrep; }
  set auto(on) { this.autoFire = this.autoPrep = on; }

  /// Um passo de 1/60 s. A mira é em coordenadas do mapa.
  step({ ax = 0, ay = 0, mx = 0, my = 0, fire = false, prep = false, bait = false }) {
    // dobra o espaço dos zumbis antes que ele acabe: a horda não tem teto
    if (this.cap - this.w[H.nz] < 1024) this.#grow(this.cap * 2);
    this.e.zb_tick(this.wp, this.wl, this.zp, this.cap * this.ZS, this.gp, this.ncell + this.cap,
      ax, ay, mx, my, (fire ? 1 : 0) | (prep ? 2 : 0) | (bait ? 4 : 0));
    this.#views();
  }

  /// Depois da vitória (H.over igual a OVER.won), segue a mesma partida até morrer. O resultado continua `won`.
  endless() { this.e.zb_endless(this.wp, this.wl, this.zp, this.cap * this.ZS); }

  /// A arma já evoluiu? `item` é a posição em ITEMS.
  evolved(item) { return this.w[H.evolved + item] !== 0; }

  /// Raio do corpo de um inimigo, o mesmo que a simulação usa para acertar e encostar.
  radius(kind) { return this.e.zb_enemy_stat(kind, 3); }

  /// As armas que o jogador mira: posição em ITEMS, ou -1.
  get fireItem() { const i = this.w[H.fireItem]; return i < ITEMS.length ? i : -1; }
  get prepItem() { const i = this.w[H.prepItem]; return i < ITEMS.length ? i : -1; }

  /// A categoria do item nesta partida: detonador e preparador só quando estão na mão; no resto, automática.
  slot(item) {
    const slot = ITEMS[item]?.slot ?? HEAL_CARD.slot;
    return (slot === 'detonador' || slot === 'preparador') && item !== this.fireItem && item !== this.prepItem ? 'automática' : slot;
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
      return { item, level, type, name: def.name, slot: this.slot(item), about: def.about(k => this.stat(item, level, k)) };
    });
  }
}
