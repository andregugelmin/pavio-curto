// Navegação por setas entre os elementos com [data-nav]: o foco vai ao mais próximo na direção pedida.
// O foco é o único destaque da tela, então o mouse também o move.

const DIRECTIONS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
};

const targets = scope => [...scope.querySelectorAll('[data-nav]')].filter(el => el.getClientRects().length);

/// O alvo mais perto de `from` na direção (dx, dy). Desvio para o lado pesa mais que distância à frente.
export function nearest(from, rects, [dx, dy]) {
  let best = -1, least = Infinity;
  const middle = r => [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
  const [fx, fy] = middle(from);
  rects.forEach((r, i) => {
    const ahead = dx > 0 ? r.left - from.right : dx < 0 ? from.left - r.right : dy > 0 ? r.top - from.bottom : from.top - r.bottom;
    if (ahead < -4) return;
    const [x, y] = middle(r);
    // sem desvio quando os dois se sobrepõem no eixo cruzado
    const overlap = dx ? r.top < from.bottom && r.bottom > from.top : r.left < from.right && r.right > from.left;
    const aside = Math.abs(dx ? y - fy : x - fx);
    const score = ahead + (overlap ? aside * 0.2 : aside * 2 + 40);
    if (score < least) { least = score; best = i; }
  });
  return best;
}

/// `scope` devolve o elemento ativo, ou null quando os menus estão fechados. `back` atende o Esc.
export function installNav({ scope, back }) {
  function onKey(ev) {
    const area = scope();
    if (!area || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    if (ev.code === 'Escape') {
      ev.preventDefault();
      if (!ev.repeat) back();
      return;
    }
    const dir = DIRECTIONS[ev.code];
    if (!dir) return;
    const here = document.activeElement;
    // no controle deslizante, esquerda e direita mudam o valor
    if (here?.type === 'range' && dir[0] && area.contains(here)) {
      if (ev.code.startsWith('Key')) { dir[0] > 0 ? here.stepUp() : here.stepDown(); here.dispatchEvent(new Event('input', { bubbles: true })); }
      return;
    }
    ev.preventDefault();
    const list = targets(area);
    if (!list.includes(here)) { list[0]?.focus(); return; }
    const others = list.filter(el => el !== here);
    const i = nearest(here.getBoundingClientRect(), others.map(el => el.getBoundingClientRect()), dir);
    if (i >= 0) { others[i].focus({ preventScroll: true }); others[i].scrollIntoView({ block: 'nearest' }); }
    // sem ninguém adiante, a seta rola a tela, para ler o que passou da borda
    else area.parentElement.scrollBy({ top: dir[1] * 120 });
  }
  // só o movimento real do mouse conta: rolar a tela sob o cursor parado não rouba o foco do teclado
  function onMove(ev) {
    const el = ev.target.closest?.('[data-nav]');
    if (el && scope()?.contains(el) && (ev.movementX || ev.movementY) && el !== document.activeElement && !ev.buttons) el.focus({ preventScroll: true });
  }
  addEventListener('keydown', onKey);
  addEventListener('pointermove', onMove);
}
