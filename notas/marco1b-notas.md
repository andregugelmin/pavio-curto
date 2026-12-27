# Marco 1b: notas para o marco 2

Desenho WebGL2, menus, progresso salvo e som ligados na página do jogo. O canvas 2D saiu.

## Quem faz o quê

| Arquivo | Papel |
|---|---|
| `web/index.html` | só marcação |
| `web/game.mjs` | entrada, passo fixo, cartas, pausa, começo e fim de partida, console `window.jogo` |
| `web/hud.mjs` | painel e cartas em HTML; só lê a simulação |
| `web/sound.mjs` | eventos da simulação para sons: `EVENT_SOUNDS` |
| `web/theme.css` | a identidade: cores, letras, botões. Menus (`meta/menus.css`) e partida (`game.css`) partem dela |
| `web/render/from-sim.mjs` | `SimFrames`: monta os quadros e interpola jogador e drone |

O laço: a cada passo, `sim.step`, `sounds.listen`, `drawer.stamp`; a cada quadro, `drawer.draw`, `hud.update`, `sounds.flush` e `audio.frame`.

## O que saber antes de mexer

- **Som novo:** uma linha em `EVENT_SOUNDS`, com o nome do evento. Evento sem linha fica mudo. `levelUp` é tocado ao abrir as cartas, e a cadeia, por `audio.frame`.
- **Interpolação:** o desenho fica até um passo (17 ms) atrás da simulação. A horda anterior fica na placa e o par é conferido pelo campo `phase`: não o mude durante a vida do zumbi.
- **O resultado usa a hora da morte.** A simulação segue 1,6 s para a morte ser vista e o relógio dela não para. Abates e cadeia desse intervalo contam.
- **Só conta progresso a partida começada pelo menu.** `jogo.recomecar` e `jogo.avancar` a partir do menu fazem partida de treino. Mas `jogo.robo` numa partida começada pelo menu paga normalmente.
- **`finishRun` é o único lugar que chama `menus.finish`**, que paga a cada chamada. Para a vitória, basta `sim.result()` devolver `won: true` e a página chamar `finishRun`.
- **Teclado:** menus e partida escutam em `window`. Quem trata a tecla chama `preventDefault`, e `onKey` ignora o que já foi tratado. Sem isso, o Esc das opções também tirava a pausa.
- **Opções novas:** `muted` (sem som) e `calm` (reduzir piscadas). `calm` tira tremor e pulsos e enfraquece os clarões; começa ligado para quem pede menos movimento no sistema.

## Medições

RX 9070 XT, 1920×1080, navegador do app. Quadro inteiro da página: um passo da simulação, desenho, painel e som, esperando a placa terminar. Horda em movimento, 200 quadros por linha.

| Zumbis | Média | 95% dos quadros | Pior |
|---|---|---|---|
| 1.000 | 0,8 ms | 1,0 ms | 3,3 ms |
| 5.000 | 1,7 ms | 1,9 ms | 2,4 ms |
| 10.000 | 3,5 ms | 4,1 ms | 4,8 ms |
| 20.000 | 10,1 ms | 12,8 ms | 13,3 ms |
| 20.000 encharcados e um míssil (70 quadros, 8.135 em cadeia) | 9,4 ms | 20,8 ms | 28,8 ms |

O orçamento de 60 quadros por segundo é 16,7 ms: só a última linha passa dele, em alguns quadros. Zumbis aqui são todos os vivos, não só os da tela.

Os quadros foram chamados em sequência, com relógio simulado de 60 Hz, porque o painel do navegador ficou em segundo plano (1 a 2 quadros por segundo). **A fluidez numa tela de verdade não foi vista.**

## Conferido

- Menu, personagem e ameaça, partida, cartas, pausa, opções, encerrar, resultado, jogar de novo, morte, resultado e menu. O progresso continua depois de recarregar. Console sem erros.
- Interpolação, comparando pixels: o fim de um passo e o começo do seguinte diferem em 5% do que muda num passo inteiro; no meio do passo a imagem fica entre as duas.
- `calm`: com a cena parada e só o relógio andando, mudam 6 a 15 mil pixels, contra 110 a 138 mil sem ele (1366×768).
- Eventos que chegaram ao som em partida: `missile`, `throw`, `oilPool`, `explosion`, `pop`, `barrelFuse`, `mineArm`, `hurt`, `xp`, `levelUp`. Os demais estão ligados, mas não foram observados.
- Perda e retorno do contexto WebGL no meio da partida: volta sozinho.
- 38 testes de `web/meta/tests`.

Capturas: `marco1b-menu.jpg`, `marco1b-cadeia.jpg`, `marco1b-nivel.jpg`, `marco1b-resultado.jpg`.

## Pendente

- **Ninguém ouviu o jogo.** Só se sabe que os sons são pedidos na hora certa.
- **Placa fraca, outros navegadores e tela acima de 60 Hz** não foram testados.
- **Vitória:** a tela existe, mas a simulação sempre devolve `won: false`.
- **Personagens com arma que ainda não existe** começam com a substituta: o menu diz Lança-chamas e a partida dá Lança-mísseis.
- **`node web/smoke.mjs` acusa duas falhas de equilíbrio** (só mísseis não morre antes dos 5:00 na maioria; a diferença de nível para preparar e detonar é menor que 3). Ele roda só a simulação, sem esta página.
