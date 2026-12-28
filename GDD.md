# Pavio Curto — documento de design

Versão 0.9, 28/12/2026. Documento vivo: os números são pontos de partida para ajustar jogando. Nome provisório.

## 1. Visão

Um jogo de sobrevivência contra hordas, para navegador, em partidas de 15 minutos. Você não mata zumbis um a um: você **prepara a horda e a detona**. Um míssil no lugar certo mata mil.

**Frase do jogo:** a horda é o combustível.

**Em que ele difere dos jogos do gênero:** neles a horda é só alvo e a habilidade está em montar a combinação de armas. Aqui a horda reage entre si, e a habilidade está também no momento a momento: juntar, preparar, segurar o dedo e detonar.

**Plataforma da primeira versão:** navegador de computador, teclado e mouse. Celular e controle ficam fora.

## 2. Pilares

1. **Reação em cadeia.** Preparar e detonar é o que rende mais. Há armas neutras, que só ferem, e servem para sobreviver enquanto se prepara.
2. **Ganância.** Quanto maior a cadeia, maior a recompensa, e maior o risco de esperar por ela.
3. **Leitura de relance.** Com dez mil zumbis na tela, dá para ver na hora o que está preparado e o que não está.
4. **Todo conjunto de armas tem resposta.** Nenhum inimigo trava uma partida por causa das armas que você pegou.

## 3. Loop

**A cada 10 segundos:** a horda se aproxima → você a junta (andando e com a isca) → aplica um estado → decide se detona agora ou espera juntar mais → detona → recolhe o XP.

**A cada minuto:** sobe de nível duas ou três vezes, escolhendo 1 de 3 melhorias. Um tipo novo de inimigo ou um elite muda o que funciona.

**A cada partida:** ganha sucata, libera armas, personagens e níveis de ameaça.

### O que impede detonar sempre na hora

- **Multiplicador de cadeia** (seção 5): cadeias pequenas rendem pouco.
- **Preparo custa tempo:** o preparador tem recarga, então a área preparada é limitada.

### O que impede esperar para sempre

- **Fúria:** um zumbi vivo há mais de 40 segundos fica 60% mais rápido e muda de cor.
- **Faxineiros** desfazem o preparo (seção 8).
- **Dano de contato** cresce com o tempo de partida.

## 4. Controles

| Entrada | Ação |
|---|---|
| WASD ou setas | mover |
| Mouse | mirar |
| sozinho | **detonador**: a arma que causa explosão, fogo ou choque sai para onde você mira |
| sozinho | **preparador**: arremessa algo que aplica um estado para um lado ao acaso onde há zumbis |
| Espaço | **isca**: atrai os zumbis de uma área por 4 s, recarga de 8 s |
| Esc | pausa |

Só a isca é manual. A opção "ataque manual" devolve o detonador ao botão esquerdo e o preparador ao direito, no cursor.

Até a 0.9 os dois ficavam nos botões, para que não atirar fosse uma decisão com a horda encharcada. No automático, a decisão passa a ser para onde mirar e onde ficar.

As duas armas da mão são as do personagem, a partida inteira. Todas as outras vêm por carta, são **automáticas** e não pedem atenção.

## 5. Estados, reações e cadeias

### Estados

Cada zumbi tem no máximo um estado por vez. Um estado novo reage com o anterior ou o substitui.

| Estado | Cor | Dura | Efeito sozinho |
|---|---|---|---|
| Óleo | preto brilhante | 12 s | 10% mais lento; o Corredor escorrega e perde 55% |
| Fogo | laranja | 4 s | 55 de dano por segundo; passa por contato com 80% de chance por segundo, com o tempo que resta |
| Gelo | ciano | 3 s | parado |
| Choque | amarelo piscando | 1,5 s | 10 de dano por segundo, 50% mais lento; salta para 1 vizinho a até 47; morde 30% menos |

**Preparar também ajuda o golpe direto:** bala, lâmina e feixe ferem o dobro em quem tem algum estado. Zumbi parado ou no piche não fere por contato.

O dano de fogo, choque, curto-circuito, estilhaço, plasma, jato, barril e carga cresce com 90% do aumento da vida da horda. O da deflagração cresce só 20%, porque cada encharcado leva o dano de vários vizinhos.

### Reações

| Combinação | Nome | Resultado |
|---|---|---|
| Óleo + fogo ou explosão | Deflagração | o zumbi explode (raio 55, dano 120) e passa a reação aos encharcados no raio |
| Óleo + choque | Curto-circuito | o choque percorre todos os encharcados encostados e os atordoa por 2 s, com 120 de dano |
| Óleo + gelo | Piche | fica 50% mais lento por 8 s e continua valendo como encharcado |
| Fogo + gelo | Vapor | anula os dois e cria uma nuvem; zumbis dentro dela perdem o alvo por 3 s |
| Fogo + choque | Plasma | pulso (dano 100) que incendeia os vizinhos no raio 75; quem ele acendeu não faz outro plasma |
| Gelo + choque | Supercondutor | o choque causa dano triplo e estilhaça |
| Gelo + explosão | Estilhaço | o zumbi quebra e fere em raio 70 (dano 290); elite não quebra, perde 12% da vida cheia |

