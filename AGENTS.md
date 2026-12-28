# Pavio Curto — guia de desenvolvimento

Jogo de horda para navegador. A simulação é escrita em Blood e compilada para WebAssembly; a página só desenha e lê entrada. O design completo está em `GDD.md`: leia antes de mexer.

## Ambiente (Windows)

Blood 0.0.25 está em `%USERPROFILE%\.blood` e o LLVM 23.1.7 em `C:\Program Files\LLVM`. Em cada comando de PowerShell, comece com:

```powershell
$env:Path = "$env:USERPROFILE\.blood\bin;C:\Program Files\LLVM\bin;" + $env:Path
```

Rode os comandos a partir desta pasta. Chame `blood` por `cmd /c "blood ... 2>&1"`: no PowerShell 5.1, a saída de erro de programa nativo vira falso erro.

| Para | Comando |
|---|---|
| checar tipos e ownership | `blood check` |
| testar | `blood test` |
| compilar para o navegador | `blood build zumbis --target wasm32-unknown-unknown --emit cdylib -o web\zumbis.wasm` |
| robô de equilíbrio, repetição e tempo por quadro, sem navegador | `node web/smoke.mjs` (uns 7 minutos, com 100 sementes, em segundo plano; só o robô: `--so-robo`; evolução no tempo: `--linha`; estratégias: `--so b,c`; sementes: `--sementes 1,2,3`; configuração: `--personagem geada --ameaca 10`; outro binário: `--wasm arquivo`) |
| medir a partida de 15 minutos | `node web/smoke.mjs --marco3` (critérios nas ameaças 1, 5 e 10; minutos, em segundo plano), `--por-ameaca` (estatísticas de 1 a 10), `--ameacas 5,10` (só estas, nas duas anteriores), `--regra bossHp=2` (experimenta uma regra de ameaça), `--sozinhas` (cada arma sem mais nada), `--montagem` (montar com critério contra pegar cartas ao acaso; falha abaixo de 20 pontos), `--variedade` (o que sai, é escolhido e evolui), `--maos` (o que a cadeia do Sapador perde sem as mãos), `--perigo` (vida mínima por minuto no começo), `--sorteados 250` (baralhos sorteados, uma linha por partida, para regressão: mede os 50 itens de uma vez), `--medir-itens [ids]` (quanto um item muda a taxa de vitória), `--cheia` (só o robô; aceita `--so`, `--construcoes`, `--ameaca`, `--sem item`, `--itens livres`, `--oficina 5`) |
| servir a página | `node web/server.mjs` (porta 5173; pode já estar no ar) |

## Referência de Blood

A linguagem é nova e não está no seu treinamento. Leia antes de escrever:

- `%USERPROFILE%\.blood\share\blood\skill\SKILL.md`
- `%USERPROFILE%\.blood\share\blood\skill\references\language.md`, `errors.md`, `traps.md`
- `blood guide ffi`, `blood guide testing`, `blood map --sig 'std.f32.*'`

O código existente é o melhor exemplo do estilo que compila.

## Onde está cada coisa

| Arquivo | O que tem |
|---|---|
| `layout.blood` | posições e capacidades dos buffers, sorteio, vagas |
| `data.blood` | **tabelas de equilíbrio**: itens por nível, inimigos, curva de nível, constantes de jogo |
| `sim.blood` | início, jogador, isca e a ordem do passo (`tick`) |
| `horde.blood` | grade, anel de nascimento, reposicionamento, comportamento dos inimigos, elites, cuspe |
| `bosses.blood` | os três chefes e os ninhos: chegada, golpes, placas, divisão; vitória e modo sem fim |
| `weapons.blood` | as armas antigas: detonadores, arremessos, poças e fogo no chão, barris, minas, drone |
| `arms.blood` | o relógio e o alvo de toda arma automática, os engenhos (seção `arms`) e o golpe direto |
| `states.blood` | **os estados e o que acontece quando dois se encontram**; choque, curto-circuito, vapor |
| `hazards.blood` | **tudo que tira vida do jogador**: perigo de chão, respiro depois de um golpe, reserva e de onde veio o dano |
| `run.blood` | eventos do passo (`EV_*`) e configuração da partida (`CFG_*`) |
| `blast.blood` | explosão, disparo das reações, cadeia, mortos, partículas |
| `progress.blood` | XP no chão, itens, nível, cartas, baú e evoluções |
| `web.blood` | funções exportadas |
| `*_tests.blood` | um por assunto; o apoio comum está em `testkit_tests.blood` |
| `web/sim.mjs` | **a única cópia em JavaScript das posições dos buffers**, a classe `Sim` e os textos dos itens |
| `web/robo.mjs` | os robôs que jogam; usados pelo `smoke.mjs` e pelo console da página |
| `web/index.html` | só a marcação; os arquivos da página estão na seção "Página" |

## Página

`game.mjs` junta tudo; os outros só leem a simulação.

| Arquivo em `web/` | O que tem |
|---|---|
| `game.mjs`, `game.css` | entrada, passo fixo, cartas, baú, pausa, vitória, modo sem fim, começo e fim da partida, console `jogo` |
| `hud.mjs` | painel, contador da cadeia, barras dos chefes, textos das cartas e das evoluções |
| `markers.mjs` | setas na borda, vida dos elites, recargas no cursor |
| `autoguide.mjs`, `guide.mjs`, `novato.mjs` | a primeira partida guiada, no ataque automático e nos botões, e o jogador simulado que a testa |
| `tips.mjs`, `discover.mjs` | dicas de primeira vez; o que cada partida revela na enciclopédia |
| `feel.mjs` | tremor (tem teto; `H.shake` só avisa que houve explosão), câmera lenta e prêmio da cadeia |
| `effects.mjs` | dos eventos de reação para anéis e raios de vida curta |
| `showcase.mjs` | o fundo do menu: a partida de verdade, jogada por um robô |
| `fps.mjs` | medidor de FPS no canto; F3 ou clique abre os detalhes. Cronometra `sim.step`, `draw` e `stamp` por fora (`notas/fps-notas.md`) |
| `chest.mjs`, `loot.mjs` | a tela de sorteio do baú; o que saiu, a raridade e o ritmo (`notas/bau-notas.md`) |
| `gate.mjs` | a trava das telas que abrem no meio da ação: clique ou tecla de quem estava jogando não escolhe nada (`notas/bau-notas.md`) |
| `danger.mjs` | o que fere o jogador e quão rápido; o aviso é de `hud.mjs` (`notas/perigo-notas.md`) |
| `aim.mjs` | do cursor para o ponto do chão: mirar em qualquer parte do corpo desenhado vale pelos pés (`notas/mira-notas.md`) |
| `quality.mjs` | baixa a qualidade do desenho quando a placa não dá conta e a devolve depois (`notas/polimento-notas.md`) |
| `result.mjs` | o resultado da partida com o que a simulação não soma: baús abertos e armas evoluídas |
| `sound.mjs`, `audio/` | de cada evento para um som; as receitas dos sons e os laços das armas que ficam ligadas |
| `render/` | desenho em WebGL2; `from-sim.mjs` é o único de lá que conhece a simulação |
| `render/tools/` | a arte, modelada por código; `bake.mjs` grava as folhas em `render/art/` |
| `meta/`, `theme.css` | menus, enciclopédia (`codex.mjs`), teclas (`controls.mjs`), progresso salvo, opções; cores e fontes de tudo |

