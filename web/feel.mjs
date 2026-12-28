// A sensação da cadeia: tremor, câmera lenta e o prêmio do fim. Só lê a simulação; quem aplica é game.mjs.
import { H, EVENT, STEP } from './sim.mjs';

const SLOW_CHAIN = 150, SLOW_HOLD = 0.45, SLOW_BACK = 0.35, SLOW_SPEED = 0.25;
const SHAKE_MAX = 16;
/// Quanto o prêmio fica na tela, em segundos.
export const PRIZE_TIME = 2.2;

export function createFeel() {
  let chain, slow, shake, prize;
  const feel = {
    reset() { chain = 0; slow = 0; shake = 0; prize = null; },

    /// Depois de cada passo da simulação.
    listen(sim) {
      const n = sim.w[H.chain];
      if (n >= SLOW_CHAIN && chain < SLOW_CHAIN) slow = SLOW_HOLD + SLOW_BACK;
      // cresce com a raiz: 25 abates dão 4,5; 150, 11; de 300 em diante, o teto
      if (n > chain) shake = Math.max(shake, Math.min(SHAKE_MAX, 0.9 * Math.sqrt(n)));
      else shake *= Math.exp(-5 * STEP);
      chain = n;
      if (prize) prize.age += STEP;
      if (prize?.age > PRIZE_TIME) prize = null;
      sim.eachEvent((type, x, y, mult, kills) => {
        if (type !== EVENT.chainEnd) return;
        // o que a cadeia rendeu além do que os mesmos abates renderiam soltos
        const xp = Math.round(kills * (mult - 1));
        if (!prize || xp >= prize.xp) prize = { xp, kills, mult, age: 0 };
      });
    },

    /// Velocidade do jogo agora, de 0 a 1. `passed` é tempo de relógio, não de jogo.
    speed(passed) {
      if (slow <= 0) return 1;
      slow -= passed;
      return slow > SLOW_BACK ? SLOW_SPEED : 1 - (1 - SLOW_SPEED) * Math.max(0, slow) / SLOW_BACK;
    },
    get shake() { return shake > 0.3 ? shake : 0; },
    /// { xp, kills, mult, age } da última cadeia que rendeu prêmio, ou null.
    get prize() { return prize; },
  };
  feel.reset();
  return feel;
}