### Regras da cadeia

- **Só propaga pelo que foi preparado.** A deflagração consome o óleo. Zumbi sem óleo não passa a reação adiante. O tamanho da cadeia é o tamanho do seu preparo.
- **Propaga em onda.** Cada salto leva de 0,06 a 0,12 s. Isso dá a sensação de pavio queimando e distribui o custo de processamento por vários quadros.
- **Contagem.** Uma cadeia é o conjunto de abates ligados à mesma origem. Ela termina quando passa 0,6 s sem novo abate.

### Multiplicador de XP

| Abates na cadeia | Multiplicador |
|---|---|
| menos de 10 | 1× |
| 10 | 1,5× |
| 25 | 2× |
| 60 | 3× |
| 150 | 4× |
| 400 ou mais | 5× |

O contador aparece grande na tela enquanto a cadeia corre, e o som sobe de tom a cada faixa.

### Perigo para o jogador

- Suas explosões não ferem você, para o jogo fluir.
- **Fogo no chão e zumbi em chamas ferem aos poucos:** há uma folga curta, o dano cresce enquanto você fica e tem teto. Atravessar correndo custa pouco; parar mata em uns 6 s. Não somam entre si.
- **Fogo que suas armas automáticas criam não fere você.** Só o Napalm da mão.
- **Ninguém vai de cheio a morto em menos de 2 s,** e um golpe grande protege por 0,6 s de outros golpes.
- **O óleo que você joga com a mão deixa você 15% mais lento.** O das armas automáticas, não.
- Explosão de Inflado e de barril fere.

## 6. Armas e passivas

**O personagem começa com o par dele, que o jogador mira.** Tudo o mais é sorteado nas cartas, de qualquer família, e dispara sozinho. Cabem **6 armas** (com as duas da mão) e **6 passivas**, cada uma com 5 níveis. São 30 armas, 20 passivas e 15 evoluções, para que duas partidas não saiam iguais.

- **Os níveis 3 e 5 mudam o que a arma faz;** os níveis 2 e 4 só aumentam os números. A tabela por nível está no `AGENTS.md`, em "Arsenal".
- **Arma de personagem que vem por carta** também é automática, com recarga 1,8 vez maior. A mira do jogador vale mais que a da máquina.
- **O óleo e o fogo automáticos não atrapalham quem os soltou.**

### O par de cada personagem

| Botão | Arma | Como funciona | Aplica |
|---|---|---|---|
| esquerdo | Lança-mísseis | explode no contato | explosão |
| esquerdo | Lança-chamas | cone contínuo que empurra a horda | fogo |
| esquerdo | Rifle Tesla | raio em linha que atravessa vários zumbis | choque |
| esquerdo | Morteiro | cai no cursor depois de 0,5 s | explosão |
| direito | Galão de óleo | poça que encharca quem passa | óleo |
| direito | Granada criogênica | congela uma área | gelo |
| direito | Barril | explode com tiro, fogo ou barril vizinho; fere você | explosão |

### Armas automáticas

| Família | Armas | Papel |
|---|---|---|
| Óleo | Rastro de óleo, Aspersor, Bola de piche | preparam |
| Fogo | Coquetéis, Brasas, Muralha de fogo | detonam o óleo e ferem sozinhas |
| Gelo | Pulso criogênico, Lança de gelo, Aura gélida | seguram a horda e preparam o estilhaço |
| Choque | Bobina, Nuvem de tempestade, Cerca elétrica | espalham e atordoam |
| Explosão | Minas, Drone, Carga de demolição, Enxame, Bomba-relógio | detonam |
| Neutra | Serra, Bumerangue, Torreta, Escopeta, Campo de espinhos, Feixe | ferem sem gastar o preparo |

Cada uma ataca de um jeito que se reconhece de longe: projétil, área, órbita, feixe, armadilha, máquina deixada no chão, companheiro ou aura.

### Passivas

| Passiva | Efeito por nível |
|---|---|
| Pólvora | explosões maiores |
| Pavio rápido | recargas mais curtas |
| Mistura instável | chance de um zumbi sem óleo também deflagrar |
| Ímã | alcance de coleta e XP |
| Botas | velocidade |
| Colete | vida máxima |
| Sangue frio | estados duram mais, e quem está preparado morde menos (até metade) |
| Capacitor | saltos de choque |
| Estilhaços | mortos por explosão lançam fragmentos |
| Ganância | faixas do multiplicador menores |
| Carregador | projéteis a mais |
| Luneta | alcance e tamanho das armas que não explodem |
| Olho clínico | chance de um golpe direto ferir o triplo |
| Soro | recupera vida devagar |
| Couraça | menos dano sofrido |
| Fita isolante | poças, fogo no chão e máquinas duram mais e ficam maiores |
| Combustível | reações ferem mais, e cada uma adianta a recarga do preparador |
| Quebra-gelo | mais dano em quem está preso por gelo, piche ou choque |
| Trevo | mais itens no chão; baú pode render dois níveis |
| Eco | chance de uma automática disparar de novo |

