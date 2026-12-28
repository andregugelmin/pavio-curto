// A mira: do cursor na tela para o ponto do chão que a simulação entende. Os corpos são desenhados em pé, para cima
// a partir dos pés, e a simulação só conhece o círculo em volta dos pés. Mirar no peito tem de valer pelos pés.
import { H, HIVELING, KIND, Z } from './sim.mjs';
import { KINDS, SHOT_HEIGHT, sizeOf } from './render/horde.mjs';

/// O que está desenhado em cada barril: quanto sobe, quanto desce e meia largura, em unidades do mapa.
const BARREL = { top: 23, under: 5, wide: 10 };
/// O corpo de cada inimigo, pelo número dele na simulação.
const BODIES = Object.entries(KIND).reduce((all, [name, i]) => { all[i] = KINDS[name]; return all; }, []);
BODIES[HIVELING] = KINDS.hiveling;
/// Folga em volta do desenho, para o contorno também contar.
const SLACK = 2;

/// O corpo desenhado com pés em (x, y) cobre o ponto? É uma elipse do alto da cabeça às solas.
export function covers({ top, under, wide }, size, x, y, px, py) {
  const half = (top + under) / 2 * size + SLACK, dx = (px - x) / (wide * size + SLACK), dy = (py - (y - (top - under) / 2 * size)) / half;
  return dx * dx + dy * dy <= 1;
}

/// O inimigo ou barril desenhado sob (px, py), o da frente se houver vários: { x, y, radius } dos pés, ou null.
export function under(sim, px, py) {
  const { z, w, ZS } = sim;
  let best = null, front = -Infinity;
  for (let o = 0, end = w[H.nz] * ZS; o < end; o += ZS) {
    const y = z[o + Z.y], dy = y - py;
    // a maioria sai aqui: nada passa de 115 acima dos pés
    if (y <= front || dy > 130 || dy < -40 || z[o + Z.hp] <= 0) continue;
    const x = z[o + Z.x], dx = x - px;
    if (dx > 90 || dx < -90) continue;
    const kind = z[o + Z.kind];
    // o Escavador sob a terra é só um monte
    if (kind === KIND.digger && z[o + Z.aux] > 0.5 && z[o + Z.aux] < 2.5) continue;
    const def = BODIES[kind];
    if (!def || !covers(def, sizeOf(def, z[o + Z.elite], z[o + Z.phase], sim.info.eliteSize), x, y, px, py)) continue;
    front = y; best = { x, y, radius: sim.radius(kind) * (z[o + Z.elite] > 0 ? sim.info.eliteSize : 1) };
  }
  const s = sim.sections.barrels;
  for (let i = 0; i < w[s.count]; i++) {
    const o = s.base + i * s.stride;
    if (w[o + 1] > front && covers(BARREL, 1, w[o], w[o + 1], px, py)) { front = w[o + 1]; best = { x: w[o], y: w[o + 1], radius: 10 }; }
  }
  return best;
}

/// O ponto do chão para o cursor em (px, py). Sobre um corpo, os pés dele. No vazio, o que se atira em arco (`lob`) cai no
/// próprio cursor; o tiro reto é desenhado na altura do peito, então mira mais embaixo para passar pelo cursor.
export function ground(sim, px, py, lob) {
  const body = under(sim, px, py);
  return body ? { ...body, body: true } : { x: px, y: py + (lob ? 0 : SHOT_HEIGHT), radius: 0, body: false };
}
