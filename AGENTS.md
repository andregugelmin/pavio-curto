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
| robô de equilíbrio e horda, sem navegador | `node web/smoke.mjs` (só o robô: `--so-robo`; evolução no tempo: `--linha`) |
| servir a página | `node web/server.mjs` (porta 5173; pode já estar no ar) |

## Referência de Blood

A linguagem é nova e não está no seu treinamento. Leia antes de escrever:

- `C:\Users\andre\.blood\share\blood\skill\SKILL.md`
- `C:\Users\andre\.blood\share\blood\skill\references\language.md`, `errors.md`, `traps.md`
- `blood guide ffi`, `blood guide testing`, `blood map --sig 'std.f32.*'`

O código existente (`sim.blood`, `web.blood`, `sim_tests.blood`) é o melhor exemplo do estilo que compila.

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
- **A página e `web/smoke.mjs` repetem as posições do cabeçalho e dos campos do zumbi** (`H` e `Z`). Mudou em `sim.blood`, mude nos dois.
- **O buffer de zumbis não tem teto:** a página dobra `z` e `g` quando falta espaço. Não reintroduza capacidade fixa de zumbis.
- **O painel de navegador do app roda poucos quadros por segundo quando está oculto.** Para conferir visual, use `jogo.avancar(n)` no console da página, que simula `n` quadros e desenha.

## Regras do projeto

- Comentários, nomes de teste e textos do jogo em português. Identificadores em inglês, como no código atual.
- Toda regra de jogo nova ganha um teste em Blood.
- Antes de dar por pronto: `blood check`, `blood test`, compilar o WebAssembly, `node web/smoke.mjs` e abrir a página sem erros no console.
- Não faça commit: quem revisa e faz commit é a sessão orquestradora.
- Se uma decisão de design do `GDD.md` se mostrar errada na prática, mude o código do jeito que funciona e registre a mudança no `GDD.md` (seção 17).
- Se esbarrar em falha do compilador Blood, contorne e anote aqui em "O que já aprendemos".
