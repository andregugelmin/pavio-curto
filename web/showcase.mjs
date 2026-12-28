// O fundo do menu principal: a partida de verdade, jogada por um robô. Usa a mesma simulação e o mesmo desenho
// da página, então só anda quando não há partida; começar uma partida recomeça a simulação do zero.
import { STEP, H } from './sim.mjs';
import { sectionsFromSim } from './render/from-sim.mjs';
import { createEffects } from './effects.mjs';
import { ACHIEVEMENTS } from './meta/data.mjs';
import { buildConfig, newProgress } from './meta/rules.mjs';

/// Vitrine: tudo liberado, senão metade do elenco e do arsenal nunca aparece no menu.
const EVERYTHING = { ...newProgress(), achievements: ACHIEVEMENTS.map(a => a.id) };
const CAST = ['sapador', 'piromaniaca', 'eletricista', 'geada'];
/// O robô entra com a horda já formada, e a cena recomeça antes de virar fim de jogo.
const WARM_UP = 25, LENGTH = 110;

export function createShowcase({ sim, drawer, frames, menus, calm, zoom }) {
  const effects = createEffects(), marks = {};
  let robot = null, think, act, tick = 0, on = false, late = 0, seen = 0, drawn = '';

  function begin() {
    const base = buildConfig(EVERYTHING, CAST[seen++ % CAST.length], 1);
    // o robô joga pelos botões; mais gente e um jogador que não morre: é vitrine, não vale nada
    sim.restart((Math.random() * 1e6) | 0, { ...base, auto: false, bonus: { ...base.bonus, hpMax: 60, blastRadius: 1.35 }, rules: { ...base.rules, spawnRate: 3 } });
    frames.reset(); drawer.reset(); effects.reset();
    think = robot.strategies.c.make(); tick = 0; late = 0; drawn = '';
    while (sim.w[H.time] < WARM_UP) step();
  }
  function step() {
    while (sim.choosing) sim.choose(robot.pickCard(sim, robot.strategies.c.prefer));
    if (tick++ % 6 === 0) act = think(robot.look(sim), sim.w);
    sim.step({ ...act });
    effects.listen(sim);
    drawer.stamp(sectionsFromSim(sim, marks));
  }

  return {
    /// Um quadro de fundo. Nas outras telas fica parado o último que foi desenhado.
    frame(t, passed) {
      if (menus.screen !== 'menu') { on = false; return; }
      if (!robot) { import('./robo.mjs').then(m => { robot = m; }); robot = { wait: true }; }
      if (robot.wait) return;
      if (!on || sim.w[H.time] > LENGTH || sim.w[H.over]) begin();
      on = true;
      let steps = 0;
      if (!calm()) for (late = Math.min(late + passed, 3 * STEP); late >= STEP; late -= STEP, steps++) step();
      // sem movimento, um quadro só até a janela mudar
      const size = `${drawer.canvas.width}x${drawer.canvas.height}`;
      if (calm() && drawn === size) return;
      drawn = size;
      const scene = frames.next({ time: t, steps, alpha: late / STEP, zoom: zoom(), calm: calm(), shake: 0 });
      // o texto fica à esquerda, a ação à direita
      scene.camera.x -= Math.min(330, sim.info.viewW * 0.2);
      scene.target = null;
      drawer.draw(effects.into(scene, sim));
    },
  };
}