- **Evento novo** pede uma linha em `EVENT_SOUNDS` (`sound.mjs`) e, se tiver desenho, uma em `effects.mjs`. `jogo.sons()` lista o que chegou, o que tocou e o que nunca tocou; `/?sons` mostra ao vivo.
- **A arte sai de `node web/render/tools/bake.mjs`** (uns 25 s; `horde`, `world` ou `icons` refaz só uma folha). Não edite `render/art/` à mão.
- **Arma ou passiva nova:** linha em `ITEMS` de `meta/data.mjs` (família, `about`, `at3`, `at5`) e, se for o caso, em `EVOLVED`; a enciclopédia sai daí, e um teste confere os nomes com a simulação. Ícone em `items` e `evolved` de `render/tools/arsenal.mjs` (ou `ITEMS`/`EVOLVED` de `things.mjs`), com o id do item. Se for detonador, a arma na mão vai em `WEAPONS`, em `things.mjs` e em `render/renderer.mjs`. Depois rode o `bake`.
- **Engenho da seção `arms`:** uma função em `DRAW` (`render/arsenal.mjs`), com as peças 3D em `pieces` (`tools/arsenal.mjs`) e áreas, feixes e rastros em `FIELD_FS`. Som: `FIRED` ou `PLACED` em `sound.mjs`; se fica ligado, uma linha em `LOOPS` (`audio/sounds.mjs`).
- **Ver uma arma:** `jogo.dar('saw', 5)`, `jogo.dar('saw', 5, true)` já evoluída; `jogo.dar()` lista os id. A partida passa a ser de teste. `await p.vitrine(['saw', 'lance'], { evolved: true })`, do `passeio.mjs`, põe cada arma sozinha numa folha e devolve quantos ela atingiu.
- **Projétil, item de chão ou barril novo:** objeto em `THINGS` (`things.mjs`) e uma linha em `THROWS`, `PICKS` ou `BARRELS` (`renderer.mjs`). Explosão nova é uma receita em `BURSTS` (`render/fx.mjs`).
- **Inimigo novo:** figura em `render/tools/people.mjs` ou `horde.mjs`, linha em `KINDS` (`render/horde.mjs`), nome em `render/from-sim.mjs` e verbete em `meta/codex.mjs`.
- **Estado novo:** `LOOKS` (`render/horde.mjs`), `LOOK_STYLE` (`renderer.mjs`) e, se tiver forma em volta do corpo, `AURA_FS` (`shaders.mjs`). Os vetores `[15]` do shader acompanham o tamanho de `LOOKS`. Confira em `render/demo.html?vitrine`, também com `&daltonico` e `&visao=deutan`: todo estado precisa se distinguir sem a cor.
- **Cenário** fica em `render/scene.mjs` e é só visual, sem colisão.
- **Ver um momento da partida:** no console, `const p = await import('/render/tools/passeio.mjs')`; `await p.comeca(42, 100)` joga até 100 s, `p.anda(30)` segue 30 quadros, `p.ate(w => w[22] > 80)` para na cadeia, `await p.mede(10000, { items: p.SEIS, evolved: true })` mede o quadro com seis armas evoluídas.
- **Tecla nova** vira um comando em `meta/controls.mjs`; os textos usam o comando, não a tecla, porque o jogador troca.
- **`menus.finish` paga a cada chamada.** Quem vence e segue sem fim só passa por ele quando morre ou encerra; `wonLevel` guarda o nível da vitória.
- **Preço, conquista ou sucata** mudam em `meta/data.mjs`. `RITMO=1 node --test web/meta/tests/pacing.test.mjs` mostra o efeito sobre carreiras gravadas. Mudou a dificuldade do jogo? Regrave: `node web/meta/tools/carreira.mjs 12 25 1 web/meta/tests/careers.json` (minutos, em segundo plano).
- **Testes:** `node --test "web/**/*.test.mjs"`. Mudou o começo da partida ou uma arma inicial? O primeiro mostra se a lição ainda ensina.
- **Medir com a aba oculta engana:** o navegador segura os quadros. O método está em `notas/marco2-pagina-notas.md` e os números mais novos em `notas/arsenal-pagina-notas.md`. Antes, veja se outra sessão está rodando o `smoke.mjs`: ele ocupa quase todos os núcleos e deixa o quadro mais lento.

## Buffers e funções exportadas

O host aloca três buffers com `blood_alloc(bytes, 16)` e os passa a cada chamada, como ponteiro e comprimento em elementos. `Sim`, em `web/sim.mjs`, já faz isso.

| Função | Para quê |
|---|---|
| `zb_world_len()`, `zb_zombie_stride()`, `zb_ncell()` | tamanho de `w`, números por zumbi (19), células da grade |
| `zb_init(w, semente)` | começa uma partida com a configuração neutra |
| `zb_default_config(w)`, `zb_config_base()`, `zb_begin(w, semente)` | começa com configuração: escreve a neutra, diz onde ela fica para o host mudar, começa |
| `zb_tick(w, z, g, ax, ay, mx, my, botões)` | um passo de 1/60 s; mira em coordenadas do mapa; botões: 1 detonador, 2 preparador, 4 isca |
| `zb_choose(w, carta)` | escolhe a carta 0, 1 ou 2 |
| `zb_reroll(w)` | troca as cartas, uma vez por partida |
| `zb_endless(w, z)` | depois da vitória, segue no modo sem fim |
| `zb_enemy_stat(tipo, coluna)` | número da tabela de inimigos; a coluna 3 é o raio |
| `zb_item_stat(item, nível, coluna)` | número da tabela de itens |

