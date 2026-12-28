// Dos eventos da simulação para o som. A simulação diz o que houve em cada passo; aqui os iguais de um
// mesmo quadro viram uma chamada só, porque numa cadeia grande são centenas de estouros por passo.
import { ARM, BOSS, EVENT_NAMES, H, ITEM_IDS, KIND, OVER } from './sim.mjs';
import { EVENTS as SOUNDS, LOOPS } from './audio/audio.mjs';

// o que cada arma automática toca ao disparar e ao pôr algo no chão; quem fica ligado soa por LOOPS
const FIRED = { lance: 'lance', boomerang: 'boomerang', shotgun: 'shotgun', turret: 'turret', swarm: 'swarm', tarball: 'roll', firewall: 'fire' };
const PLACED = { timebomb: 'timer' };
/// Armas que podem estar na mão ou atirando sozinhas: no automático tocam mais baixo.
const HANDS = { missile: 'missile', flame: 'flame', tesla: 'tesla' };
const AUTO_LEVEL = 0.5;
const LOOP_ITEMS = new Map(Object.keys(LOOPS).map(id => [ITEM_IDS.indexOf(id), id]));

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
  weapon: (value, item) => FIRED[item] && [FIRED[item]],
  summon: (value, item) => [PLACED[item] ?? 'machine'],
  swarmBlast: () => ['swarmBlast'],
  timebombBlast: blast('timebomb'),
  discharge: (value, item) => [item === 'aura' ? 'frost' : 'discharge'],
  spring: () => ['spring'],
  strike: () => ['hit'],
  crit: () => ['crit'],
};

/// De que item é o evento, quando o som depende disso.
const itemOf = (name, value, extra) => ITEM_IDS[name === 'discharge' ? extra : name === 'weapon' || name === 'summon' ? value : -1];

/// `play`: quem toca, com a mesma assinatura de `audio.play`.
export function createEventSounds(play, log) {
  const heard = new Map();
  return {
    /// Anota o que houve no último passo. Chame depois de cada `sim.step`.
    listen(sim) {
      sim.eachEvent((type, x, y, value, extra) => {
        const name = EVENT_NAMES[type];
        if (!EVENT_SOUNDS[name]) return;
        const item = itemOf(name, value, extra), key = item ? `${name} ${item}` : name;
        let e = heard.get(key);
        if (!e) heard.set(key, e = { name, item, x: 0, y: 0, value: 0, seen: 0, total: 0, soft: HANDS[name] && ITEM_IDS[sim.fireItem] !== HANDS[name] });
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
      for (const e of heard.values()) {
        const [name, opts] = EVENT_SOUNDS[e.name](e.value, e.item) || [];
        if (name) out(name, { ...opts, ...(e.soft && { level: AUTO_LEVEL }), count: e.total || e.seen, dx: e.x / e.seen - px, dy: e.y / e.seen - py });
      }
      heard.clear();
    },
    clear() { heard.clear(); },
  };
}

/// Quais armas ligadas soam agora, de 0 a 1 conforme a distância, para `audio.frame({ loops })`.
export function loopsOf(sim) {
  const { w } = sim, s = sim.sections.arms, on = {};
  for (let i = 0; i < w[s.count]; i++) {
    const o = s.base + i * s.stride, id = LOOP_ITEMS.get(w[o + ARM.item]);
    if (id) on[id] = Math.max(on[id] ?? 0, 1 / (1 + (Math.hypot(w[o] - w[H.px], w[o + 1] - w[H.py]) / 260) ** 2));
  }
  return on;
}

const BOSS_THEMES = { [KIND.butcher]: 'boss0', [KIND.hive]: 'boss1', [KIND.colossus]: 'boss2' };

/// O que a música precisa saber da partida, para `audio.frame({ music })`. Sem partida, passe null: toca o tema do menu.
export function musicOf(sim) {
  if (!sim) return { scene: 'menu' };
  const { w } = sim, s = sim.sections.bosses, over = w[H.over], state = { scene: 'run', time: w[H.time] };
  if (over) return { ...state, scene: over === OVER.won ? 'victory' : 'defeat' };
  let hp = 0, full = 0;
  for (let i = 0; i < w[s.count]; i++) {
    const o = s.base + i * s.stride;
    // as partes da Colmeia têm tipo próprio e ficam com o tema dela
    const theme = BOSS_THEMES[w[o + BOSS.kind]] ?? 'boss1';
    // de vários chefes vale o que aparece mais tarde na partida, para o tema não ficar trocando; a vida é só a dele
    if (state.scene === 'run' || theme > state.scene) { state.scene = theme; hp = full = 0; }
    if (theme === state.scene) { hp += w[o + BOSS.hp]; full += w[o + BOSS.hpMax]; }
  }
  if (full) state.boss = { hp: Math.max(0, hp / full) };
  return state;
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
