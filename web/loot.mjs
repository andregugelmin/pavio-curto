// O que saiu do baú e o ritmo do sorteio. Só lógica, sem página: a simulação já sorteou e aplicou; aqui se decide
// em que ordem e em que hora cada coisa aparece. A tela é chest.mjs.
import { EVENT, EVOLUTIONS, H, ITEM_IDS } from './sim.mjs';

const MAX_LEVEL = 5;

/// O brilho de cada coluna vem do que o jogador ganhou de verdade.
export const RARITY = {
  common: { name: 'Nível a mais', color: '#b9c4d0', rank: 0 },
  rare: { name: 'Novo', color: '#58b4ff', rank: 1 },
  epic: { name: 'Nível máximo', color: '#ffc43d', rank: 2 },
  evolution: { name: 'Evolução', color: '#ff6a2b', rank: 3 },
};
/// Um item do baú: { item, from, to, evolved }. `item` fora da lista é cura.
export function rarityOf({ from, to, evolved }) {
  return evolved ? 'evolution' : from === 0 && to > 0 ? 'rare' : to >= MAX_LEVEL ? 'epic' : 'common';
}

/// Lê os baús abertos no último passo: [{ boss, drops }]. `before`: os níveis de antes do passo, que dizem de quanto cada item subiu.
export function readChests(sim, before) {
  const drops = [], levels = Float32Array.from(before);
  sim.eachEvent((type, x, y, item, level) => {
    if (type === EVENT.evolve) drops.push({ item, from: MAX_LEVEL, to: MAX_LEVEL, evolved: true });
    if (type !== EVENT.chest) return;
    drops.push({ item, from: levels[item] ?? 0, to: level, evolved: false });
    if (item < levels.length) levels[item] = level;
  });
  return drops.length ? [{ boss: false, drops }] : [];
}
export const levelsOf = sim => sim.w.slice(H.items, H.items + ITEM_IDS.length);

/// Para `jogo.bau` e as capturas: [['saw', 3], ['missile', 'evolve']] vira os itens de um baú.
export const fakeDrops = list => list.map(([id, to, from = to - 1]) => {
  const item = id === 'heal' ? ITEM_IDS.length : ITEM_IDS.indexOf(id);
  if (item < 0 || (to === 'evolve' && !EVOLUTIONS[item])) throw new RangeError(`item de baú desconhecido: ${id} ${to}`);
  return to === 'evolve' ? { item, from: MAX_LEVEL, to: MAX_LEVEL, evolved: true } : { item, from: id === 'heal' ? 0 : from, to: id === 'heal' ? 0 : to, evolved: false };
});

/// Segundos: até a tampa abrir; da tampa à primeira parada; quanto cada espera cresce; a mais para uma evolução; o destaque dela.
const OPEN = 0.55, FIRST = 0.85, GAP = 0.5, GROWTH = 1.2, HOLD = 0.9, SHOW = 2.3, CALM_GAP = 0.45;

/// O roteiro: { open, drops, stops, shows, end }. A evolução fica por último, que é onde o suspense está; o resto, na
/// ordem em que saiu. `shows[i]`: [começo, fim] do destaque, ou null.
export function planLoot({ boss, drops }, calm = false) {
  const order = [...drops.filter(d => !d.evolved), ...drops.filter(d => d.evolved)], open = calm ? 0.1 : boss ? OPEN * 1.6 : OPEN;
  let t = open + (calm ? 0 : FIRST), gap = GAP;
  const stops = [], shows = [];
  order.forEach((d, i) => {
    if (calm) t += CALM_GAP;
    else {
      if (i) { t += gap; gap *= GROWTH; }
      if (d.evolved) t += HOLD;
    }
    stops.push(t);
    shows.push(d.evolved ? [t + (calm ? 0 : 0.35), t + SHOW] : null);
    if (d.evolved) t += SHOW;
  });
  return { open, drops: order, stops, shows, end: t + (calm ? 0.1 : 0.45) };
}

/// A que distância do resultado, em ícones, a coluna está `left` segundos antes de parar. Corre firme e freia no fim;
/// passado o ponto, balança um pouco. `brake`: segundos de freada.
const SPEED = 17;
export function reelAt(left, brake = 0.7) {
  if (left <= 0) return -0.13 * Math.sin(-left * 22) * Math.exp(left * 9);
  return left < brake ? SPEED * left * left / (2 * brake) : SPEED * (left - brake / 2);
}

/// O resumo em uma linha: '1 evolução, 1 arma nova e 2 níveis a mais'. `isPassive(item)` separa arma de passiva.
export function summarize(drops, isPassive) {
  const n = { evo: 0, arm: 0, passive: 0, level: 0, heal: 0 };
  for (const d of drops) {
    if (d.evolved) n.evo++;
    else if (!d.to) n.heal++;
    else if (d.from) n.level += d.to - d.from;
    else { n[isPassive(d.item) ? 'passive' : 'arm']++; n.level += d.to - 1; }
  }
  const say = (k, one, many) => (k ? [`${k} ${k === 1 ? one : many}`] : []);
  const parts = [...say(n.evo, 'evolução', 'evoluções'), ...say(n.arm, 'arma nova', 'armas novas'), ...say(n.passive, 'passiva nova', 'passivas novas'),
    ...say(n.level, 'nível a mais', 'níveis a mais'), ...say(n.heal, 'cura', 'curas')];
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts.at(-1)}` : parts[0] ?? '';
}