- **`w`** (f32): cabeçalho de 400 números e depois as seções. As posições do cabeçalho são as `H_*` de `layout.blood` (em JavaScript, `H`).
- **`z`** (f32): 19 números por zumbi, com `w[H.nz]` zumbis seguidos: x, y, empurrão x e y, vida, tipo, velocidade, estado, tempo do estado, idade, origem, pavio (maior que 0 = aceso), fase, recarga do cuspe (nos outros, segundos sem alvo), marca, elite, segundos acelerado por um Uivador, e um número de cada tipo (fase do Escavador, vida cheia do chefe), segundos até o Regenerador ferido voltar a se curar. Os índices mudam quando alguém morre: não guarde referência a um zumbi entre passos.
- **`g`** (i32): 15625 células mais uma posição por zumbi que cabe em `z`. Só a simulação usa.

Seções de `w`. O início e o passo de cada uma ficam no cabeçalho a partir de `H.layout`; em JavaScript, `sim.sections.nome` traz `count`, `base` e `stride`.

| Seção | Máximo | Campos |
|---|---|---|
| `missiles` | 300 | x, y, vx, vy, vida, origem |
| `particles` | 6000 | x, y, vx, vy, vida, vida inicial, tipo (0 sangue, 1 fogo, 2 fumaça, 3 faísca) |
| `barrels` | 128 | x, y, pavio, origem, raio, dano, tipo (0 barril, 1 carga de demolição) |
| `throws` | 128 | x, y, vx, vy, tempo até cair, item (0 pedaço da Fragmentação, 1 galão, 2 barril, 14 morteiro, 15 granada, 16 carga, 19 coquetel), origem, quantas vezes já quicou |
| `flashes` | 256 | x, y, idade (some aos 0,4 s), raio |
| `puddles` | 224 | x, y, tempo restante, raio, tipo (0 galão, 1 rastro, 2 fogo no chão, 3 gelo, 4 gosma), origem, 1 se não fere nem atrasa o jogador |
| `orbs` | 512 | x, y, valor, velocidade de atração |
| `picks` | 32 | x, y, tipo (0 kit, 1 ímã, 2 tambor, 3 baú), 1 se é baú de chefe |
| `mines` | 64 | x, y, tempo até armar, vida |
| `bombs` | 16 | x, y, tempo até estourar |
| `spits` | 128 | x, y, vx, vy, vida |
| `clouds` | 64 | x, y, tempo restante, raio (vapor) |
| `shards` | 512 | x, y, vx, vy, vida, origem (passiva Estilhaços) |
| `elites` | 32 | x, y, vida, vida cheia, inimigo, modificador; refeita a cada passo |
| `bosses` | 8 | x, y, vida, vida cheia, inimigo, fase, segundos da fase, ângulo, placas; refeita a cada passo |
| `arms` | 512 | ver "Arsenal: o que há de novo" |
| `loot` | 160 | item, nível de antes, nível de depois, 1 se evoluiu; ver "Baús" |

Itens, na ordem de `H.items` (nível de 0 a 5): 0 Lança-mísseis, 1 Galão, 2 Barril, 3 Minas, 4 Drone, 5 Rastro, 6 Pólvora, 7 Pavio rápido, 8 Mistura instável, 9 Ímã, 10 Botas, 11 Colete, 12 Lança-chamas, 13 Rifle Tesla, 14 Morteiro, 15 Granada criogênica, 16 Carga de demolição, 17 Bobina, 18 Pulso criogênico, 19 Coquetéis, 20 Sangue frio, 21 Capacitor, 22 Estilhaços, 23 Ganância. Inimigos: 0 Andarilho, 1 Corredor, 2 Inflado, 3 Cuspidor. De 24 a 49, o arsenal novo, na ordem de `ITEM_IDS`.

As cartas ficam em `H.cards`, três números cada: item (50 = cura), nível que ele terá, tipo (0 novo, 1 melhoria, 3 cura). Enquanto `w[H.choosing]` for 1, `zb_tick` não faz nada.

## Marco 2: o que há de novo nos buffers e eventos

Tudo isto já está em `web/sim.mjs`: `STATE`, `ELITES`, `PUDDLE`, `PICK`, `EVENT`, `ITEMS`, `sim.sections` e `sim.info`.

**Estado do zumbi** (`Z.state`, com o tempo que resta em `Z.stateT`):

| `STATE` | Valor | O que é |
|---|---|---|
| `none`, `oil` | 0, 1 | seco, óleo |
| `fire` | 2 | em chamas: perde vida; encostado no jogador, queima aos poucos além de morder |
| `ice` | 3 | congelado: parado, não fere |
| `shock` | 4 | choque: perde vida, metade da velocidade |
| `tar` | 5 | piche: metade da velocidade e **vale como encharcado** |
| `stun` | 6 | atordoado pelo curto-circuito: parado, não fere |
| `shattering`, `plasma`, `shorting` | 8, 9, 10 | pavio aceso; o número diz a reação que vem. Com pavio aceso e estado 0, é deflagração |

- **`Z.elite`** (posição 15): 0 é zumbi comum; 1 Veloz, 2 Regenerador, 3 Explosivo, 4 Isolante, 5 Escoltado. Corpo `info.eliteSize` vezes maior. O Regenerador só se cura sem estado nenhum e depois de 3 s sem apanhar (`REGEN_WAIT`); `Z.sore` maior que 0 é essa espera.
- **`Z.cd` maior que 0**, em quem não é Cuspidor: perdido no vapor, anda sem rumo.
- **Seções novas:** `clouds`, `shards` e `elites`. Para barra de vida e seta de elite, use `elites`, sem percorrer a horda.
- **Seções que mudaram:** `barrels` ganhou o tipo (1 é a carga), `puddles` ganhou o tipo 2 (fogo no chão) e a origem, `picks` ganhou tambor (2) e baú (3), e `throws` leva o Morteiro e os Coquetéis.
- **Itens 12 a 23** são novos, e a carta de cura mudou de número; veja o arsenal.
- **Lança-chamas:** `w[H.flameOn]` é 1 enquanto o jato está aberto. O cone parte do jogador na direção `H.aim`, com o alcance da coluna 0 do item e meia abertura `info.flameAngle`. A simulação já solta partículas de fogo.
- **`w[H.inFire]`** é 1 com o jogador sobre fogo que o fere. Para a Piromaníaca é sempre 0.
- **Elites:** `w[H.eliteT]` são os segundos até a próxima leva, e `w[H.eliteMod]` o modificador já anunciado (0 fora do aviso).

