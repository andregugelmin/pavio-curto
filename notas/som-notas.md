# Som — notas de integração

Todo o som é sintetizado com Web Audio, sem arquivos. Demonstração e verificação: `http://localhost:5173/audio/demo.html`.

## Sons do baú

Os nomes são os que a página já usa (`bau-notas.md`):

| Nome | Opções | O que soa |
|---|---|---|
| `chest` | `size`: 1 elite (padrão), 2 chefe | tranca e tampa, no tempo da tela; o de chefe é maior |
| `lootSpin` | `seconds` até a última parar | estalos que aceleram e se espaçam; `columns` é aceito e ignorado |
| `lootStop` | `step` de 0 a 4, `rarity` de 0 a 3 | a parada, que sobe a cada coluna, já com o peso do prêmio |
| `lootEvolve` | | fanfarra do destaque, 0,35 s depois da parada |
| `lootEnd` | `rarity`, a maior do baú | resumo; cala antes o que sobrou do sorteio |

- **Pular:** basta `lootEnd`, como a página já faz. Fechar a tela (`audio.pause(false)`) também cala tudo.
- **Música:** abaixa em `chest` e volta 0,9 s depois de `lootEnd`, ou quando o jogo sai da pausa.
- **Falta na página:** em `chest.mjs`, trocar `play('chest')` por `play('chest', { size: chest.boss ? 2 : 1 })`. Sem isso, o baú de chefe abre com o som do de elite. `SPARE`, em `game.mjs`, já pode sair.
- **Tom:** Lá, Dó, Ré, Mi e Lá, de 880 a 1.760 Hz. É a tonalidade da trilha, uma oitava acima da cadeia. O resumo descansa em Dó maior, e a evolução abre em Lá maior.

| Arquivo em `web/audio/` | O que é |
|---|---|
| `audio.mjs` | **o único que o jogo importa**: liga no gesto, volumes, mudo e a API abaixo |
| `engine.mjs` | vozes, prioridades, agrupamento, cadeia, fundo, limitador |
| `synth.mjs` | transforma receita em som e guarda as amostras prontas |
| `tune.mjs` | **a composição**: temas, acordes, camadas e instrumentos, sem Web Audio |
| `music.mjs` | toca a composição: agenda, camadas e troca de tema |
| `sounds.mjs` | a receita de cada som; é aqui que se ajusta timbre e volume |
| `wave.mjs` | cadeia simulada no ritmo da onda (demonstração e verificação) |
| `verify.mjs` | a verificação sem ouvido |

## API

```js
import { createAudio } from './audio/audio.mjs';
const audio = createAudio();      // não cria contexto nem faz som
audio.unlockOn(window);           // liga no primeiro clique ou tecla

audio.play('explosion', { dx, dy, radius: 75 });                  // evento
audio.frame({ horde, chain, mult, loops, music });                 // uma vez por quadro, também no menu
audio.pause(true);                // pausa e cartas: cala o mundo, abaixa o fundo; interface e avisos seguem
audio.reset();                    // partida nova
audio.setVolume({ master: 0.8, sfx: 1 });   // 0 a 1; só os que mudam. Há também `bed`, o fundo, e `music`
audio.setMuted(true);
audio.volume; audio.muted; audio.running;   // leitura
```

- Antes do primeiro gesto, `play` devolve `false` e nada fica na fila.
- `volume` e `muted` não são gravados. Quem salva lê e devolve por `setVolume` e `setMuted`, que valem mesmo antes do gesto.
- `sfx` não mexe no fundo da horda nem na música; `master` e mudo mexem em tudo. A música começa em 0,7.
- Com a aba escondida o som para sozinho e volta com ela.
- `dx`, `dy`: posição do evento menos a do jogador, em unidades do mapa. Sem eles, o som sai no centro. Além de 1.600 não toca.
- `count`: quantos eventos iguais a chamada representa. Prefira uma chamada com `count: 30` a trinta chamadas, embora as duas funcionem.
- Nome errado só gera um aviso no console.

