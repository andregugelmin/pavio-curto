// Tabelas da progressão entre partidas. Ajuste de equilíbrio se faz aqui; as regras estão em rules.mjs.

/// Categorias na ordem do GDD, com quantas de cada o jogador carrega.
export const SLOTS = {
  detonator: { name: 'Detonador', carry: 1 },
  preparer: { name: 'Preparador', carry: 1 },
  automatic: { name: 'Automática', carry: 3 },
  passive: { name: 'Passiva', carry: 4 },
};

/// Todas as armas e passivas do GDD (seção 6). `free`: já vem liberada.
/// As outras são liberadas pela conquista que as cita em `unlocks`.
export const ITEMS = {
  missile: { name: 'Lança-mísseis', slot: 'detonator', free: true },
  flame: { name: 'Lança-chamas', slot: 'detonator', free: true },
  tesla: { name: 'Rifle Tesla', slot: 'detonator' },
  mortar: { name: 'Morteiro', slot: 'detonator' },
  can: { name: 'Galão de óleo', slot: 'preparer', free: true },
  barrel: { name: 'Barril', slot: 'preparer', free: true },
  cryo: { name: 'Granada criogênica', slot: 'preparer' },
  charge: { name: 'Carga de demolição', slot: 'preparer' },
  mines: { name: 'Minas', slot: 'automatic', free: true },
  drone: { name: 'Drone', slot: 'automatic', free: true },
  trail: { name: 'Rastro de óleo', slot: 'automatic', free: true },
  coil: { name: 'Bobina', slot: 'automatic' },
  pulse: { name: 'Pulso criogênico', slot: 'automatic' },
  cocktail: { name: 'Coquetéis', slot: 'automatic' },
  powder: { name: 'Pólvora', slot: 'passive', free: true },
  fuse: { name: 'Pavio rápido', slot: 'passive', free: true },
  mix: { name: 'Mistura instável', slot: 'passive', free: true },
  magnet: { name: 'Ímã', slot: 'passive', free: true },
  boots: { name: 'Botas', slot: 'passive', free: true },
  vest: { name: 'Colete', slot: 'passive', free: true },
  coldblood: { name: 'Sangue frio', slot: 'passive' },
  capacitor: { name: 'Capacitor', slot: 'passive' },
  shrapnel: { name: 'Estilhaços', slot: 'passive' },
  greed: { name: 'Ganância', slot: 'passive' },
};

/// Bônus de uma partida sem oficina nem traço. É a lista completa do que `config.bonus` pode trazer.
export const BASE_BONUS = {
  hpMax: 1, // multiplica a vida máxima
  blastRadius: 1, // multiplica o raio de toda explosão
  cooldown: 1, // multiplica as recargas (0,85 = 15% mais curtas)
  pickupRadius: 1, // multiplica o alcance de coleta
  rerolls: 1, // rerrolagens na partida
  fireDuration: 1, // multiplica a duração do fogo
  groundFireImmune: false, // o fogo no chão não fere o jogador
  shockJumps: 0, // saltos de choque a mais
  shatterRadius: 1, // multiplica o raio do estilhaço
};

/// Traço: `add` soma, `mul` multiplica e `set` troca o bônus de mesmo nome.
export const CHARACTERS = {
  sapador: { name: 'Sapador', article: 'o', color: '#3d8bfd', free: true, items: ['missile', 'can'],
    trait: 'Explosões 10% maiores', mul: { blastRadius: 1.1 } },
  piromaniaca: { name: 'Piromaníaca', article: 'a', color: '#ff7a2e', free: true, items: ['flame', 'barrel'],
    trait: 'Fogo dura 50% mais, e o fogo no chão não a fere', mul: { fireDuration: 1.5 }, set: { groundFireImmune: true } },
  eletricista: { name: 'Eletricista', article: 'o', color: '#ffe14d', items: ['tesla', 'cryo'],
    trait: 'Choque dá um salto a mais', add: { shockJumps: 1 } },
  geada: { name: 'Geada', article: 'a', color: '#5fd8e6', items: ['mortar', 'cryo'],
    trait: 'Congelados estilhaçam com raio 40% maior', mul: { shatterRadius: 1.4 } },
};