| `EVENT` | Posição | `valor`; `extra` | Som sugerido |
|---|---|---|---|
| `flame` | jogador, 10 por segundo com o jato aberto | ângulo; alcance | `fire` |
| `ignite` | zumbi que pegou fogo | segundos | `fire`, baixo |
| `freeze` | zumbi que congelou | segundos | nenhum: use `cryoBlast` |
| `cryoBlast` | granada ou pulso | raio; segundos | `ice` |
| `tesla` | jogador | ângulo; comprimento do raio | `shock` |
| `arc` | de onde o choque salta (na Bobina, do jogador) | **x do destino; y do destino** | `shock` |
| `mortarBlast`, `chargeBlast` | centro | raio | `explosion`, com `radius` |
| `shortCircuit` | zumbi | | `shock` |
| `tar` | zumbi que virou piche | | nenhum |
| `vapor` | nuvem nova | raio; segundos | nenhum |
| `plasma` | zumbi | raio | `shock` |
| `superconductor` | zumbi, antes do `shatter` dele | | `shock` |
| `shatter` | zumbi que quebrou | raio | `ice` |
| `firePool` | fogo no chão | raio; segundos | `fire` |
| `eliteWarning` | jogador, 3 s antes | modificador; segundos | `eliteWarning` |
| `elite` | onde nasceu | modificador; inimigo | nenhum |
| `eliteDeath` | elite | modificador; inimigo | nenhum |
| `chest` | cada item de um baú, menos a evolução | item; nível novo (item 50 e nível 0: curou) | `levelUp` ou um novo |
| `drum` | tambor | quantos encharcou | `oilPool` |

O elite Explosivo estoura com `bloatedBlast` de raio 150. O Tambor só cai de zumbi que reagiu pelo próprio estado.

## Marco 3: o que há de novo nos buffers e eventos

Tudo já está em `web/sim.mjs`: `KIND`, `HIVELING`, `DIG`, `BOSSES`, `BOSS`, `CHARGE`, `OVER`, `EVOLUTIONS`, `PUDDLE`, `EVENT`, `sim.sections.bosses`, `sim.evolved`, `sim.radius` e `sim.endless`.

- **`w[H.over]` agora tem três valores:** 0 jogando, 1 morreu, 2 venceu. Nos dois últimos o relógio para e nada fere o jogador. `sim.result()` traz `won` e `bosses` de verdade.
- **Modo sem fim:** com `over` igual a `OVER.won`, `sim.endless()` segue a mesma partida até morrer: vida cheia, a horda em volta some, os chefes voltam a cada 5 minutos com mais vida. O resultado continua `won: true`. Chame `menus.finish` **uma vez**: ao recusar o modo sem fim ou ao morrer nele.
- **Inimigos novos** (`Z.kind`): `fat` 4, `howler` 5, `armored` 6, `cleaner` 7, `digger` 8, `nest` 9, `butcher` 10, `hive` 11, `colossus` 12 e **13, a Colmeia menor** (`HIVELING`), que fica fora de `KIND` para não quebrar a lista de aparências: acrescente `{ ...KINDS.hive, radius: ... }` no fim de `kinds`. `sim.radius(kind)` dá o raio do corpo.
- **Escavador sob o chão:** `Z.aux` 1 (andando) ou 2 (vai surgir). Não o desenhe como zumbi: só terra remexida.
- **`Z.haste` maior que 0:** acelerado por um Uivador. O passo de `z` mudou de 16 para 18; use `sim.ZS`.
- **`sections.bosses`** (campos em `BOSS`): barra de vida, seta e avisos, sem percorrer a horda. Açougueiro: em `CHARGE.aim`, desenhe a faixa da investida a partir dele, no ângulo `angle`. Colosso: `phase` 1 é o pisão armado; `plates` são as placas inteiras, e com placas ele não perde vida. `info.plateReach` é a distância em que a cadeia conta e `info.colossusChain`, o tamanho dela. **Um quarto desse tamanho precisa ser de reações**; barril ou carga plantados valem 8. Vale dizer isso ao jogador: "tiro não quebra placa, reação quebra".
- **`puddles`** ganhou os tipos 3 (gelo da Nevasca) e 4 (gosma do Gordo, que atrasa; `w[H.inGoo]`). O teto passou a 224.
- **`throws`:** o item 0 é um pedaço da Fragmentação.
- **Evoluções:** `sim.evolved(item)`; nome e passiva em `EVOLUTIONS[item]`. O baú evolui antes de subir nível.

| `EVENT` | Posição | `valor`; `extra` | Som sugerido |
|---|---|---|---|
| `bossWarning` | jogador, 5 s antes | chefe (posição em `BOSSES`); segundos | `bossWarning` |
| `boss`, `bossDeath` | chefe | chefe | um golpe grave; `chest` |
| `chargeWarning` | Açougueiro | ângulo; segundos | aviso curto |
| `charge` | Açougueiro | ângulo; distância | `explosion` baixo |
| `stompWarning`, `stomp` | Colosso | raio; segundos, no aviso | aviso; `explosion` |
| `plate` | Colosso | placas que restam | `ice` ou um novo |
| `split` | Colmeia que morreu | em quantas | `bloatedBlast` |
| `nest`, `nestDeath` | ninho | | nenhum |
| `howl` | Uivador, a cada 2 s | raio; quantos acelerou | uivo baixo |
| `clean` | Faxineiro, só se limpou alguém | raio; quantos | nenhum |
| `goo` | Gordo morto | raio; segundos | `oilPool` baixo |
| `digWarning` | onde o Escavador vai surgir | segundos | nenhum |
| `emerge` | Escavador | | nenhum |
| `evolve` | baú | item | `levelUp` ou um novo |
| `bolt` | zumbi atingido pela Tempestade | | `shock` |
| `victory` | Colosso | | novo |

A Colmeia só conta como vencida, com `bossDeath` e baú, quando as três partes morrem.

## Arsenal: o que há de novo

O personagem começa com o par dele, que o jogador mira. **Todo o resto entra por carta e dispara sozinho**, de qualquer família: até 6 armas (contando as duas da mão) e 6 passivas (`CARRY`). Um Rifle Tesla que veio por carta é automático; na mão do Eletricista, não. São 30 armas, 20 passivas e 15 evoluções. As armas novas estão em `arms.blood`.

### O que muda para a página