### Evoluções

Arma no nível 5 mais a passiva indicada, em qualquer nível, ao abrir um baú. O baú evolui antes de subir nível. Além do efeito da tabela, a arma evoluída recarrega na metade do tempo; Serra e Feixe, que não recarregam, ferem o dobro.

| Arma | Passiva | Evolução |
|---|---|---|
| Lança-mísseis | Pólvora | Fragmentação: cada explosão solta 4 menores |
| Lança-chamas | Sangue frio | Napalm: o jato deixa fogo no chão |
| Rifle Tesla | Capacitor | Tempestade: raios caem em volta do alvo |
| Morteiro | Estilhaços | Bombardeio: três disparos por vez |
| Galão de óleo | Mistura instável | Oleoduto: a poça se espalha sozinha |
| Granada criogênica | Sangue frio | Nevasca: a área continua congelando |
| Minas | Pavio rápido | Campo minado: as minas atraem zumbis |
| Drone | Pólvora | Esquadrilha: três drones |
| Lança de gelo | Quebra-gelo | Zero absoluto: estilhaça quem já estava congelado |
| Nuvem de tempestade | Luneta | Supercélula: chove óleo embaixo das nuvens |
| Serra | Carregador | Moedor: as lâminas varrem de perto até longe |
| Bumerangue | Botas | Vendaval: sai de novo ao voltar |
| Torreta | Fita isolante | Sentinela: três de pé, balas que atravessam |
| Enxame | Eco | Praga: cada explosão solta outro míssil |
| Feixe | Olho clínico | Prisma: acende encharcados e estilhaça congelados |

### Subir de nível

- Aparecem 3 opções entre itens novos e níveis dos que você tem. Uma rerrolagem por partida (mais com melhoria permanente).
- **Garantia do pilar 4:** enquanto você não tiver nada que aplique estado, uma das 3 opções sempre aplica.
- **O que combina sai mais:** a outra metade de uma evolução começada pesa 3 no sorteio, um nível do que você já tem, 1,2, e um item qualquer, 1.
- Com tudo no máximo, as opções viram cura ou sucata.
- Meta de ritmo: nível 2 em 10 s, nível 10 aos 2 min, nível 20 aos 6 min, nível 40 aos 14 min.

## 7. Itens no chão

| Item | Efeito |
|---|---|
| Fragmento de XP | três tamanhos; fragmentos próximos se fundem quando há muitos |
| Kit médico | cura 25 |
| Ímã | puxa todo o XP do mapa |
| Tambor | encharca todos os zumbis na tela; só cai de zumbi que reagiu pelo próprio estado |
| Baú | solto por elites (3 itens) e chefes (5 itens). Uma arma pronta evolui, no máximo uma por baú; os outros itens são nível a mais em algo seu ou, uma vez em cinco, item novo, se houver espaço; cura se não houver mais nada |

## 8. Inimigos

| Inimigo | Entra aos | Comportamento | O que exige |
|---|---|---|---|
| Andarilho | 0:00 | anda reto até você | nada; é o combustível |
| Corredor | 0:00 | rápido, em zigue-zague, pouca vida; nos cercos chega em disparada | não basta fugir |
| Inflado | 2:00 | explode ao morrer (raio 52, que a Pólvora não aumenta) | ótimo dentro da horda, perigoso perto de você |
| Cuspidor | 3:00 | para a 300 de distância e atira devagar | ir até ele |
| Gordo | 4:00 | lento, muita vida (3,4 andarilhos), deixa gosma que atrasa você em 40% por 8 s | cuidar da rota |
| Uivador | 6:00 | acelera em 40% os zumbis no raio 150; no máximo 10 vivos | alvo prioritário |
| Blindado | 7:00 | recebe só 20% do dano de explosão enquanto está sem estado; preparado, a explosão entra inteira | preparar antes de explodir |
| Faxineiro | 8:00 | a cada 1,5 s remove qualquer estado no raio 110, menos pavio já aceso; no máximo 8 vivos | proteger o preparo |
| Escavador | 9:00 | vem sob o chão, onde nada o fere, para a 80 de você, avisa 0,7 s e surge; no máximo 5 vivos | não ficar parado |
| Ninho | 10:00 | parado; gera 1 andarilho a cada 0,8 s até ser destruído; um novo a cada 25 s, até 4 | atravessar a horda |

Mudanças em relação ao primeiro rascunho, para respeitar o pilar 4: o Blindado resiste em vez de ser imune, e o Faxineiro remove qualquer estado em vez de só óleo e fogo.

### Elites

Versão grande de um inimigo comum, com um modificador, a cada 90 s, com aviso 3 s antes. Solta um baú. Tem 25 vezes a vida do comum, 2,2 vezes o tamanho e fere o triplo.

