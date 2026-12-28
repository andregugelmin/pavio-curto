# Arsenal variado — notas da simulação

Feito em 28/12/2026. O contrato para desenhar e dar som está no `AGENTS.md`, em "Arsenal: o que há de novo". Aqui ficam o que a página precisa ligar, as decisões e as medidas.

## O que mudou no jogo

- O personagem começa só com o par dele, que o jogador mira. Todo o resto vem por carta e dispara sozinho: até 6 armas (com as duas da mão) e 6 passivas.
- São 30 armas, 20 passivas e 15 evoluções. Antes eram 14, 10 e 8.
- Os níveis 3 e 5 de toda arma mudam o que ela faz, inclusive nas 14 antigas.
- Acabaram as cartas de troca.

## O que a página precisa ligar

**Enquanto o primeiro item não for feito, nenhuma das 26 novidades aparece nas cartas.** A página continua jogável: só com o conjunto antigo, já no modelo novo.

1. **`meta/data.mjs`, `ITEMS`:** acrescentar os 26 itens novos. A família e quem já vem liberado estão em `ARSENAL`, no `sim.mjs`, e os nomes, em `ITEMS`. O teste `meta/tests/data.test.mjs` confere a contagem por categoria (4, 4, 6, 10) e vai pedir a nova: 4, 4, 22, 20.
2. **`meta/data.mjs`, `SLOTS`:** os limites agora são 6 armas ao todo e 6 passivas (`CARRY`, no `sim.mjs`), e não 1, 1, 3 e 4 por categoria.
3. **`tests/marco3.test.mjs`:** espera 8 evoluções; agora são 15. É o único teste da página que falha hoje.
4. **`hud.mjs`, `inHand`:** usar `sim.fireItem` e `sim.prepItem`. Procurar pelo `slot` pode achar uma arma automática.
5. **`render/from-sim.mjs`:** o mesmo em `GUNS`; ler a seção `arms`; e tratar `throws` de armas que não estão na mão.
6. **Ícones** dos 26 itens e das 7 evoluções novas, em `render/tools/things.mjs`. Sem eles a carta mostra a forma da categoria.
7. **Sons** dos 9 eventos novos, em `EVENT_SOUNDS`.
8. **`meta/data.mjs`, `THREATS`:** na ameaça 5, acrescentar `hordeHp: 1.2` ("Dois elites por vez, e a horda com 20% mais vida"); na 8, `hordeHp: 1.5` ("Chefes e horda com 50% mais vida"). Valores que substituem, não que somam. Sem isso as ameaças 5 e 10 ficam mais fáceis que o pedido (medidas abaixo).
9. **Dica do Colosso:** a placa só cede a uma cadeia com reações. Vale trocar o texto da primeira vez.
10. **Enciclopédia:** verbetes das armas, passivas e evoluções novas.

### Liberados desde o começo

Aspersor, Bola de piche, Brasas, Muralha de fogo, Lança de gelo, Aura gélida, Cerca elétrica, Serra, Bumerangue, Torreta, Escopeta, Campo de espinhos, Carregador, Luneta, Soro, Couraça, Fita isolante e Quebra-gelo.

### Prêmios de conquista

São propostas; os números são da sessão da página.

| Item | Conquista sugerida | Por quê |
|---|---|---|
| Nuvem de tempestade | chegar aos 8:00 | chega junto com o Capacitor, que combina com ela |
| Enxame | 40 mil abates numa partida | é a arma de quem já derruba multidões |
| Bomba-relógio | cadeia de 250 | premia quem espera para detonar |
| Feixe | vencer a primeira vez | é a arma que mais ajuda |
| Olho clínico | nível 25 | só rende com várias armas de golpe direto |
| Combustível | cadeia de 300 | só rende para quem prepara |
| Trevo | abrir três baús numa partida, se a página quiser contar isso | fala de itens e baús |
| Eco | vencer na ameaça 2 | multiplica o que já está montado |

## Decisões

- **As duas armas da mão contam nas 6.** Sobram 4 lugares, então escolher uma arma ainda fecha a porta para outra.
- **Arma de personagem que vem por carta** recarrega 1,8 vez mais devagar (o Rifle Tesla, 1,2). Barril e Carga automáticos já caem com o pavio aceso, porque ninguém os acenderia.
- **Placa do Colosso pede reação.** A família neutra ficou forte o bastante para 13 de 200 robôs que só atiram vencerem. Em vez de enfraquecê-la, a placa passou a exigir que um quarto do tamanho da cadeia venha de reações. Todo personagem tem um preparador na mão, então nenhuma construção trava.
- **Ímã dá XP, e Quebra-gelo vale para piche e choque.** Na primeira medida, os dois pioravam a partida de quem os pegava.
- **Poça que não faz mal precisa parecer que não faz mal.** O robô desviava das poças automáticas e se encurralava; um jogador faria o mesmo. O último campo de `puddles` é 1 nelas: vale desenhar a borda de outro jeito.
- **O óleo atrasa 10% quem está encharcado.** Antes, óleo sem detonador não ajudava em nada.
- **Regra de ameaça `hordeHp`.** Mais dano de contato, mais velocidade, fúria mais cedo e chefes com mais vida quase não mudaram a ameaça 10; mais vida da horda mudou.