/// Melhorias da oficina. Cada nível soma `step` ao bônus; `costs` tem o preço de cada nível.
export const UPGRADES = {
  hp: { name: 'Blindagem', bonus: 'hpMax', step: 0.03, about: 'de vida máxima', costs: [50, 110, 220, 360, 560] },
  blast: { name: 'Carga extra', bonus: 'blastRadius', step: 0.03, about: 'de raio das explosões', costs: [50, 110, 220, 360, 560] },
  cooldown: { name: 'Gatilho leve', bonus: 'cooldown', step: -0.03, about: 'de recarga', costs: [50, 110, 220, 360, 560] },
  pickup: { name: 'Gancho', bonus: 'pickupRadius', step: 0.03, about: 'de alcance de coleta', costs: [30, 70, 130, 220, 350] },
  reroll: { name: 'Baralho marcado', bonus: 'rerolls', step: 1, about: 'rerrolagem por partida', costs: [250, 550] },
};

/// Regras de uma partida na ameaça 1. É a lista completa do que `config.rules` pode trazer.
export const BASE_RULES = {
  zombieSpeed: 1, // multiplica a velocidade de todo zumbi
  cleanerAt: 480, // segundo em que o Faxineiro entra
  kitChance: 1, // multiplica a chance de cair kit médico
  elitesPerWave: 1, // elites que chegam juntos a cada 90 s
  furyAge: 40, // segundos vivo até a fúria
  contactDamage: 1, // multiplica o dano de contato
  bossHp: 1, // multiplica a vida dos chefes
  spawnRate: 1, // multiplica a taxa de nascimento
  colossusChain: 60, // cadeia que quebra uma placa do Colosso
};

/// Ameaça N usa as regras das linhas 1 a N. A primeira é o jogo como está no GDD.
export const THREATS = [
  { name: 'Faísca', rule: 'A horda em sua forma normal', set: {} },
  { name: 'Passo apertado', rule: 'Zumbis 10% mais rápidos', set: { zombieSpeed: 1.1 } },
  { name: 'Faxina cedo', rule: 'Faxineiros chegam aos 5:00, não aos 8:00', set: { cleanerAt: 300 } },
  { name: 'Farmácia vazia', rule: 'Metade dos kits médicos', set: { kitChance: 0.5 } },
  { name: 'Em dupla', rule: 'Dois elites por vez', set: { elitesPerWave: 2 } },
  { name: 'Pavio deles', rule: 'A fúria começa aos 30 s de vida, não aos 40 s', set: { furyAge: 30 } },
  { name: 'Mordida funda', rule: 'Contato fere 25% mais', set: { contactDamage: 1.25 } },
  { name: 'Couro grosso', rule: 'Chefes com 50% mais vida', set: { bossHp: 1.5 } },
  { name: 'Casa cheia', rule: 'Nascem 25% mais zumbis', set: { spawnRate: 1.25 } },
  { name: 'Barril de pólvora', rule: 'Cada placa do Colosso exige uma cadeia de 120, não de 60', set: { colossusChain: 120 } },
];

/// Dicas de primeira vez que o jogo guarda como vistas; os textos estão em ../tips.mjs.
export const TIP_IDS = ['chest', 'butcher', 'hive', 'colossus', 'elite', 'fire', 'ice', 'shock'];

export const BOSSES = { acougueiro: 'o Açougueiro', colmeia: 'a Colmeia', colosso: 'o Colosso' };

