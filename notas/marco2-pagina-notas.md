# Marco 2, parte da página

A página ensina o jogo, mostra as reações e os elites e abre baús. Medido em 27/12 numa RX 9070 XT.

## O que existe

- **Primeira partida guiada** (`guide.mjs`): andar, preparar, isca, esperar, detonar. Uma instrução por vez, que some quando a ação é feita. Enquanto a tela manda esperar, o detonador fica travado; solta com menos de metade da vida ou depois de 50 s. Acaba na primeira cadeia de 25 e grava `prefs.tips = false`. Para rever: Opções, "Dicas na próxima partida".
- A lição só existe para Lança-mísseis ou Lança-chamas com Galão ou Barril (`canGuide`), que é o que os dois personagens liberados têm. Eletricista e Geada não têm lição.
- **Cadeia** (`feel.mjs`): contador que cresce e muda de cor por faixa, barra até a próxima, tremor com a raiz dos abates, câmera a um quarto da velocidade por 0,45 s ao passar de 150, e o XP a mais no fim. "Reduzir piscadas" tira o tremor e o salto do contador; a câmera lenta continua.
- **Avisos** (`markers.mjs`): setas para elite, baú e o kit mais próximo (só com vida incompleta), nome e vida em cima do elite, três arcos de recarga no cursor.
- **Reações** (`effects.mjs` e `render/`): cada uma tem forma e cor próprias. O pavio aceso muda de cor conforme a reação que vem: laranja deflagra, azul estilhaça, magenta é plasma, amarelo é curto-circuito.
- **Baú**: tela com o item, o nível e o antes e depois. O jogo para até o jogador continuar. Se um nível sobe junto, as cartas esperam.
- **Ganância** encurta também a barra e o texto do contador, e o tom do som.

## Medições

Quadro inteiro (simulação, painel, desenho e espera da placa), 1920 × 1080. "Reagindo" é um caso extremo montado: vida altíssima e estados repostos a cada 15 passos.

| Horda | Média | 95% abaixo de | Pior |
|---|---|---|---|
| 1.000 | 0,6 ms | 0,8 ms | 1,0 ms |
| 10.000 | 2,6 ms | 3,8 ms | 4,2 ms |
| 20.000 | 6,4 ms | 8,4 ms | 11,7 ms |
| 10.000 reagindo (6.216 vivos no fim) | 3,3 ms | 5,0 ms | 7,3 ms |
| 20.000 reagindo (16.280 vivos no fim) | 7,0 ms | 10,4 ms | 12,7 ms |

O limite para 60 quadros por segundo é 16,7 ms. Só esta placa foi medida. Com a aba oculta o navegador segura os quadros: a medição guarda a função `frame` passada a `requestAnimationFrame`, chama em sequência com relógio de 60 Hz e espera a placa com `gl.readPixels`.

Primeira cadeia de 25 com um novato simulado, 40 sementes (`SEMENTES=40 node --test web/tests/guide.test.mjs`):

| Personagem | Com guia | Sem guia |
|---|---|---|
| Sapador | 40 de 40, mediana 11,1 s, pior 46,9 s | 36 de 40, mediana 45,1 s |
| Piromaníaca | 40 de 40, mediana 10,0 s, pior 12,5 s | 39 de 40, mediana 42,0 s |

O novato é um programa que obedece à tela com atraso e mira ruim (`novato.mjs`). Nenhuma pessoa testou.

## Sons

São 33: os 24 de antes e mais 9 (`tesla`, `shatter`, `shortCircuit`, `plasma`, `vapor`, `tar`, `drum`, `chest`, `eliteDeath`). Vi 32 serem pedidos pelo evento certo. **`bossWarning` não dispara**, porque ainda não há chefe. A verificação de `audio/demo.html` passou nas 57 linhas, mas ninguém ouviu os sons.

Para conferir: `http://localhost:5173/?sons`, ou no console `jogo.sons()` e `jogo.sons.painel()`.

## Console

`jogo.novato(parar, segundos)` joga obedecendo às dicas; `jogo.guia()` liga a lição; `jogo.bau(item, nivel)` mostra a tela do baú sem mexer na partida. `jogo.avancar(n)` para também quando abre um baú; com o segundo argumento, passa direto.

## Falta

- Aviso e desenho de chefe, e evoluções no baú, quando a simulação tiver.
- Em `web/smoke.mjs`, "Contrato dos menus" ainda exige o Lança-mísseis de todo personagem e por isso falha com a Piromaníaca.
- Ver em movimento a câmera lenta e o tremor, conferidos só por números, e em partida os elites que não são o Escoltado.
- Teste com pessoas e em placa integrada.
