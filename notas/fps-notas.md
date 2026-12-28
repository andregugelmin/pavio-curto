# Medidor de FPS

No canto de baixo, à direita, na partida e nos menus. **F3** ou um clique no número abre os detalhes. F3 é a busca do navegador, e a página a toma para si. Dá para trocá-la em Opções, Controles; das teclas de função, só F2, F3, F4, F8 e F9 são aceitas, porque as outras o navegador usa.

Código em `web/fps.mjs`; estilo no fim de `web/game.css`; contas testadas em `web/tests/fps.test.mjs`. No console, `jogo.fps.ler()` dá os números crus.

## O que cada número diz

- **Número simples:** "75 FPS · até 169" é o FPS de agora e o possível. Média de meio segundo, atualizada 4 vezes por segundo.
- **FPS possível:** 1000 dividido pelo maior entre o tempo do processador (simulação + desenho + resto) e o da placa, porque os dois trabalham ao mesmo tempo. É só uma conta: nenhum quadro a mais é desenhado. Some nas telas de menu que não desenham. É estimativa e tende a ficar abaixo do real, porque com mais quadros cada um levaria menos passos de simulação.
- **Placa:** tempo da placa de vídeo por quadro (extensão `EXT_disjoint_timer_query_webgl2`). Sem a extensão fica "–", e o possível conta só o processador.
- **Detalhes:** últimos 8 s. "1% pior" é o FPS dos quadros que formam o 1% mais lento.
- **Simulação, desenho, resto do jogo:** tempo do processador por quadro. "Desenho" não inclui a placa de vídeo.
- **Espera:** o que sobra do quadro: a tela, a placa ou outro programa. Espera alta com FPS baixo aponta para fora do código do jogo.
- **Partículas:** só as da simulação. As faíscas e a fumaça do desenho não entram.
- **Gráfico:** cada coluna guarda o quadro mais lento do seu trecho, então nenhum pico some. Acima de 50 ms a barra bate no teto, e o valor está em "Pior quadro".
- **Desligado nas opções**, F3 ainda abre os detalhes, e F3 de novo esconde tudo.

## Conferência

Comparado com contadores meus, por fora dos dele, ao longo dos mesmos quadros (tela de 75 Hz, 1600 × 900, qualidade alta):

| Cena | Zumbis | FPS médio, medidor / meu | 1% pior | Pior quadro | Simulação | Desenho |
|---|---|---|---|---|---|---|
| Menu | 813 | 74,99 / 74,99 | 73,71 / 73,71 | 13,6 / 13,6 ms | 0,12 / 0,12 ms | 0,74 / 0,74 ms |
| Horda pequena | 293 | 74,49 / 74,49 | 44,81 / 44,81 | 26,9 / 26,9 ms | 0,06 / 0,06 ms | 0,34 / 0,35 ms |
| Horda grande | 8.601 | 74,87 / 74,87 | 63,56 / 63,56 | 26,7 / 26,7 ms | 2,45 / 2,63 ms | 3,71 / 3,72 ms |
| Horda enorme | 18.486 | 46,55 / 46,55 | 3,47 / 3,47 | 1.026,7 / 1.026,7 ms | 11,68 / 11,70 ms | 5,56 / 5,57 ms |

- Os dois lados usam a hora que o navegador dá a cada quadro. Contando quadros pelo relógio, na horda grande, deu 74,1.
- Na simulação da horda grande a diferença vem da janela: a minha conta pega 9 s e a dele, 8.
- O engasgo de 1 s da horda enorme é da montagem da cena, no começo da janela.
- Travei a página por 120 ms de propósito: o medidor acusou 106,7 ms e a barra vermelha apareceu.
- **Custo:** 0,015 ms por quadro com os detalhes abertos e 0,0005 ms só com o número.
- **Painel a 150% com chefe em 1600 × 900:** os detalhes sobem e não cobrem a vida do chefe.

## Sem modo sem limite

Houve por pouco tempo um modo que desenhava sem esperar a tela. O dono do projeto pediu para tirar: gastava energia e os quadros a mais não apareciam. O "até N" responde à mesma pergunta sem esse custo.

## Sem verificar

- Tela acima de 75 Hz. O medidor guarda 4.096 quadros, o que cobre os 8 s até uns 500 por segundo.
- Outros navegadores.
- Com o painel do navegador atrás de outra janela, os quadros caem para 1 a 30 por segundo. O medidor mostra isso, mas não é o jogo.

Capturas: `fps-simples-pequena.jpg`, `fps-detalhes-pequena.jpg`, `fps-simples-grande.jpg`, `fps-detalhes-grande.jpg`, `fps-detalhes-menu.jpg`. Com o FPS possível: `fps-possivel-pequena.jpg`, `fps-possivel-grande.jpg` (nesta, a barra vermelha à esquerda é da montagem da cena).
