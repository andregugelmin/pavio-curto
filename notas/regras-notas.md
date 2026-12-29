# Baús, Regenerador e projéteis

Nenhuma constante de `data.blood` mudou nestes três trabalhos. As novas estão nos arquivos de regra. Testes: `chest_tests.blood`, `elites_tests.blood`, `hits_tests.blood`.

**Situação em 28/12/2026:** as regras em `.blood` estão paradas; a última mudança foi o ataque automático. Pode medir.

Testes de regra que dependem dos números de `data.blood`, se um deles falhar durante o ajuste:

- `elites_tests.blood`: o Regenerador cai entre 9,5 e 15 s de foco (1:30 com o Lança-mísseis no nível 2 e 3:00 no nível 4). Depende da vida da horda, de `ELITE_HP` e do Lança-mísseis.
- `hazards_tests.blood`: tempo de vida no fogo e no cerco, dos 1:30 aos 15:00. Depende de `contact_damage`.

## Baús

O formato está na seção "Baús" do `AGENTS.md`. Constantes em `progress.blood`: `CHEST_ELITE` 3, `CHEST_BOSS` 5, `CHEST_FRESH` 0,2.

- **Item novo é regra nova.** O baú antigo só subia nível do que o jogador tinha. A chance de um em cinco é uma escolha, não uma medida: mais que isso e o baú enche os 12 espaços no lugar do jogador.
- **Uma evolução por baú.** Com duas armas prontas, a segunda espera o próximo.
- **Falta medir o equilíbrio.** O jogador passa a receber o triplo por elite e o quíntuplo por chefe. Rodar `--montagem` e `--cheia`: o `GDD.md` (0.9) registra que baú generoso tira o valor de escolher bem.
- **Na página:** `text` do Regenerador em `web/meta/codex.mjs` ainda diz que ele "recupera vida o tempo todo"; agora só se cura depois de 3 s sem apanhar.

## Regenerador

Ele curava 4% da vida por segundo sem parar. Como a vida do elite é 25 vezes a do comum, que já engrossa com o tempo, a cura passava o dano do jogador. Agora só se cura sem estado nenhum e 3 s depois do último golpe (`REGEN_WAIT`, em `horde.blood`).

Segundos até cair, com o elite Andarilho parado a 200, só com o Lança-mísseis. "Outros" é o Veloz.

| nasce em | nível da arma | vida | cura por segundo | antes | depois | outros, depois |
|---|---|---|---|---|---|---|
| 1:30 | 2 | 4260 | 170 | 16,2 | 9,9 | 9,9 |
| 1:30 | 3 | 4260 | 170 | | 6,1 | 6,1 |
| 3:00 | 3 | 10403 | 416 | 53,1 | 15,7 | 15,7 |
| 3:00 | 4 | 10403 | 416 | | 11,9 | 11,9 |
| 4:30 | 4 | 29625 | 1185 | não cai | 34,6 | 34,6 |

O "depois" já inclui o leque novo dos mísseis; só com a regra da cura, 3:00 no nível 3 dava 16,3 e 4:30 no nível 4 dava 39. Largado, ele espera 3 s e volta 4% por segundo: 8 s longe devolvem 20%.

### Os outros modificadores

- **Veloz, Explosivo e Escoltado** caem no mesmo tempo (até 1,2 s de diferença). O modificador não os torna mais duros.
- **Isolante** cai no mesmo tempo com míssil, mas leva mais com armas de estado: aos 1:30, 31,6 s contra 26,4 com o Rifle Tesla no nível 2. É o que ele promete ser. Aos 3:00 ele não cai em 60 s com o Rifle Tesla.
- **O problema que sobra é de todos os elites:** aos 4:30 nenhum cai em 15 s só com o Lança-mísseis, o Morteiro ou o Rifle Tesla, e o Rifle Tesla já leva 26 s ou mais aos 1:30. Só o Lança-chamas dá conta (12 s no Andarilho, medido com a regra antiga). Vem de `ELITE_HP` (25) vezes o endurecimento da horda. O Gordo é o pior: 101 mil de vida aos 4:30. É número de equilíbrio e ficou como está.

## Projéteis

O que fazia o tiro atravessar, do lado da simulação:

| causa | conserto |
|---|---|
| com dois mísseis (níveis 3 e 4), nenhum ia para o meio: a 300, 0% de acerto | os dois do meio vão paralelos, 14 entre eles |
| o mesmo com dois raios do Tesla, duas lanças, duas bolas de piche | um sempre na linha da mira, o outro para um lado ao acaso |
| desvio sorteado de até 0,03 rad | 0,015 |
| área de acerto menor que o desenho | folga de 7 (vezes o tamanho, no elite) para quem é raspado; elipse nos chefes, com as medidas de `mira-notas.md` |
| só o ponto final do passo era testado | o trecho inteiro: míssil, bala, chumbo, lança, bumerangue, enxame, estilhaço |
| o tiro nascia 14 a 16 à frente e pulava quem estava colado no jogador | o primeiro trecho começa no jogador e ignora quem está atrás |
| raio e jato tratavam o elite como zumbi de tamanho comum | o corpo a mais conta |

