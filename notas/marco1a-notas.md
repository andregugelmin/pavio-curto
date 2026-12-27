# Marco 1a — notas para o marco 1b

O formato dos buffers está no `AGENTS.md`; as decisões de design, na seção 17 do `GDD.md`.

- Saída completa do robô: `marco1a-robo.txt`. Capturas: `marco1a-cadeia.jpg` e `marco1a-nivel.jpg`.
- **O que trocar pelo WebGL:** a função `draw` de `web/index.html` e as manchas (`stampDecals`, um canvas de 2000 × 2000). Todo o texto (barras, cartas, pausa, fim) é HTML por cima, em `hud` e `openCards`, e não depende do canvas.
- **Para ver uma cena cheia:** no console, `jogo.recomecar(42)` e depois `await jogo.robo(290, { parar: w => w[jogo.H.time] > 200 && w[jogo.H.chain] >= 180 })`. Cai sempre no mesmo quadro, então serve para comparar antes e depois, enquanto as regras não mudarem. O jogo fica congelado; `jogo.pausar(false)` solta.
- **Densidade real:** nas partidas do robô há no máximo cerca de 1.200 zumbis vivos. As hordas de dezenas de milhares só aparecem no teste de tempo.
- **Tela acima de 60 quadros por segundo:** o passo é fixo e o desenho não interpola, então o movimento anda a 60. Se incomodar, interpole no desenho.
- **Poça e chão são escuros:** o que separa os dois é a borda roxa. Com muitas poças sobrepostas a leitura piora; vale atenção no acabamento.
- **Nenhuma pessoa jogou ainda.** O equilíbrio vem dos robôs, que reagem 10 vezes por segundo e desviam bem. Um roteiro descuidado, que ignorava kits, morreu entre 1 e 2 minutos em todas as partidas que joguei com ele: pode estar difícil para quem começa. Os três botões para aliviar estão em `data.blood`: `horde_toughness`, `contact_damage` e `KIT_GAP`.