- **Carta de troca não existe mais** (`CARD.swap` nunca sai). A carta de cura passou do item 24 para o **50**; `sim.cards()` já trata disso.
- **Quem está na mão:** `sim.fireItem` e `sim.prepItem` (posição em `ITEMS`, ou -1). **Não procure mais pelo `slot`:** o jogador pode ter três detonadores, e só um é o da mão. Isso vale para `inHand` em `hud.mjs` e `GUNS` em `render/from-sim.mjs`.
- **Categoria nesta partida:** `sim.slot(item)` devolve `automática` para detonador e preparador que vieram por carta. `sim.cards()` já usa.
- **`about(s)` agora também lê `s(3)`, o próprio nível**, para dizer o que muda nos níveis 3 e 5. Quem chama com `k => sim.stat(item, nivel, k)` não precisa mudar nada.
- **`H.items` tem 50 posições e `H.evolved` foi para 264.** `throws` passou a 128 vagas e 8 campos: o último é quantas vezes já quicou ou respingou. `puddles` tem 7: o último é 1 quando a poça não fere nem atrasa o jogador.
- **O óleo e o fogo que caem sozinhos não atrapalham o jogador.** Só a poça que ele mirou o atrasa, e só o Napalm o queima.
- **Regra de ameaça `hordeHp`:** os menus já a usam, com 1,2 na ameaça 5 e 1,5 na 8. Com o equilíbrio novo é pouco. ZZPROPOSTA
- **Desenhe diferente a poça que não faz mal** (último campo de `puddles` igual a 1), senão o jogador desvia dela à toa.
- **`ARSENAL`**, em `sim.mjs`, traz a família de cada item novo e se ele já vem liberado. Os menus ainda não os conhecem: **enquanto não entrarem em `meta/data.mjs`, nenhum deles sai nas cartas**, porque `buildConfig` não os põe em `pool`.

### Seção `arms`: os engenhos

Uma só seção para tudo que as armas novas põem no mundo: `sim.sections.arms`, até 512, campos em `ARM`.

| Campo | O que é |
|---|---|
| `x`, `y` | centro; na Cerca, no Feixe e no Aspersor, a ponta de cá |
| `vx`, `vy` | velocidade; **na Cerca, no Feixe e no Aspersor, a distância até a outra ponta** |
| `life` | segundos restantes; nas peças permanentes não diz nada |
| `item` | posição em `ITEMS`: é por ele que se escolhe o desenho |
| `angle` | para onde aponta, em radianos |
| `radius` | tamanho do corpo ou da área; ver a tabela |
| `aux` | número próprio da arma; ver a tabela |
| `part` | 0 a peça, 1 o projétil dela (é o que separa a Torreta da bala) |

| Item | Peças em `arms` | `radius` | `aux` |
|---|---|---|---|
| `sprinkler` | a máquina; um jato do centro até (`vx`, `vy`), e os outros em ângulos iguais | alcance | quantos jatos |
| `tarball` | a bola; cresce de 1 a 1,4 vez enquanto rola | raio no começo | não use |
| `embers`, `saw` | uma peça por brasa ou lâmina, sempre presente | raio de cada uma | posição na roda |
| `lance`, `boomerang`, `shotgun`, `swarm` | um projétil por peça, `part` 1 | raio | bumerangue: volta, com ,5 quando está voltando |
| `aura` | uma, no jogador | raio da aura | |
| `storm` | uma por nuvem | raio da chuva | 0 a principal, 1 a segunda |
| `fence` | um poste; o outro fica em (`x + vx`, `y + vy`) | metade do comprimento | |
| `turret` | `part` 0 a torreta, apontada por `angle`; `part` 1 as balas | alcance; na bala, 3 | não use |
| `timebomb` | a bomba; `life` é a contagem | raio da explosão | 1 à espera da segunda explosão |
| `spikes` | o campo | raio | |
| `laser` | uma por feixe, do jogador até (`vx`, `vy`) | meia largura | 0 o que mira |

`firewall` não usa a seção: ergue poças de fogo (`puddles`, tipo 2) em linha ou em anel.

### Eventos novos

| `EVENT` | Posição | `valor`; `extra` | Som sugerido |
|---|---|---|---|
| `weapon` | jogador; na `turret`, a torreta | item; ângulo | um por arma: chiado do gelo na `lance`, zunido no `boomerang`, estampido na `shotgun`, vários assobios no `swarm`, tiro seco na `turret` (até 11 por segundo), fogo na `firewall`, algo pesado rolando na `tarball` |
| `summon` | onde a máquina ficou | item; segundos | encaixe metálico; tique da `timebomb` |
| `expire` | máquina que acabou | item; raio | desligar; estouro molhado da `tarball` |
| `strike` | zumbi | item; dano | impacto baixo, um por quadro no máximo |
| `crit` | zumbi | dano | estalo curto |
| `swarmBlast`, `timebombBlast` | centro | raio | `explosion`, com `radius` |
| `discharge` | centro da cerca, ou jogador | raio; item (`fence` choque, `aura` gelo) | `shock` ou `ice` |
| `spring` | campo de espinhos | raio | metal saltando |

- **`strike` e `crit` só saem de golpe avulso** (bala, chumbo, descarga, salto dos espinhos). Serra, Feixe, Brasas, Lança e Bumerangue ferem a cada passo e não avisam: o som deles é contínuo, enquanto a peça existir em `arms`.
- A `storm` avisa cada raio com `bolt`, e os saltos com `arc`. As armas antigas mantêm os eventos que já tinham, agora também no automático: `flame` e `tesla` saem uma vez para cada jato ou raio, com o ângulo de cada um.

### As armas

Os níveis 2 e 4 aumentam os números; os níveis 3 e 5 mudam o comportamento. Os números estão em `data.blood`, e o texto pronto de cada nível, em `ITEMS[i].about`.