- **A folga não adianta a explosão.** De frente o míssil ainda estoura no corpo; a folga só vale no ponto em que ele passaria reto.
- **Quem atravessa fere o mesmo que antes,** em média; o que mudou é que a soma não depende mais de onde o passo cai.
- **Ninguém é ignorado por estar com pavio aceso, empurrado ou recém-saído da terra.** O Escavador sob o chão continua a salvo, de propósito.
- **Não mudou:** a explosão mede a distância ao centro do elite, não à beirada. Bala e chumbo não ganharam a folga do desenho.

Tempo por passo, mediana, com 16 mil zumbis e outra sessão usando a máquina, versões intercaladas: só a horda, 12,5 ms antes e 12,4 depois; com até 542 projéteis no ar, 9,3 e 9,4.

## O que mudou para o robô: baús, Regenerador e projéteis

`--so-robo`, sementes 1 a 6, com o wasm de antes, o de baús com Regenerador e o de tudo. São poucas partidas: serve de aviso, não de medida.

| critério | antes | baús e Regenerador | tudo |
|---|---|---|---|
| descuidado, tempo médio | 2:54 | 2:49 | **4:28, falha** |
| só Lança-mísseis morre antes dos 5:00 | 50%, falha | 33%, falha | passa (4 de 6) |
| quem prepara cai abaixo de metade da vida | falha | falha | falha |
| nível 20 perto dos 6:00 | 5:18, falha | passa | passa |

- **O descuidado mais longo vem da mira.** Só apareceu com os projéteis novos: o tiro que atravessava agora acerta. Precisa de um acerto no equilíbrio.
- **As outras falhas já existiam** no wasm de antes, nestas sementes.

## Fogo e outros perigos

### O que matava

- **Os zumbis em chamas dentro do fogo, mais que o fogo.** Cada um mordia em dobro, até quatro ao mesmo tempo. Aos 5:00, quatro deles tiravam a vida inteira em 0,3 s; quatro limpos, em 0,7 s.
- **O fogo do Napalm,** o único que feria, tirava o dobro de uma mordida desde o primeiro instante: 63 por segundo aos 5:00.
- **Poças sobrepostas já não somavam.** O fogo no chão e a mordida, sim.
- **Quase todo fogo que se vê no chão é inofensivo:** o dos Coquetéis e o da Muralha. As reações não deixam fogo no chão. Não há como saber qual dos casos foi o do dono do projeto; pelos números, o mais provável é ter entrado numa poça cheia de zumbis em chamas.

### Medidas

Jogador parado, vida cheia (100), sem Couraça: vida perdida no primeiro segundo e tempo até morrer. Antes da seta, a regra antiga.

| fonte | 1:30 | 3:00 | 5:00 | 8:00 |
|---|---|---|---|---|
| fogo do Napalm | 9, 10,3 s → 2, 11 s | 36, 2,8 s → 5, 5,9 s | 73, 1,4 s → 5, 5,9 s | 0,7 s → 5, 5,9 s |
| 1 zumbi em chamas | 9, 10,3 s → 5, 10,7 s | 36, 2,8 s → 22, 3,3 s | 73, 1,4 s → 42, 2,1 s | 0,7 s → 2 s |
| 4 zumbis em chamas | 34, 2,9 s → 22, 3,3 s | 0,7 s → 2 s | 0,3 s → 2 s | 0,2 s → 2 s |
| 4 zumbis limpos | 5,5 s, igual | 1,4 s → 2 s | 0,7 s → 2 s | 0,3 s → 2 s |
| 1 zumbi limpo | 18,6 s, igual | 5,5 s, igual | 2,7 s, igual | 1,3 s → 2 s |
| Coquetéis, Muralha, gosma | não ferem | não ferem | não ferem | não ferem |

Estas não mudam com o minuto:

| fonte | antes | depois |
|---|---|---|
| 1 cuspe a cada 3 s | 6 de vida cada; 48 s | igual |
| 20 cuspes juntos | mata na hora | tira 45 |
| 6 Inflados juntos, a 20 de distância | tira 81 | tira 14 |
| 10 Inflados em 1 s | mata em 0,7 s | tira 27 |
| elite Explosivo, a 20 | tira 31 | igual |
| pisão; investida (não simulados, pela tabela) | 30; 40 | igual |

Atravessar correndo, aos 5:00: uma poça de 120 custava 46 de vida e custa 2; um campo de 500 matava e custa 34.

