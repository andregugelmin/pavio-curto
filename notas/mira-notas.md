# Mira: o míssil que atravessava os zumbis

Duas causas. A primeira era da página e está consertada. A segunda é da simulação e continua.

## Causa 1, na página (consertada)

O corpo é desenhado em pé, para cima a partir dos pés; a simulação acerta num círculo em volta dos pés. O cursor virava o ponto do chão logo abaixo dele, então mirar no peito mandava o tiro por trás do zumbi, fora do círculo. Atirando para cima ou para baixo a linha ainda cruzava os pés; de lado, passava direto. Além disso o míssil é desenhado 12 acima do chão, e parecia varar a cabeça.

Medido com a simulação, um inimigo parado, a 120 e 250 de distância, atirando de lado e na diagonal (`node web/tests/mira-medida.mjs`). Pés, tronco e cabeça são a mira antiga; a última coluna é a nova, também por cima e por baixo.

| inimigo | desenhado acima dos pés | raio de acerto do míssil | pés | tronco | cabeça | depois, em qualquer parte |
|---|---|---|---|---|---|---|
| walker | 33 | 11 | 100% | 50% | 0% | 100% |
| runner | 27 | 9 | 100% | 50% | 0% | 100% |
| bloated | 29 | 15 | 100% | 97% | 19% | 100% |
| spitter | 37 | 12 | 100% | 50% | 0% | 100% |
| fat | 40 | 18 | 100% | 81% | 19% | 100% |
| howler | 40 | 12 | 100% | 38% | 0% | 100% |
| armored | 40 | 13 | 100% | 50% | 0% | 100% |
| cleaner | 36 | 12 | 100% | 53% | 0% | 100% |
| digger | 31 | 12 | 100% | 66% | 3% | 100% |
| nest | 26 | 25 | 100% | 100% | 97% | 100% |
| butcher | 82 | 37 | 100% | 91% | 34% | 100% |
| hive | 76 | 45 | 100% | 100% | 50% | 100% |
| colossus | 100 | 53 | 100% | 100% | 50% | 100% |
| hiveling | 47 | 29 | 100% | 100% | 50% | 100% |

### O que mudou

- `web/aim.mjs`: sobre um corpo desenhado (o da frente, se houver vários) ou um barril, a mira vale pelos pés dele. No vazio, arremesso, morteiro e isca caem no cursor; tiro reto passa por ele.
- Vale para todas as armas miradas, porque muda só o ponto entregue a `sim.step`. Testado com míssil, raio, chamas, morteiro e granada; galão e isca usam o mesmo ponto.
- Míssil, raio e jato são desenhados na mesma altura, 14, o meio do andarilho (`SHOT_HEIGHT`).
- Cursor: um ponto no centro; sobre um corpo ele fica laranja e um anel aparece nos pés de quem vai levar o tiro.
- As medidas dos corpos (`top`, `under`, `wide`) estão em `KINDS`, em `render/horde.mjs`. Arte nova com outra altura pede medida nova.
- Custo: 0,19 ms por consulta com 19 mil zumbis, duas por quadro.

Testes: `web/tests/aim.test.mjs` (todos os inimigos, seis direções, três alturas) e `web/tests/mira.test.mjs` (página, mouse de verdade). Com a mira antiga, o da página falha no peito e na cabeça, dos dois lados. Capturas: `mira-antes.jpg` e `mira-depois.jpg`, o mesmo clique na cabeça.

## Causa 2, na simulação (falta)

**O leque de dois mísseis abre em volta do alvo.** Nos níveis 3 e 4, `fan(k, 2, 0.16)` manda um tiro 0,08 rad para cada lado e nenhum para o meio. Num andarilho sozinho, com a mira exata nos pés:

- nível 1: 80: 100%   120: 100%   200: 100%   300: 100%   400: 88%   550: 63%
- nível 2: 80: 100%   120: 100%   200: 100%   300: 100%   400: 88%   550: 63%
- nível 3: 80: 100%   120: 100%   200: 9%   300: 0%   400: 6%   550: 6%
- nível 4: 80: 100%   120: 100%   200: 9%   300: 0%   400: 6%   550: 6%
- nível 5: 80: 100%   120: 100%   200: 100%   300: 100%   400: 100%   550: 75%

A partir de uns 140 de distância os dois passam um de cada lado. Subir a arma do nível 2 para o 3 piora a pontaria. Em horda cheia não se nota; com zumbis esparsos, chefes de longe ou no começo, sim. Sugestão: com número par, sair em paralelo, 6 a 8 para cada lado, como diz o comentário de `fire_missile` ("dois lado a lado"), ou um dos dois ir reto. O raio usa o mesmo `fan`, com 0,24; não medi o dele. O Carregador também pode deixar o número de tiros par.

**Desvio sorteado.** `one_missile` soma até 0,03 rad. Passa do raio do andarilho (11) a partir de 367 de distância: 88% de acerto a 400, 63% a 550. Sugestão: 0,015.

**Área de acerto menor que o desenho.** Com o tiro desenhado a 14 do chão, ele encosta no desenho quando passa a esta distância dos pés:

| inimigo | por trás (cabeça) | pela frente (pés) | para os lados | acerta até |
|---|---|---|---|---|
| walker | 19 | 18 | 16 | 11 |
| runner | 13 | 18 | 15 | 9 |
| bloated | 15 | 19 | 18 | 15 |
| spitter | 23 | 18 | 17 | 12 |
| fat | 26 | 21 | 26 | 18 |
| howler | 26 | 18 | 17 | 12 |
| armored | 26 | 18 | 18 | 13 |
| cleaner | 22 | 25 | 21 | 12 |
| digger | 17 | 19 | 23 | 12 |
| nest | 12 | 33 | 31 | 25 |
| butcher | 68 | 23 | 62 | 37 |
| hive | 62 | 42 | 55 | 45 |
| colossus | 86 | 27 | 72 | 53 |

Isso não afeta quem está na mira, só os outros por quem o tiro passa: raspa na cabeça ou nos braços e segue. Sugestão: no míssil, folga de 7 em vez de 3 nos comuns; nos chefes, uma elipse com essas medidas. Não mover o centro do círculo sem avisar: `aim.mjs` mira nele.

**Entre um passo e outro** quase não escapa nada: o míssil anda 10,3 por passo e o círculo do andarilho tem 22. Só some quem seria tocado na faixa de fora, a mais de 9,7 do centro. Colisão varrida é o último item da lista.
