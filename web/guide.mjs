// A primeira partida guiada: uma instrução por vez, que some quando o jogador faz a ação.
// Esta é a de quem dispara com os botões; a do ataque automático, que é o padrão, está em autoguide.mjs.
// Só lógica, sem página: game.mjs mostra o que `view` diz e o teste em tests/guide.test.mjs joga com ela.
import { H, Z, EVENT, ITEM_IDS, STEP } from './sim.mjs';

/// A cadeia que encerra o aprendizado (faixa de 2×).
export const GOAL = 25;
// encharca mais que a meta, porque os da beira ficam fora do alcance da onda
const READY = 34;
// gente junta que vale uma poça
const CROWD = 12;
const OIL = 1, [MISSILE, CAN, BARREL_ITEM, FLAME] = ['missile', 'can', 'barrel', 'flame'].map(id => ITEM_IDS.indexOf(id));
// a trava do detonador nunca deixa o jogador sem defesa: solta com pouca vida ou se a lição se arrasta
const LOCK_HP = 0.5, LOCK_TIME = 50;

const TEXTS = {
  move: { keys: 'move', text: 'Ande' },
  throwCan: { keys: 'prep', text: 'Jogue óleo na horda' },
  throwBarrel: { keys: 'prep', text: 'Plante um barril na horda' },
  bait: { keys: 'bait', text: 'Isca ali: a horda vai junto' },
  soak: { keys: null, text: 'Segure o tiro. Deixe encharcar' },
  gather: { keys: null, text: 'Segure o tiro. Deixe juntar' },
  shoot: { keys: 'fire', text: 'Agora! Um tiro só' },
  // o fogo alcança pouco: a lição inclui ir até lá
  burn: { keys: 'fire', text: 'Agora! Chegue perto e queime o barril' },
  watch: { keys: null, text: 'A horda é o combustível' },
};

/// A lição só existe para as armas dos personagens liberados desde o começo.
export const canGuide = sim => (sim.level(MISSILE) || sim.level(FLAME)) > 0 && (sim.level(CAN) || sim.level(BARREL_ITEM)) > 0;

/// O centro da maior concentração de zumbis entre 140 e 480 do jogador; `only` filtra.
export function crowd(sim, only, min = 140, max = 480, reach = 100) {
  const { w, z, ZS } = sim, px = w[H.px], py = w[H.py], cell = 60, cells = new Map();
  for (let i = 0, n = w[H.nz]; i < n; i++) {
    const o = i * ZS, x = z[o], y = z[o + 1], d = Math.hypot(x - px, y - py);
    if (d < min || d > max || (only && !only(o))) continue;
    const key = Math.floor(x / cell) * 4096 + Math.floor(y / cell);
    const c = cells.get(key) ?? { x: 0, y: 0, n: 0 };
    c.x += x; c.y += y; c.n++;
    cells.set(key, c);
  }
  let top = null;
  for (const c of cells.values()) {
    const x = c.x / c.n, y = c.y / c.n;
    let n = 0, sx = 0, sy = 0;
    for (const o of cells.values()) if (Math.hypot(o.x / o.n - x, o.y / o.n - y) < reach) { n += o.n; sx += o.x; sy += o.y; }
    if (!top || n > top.n) top = { x: sx / n, y: sy / n, n };
  }
  return top;
}