### A regra

Os números estão em `hazards.blood`, com o motivo de cada um, e no `AGENTS.md` ("O que fere o jogador"). **Nenhuma constante de `data.blood` mudou.**

- Perigo de chão: folga de 0,35 s, dano que cresce por 1,5 s, teto de 20% da vida por segundo, sem somar. O fogo do zumbi em chamas entrou nesta conta; a mordida dele é a normal.
- Respiro de 0,6 s depois de um golpe de 10% da vida ou mais.
- Reserva: no máximo 45% da vida de uma vez, e 27,5% por segundo depois disso. **Vale também para o contato**, porque sem isso o cerco aos 5:00 matava em 0,7 s.
- Napalm e barril automáticos não ferem o dono. Na mão, ferem, com a regra nova.

### O que mudou para o robô

`--so-robo`, sementes 1 a 6, mesmo `data.blood`, só com a regra nova de diferença. São poucas partidas.

| estratégia | antes | depois |
|---|---|---|
| só mísseis | 4:28, morre em 3 de 6 | igual |
| óleo e mísseis; barris e Lança-chamas; granada e Rifle Tesla | sobrevivem sempre | igual |
| granada e Morteiro | 4:48, 2 de 6 | igual |
| descuidado | 4:38, 2 de 6 | igual |
| só Lança-chamas | 4:37, 2 de 6 | 4:26, 4 de 6 |
| só Rifle Tesla | 2:18, 6 de 6 | 2:11, 6 de 6 |

- **O robô quase não sentiu.** Ele foge do que o fere. Um jogador que erra sente bem mais, e o robô não mede isso.
- **Quatro critérios falham, e os mesmos quatro já falhavam antes da regra:** só mísseis (50%), quem prepara cai abaixo de metade da vida, descuidado (4:38) e nível 20 (5:17).
- **Mexer no contato pesa menos de cheio:** acima de 50 por segundo, o que decide é a reserva. Para apertar o cerco tarde, mexa em `BURST` e `BURST_BACK`, ou no quanto o jogador já chega ferido.
- Falta medir com 20 sementes ou mais, `--cheia` e as ameaças altas.

Tempo por passo com 16 mil zumbis: 11,7 ms antes e 11,6 depois.

## Ataque automático

Os dois ataques da mão disparam sozinhos por padrão. As regras de cada arma estão no `AGENTS.md`, em "Ataque automático".

### O que mudou para o robô

- **Os robôs de hoje precisam de `config.auto = false`.** Sem isso, `fire` e `prep` de `sim.step` são ignorados: o detonador sai para onde `mx, my` apontar e o preparador cai ao acaso. Eles rodam sem erro, mas medem outra coisa.
- Onde pôr: na configuração que vai para `Sim.create` ou `sim.restart`, no primeiro nível, junto de `items` e `rules`. Em `web/smoke.mjs`, é o que `configFor` devolve. Sem configuração nenhuma (`Sim.create(m, 1)`), a partida é automática; ponha `sim.auto = false` depois de cada `restart`.
- `autoFire` e `autoPrep` separam os dois e valem mais que `auto`. Em Blood são `CFG_AUTO_FIRE` (19) e `CFG_AUTO_PREP` (20).
- **`handsOff` não segura mais nada no automático:** para medir sem as mãos, desligue os dois e não aperte os botões.
- **Para medir o jogo como ele é agora,** falta um robô que só ande, mire e use a isca. O que resta decidir com a mira é onde *não* atirar.
- Nos testes em Blood, `empty_world()` já vem com os botões; quem usa `init` direto chama `by_hand`.

### Quanto custa

5 minutos, 18 sementes por personagem, mesmos números, cartas da mesma lista. No botão, a estratégia de preparar do robô; no automático, um robô simples que mira no maior aglomerado e solta a isca nele.

| personagem | no botão: mortes, cadeias de 60+ | automático | automático com sorteio puro |
|---|---|---|---|
| Sapador | 0 de 18, 83 | 0 de 18, 74 | 0 de 18, 75 |
| Piromaníaca | 0 de 18, 75 | 4 de 18, 64 | 4 de 18, 66 |
| Geada | 3 de 18, 103 | 9 de 18, 67 | 11 de 18, 55 |
| Eletricista | 0 de 18, 84 | 7 de 18, 65 | 1 de 18, 73 |

- **O automático é mais difícil,** porque o detonador gasta o preparo antes de juntar gente. Geada e Eletricista sentem mais. Parte da diferença é do robô, que é mais simples.
- **Sorteio com alvo ou puro: empate** (20 e 16 mortes em 72 partidas). Ficou o com alvo, que não joga no vazio e guarda a carga no começo da partida, quando há poucos zumbis.
