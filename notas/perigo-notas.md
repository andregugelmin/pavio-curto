# Leitura do perigo

O dono do projeto entrou numa poça de fogo sem perceber, com a tela cheia. Capturas em `perigo-*-antes.jpg` e `perigo-*-depois.jpg`: a mesma partida, com sete armas evoluídas e poças postas à mão em volta do jogador. `perigo-chefe-depois.jpg` é uma investida de verdade.

## O que escondia o perigo

- O fogo que fere tinha a mesma cor do fogo das armas, com um contorno fino desenhado por baixo de tudo.
- As poças do Oleoduto se cobrem às dezenas, e cada uma somava os seus anéis roxos. Era o que mais tampava a tela.

## Como ficou

- **Fere:** borda grossa branca e vermelha com fundo escuro, e hachura por dentro. Poças encostadas viram uma mancha só. É a mesma língua da investida e do pisão.
- **Prende:** a gosma tem borda verde e bolinhas, sem vermelho.
- **É do jogador:** fogo apagado com tracinhos azuis, a cor do anel dele; óleo e gelo como antes. Quem decide é o último campo de `puddles`. Para a Piromaníaca, nenhum fogo ganha borda.
- **Ordem do desenho:** poças que ferem, investida, pisão e cuspe vêm depois de todas as armas, projéteis e itens. Só o jogador fica por cima.
- **Respiro:** em volta do jogador os efeitos das armas ficam até 68% transparentes, conforme a quantidade deles na tela. As peças que giram já eram translúcidas ali.
- **Oleoduto:** os anéis de uma poça enfraquecem com as que estão por cima dela.

## Aviso de dano

`web/danger.mjs` mede, `web/hud.mjs` mostra.

- Em volta do jogador: doze dentes que apertam, uma barra de vida pequena e o nome do que fere. No fogo aparece assim que ele pisa, antes do primeiro dano.
- Borda da tela: brilho vermelho que engrossa; no fogo, com listras. O máximo é perder 15% da vida por segundo.
- Barra de vida: a parte perdida fica acesa por meio segundo e desce atrás; perdendo mais de 10% por segundo, a barra ganha contorno e treme.
- Abaixo de 30%: borda escura vermelha, barra listrada e a barrinha ao lado do jogador até curar.
- Com piscadas reduzidas, nada treme nem pulsa.

A fonte vem de `sim.harm()`. O dano que ela não nomear aparece como "Você está ferido".

## Conferir

- `node --test web/tests/danger.test.mjs`. O teste da fonte se pula enquanto o `zumbis.wasm` não a tiver.
- `node web/tests/perigo-fotos.mjs pasta prefixo` refaz as capturas.
- Custo: 3,4 ms por quadro cheio a 1600 x 900, com ou sem as passadas novas, numa RX 9070 XT. Não medido em placa fraca.

## Para a sessão de som

- `lowLife`: batimento grave e lento enquanto a vida está abaixo de 30%. Som contínuo; a página diz `danger.view(sim).low`.
- `hazardEnter`: chiado curto ao pisar em fogo que fere, quando `w[H.inFire]` passa de 0 a 1.
