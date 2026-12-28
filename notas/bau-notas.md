# Baú com sorteio

A simulação sorteia e aplica; a tela só revela, a partir de `sim.chests()` (seção "Baús" do `AGENTS.md`). `web/loot.mjs` tem a lógica (raridade, roteiro, contagem), `web/chest.mjs` a tela. Capturas de uma partida real: `bau-real-chefe.jpg` e `bau-real-elite.jpg`; a de `bau-real-evolucao.jpg` é de demonstração, com `jogo.bau`. As outras `bau-*.jpg` são da versão antiga.

## Como anda

- Elite: 3 colunas, 2,95 s até o resumo; 4,95 s com evolução.
- Chefe: 5 colunas, 6,41 s; 7,66 s com evolução. A tela escurece, o baú cai no meio dela, treme cada vez mais com luz saindo pela fresta e abre em 1,33 s. Moedas e papel picado aumentam a cada parada; a última coluna demora 0,85 s a mais, com as outras apagadas. No fim, a contagem do que foi ganho sobe de 0.
- O ritmo dos dois está em `PACE`, em `loot.mjs`. A tampa do chefe abre 0,88 s depois da batida porque é quando o som `chest` a abre: mudou um, mude o outro.
- A evolução para sempre por último e toma a tela por 1,5 s; no de chefe, com tremor e chuva.
- O tremor segue a força escolhida nas opções.
- No chão, o baú de chefe é 1,7 vez maior.
- Raridade é o que o jogador ganhou: cinza, nível a mais; azul, arma ou passiva nova; dourado, chegou ao nível 5; laranja, evolução.
- Clique em qualquer lugar, Enter, Espaço ou Esc: girando, mostra tudo; no fim, fecha. Cada fase começa travada (abaixo).
- Reduzir piscadas: nada gira, treme, cai nem solta faísca; os itens aparecem um a cada 0,45 s.

`jogo.bau([['saw', 3], ['luck', 1], ['missile', 'evolve']], true)` mostra um baú de chefe sem mexer na partida e devolve a tela; `.at(2)` leva a animação ao segundo 2.

## Sons

Todos já existem; não falta nenhum. `chest` leva `size` (1 elite, 2 chefe) e, no de chefe, toca quando o baú bate no chão, não quando a tela abre.

| nome | quando | opções |
|---|---|---|
| `chest` | o baú chega, tampa fechada | `size` |
| `lootSpin` | a tampa abriu e as colunas giram | `columns`; `seconds`, até a última parar |
| `lootStop` | cada coluna que para | `step`, de 0 em diante; `rarity`, de 0 (nível a mais) a 3 (evolução) |
| `lootEvolve` | o destaque da evolução | |
| `lootEnd` | o resumo | `rarity`, a maior do baú |

Ao pular, só `lootEnd` toca, e um `lootSpin` em curso precisa calar nele: a página não tem como parar um som.

## Conferido

- `web/tests/bau.test.mjs` joga na página, com o robô, até o primeiro baú de elite e o primeiro de chefe, e compara a tela com os níveis de antes e de depois. O robô leva vida a mais para chegar vivo ao chefe; o baú segue a regra normal. `CAPTURAS=pasta` guarda as fotos.
- Fora da página, com vida normal: 59 baús em 10 partidas (49 de elite, 10 de chefe), com 18 evoluções, 11 itens novos, 24 níveis duplos do Trevo e 4 curas. A lista bateu com os níveis em todos.

## A trava de clique (`web/gate.mjs`)

Vale para cartas, troca de cartas, baú, vitória, pausa e o resultado depois da morte. Capturas: `trava-*.jpg`.

- Só escolhe o clique ou a tecla que começou com a tela acesa. O que já estava apertado não vale, nem repetindo.
- A tela entra apagada e acende depois de 0,45 s. Cada clique nesse tempo recomeça a espera, até 1,2 s no total: quem atira clicando sem parar continua clicando por reflexo.
- Na pausa, o Esc passa sempre.
- De volta à partida, o botão ainda apertado não atira nem arremessa; só um aperto novo.
- Tela nova que abra no meio da ação chama `gate.close()` ao abrir e `resume()` ao fechar. Não precisa de mais nada: a trava ouve a janela antes de todos.

`web/tests/clique.test.mjs` abre a página no Edge ou no Chrome sem janela e usa cliques e teclas de verdade; sem navegador instalado, é pulado. Leva cerca de 12 s (a primeira abertura do Edge pode passar de um minuto).
