// Dos eventos da simulação para o som. A simulação diz o que houve em cada passo; aqui os iguais de um
// mesmo quadro viram uma chamada só, porque numa cadeia grande são centenas de estouros por passo.
import { EVENT, EVENT_NAMES } from './sim.mjs';

const blast = name => value => [name, { radius: value }];

/// Evento da simulação -> som e opções. `value` é o do evento mais forte do quadro; o dano se soma.
/// Ficam de fora os que a página já trata: subida de nível (cartas) e cadeia (audio.frame).
export const EVENT_SOUNDS = {
  missile: () => ['missile'],
  throw: () => ['throw'],
  oilPool: () => ['oilPool'],
  missileBlast: blast('explosion'),
  barrelBlast: blast('explosion'),
  droneBlast: blast('explosion'),
  bloatedBlast: blast('explosion'),
  mineBlast: blast('mineBlast'),
  pop: () => ['pop'],
  barrelFuse: value => ['barrelFuse', { duration: value }],
  mineArm: () => ['mineArm'],
  droneDrop: () => ['droneDrop'],
  decoy: () => ['decoy'],
  xp: value => ['xp', { size: value < 3 ? 1 : value < 25 ? 2 : 3 }],
  medkit: () => ['medkit'],
  magnet: () => ['magnet'],
  // o dano de contato chega aos poucos, um tanto por passo
  hurt: value => ['hurt', { strength: Math.min(1, 0.3 + value / 15) }],
  death: () => ['death'],
  enraged: () => ['enraged'],
};

export function createEventSounds(audio) {
  const heard = new Map();
  return {
    /// Anota o que houve no último passo. Chame depois de cada `sim.step`.
    listen(sim) {
      sim.eachEvent((type, x, y, value) => {
        const name = EVENT_NAMES[type];
        if (!EVENT_SOUNDS[name]) return;
        let e = heard.get(name);
        if (!e) heard.set(name, e = { x: 0, y: 0, value: 0, seen: 0, total: 0 });
        e.x += x; e.y += y; e.seen++;
        e.value = name === 'hurt' ? e.value + value : Math.max(e.value, value);
      });
      // a lista tem teto por tipo; a contagem, não
      for (const [name, e] of heard) e.total += sim.eventCount(EVENT[name]);
    },
    /// Toca o que foi anotado. (px, py) é o jogador, de quem se ouve.
    flush(px, py) {
      for (const [type, e] of heard) {
        const [name, opts] = EVENT_SOUNDS[type](e.value);
        audio.play(name, { ...opts, count: e.total, dx: e.x / e.seen - px, dy: e.y / e.seen - py });
      }
      heard.clear();
    },
    clear() { heard.clear(); },
  };
}
