# Menus e progressão: notas para a integração

Tudo está em `web/meta/`. Demonstração: `http://localhost:5173/meta/demo.html`. Testes: `node --test "web/meta/tests/*.test.mjs"` (com `RITMO=1` na frente, mostra em que partida cada conquista sai, sobre carreiras gravadas; ver `marco3-pagina-notas.md`).

| Arquivo | O que tem |
|---|---|
| `data.mjs` | tabelas: itens, personagens, oficina, ameaças, conquistas, sucata |
| `rules.mjs` | regras puras: `buildConfig`, `applyResult`, `buyUpgrade` |
| `save.mjs` | `SaveStore`: salvamento, versão, migração |
| `screens.mjs`, `menus.css`, `nav.mjs`, `art.mjs` | telas, teclado e desenhos |

## Como ligar à partida

```html
<link rel="stylesheet" href="theme.css">
<link rel="stylesheet" href="meta/menus.css">
<div id="menus"></div>
```

```js
import { SaveStore } from './meta/save.mjs';
import { createMenus } from './meta/screens.mjs';

// função, e não o objeto: em janela com armazenamento bloqueado, só citar localStorage já lança
const store = new SaveStore(() => localStorage);
audio.setVolume(store.prefs);
const menus = createMenus({
  root: document.getElementById('menus'), store,
  onPlay: config => startRun(config),      // o menu já se escondeu
  onPrefs: prefs => audio.setVolume(prefs), // chaves master, sfx e bed, as mesmas do som
});
menus.open();
// no fim da partida, uma única vez:
menus.finish(result);
```

- **`finish` paga a cada chamada.** Chame uma vez por partida. Se o resultado não cumprir o contrato, ele lança `TypeError` e não grava nada.
- **`finish` substitui a tela `#fim`** de `index.html`. Enquanto `menus.visible` for true, a página deve ignorar o teclado do jogo (R, Esc, WASD), porque os dois escutam em `window`.
- **Sair pela pausa** também passa por `finish`, com `won: false`: o que foi feito conta. Com o modo sem fim, chame só quando ele acabar, com `won: true`, o tempo total e `wonLevel` (o nível na hora da vitória, que é o que vale para "Dieta de sucata").
- **Encerrar pela pausa** manda também `quit: true`, que troca o título para "Partida encerrada".
- **Opções no meio da partida:** `menus.open('options', { back })`; `back` roda ao voltar, e "apagar progresso" some.
- **`prefs`** tem ainda `muted` e `calm` (reduzir piscadas), booleanos.
- O CSS fica todo sob `.pc` e a camada usa `z-index: 10`.

## Contrato: o que a partida recebe

`buildConfig(progress, personagem, ameaça)`; só dados, passa por JSON. A semente não está aqui: é da partida.

```js
{
  version: 1,
  character: 'sapador',            // sapador | piromaniaca | eletricista | geada
  threat: 3,                       // 1 a 10
  items: { missile: 1, can: 1 },   // itens iniciais e o nível de cada um
  pool: ['missile', 'flame', ...], // os únicos itens que podem sair nas cartas
  bonus: { ... },                  // sempre com todas as chaves
  rules: { ... },                  // sempre com todas as chaves
}
```

| `bonus` | Neutro | Significado |
|---|---|---|
| `hpMax` | 1 | multiplica a vida máxima inicial (antes do Colete) |
| `blastRadius` | 1 | multiplica o raio de toda explosão, junto com a Pólvora |
| `cooldown` | 1 | multiplica as recargas (0,85 = 15% mais curtas), junto com o Pavio rápido |
| `pickupRadius` | 1 | multiplica o alcance de coleta |
| `rerolls` | 1 | rerrolagens na partida (número, não multiplicador) |
| `fireDuration` | 1 | multiplica a duração do fogo |
| `groundFireImmune` | false | fogo no chão não fere; zumbi em chamas ainda fere |
| `shockJumps` | 0 | saltos de choque a mais |
| `shatterRadius` | 1 | multiplica o raio do estilhaço |

Oficina e traço já vêm combinados. Com as passivas da partida, multiplique: `raio × bonus.blastRadius × (1 + Pólvora)`.

| `rules` | Normal | Muda na ameaça |
|---|---|---|
| `zombieSpeed` | 1 | 2: 1,1 |
| `cleanerAt` (s) | 480 | 3: 300 |
| `kitChance` | 1 | 4: 0,5 |
| `elitesPerWave` | 1 | 5: 2 |
| `furyAge` (s) | 40 | 6: 30 |
| `contactDamage` | 1 | 7: 1,25 |
| `bossHp` | 1 | 8: 1,5 |
| `spawnRate` | 1 | 9: 1,25 |
| `colossusChain` | 60 | 10: 120 |

As regras se acumulam: a ameaça 4 traz as da 2, da 3 e da 4.