Modificadores: Veloz (60% mais rápido), Regenerador (4% da vida por segundo, só sem estado nenhum e 3 s depois do último golpe), Explosivo (estoura em raio 150 ao morrer), Isolante (imune a estados), Escoltado (anda com 30 andarilhos em volta).

### Chefes

| Chefe | Quando | Mecânica |
|---|---|---|
| Açougueiro | 5:00 | a cada 5 s mira por 1 s e investe 640 em linha reta; fere 40 e mata os zumbis no caminho, que contam como cadeia sua |
| Colmeia | 10:00 | lenta; solta um ninho a cada 9 s; ao morrer se divide em 3 menores, e só conta quando as três morrem |
| Colosso | 15:00 | três placas de armadura; cada uma só quebra com uma cadeia de 60 ou mais perto dele, em que pelo menos um quarto do tamanho pedido seja de reações; ele traz 70 andarilhos e chama mais 40 a cada 6 s, que são a munição para isso. Com placas não perde vida. Quem fica a menos de 170 leva um pisão, avisado 1 s antes |

- **"Perto" é 380:** a cadeia já precisa ter o tamanho pedido quando mata alguém a essa distância. Cada cadeia quebra no máximo uma placa.
- **Placa não cede a tiro puro:** conta como reação cada zumbi preparado que reagiu, e um barril ou carga que você plantou vale 8. Barril do mapa e Inflado não contam. Como todo personagem tem um preparador na mão, nenhuma construção fica travada.
- **Chefe não é empurrado, não segue a isca e não para com gelo ou curto-circuito,** só anda à metade. Estilhaçá-lo tira 0,4% da vida.
- **Vida:** Açougueiro 40 mil, Colmeia 90 mil (22 mil cada parte), Colosso 250 mil. Todos avisam 5 s antes e soltam um baú.

## 9. Estrutura da partida

| Tempo | O que acontece |
|---|---|
| 0:00–2:00 | andarilhos e corredores; o jogador aprende a preparar e detonar |
| 2:00–5:00 | inflados e cuspidores; primeiro elite |
| 5:00 | Açougueiro |
| 5:00–10:00 | gordos, uivadores, blindados, faxineiros, escavadores |
| 10:00 | Colmeia; ninhos passam a aparecer |
| 10:00–15:00 | tudo junto, taxa máxima de nascimento |
| 15:00 | Colosso; vencê-lo é vencer a partida |
| depois | modo sem fim opcional, até morrer: vida cheia, espaço aberto em volta, e os três chefes de novo, um a cada 5 minutos, cada um com 35% a mais de vida que o anterior |

Taxa de nascimento: começa em 8 por segundo e ganha 0,3 por segundo a cada segundo até os 5:00, e 0,15 dali em diante. Depois de uma cadeia que limpa a tela (60 abates ou mais, e mais do que sobrou à vista), a taxa dobra por 5 s para não haver tempo morto.

**Cercos:** o primeiro minuto é calmo. A partir de 1:15, a cada 45 s, chegam 55 zumbis a mais por segundo durante 6 s, e quase metade dos andarilhos vira Corredor em disparada, mais rápido que o jogador por 5 s. Com um chefe avisado ou em campo não há cerco. É o que põe em perigo quem joga bem antes do Açougueiro.

**Contato, por segundo e por zumbi encostado:** 0,5 no primeiro minuto, 8 aos 2:00, 18 aos 3:00, 31 aos 4:00 e 36 aos 5:00; depois, mais 14 por minuto. **Vida da horda:** 3 vezes a inicial aos 2:00, 12 aos 4:00 e 22 aos 5:00; depois, mais 28 vezes por minuto. É depois dos 5:00 que a construção decide a partida.

Tela de resultado: tempo, abates, maior cadeia, sucata ganha, o que foi liberado.

## 10. Progressão entre partidas

**Uma moeda só: sucata.** Vem de abates, de cadeias grandes e de vencer.

- **Liberar conteúdo** é o principal: armas, passivas, personagens, a segunda arena.
- **Melhorias permanentes** são pequenas, no máximo +15% cada: vida, raio, recarga, alcance de coleta, rerrolagens.
- **Nível de ameaça:** vencer no nível N libera o N+1, até 10. Cada um soma uma regra: zumbis mais rápidos, faxineiros mais cedo, menos kits médicos, dois elites por vez, horda com mais vida. Onde nascem mais zumbis, cada nível pede mais XP na mesma medida, para a regra apertar em vez de ajudar. É o que sustenta jogar depois da primeira vitória.
- **Conquistas** liberam itens específicos (por exemplo, uma cadeia de 400 libera a Carga de demolição).

### Personagens

| Personagem | Começa com | Traço |
|---|---|---|
| Sapador | Lança-mísseis e Galão de óleo | explosões 10% maiores |
| Piromaníaca | Lança-chamas e Barril | fogo dura mais e o fogo no chão não a fere |
| Eletricista (liberável) | Rifle Tesla e Granada criogênica | um salto extra de choque |
| Geada (liberável) | Morteiro e Granada criogênica | congelados estilhaçam com raio maior |