| Id | Nome | Família | Forma de ataque | Nível 3 | Nível 5 | Evolução (passiva) |
|---|---|---|---|---|---|---|
| `missile` | Lança-mísseis | explosão | projétil reto | dois | três em leque | Fragmentação (Pólvora): cada explosão solta quatro |
| `mortar` | Morteiro | explosão | cai do alto | quica uma vez | quica duas | Bombardeio (Estilhaços): três por vez |
| `barrel` | Barril | explosão | armadilha; no automático já cai com o pavio aceso | dois | três | |
| `charge` | Carga de demolição | explosão | armadilha; idem | duas | três | |
| `mines` | Minas | explosão | armadilha atrás do jogador | duas | três | Campo minado (Pavio rápido): puxam os zumbis |
| `drone` | Drone | explosão | companheiro que bombardeia | duas bombas | as bombas deixam óleo | Esquadrilha (Pólvora): mais dois drones |
| `can` | Galão de óleo | óleo | poça | respinga em duas | respinga em quatro | Oleoduto (Mistura instável): a poça cresce |
| `trail` | Rastro de óleo | óleo | trilha | duas faixas | larga cargas no meio | |
| `sprinkler` | Aspersor | óleo | máquina que gira um jato | dois jatos | três, e deixa uma poça | |
| `tarball` | Bola de piche | óleo | rola, esmaga e cobre de piche | deixa rastro de óleo | arrebenta em poça | |
| `flame` | Lança-chamas | fogo | cone | outro, curto, para trás | para os três lados | Napalm (Sangue frio): fogo no chão |
| `cocktail` | Coquetéis | fogo | focos ao acaso | dois | três | |
| `embers` | Brasas | fogo | órbita larga; três | quatro | seis, e a roda abre e fecha | |
| `firewall` | Muralha de fogo | fogo | linha entre o jogador e a horda | outra às costas | anel inteiro | |
| `cryo` | Granada criogênica | gelo | área | quica uma vez | quica duas | Nevasca (Sangue frio): continua congelando |
| `pulse` | Pulso criogênico | gelo | onda em volta | outra, maior, logo depois | as ondas empurram | |
| `lance` | Lança de gelo | gelo | atravessa a fila | duas | três | Zero absoluto (Quebra-gelo): estilhaça quem já estava congelado |
| `aura` | Aura gélida | gelo | aura: congela aos poucos | na hora, quem encosta | a cada 4 s estilhaça os congelados | |
| `tesla` | Rifle Tesla | choque | raio em linha | dois | três em leque | Tempestade (Capacitor): raios em volta do alvo |
| `coil` | Bobina | choque | arco no mais próximo | dois | três | |
| `storm` | Nuvem de tempestade | choque | nuvem que segue a horda | dois raios por vez | duas nuvens | Supercélula (Luneta): chove óleo embaixo |
| `fence` | Cerca elétrica | choque | linha entre dois postes | descarrega em volta ao acabar | duas em cruz | |
| `saw` | Serra | neutra | lâminas em órbita curta; duas | três | quatro | Moedor (Carregador): varrem de perto até longe |
| `boomerang` | Bumerangue | neutra | vai e volta | dois | quatro em cruz | Vendaval (Botas): sai de novo ao voltar, três vezes |
| `turret` | Torreta | neutra | máquina que atira | cano duplo | até duas de pé | Sentinela (Fita isolante): três de pé, balas que atravessam |
| `shotgun` | Escopeta | neutra | leque curto que empurra | também para trás | o chumbo atravessa | |
| `swarm` | Enxame | explosão | mísseis que perseguem; três | cinco | oito | Praga (Eco): cada explosão solta outro |
| `timebomb` | Bomba-relógio | explosão | fica onde você estava e conta 2 s | puxa a horda antes | estoura duas vezes | |
| `spikes` | Campo de espinhos | neutra | chão que fere e atrasa | salta ao acabar | outro nasce no aglomerado | |
| `laser` | Feixe | neutra | linha contínua, que vira devagar | outro para trás | três em estrela | Prisma (Olho clínico): acende encharcados e estilhaça congelados |

**Passivas novas:** Carregador (`loader`, projéteis a mais), Luneta (`scope`, alcance e tamanho do que não explode), Olho clínico (`crit`, golpe direto triplo), Soro (`regen`), Couraça (`armor`), Fita isolante (`tape`, duração do que fica no chão), Combustível (`fuel`, dano das reações), Quebra-gelo (`icebreaker`, dano em quem está preso por gelo, piche ou choque), Trevo (`luck`, itens e baús) e Eco (`echo`, a arma dispara de novo).

### Regras do equilíbrio

Nenhuma muda o formato do buffer nem a lista de eventos. O que importa para quem mexer nas armas ou na página:

- **Cerco** (`step_siege`, em `horde.blood`): a partir de 1:15, a cada 45 s, avisa com o evento `surge` que já existia, com 6 no `valor`; o surto depois de uma cadeia usa o mesmo evento, com 5. Um aviso na tela ajudaria: hoje o evento não tem som.
- **Golpe direto fere o dobro** em quem tem estado (`READY_FACTOR`).
- **Blindado** só resiste à explosão sem estado e sem pavio. **Corredor encharcado** anda a 45% (`SLIP`).
- **Arma evoluída** recarrega na metade do tempo; Serra e Feixe ferem o dobro (`EVOLVED_RECHARGE`, `EVOLVED_POWER`).
- **Cartas:** a metade que falta de uma evolução pesa 3, um nível do que já se tem, 1,2 (`PAIR_WEIGHT`, `OWNED_WEIGHT`). **Ajudar mais por aqui, ou pelo baú, tira o valor de escolher bem:** meça com `--montagem` antes.
- **Automáticas de personagem** têm um fator de recarga cada uma (`FLAME_SLOW`, `TESLA_SLOW` e vizinhas, em `arms.blood`): mexer nele não muda a arma na mão.
- **Textos mudados em `ITEMS`:** Sangue frio, Combustível e Fita isolante ganharam um segundo efeito.

**Liberados e prêmios:** dos 26 novos, 18 já vêm liberados. Ficam para conquistas: `storm`, `laser`, `swarm`, `timebomb`, `crit`, `fuel`, `luck` e `echo`.

## Baús

O baú de elite dá 3 itens e o de chefe, 5 (`CHEST_ELITE` e `CHEST_BOSS`, em `progress.blood`). Cada item é sorteado depois de aplicar o anterior, então o mesmo pode subir duas vezes no mesmo baú, e um item pode deixar a arma pronta para o seguinte evoluir. A ordem de decisão de cada um:

1. **Evolução**, se há arma pronta e o baú ainda não evoluiu nenhuma. No máximo uma por baú; a outra pronta fica para o próximo.
2. **Nível a mais** em algo que o jogador tem ou, em um de cada cinco (`CHEST_FRESH`), **item novo**, se houver espaço e a partida o libera. O novo é sorteado sem preferência por quem completa um par.
3. **Cura** de 30, se não há mais nada a dar.

Para ler, chame `sim.chests()` depois de cada `step`. Devolve os baús abertos naquele passo, já no formato de `planLoot`, com os itens na ordem em que saíram:

```js
[{ x, y, boss: true, drops: [{ item: 0, from: 5, to: 5, evolved: true }, { item: 32, from: 2, to: 3, evolved: false }] }]
```

`item` é a posição em `ITEMS` (50, igual a `ITEMS.length`, é cura, com `from` e `to` 0); `from` 0 é item novo; o Trevo pode fazer `to` ser `from + 2`.

- **Evento `loot`**, um por baú: `valor` é quantos itens, `extra` é 1 se era de chefe. **Conte baús por ele.** Os itens ficam na seção `loot`, na ordem dos eventos, e somem no passo seguinte.
- **`chest` e `evolve` continuam**, com os mesmos campos, um para cada item. Quem contava baús por `chest` passa a contar itens.
- **No chão**, o quarto campo de `picks` diz se o baú é de chefe; o tipo continua 3 nos dois.

