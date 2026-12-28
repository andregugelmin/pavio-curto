# Baú com sorteio

A simulação sorteia e aplica; a tela só revela. `web/loot.mjs` tem a lógica (leitura dos eventos, raridade, roteiro, resumo), `web/chest.mjs` a tela, `web/tests/loot.test.mjs` os testes. Capturas: `bau-*.jpg`.

## Como anda

- A tampa treme e abre, as colunas giram e param uma a uma, com espera 20% maior a cada parada. A evolução para sempre por último, com 0,9 s a mais de giro, e toma a tela por 2 s.
- Duração até o resumo: elite 3 s, chefe 4 s; com uma evolução, cerca de 6 s e 8 s.
- Raridade é o que o jogador ganhou: cinza, nível a mais; azul, arma ou passiva nova; dourado, chegou ao nível 5; laranja, evolução.
- Clique em qualquer lugar, Enter, Espaço ou Esc: girando, mostra tudo; no fim, fecha. Cada fase começa travada (abaixo).
- Reduzir piscadas: nada gira, treme nem solta faísca; os itens aparecem um a cada 0,45 s.

`jogo.bau([['saw', 3], ['luck', 1], ['missile', 'evolve']], true)` mostra um baú de chefe sem mexer na partida e devolve a tela; `.at(2)` leva a animação ao segundo 2.

## Sons pedidos (para a sessão de som)

| nome | quando | opções |
|---|---|---|
| `chest` | a tela abre, tampa fechada (já existe) | |
| `lootSpin` | a tampa abriu e as colunas giram | `columns`; `seconds`, até a última parar |
| `lootStop` | cada coluna que para | `step`, de 0 em diante; `rarity`, de 0 (nível a mais) a 3 (evolução) |
| `lootEvolve` | o destaque da evolução | |
| `lootEnd` | o resumo | `rarity`, a maior do baú |

Vão por `log.play`, como os sons das cartas. O que ainda não existe em `SOUNDS` não quebra: `lootStop` usa `cardPick`, `lootEvolve` usa `evolve`, os outros calam (`SPARE`, em `game.mjs`). Quando os sons entrarem, passam a tocar sem mudar a página. Ao pular, só `lootEnd` toca, e um `lootSpin` em curso precisa calar nele: a página não tem como parar um som.

## Falta ligar à simulação

Hoje um baú dá um item só e o evento não diz se era de chefe, então todos aparecem como de elite. O ponto de ligação é um só: `readChests`, em `loot.mjs`, que devolve `[{ boss, drops: [{ item, from, to, evolved }] }]`. Também conferir `result.mjs`, que conta baús por evento `chest`, e a dica do baú em `tips.mjs`, que fala em uma arma só.

## A trava de clique (`web/gate.mjs`)

Vale para cartas, troca de cartas, baú, vitória, pausa e o resultado depois da morte. Capturas: `trava-*.jpg`.

- Só escolhe o clique ou a tecla que começou com a tela acesa. O que já estava apertado não vale, nem repetindo.
- A tela entra apagada e acende depois de 0,45 s. Cada clique nesse tempo recomeça a espera, até 1,2 s no total: quem atira clicando sem parar continua clicando por reflexo.
- Na pausa, o Esc passa sempre.
- De volta à partida, o botão ainda apertado não atira nem arremessa; só um aperto novo.
- Tela nova que abra no meio da ação chama `gate.close()` ao abrir e `resume()` ao fechar. Não precisa de mais nada: a trava ouve a janela antes de todos.

`web/tests/clique.test.mjs` abre a página no Edge ou no Chrome sem janela e usa cliques e teclas de verdade; sem navegador instalado, é pulado. Leva cerca de 12 s (a primeira abertura do Edge pode passar de um minuto).
