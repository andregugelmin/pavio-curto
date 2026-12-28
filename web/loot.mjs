// O que saiu do baú e o ritmo do sorteio. Só lógica, sem página: a simulação já sorteou e aplicou; aqui se decide
// em que ordem e em que hora cada coisa aparece. A tela é chest.mjs.
import { EVOLUTIONS, ITEM_IDS } from './sim.mjs';

const MAX_LEVEL = 5;

/// O brilho de cada coluna vem do que o jogador ganhou de verdade.
export const RARITY = {
  common: { name: 'Nível a mais', color: '#b9c4d0', rank: 0 },
  rare: { name: 'Novo', color: '#58b4ff', rank: 1 },
  epic: { name: 'Nível máximo', color: '#ffc43d', rank: 2 },
  evolution: { name: 'Evolução', color: '#ff6a2b', rank: 3 },
};
/// Um item do baú, como `sim.chests()` devolve: { item, from, to, evolved }. `item` fora da lista é cura.
export function rarityOf({ from, to, evolved }) {
  return evolved ? 'evolution' : from === 0 && to > 0 ? 'rare' : to >= MAX_LEVEL ? 'epic' : 'common';
}

/// Para `jogo.bau` e as capturas: [['saw', 3], ['missile', 'evolve']] vira os itens de um baú.
export const fakeDrops = list => list.map(([id, to, from = to - 1]) => {
  const item = id === 'heal' ? ITEM_IDS.length : ITEM_IDS.indexOf(id);
  if (item < 0 || (to === 'evolve' && !EVOLUTIONS[item])) throw new RangeError(`item de baú desconhecido: ${id} ${to}`);
  return to === 'evolve' ? { item, from: MAX_LEVEL, to: MAX_LEVEL, evolved: true } : { item, from: id === 'heal' ? 0 : from, to: id === 'heal' ? 0 : to, evolved: false };
});

/// O ritmo de cada baú, em segundos. `land`: o baú bate no chão (o de elite já está lá); `open`: a tampa abre; `first`: da
/// tampa à primeira parada; `gap`: até a segunda, e cada espera cresce `growth`; `last`: a mais na última; `after`: da
/// última parada ao resumo. Evolução: `hold` a mais de giro, e `show` de tela cheia.
/// A tampa do chefe abre 0,88 s depois da batida, e a de elite em 0,55: é quando o som `chest` a abre.
export const PACE = {
  elite: { land: 0, open: 0.55, first: 0.85, gap: 0.5, growth: 1.2, last: 0, after: 0.45, hold: 0.5, show: 1.5 },
  boss: { land: 0.45, open: 1.33, first: 0.85, gap: 0.5, growth: 1.2, last: 0.85, after: 0.7, hold: 0, show: 1.5 },
};
const CALM_GAP = 0.45;

/// O roteiro: { land, open, drops, stops, shows, end }. A evolução fica por último, que é onde o suspense está; o resto, na
/// ordem em que saiu. `shows[i]`: [começo, fim] do destaque, ou null.
export function planLoot({ boss, drops }, calm = false) {
  const pace = PACE[boss ? 'boss' : 'elite'], order = [...drops.filter(d => !d.evolved), ...drops.filter(d => d.evolved)];
  const open = calm ? 0.1 : pace.open, stops = [], shows = [];
  let t = open + (calm ? 0 : pace.first), gap = pace.gap;
  order.forEach((d, i) => {
    if (calm) t += CALM_GAP;
    else {
      if (i) { t += gap; gap *= pace.growth; }
      if (i && i === order.length - 1) t += pace.last;
      if (d.evolved) t += pace.hold;
    }
    stops.push(t);
    shows.push(d.evolved ? [t + (calm ? 0 : 0.35), t + 0.35 + pace.show] : null);
    if (d.evolved) t += 0.35 + pace.show;
  });
  return { land: calm ? 0 : pace.land, open, drops: order, stops, shows, end: t + (calm || shows.at(-1) ? 0.1 : pace.after) };
}

/// A que distância do resultado, em ícones, a coluna está `left` segundos antes de parar. Corre firme e freia no fim;
/// passado o ponto, balança um pouco. `brake`: segundos de freada.
const SPEED = 17;
export function reelAt(left, brake = 0.7) {
  if (left <= 0) return -0.13 * Math.sin(-left * 22) * Math.exp(left * 9);
  return left < brake ? SPEED * left * left / (2 * brake) : SPEED * (left - brake / 2);
}

/// O que o baú rendeu, somado: [[2, 'níveis a mais'], ...], do melhor ao mais comum. `isPassive(item)` separa arma de passiva.
export function countLoot(drops, isPassive) {
  const n = { evo: 0, arm: 0, passive: 0, level: 0, heal: 0 };
  for (const d of drops) {
    if (d.evolved) n.evo++;
    else if (!d.to) n.heal++;
    else if (d.from) n.level += d.to - d.from;
    else { n[isPassive(d.item) ? 'passive' : 'arm']++; n.level += d.to - 1; }
  }
  return [[n.evo, 'evolução', 'evoluções'], [n.arm, 'arma nova', 'armas novas'], [n.passive, 'passiva nova', 'passivas novas'], [n.level, 'nível a mais', 'níveis a mais'], [n.heal, 'cura', 'curas']]
    .filter(([k]) => k).map(([k, one, many]) => [k, k === 1 ? one : many]);
}
/// O mesmo em uma linha: '1 evolução, 1 arma nova e 2 níveis a mais'.
export function summarize(drops, isPassive) {
  const parts = countLoot(drops, isPassive).map(p => p.join(' '));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts.at(-1)}` : parts[0] ?? '';
}
