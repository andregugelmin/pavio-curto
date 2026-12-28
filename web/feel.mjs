// A sensação da cadeia: tremor, câmera lenta e o prêmio do fim. Só lê a simulação; quem aplica é game.mjs.
import { H, EVENT, STEP } from './sim.mjs';

const SLOW_CHAIN = 150, SLOW_HOLD = 0.45, SLOW_BACK = 0.35, SLOW_SPEED = 0.25;
/// Tremor em unidades do mapa com o controle das opções em 100%; a tela anda no máximo metade disso para cada lado.
/// Explosões não se somam: vale a mais forte do momento, até SHAKE_MAX. SHAKE_FADE: quanto some por segundo de relógio.
const SHAKE_MAX = 8, SHAKE_BLAST = 0.8, SHAKE_CHAIN = 0.4, SHAKE_FADE = 10;
/// Quanto o tremor da simulação cai por segundo (sim.blood): serve para achar a explosão que acabou de entrar nele.
const SIM_FADE = 30;
/// Quanto o prêmio fica na tela, em segundos.
export const PRIZE_TIME = 2.2;

export function createFeel() {
  let chain, slow, shake, felt, rate, prize;
  const feel = {
    reset() { chain = 0; slow = 0; shake = 0; felt = 0; rate = 1; prize = null; },

    /// Depois de cada passo da simulação.
    listen(sim) {
      const n = sim.w[H.chain];
      if (n >= SLOW_CHAIN && chain < SLOW_CHAIN) slow = SLOW_HOLD + SLOW_BACK;
      // na câmera lenta cada passo dura mais no relógio, e o tremor não pode durar junto
      shake *= Math.exp(-SHAKE_FADE * STEP / rate);
      const kick = v => { shake = Math.max(shake, Math.min(SHAKE_MAX, v)); };
      kick((sim.w[H.shake] - Math.max(0, felt - SIM_FADE * STEP)) * SHAKE_BLAST);
      felt = sim.w[H.shake];
      // cresce com a raiz: 25 abates dão 2; 150, 5; de 400 em diante, o teto
      if (n > chain) kick(SHAKE_CHAIN * Math.sqrt(n));
      chain = n;
      if (prize) prize.age += STEP;
      if (prize?.age > PRIZE_TIME) prize = null;
      sim.eachEvent((type, x, y, mult, kills) => {
        // o Colosso cai devagar
        if (type === EVENT.victory) { slow = SLOW_HOLD * 3 + SLOW_BACK; kick(SHAKE_MAX); }
        if (type === EVENT.bossDeath || type === EVENT.plate) kick(SHAKE_MAX * 0.8);
        if (type !== EVENT.chainEnd) return;
        // o que a cadeia rendeu além do que os mesmos abates renderiam soltos
        const xp = Math.round(kills * (mult - 1));
        if (!prize || xp >= prize.xp) prize = { xp, kills, mult, age: 0 };
      });
    },

    /// Velocidade do jogo agora, de 0 a 1. `passed` é tempo de relógio, não de jogo.
    speed(passed) {
      if (slow <= 0) return rate = 1;
      slow -= passed;
      return rate = slow > SLOW_BACK ? SLOW_SPEED : 1 - (1 - SLOW_SPEED) * Math.max(0, slow) / SLOW_BACK;
    },
    /// Antes do controle das opções, que game.mjs multiplica.
    get shake() { return shake > 0.3 ? shake : 0; },
    /// { xp, kills, mult, age } da última cadeia que rendeu prêmio, ou null.
    get prize() { return prize; },
  };
  feel.reset();
  return feel;
}