## Área de acerto dos projéteis

O centro fica nos pés (`x`, `y` do zumbi), e é para lá que `web/aim.mjs` aponta: não mova um sem mudar o outro.

- **Míssil de frente:** estoura no círculo do corpo, com 3 de folga. O raio é o do tipo, vezes `ELITE_SIZE` no elite.
- **Míssil de raspão:** onde ele passaria reto, vale também a beirada do desenho (`on_drawing`, em `weapons.blood`). Nos comuns, folga de 7 (`GRAZE`), vezes `ELITE_SIZE` no elite; nos chefes, uma elipse que sobe mais do que desce a partir dos pés, com as medidas de `notas/mira-notas.md`. Arte nova de chefe pede medida nova ali.
- **Bala, chumbo, lança e bumerangue:** só o círculo do corpo mais o raio do projétil.
- **Lança-mísseis com número par:** os dois do meio vão paralelos, a 14 um do outro (`TWIN_GAP`). Um alvo parado e sozinho é acertado até 900 de distância, em todos os níveis (`hits_tests.blood`).

## O que fere o jogador

Todo dano passa por `damage_player(w, quanto, HARM_*)`, em `hazards.blood`, onde estão também os números.

- **Perigo de chão** é o fogo que fere e o zumbi em chamas encostado. Vale só o pior dos dois, sem somar. Os primeiros 0,35 s não ferem; o dano começa em um quarto e chega ao cheio 1,5 s depois. O teto é 20% da vida cheia por segundo. Fora do perigo, a conta volta no mesmo ritmo.
- **Respiro:** golpe que tira 10% da vida cheia ou mais (explosão, investida, pisão) protege por 0,6 s de outros golpes e do chão. Do contato, não.
- **Reserva:** de uma vez somem no máximo 45% da vida cheia, e ela devolve 27,5% por segundo. Só pesa quando o jogador iria de cheio a morto em menos de 2 s. Vale para tudo, até o contato.
- **O que o próprio jogador põe no mundo só o fere se ele mirou:** o Napalm da mão fere, e o barril da mão jogado no botão também; os que saíram sozinhos, não. Coquetéis e Muralha nunca ferem.

Para a página:

- `sim.harm()`, depois de cada `step`: `[{ source, damage }]`, da pior fonte para a menor. `source` é um de `HARMS`: `contact`, `groundFire`, `burning` (zumbi em chamas encostado), `spit`, `explosion` ou `boss`. Vazio se nada feriu.
- `sim.killer`: a fonte do golpe final, ou `null`.
- `w[H.heat]`: segundos em perigo de chão, de 0 a 1,85. De 0,35 em diante está ferindo; antes disso já dá para avisar.
- `w[H.shieldT]`: segundos de respiro que restam.
- O sétimo campo de `puddles` é 1 no fogo que não fere: desenhe-o diferente do que fere.

## Eventos e configuração da partida

`Sim`, em `web/sim.mjs`, já cuida de tudo isto:

```js
import { Sim, EVENT } from './sim.mjs';
const sim = await Sim.create(module, semente, config);   // config: o que buildConfig devolve; opcional
sim.restart(outraSemente, outraConfig);                  // sem config, repete a da partida anterior

sim.step(entrada);
sim.eachEvent((tipo, x, y, valor, extra) => { if (tipo === EVENT.pop) ... });
sim.eventCount(EVENT.enraged);                           // total do passo, mesmo além do teto

if (sim.w[H.over]) menus.finish(sim.result());
```

**Cada passo apaga os eventos do anterior.** Com vários passos por quadro, chame `eachEvent` depois de cada `step`, junte e toque os sons uma vez por quadro. Com cartas abertas, `step` não anda e a lista fica vazia. `sim.choose` também refaz a lista: se abriu outra escolha, traz o novo `levelUp`.

São no máximo 128 eventos de cada tipo por passo, com vaga própria por tipo: mil estouros não tomam o lugar de um `death`. O que passar disso só entra em `eventCount`.

| `EVENT` | Posição | `valor`; `extra` | Som em `audio.play` |
|---|---|---|---|
| `missile` | boca do lançador | ângulo | `missile` |
| `throw` | jogador | item (1 galão, 2 barril) | `throw` |
| `oilPool` | poça do galão (a do rastro não avisa) | raio; duração | `oilPool` |
| `missileBlast`, `barrelBlast`, `droneBlast`, `bloatedBlast` | centro | raio | `explosion`, com `radius` |
| `mineBlast` | centro | raio | `mineBlast`, com `radius` |
| `pop` | zumbi que deflagrou | raio | `pop` |
| `barrelFuse` | barril | segundos até estourar | `barrelFuse`, com `duration` |
| `mineArm` | mina | | `mineArm` |
| `droneDrop` | onde a bomba vai cair | segundos até lá | `droneDrop` |
| `decoy` | isca | raio | `decoy` |
| `xp` | jogador | XP do fragmento | `xp`, com `size` |
| `medkit`, `magnet` | onde estava o item | cura, no kit | `medkit`, `magnet` |
| `hurt` | jogador | dano; vida que restou | `hurt`, com `strength` |
| `death` | jogador | quem matou, posição em `HARMS` | `death` |
| `levelUp` | jogador | nível novo | `levelUp` |
| `enraged` | zumbi | | `enraged` |
| `chainUp` | abate que passou de faixa | multiplicador novo; abates | nenhum: `audio.frame` já toca |
| `chainEnd` | último abate; só cadeias de 10 ou mais | multiplicador; abates | nenhum: `audio.frame` já toca |
| `surge` | jogador | segundos de surto | nenhum |

- **`hurt` sai a cada passo de contato**, com dano pequeno. Some o dano do quadro antes de escolher a força do som.
- **`death` vem na mesma lista do último `hurt`.** Depois dele o mundo continua andando, sem o jogador.

A configuração segue o contrato de `notas/menus-notas.md`. Vale hoje: `items`, `pool`, em `bonus` `hpMax`, `blastRadius`, `cooldown`, `pickupRadius`, `rerolls`, `fireDuration`, `groundFireImmune`, `shockJumps` e `shatterRadius`, e em `rules` `zombieSpeed`, `kitChance`, `furyAge`, `contactDamage`, `spawnRate`, `elitesPerWave`, `cleanerAt`, `bossHp`, `colossusChain` e o novo `hordeHp` (vida da horda e dos elites, sem os chefes). Todas as armas iniciais já existem. `info.furyAge` já traz o valor da partida.

### Ataque automático