A primeira versão sai com os dois primeiros.

### Arenas

A primeira versão tem uma: **Posto de gasolina**. Mapa aberto de 4000 × 4000, sem paredes, com bombas de combustível que explodem, poças de óleo fixas e carros que servem de barril grande. Paredes ficam fora por ora, porque os zumbis andam em linha reta e desviar de obstáculos é um sistema à parte.

## 11. Direção de arte e som

**Visual:** personagens, inimigos e armas são modelos feitos por código e fotografados em folhas de sprites animadas. O cenário é um posto de beira de estrada, com motel e rodovia, à noite. A luz do jogo vem do que o jogador faz: explosões em camadas, fogo e raios iluminam o chão e a horda.

**Leitura:** a noite e as roupas apagadas dos zumbis deixam os estados e as explosões como as cores fortes da tela. Cada estado tem cor própria e também uma marca de forma, para não depender só de cor. Cada arma automática precisa ser reconhecida pela silhueta do ataque.

**Som:** sintetizado no navegador, sem arquivos. O mais importante é o som da cadeia, que sobe de tom a cada faixa do multiplicador. Entra no marco 2, não no fim.

**Sensação:** tremor de tela proporcional à cadeia, breve câmera lenta ao passar de 150, manchas e chão queimado permanentes.

## 12. Telas

- Menu: jogar, escolher personagem, oficina (gastar sucata), conquistas.
- Jogo: vida, tempo, nível e barra de XP, contador de cadeia, recargas do preparador e da isca.
- Subir de nível: pausa, 3 cartas, rerrolar.
- Pausa: armas e passivas atuais, sair.
- Resultado.

## 13. Técnica

- **Simulação em Blood**, compilada para WebAssembly, com três buffers alocados pela página: mundo, zumbis e grade. O formato completo está no `AGENTS.md`, seção "Buffers e funções exportadas".
- **Zumbi tem 18 números;** a lista está no `AGENTS.md`.
- **Grade espacial de 125 × 125 células de 32**, cobrindo o mapa de 4000 × 4000.
- **Passo fixo de 60 por segundo**, com acumulador na página, e semente única por partida, para a mesma entrada dar sempre o mesmo resultado. Isso permite repetir partidas e testar equilíbrio com um robô. As escolhas de carta fazem parte da entrada.
- **Explosões pela grade espacial**, não percorrendo todos os zumbis, e uma fila de reações com atraso que limita quantas rodam por quadro.
- **Fragmentos de XP** com teto de 512 e fusão a partir de 256.
- **Desenho em WebGL2** com instâncias; painel, cartas e telas são HTML por cima.
- **Tabelas de armas e inimigos** como dados, em `data.blood`.
- **Progresso salvo no navegador**, com número de versão.
- **Testes:** um por reação, um por inimigo, um de propriedade para os tetos, e o robô sem navegador medindo quanto tempo cada combinação sobrevive.

## 14. Marcos

| Marco | Entrega | Pronto quando |
|---|---|---|
| 0. Prova da ideia | no protótipo atual: galão de óleo, deflagração em onda, contador e multiplicador | encharcar a horda e soltar um míssil é divertido. Se não for, o conceito volta para a prancheta |
| 1. Núcleo | câmera, mapa grande, WebGL, XP, subir de nível, os 3 tipos de arma, 4 inimigos | uma partida de 5 minutos prende |
| 2. Reações | os 4 estados, as 7 reações, todas as armas, elites, baús, som básico | uma cadeia de 400 acontece por mérito do jogador |
| 3. Partida completa | todos os inimigos, 3 chefes, evoluções, 15 minutos | dá para vencer, e não na primeira tentativa |
| 4. Entre partidas | sucata, oficina, 2 personagens, ameaça, conquistas | há motivo para a décima partida |
| 5. Acabamento | menus, equilíbrio, som completo, desempenho | alguém de fora joga sem explicação |

## 15. Riscos

| Risco | Como lidar |
|---|---|
| Preparar e detonar não ser divertido | marco 0 existe para descobrir isso cedo |
| Cadeias fáceis demais ou difíceis demais | a regra de só propagar pelo preparado e as faixas do multiplicador são os dois botões de ajuste |
| Blood é pré-alpha | a simulação é isolada da página; falhas do compilador são contornadas caso a caso |
| Desempenho com dezenas de milhares de zumbis | grade espacial, fila de reações e WebGL já no marco 1 |
| Escopo | a primeira versão tem 1 arena e 2 personagens; o resto é liberado depois |

## 16. Decisões fechadas

