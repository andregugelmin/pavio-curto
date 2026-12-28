// Dos eventos da simulação para o som. A simulação diz o que houve em cada passo; aqui os iguais de um
// mesmo quadro viram uma chamada só, porque numa cadeia grande são centenas de estouros por passo.
import { EVENT_NAMES } from './sim.mjs';
import { EVENTS as SOUNDS } from './audio/audio.mjs';

const blast = name => value => [name, { radius: value }];

/// Evento da simulação -> som e opções. `value` é o do evento mais forte do quadro; o dano se soma.
/// Ficam de fora os que a página já trata: subida de nível, baú e evolução (telas) e cadeia (audio.frame);
/// e os que saem junto de outro que já soa: `freeze` com `cryoBlast`, `elite` com o aviso.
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
  flame: () => ['fire'],
  ignite: () => ['fire'],
  firePool: () => ['fire'],
  cryoBlast: () => ['ice'],
  tesla: () => ['tesla'],
  arc: () => ['shock'],
  mortarBlast: blast('explosion'),
  chargeBlast: blast('explosion'),
  shortCircuit: () => ['shortCircuit'],
  tar: () => ['tar'],
  vapor: () => ['vapor'],
  plasma: () => ['plasma'],
  superconductor: () => ['shock'],
  shatter: () => ['shatter'],
  eliteWarning: () => ['eliteWarning'],
  eliteDeath: () => ['eliteDeath'],
  drum: () => ['drum'],
  bossWarning: () => ['bossWarning'],
  boss: () => ['boss'],
  bossDeath: () => ['bossDeath'],
  chargeWarning: () => ['windup'],
  charge: () => ['slam'],
  stompWarning: () => ['windup'],
  stomp: () => ['slam'],
  plate: () => ['plate'],
  split: () => ['explosion', { radius: 180 }],
  nestDeath: () => ['explosion', { radius: 90 }],
  howl: () => ['howl'],
  goo: () => ['oilPool'],
  digWarning: () => ['dig'],
  bolt: () => ['shock'],
  victory: () => ['victory'],
};

/// `play`: quem toca, com a mesma assinatura de `audio.play`.
export function createEventSounds(play, log) {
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
      EVENT_NAMES.forEach((name, type) => {
        // a lista tem teto por tipo; a contagem, não
        const n = sim.eventCount(type);
        if (!n) return;
        log?.event(name, n);
        const e = heard.get(name);
        if (e) e.total += n;
      });
    },
    /// Toca o que foi anotado. (px, py) é o jogador, de quem se ouve.
    flush(px, py, out = play) {
      for (const [type, e] of heard) {
        const [name, opts] = EVENT_SOUNDS[type](e.value);
        out(name, { ...opts, count: e.total, dx: e.x / e.seen - px, dy: e.y / e.seen - py });
      }
      heard.clear();
    },
    clear() { heard.clear(); },
  };
}

/// Registro para depurar: eventos recebidos da simulação e sons pedidos por causa deles.
/// `play` toca e anota; `ask` só anota, para quando o jogo avança sem som (robô, jogo.avancar).
export function createSoundLog(audio, box) {
  const events = {}, sounds = {}, lines = [];
  const add = (table, name, n) => { table[name] = (table[name] ?? 0) + n; };
  const line = text => { if (!box.hidden) { lines.unshift(text); lines.length = Math.min(lines.length, 14); } };
  const log = {
    event(name, n) { add(events, name, n); line(`evento  ${name}${n > 1 ? ` x${n}` : ''}${EVENT_SOUNDS[name] || ['levelUp', 'chest', 'evolve'].includes(name) ? '' : '  (sem som próprio)'}`); },
    ask(name, opts) { add(sounds, name, 1); line(`   som  ${name}${opts?.count > 1 ? ` x${opts.count}` : ''}`); },
    play(name, opts) { log.ask(name, opts); return audio.play(name, opts); },
    report() { return { eventos: { ...events }, sons: { ...sounds }, faltam: Object.keys(SOUNDS).filter(n => !sounds[n]) }; },
    clear() { for (const t of [events, sounds]) for (const k in t) delete t[k]; lines.length = 0; },
    panel(on = box.hidden) { box.hidden = !on; return on; },
    draw() {
      if (box.hidden) return;
      const { faltam } = log.report(), total = Object.keys(SOUNDS).length;
      box.textContent = `Sons pedidos: ${total - faltam.length} de ${total}\nFaltam: ${faltam.join(', ') || 'nenhum'}\n\n${lines.join('\n')}`;
    },
  };
  return log;
}
