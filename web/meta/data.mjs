// Tabelas da progressão entre partidas. Ajuste de equilíbrio se faz aqui; as regras estão em rules.mjs.

/// Categorias na ordem do GDD. Detonador e preparador são o par do personagem, que o jogador mira;
/// os mesmos itens, vindos por carta, disparam sozinhos como as automáticas.
export const SLOTS = {
  detonator: { name: 'Detonador' },
  preparer: { name: 'Preparador' },
  automatic: { name: 'Automática' },
  passive: { name: 'Passiva' },
};

/// Famílias das armas: o que elas fazem com a horda. A cor é a mesma no ícone, na carta e na partida.
export const FAMILIES = {
  oil: { name: 'Óleo', color: '#9a86ff' },
  fire: { name: 'Fogo', color: '#ff7a2e' },
  ice: { name: 'Gelo', color: '#6fe0f2' },
  shock: { name: 'Choque', color: '#ffe14d' },
  blast: { name: 'Explosão', color: '#ff5a4a' },
  plain: { name: 'Impacto', color: '#c9d1d6' },
};

/// Todas as armas e passivas. `free`: já vem liberada; as outras são liberadas pela conquista que as cita em
/// `unlocks`. `about`: o que faz, para os menus; `at3` e `at5`: o que muda nesses níveis. Os números de cada
/// nível a simulação dá (sim.mjs, ITEMS), porque dependem da tabela dela.
export const ITEMS = {
  missile: { name: 'Lança-mísseis', slot: 'detonator', family: 'blast', free: true, about: 'Mísseis retos que explodem no primeiro que tocam', at3: 'dois mísseis', at5: 'três em leque' },
  flame: { name: 'Lança-chamas', slot: 'detonator', family: 'fire', free: true, about: 'Jato curto que põe fogo na horda', at3: 'outro jato para trás', at5: 'jatos para os três lados' },
  tesla: { name: 'Rifle Tesla', slot: 'detonator', family: 'shock', about: 'Raio que atravessa a fila e salta', at3: 'dois raios', at5: 'três em leque' },
  mortar: { name: 'Morteiro', slot: 'detonator', family: 'blast', about: 'Projétil que cai do alto numa área grande', at3: 'quica uma vez', at5: 'quica duas vezes' },
  can: { name: 'Galão de óleo', slot: 'preparer', family: 'oil', free: true, about: 'Poça que encharca quem pisa', at3: 'respinga em duas', at5: 'respinga em quatro' },
  barrel: { name: 'Barril', slot: 'preparer', family: 'blast', free: true, about: 'Explode com qualquer faísca, e fere você também', at3: 'dois barris', at5: 'três barris' },
  cryo: { name: 'Granada criogênica', slot: 'preparer', family: 'ice', about: 'Congela todos na área', at3: 'quica uma vez', at5: 'quica duas vezes' },
  charge: { name: 'Carga de demolição', slot: 'preparer', family: 'blast', about: 'A maior explosão, e não fere você', at3: 'duas cargas', at5: 'três cargas' },
  mines: { name: 'Minas', slot: 'automatic', family: 'blast', free: true, about: 'Ficam no chão atrás de você', at3: 'duas por vez', at5: 'três por vez' },
  drone: { name: 'Drone', slot: 'automatic', family: 'blast', free: true, about: 'Voa sobre a horda e solta bombas', at3: 'duas bombas', at5: 'as bombas deixam óleo' },
  trail: { name: 'Rastro de óleo', slot: 'automatic', family: 'oil', free: true, about: 'Óleo por onde você anda', at3: 'duas faixas', at5: 'larga cargas no meio' },
  coil: { name: 'Bobina', slot: 'automatic', family: 'shock', about: 'Choque no zumbi mais próximo', at3: 'dois alvos', at5: 'três alvos' },
  pulse: { name: 'Pulso criogênico', slot: 'automatic', family: 'ice', about: 'Onda de gelo em volta de você', at3: 'outra, maior, logo depois', at5: 'as ondas empurram' },
  cocktail: { name: 'Coquetéis', slot: 'automatic', family: 'fire', about: 'Focos de fogo na horda', at3: 'dois focos', at5: 'três focos' },
  sprinkler: { name: 'Aspersor', slot: 'automatic', family: 'oil', free: true, about: 'Máquina que gira um jato de óleo', at3: 'dois jatos', at5: 'três jatos e uma poça' },
  tarball: { name: 'Bola de piche', slot: 'automatic', family: 'oil', free: true, about: 'Rola pela horda, esmaga e cobre de piche', at3: 'deixa rastro de óleo', at5: 'arrebenta em poça' },
  embers: { name: 'Brasas', slot: 'automatic', family: 'fire', free: true, about: 'Órbita larga que põe fogo em quem encosta', at3: 'quatro brasas', at5: 'seis, e a roda abre e fecha' },
  firewall: { name: 'Muralha de fogo', slot: 'automatic', family: 'fire', free: true, about: 'Linha de fogo entre você e a horda', at3: 'outra às suas costas', at5: 'um anel inteiro' },
  lance: { name: 'Lança de gelo', slot: 'automatic', family: 'ice', free: true, about: 'Atravessa a fila e congela todos', at3: 'duas lanças', at5: 'três lanças' },
  aura: { name: 'Aura gélida', slot: 'automatic', family: 'ice', free: true, about: 'Congela aos poucos quem chega perto', at3: 'na hora, quem encosta', at5: 'estilhaça os congelados a cada 4 s' },
  storm: { name: 'Nuvem de tempestade', slot: 'automatic', family: 'shock', about: 'Segue a horda e solta raios', at3: 'dois raios por vez', at5: 'duas nuvens' },
  fence: { name: 'Cerca elétrica', slot: 'automatic', family: 'shock', free: true, about: 'Dois postes que dão choque em quem cruza', at3: 'descarrega ao acabar', at5: 'duas em cruz' },
  saw: { name: 'Serra', slot: 'automatic', family: 'plain', free: true, about: 'Lâminas que giram coladas em você', at3: 'três lâminas', at5: 'quatro lâminas' },
  boomerang: { name: 'Bumerangue', slot: 'automatic', family: 'plain', free: true, about: 'Vai e volta atravessando todos', at3: 'dois', at5: 'quatro em cruz' },
  turret: { name: 'Torreta', slot: 'automatic', family: 'plain', free: true, about: 'Fica no chão e atira sozinha', at3: 'cano duplo', at5: 'até duas de pé' },
  shotgun: { name: 'Escopeta', slot: 'automatic', family: 'plain', free: true, about: 'Leque curto de chumbo que empurra', at3: 'também para trás', at5: 'o chumbo atravessa' },
  swarm: { name: 'Enxame', slot: 'automatic', family: 'blast', about: 'Mísseis pequenos que perseguem', at3: 'cinco mísseis', at5: 'oito mísseis' },
  timebomb: { name: 'Bomba-relógio', slot: 'automatic', family: 'blast', about: 'Fica onde você estava e estoura em 2 s', at3: 'puxa a horda antes', at5: 'estoura duas vezes' },
  spikes: { name: 'Campo de espinhos', slot: 'automatic', family: 'plain', free: true, about: 'Chão que fere e atrasa', at3: 'salta ao acabar', at5: 'outro nasce na horda' },
  laser: { name: 'Feixe', slot: 'automatic', family: 'plain', about: 'Linha contínua que vira devagar', at3: 'outro para trás', at5: 'três em estrela' },
  powder: { name: 'Pólvora', slot: 'passive', free: true, about: 'Explosões maiores' },
  fuse: { name: 'Pavio rápido', slot: 'passive', free: true, about: 'Recargas mais curtas' },
  mix: { name: 'Mistura instável', slot: 'passive', free: true, about: 'Até zumbi sem óleo pode deflagrar' },
  magnet: { name: 'Ímã', slot: 'passive', free: true, about: 'Recolhe de mais longe, e cada fragmento vale mais' },
  boots: { name: 'Botas', slot: 'passive', free: true, about: 'Você anda mais rápido' },
  vest: { name: 'Colete', slot: 'passive', free: true, about: 'Mais vida máxima' },
  coldblood: { name: 'Sangue frio', slot: 'passive', about: 'Estados duram mais' },
  capacitor: { name: 'Capacitor', slot: 'passive', about: 'O choque salta mais vezes' },
  shrapnel: { name: 'Estilhaços', slot: 'passive', about: 'Mortos por explosão lançam fragmentos' },
  greed: { name: 'Ganância', slot: 'passive', about: 'O multiplicador da cadeia sobe mais cedo' },
  loader: { name: 'Carregador', slot: 'passive', free: true, about: 'Projéteis a mais em cada disparo' },
  scope: { name: 'Luneta', slot: 'passive', free: true, about: 'Mais alcance e tamanho no que não explode' },
  crit: { name: 'Olho clínico', slot: 'passive', about: 'Golpes diretos podem ferir o triplo' },
  regen: { name: 'Soro', slot: 'passive', free: true, about: 'Você se recupera aos poucos' },
  armor: { name: 'Couraça', slot: 'passive', free: true, about: 'Você sofre menos dano' },
  tape: { name: 'Fita isolante', slot: 'passive', free: true, about: 'Poças, fogo no chão e máquinas duram mais' },
  fuel: { name: 'Combustível', slot: 'passive', about: 'Reações ferem mais' },
  icebreaker: { name: 'Quebra-gelo', slot: 'passive', free: true, about: 'Mais dano em quem está preso por gelo, piche ou choque' },
  luck: { name: 'Trevo', slot: 'passive', about: 'Mais itens no chão, e baús que rendem em dobro' },
  echo: { name: 'Eco', slot: 'passive', about: 'Uma arma pode disparar de novo em seguida' },
};

