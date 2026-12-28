// O que está ferindo o jogador, e quão rápido. Só lê a simulação; quem mostra é hud.mjs.
import { EVENT, H, STEP } from './sim.mjs';

/// Abaixo desta parte da vida, o aviso não sai da tela.
export const LOW = 0.3;
/// Perder esta parte da vida por segundo já é o aviso mais forte.
const WORST = 0.15;
/// Menos que esta parte da vida, na janela abaixo, não vale aviso.
const TRIFLE = 0.002;
/// Quanto do passado conta, e quanto a barra espera antes de descer atrás da vida, em segundos.
const WINDOW = 0.7, LAG_HOLD = 0.45, LAG_SPEED = 0.6;
/// As fontes de HARMS, mais a gosma, que só prende, e o que a simulação não nomear.
export const SOURCES = {
  groundFire: 'Fogo no chão: saia!', contact: 'Mordidas', burning: 'Zumbi em chamas', spit: 'Cuspe', explosion: 'Explosão', boss: 'Golpe de chefe', other: 'Você está ferido', goo: 'Gosma: você está lento',
};

/// O que feriu o jogador neste passo: [[fonte, dano]].
function hurtsOf(sim) {
  const out = sim.harm().map(h => [h.source, h.damage]);
  let left = -out.reduce((n, h) => n + h[1], 0);
  sim.eachEvent((type, x, y, value) => { if (type === EVENT.hurt) left += value; });
  if (left > 0.01) out.push(['other', left]);
  return out;
}

export function createDanger() {
  let recent, sums, lag, held;
  const danger = {
    reset() { recent = []; sums = {}; lag = 1; held = 0; },
    /// Depois de cada passo da simulação.
    listen(sim) {
      const { w } = sim, now = w[H.steps], hp = w[H.hp] / w[H.hpMax];
      let total = 0;
      for (const [source, value] of hurtsOf(sim)) { total += value; recent.push([now, source, value / w[H.hpMax]]); }
      while (recent.length && (now - recent[0][0]) * STEP > WINDOW) recent.shift();
      if (total > 0) held = LAG_HOLD; else held -= STEP;
      lag = hp >= lag ? hp : held > 0 ? lag : Math.max(hp, lag - LAG_SPEED * STEP);
    },
    /// `rate`: parte da vida perdida por segundo. `pain`: o mesmo de 0 a 1. `source`: a que mais tirou, ou null.
    /// `lag`: até onde a vida ia antes da queda.
    view(sim) {
      const { w } = sim, hp = w[H.hp] / w[H.hpMax], dead = w[H.over] > 0;
      sums = {};
      let rate = 0;
      for (const [, source, part] of recent) { rate += part / WINDOW; sums[source] = (sums[source] ?? 0) + part; }
      const worst = Object.keys(sums).filter(k => sums[k] > TRIFLE).sort((a, b) => sums[b] - sums[a])[0] ?? null;
      // no fogo o aviso vem antes do dano: é quando ainda dá para sair
      const source = dead ? null : w[H.inFire] > 0 ? 'groundFire' : worst ?? (w[H.inGoo] > 0 ? 'goo' : null);
      return { hp, rate, pain: dead ? 0 : Math.min(1, rate / WORST), source, lag, low: !dead && hp < LOW, falling: !dead && rate > 0.1 };
    },
  };
  danger.reset();
  return danger;
}
