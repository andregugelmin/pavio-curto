# Desenho em WebGL2: notas

> **Histórico.** Descreve a primeira versão, de formas geométricas; a atual está em `visual-notas.md`. Continuam valendo a API, o `layout` e o `frame`. As decisões visuais, as medições e o lugar de `KINDS` (hoje `render/horde.mjs`) mudaram.

Módulo em `web/render/`. Demonstração: `http://localhost:5173/render/demo.html`.

| Arquivo | O que é |
|---|---|
| `renderer.mjs` | o módulo: API, aparência dos tipos (`KINDS`) e dos estados (`LOOK_STYLE`) |
| `shaders.mjs` | todos os shaders; as formas são funções de distância, sem arquivos de imagem |
| `from-sim.mjs` | ligação com a simulação do marco 1a; único arquivo que conhece o formato dela |
| `demo.html` | horda sintética, vitrine de tipos e estados, medição |

## API

```js
import { createRenderer } from './render/renderer.mjs';
const r = createRenderer(canvas, { layout, world, kinds, states, furyAge, ... });
r.resize(largura, altura);      // em pixels da tela, já com devicePixelRatio
r.draw(frame);                  // uma vez por quadro
r.toWorld(px, py, camera);      // pixel do desenho -> mapa, sem o tremor
r.reset();                      // ao recomeçar a partida: marcas no chão e interpolação
r.stamp(frame);                 // só marca o chão; para quem anda vários passos por desenho
r.setLayout(layout);            // se o formato mudar depois de criado
r.lost;                         // true enquanto a placa reinicia; draw não faz nada
r.dispose();
```

`createRenderer` lança `RenderError` com `message` pronta para o jogador e `code`: `sem-webgl2`, `configuracao` ou `shader`. Sem WebGL2 o canvas continua livre para um contexto 2D. O `gl` fica em `r.gl`.

### `layout`: como ler os buffers

Por seção, o passo e a posição de cada campo, contados em números (não bytes):

```js
{ zombies: { stride: 16, fields: { x: 0, y: 1, kind: 5, state: 7, stateTime: 8, age: 9, fuse: 11, phase: 12 } }, ... }
```

Só `x` e `y` são obrigatórios. Campo que não existe no buffer é omitido. O passo vai até 63 campos.

| Seção | Campos |
|---|---|
| `zombies` | `kind`, `state`, `stateTime` (contorno pisca abaixo de 1,5 s), `age` (fúria), `fuse` (> 0 = pavio aceso), `phase` (0 a 1, varia a animação), `radius` (> 0 troca o raio do tipo), `elite` (> 0 = anel dourado e 1,8× maior), `buried` (> 0 = translúcido) |
| `puddles` | `time` (encolhe no último 1,2 s), `radius` |
| `orbs` | `value` (tamanhos: menos de 3, menos de 25, o resto), `pull` (velocidade em direção ao jogador) |
| `picks` | `kind` |
| `mines` | `arming` (> 0 = desarmada) |
| `barrels` | `fuse` |
| `throws` | `kind`, `vx`, `vy` |
| `bombs` | `time` até cair |
| `missiles`, `spits` | `vx`, `vy` |
| `particles` | `vx`, `vy`, `life` (restante), `lifeMax`, `kind` |
| `flashes` | `age`, `radius` |

Os valores de tipo e estado também são configuração, na ordem dos números da simulação: `kinds` (até 16; nome de `KINDS` ou objeto como `{ ...KINDS.walker, radius: 20, elite: true }`), `states`, `particleKinds`, `pickKinds`, `throwKinds`. Dois números podem ter a mesma aparência: para o Piche, basta repetir `'oil'` em `states`. Outras opções: `world`, `furyAge`, `flashLife`, `decalScale` (0,5), `grid`.

### `frame`

```js
{
  time,                                  // segundos, para animar
  dt,                                    // tempo SIMULADO a marcar no chão; 0 em pausa ou se já chamou stamp
  steps, alpha,                          // opcionais: passos dados desde o último draw e fração (0 a 1) do próximo
  calm,                                  // true: nada pisca e a tela não treme
  furyAge,                               // opcional: troca a das opções
  camera: { x, y, zoom, shake },         // centro no mapa, pixels por unidade, amplitude em unidades
  player: { x, y, angle, hurt, oiled, visible },
  target,                                // para onde a horda olha; sem ele, o jogador
  drone: { x, y } | null,
  bait: { x, y, radius, left } | null,   // left de 0 a 1
  zombies: { data: Float32Array, offset, count },   // e assim para cada seção do layout
}
```

**Interpolação:** com `steps` e `alpha`, o quadro é desenhado entre os dois últimos envios. A horda anterior fica na placa, sem cópia no JavaScript, e o campo `phase` (sorteio fixo) confirma que é o mesmo zumbi. O que tem velocidade recua `(1 - alpha)` de um passo. Com `steps: 0` nada é reenviado. Sem os dois campos, desenha o estado como veio.

`offset` e `count`: posição do primeiro número e quantidade de itens. As vistas são lidas na hora, então a memória do WebAssembly pode crescer entre quadros. Seção ausente ou com `count` 0 não custa nada.

O sangue e o queimado são marcados no chão dentro de `draw`, a partir das partículas de sangue que estão para sumir e dos clarões recém-nascidos. Quem decide a janela é `dt`; `dt` errado perde ou repete marcas.

## Ligar ao jogo

