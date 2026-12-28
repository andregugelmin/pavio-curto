# Visual refeito: notas

A arte deixou de ser geométrica. Personagens, inimigos, objetos e ícones agora são modelos feitos por código, fotografados em folhas de imagem e iluminados na hora. Nada foi baixado.

## Antes e depois

| Cena | Antes | Depois |
|---|---|---|
| Começo | `visual-antes-comeco.jpg` | `visual-depois-comeco.jpg` |
| Cadeia grande | `visual-antes-cadeia.jpg` | `visual-depois-cadeia.jpg` |
| Chefe | `visual-antes-chefe.jpg` | `visual-depois-chefe.jpg` |
| Menu | `visual-antes-menu.jpg` | `visual-depois-menu.jpg` |
| Cartas | `visual-antes-cartas.jpg` | `visual-depois-cartas.jpg` |

As partidas não são o mesmo instante: a simulação mudou entre uma captura e outra. Na captura do chefe depois, o Açougueiro foi posto perto do jogador pelo console.

Outras: `visual-inimigos-de-perto.jpg`, `visual-chefes-de-perto.jpg`, `visual-dez-mil.jpg`, `visual-daltonico-deutan.jpg`, `visual-depois-enciclopedia.jpg`.

## O que mudou

- **Personagens e inimigos:** 12 tipos e três chefes com andar, ataque, dano e morte, e o corpo fica no chão. Os quatro jogáveis viram a arma para a mira.
- **Cenário:** posto, motel, rodovia, cruzamento, estrada e plantação. Só visual, sem colisão.
- **Luz:** noite, postes, lanterna, e explosões e chamas que iluminam o que está perto. Sombras, bloom, fumaça, brasas e marcas que secam aos poucos.
- **Explosões em camadas:** clarão, bola de fogo, onda que distorce, fumaça, brasas. O brilho é comprimido quando muitas se somam, para a cadeia não virar um borrão branco.
- **Chefe com anel amarelo no chão.** A comparação com a versão antiga mostrou que ele tinha se perdido; voltou.
- **Interface:** ícone de cada arma, passiva, evolução e item nas cartas, no painel, na pausa e na oficina; retratos; partida real ao fundo do menu; transições.
- **Fúria sobre óleo** tem contorno próprio nos dois modos de cor; também tinha se perdido.
- **Qualidade** alta, média e baixa, em Opções.
- **Corrigido de passagem:** a barra de vida do chefe ficava na tela da partida seguinte.

## Tremor da câmera

Reduzido a pedido do dono do projeto. Maior deslocamento da tela para cada lado, em 1920 × 1080:

| | Antes | Agora, no padrão (50%) | Agora, em 100% |
|---|---|---|---|
| Explosão comum (um míssil de nível 1) | 2,5 px | 1,0 px | 2,0 px |
| Cadeia de 400 ou mais | 13,2 px | 2,4 px | 4,8 px |

- **Teto único:** as explosões não se somam; vale a mais forte do momento. Antes, a simulação somava uma a uma até um teto alto.
- **Some depressa:** do teto até quase nada em uns 0,16 s; antes eram uns 0,7 s. A câmera lenta não estica mais o tremor.
- **A tela não treme mais** atrás das cartas, na pausa nem no fundo do menu.
- **Opções:** "Tremor da câmera", de 0 a 100%. "Reduzir piscadas e tremor" continua zerando.
- Os números estão no alto de `feel.mjs`. O tremor da simulação (`H.shake`) só serve para notar explosões; mudar o teto dele nos `.blood` não aumenta o da tela.

## Medições

Quadro inteiro (simulação, painel, desenho e espera da placa) em 1920 × 1080, com a horda quase toda na tela e explosões em curso. O limite para 60 quadros por segundo é 16,7 ms.

Com a máquina livre (a outra sessão parada durante toda a medição), 150 quadros cada:

| Qualidade | Zumbis pedidos | Vivos ao fim | Mediana | 95% abaixo de | Pior | Simulação | Desenho |
|---|---|---|---|---|---|---|---|
| Alta | 10.000 | 8.520 | 6,3 ms | 7,6 ms | 9,9 ms | 1,8 ms | 1,6 ms |
| Alta | 20.000 | 17.639 | 12,5 ms | 14,2 ms | 21,3 ms | 5,2 ms | 2,9 ms |
| Baixa | 10.000 | 8.520 | 5,2 ms | 6,8 ms | 9,0 ms | 1,8 ms | 1,4 ms |

