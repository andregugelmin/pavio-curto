# Pavio Curto

Jogo de sobrevivência contra hordas para navegador, visto de cima. A horda é o combustível: você encharca os zumbis de óleo e detona, e a reação em cadeia percorre a multidão. Cadeias grandes multiplicam o XP.

**Em desenvolvimento.** O jogo abre, joga do menu ao fim da partida e salva o progresso, mas o arsenal, o equilíbrio e o acabamento ainda estão mudando.

## Como é feito

- A simulação é escrita em [Blood](https://blood-lang.org/) (versão 0.0.25) e compilada para WebAssembly. Ela guarda a horda em buffers que crescem sem limite de zumbis.
- A página desenha em WebGL2 direto desses buffers, sintetiza todo o som com Web Audio e guarda o progresso no navegador.
- Não há dependências de JavaScript: só Node para o servidor local e os testes.

## Jogar

Jogue no navegador: https://andregugelmin.github.io/pavio-curto/

Para rodar no seu computador, o `web/zumbis.wasm` já vem compilado, então basta o Node:

```
node web/server.mjs
```

Depois abra `http://localhost:5173`.

Controles: WASD para andar, mouse para mirar, espaço solta a isca, Esc pausa, F3 abre o medidor de desempenho. Os dois ataques do personagem saem sozinhos: o principal vai para onde você mira, o segundo cai na horda, numa direção sorteada. Em Opções, Partida, dá para desligar o ataque automático; aí o botão esquerdo dispara o principal e o direito arremessa o segundo.

## Desenvolver

É preciso ter o Blood 0.0.25 e o LLVM no caminho.

```
blood check
blood test
blood build zumbis --target wasm32-unknown-unknown --emit cdylib -o web/zumbis.wasm
node web/smoke.mjs
node --test "web/meta/tests/*.test.mjs"
```

`node web/smoke.mjs` roda robôs que jogam partidas inteiras e confere os critérios de equilíbrio.

## Onde está cada coisa

| Caminho | O que é |
|---|---|
| `GDD.md` | o documento de design, com o registro de decisões |
| `AGENTS.md` | guia de desenvolvimento: ambiente, formato dos buffers, eventos, armadilhas |
| `*.blood` | simulação e testes |
| `web/` | página, desenho (`render/`), som (`audio/`), menus e progresso (`meta/`) |
| `notas/` | notas e capturas de cada etapa |
