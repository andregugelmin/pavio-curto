// O resultado da partida que os menus recebem: o da simulação e o que só a página conta.
import { EVENT, ITEM_IDS } from './sim.mjs';

/// Conta os baús de uma partida. Chame `listen` depois de cada passo.
export function createTally() {
  let chests = 0;
  return {
    listen(sim) { chests += sim.eventCount(EVENT.chest); },
    /// O resultado até agora, no formato de `readResult`.
    result: sim => ({ ...sim.result(), chests, evolved: ITEM_IDS.filter((_, i) => sim.evolved(i)) }),
  };
}
