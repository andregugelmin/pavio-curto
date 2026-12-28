# Baús, Regenerador e projéteis

Nenhuma constante de `data.blood` mudou nestes três trabalhos. As novas estão nos arquivos de regra. Testes: `chest_tests.blood`, `elites_tests.blood`, `hits_tests.blood`.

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

## O que mudou para o robô

`--so-robo`, sementes 1 a 6, com o wasm de antes, o de baús com Regenerador e o de tudo. São poucas partidas: serve de aviso, não de medida.

| critério | antes | baús e Regenerador | tudo |
|---|---|---|---|
| descuidado, tempo médio | 2:54 | 2:49 | **4:28, falha** |
| só Lança-mísseis morre antes dos 5:00 | 50%, falha | 33%, falha | passa (4 de 6) |
| quem prepara cai abaixo de metade da vida | falha | falha | falha |
| nível 20 perto dos 6:00 | 5:18, falha | passa | passa |

- **O descuidado mais longo vem da mira.** Só apareceu com os projéteis novos: o tiro que atravessava agora acerta. Precisa de um acerto no equilíbrio.
- **As outras falhas já existiam** no wasm de antes, nestas sementes.