Os dois ataques da mão disparam sozinhos por padrão; só a isca é manual. A configuração aceita `auto` no primeiro nível (ausente ou `true`: os dois automáticos; `false`: os dois nos botões) e, para separar, `autoFire` (detonador) e `autoPrep` (preparador), que valem mais que `auto`. Em `sim`, `auto`, `autoFire` e `autoPrep` leem e mudam a partida em curso; recomeçar volta ao que está na configuração. **Ligado, o bit do botão em `zb_tick` é ignorado; desligado, vale como sempre.**

| Na mão | No automático |
|---|---|
| Lança-mísseis, Morteiro | disparam sempre que a recarga deixa, para a mira, com ou sem alguém lá |
| Lança-chamas | abre com zumbi no alcance do cone, ou barril apagado, e fecha 0,3 s depois (`JET_HOLD`); os jatos curtos dos níveis 3 e 5 também contam |
| Rifle Tesla | dispara com zumbi no alcance e na direção da mira, com 0,1 rad de tolerância (`TESLA_LOOK`) |
| Galão, Granada criogênica | sorteia uma de 12 direções entre as que têm zumbi, e uma distância de 60 a 440; cai no zumbi daquele lado mais perto dessa distância |
| Barril, Carga | o mesmo, de 120 em diante; caem apagados, à espera do detonador |

- **Sem ninguém na faixa, o preparador não sai** e a carga fica guardada. O sorteio é o da simulação: a mesma semente repete a partida.
- **O que cai sem o jogador escolher não o pune:** o óleo não o atrasa e o barril não o fere. No botão, sim.
- As evoluções não mudam de regra: disparam junto com a arma.
- **Onde vai cair:** na seção `throws`, `x + vx * t` e `y + vy * t`, com `t` no campo 4.

`sim.result()` devolve o que `menus.finish` espera, com `won` e `bosses` de verdade e `scrap: 0`, porque não há carta de sucata.

## Notas para quem desenha


- **A câmera fica centrada no jogador, sem parar na borda do mapa.** O anel de nascimento é centrado nele; se a câmera parasse na borda, os zumbis nasceriam à vista.
- **A janela mostra no máximo 1600 × 900 do mapa** (`info.viewW` e `info.viewH`). Mostrar mais revela o anel.
- **`w` e `z` são refeitos quando a memória cresce.** Pegue `sim.w` e `sim.z` de novo depois de cada passo.
- **Clarão novo** é o que tem idade menor que 0,025: é o momento de carimbar a mancha no chão.

## O que já aprendemos

- **Sem estado global mutável.** A página aloca os buffers com `blood_alloc` e os passa a cada chamada exportada. O cabeçalho de `w` informa onde cada seção começa.
- **A memória já é exportada.** Não use `--export-memory`: quebra a ligação dos testes nativos.
- **Testes com `std.Tape` rodam num interpretador com limite de 200 milhões de passos.** Mantenha esses testes curtos (120 quadros com horda cabem).
- **Uma instrução por linha**, sem `let mut`, sem `as`: use `x.to_u64()`, `x.to_f32()`.
- **Literais de ponto flutuante** pegam o tipo do outro operando; anote um lado quando não houver.
- **`@export`** exige `ffi: Ffi { symbols: ["zb_*"] }` em `package.blood`; fatias viram ponteiro e comprimento em elementos.
- **Ler `w[i]` como argumento na mesma chamada que passa `mut w`** dá `live_view` ("cannot mutate or move `w` while a view of it is still live"). Leia para um `let` antes: `let px = w[H_PX]`.
- **`explode` acha os zumbis pela grade.** Fora do `tick`, chame `build_grid` antes, como faz `boom` nos testes. Dentro do `tick` a grade é refeita depois que a horda anda; `reap` muda os índices, então nada pode usar a grade depois dele.
- **A fila de reações é o campo de pavio do próprio zumbi** (`Z_FUSE`), sem capacidade fixa. Quem está com o pavio aceso não sai do mundo nem com vida zero, até estourar.
- **`web/sim.mjs` repete as posições de `layout.blood`** (`H`, `Z` e a ordem das seções). Mudou num, mude no outro.
- **O buffer de zumbis não tem teto:** `Sim` dobra `z` e `g` quando falta espaço. Não reintroduza capacidade fixa de zumbis.
- **O painel de navegador do app roda poucos quadros por segundo quando está oculto.** Para conferir visual, use o console da página: `jogo.avancar(n)` simula `n` quadros, desenha e para se abrir uma escolha de carta; `jogo.avancar(n, 0)` escolhe sempre a primeira; `await jogo.robo(180)` joga com o robô até os 3 minutos; `jogo.recomecar(42)` recomeça com a semente 42. `jogo.mundo()` e `jogo.zumbis()` devolvem `w` e `z` (são funções), com as posições em `jogo.H` e `jogo.Z`.
- **Projétil novo não testa só o ponto final do passo:** use `first_on_path` (para no primeiro) ou `hit_path` (atravessa, com o dano repartido pelo trecho dentro do corpo). O primeiro passo começa no jogador, senão o tiro pula quem está colado nele. Em leque com número par, use `aimed_fan`: `fan` não manda nenhum para o meio.
- **A separação entre zumbis é a parte cara do passo.** Cada metade da horda a calcula em passos alternados (`H_STEPS`): com 16 mil amontoados, o quadro caiu de 13 ms para 5,6 ms.
- **Ao mexer em `data.blood`, meça com muitas sementes.** Com 5, o acaso muda o resultado de uma estratégia em 2 partidas; por isso o padrão são 20. Para comparar variantes sem trocar o binário que a página usa, compile em outra pasta e passe `--wasm`.
- **Ao afinar números, confira depois com sementes que você não usou** (`--sementes 101,102,...`). No marco 2, dois defeitos só apareceram assim.
- **Regra que passa no teste pode nunca acontecer em jogo.** Conte o evento dela em partidas do robô, com `eventCount`.

## Regras do projeto

- Comentários, nomes de teste e textos do jogo em português. Identificadores em inglês, como no código atual.
- Toda regra de jogo nova ganha um teste em Blood.
- Antes de dar por pronto: `blood check`, `blood test`, compilar o WebAssembly, `node web/smoke.mjs` e abrir a página sem erros no console.
- Não faça commit: quem revisa e faz commit é a sessão orquestradora.
- Se uma decisão de design do `GDD.md` se mostrar errada na prática, mude o código do jeito que funciona e registre a mudança no `GDD.md` (seção 17).
- Se esbarrar em falha do compilador Blood, contorne e anote aqui em "O que já aprendemos".