- **Nome e tema:** Pavio Curto, com zumbis.
- **Arte:** modelos feitos por código e gravados em folhas de sprites; a primeira ideia, geométrica, foi abandonada.
- **Som:** sintetizado no navegador, sem arquivos de áudio.
- **Entrada:** só teclado e mouse na primeira versão. Controle e celular ficam fora.
- **Placar entre jogadores:** fora. O recorde é local.
- **Marco 0:** como ninguém joga para dar o veredito a cada passo, ele é medido por um robô: a estratégia de preparar e detonar precisa render claramente mais XP por minuto do que só atirar, sem morrer mais. Se render, o conceito segue.
- **Idioma do jogo:** português.

## 17. Registro de mudanças

- 0.1 — primeira versão.
- 0.2 — decisões em aberto fechadas; critério do marco 0 passa a ser medido por robô.
- 0.3 — marco 0 implementado e medido (`node web/smoke.mjs`, 5 sementes, 3 minutos cada):
  - **Resultado:** preparar e detonar rende 4636 XP/min, contra 2107 de só atirar no mais próximo (2,20×) e 2303 de atirar no maior aglomerado sem óleo (2,01×). Ninguém morreu em nenhuma das três. O conceito segue.
  - **De onde vem o ganho:** os abates são quase iguais (5098 contra 4649). A diferença vem do multiplicador de cadeia, então as faixas dele são o ajuste mais sensível do jogo.
  - **Raio da poça:** 90 → 110. **Raio da deflagração:** 45 → 55. Com os números originais o ganho ficava entre 1,7× e 2,1×, conforme o robô se arriscava mais ou menos.
  - Recarga do galão (3 s), duração da poça (10 s), óleo (12 s), dano da deflagração (120), tabela do multiplicador e fúria ficaram como estavam.
  - **Empurrão das explosões** passa a crescer com a área: o da deflagração é bem menor que o do míssil. Com o empurrão antigo a onda soprava os vizinhos para fora do alcance e morria no meio.
  - **O multiplicador vale para a cadeia inteira:** ao passar de faixa, os abates anteriores da mesma cadeia são corrigidos na hora. Uma cadeia de 60 vale 180 de XP.
  - **Origem da cadeia:** cada míssil é uma origem. Barris acesos por ele somam na mesma cadeia. Dois mísseis são duas cadeias, então metralhar a horda encharcada divide a recompensa.
  - **A deflagração fere, não mata de graça:** o zumbi que estoura leva os 120 de dano, e o de muita vida pode sobreviver, sem o óleo.
  - **Risco baixo demais:** os robôs, que desviam bem, terminam com vida cheia, e só atirar quase não fere. O marco 1 precisa de pressão maior.
- 0.4 — marco 1a, simulação e regras (`node web/smoke.mjs`, até 5 minutos por partida):
  - **Resultado nas 5 sementes oficiais:** parado morre aos 0:13; só mísseis morre em 5 de 5 (média 3:04, nível 11,4); preparar e detonar sobrevive em 5 de 5 (nível 18,4), e em 4 delas passa por menos de metade da vida. Em 30 sementes, só mísseis morre em 25 e preparar e detonar sobrevive em 23.
  - **Controle:** mirar no aglomerado e usar isca, mas sem óleo, morre em 5 de 5. O que salva é o óleo, não a mira.
  - **A vida da horda cresce com o tempo** (o dobro aos 0:45, mais uma vez o valor inicial a cada 45 s). Regra nova, e a que mais separa as estratégias: míssil solto perde força, e a deflagração não, porque cada encharcado leva o dano de vários vizinhos.
  - **Dano de contato:** 2,5 por segundo por zumbi encostado, crescendo 100% do inicial a cada 30 s, com no máximo 4 zumbis ferindo ao mesmo tempo. Sem regeneração.
  - **Cerco:** cada zumbi mira um pouco à frente de quem corre, uns mais e outros menos. Quem fica mais de 1250 de lado ou 900 na vertical para trás volta para o anel, sem perder a idade.
  - **Velocidades maiores que as do protótipo:** andarilho 42 a 64, corredor 112 a 146. O mapa é maior, e o anel fica a 490 ou mais de distância.
  - **Abertura:** 36 andarilhos já à vista, para o nível 2 sair em cerca de 10 s.
  - **Curva de nível:** `20 + 5,5 × nível^2,5`. O robô chega ao nível 2 aos 0:10, ao 10 aos 1:50 e ao 18 ou 19 aos 5:00. O nível 20 aos 6 min é projeção: as partidas medidas param aos 5:00.
  - **Troca de preparador:** com o espaço único ocupado, o outro preparador aparece como carta de troca, mais rara, e herda o nível do que sai. É o que torna possível pegar o Barril e o que faz valer a garantia da seção 6. Preparador no nível 5 não recebe oferta de troca, a não ser pela garantia.
  - **Mistura instável não se espalha sozinha:** um seco aceso por ela não acende outros secos. Sem esse limite, numa horda densa a reação nunca pararia e o preparo deixaria de importar.
  - **O rastro de óleo não atrasa quem o deixou.** Só a poça do galão atrasa.
  - **Pólvora também aumenta a deflagração,** o barril e o inflado (inclusive o alcance em que eles ferem você).
  - **Inflado** estoura pelo mesmo pavio da deflagração e soma na cadeia de quem o matou. Fere até 22.
  - **Cuspidor:** no máximo 14 vivos, porque ele não chega perto e se acumularia; o excedente nasce andarilho. O cuspe tira 8.
  - **Isca** cai no cursor, até 450 de distância, com raio de 320; o atraído anda 80% mais rápido.
  - **Kit e ímã** têm chance por abate (1,2% e 0,4%) e intervalo mínimo entre dois iguais (12 e 35 s). Sem o intervalo, uma cadeia de 400 choveria kits. Kit não é gasto com a vida cheia.
  - **Lança-mísseis começa mais lento** que no protótipo: um tiro a cada 0,55 s, em vez de 0,2 s.
  - **Barris do mapa** nascem no anel a cada 6 s, até 70. Os plantados usam as vagas restantes até 128; sem vaga, some o mais distante.
  - **Ficou de fora:** a taxa de nascimento dobrar por 5 s depois de uma cadeia que limpa a tela (seção 9).
