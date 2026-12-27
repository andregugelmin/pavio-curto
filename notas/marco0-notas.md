# Marco 0 — notas para os próximos marcos

- Saída completa do robô: `marco0-robo.txt`. Captura de uma cadeia: `marco0-cadeia.jpg`.
- Zumbi (`ZS` = 12): x, y, empurrão x/y, vida, tipo, velocidade, estado, tempo do estado, idade, origem, pavio. Constantes `Z_*` em `sim.blood`.
- A fila de reações é o campo `Z_FUSE` do zumbi (sem capacidade fixa), com teto de 120 estouros por quadro. Medido com 10.164 encharcados e um míssil: média 0,40 ms, pior quadro 9,1 ms.
- `chain_multiplier` e a contagem por origem (`count_kill`) já servem para armas novas: basta passar a origem adiante em `explode`.
- O ganho de (b) vem quase todo do multiplicador, não de mais abates.
- Robôs quase não correm risco: a pressão da horda é o que mais falta ajustar no marco 1.
- Ainda não feito, por não estar no pedido: óleo no chão deixar o jogador 30% mais lento (GDD seção 5).