/// No que cada arma do nível 5 se transforma, e com qual passiva. A simulação tem a mesma tabela (EVOLUTIONS),
/// e um teste confere as duas.
export const EVOLVED = {
  missile: { name: 'Fragmentação', passive: 'powder', about: 'Cada explosão solta quatro menores' },
  flame: { name: 'Napalm', passive: 'coldblood', about: 'O jato deixa fogo no chão' },
  tesla: { name: 'Tempestade', passive: 'capacitor', about: 'Raios caem em volta do alvo' },
  mortar: { name: 'Bombardeio', passive: 'shrapnel', about: 'Três disparos por vez' },
  can: { name: 'Oleoduto', passive: 'mix', about: 'A poça se espalha sozinha' },
  cryo: { name: 'Nevasca', passive: 'coldblood', about: 'A área continua congelando' },
  mines: { name: 'Campo minado', passive: 'fuse', about: 'As minas puxam os zumbis' },
  drone: { name: 'Esquadrilha', passive: 'powder', about: 'Três drones' },
  lance: { name: 'Zero absoluto', passive: 'icebreaker', about: 'A lança estilhaça quem já estava congelado' },
  storm: { name: 'Supercélula', passive: 'scope', about: 'Chove óleo embaixo das nuvens' },
  saw: { name: 'Moedor', passive: 'loader', about: 'As lâminas varrem de perto até longe' },
  boomerang: { name: 'Vendaval', passive: 'boots', about: 'Sai de novo ao voltar, três vezes' },
  turret: { name: 'Sentinela', passive: 'tape', about: 'Três torretas de pé, com balas que atravessam' },
  swarm: { name: 'Praga', passive: 'echo', about: 'Cada explosão solta outro míssil' },
  laser: { name: 'Prisma', passive: 'crit', about: 'O feixe acende encharcados e estilhaça congelados' },
};

