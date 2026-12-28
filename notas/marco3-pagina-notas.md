# Marcos 3 e 4, parte da página

A partida inteira se joga pela página: seis inimigos novos, três chefes, evoluções, vitória, modo sem fim e uma progressão ajustada com partidas medidas. Tudo em 27/12, RX 9070 XT.

## O que existe

- **Chefes:** aviso 10 s antes, seta na borda, barra de vida embaixo.
  - Açougueiro: a faixa vermelha no chão mostra o caminho da investida.
  - Colmeia: ao dividir, a barra passa a contar as partes.
  - Colosso: as placas aparecem nele e na barra, com o contador "Cadeia perto dele: N de 60" (120 na ameaça 10). Só conta a cadeia dentro do círculo tracejado. Antes do pisão, um círculo cheio marca a área.
- **Inimigos novos:** Uivador, Blindado, Faxineiro, Escavador (terra remexida enquanto está embaixo), Ninho e Colmeia pequena. Quem um Uivador acelera fica com o corpo mais claro; contorno claro é só de quem tem óleo.
- **Evoluções:** a carta diz o que falta ("Nível 5 e Pólvora (você tem): vira Esquadrilha num baú"), a pausa diz quando está pronta e o baú tem tela própria.
- **Vitória:** "Encerrar e receber" ou "Continuar sem fim". O resultado é pago uma vez só, ao encerrar ou ao morrer, e continua valendo como vitória.
- **Enciclopédia:** 29 verbetes (reações, estados, zumbis, elites, chefes), no menu e na pausa. Cada um aparece quando o jogador o encontra.
- **Pausa:** armas, nível, efeito e evolução de cada uma. Sair no meio pede confirmação e diz quanta sucata se leva.
- **Dicas de primeira vez:** fogo, gelo, choque, elite, baú e cada chefe. Uma vez cada, por 12 s, com a tecla que o jogador usa.
- **Opções novas:** trocar teclas e botões do mouse, modo para daltônicos, tamanho do painel, pausa automática ao perder o foco.
- **Ameaça:** as regras que valem aparecem em "Preparar partida".

## Progressão

Medida com carreiras de verdade: 12 carreiras de 25 partidas, do zero, jogadas pelos robôs (três partidas descuidadas, três só atirando, depois preparando), comprando sempre a melhoria mais barata. As partidas estão gravadas em `web/meta/tests/careers.json`; o teste de ritmo refaz só a economia sobre elas.

| Mediana | Antes dos ajustes | Agora |
|---|---|---|
| Armas e personagens liberados | partida 17 (11 de 12 carreiras) | partida 14 a 15 (11 de 12) |
| Oficina completa | nunca em 25 | partida 20 (11 de 12) |
| Maior ameaça na 25ª partida | 3 | 3 a 4 |

As duas rodadas tiveram partidas diferentes; a diferença nas armas e personagens pode ser acaso, a da oficina não.

- **Oficina:** o total caiu de 10.280 para 5.500 de sucata.
- **"Pegou fogo"** passou de cadeia 60 para 100: com 60 saía na primeira partida até do robô descuidado.
- **"Dieta de sucata"** passou de nível 30 para 32. O menor nível de uma vitória com tudo liberado foi 30; o normal é 35 a 37.
- **"Hora extra"** vale pelo sem fim e saiu em 4 de 12 carreiras.
- **Ameaça 10 fica fora da meta de 20 partidas.** São nove vitórias, uma por nível, e o GDD a quer como o que sustenta o jogo depois da primeira vitória.

Vitórias com tudo liberado e oficina cheia, 9 partidas por casa:

| | Ameaça 1 | 3 | 6 | 10 |
|---|---|---|---|---|
| Sapador | 3 | 0 | 1 | 0 |
| Piromaníaca | 0 | 0 | 0 | 0 |
| Eletricista | 6 | 2 | 4 | 1 |
| Geada | 3 | 4 | 2 | 1 |