Itens (os da simulação atual em negrito):

- Detonadores: **`missile`** Lança-mísseis, `flame` Lança-chamas, `tesla` Rifle Tesla, `mortar` Morteiro
- Preparadores: **`can`** Galão, **`barrel`** Barril, `cryo` Granada criogênica, `charge` Carga de demolição
- Automáticas: **`mines`**, **`drone`**, **`trail`** Rastro de óleo, `coil` Bobina, `pulse` Pulso criogênico, `cocktail` Coquetéis
- Passivas: **`powder`** Pólvora, **`fuse`** Pavio rápido, **`mix`** Mistura instável, **`magnet`**, **`boots`**, **`vest`**, `coldblood` Sangue frio, `capacitor`, `shrapnel` Estilhaços, `greed` Ganância

## Contrato: o que a partida devolve

```js
{
  character: 'sapador', threat: 3, // copie da configuração
  won: false,                      // venceu o Colosso
  time: 512.4,                     // segundos
  kills: 17240, bestChain: 400, level: 24,
  bosses: ['acougueiro'],          // acougueiro | colmeia | colosso, os vencidos
  scrap: 0,                        // opcional: sucata das cartas (GDD, seção 6)
}
```

Todos são obrigatórios, menos `scrap`. Números quebrados são arredondados para baixo.

## Decisões de números

- **Sucata:** raiz quadrada dos abates, mais a faixa da maior cadeia (5, 10, 20, 40 ou 80, nas faixas do multiplicador de XP), mais 150 por vencer; +10% por nível de ameaça acima do 1. A raiz evita que o prêmio dispare quando a horda for reajustada: dobrar os abates rende só 41% mais. Morrer aos 4 min dá cerca de 120; vencer na ameaça 1, cerca de 550.
- **Oficina:** vida, raio, recarga e coleta, em 5 níveis de 3% (15% no total); rerrolagem, até +2. Tudo custa 10.280.
- **Conteúdo sai só de conquistas; a sucata só compra melhorias.** Das 30 conquistas, 13 liberam os 11 itens e os 2 personagens que faltam, e 17 dão sucata.
- **Já vêm liberados** os 12 itens da simulação atual e o Lança-chamas, de que a Piromaníaca precisa.
- **Personagens:** Eletricista ao vencer a Colmeia; Geada na primeira vitória. A arma inicial entra no `pool` mesmo sem estar liberada, só para aquele personagem.
- **Traços que o GDD não quantifica:** fogo 50% mais longo; estilhaço 40% maior.
- **A ameaça 1 não soma regra:** é o jogo como o GDD descreve. As outras nove somam uma cada.
- **Abates das conquistas** (25 mil, 50 mil e 100 mil) partem do robô do marco 1a, que faz 15 mil em 5 minutos.
- **Ritmo:** na carreira simulada de `tests/pacing.test.mjs`, todo o conteúdo sai na partida 10, a oficina fecha na 19 e a ameaça 10 abre também na 19. A curva do jogador (primeira vitória na nona partida, depois quatro vitórias a cada cinco) é suposição minha.

## Salvamento

- Chave `pavio-curto` no `localStorage`, com `{ version, progress, prefs }`. A demonstração usa `demo.pavio-curto` e não toca no progresso real.
- **Mudou o formato?** Suba `SAVE_VERSION` e acrescente a passagem em `MIGRATIONS`. Ainda só existe a versão 1; o mecanismo está testado com migrações de mentira.
- Campo inválido volta ao padrão sozinho. Texto ilegível vai para `pavio-curto.copia` e o jogo começa do zero, com aviso no menu.
- Salvamento de versão mais nova não é sobrescrito. Sem armazenamento, o jogo segue em memória. Os dois casos avisam no menu.
- Os id das conquistas são gravados: não os renomeie sem migração.

## Pendente

- **"Hora extra"** (20 minutos) só é possível se o modo sem fim existir. Sem ele, troque a condição.
- **"Dieta de sucata"** (vencer sem passar do nível 30) pode ser fácil ou impossível: depende da curva de nível depois dos 5 minutos, que ninguém mediu.
- **Valor da carta de sucata** fica com a partida; sugiro 10. Ele não recebe o acréscimo da ameaça.
- **A segunda arena** (GDD, seção 10) não tem conquista, porque fica fora da primeira versão.
- Recalibrar abates, cadeias e preços quando houver partidas de 15 minutos medidas.
- Conferido só no navegador do app (Chromium), em 1366 × 768 e 1024 × 640. Falta Firefox, leitor de tela e a opção de movimento reduzido.

As capturas (`menus-1-menu.jpg` a `menus-8-vitoria.jpg`) estão na pasta de notas das sessões. A das conquistas é de antes do último ajuste de números: nela ainda aparecem 15 mil e 30 mil abates.
