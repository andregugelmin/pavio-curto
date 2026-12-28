# Arsenal variado — notas da simulação

Feito em 28/12/2026. O contrato para desenhar e dar som está no `AGENTS.md`, em "Arsenal: o que há de novo". Aqui ficam o que a página precisa ligar, as decisões e as medidas.

## O que mudou no jogo

- O personagem começa só com o par dele, que o jogador mira. Todo o resto vem por carta e dispara sozinho: até 6 armas (com as duas da mão) e 6 passivas.
- São 30 armas, 20 passivas e 15 evoluções. Antes eram 14, 10 e 8.
- Os níveis 3 e 5 de toda arma mudam o que ela faz, inclusive nas 14 antigas.
- Acabaram as cartas de troca.

## O que a página precisa ligar

**Enquanto o primeiro item não for feito, nenhuma das 26 novidades aparece nas cartas.** A página continua jogável: só com o conjunto antigo, já no modelo novo.

1. **`meta/data.mjs`, `ITEMS`:** acrescentar os 26 itens novos. A família e quem já vem liberado estão em `ARSENAL`, no `sim.mjs`, e os nomes, em `ITEMS`. O teste `meta/tests/data.test.mjs` confere a contagem por categoria (4, 4, 6, 10) e vai pedir a nova: 4, 4, 22, 20.
2. **`meta/data.mjs`, `SLOTS`:** os limites agora são 6 armas ao todo e 6 passivas (`CARRY`, no `sim.mjs`), e não 1, 1, 3 e 4 por categoria.
3. **`tests/marco3.test.mjs`:** já ajustado para 15 evoluções; os 59 testes da página passam.
4. **`hud.mjs`, `inHand`:** usar `sim.fireItem` e `sim.prepItem`. Procurar pelo `slot` pode achar uma arma automática.
5. **`render/from-sim.mjs`:** o mesmo em `GUNS`; ler a seção `arms`; e tratar `throws` de armas que não estão na mão.
6. **Ícones** dos 26 itens e das 7 evoluções novas, em `render/tools/things.mjs`. Sem eles a carta mostra a forma da categoria.
7. **Sons** dos 9 eventos novos, em `EVENT_SOUNDS`.
8. **`meta/data.mjs`, `THREATS`:** na ameaça 5, acrescentar `hordeHp: 1.2` ("Dois elites por vez, e a horda com 20% mais vida"); na 8, `hordeHp: 1.5` ("Chefes e horda com 50% mais vida"). Valores que substituem, não que somam. Sem isso as ameaças 5 e 10 ficam mais fáceis que o pedido (medidas abaixo).
9. **Dica do Colosso:** a placa só cede a uma cadeia com reações. Vale trocar o texto da primeira vez.
10. **Enciclopédia:** verbetes das armas, passivas e evoluções novas.

### Liberados desde o começo

Aspersor, Bola de piche, Brasas, Muralha de fogo, Lança de gelo, Aura gélida, Cerca elétrica, Serra, Bumerangue, Torreta, Escopeta, Campo de espinhos, Carregador, Luneta, Soro, Couraça, Fita isolante e Quebra-gelo.

### Prêmios de conquista

São propostas; os números são da sessão da página.

| Item | Conquista sugerida | Por quê |
|---|---|---|
| Nuvem de tempestade | chegar aos 8:00 | chega junto com o Capacitor, que combina com ela |
| Enxame | 40 mil abates numa partida | é a arma de quem já derruba multidões |
| Bomba-relógio | cadeia de 250 | premia quem espera para detonar |
| Feixe | vencer a primeira vez | é a arma que mais ajuda |
| Olho clínico | nível 25 | só rende com várias armas de golpe direto |
| Combustível | cadeia de 300 | só rende para quem prepara |
| Trevo | abrir três baús numa partida, se a página quiser contar isso | fala de itens e baús |
| Eco | vencer na ameaça 2 | multiplica o que já está montado |

## Decisões

