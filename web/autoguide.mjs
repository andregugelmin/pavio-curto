// A partida guiada com o ataque automático: ninguém aperta para atirar, então o gatilho é a mira. O óleo (ou o barril)
// cai sozinho; o jogador junta a horda nele com a isca ou andando, mira para longe enquanto encharca e, na hora, mira lá.
// Mesmo formato de guide.mjs, que ensina quem prefere os botões. Só lógica, sem página.
import { H, Z, EVENT, ITEM_IDS, PUDDLE, STEP } from './sim.mjs';
import { crowd, GOAL } from './guide.mjs';

/// Quantos juntar antes de mirar lá: mais que a meta, porque os da beira ficam fora da onda.
const READY = 32;
/// Um lugar que seca antes disso não dá tempo de juntar ninguém.
const FRESH = 5;
const OIL = 1, [BARREL, FLAME] = ['barrel', 'flame'].map(id => ITEM_IDS.indexOf(id));

const TEXTS = {
  oil: {
    drop: 'O óleo cai sozinho. Espere a horda', bait: 'Isca no óleo: a horda vai junto', lead: 'Atravesse o óleo: a horda vem atrás',
    soak: 'Mire para longe. Deixe encharcar', shoot: 'Agora! Mire no óleo',
  },
  barrel: {
    drop: 'O barril cai sozinho. Espere a horda', bait: 'Isca no barril: a horda vai junto', lead: 'Passe pelo barril: a horda vem atrás',
    soak: 'Mire para longe. Deixe juntar', shoot: 'Agora! Mire no barril',
  },
};
const KEYS = { move: 'move', drop: null, bait: 'bait', lead: 'move', soak: 'aim', shoot: 'aim' };

export function createAutoGuide(sim) {
  const barrel = sim.level(BARREL) > 0, flame = sim.level(FLAME) > 0, texts = TEXTS[barrel ? 'barrel' : 'oil'];
  let step = 'move', clock = 0, since = 0, moved = 0, spot = null, count = 0, best = 0, note = '', early = false, lit = 0;
  const go = next => { step = next; since = clock; };

  /// Poças de óleo ou barris no mapa: { x, y, r, time }.
  function places() {
    const { w } = sim, out = [], s = barrel ? sim.sections.barrels : sim.sections.puddles;
    for (let i = 0; i < w[s.count]; i++) {
      const o = s.base + i * s.stride;
      if (barrel) out.push({ x: w[o], y: w[o + 1], r: sim.stat(BARREL, 1, 0), time: 99 });
      else if (w[o + 4] === PUDDLE.oil) out.push({ x: w[o], y: w[o + 1], r: w[o + 3], time: w[o + 2] });
    }
    return out;
  }
  const near = (p, reach, only) => {
    const { w, z, ZS } = sim;
    let n = 0;
    for (let o = 0, end = w[H.nz] * ZS; o < end; o += ZS) if (Math.hypot(z[o] - p.x, z[o + 1] - p.y) < reach && (!only || z[o + Z.state] === only)) n++;
    return n;
  };
  const prepared = p => (barrel ? near(p, p.r * 0.85) : near(p, p.r * 1.7, OIL));
  /// O melhor lugar para juntar: com gente por perto e tempo de sobra.
  function choose() {
    let top = null, worth = 0;
    for (const p of places()) {
      const d = Math.hypot(p.x - sim.w[H.px], p.y - sim.w[H.py]);
      if (p.time < FRESH || d > 430) continue;
      const v = 3 + near(p, 260);
      if (v > worth) { worth = v; top = p; }
    }
    return top;
  }
  const alive = () => places().some(p => Math.hypot(p.x - spot.x, p.y - spot.y) < 8);
  /// A mira passa por cima do lugar: o próximo tiro iria nele. De dentro dele, só conta o cursor ali perto.
  function onSpot({ mx, my }) {
    const { w } = sim, a = Math.atan2(my - w[H.py], mx - w[H.px]), dx = spot.x - w[H.px], dy = spot.y - w[H.py], d = Math.hypot(dx, dy);
    const off = Math.abs(Math.atan2(Math.sin(a - Math.atan2(dy, dx)), Math.cos(a - Math.atan2(dy, dx))));
    if (d < spot.r) return Math.hypot(mx - spot.x, my - spot.y) < spot.r;
    return off < Math.asin(Math.min(1, spot.r / d));
  }

  const guide = {
    done: false,
    // nada se trava: quem segura o tiro é a direção da mira
    locked: false,
    refuse() {},

    get view() {
      if (guide.done) return null;
      const text = step === 'move' ? 'Ande' : step === 'watch' ? 'A horda é o combustível' : step === 'praise' ? `Cadeia de ${best}! Quanto maior, mais XP` : texts[step];
      return {
        id: step, keys: KEYS[step] ?? null, text, note: step === 'drop' ? note : '', refused: step === 'soak' && early,
        target: ['bait', 'lead', 'soak', 'shoot'].includes(step) ? spot : null,
        part: step === 'soak' ? Math.min(1, count / READY) : null,
      };
    },

    /// Uma vez por passo da simulação, depois de `sim.step`.
    update(input) {
      if (guide.done) return;
      clock += STEP;
      const { w } = sim, age = clock - since;
      let baited = false, end = 0;
      sim.eachEvent((type, x, y, value, extra) => {
        if (type === EVENT.decoy) baited = true;
        if (type === EVENT.chainEnd) end = Math.max(end, extra);
      });
      best = Math.max(best, w[H.chain], end);
      if (best >= GOAL && step !== 'praise') { go('praise'); return; }
      if (step === 'praise') { if (age > 4) guide.done = true; return; }
      if (step === 'move') {
        if (input.ax || input.ay) moved += STEP;
        if ((moved > 0.4 && age > 1) || age > 6) go('drop');
        return;
      }
      if (step === 'drop') {
        // o óleo pode cair antes de haver quem juntar
        const p = crowd(sim, null, 0, 420)?.n >= 10 ? choose() : null;
        if (p) { spot = p; count = 0; lit = 0; go(w[H.baitCd] <= 0 ? 'bait' : 'lead'); }
        return;
      }
      count = prepared(spot);
      early = onSpot(input);
      if (step === 'watch') {
        if (age > 1.8 && w[H.chain] === 0) { note = best ? `Cadeia de ${best}. Junte mais desta vez` : ''; best = 0; go('drop'); }
        return;
      }
      // alguma coisa queimou ou secou o lugar antes da hora
      if (!alive()) { go('watch'); return; }
      if (step === 'bait') { if (baited || age > 5) go('soak'); }
      else if (step === 'lead') { if (count >= READY / 2 || age > 4) go('soak'); }
      else if (step === 'soak') {
        if (count >= READY || (age > 5 && count >= GOAL)) go('shoot');
        else if (age > 7) { note = 'Pouca gente. Tente no próximo'; go('drop'); }
      } else if (step === 'shoot') {
        if (w[H.chain] > lit + 8) go('watch');
        else if (age > (flame ? 9 : 6)) go('drop');
      }
    },
  };
  return guide;
}
