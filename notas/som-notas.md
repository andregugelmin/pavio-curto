# Som — notas de integração

Todo o som é sintetizado com Web Audio, sem arquivos. Demonstração e verificação: `http://localhost:5173/audio/demo.html`.

| Arquivo em `web/audio/` | O que é |
|---|---|
| `audio.mjs` | **o único que o jogo importa**: liga no gesto, volumes, mudo e a API abaixo |
| `engine.mjs` | vozes, agrupamento, cadeia, fundo, limitador |
| `sounds.mjs` | a receita de cada som; é aqui que se ajusta timbre e volume |
| `wave.mjs` | cadeia simulada no ritmo da onda (demonstração e verificação) |
| `verify.mjs` | a verificação sem ouvido |

## API

```js
import { createAudio } from './audio/audio.mjs';
const audio = createAudio();      // não cria contexto nem faz som
audio.unlockOn(window);           // liga no primeiro clique ou tecla

audio.play('explosion', { dx, dy, radius: 75 });                  // evento
audio.frame({ horde: w[H.nz], chain: w[H.chain], mult: w[H.mult] });  // uma vez por quadro
audio.pause(true);                // pausa e cartas: cala o mundo, abaixa o fundo; interface e avisos seguem
audio.reset();                    // partida nova
audio.setVolume({ master: 0.8, sfx: 1 });   // 0 a 1; só os que mudam. Há também `bed`, o fundo
audio.setMuted(true);
audio.volume; audio.muted; audio.running;   // leitura
```

- Antes do primeiro gesto, `play` devolve `false` e nada fica na fila.
- `volume` e `muted` não são gravados. Quem salva lê e devolve por `setVolume` e `setMuted`, que valem mesmo antes do gesto.
- `sfx` não mexe no fundo da horda; `master` e mudo mexem em tudo.
- Com a aba escondida o som para sozinho e volta com ela.
- `dx`, `dy`: posição do evento menos a do jogador, em unidades do mapa. Sem eles, o som sai no centro. Além de 1.600 não toca.
- `count`: quantos eventos iguais a chamada representa. Prefira uma chamada com `count: 30` a trinta chamadas, embora as duas funcionem.
- Nome errado só gera um aviso no console.

### Cadeia

Basta passar `chain` e `mult` em `frame`. O módulo percebe o avanço, toca um degrau por faixa e, quando o número cai, toca o prêmio da faixa atingida. Quem define a faixa é `mult`, então a passiva Ganância já funciona. Menos de 5 abates não soa; abaixo de 1,5× não há prêmio. Existe `audio.chain(count, mult)` para quem preferir avisar por evento; use um ou outro.

### Eventos de `play`

| Nome | Opções além de `dx`, `dy`, `count` | Quando |
|---|---|---|
| `missile` | | disparo |
| `explosion` | `radius` (75) | míssil, barril, bomba do drone, inflado, morteiro |
| `throw` | | arremesso do galão ou barril |
| `oilPool` | | poça se formou |
| `pop` | | estouro de deflagração |
| `barrelFuse` | `duration` em segundos (1) | pavio aceso, uma vez, não a cada quadro |
| `mineArm`, `mineBlast` | `radius` (60) no estouro | mina |
| `droneDrop` | | drone soltou a bomba |
| `decoy` | | isca |
| `xp` | `size` 1, 2 ou 3 | fragmento recolhido |
| `medkit`, `magnet` | | item recolhido |
| `hurt` | `strength` 0 a 1 (0,5) | dano no jogador; pode chamar a cada quadro |
| `death`, `levelUp` | | |
| `cardHover`, `cardPick` | | cartas e qualquer botão de menu |
| `enraged` | | zumbi entrou em fúria |
| `eliteWarning`, `bossWarning` | | aviso antes de aparecer |
| `lance`, `boomerang`, `shotgun`, `turret`, `swarm`, `roll` | `level` 0 a 1 | disparo das armas automáticas do arsenal |
| `machine`, `timer` | | máquina ou armadilha no chão, bomba-relógio contando |
| `swarmBlast`, `timebomb`, `discharge`, `frost`, `spring` | `radius` em `timebomb` | o fim ou a descarga delas |
| `hit`, `crit` | `count` | golpe direto e crítico |

`level` vale para qualquer evento. A página usa 0,5 quando míssil, chamas ou Tesla disparam sozinhos, fora da mão.

Armas que ficam ligadas (Serra, Feixe, Brasas, Aspersor, Nuvem, Cerca, Aura) são som contínuo: `audio.frame({ loops: { saw: 1, aura: 0.4 } })`, de 0 a 1 pela distância. As receitas estão em `LOOPS`; quem não vier na lista se cala. Várias juntas dividem o volume.
| `fire`, `ice`, `shock` | | **reservados**. Para arma contínua, chame a cada quadro: o intervalo mínimo emenda os sons |