- **As duas armas da mão contam nas 6.** Sobram 4 lugares, então escolher uma arma ainda fecha a porta para outra.
- **Arma de personagem que vem por carta** recarrega 1,8 vez mais devagar (o Rifle Tesla, o Galão e o Barril, 1,2). Barril e Carga automáticos já caem com o pavio aceso, porque ninguém os acenderia.
- **Placa do Colosso pede reação.** A família neutra ficou forte o bastante para 13 de 200 robôs que só atiram vencerem. Em vez de enfraquecê-la, a placa passou a exigir que um quarto do tamanho da cadeia venha de reações. Todo personagem tem um preparador na mão, então nenhuma construção trava.
- **Ímã dá XP, e Quebra-gelo vale para piche e choque.** Na primeira medida, os dois pioravam a partida de quem os pegava.
- **Poça que não faz mal precisa parecer que não faz mal.** O robô desviava das poças automáticas e se encurralava; um jogador faria o mesmo. O último campo de `puddles` é 1 nelas: vale desenhar a borda de outro jeito.
- **O óleo atrasa 10% quem está encharcado.** Antes, óleo sem detonador não ajudava em nada.
- **Regra de ameaça `hordeHp`.** Mais dano de contato, mais velocidade, fúria mais cedo e chefes com mais vida quase não mudaram a ameaça 10; mais vida da horda mudou.

## Medidas

### Cada arma sozinha

Nível 5 desde o começo, sem mira, isca nem cartas, 4 sementes. Nenhuma limpa a tela: todas acabam em morte. As que só preparam (óleo e gelo) não matam ninguém, como esperado.

| Arma | Tempo vivo | Abates por segundo | Maior cadeia | Chegou aos 15:00 |
|---|---|---|---|---|
| Lança-chamas | 5:48 (4:39 a 6:50) | 56.9 | 223 (174 a 273) | 0/4 |
| Campo de espinhos | 4:40 (4:16 a 5:03) | 46.4 | 147 (138 a 161) | 0/4 |
| Aura gélida | 3:59 (2:55 a 5:01) | 43.3 | 597 (303 a 1272) | 0/4 |
| Feixe | 3:38 (3:11 a 4:03) | 36.0 | 164 (115 a 196) | 0/4 |
| Drone | 3:25 (3:06 a 3:38) | 36.2 | 259 (164 a 443) | 0/4 |
| Lança-mísseis | 3:24 (3:17 a 3:37) | 32.4 | 113 (109 a 117) | 0/4 |
| Bomba-relógio | 3:13 (3:00 a 3:19) | 33.5 | 249 (226 a 283) | 0/4 |
| Bumerangue | 3:09 (3:03 a 3:16) | 30.8 | 134 (111 a 157) | 0/4 |
| Minas | 3:04 (2:48 a 3:12) | 31.2 | 134 (77 a 184) | 0/4 |
| Lança de gelo | 2:37 (2:23 a 2:48) | 24.5 | 223 (134 a 469) | 0/4 |
| Escopeta | 2:35 (2:29 a 2:41) | 24.8 | 90 (70 a 138) | 0/4 |
| Muralha de fogo | 2:35 (2:13 a 3:09) | 27.9 | 199 (165 a 249) | 0/4 |
| Barril | 2:31 (2:16 a 2:43) | 27.8 | 121 (87 a 147) | 0/4 |
| Morteiro | 2:24 (2:07 a 2:34) | 24.7 | 174 (162 a 187) | 0/4 |
| Bola de piche | 2:19 (2:14 a 2:31) | 19.9 | 187 (155 a 231) | 0/4 |
| Nuvem de tempestade | 2:19 (2:12 a 2:29) | 23.5 | 23 (17 a 29) | 0/4 |
| Enxame | 2:17 (1:53 a 2:42) | 22.5 | 164 (132 a 208) | 0/4 |
| Rifle Tesla | 2:11 (1:51 a 2:23) | 13.7 | 23 (22 a 24) | 0/4 |
| Cerca elétrica | 2:11 (1:51 a 2:29) | 20.5 | 132 (97 a 184) | 0/4 |
| Coquetéis | 2:08 (1:56 a 2:16) | 22.5 | 99 (82 a 118) | 0/4 |
| Carga de demolição | 2:02 (1:50 a 2:19) | 24.8 | 186 (152 a 227) | 0/4 |
| Brasas | 2:02 (1:50 a 2:15) | 21.0 | 96 (65 a 118) | 0/4 |
| Torreta | 2:02 (1:57 a 2:08) | 18.0 | 32 (31 a 32) | 0/4 |
| Serra | 1:54 (1:35 a 2:15) | 18.4 | 47 (34 a 57) | 0/4 |
| Pulso criogênico | 1:50 (1:44 a 1:57) | 0.0 | 0 (0 a 0) | 0/4 |
| Bobina | 1:44 (1:37 a 1:47) | 5.0 | 5 (5 a 5) | 0/4 |
| Granada criogênica | 1:28 (1:23 a 1:30) | 0.0 | 0 (0 a 0) | 0/4 |
| Aspersor | 1:24 (1:23 a 1:27) | 0.0 | 0 (0 a 0) | 0/4 |
| Galão de óleo | 1:22 (1:20 a 1:26) | 0.0 | 0 (0 a 0) | 0/4 |
| Rastro de óleo | 1:22 (1:21 a 1:23) | 0.0 | 0 (0 a 0) | 0/4 |

