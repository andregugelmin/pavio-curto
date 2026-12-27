# Pavio Curto — guia de desenvolvimento

Jogo de horda para navegador. A simulação é escrita em Blood e compilada para WebAssembly; a página só desenha e lê entrada. O design completo está em `GDD.md`: leia antes de mexer.

## Ambiente (Windows)

Blood 0.0.25 está em `C:\Users\andre\.blood` e o LLVM 23.1.7 em `C:\Program Files\LLVM`. Em cada comando de PowerShell, comece com:

```powershell
$env:Path = 'C:\Users\andre\.blood\bin;C:\Program Files\LLVM\bin;' + $env:Path
```

Rode os comandos a partir desta pasta. Chame `blood` por `cmd /c "blood ... 2>&1"`: no PowerShell 5.1, a saída de erro de programa nativo vira falso erro.

| Para | Comando |
|---|---|
| checar tipos e ownership | `blood check` |
| testar | `blood test` |
| compilar para o navegador | `blood build zumbis --target wasm32-unknown-unknown --emit cdylib -o web\zumbis.wasm` |
| robô de equilíbrio, repetição e tempo por quadro, sem navegador | `node web/smoke.mjs` (cerca de 30 s; só o robô: `--so-robo`; evolução no tempo: `--linha`; estratégias: `--so b,c`; sementes: `--sementes 1,2,3`; configuração: `--personagem geada --ameaca 10`; outro binário: `--wasm arquivo`) |
| servir a página | `node web/server.mjs` (porta 5173; pode já estar no ar) |

## Referência de Blood

A linguagem é nova e não está no seu treinamento. Leia antes de escrever:

- `C:\Users\andre\.blood\share\blood\skill\SKILL.md`
- `C:\Users\andre\.blood\share\blood\skill\references\language.md`, `errors.md`, `traps.md`
- `blood guide ffi`, `blood guide testing`, `blood map --sig 'std.f32.*'`

O código existente é o melhor exemplo do estilo que compila.

## Onde está cada coisa

| Arquivo | O que tem |
|---|---|
| `layout.blood` | posições e capacidades dos buffers, sorteio, vagas |
| `data.blood` | **tabelas de equilíbrio**: itens por nível, inimigos, curva de nível, constantes de jogo |
| `sim.blood` | início, jogador, isca e a ordem do passo (`tick`) |
| `horde.blood` | grade, anel de nascimento, reposicionamento, comportamento dos inimigos, cuspe |
| `weapons.blood` | mísseis, arremessos, poças, barris, minas, drone, rastro |
| `run.blood` | eventos do passo (`EV_*`) e configuração da partida (`CFG_*`) |
| `blast.blood` | explosão, deflagração, cadeia, mortos, partículas |
| `progress.blood` | XP no chão, itens, nível, cartas |
| `web.blood` | funções exportadas |
| `*_tests.blood` | um por arquivo; o apoio comum está em `testkit_tests.blood` |
| `web/sim.mjs` | **a única cópia em JavaScript das posições dos buffers**, a classe `Sim` e os textos dos itens |
| `web/robo.mjs` | os robôs que jogam; usados pelo `smoke.mjs` e pelo console da página |
| `web/index.html` | entrada, laço, desenho em canvas (`draw`) e painel em HTML (`hud`) |

## Buffers e funções exportadas

O host aloca três buffers com `blood_alloc(bytes, 16)` e os passa a cada chamada, como ponteiro e comprimento em elementos. `Sim`, em `web/sim.mjs`, já faz isso.

| Função | Para quê |
|---|---|
| `zb_world_len()`, `zb_zombie_stride()`, `zb_ncell()` | tamanho de `w`, números por zumbi (16), células da grade |
| `zb_init(w, semente)` | começa uma partida com a configuração neutra |
| `zb_default_config(w)`, `zb_config_base()`, `zb_begin(w, semente)` | começa com configuração: escreve a neutra, diz onde ela fica para o host mudar, começa |
| `zb_tick(w, z, g, ax, ay, mx, my, botões)` | um passo de 1/60 s; mira em coordenadas do mapa; botões: 1 detonador, 2 preparador, 4 isca |
| `zb_choose(w, carta)` | escolhe a carta 0, 1 ou 2 |
| `zb_reroll(w)` | troca as cartas, uma vez por partida |
| `zb_item_stat(item, nível, coluna)` | número da tabela de itens |

- **`w`** (f32): cabeçalho de 160 números e depois as seções. As posições do cabeçalho são as `H_*` de `layout.blood` (em JavaScript, `H`).
- **`z`** (f32): 16 números por zumbi, com `w[H.nz]` zumbis seguidos: x, y, empurrão x e y, vida, tipo, velocidade, estado (0 seco, 1 óleo), tempo do estado, idade, origem, pavio (maior que 0 = aceso), fase, recarga do cuspe, marca, reservado. Os índices mudam quando alguém morre: não guarde referência a um zumbi entre passos.
- **`g`** (i32): 15625 células mais uma posição por zumbi que cabe em `z`. Só a simulação usa.