Feito no marco 1b, em `web/game.mjs`; ver `marco1b-notas.md`. `from-sim.mjs` faz a ponte com `web/sim.mjs`:

```js
import { createRenderer } from './render/renderer.mjs';
import { optionsFromSim, sectionsFromSim, SimFrames } from './render/from-sim.mjs';

const desenho = createRenderer(tela, optionsFromSim(sim));
const quadros = new SimFrames(sim);
// depois de cada passo, para nenhuma marca no chão se perder:
desenho.stamp(sectionsFromSim(sim, marcas));
// uma vez por quadro:
desenho.draw(quadros.next({ time, steps, alpha, zoom, calm }));
// partida nova:
quadros.reset(); desenho.reset();
```

- Tipo de inimigo novo: acrescente o nome em `kinds`, em `optionsFromSim`.

## Decisões visuais

- **Silhueta = tipo, cor = estado.** Os 12 tipos ficam em verdes, olivas e cinzas apagados e se distinguem por forma e tamanho.
- **Cada estado tem marca própria:** óleo, contorno lilás grosso e reflexo branco; fogo, chamas acima do corpo; gelo, bloco hexagonal; choque, raio branco e farpas, piscando; fúria, chifres e olhos cerrados; pavio aceso, estrela de oito pontas.
- **Óleo com fúria** continua preto, com contorno vermelho.
- **Quem tem estado, elites e chefes são desenhados por cima da horda comum**, numa segunda passada. O óleo não some embaixo dos secos.
- **O contorno do óleo nunca fica mais fino que 1,2 pixel**, então sobrevive ao zoom afastado.
- **Luz com teto:** as explosões somam luz até o laranja, não até o branco. Na primeira versão, uma cadeia grande virava um borrão branco que escondia a onda.
- **Poças encostadas viram uma mancha só:** todas as bordas primeiro, depois todos os miolos.
- **Sangue e queimado saturam**, para 15 minutos de partida não deixarem o chão vermelho vivo.
- **Azul cheio é só do jogador; verde-limão é só do cuspe.**

## Medições

Tabela de antes da interpolação. Refeita depois dela, com todos na tela, a placa ficou parecida (0,42, 1,48 e 2,69 ms) e o total subiu para 1,6, 5,4 e 11,1 ms, com o navegador em segundo plano; não separei quanto é da interpolação. A página inteira está medida em `marco1b-notas.md`.

Placa AMD Radeon RX 9070 XT, Direct3D 11 via ANGLE, 1920×1080, 6 mil partículas, medianas de 90 quadros. Botão "Medir" da demonstração, ou `await demo.measure()` no console.

| Zumbis | Onde | Processador (`draw`) | Placa | Total por quadro |
|---|---|---|---|---|
| 10 mil | todos na tela | 0,1 ms | 0,35 ms | 0,8 ms |
| 50 mil | todos na tela | 0,2 ms | 1,38 ms | 3,2 ms |
| 100 mil | todos na tela | 0,3 ms | 2,77 ms | 6,0 ms |
| 10 mil | espalhados pelo mapa | 0,1 ms | 0,14 ms | 0,6 ms |
| 50 mil | espalhados pelo mapa | 0,1 ms | 0,38 ms | 2,1 ms |
| 100 mil | espalhados pelo mapa | 0,3 ms | 0,66 ms | 3,8 ms |

- **Processador:** tempo dentro de `draw()`. O navegador arredonda o relógio a 0,1 ms.
- **Placa:** consulta `EXT_disjoint_timer_query_webgl2`.
- **Total:** quadros seguidos, esperando a placa terminar cada um. Inclui o envio dos buffers e a própria espera, e não depende da taxa da tela. O orçamento de 60 quadros por segundo é 16,7 ms, a dividir com a simulação.

## Conferido

- Console sem erros nem avisos; `gl.getError()` zero depois de cada cena.
- `?formato=embaralhado`: 9 campos em outra ordem, sem os opcionais, desenha igual.
- `?semwebgl2`: a mensagem aparece no lugar do jogo.
- Perda e retorno do contexto: volta sozinho, sem as marcas do chão.
- Simulação real (`zumbis.wasm` do marco 1a em 27/12): 50 s de partida desenhados com `from-sim.mjs`. Apareceram corretos na captura final: horda, óleo, XP, kit, barris, mina, drone, jogador ferido e marcas no chão.

Capturas na pasta de notas compartilhada das sessões: `desenho-geral.jpg`, `desenho-aproximada.jpg`, `desenho-vitrine.jpg`, `desenho-cadeia.jpg`, `desenho-simulacao-real.jpg`.

## Pendente

- **Placa fraca não foi medida.** A RX 9070 XT é muito mais rápida que um vídeo integrado. Se pesar, o primeiro ajuste é passar menos pixels a `resize`.
- **60 quadros por segundo na tela não foram observados:** o painel estava oculto e rodava a uns 10 por segundo. A folga vem dos tempos acima.
- **Outros navegadores:** só o do aplicativo (Chromium) foi testado.
- **Sem desenho ainda:** bombas de combustível e carros da arena. O resto chegou nos marcos 2 e 3.
- **`elite` e `buried`** estão no shader, mas a demonstração não usa esses campos: não foram conferidos visualmente. O tipo `elite` foi.
- **Choque pisca** em 10 mil zumbis ao mesmo tempo, com fases diferentes. A opção "reduzir piscadas" (`calm`) o deixa fixo.
