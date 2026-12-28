# Arsenal variado — notas da página

Feito em 28/12/2026. Como acrescentar uma arma está na seção "Página" do `AGENTS.md`; aqui ficam o que mudou, as medidas e o que ainda parece fraco.

## O que entrou

- **Dados:** os 26 itens novos, com descrição por nível; `hordeHp` nas ameaças 5 (1,2) e 8 (1,5); 44 conquistas.
- **Desenho:** cada arma tem forma própria, e as 15 evoluções mudam de cor, tamanho ou forma. O que passa por cima do jogador fica translúcido, e o fogo das próprias armas é mais apagado que o fogo que o fere.
- **Som:** um por forma de ataque. As armas automáticas dividem 6 vozes; serra, feixe, brasas, aspersor, chuva, cerca e aura são sons contínuos e baixos.
- **Interface:** 6 espaços de arma e 6 de passiva no painel; cartas com família, "Nova", "Dispara sozinha" e a receita da evolução; pausa com o que falta para cada uma; enciclopédia com armas, evoluções e passivas encontradas; duas dicas novas.
- **Depuração:** `jogo.dar('saw', 5, true)` dá uma arma já evoluída. A partida passa a ser de teste e não paga nada.

## O que foi visto funcionando

As 30 armas no nível 5 e as 15 evoluções, cada uma sozinha contra 200 zumbis, sem o jogador atirar. Todas atingiram alguém. O Rastro de óleo só age com o jogador andando e foi visto assim. Também três partidas do robô, de 5 a 7 minutos, com seis armas.

Ninguém jogou com as próprias mãos, e ninguém ouviu os sons: eles foram conferidos por medida.

## Medições

Quadro inteiro (simulação, painel, desenho e espera da placa) em 1920 × 1080, 200 quadros, qualidade alta, nenhum outro programa do projeto rodando. O limite para 60 quadros por segundo é 16,7 ms. "Seis" são Fragmentação, Oleoduto, Moedor, Supercélula, Zero absoluto e Praga, com seis passivas no nível 5.

| Armas | Zumbis vivos | Na tela | Mediana | 95% abaixo de | Pior |
|---|---|---|---|---|---|
| duas, nível 5 | 2.527 | 2.472 | 4,4 ms | 6,0 ms | 13,7 ms |
| seis, evoluídas | 2.458 | 1.852 | 3,8 ms | 6,8 ms | 11,7 ms |
| duas, nível 5 | 8.491 | 7.730 | 7,7 e 7,5 ms | 11,5 e 11,6 ms | 13,1 e 18,5 ms |
| seis, evoluídas | 8.394 | 4.997 | 6,7 e 6,5 ms | 10,4 ms | 21,2 e 19,5 ms |
| seis, evoluídas | 18.510 | 8.325 | 13,8 ms | 18,1 ms | 24,4 ms |
| seis, qualidade baixa | 8.129 | 5.096 | 5,5 ms | 9,3 ms | 13,6 ms |

- **Com 8 mil zumbis cabe em 60 por segundo**, fora um ou outro quadro. Com 18 mil, a mediana cabe, mas mais de 5% dos quadros não.
- **Não dá para concluir que seis armas custam menos que duas:** com seis, bem menos zumbis ficam na tela.
- As linhas com dois números são duas rodadas.
- **Som, no pior caso simulado:** pico de -5,3 dBFS, 36 vozes de 52, notas da cadeia 24 dB acima do resto.
- **Custo do som:** de 27% a 32% do tempo real com a máquina livre. Na mesma tarde deu de 70% a 84%, acima do limite de 50% do teste, com o robô de equilíbrio rodando. Uma carga fixa, sem código do jogo, também dobrou de tempo ali, então parte é da máquina; não provei que seja tudo. Repita se alguém ouvir falhas.

## Progressão

Em 12 carreiras de 25 partidas jogadas pelo robô, as armas e os personagens se liberam por completo na partida 18 (mediana; uma das 12 não chegou lá em 25) e a oficina, na 17.

- **Refaça isto quando o equilíbrio fechar.** As carreiras são de antes das mudanças em `data.blood` das 14:18 e das 14:36, e a dificuldade mexe em tudo. O comando está no `AGENTS.md`; leva mais de 6 minutos.
- **Conquistas que o robô quase não fez:** evoluir o Feixe, 0 de 12, vencer a ameaça 10, 0 de 12, e evoluir a Nuvem ou o Enxame, 2 de 12. Nenhuma delas libera arma. O robô não tenta de propósito, então isso não prova que sejam impossíveis, nem que sejam possíveis.

## O que ainda parece fraco

- **Tela cheia:** com horda enorme e seis evoluções, as explosões cobrem quase tudo. O jogador continua visível, mas a horda some por instantes.
- **Muralha de fogo e Brasas** no nível 5 ainda pintam uma área grande de laranja.
- **Torreta, Sentinela e Campo de espinhos** são discretos no meio da horda.
- **Fragmentação e Napalm** são os saltos menos evidentes: maiores, mas parecidos com a arma de origem.
- **Os bumerangues do Vendaval** se sobrepõem na volta.
- **O óleo escurece muito o chão** quando Galão, Rastro ou Aspersor se somam.

## Capturas

`arsenal-cartas.jpg`, `arsenal-pausa.jpg`, `arsenal-enciclopedia.jpg` (antes de os ícones crescerem), `arsenal-seis-gelo.jpg`, `arsenal-seis-sentinela.jpg`, `arsenal-seis-prisma.jpg`, `arsenal-vitrine-1.jpg` e `-2.jpg` (as 30 armas, antes de o fogo ser suavizado) e `arsenal-vitrine-evolucoes.jpg`.