### Cadeia

Basta passar `chain` e `mult` em `frame`. O módulo percebe o avanço, toca um degrau por faixa e, quando o número cai, toca o prêmio da faixa atingida. Quem define a faixa é `mult`, então a passiva Ganância já funciona. Menos de 5 abates não soa; abaixo de 1,5× não há prêmio. Existe `audio.chain(count, mult)` para quem preferir avisar por evento; use um ou outro.

### Música

`music` é `{ scene, time, boss: { hp } }`, e quem monta é `musicOf(sim)`, em `web/sound.mjs`; `musicOf(null)` dá o tema do menu. `scene`: `menu`, `run`, `boss0` (Açougueiro), `boss1` (Colmeia), `boss2` (Colosso), `victory` ou `defeat`. A horda e a cadeia vêm dos outros campos de `frame`. Com vários chefes vivos vale o que aparece mais tarde na partida, com a vida só dele.

**Nada falta ligar:** `game.mjs` já passa `music`, `save.mjs` já guarda o volume e as opções já têm o controle "Música".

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

## Decisões de som

- **Nota que sobe em escada é só da cadeia.** Lá menor: 220 Hz (1×), 262, 330, 440, 523 e 659 Hz (5×). Os estouros ocupam sobretudo os graves e os agudos, e se abaixam por um instante a cada degrau. A coleta de XP tem altura quase fixa, para não imitar a cadeia.
- **Os degraus entram em fila, a 0,1 s um do outro.** Na simulação real, uma cadeia de 1.274 passou de 10 a 400 abates em cerca de 0,15 s; sem fila, as cinco notas viram um borrão. O custo: numa cadeia enorme a nota do 5× chega até 0,4 s depois do número na tela.
- **O prêmio resolve em Dó maior**, com uma nota, mais corpo e mais cauda a cada faixa (0,5 a 1,6 s).
- **Cada grupo de sons tem suas vozes** (57 no total) e só rouba de si mesmo: cadeia 12, sons miúdos 8, explosões 7, estouros 6, avisos 6, baú 10, armas automáticas 5, interface 3. Dentro do grupo, a prioridade (`pri`, de 0 a 3) decide quem cede.
- **Armas automáticas ficam atrás:** volume menor, no máximo 5 vozes e 35 ms entre um disparo e outro. Explosões e avisos ainda as abaixam por um instante.
- **Eventos iguais muito próximos viram um só**, mais cheio conforme a quantidade.
- **Saída:** compressor e, depois, uma curva que impede passar de -1 dBFS.

## Decisões da música

- **Lá menor, com a faixa de 220 a 660 Hz livre na partida.** É onde a cadeia sobe. Baixo, colchão e canto ficam até 220 Hz, e os sinos de 880 Hz para cima. Fora da partida não há cadeia, e a melodia pode ocupar o meio.
- **Camadas:** a partida começa com colchão, pulso e sinos; tempo e horda trazem as outras. Tambores a mais entram na cadeia de 2× e saem quando ela acaba.
- **A música se abaixa 10 dB a cada degrau da cadeia.** Avisos também a abaixam.
- **Contra o cansaço:** oito progressões sorteadas sem repetir a anterior, com respiros, viradas e semente nova a cada partida. No menu, a melodia folga uma parte em cada quatro.
- **Chefes:** Açougueiro a 138 bpm, em colcheias que raspam no Si bemol; Colmeia a 92, compasso de doze e zumbido com trítono; Colosso a 76, tambor enorme e metais largos. Os três ganham camadas conforme perdem vida.
- **Troca de tema** na batida seguinte, com fusão. Vitória e derrota terminam a frase antes de o menu voltar.

## Custo

O peso estava em montar osciladores e filtros a cada som, e em sons contínuos que seguiam ligados em silêncio. Agora cada receita é calculada uma vez e vira amostra; o que se calou é desligado.

