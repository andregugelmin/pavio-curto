# Marco 2, simulação: notas de entrega

Contrato dos buffers e eventos: `AGENTS.md`, seção "Marco 2". Decisões e números: `GDD.md`, seção 17, entrada 0.6. Saída completa do robô: `marco2-robo.txt`.

## Verificado

- `blood check`, `blood lint` (0 achados), `blood test` (108 de 108), WebAssembly compilado, `node web/smoke.mjs` com todos os critérios em "ok".
- 39 testes da página e dos menus. Página aberta: 2:30 jogados pelo robô de óleo, sem erro no console. As outras armas não foram jogadas na página por esta sessão.

## Robô, em três conjuntos de 20 sementes

Os números foram ajustados com o primeiro conjunto e parte dos outros dois; nenhum é totalmente cego.

| | Oficiais | 101 a 120 | 201 a 220 |
|---|---|---|---|
| Óleo e mísseis: vivos aos 5:00 | 16 | 18 | 17 |
| Barris e Lança-chamas | 16 | 16 | 12 |
| Granada e Morteiro | 15 | 17 | 17 |
| Granada e Rifle Tesla | 20 | 20 | 20 |
| XP contra o óleo: fogo, gelo, choque | 95%, 106%, 79% | 90%, 102%, 75% | 78%, 96%, 70% |
| Partidas com cadeia de 400 ou mais, de 80, preparando | 38 | 43 | 37 |
| Maior cadeia de quem só atira, em 100 partidas | 272 | 332 | 265 |
| Vivos aos 10:00: óleo, fogo, gelo, choque | 14, 0, 6, 20 | 15, 1, 4, 20 | 13, 0, 7, 20 |

A contagem de cadeias de 400 já desconta as que podem ter saído do Tambor.

## Tempo por quadro, mesma máquina, antes (d11a099) e agora

| | Antes | Agora |
|---|---|---|
| 16 mil, média e pior | 3,3 e 4,8 ms | 3,3 e 4,7 ms |
| 32 mil, média e pior | 8,8 e 10,6 ms | 8,9 e 10,5 ms |
| 32 mil encharcados que deflagram, pior | 11,9 ms | 9,8 ms (montagem da cena um pouco diferente) |

Reação gigante com 32 mil, pior quadro: curto-circuito 8,8; estilhaço 9,4; plasma 11,4; todos em chamas 11,0; vapor 10,6 ms.

## O que mudou no jeito de medir

- O "só atira" recusa cartas que preparam sozinhas (Rastro, Bobina, Pulso, Coquetéis). Antes, duas partidas "só Morteiro" passaram de 700 por causa de um Rastro que ele pegou.
- O "descuidado" ficou fora do critério de cadeia: pega sempre a carta do meio, às vezes o Rastro, e já chegou a 469.
- O robô do fogo mantém distância dos barris, e o do gelo prefere Botas e Pavio rápido.

## Pendente

- **Depois dos 5:00 as famílias são desiguais.** O critério dos 10 minutos só é cobrado do óleo; fogo quase nunca chega e choque chega sempre, o que sugere choque seguro demais.
- **Sem equilíbrio medido:** Carga de demolição, Bobina, Pulso criogênico, Coquetéis, Capacitor, Sangue frio, Estilhaços e Ganância. Têm teste de regra, mas nenhum robô os usa de propósito, e vários só entram nas cartas depois de liberados.
- **Ameaça 5** (dois elites por leva), 8 sementes, antes do último ajuste: mortes antes dos 5:00 em 3 com óleo, 7 com fogo, 7 com gelo, 0 com choque.
- **O critério "chega a menos de metade da vida"** passa nas sementes oficiais, mas fica perto do limite e falhou em conjuntos de sementes durante os ajustes.
- Para o marco 3: evoluções no baú, chefes, `cleanerAt`, `bossHp` e `colossusChain`, ainda ignorados.