- 0.5 — segunda rodada da simulação: eventos, configuração da partida, alívio para iniciantes e ritmo (`node web/smoke.mjs`, agora com 20 sementes). **Os números daqui substituem os da 0.4.**
  - **Resultado:** parado morre aos 0:54; o descuidado, que só atira e ignora kits, aos 2:52; só mísseis morre em 18 de 20 (média 4:08, nível 13,3); preparar e detonar sobrevive em 18 de 20 (nível 17,4), e 14 desses 18 passam por menos de metade da vida.
  - **Dano de contato por zumbi encostado:** 0,5 por segundo no começo, 2 aos 2:00, 8 aos 3:00 e 24 aos 4:00. Dali em diante, mais 7,5 a cada minuto. O começo perdoa e o fim continua letal.
  - **Vida da horda:** 1,9 vez a inicial no primeiro minuto, 3 aos 2:00, 5 aos 3:00 e 9 aos 4:00. Dali em diante, mais 4 a cada minuto.
  - **Intervalo mínimo entre kits:** de 12 para 10 s.
  - **Curva de nível:** `20 + 6,9 × nível^2,5`. Nível 10 aos 2:01 e nível 20 aos 5:54, na média das 15 partidas de 20 que chegaram lá.
  - **Surto de nascimento (seção 9):** "limpar a tela" é uma cadeia de 60 ou mais que matou mais zumbis do que sobraram à vista. Tela vazia de verdade não acontece, porque a horda chega por todos os lados: com um limite de 25% de sobra, o surto nunca saía. Assim sai de 2 a 6 vezes em 5 minutos.
  - **Ameaça "Metade dos kits":** corta a chance e também dobra o intervalo mínimo. Só a chance quase não mudaria nada, porque numa cadeia grande quem manda é o intervalo.
  - **Arma inicial que ainda não existe** é trocada pela que existe na mesma categoria, para todo personagem ser jogável.
- 0.6 — marco 2 na simulação: os quatro estados, as sete reações, todas as armas e passivas da seção 6, elites, baú e Tambor. **Os números daqui substituem os da 0.5.** Medido com 20 sementes; a saída está em `notas/marco2-robo.txt`, e a tabela dos três conjuntos de sementes, em `notas/marco2-notas.md`.
  - **Uma estratégia por personagem inicial:** óleo e mísseis, barris e Lança-chamas, granada e Morteiro, granada e Rifle Tesla. Todas sobrevivem aos 5:00 na maioria das partidas, e só atirar com o mesmo detonador é sempre pior.
  - **O dano dos estados acompanha a vida da horda.** Sem isso, fogo, gelo e choque sumiam depois dos 3 minutos. É o ajuste que separou quem prepara de quem só atira; reforçar o detonador ajudava os dois por igual.
  - **O Tambor só cai de quem reagiu.** Caindo de qualquer morto, dava cadeia de 400 a quem só atirava em mais da metade das partidas.
  - **A Pólvora não aumenta mais o Inflado.** Uma fila deles chegou a 676 abates sem preparo nenhum. O raio foi de 60 para 52.
  - **Plasma não se espalha sozinho,** pelo mesmo motivo da Mistura instável: numa horda densa, nunca pararia.
  - **Fogo passa com o tempo que resta,** e não com 4 s novos, para sempre acabar.
  - **Troca de arma por carta:** vale para o detonador também. A chance caiu de 0,4 para 0,15 do peso de uma carta comum, porque agora há seis armas a oferecer.
  - **Zumbi em chamas acende o barril** em que encosta, e a cadeia continua sendo de quem pôs o fogo.
  - **O jato conta como um disparo por segundo** para a cadeia; cada jato sozinho dividiria a recompensa.
  - **Contato aos 4:00:** de 24 para 30,5 por segundo por zumbi. Barril fere 15, e não 30. Galão: raio de 110 para 102.
  - **Depois dos 5:00 aperta mais devagar:** vida e contato crescem a 20% do ritmo anterior, e a taxa de nascimento, à metade. É o que leva o óleo aos 10:00.
  - **Ainda desigual depois dos 5:00:** choque quase sempre chega aos 10:00, óleo na maioria, gelo às vezes e fogo quase nunca. Rever com as evoluções, no marco 3.