## Como ligar ao jogo

**Feito no marco 1b, em `web/sound.mjs`, com a lista de eventos da simulação** (tabela no `AGENTS.md`). O resto desta seção é a proposta antiga, sem uso.

A simulação ainda não emite eventos, só estado. O melhor é ela publicar uma lista pequena de eventos por passo (tipo, x, y, valor), e a página repassar. Sem isso, dá para comparar o estado antes e depois de `sim.step`. **Esta tabela foi lida de `sim.mjs` e `layout.blood` em 27/12, enquanto eram reescritos, e não foi testada no jogo:**

| Evento | Sinal no estado |
|---|---|
| `missile` | `H.fireCd` aumentou |
| `throw` | `H.prepCd` aumentou |
| `oilPool` | surgiu poça com tipo 0 (a do rastro, tipo 1, deve ficar muda) |
| `explosion` | clarão novo em `flashes`, com o raio dele |
| `pop` | clarão novo durante uma cadeia; `count` = quantos. O clarão não diz se veio de míssil ou de deflagração, e a seção só guarda 256: **é o que mais ganha com um evento próprio** |
| `barrelFuse` | pavio do barril saiu de 0; `duration` = valor do pavio |
| `mineArm` | tempo até armar chegou a 0 |
| `mineBlast` | mina sumiu com vida restante |
| `droneDrop` | `H.nbomb` aumentou |
| `decoy` | `H.baitCd` aumentou |
| `xp` | `H.xp` aumentou |
| `medkit`, `magnet` | item sumiu de `picks` perto do jogador |
| `hurt`, `death` | `H.hp` caiu; `H.over` virou 1 |
| `levelUp` | `H.choosing` virou 1; chame também `audio.pause(true)` e, ao escolher, `pause(false)` |
| `enraged` | idade do zumbi passou de `info.furyAge` neste passo |

Chame `play` e `frame` depois de todos os passos do quadro, e não dentro de cada passo.

## Decisões de som

- **Nota que sobe em escada é só da cadeia.** Lá menor: 220 Hz (1×), 262, 330, 440, 523 e 659 Hz (5×). Os estouros ocupam sobretudo os graves e os agudos, e se abaixam por um instante a cada degrau. A coleta de XP tem altura quase fixa, para não imitar a cadeia.
- **Os degraus entram em fila, a 0,1 s um do outro.** Na simulação real, uma cadeia de 1.274 passou de 10 a 400 abates em cerca de 0,15 s; sem fila, as cinco notas viram um borrão. O custo: numa cadeia enorme a nota do 5× chega até 0,4 s depois do número na tela.
- **O prêmio resolve em Dó maior**, com uma nota, mais corpo e mais cauda a cada faixa (0,5 a 1,6 s).
- **Cada grupo de sons tem suas vozes** (46 no total) e só rouba de si mesmo: estouro nenhum cala a cadeia ou um aviso.
- **Eventos iguais muito próximos viram um só**, mais cheio conforme a quantidade.
- **Saída:** compressor e, depois, uma curva que impede passar de -1 dBFS.

## Verificação

Botão na página, ou `await verificar()` no console. Leva poucos segundos e devolve `{ ok, rows }`. Na última execução, em 27/12, tudo passou:

- 24 eventos: nenhum mudo.
- Onda de 1.000 abates: 262 → 330 → 441 → 524 → 660 Hz, pelo menos 36 dB acima do meio da faixa.
- Estresse (600 estouros soltos, cadeia de 1.000, 40 explosões, 300 XP e o resto em cerca de 2 s): pico de -5,1 dBFS; sem o limitador seriam +5,8. No máximo 29 vozes. As notas da cadeia ficam 23 dB acima do meio da faixa.
- Fundo: de -36,4 dBFS com 50 zumbis a -21,7 com 10.000.

Os testes também foram conferidos ao contrário: com o tom fixo, sem limitador, sem agrupamento, sem fila de degraus ou com um evento mudo, eles acusam a falha.

## Pendente

- **Ninguém ouviu.** Os números garantem que há som, sem estouro e com o tom subindo. Não dizem se é agradável, se o míssil cansa depois de 15 minutos nem se o equilíbrio está bom. Alguém precisa ouvir; ajustes ficam em `sounds.mjs`.
- Ligado ao jogo; falta alguém ouvir uma partida.
- Testado só no navegador embutido do app (Chromium). Falta Firefox e Safari.
- Os sons de baú, tambor, evolução, vitória, Uivador, Escavador e chefes chegaram nos marcos 2 e 3. Música não foi pedida.