| Estresse montado aos poucos, como no jogo | Antes, sem música | Agora, com música |
|---|---|---|
| Média | 26 a 28% | 3,3% |
| Pior segundo | não medido | 4,9% (cinco medidas: 4,9 a 6,2%) |

São % de um núcleo desta máquina. Com outros programas ocupando vários núcleos, a melhor das cinco medidas foi de 11,5 a 18,4%, e a pior chegou a 28%. Os 70% da nota antiga vinham de um teste que montava tudo de uma vez.

As amostras ocupam 52 MB e levam cerca de 1 s para ficar prontas depois do primeiro gesto. Um som pedido antes disso, ou numa medida ainda sem amostra, é calculado na hora, uma vez.

## Verificação

Botão na página, ou `await verificar()` no console. Leva de 12 a 30 s e devolve `{ ok, rows }`. Em 28/12, 117 de 117 passaram:

- **Estresse:** pico de -5,3 dBFS (sem limitador, +7,3). 1.565 chamadas viraram 257 vozes, no máximo 33 juntas.
- **Cadeia:** 262, 330, 441, 524 e 660 Hz, pelo menos 19 dB acima do meio da faixa. Eram 22 a 24 dB antes da música.
- **Seis armas, 21 disparos por segundo.** Acima da média delas: aviso de chefe 14,1 dB, explosão 8,1, ferimento 7,6, degrau da cadeia 6,5.
- **Música sozinha, no volume máximo:** médias de -21,4 a -16,6 dBFS conforme o tema, pico de -6,8. Aos 0:20, 3:00, 7:00 e 13:00 tocam 3, 5, 7 e 8 camadas.
- **Variação:** 48 partes de 8 compassos, todas diferentes. Seis trocas de tema sem buraco.

- **Baú, paradas:** 882, 1.049, 1.177, 1.321 e 1.764 Hz, pelo menos 18 dB acima do resto com o giro por baixo.
- **Baú, prêmios:** em energia, item novo 6,6 dB acima de nível a mais, nível máximo 5,6 acima do novo, evolução 6,3 acima do máximo. Duram 0,19, 0,49, 0,96 e 2,17 s.
- **Baú, giro de 4 s:** 10, 20, 18, 12 e 6 estalos em cada quinto. A abertura do chefe tem 5,0 dB a mais que a de elite.
- **Baú, música:** 13,5 dB mais baixa durante o sorteio, igual à de sempre depois.
- **Baú, pular ou fechar:** 60 ms depois não sobra nada do sorteio, e não há estalo no corte.

Defeitos plantados na música, na mistura e no baú foram acusados. O abaixamento da música no baú foi o único teste novo sem defeito plantado.

**No jogo de verdade**, em partidas de teste, com chefes e fim forçados pelo console: menu, partida, os três chefes, derrota, volta ao menu e vitória tocaram o tema certo. O painel estava oculto, e os quadros andaram por um temporizador trocado na aba, não no ritmo normal da tela. Do mesmo jeito, um baú de chefe com evolução tocou os cinco eventos, e pular e fechar funcionaram.

## Pendente

- **Ninguém ouviu.** Os números garantem que há som, sem estouro e com o tom subindo. Não dizem se é agradável, se o míssil cansa depois de 15 minutos nem se o equilíbrio está bom. Alguém precisa ouvir; ajustes ficam em `sounds.mjs`.
- **O cansaço em 15 minutos é aposta.** A verificação prova que as partes variam, não que agradam. Volume e notas da música se ajustam em `tune.mjs`.
- Não foram vistas no jogo: uma partida inteira sem atalhos, nem as camadas do chefe entrando conforme ele perde vida.
- O custo não foi medido dentro do jogo nem em máquina fraca.
- Testado só no navegador embutido do app (Chromium). Falta Firefox e Safari.
- O som de abertura do baú de chefe não foi visto no jogo, porque a página ainda não manda `size`.
- Os sons de tambor, evolução, vitória, Uivador, Escavador e chefes chegaram nos marcos 2 e 3.