/// Bônus de uma partida sem oficina nem traço. É a lista completa do que `config.bonus` pode trazer.
export const BASE_BONUS = {
  hpMax: 1, // multiplica a vida máxima
  blastRadius: 1, // multiplica o raio de toda explosão
  cooldown: 1, // multiplica as recargas (0,85 = 15% mais curtas)
  pickupRadius: 1, // multiplica o alcance de coleta
  rerolls: 1, // trocas de cartas na partida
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
  hp: { name: 'Blindagem', bonus: 'hpMax', step: 0.03, about: 'de vida máxima', costs: [50, 120, 340, 650, 1000] },
  blast: { name: 'Carga extra', bonus: 'blastRadius', step: 0.03, about: 'de raio das explosões', costs: [50, 120, 340, 650, 1000] },
  cooldown: { name: 'Gatilho leve', bonus: 'cooldown', step: -0.03, about: 'de recarga', costs: [50, 120, 340, 650, 1000] },
  pickup: { name: 'Gancho', bonus: 'pickupRadius', step: 0.03, about: 'de alcance de coleta', costs: [30, 70, 220, 400, 640] },
  reroll: { name: 'Baralho marcado', bonus: 'rerolls', step: 1, about: 'troca de cartas por partida', costs: [350, 950] },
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
  hordeHp: 1, // multiplica a vida de todo zumbi comum
  spawnRate: 1, // multiplica a taxa de nascimento
  colossusChain: 60, // cadeia que quebra uma placa do Colosso
};