/// Conquistas. Toda condição de `when` olha uma única partida e todas precisam valer:
///   time, kills, bestChain, level, threat: pelo menos esse valor; levelMax: no máximo esse nível;
///   boss: venceu esse chefe; won: venceu a partida; character: jogou com esse personagem.
/// Libera um item ou personagem (`unlocks`) ou dá sucata (`scrap`). O texto da condição sai de `when`.
export const ACHIEVEMENTS = [
  // liberam conteúdo, mais ou menos na ordem em que saem
  { id: 'bobina', name: 'Ainda de pé', when: { time: 120 }, unlocks: { item: 'coil' } },
  { id: 'coqueteis', name: 'Pegou fogo', when: { bestChain: 100 }, unlocks: { item: 'cocktail' } },
  { id: 'capacitor', name: 'Aprendiz', when: { level: 15 }, unlocks: { item: 'capacitor' } },
  { id: 'criogenica', name: 'Carne de segunda', when: { boss: 'acougueiro' }, unlocks: { item: 'cryo' } },
  { id: 'estilhacos', name: 'Reação em cadeia', when: { bestChain: 150 }, unlocks: { item: 'shrapnel' } },
  { id: 'pulso', name: 'Sangue no gelo', when: { time: 420 }, unlocks: { item: 'pulse' } },
  { id: 'sangue-frio', name: 'Cabeça no lugar', when: { level: 18 }, unlocks: { item: 'coldblood' } },
  { id: 'morteiro', name: 'Limpa-trilhos', when: { kills: 25000 }, unlocks: { item: 'mortar' } },
  { id: 'tesla', name: 'Alta tensão', when: { time: 600 }, unlocks: { item: 'tesla' } },
  { id: 'eletricista', name: 'Fim da colmeia', when: { boss: 'colmeia' }, unlocks: { character: 'eletricista' } },
  { id: 'demolicao', name: 'Pavio curto', when: { bestChain: 400 }, unlocks: { item: 'charge' } },
  { id: 'ganancia', name: 'Olho grande', when: { kills: 50000 }, unlocks: { item: 'greed' } },
  { id: 'geada', name: 'Posto reaberto', when: { won: true }, unlocks: { character: 'geada' } },
  // dão sucata
  { id: 'primeira-faisca', name: 'Primeira faísca', when: { bestChain: 25 }, scrap: 30 },
  { id: 'veterano', name: 'Veterano', when: { level: 30 }, scrap: 60 },
  { id: 'mestre', name: 'Mestre de obras', when: { level: 40 }, scrap: 120 },
  { id: 'multidao', name: 'Contra a multidão', when: { kills: 100000 }, scrap: 150 },
  { id: 'apagao', name: 'Apagão', when: { bestChain: 1000 }, scrap: 200 },
  { id: 'sem-oleo', name: 'Churrasco', when: { bestChain: 250, character: 'piromaniaca' }, scrap: 80 },
  { id: 'vitoria-sapador', name: 'Serviço completo', when: { won: true, character: 'sapador' }, scrap: 100 },
  { id: 'vitoria-piromaniaca', name: 'Só sobrou cinza', when: { won: true, character: 'piromaniaca' }, scrap: 100 },
  { id: 'vitoria-eletricista', name: 'Conta de luz', when: { won: true, character: 'eletricista' }, scrap: 100 },
  { id: 'vitoria-geada', name: 'Frente fria', when: { won: true, character: 'geada' }, scrap: 100 },
  { id: 'colmeia-3', name: 'Mel amargo', when: { boss: 'colmeia', threat: 3 }, scrap: 80 },
  { id: 'cadeia-5', name: 'Sob pressão', when: { bestChain: 400, threat: 5 }, scrap: 120 },
  { id: 'ameaca-3', name: 'Tomando gosto', when: { won: true, threat: 3 }, scrap: 100 },
  { id: 'ameaca-6', name: 'Meio do pavio', when: { won: true, threat: 6 }, scrap: 200 },
  { id: 'ameaca-10', name: 'Fim do pavio', when: { won: true, threat: 10 }, scrap: 500 },
  { id: 'dieta', name: 'Dieta de sucata', when: { won: true, levelMax: 32 }, scrap: 200 },
  { id: 'hora-extra', name: 'Hora extra', when: { time: 1200 }, scrap: 150 },
];

/// Sucata de uma partida. Abates rendem a raiz quadrada, para o prêmio não disparar com o tamanho da horda.
export const SCRAP = {
  win: 150,
  // maior cadeia da partida, nas mesmas faixas do multiplicador de XP
  chain: [[400, 80], [150, 40], [60, 20], [25, 10], [10, 5]],
  // acréscimo por nível de ameaça acima do 1
  threatBonus: 0.1,
};