export function createGuide(sim) {
  const barrel = sim.level(BARREL_ITEM) > 0, flame = sim.level(FLAME) > 0;
  let step = 'move', clock = 0, since = 0, moved = 0, spot = null, count = 0, fired = -9, best = 0, note = '', refused = -9;
  const go = next => { step = next; since = clock; };

  /// Quantos já estão no ponto: encharcados na poça, ou ao alcance do barril.
  function prepared() {
    const { w, z, ZS } = sim, r = barrel ? spot.r * 0.85 : spot.r * 1.7;
    let n = 0;
    for (let i = 0; i < w[H.nz]; i++) {
      const o = i * ZS;
      if (Math.hypot(z[o] - spot.x, z[o + 1] - spot.y) < r && (barrel || z[o + Z.state] === OIL)) n++;
    }
    return n;
  }

  function aim() {
    const { w } = sim, c = crowd(sim, null);
    if (!c) return null;
    // um pouco à frente, porque eles vêm andando
    const d = Math.hypot(w[H.px] - c.x, w[H.py] - c.y), lead = Math.min(0.35, 45 / d);
    return { x: c.x + (w[H.px] - c.x) * lead, y: c.y + (w[H.py] - c.y) * lead, r: sim.stat(barrel ? 2 : 1, 1, 0) };
  }

  const guide = {
    done: false,
    /// O detonador não dispara: a lição é justamente segurar o tiro.
    get locked() {
      if (guide.done || sim.w[H.hp] < sim.w[H.hpMax] * LOCK_HP || clock > LOCK_TIME) return false;
      // o jato precisa continuar aberto para a reação andar
      return step !== 'shoot' && step !== 'praise' && !(flame && step === 'watch');
    },
    /// O jogador apertou o detonador com a trava ligada.
    refuse() { refused = clock; },

    /// O que mostrar: { id, keys (o comando, não a tecla), text, note, target: { x, y, r } | null, part (0 a 1) | null, refused }.
    get view() {
      if (guide.done) return null;
      const id = step === 'throw' ? (barrel ? 'throwBarrel' : 'throwCan') : step === 'soak' && barrel ? 'gather' : step === 'shoot' && flame && barrel ? 'burn' : step;
      const t = step === 'praise' ? { keys: null, text: `Cadeia de ${best}! Quanto maior, mais XP` } : TEXTS[id];
      return {
        id, ...t, note: step === 'throw' ? note : '', refused: clock - refused < 0.5,
        target: step === 'throw' ? aim() : step === 'move' || step === 'praise' || step === 'watch' ? null : spot,
        part: step === 'soak' ? Math.min(1, count / READY) : null,
      };
    },

    /// Uma vez por passo da simulação, depois de `sim.step`.
    update(input) {
      if (guide.done) return;
      clock += STEP;
      const { w } = sim, age = clock - since;
      let threw = false, baited = false, shot = false, end = 0;
      sim.eachEvent((type, x, y, value, extra) => {
        if (type === EVENT.oilPool) { spot = { x, y, r: value }; threw = true; }
        if (type === EVENT.throw && barrel) { spot = { x: input.mx, y: input.my, r: sim.stat(2, 1, 0) }; threw = true; }
        if (type === EVENT.decoy) baited = true;
        // com fogo, o que conta é o barril ter acendido: o jato pode ter passado longe
        if (type === (flame ? barrel ? EVENT.barrelFuse : EVENT.ignite : EVENT.missile)) shot = true;
        if (type === EVENT.chainEnd) end = Math.max(end, extra);
      });
      best = Math.max(best, w[H.chain], end);
      if (best >= GOAL && step !== 'praise') { go('praise'); return; }
      if (step === 'move') {
        if (input.ax || input.ay) moved += STEP;
        // óleo cedo demais cai no vazio: espera a horda chegar ao alcance
        if (threw) go('bait'); else if ((moved > 0.4 && age > 1 && crowd(sim, null, 140, 380)?.n >= CROWD) || age > 6) go('throw');
      } else if (step === 'throw') {
        if (threw) go(w[H.baitCd] <= 0 ? 'bait' : 'soak');
      } else if (step === 'bait') {
        if (baited || age > 5) go('soak');
      } else if (step === 'soak') {
        count = prepared();
        // a poça seca em 10 s: com pouca gente e sem tempo, é melhor começar outra
        if (count >= READY || (age > 6 && count >= GOAL)) go('shoot');
        else if (age > 9) { note = 'Pouca gente. Tente onde há mais'; go('throw'); }
      } else if (step === 'shoot') {
        if (shot) { fired = clock; go('watch'); }
        else if (age > (flame ? 9 : 6)) go('throw');
      } else if (step === 'watch') {
        // o detonador fica travado até a onda acabar: outro tiro dividiria a cadeia em duas
        if (clock - fired > 1.8 && w[H.chain] === 0) {
          note = best ? `Cadeia de ${best}. Junte mais desta vez` : 'O tiro não pegou. Mire no meio da poça';
          best = 0; go('throw');
        }
      } else if (step === 'praise' && age > 4) guide.done = true;
    },
  };
  return guide;
}