/// Ameaça N usa as regras das linhas 1 a N. A primeira é o jogo como está no GDD.
export const THREATS = [
  { name: 'Faísca', rule: 'A horda em sua forma normal', set: {} },
  { name: 'Passo apertado', rule: 'Zumbis 10% mais rápidos', set: { zombieSpeed: 1.1 } },
  { name: 'Faxina cedo', rule: 'Faxineiros chegam aos 5:00, não aos 8:00', set: { cleanerAt: 300 } },
  { name: 'Farmácia vazia', rule: 'Metade dos kits médicos', set: { kitChance: 0.5 } },
  { name: 'Em dupla', rule: 'Dois elites por vez, e a horda com 20% mais vida', set: { elitesPerWave: 2, hordeHp: 1.2 } },
  { name: 'Pavio deles', rule: 'A fúria começa aos 30 s de vida, não aos 40 s', set: { furyAge: 30 } },
  { name: 'Mordida funda', rule: 'Contato fere 25% mais', set: { contactDamage: 1.25 } },
  { name: 'Couro grosso', rule: 'Chefes e horda com 50% mais vida', set: { bossHp: 1.5, hordeHp: 1.5 } },
  { name: 'Casa cheia', rule: 'Nascem 25% mais zumbis', set: { spawnRate: 1.25 } },
  { name: 'Barril de pólvora', rule: 'Cada placa do Colosso exige uma cadeia de 120, não de 60', set: { colossusChain: 120 } },
];

/// Dicas de primeira vez que o jogo guarda como vistas; os textos estão em ../tips.mjs.
export const TIP_IDS = ['chest', 'butcher', 'hive', 'colossus', 'evolve', 'elite', 'arsenal', 'fire', 'ice', 'shock'];

export const BOSSES = { acougueiro: 'o Açougueiro', colmeia: 'a Colmeia', colosso: 'o Colosso' };