Seções de `w`. O início e o passo de cada uma ficam no cabeçalho a partir de `H.layout`; em JavaScript, `sim.sections.nome` traz `count`, `base` e `stride`.

| Seção | Máximo | Campos |
|---|---|---|
| `missiles` | 300 | x, y, vx, vy, vida, origem |
| `particles` | 6000 | x, y, vx, vy, vida, vida inicial, tipo (0 sangue, 1 fogo, 2 fumaça, 3 faísca) |
| `barrels` | 128 | x, y, pavio, origem, raio, dano |
| `throws` | 16 | x, y, vx, vy, tempo até cair, item (1 galão, 2 barril) |
| `flashes` | 256 | x, y, idade (some aos 0,4 s), raio |
| `puddles` | 128 | x, y, tempo restante, raio, tipo (0 galão, 1 rastro) |
| `orbs` | 512 | x, y, valor, velocidade de atração |
| `picks` | 32 | x, y, tipo (0 kit, 1 ímã) |
| `mines` | 64 | x, y, tempo até armar, vida |
| `bombs` | 16 | x, y, tempo até estourar |
| `spits` | 128 | x, y, vx, vy, vida |

Itens, na ordem de `H.items` (nível de 0 a 5): 0 Lança-mísseis, 1 Galão, 2 Barril, 3 Minas, 4 Drone, 5 Rastro, 6 Pólvora, 7 Pavio rápido, 8 Mistura instável, 9 Ímã, 10 Botas, 11 Colete. Inimigos: 0 Andarilho, 1 Corredor, 2 Inflado, 3 Cuspidor.

As cartas ficam em `H.cards`, três números cada: item (12 = cura), nível que ele terá, tipo (0 novo, 1 melhoria, 2 troca, 3 cura). Enquanto `w[H.choosing]` for 1, `zb_tick` não faz nada.

## Eventos e configuração da partida

`Sim`, em `web/sim.mjs`, já cuida de tudo isto:

```js
import { Sim, EVENT } from './sim.mjs';
const sim = await Sim.create(module, semente, config);   // config: o que buildConfig devolve; opcional
sim.restart(outraSemente, outraConfig);                  // sem config, repete a da partida anterior

sim.step(entrada);
sim.eachEvent((tipo, x, y, valor, extra) => { if (tipo === EVENT.pop) ... });
sim.eventCount(EVENT.enraged);                           // total do passo, mesmo além do teto

if (sim.w[H.over]) menus.finish(sim.result());
```

**Cada passo apaga os eventos do anterior.** Com vários passos por quadro, chame `eachEvent` depois de cada `step`, junte e toque os sons uma vez por quadro. Com cartas abertas, `step` não anda e a lista fica vazia. `sim.choose` também refaz a lista: se abriu outra escolha, traz o novo `levelUp`.

São no máximo 128 eventos de cada tipo por passo, com vaga própria por tipo: mil estouros não tomam o lugar de um `death`. O que passar disso só entra em `eventCount`.

| `EVENT` | Posição | `valor`; `extra` | Som em `audio.play` |
|---|---|---|---|
| `missile` | boca do lançador | ângulo | `missile` |
| `throw` | jogador | item (1 galão, 2 barril) | `throw` |
| `oilPool` | poça do galão (a do rastro não avisa) | raio; duração | `oilPool` |
| `missileBlast`, `barrelBlast`, `droneBlast`, `bloatedBlast` | centro | raio | `explosion`, com `radius` |
| `mineBlast` | centro | raio | `mineBlast`, com `radius` |
| `pop` | zumbi que deflagrou | raio | `pop` |
| `barrelFuse` | barril | segundos até estourar | `barrelFuse`, com `duration` |
| `mineArm` | mina | | `mineArm` |
| `droneDrop` | onde a bomba vai cair | segundos até lá | `droneDrop` |
| `decoy` | isca | raio | `decoy` |
| `xp` | jogador | XP do fragmento | `xp`, com `size` |
| `medkit`, `magnet` | onde estava o item | cura, no kit | `medkit`, `magnet` |
| `hurt` | jogador | dano; vida que restou | `hurt`, com `strength` |
| `death` | jogador | | `death` |
| `levelUp` | jogador | nível novo | `levelUp` |
| `enraged` | zumbi | | `enraged` |
| `chainUp` | abate que passou de faixa | multiplicador novo; abates | nenhum: `audio.frame` já toca |
| `chainEnd` | último abate; só cadeias de 10 ou mais | multiplicador; abates | nenhum: `audio.frame` já toca |
| `surge` | jogador | segundos de surto | nenhum |

- **`hurt` sai a cada passo de contato**, com dano pequeno. Some o dano do quadro antes de escolher a força do som.
- **`death` vem na mesma lista do último `hurt`.** Depois dele o mundo continua andando, sem o jogador.

