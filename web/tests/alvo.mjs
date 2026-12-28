// Para medir a mira: um inimigo só, parado, e um jogador que atira. Usado por aim.test.mjs e mira-medida.mjs.
import { readFileSync } from 'node:fs';
import { H, ITEM_IDS, Sim, Z } from '../sim.mjs';
import { ACHIEVEMENTS } from '../meta/data.mjs';
import { buildConfig, newProgress } from '../meta/rules.mjs';

const module = await WebAssembly.compile(readFileSync(new URL('../zumbis.wasm', import.meta.url)));
const everything = { ...newProgress(), achievements: ACHIEVEMENTS.map(a => a.id) };
export const PLAYER = { x: 2000, y: 2000 };

/// Partida com um inimigo do tipo `kind` em (dx, dy) do jogador, que não anda nem morre de contato.
export async function scene({ character = 'sapador', kind = 0, dx = 0, dy = 0, seed = 1, level = 1, elite = 0 }) {
  const base = buildConfig(everything, character, 1), items = Object.fromEntries(Object.keys(base.items).map(id => [id, level]));
  const sim = await Sim.create(module, seed, { ...base, items, auto: false, pool: [], bonus: { ...base.bonus, hpMax: 1e6 } });
  const at = { x: PLAYER.x + dx, y: PLAYER.y + dy };
  sim.step({}); // para existir um zumbi de verdade no buffer
  for (let i = 0; i < 600 && !sim.w[H.nz]; i++) sim.step({});
  const place = () => {
    const { w, z } = sim;
    w[H.px] = PLAYER.x; w[H.py] = PLAYER.y; w[H.nz] = 1; w[H.hp] = w[H.hpMax]; w[H.xpCur] = 0;
    z[Z.x] = at.x; z[Z.y] = at.y; z[Z.kx] = z[Z.ky] = 0; z[Z.kind] = kind; z[Z.elite] = elite; z[Z.state] = 0; z[Z.fuse] = 0; z[Z.speed] = 0; z[Z.aux] = 0; z[Z.hp] = 1e6; z[Z.age] = 0;
  };
  place();
  return { sim, place, at };
}
/// Dispara uma vez no ponto que `point(sim, lob)` devolve e diz se feriu o inimigo.
export function shoot({ sim, place }, point, { seconds = 1.7, button = 'fire' } = {}) {
  sim.w[H.fireCd] = sim.w[H.prepCd] = 0;
  const target = point(sim);
  for (let i = 0; i < seconds * 60; i++) {
    sim.step({ mx: target.x, my: target.y, [button]: i === 0 });
    if (sim.z[Z.hp] < 1e6 || sim.w[H.nz] === 0 || sim.z[Z.state] || sim.z[Z.fuse]) return true;
    place();
  }
  return false;
}
export { ITEM_IDS };