**"Só sobrou cinza" (vencer com a Piromaníaca) é a única conquista sem prova de que é possível.** Foram 0 vitórias em 72, somando o robô que prepara e o que só atira. Com a vida reposta a cada passo ela quebra as placas e vence perto dos 15:20 em 4 de 4; sem isso, em 4 partidas acompanhadas, morreu entre 3:30 e 6:40. É sobrevivência, não regra. Falta saber se é o personagem ou o robô.

## Medições

Quadro inteiro (simulação, painel, desenho e espera da placa), 1920 × 1080, pelo método de `marco2-pagina-notas.md`. **League of Legends estava aberto na mesma máquina**, com o processador perto de 100% numa das leituras. Servem como teto, não para comparar.

| Cena | Zumbis | Média | 95% abaixo de | Pior | Só a simulação |
|---|---|---|---|---|---|
| 14:50 de partida, tudo no máximo | 2.922 | 2,1 ms | 2,6 ms | 4,2 ms | 0,4 ms |
| Com o Colosso, 15:05 | 2.664 | 1,8 ms | 2,5 ms | 23,8 ms (um quadro) | 0,2 ms |
| Horda montada | 10.000 | 4,0 a 4,2 ms | 5,2 ms | 6,7 ms | 2,5 ms |
| Horda montada | 20.000 | 10,0 a 10,4 ms | 13,7 ms | 15,9 ms | 8 ms |

- O limite para 60 quadros por segundo é 16,7 ms. No Colosso um quadro em 480 passou; não descobri se foi o jogo ou a máquina ocupada.
- No marco 2, 10 e 20 mil davam 2,6 e 6,4 ms. O aumento está quase todo na simulação, mas é preciso repetir com a máquina livre para saber se é real.
- Para medir depois de `jogo.robo`, chame `jogo.pausar(false)`: o robô deixa a partida pausada, e o quadro sai barato demais.

## Cores

Menor diferença de cor (Lab) entre um zumbi e um estado, nas visões simuladas: 18 na paleta normal, 28 a 29 no modo para daltônicos. Os quatro estados também se distinguem só pela marca, inclusive em cinza. Depois dessa conta escureci o detalhe do choque; conferi o resultado em captura (deutan), sem refazer a conta. Para rever: `render/demo.html?daltonico&visao=deutan` (ou `protan`, `tritan`, `cinza`).

## Sons

Nove novos: `boss`, `bossDeath`, `windup`, `slam`, `plate`, `howl`, `dig`, `evolve`, `victory`. A verificação de `audio/demo.html` passou nas 66 linhas. Ninguém ouviu.

## Console

`jogo.resultado()` mostra o que a partida entregaria aos menus; `jogo.semfim()` recusa o fim; `jogo.dicas()` esquece as dicas vistas; `jogo.enciclopedia()` revela tudo; `jogo.bau(item, 'evolve')` mostra a tela da evolução.

## Capturas

`marco3-colosso-pisao.jpg`, `marco3-colmeia.jpg`, `marco3-vitoria.jpg`, `marco3-resultado.jpg`, `marco3-enciclopedia.jpg`, `marco3-cartas.jpg`, `marco3-evolucao.jpg`, `marco3-pausa.jpg`, `marco3-ameaca.jpg`, `marco3-vitrine.jpg`, `marco3-daltonico-deutan.jpg`. As do Colosso e da Colmeia são de partidas adiantadas pelo console, com vida alta; vitória e resultado são de uma partida jogada inteira pelo robô.

## Falta

- **Vencer com a Piromaníaca** (acima): decidir na simulação.
- Repetir a medição de quadro com a máquina livre.
- Ninguém ouviu os sons nem jogou: ritmo e dificuldade vêm só de robôs.
- Fechar o navegador no meio do modo sem fim perde a partida, vitória incluída. O navegador pergunta antes de fechar.
- Câmera lenta da vitória e tremores foram conferidos só em quadros parados. Só o navegador do aplicativo (Chromium) e uma RX 9070 XT foram testados.