### Quanto cada item muda a taxa de vitória

Vitórias de quem começa também com o item, ameaça 1, 40 partidas cada; sem nada a mais: 43%, 11:54 de vida.

Quem é medido começa com o item e o sobe sempre que ele aparece, o que é mais do que um jogador faria. O critério pedido é não piorar mais de 15 pontos. **Com 40 partidas, uma taxa oscila uns 8 pontos para cada lado,** e a referência também: leia a coluna do tempo junto.

| Item | Vitórias | Diferença | Tempo vivo, até 15:00 | cm | fm | gm | hm |
|---|---|---|---|---|---|---|---|
| Feixe | 73% | 30 | 13:59 | 60% | 70% | 60% | 100% |
| Aura gélida | 68% | 25 | 13:42 | 50% | 80% | 60% | 80% |
| Rifle Tesla | 65% | 23 | 14:01 | 60% | 70% | 60% | 70% |
| Pavio rápido | 60% | 18 | 12:57 | 60% | 70% | 30% | 80% |
| Lança-mísseis | 55% | 13 | 13:04 | 40% | 60% | 30% | 90% |
| Rastro de óleo | 50% | 8 | 12:47 | 30% | 90% | 40% | 40% |
| Botas | 50% | 8 | 12:05 | 30% | 50% | 40% | 80% |
| Bola de piche | 50% | 8 | 11:57 | 30% | 80% | 40% | 50% |
| Soro | 50% | 8 | 12:25 | 30% | 70% | 40% | 60% |
| Bumerangue | 48% | 5 | 12:22 | 10% | 70% | 40% | 70% |
| Ímã | 45% | 3 | 11:31 | 40% | 50% | 20% | 70% |
| Granada criogênica | 45% | 3 | 11:40 | 30% | 50% | 30% | 70% |
| Bobina | 45% | 3 | 12:04 | 30% | 70% | 40% | 40% |
| Trevo | 45% | 3 | 12:07 | 20% | 50% | 50% | 60% |
| Galão de óleo | 43% | 0 | 12:07 | 40% | 70% | 40% | 20% |
| Minas | 43% | 0 | 12:36 | 10% | 50% | 70% | 40% |
| Pólvora | 43% | 0 | 12:03 | 30% | 30% | 40% | 70% |
| Pulso criogênico | 43% | 0 | 12:30 | 10% | 60% | 40% | 60% |
| Coquetéis | 43% | 0 | 11:21 | 30% | 40% | 30% | 70% |
| Aspersor | 43% | 0 | 11:29 | 40% | 70% | 10% | 50% |
| Couraça | 43% | 0 | 11:35 | 30% | 50% | 30% | 60% |
| Combustível | 43% | 0 | 12:00 | 30% | 60% | 20% | 60% |
| Sangue frio | 40% | -3 | 10:44 | 40% | 40% | 10% | 70% |
| Estilhaços | 40% | -3 | 11:50 | 30% | 40% | 20% | 70% |
| Lança de gelo | 40% | -3 | 11:41 | 30% | 60% | 10% | 60% |
| Torreta | 40% | -3 | 11:35 | 30% | 70% | 40% | 20% |
| Luneta | 40% | -3 | 11:50 | 30% | 60% | 10% | 60% |
| Eco | 40% | -3 | 11:05 | 50% | 50% | 10% | 50% |
| Carga de demolição | 38% | -5 | 11:21 | 20% | 30% | 30% | 70% |
| Muralha de fogo | 38% | -5 | 12:22 | 0% | 70% | 40% | 40% |
| Bomba-relógio | 38% | -5 | 11:03 | 20% | 60% | 20% | 50% |
| Campo de espinhos | 38% | -5 | 11:56 | 20% | 60% | 10% | 60% |
| Lança-chamas | 35% | -8 | 13:00 | 10% | 30% | 40% | 60% |
| Morteiro | 35% | -8 | 11:02 | 40% | 20% | 30% | 50% |
| Capacitor | 35% | -8 | 11:27 | 10% | 70% | 20% | 40% |
| Serra | 35% | -8 | 11:24 | 50% | 60% | 0% | 30% |
| Colete | 33% | -10 | 11:46 | 20% | 50% | 30% | 30% |
| Brasas | 33% | -10 | 11:11 | 30% | 50% | 0% | 50% |
| Cerca elétrica | 33% | -10 | 10:59 | 30% | 70% | 10% | 20% |
| Enxame | 33% | -10 | 11:29 | 20% | 40% | 40% | 30% |
| Olho clínico | 33% | -10 | 10:23 | 10% | 40% | 30% | 50% |
| Quebra-gelo | 33% | -10 | 10:46 | 50% | 20% | 10% | 50% |
| Nuvem de tempestade | 28% | -15 | 9:50 | 20% | 40% | 10% | 40% |
| Escopeta | 28% | -15 | 11:40 | 20% | 50% | 10% | 30% |
| Drone | 25% | -18 | 10:17 | 10% | 40% | 20% | 30% |
| Ganância | 25% | -18 | 11:28 | 10% | 40% | 10% | 40% |
| Carregador | 23% | -20 | 10:43 | 10% | 20% | 30% | 30% |
| Fita isolante | 23% | -20 | 9:57 | 0% | 30% | 20% | 40% |
| Barril | 20% | -23 | 11:00 | 0% | 30% | 10% | 40% |
| Mistura instável | 20% | -23 | 9:43 | 10% | 10% | 20% | 40% |