A configuração segue o contrato de `notas/menus-notas.md`. Vale hoje: `items`, `pool`, em `bonus` `hpMax`, `blastRadius`, `cooldown`, `pickupRadius` e `rerolls`, e em `rules` `zombieSpeed`, `kitChance`, `furyAge`, `contactDamage` e `spawnRate`. O resto é aceito e ignorado, até existir na simulação. Uma arma inicial que ainda não existe é trocada pela da mesma categoria: Lança-chamas, Rifle Tesla e Morteiro viram Lança-mísseis; Granada criogênica e Carga de demolição viram Galão. `info.furyAge` já traz o valor da partida.

`sim.result()` devolve o que `menus.finish` espera, com `won: false`, `bosses: []` e `scrap: 0`, porque chefes e carta de sucata não existem ainda.

## Notas para quem desenha


- **A câmera fica centrada no jogador, sem parar na borda do mapa.** O anel de nascimento é centrado nele; se a câmera parasse na borda, os zumbis nasceriam à vista.
- **A janela mostra no máximo 1600 × 900 do mapa** (`info.viewW` e `info.viewH`). Mostrar mais revela o anel.
- **`w` e `z` são refeitos quando a memória cresce.** Pegue `sim.w` e `sim.z` de novo depois de cada passo.
- **Clarão novo** é o que tem idade menor que 0,025: é o momento de carimbar a mancha no chão.

## O que já aprendemos

- **Sem estado global mutável.** A página aloca os buffers com `blood_alloc` e os passa a cada chamada exportada. O cabeçalho de `w` informa onde cada seção começa.
- **A memória já é exportada.** Não use `--export-memory`: quebra a ligação dos testes nativos.
- **Testes com `std.Tape` rodam num interpretador com limite de 200 milhões de passos.** Mantenha esses testes curtos (120 quadros com horda cabem).
- **Uma instrução por linha**, sem `let mut`, sem `as`: use `x.to_u64()`, `x.to_f32()`.
- **Literais de ponto flutuante** pegam o tipo do outro operando; anote um lado quando não houver.
- **`@export`** exige `ffi: Ffi { symbols: ["zb_*"] }` em `package.blood`; fatias viram ponteiro e comprimento em elementos.
- **Ler `w[i]` como argumento na mesma chamada que passa `mut w`** dá `live_view` ("cannot mutate or move `w` while a view of it is still live"). Leia para um `let` antes: `let px = w[H_PX]`.
- **`explode` acha os zumbis pela grade.** Fora do `tick`, chame `build_grid` antes, como faz `boom` nos testes. Dentro do `tick` a grade é refeita depois que a horda anda; `reap` muda os índices, então nada pode usar a grade depois dele.
- **A fila de reações é o campo de pavio do próprio zumbi** (`Z_FUSE`), sem capacidade fixa. Quem está com o pavio aceso não sai do mundo nem com vida zero, até estourar.
- **`web/sim.mjs` repete as posições de `layout.blood`** (`H`, `Z` e a ordem das seções). Mudou num, mude no outro.
- **O buffer de zumbis não tem teto:** `Sim` dobra `z` e `g` quando falta espaço. Não reintroduza capacidade fixa de zumbis.
- **O painel de navegador do app roda poucos quadros por segundo quando está oculto.** Para conferir visual, use o console da página: `jogo.avancar(n)` simula `n` quadros, desenha e para se abrir uma escolha de carta; `jogo.avancar(n, 0)` escolhe sempre a primeira; `await jogo.robo(180)` joga com o robô até os 3 minutos; `jogo.recomecar(42)` recomeça com a semente 42. `jogo.mundo()` e `jogo.zumbis()` devolvem `w` e `z` (são funções), com as posições em `jogo.H` e `jogo.Z`.
- **A separação entre zumbis é a parte cara do passo.** Cada metade da horda a calcula em passos alternados (`H_STEPS`): com 16 mil amontoados, o quadro caiu de 13 ms para 5,6 ms.
- **Ao mexer em `data.blood`, meça com muitas sementes.** Com 5, o acaso muda o resultado de uma estratégia em 2 partidas; por isso o padrão são 20. Para comparar variantes sem trocar o binário que a página usa, compile em outra pasta e passe `--wasm`.
- **Regra que passa no teste pode nunca acontecer em jogo.** Conte o evento dela em partidas do robô, com `eventCount`.

## Regras do projeto

- Comentários, nomes de teste e textos do jogo em português. Identificadores em inglês, como no código atual.
- Toda regra de jogo nova ganha um teste em Blood.
- Antes de dar por pronto: `blood check`, `blood test`, compilar o WebAssembly, `node web/smoke.mjs` e abrir a página sem erros no console.
- Não faça commit: quem revisa e faz commit é a sessão orquestradora.
- Se uma decisão de design do `GDD.md` se mostrar errada na prática, mude o código do jeito que funciona e registre a mudança no `GDD.md` (seção 17).
- Se esbarrar em falha do compilador Blood, contorne e anote aqui em "O que já aprendemos".
