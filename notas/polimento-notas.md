# Polimento da página

Rodada feita com o `zumbis.wasm` das 17:15 de 28/12. Nada em `.blood`, `web/sim.mjs`, `web/audio/` ou `web/sound.mjs` foi editado. As capturas são `polimento-antes-*` e `polimento-depois-*`.

## Desempenho

`passeio.mede(20000, { items: SEIS, evolved: true })`: cerca de 18,5 mil zumbis que não morrem, seis evoluções, 1920x1080, qualidade alta. Tempos em ms, com a máquina a meia velocidade (`controle` 0,6; com ela livre dá 0,3). O quadro é medido em fila: processador e depois espera da placa. No jogo os dois andam juntos, então quem manda é o maior deles.

| | antes | depois |
|---|---|---|
| quadro, mediana | 18,5 | 16,2 |
| quadro, 95% | 20,5 | 18,2 a 19,1 |
| processador, mediana / 95% | não medido em separado | 13,6 / 15,2 |
| simulação, mediana / 95% | 9,7 | 9,8 / 11,1 |
| desenho | 4,7 | 2,6 a 2,8 |
| com 6,5 mil zumbis: quadro, 95% | 10,5 | 7,3 a 7,8 |

- O processador cabe em 16,7 ms em 95% dos quadros. O quadro medido em fila ainda não cabe.
- **Simulação: 9,8 dos 13,6 ms de processador (72%).** Desenho 2,7, painel e resto cerca de 1,1. A página não tem mais o que cortar que mude esse quadro; o próximo ganho é da simulação.
- O que rendeu: ler tudo em variável local no laço por zumbi (`horde.mjs`), não recalcular figura e tamanho de quem já estava lá, `Batch.add` sem criar lista.

### Qualidade automática (`web/quality.mjs`)

Desce um degrau (alta, média, leve) quando a **placa** passa de 14,5 ms em mais de um quarto de 1,5 s; volta depois de 12 s abaixo de 8 ms, espera que dobra a cada queda. Aviso no canto por 5 s, uma vez por partida. Desliga nas opções. A qualidade escolhida é o teto.

Não reage ao processador de propósito: com 18 mil zumbis, da alta para a leve o processador fica igual (13,6 e 13,7). O jogo ficaria mais feio sem ficar mais rápido. Navegador que não mede a placa fica com a escolha do jogador.

## Leitura da horda

- Pavio aceso em centenas: corpo, contorno, luz e estouro em volta baixam juntos (`#crowd`, `uCrowd`), e só parte dos corpos leva o estouro. Era isso, e não as explosões, que fundia a horda numa massa laranja.
- Corpos em chamas: `uBlaze` faz o mesmo. O chão tem teto de luz próprio, que tira cor do excesso.
- Bola de fogo não nasce onde já há fogo; a das armas automáticas é menor e sem onda (`effects.soft`).
- O jogador é desenhado por último, por cima até dos próprios tiros.

## Armas

- Torreta e Sentinela: base listrada no chão, luz piscando, corpo e clarão maiores. Espinhos: pontas maiores, borda viva.
- Fragmentação: estrela vermelha de oito pontas em cada estouro grande. Napalm: jato azul e branco que só fica laranja na ponta.

## Telas

- A interface não crescia com a janela: em 2560x1440 tudo ficava miúdo. Agora painel, cartas e menus acompanham (`scaleUi` em `game.mjs`: 1 até 1600x900, 1,2 em 1080p, 1,6 em 1440p).
- Pausa com arsenal cheio cabe em 1366x768; antes cortava o título.
- Opções em grupos (Som, Imagem, Partida, Controles) e volume da música, salvo como `music`. Passa por `audio.setVolume`, que a sessão de som ampliou; não há `setMusicVolume`. `game.mjs` já manda `musicOf` a cada quadro.
- Dica, cadeia e pausa não vazam mais por trás das telas abertas por cima. Barra de rolagem na cor do jogo, sem deslocar o conteúdo.
- Textos: "troca de cartas" no lugar de "rerrolagem"; no resultado, o liberado diz a família da arma e que sai nas próximas cartas.
- Corrigido: baixar a qualidade no meio da partida com muitos corpos no chão parava o desenho.

## Ainda fraco

- 18 mil zumbis com seis evoluções é legível, mas carregado; as serras do Moedor e os mísseis de gelo são os maiores elementos da tela.
- O ajuste automático foi conferido por testes e trocando a qualidade na partida, não com uma placa lenta de verdade.
- A música não foi ouvida aqui.