/// Conquistas. Toda condição de `when` olha uma única partida e todas precisam valer:
///   time, kills, bestChain, level, threat: pelo menos esse valor; levelMax: no máximo esse nível;
///   chests: baús abertos; evolutions: armas que evoluíram; evolution: esta arma evoluiu;
///   boss: venceu esse chefe; won: venceu a partida; character: jogou com esse personagem.
/// Libera um item ou personagem (`unlocks`) ou dá sucata (`scrap`). O texto da condição sai de `when`.
export const ACHIEVEMENTS = [
  // liberam conteúdo, mais ou menos na ordem em que saem
  { id: 'bobina', name: 'Ainda de pé', when: { time: 240 }, unlocks: { item: 'coil' } },
  { id: 'coqueteis', name: 'Pegou fogo', when: { bestChain: 300 }, unlocks: { item: 'cocktail' } },
  { id: 'capacitor', name: 'Aprendiz', when: { level: 15 }, unlocks: { item: 'capacitor' } },
  { id: 'criogenica', name: 'Carne de segunda', when: { boss: 'acougueiro' }, unlocks: { item: 'cryo' } },
  { id: 'pulso', name: 'Sangue no gelo', when: { time: 420 }, unlocks: { item: 'pulse' } },
  { id: 'estilhacos', name: 'Reação em cadeia', when: { bestChain: 700 }, unlocks: { item: 'shrapnel' } },
  { id: 'sangue-frio', name: 'Cabeça no lugar', when: { level: 20 }, unlocks: { item: 'coldblood' } },
  { id: 'trevo', name: 'Caça ao tesouro', when: { chests: 3 }, unlocks: { item: 'luck' } },
  { id: 'nuvem', name: 'Tempo fechado', when: { time: 480 }, unlocks: { item: 'storm' } },
  { id: 'morteiro', name: 'Limpa-trilhos', when: { kills: 40000 }, unlocks: { item: 'mortar' } },
  { id: 'bomba-relogio', name: 'Contagem regressiva', when: { bestChain: 1000 }, unlocks: { item: 'timebomb' } },
  { id: 'enxame', name: 'Colmeia de aço', when: { kills: 90000 }, unlocks: { item: 'swarm' } },
  { id: 'tesla', name: 'Alta tensão', when: { time: 780 }, unlocks: { item: 'tesla' } },
  { id: 'eletricista', name: 'Fim da colmeia', when: { boss: 'colmeia' }, unlocks: { character: 'eletricista' } },
  { id: 'olho-clinico', name: 'Mão firme', when: { level: 32 }, unlocks: { item: 'crit' } },
  { id: 'combustivel', name: 'Tanque cheio', when: { bestChain: 1600 }, unlocks: { item: 'fuel' } },
  { id: 'feixe', name: 'Salto de qualidade', when: { evolutions: 2 }, unlocks: { item: 'laser' } },
  { id: 'demolicao', name: 'Pavio curto', when: { bestChain: 2400 }, unlocks: { item: 'charge' } },
  { id: 'ganancia', name: 'Olho grande', when: { kills: 250000 }, unlocks: { item: 'greed' } },
  { id: 'geada', name: 'Posto reaberto', when: { won: true }, unlocks: { character: 'geada' } },
  { id: 'eco', name: 'De novo, de novo', when: { won: true, threat: 5 }, unlocks: { item: 'echo' } },
  // dão sucata
  { id: 'primeira-faisca', name: 'Primeira faísca', when: { bestChain: 25 }, scrap: 30 },
  { id: 'veterano', name: 'Veterano', when: { level: 34 }, scrap: 60 },
  { id: 'mestre', name: 'Mestre de obras', when: { level: 40 }, scrap: 120 },
  { id: 'multidao', name: 'Contra a multidão', when: { kills: 280000 }, scrap: 150 },
  { id: 'apagao', name: 'Apagão', when: { bestChain: 3500 }, scrap: 200 },
  { id: 'sem-oleo', name: 'Churrasco', when: { bestChain: 1000, character: 'piromaniaca' }, scrap: 80 },
  { id: 'arsenal', name: 'Arsenal completo', when: { evolutions: 3 }, scrap: 150 },
  { id: 'evolui-serra', name: 'Moedor de carne', when: { evolution: 'saw' }, scrap: 80 },
  { id: 'evolui-bumerangue', name: 'Vai, volta e vai', when: { evolution: 'boomerang' }, scrap: 80 },
  { id: 'evolui-nuvem', name: 'Olho do furacão', when: { evolution: 'storm' }, scrap: 80 },
  { id: 'evolui-enxame', name: 'Sem repelente', when: { evolution: 'swarm' }, scrap: 80 },
  { id: 'evolui-feixe', name: 'Aula de óptica', when: { evolution: 'laser' }, scrap: 80 },
  { id: 'vitoria-sapador', name: 'Serviço completo', when: { won: true, character: 'sapador' }, scrap: 100 },
  { id: 'vitoria-piromaniaca', name: 'Só sobrou cinza', when: { won: true, character: 'piromaniaca' }, scrap: 100 },
  { id: 'vitoria-eletricista', name: 'Conta de luz', when: { won: true, character: 'eletricista' }, scrap: 100 },
  { id: 'vitoria-geada', name: 'Frente fria', when: { won: true, character: 'geada' }, scrap: 100 },
  { id: 'colmeia-3', name: 'Mel amargo', when: { boss: 'colmeia', threat: 3 }, scrap: 80 },
  { id: 'cadeia-5', name: 'Sob pressão', when: { bestChain: 1200, threat: 5 }, scrap: 120 },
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
