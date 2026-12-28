# Ataque automático: a parte da página

Os dois ataques do personagem saem sozinhos; o jogador cuida de onde pisa, da mira do ataque principal e da isca.

## Onde está

- **Opção:** `auto` em `web/meta/save.mjs`, ligada por padrão. Tela de opções, "Partida". Com ela ligada, os dois botões de ataque somem da lista de controles.
- **Ligação com a simulação:** `startRun` (`web/game.mjs`) põe `auto` na configuração da partida. Quem diz se a partida em curso é automática é `sim.auto`: cursor, textos, dicas e lição perguntam a ele, nunca à opção.
- **Entrada:** no automático, `fire` e `prep` saem sempre falsos. O ponto de `step` é a mira; só vira "em arco" no passo em que a isca sai.
- **Cursor:** o arco do segundo ataque some. A recarga dele fica na barra do painel, e um círculo roxo pontilhado mostra onde ele vai cair, do arremesso até pouco depois. O anel nos pés de quem está na mira continua.
- **Robôs da página:** o fundo do menu e `jogo.robo` jogam pelos botões, então pedem `auto: false`.

## A lição (`web/autoguide.mjs`)

Sem botão de disparo, **a mira é o gatilho**. Os passos: ande; o óleo cai sozinho; isca no óleo (ou atravesse o óleo, com a isca em recarga); mire para longe enquanto encharca; agora mire no óleo. "Ainda não" aparece quando a mira passa por cima do óleo cedo demais. Nada é travado. A lição dos botões (`web/guide.mjs`) continua igual, para quem desligar a opção.

## Números (20 partidas de cada, `node --test web/tests/guide.test.mjs`)

| Personagem e modo | Com as dicas | Mediana | Pior | Sem as dicas | Mediana |
|---|---|---|---|---|---|
| Sapador, automático | 20 de 20 | 21,8 s | 31,2 s | 20 de 20 | 27,9 s |
| Piromaníaca, automático | 20 de 20 | 22,2 s | 39,1 s | 20 de 20 | 37,1 s |
| Sapador, botões | 20 de 20 | 11,1 s | 39,9 s | 16 de 20 | 43,6 s |
| Piromaníaca, botões | 20 de 20 | 9,8 s | 13,8 s | 19 de 20 | 48,7 s |

Em tempo real, só com teclado e mouse e seguindo as dicas: cadeia de 40 aos 22 s, na segunda tentativa (`auto-real.jpg`). Trocar a opção no meio da partida vale na hora. Testes: `web/tests/auto.test.mjs`.

**Robôs:** quem joga pelos botões precisa de `auto: false` na configuração, porque ausente quer dizer automático. Já pedem: fundo do menu, `jogo.robo`, `carreira.mjs`, `passeio.mjs` e `alvo.mjs`. `smoke.mjs` ainda não.
