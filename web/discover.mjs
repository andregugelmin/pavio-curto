// O que o jogador já encontrou, para a enciclopédia. Só lê a simulação e avisa o que é novo.
import { H, Z, KIND, HIVELING, STATE, EVENT, BOSSES, ITEM_IDS } from './sim.mjs';

const REACTIONS = {
  [EVENT.pop]: 'deflagration', [EVENT.shortCircuit]: 'shortCircuit', [EVENT.tar]: 'tar', [EVENT.vapor]: 'vapor',
  [EVENT.plasma]: 'plasma', [EVENT.superconductor]: 'superconductor', [EVENT.shatter]: 'shatter',
};
const STATES = ['oil', 'fire', 'ice', 'shock'].map(id => [STATE[id], id]);
// na enciclopédia os chefes têm o id do contrato dos menus
const BOSS_ENTRY = Object.fromEntries(['butcher', 'hive', 'colossus'].map((kind, i) => [kind, BOSSES[i].id]));
// a horda inteira é olhada duas vezes por segundo, não a cada passo
const EVERY = 30;

/// `known`: verbetes já vistos. `found(ids)`: chamado com os novos.
export function createDiscoveries(known, found) {
  const seen = new Set(known), kinds = [...Object.entries(KIND).map(([id, n]) => [n, BOSS_ENTRY[id] ?? id]), [HIVELING, 'colmeia']];
  let clock = 0;
  return {
    /// Depois de cada passo da simulação.
    listen(sim) {
      const fresh = new Set(), add = id => { if (id && !seen.has(id)) fresh.add(id); };
      sim.eachEvent(type => add(REACTIONS[type]));
      if (++clock % EVERY === 0) {
        const { w, z, ZS, info } = sim, wanted = new Map(), states = new Map();
        for (const [n, id] of kinds) if (!seen.has(id)) wanted.set(n, id);
        for (const [n, id] of STATES) if (!seen.has(id)) states.set(n, id);
        // só vale o que está à vista
        if (wanted.size || states.size) for (let i = 0, n = w[H.nz]; i < n; i++) {
          const o = i * ZS;
          if (Math.abs(z[o] - w[H.px]) > info.viewW * 0.45 || Math.abs(z[o + 1] - w[H.py]) > info.viewH * 0.45) continue;
          add(wanted.get(z[o + Z.kind])); add(states.get(z[o + Z.state]));
        }
        ITEM_IDS.forEach((id, i) => { if (sim.level(i) > 0) add(`item-${id}`); if (sim.evolved(i)) add(`evo-${id}`); });
        const e = sim.sections.elites;
        for (let i = 0; i < w[e.count]; i++) add(`elite${w[e.base + i * e.stride + 5]}`);
      }
      if (!fresh.size) return;
      for (const id of fresh) seen.add(id);
      found([...fresh]);
    },
  };
}