- **10 mil cabem com folga. 20 mil cabem na mediana e em 95% dos quadros, mas o pior passou do limite.** E eram 17,6 mil vivos ao fim, não 20 mil.
- **Uma rodada anterior, também livre e de 100 quadros, deu pior:** mediana de 17,0 ms (alta), 15,5 (média) e 12,6 (baixa) com 18,4 mil, e de 7,1, 7,6 e 6,2 com 8,5 mil. Em todas, 5% dos quadros ou mais levaram de 30 a 97 ms. Os picos não se repetiram e não descobri a causa. Baixa e média com 20 mil só têm essa rodada.
- **Com a outra sessão ocupando uns 17 dos 20 núcleos:** 20 mil em alta ficam entre 14 e 20 ms de mediana, acima do limite; 10 mil, entre 9 e 10,5 ms.

- "Desenho" é o tempo do processador dentro de `draw`. O que falta para o total é a placa, o painel, os sons e as marcas no chão.
- A horda montada perde gente antes de medir, porque há explosões: por isso a coluna traz a quantidade real.
- Para repetir: `const p = await import('/render/tools/passeio.mjs')` e `await p.mede(20000, { quality: 'alta' })`.
- **Não compare com a tabela de `marco3-pagina-notas.md`:** a cena é outra.

## Como estender

- **A arte sai de `node web/render/tools/bake.mjs`** (uns 25 s; `horde`, `world` ou `icons` refaz só uma folha). Não edite `render/art/` à mão.
- **Arma ou passiva nova:** ícone em `ITEMS` de `render/tools/things.mjs`, com o id do item, e a evolução em `EVOLVED`. Sem ele a carta mostra a forma da categoria e nada quebra. Se for detonador, a arma na mão vai em `WEAPONS`, em `things.mjs` e em `render/renderer.mjs`.
- **Projétil, item de chão ou barril novo:** objeto em `THINGS` (`things.mjs`) e uma linha em `THROWS`, `PICKS` ou `BARRELS` (`renderer.mjs`). Explosão nova é uma receita em `BURSTS` (`render/fx.mjs`).
- **Inimigo novo:** figura em `render/tools/people.mjs` ou `horde.mjs`, linha em `KINDS` (`render/horde.mjs`), nome em `render/from-sim.mjs`, verbete em `meta/codex.mjs`.
- **Estado novo:** `LOOKS` (`render/horde.mjs`), `LOOK_STYLE` (`renderer.mjs`) e, se tiver forma em volta do corpo, `AURA_FS` (`shaders.mjs`). Confira em `render/demo.html?vitrine`, também com `&daltonico` e `&visao=deutan`.
- **Ver um momento da partida:** `await p.comeca(42, 100)` joga até 100 s, `p.anda(30)` segue 30 quadros, `p.ate(w => w[22] > 80)` para na cadeia, `p.lupa(0, 0, 400)` amplia.

## O que ainda parece fraco

- O Colosso é confuso: lê-se como uma pilha de pedras e placas.
- Uivador e cuspidor têm cara pouco clara no tamanho de jogo.
- No ataque, a placa do blindado cobre o rosto.
- Corpos e caixas de kit se acumulam numa cadeia longa e poluem o chão.
- Chamas altas escondem o corpo de quem queima.
- Com mais de mil explosões seguidas o miolo vira uma massa laranja uniforme, e os zumbis encostados nela ficam quase brancos.

## Conferido

- `node --test "web/**/*.test.mjs"`: 55 de 55. Console sem erros em todas as telas.
- Pausa, vitória, resultado, painel a 150%, Eletricista e Geada em partida, "reduzir piscadas" na partida e no menu, barra de chefe entre partidas.
- Perda e retorno do contexto da placa: o jogo volta sozinho.
- Daltonismo: estados distinguíveis nas visões deutan, protan e tritan simuladas.

## Sem verificar

- Placa fraca ou integrada: só havia uma RX 9070 XT.
- 60 quadros por segundo observados na tela: o painel do navegador estava oculto; os tempos vêm do medidor.
- Outros navegadores além do Chromium do aplicativo.
