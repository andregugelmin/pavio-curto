// Retratos para a enciclopédia, feitos pelo mesmo desenho da partida: um zumbi de cada vez num canvas à parte.
import { createRenderer, KINDS } from './renderer.mjs';

const NAMES = Object.keys(KINDS), STATES = ['none', 'oil', 'fire', 'ice', 'shock'];
const SIZE = 144, SPOT = 110, ELITE = 1.5;

/// Devolve `picture({ kind, state, elite } | { blast: true })`, que dá o endereço da imagem.
/// Tudo é desenhado na primeira vez e guardado. Sem WebGL2, devolve null e o verbete fica sem retrato.
export function createPortraits(art, colorblind = () => false) {
  const done = new Map();
  let renderer, one;

  function draw({ kind = 'walker', state = 'none', elite = 0, blast }) {
    renderer.reset();
    renderer.setColorblind(colorblind());
    one.set([SPOT, SPOT, NAMES.indexOf(kind), STATES.indexOf(state), 9, 0.3, elite]);
    // as figuras ficam de pé sobre a posição delas: a câmera olha para o meio do corpo
    const r = KINDS[kind].radius * (elite ? ELITE : 1), tall = kind === 'nest' ? 0.35 : KINDS[kind].boss ? 0.85 : 16 * (elite ? ELITE : 1) / r;
    const room = Math.max(r * (KINDS[kind].boss ? 1.75 : 1.5), r * tall * 1.5) * (elite || state !== 'none' ? 1.12 : 1);
    const frame = {
      time: 0.4, camera: { x: SPOT, y: blast ? SPOT - 6 : SPOT - r * tall, zoom: blast ? 1.1 : SIZE / 2 / room, shake: 0 }, calm: !blast,
      target: { x: SPOT + 500, y: SPOT + 260 },
      zombies: { data: one, offset: 0, count: blast ? 0 : 1 },
    };
    if (blast) {
      // a explosão se anima sozinha: nasce num quadro e é fotografada pouco depois
      renderer.draw({ ...frame, dt: 1 / 60, flashes: { data: new Float32Array([SPOT, SPOT, 0.001, 52]), offset: 0, count: 1 } });
      for (let i = 0; i < 6; i++) renderer.draw({ ...frame, dt: 1 / 60 });
    } else renderer.draw(frame);
    return renderer.canvas.toDataURL();
  }

  return look => {
    const key = JSON.stringify([look, colorblind()]);
    if (!done.has(key)) try {
      if (!renderer) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = SIZE;
        one = new Float32Array(7);
        renderer = createRenderer(canvas, {
          art, scenery: false, ambient: [0.95, 0.95, 1.05], world: { w: 2 * SPOT, h: 2 * SPOT }, kinds: NAMES, states: STATES, eliteSize: ELITE,
          layout: {
            zombies: { stride: 7, fields: { x: 0, y: 1, kind: 2, state: 3, stateTime: 4, phase: 5, elite: 6 } },
            flashes: { stride: 4, fields: { x: 0, y: 1, age: 2, radius: 3 } },
          },
        });
      }
      done.set(key, draw(look));
    } catch (err) { console.warn('sem retrato na enciclopédia:', err); return null; }
    return done.get(key);
  };
}
