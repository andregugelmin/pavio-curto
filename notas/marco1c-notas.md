# Marco 1c — segunda rodada da simulação

Como usar os eventos e a configuração: `AGENTS.md`, seção "Eventos e configuração da partida". Decisões e números: `GDD.md`, seção 17, versão 0.5. Saída do robô: `marco1c-robo.txt`.

## Do contrato dos menus, aceito e ignorado por enquanto

- **`bonus`:** `fireDuration`, `groundFireImmune`, `shockJumps`, `shatterRadius`.
- **`rules`:** `cleanerAt`, `elitesPerWave`, `bossHp`, `colossusChain`. Por isso as ameaças 3, 5, 8 e 10 ainda não mudam nada.
- **`pool`:** `flame`, `tesla`, `mortar`, `cryo`, `charge`, `coil`, `pulse`, `cocktail`, `coldblood`, `capacitor`, `shrapnel`, `greed`.
- **`items`:** o mesmo, com substituta (`STAND_IN` em `web/sim.mjs`). Quando a arma existir, ponha o id em `ITEM_IDS` e tire de `STAND_IN`.
- **Resultado:** `won` é sempre `false`, `bosses` é vazio e `scrap` é 0.

## O que saber

- **Bônus novo na simulação:** uma constante `CFG_*` em `run.blood`, a posição em `CFG_BONUS` ou `CFG_RULES` de `web/sim.mjs` e o uso com `cfg(w, ...)`.
- **Evento novo:** uma constante `EV_*` no fim da lista, `N_EVENTS` e o nome em `EVENT_NAMES`, na mesma ordem.
- **O robô joga com a configuração real dos menus:** Sapador, sem oficina, ameaça 1. O Sapador tem explosões 10% maiores; `zb_init` e `jogo.robo` sem configuração são neutros.
- **O critério de "menos de metade da vida" depende da amostra.** Nas 5 sementes antigas sozinhas ele falha (2 de 5); em 20, são 14 de 18 sobreviventes. Por isso o padrão passou a 20.

## Pendente

- **Depois dos 5 minutos o robô morre bastante:** em partidas de 8 minutos, cerca de metade. Sem elites, chefes nem armas novas, ninguém ajustou esse trecho.
- **Ameaça 10 com o conteúdo atual:** o robô que prepara e detona morre antes dos 5:00 em 4 de 5, contra 2 de 20 na ameaça 1. Medido com a Piromaníaca e a Geada, antes do último ajuste da curva.
- **O "descuidado" é um robô:** decide 2,5 vezes por segundo, recua do que está perto e pega sempre a carta do meio. Falta ver uma pessoa iniciante jogar.