**Oito itens foram medidos outra vez, em outras 10 sementes.** Drone, Ganância, Carregador, Fita isolante, Barril e Mistura instável passaram do limite na tabela acima e foram reforçados. Nuvem e Escopeta estavam em cima dele e ficaram como eram. Com os números de agora (sem nada a mais: 35%, 11:47 de vida), nenhum passa de 15 pontos:

| Item | Vitórias | Diferença | Tempo vivo, até 15:00 | cm | fm | gm | hm |
|---|---|---|---|---|---|---|---|
| Mistura instável | 45% | 10 | 11:37 | 20% | 70% | 10% | 80% |
| Carregador | 43% | 8 | 12:28 | 20% | 50% | 50% | 50% |
| Drone | 35% | 0 | 10:59 | 20% | 40% | 30% | 50% |
| Ganância | 35% | 0 | 11:12 | 30% | 30% | 20% | 60% |
| Fita isolante | 35% | 0 | 11:24 | 20% | 50% | 40% | 30% |
| Escopeta | 33% | -3 | 11:10 | 20% | 40% | 30% | 40% |
| Nuvem de tempestade | 30% | -5 | 10:00 | 40% | 20% | 20% | 40% |
| Barril | 25% | -10 | 10:52 | 10% | 50% | 20% | 20% |

Os outros 42 não foram medidos de novo depois desse reforço. Feixe, Aura gélida e Rifle Tesla são os mais fortes, com mais de 20 pontos a favor: não quebram critério nenhum, mas são os primeiros candidatos a perder força.

### Variedade

Dois robôs do mesmo personagem que pegam cartas ao acaso têm, em média, menos de um quarto dos itens em comum, e as partidas vão de 3:14 a 16:15. **Montar com critério ainda não vence claramente mais que pegar ao acaso** (29 de 80 contra 25 de 80). O jogo está variado, mas a escolha das cartas pesa menos do que deveria. É o próximo ajuste que eu faria.