- 0.7 — marco 3 na simulação: dez inimigos, três chefes, evoluções, 15 minutos, vitória, modo sem fim e todas as regras de ameaça. As contas estão em `notas/marco3-notas.md`.
  - **Depois dos 5:00 a horda endurece a 25% do ritmo anterior,** e não a 20%.
  - **Curva de nível:** `20 + 7,3 × nível^2,5`.
- 0.8 — arsenal variado, a pedido do dono do projeto. **Os números daqui substituem os da 0.7.** As contas estão em `notas/arsenal-notas.md`.
  - **O personagem começa com um ataque que é dele, e o resto é sorteado.** São 30 armas, 20 passivas e 15 evoluções, com até 6 e 6 por partida. Acabaram as cartas de troca.
  - **Os níveis 3 e 5 de toda arma mudam o comportamento.** Foi preciso baixar os números das armas antigas nesses níveis, porque dois mísseis de força cheia valem mais que um nível.
  - **Família neutra:** abandona a regra de que nenhuma arma existe só para dar dano. A cadeia continua valendo mais: quem só atira morre, na média, antes dos 7 minutos.
  - **O golpe direto cresce com 50% do aumento da vida da horda,** contra 90% das reações. É o que mantém as neutras úteis sem ultrapassar o preparo.
  - **Placa do Colosso pede reação.** Sem isso, 13 de 200 robôs que só atiram venciam empilhando armas neutras. Preferimos essa regra a enfraquecer as armas.
  - **O óleo automático e o fogo automático não atrapalham o jogador,** que não escolheu onde eles caem.
  - **Ímã também dá XP, e o Quebra-gelo vale para piche e choque:** como passivas de um uso só, pioravam a partida de quem as pegava.
  - **Óleo da mão:** atrasa 15%, e não 30%, e o galão recarrega mais depressa. Era o personagem que menos vencia.
  - **Contato aos 4:00:** 30,5 por segundo por zumbi, como na 0.6; o arsenal novo pedia de volta.
  - **Ameaças 5 e 8 propõem horda com mais vida** (20% e 50%). Contato, velocidade, fúria e vida dos chefes quase não mudavam a taxa de vitória.
  - **Óleo atrasa 10% quem está encharcado,** para prestar também a quem ainda não tem como detonar.
  - **Arte:** a direção geométrica deu lugar a modelos feitos por código em folhas de sprites (seção 11).
- 0.9 — equilíbrio. **Os números daqui substituem os da 0.8.** Medidas em `notas/arsenal-notas.md`.
  - **Cercos a partir de 1:15** (seção 9). Mais dano de contato sozinho não assustava: quem joga bem não era alcançado. O que mudou foi a horda chegar mais rápida que ele.
  - **Montar com critério passou a valer a pena.** As passivas de reação valiam quase nada até na própria família e agora pesam bastante, a evolução é um salto de verdade, e o fim da partida cobra mais.
  - **O baú não ajuda a terminar evoluções.** Testamos dar preferência à arma que já tem o par: as evoluções apareciam mais, mas o baú montava no lugar do jogador, e escolher as cartas deixava de importar.
  - **Golpe direto fere o dobro em quem está preparado.** Liga as armas neutras ao preparo, em vez de só enfraquecê-las.
  - **O Blindado preparado sente a explosão inteira,** e o Corredor encharcado escorrega: preparar resolve os dois inimigos que mais matavam o Sapador.
  - **Curva de nível:** `20 + 8,6 × nível^2,5`, porque os cercos trazem mais XP.
- 0.10 — pedidos de quem jogou. Medidas em `notas/regras-notas.md`.
  - **Baú com vários itens:** 3 no de elite, 5 no de chefe. O item novo é raro de propósito: sorteado sem critério, ele ocupa o espaço que o jogador escolheria.
  - **O Regenerador para de se curar** enquanto apanha e enquanto tem um estado. Antes, só com o Lança-mísseis, ele levava 53 s para cair aos 3:00 e não caía mais aos 4:30.
  - **Mira certa sempre acerta.** Número par de projéteis tem sempre um na linha da mira; o míssil acerta também a beirada do corpo desenhado, e nenhum projétil pula ninguém entre dois passos.
  - **O fogo avisa antes de matar.** Uma poça de Napalm aos 5:00 matava em 1,4 s, e quatro zumbis em chamas em 0,3 s; agora levam 5,9 s e 2 s. Atravessar uma poça correndo custa 2 de vida, e não 46.
  - **Os dois ataques da mão disparam sozinhos,** a pedido. O jato e o raio só abrem com alvo na frente, e o preparador só sai com zumbi ao alcance.
