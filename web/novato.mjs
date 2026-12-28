// Um jogador que nunca viu o jogo: só sabe o que a tela manda. Mede se a partida guiada ensina.
// Demora a reagir, mira torto e aperta o detonador fora de hora. Sem guia, atira no que está mais perto.
import { H } from './sim.mjs';

export function createNovice(rnd, { reaction = 0.9, error = 45 } = {}) {
  let seen = null, wait = 0, off = [0, 0], turn = 0, walk = [1, 0], through = [1, 0], lapse = 3;
  return (sim, view, dt) => {
    const { w, z, ZS } = sim, px = w[H.px], py = w[H.py];
    let near = null, nd = Infinity, sx = 0, sy = 0;
    for (let i = 0; i < w[H.nz]; i++) {
      const x = z[i * ZS], y = z[i * ZS + 1], d = Math.hypot(x - px, y - py);
      if (d < nd) { nd = d; near = { x, y }; }
      if (d < 160) { sx += (px - x) / d; sy += (py - y) / d; }
    }
    // anda à toa e só recua do que já chegou perto
    if ((turn -= dt) < 0) { turn = 0.8 + rnd(); const a = rnd() * 6.28; walk = rnd() < 0.4 ? [0, 0] : [Math.cos(a), Math.sin(a)]; }
    const l = Math.hypot(sx, sy), [ax, ay] = l > 0.5 ? [sx / l, sy / l] : walk;
    const act = { ax, ay, mx: near?.x ?? px, my: near?.y ?? py, fire: false, prep: false, bait: false };
    if (view === undefined) { act.fire = !!near; return act; }
    if (!view) return act;
    if (view.id !== seen) {
      seen = view.id; wait = reaction * (0.6 + rnd() * 0.8);
      const a = rnd() * 6.28, r = Math.sqrt(rnd()) * error; off = [Math.cos(a) * r, Math.sin(a) * r];
    }
    if (view.id === 'burn' && view.target) {
      // a tela manda chegar perto: vai até o alcance do jato
      const dx = view.target.x - px, dy = view.target.y - py, d = Math.hypot(dx, dy);
      [act.ax, act.ay] = d > 135 ? [dx / d, dy / d] : [0, 0];
    }
    const away = view.target && Math.hypot(view.target.x - px, view.target.y - py);
    if (view.id === 'lead') {
      // atravessa o lugar e segue em frente, desviando de quem está em cima
      if (away > 40) through = [(view.target.x - px) / away, (view.target.y - py) / away];
      const x = through[0] + sx * 0.4, y = through[1] + sy * 0.4, d = Math.hypot(x, y) || 1;
      [act.ax, act.ay] = [x / d, y / d];
    }
    if (view.keys === 'aim' && (wait -= dt) <= 0) {
      // com o ataque automático a mira é o gatilho; de vez em quando se distrai e mira no mais próximo
      if ((lapse -= dt) < -0.5) lapse = rnd() * 6;
      if (view.id === 'shoot') { act.mx = view.target.x + off[0]; act.my = view.target.y + off[1]; if (away > 180) [act.ax, act.ay] = [(view.target.x - px) / away, (view.target.y - py) / away]; }
      else if (lapse > 0) { act.mx = px * 2 - view.target.x + off[0]; act.my = py * 2 - view.target.y + off[1]; }
      return act;
    }
    if (view.keys === 'aim' || view.id === 'lead' || view.id === 'drop') return act;
    if (view.target) { act.mx = view.target.x + off[0]; act.my = view.target.y + off[1]; }
    if ((wait -= dt) > 0) return act;
    // ansioso: tenta atirar enquanto a tela pede para esperar
    if (view.keys === null) act.fire = rnd() < 0.05;
    act.prep = view.keys === 'prep'; act.bait = view.keys === 'bait'; act.fire ||= view.keys === 'fire';
    return act;
  };
}
