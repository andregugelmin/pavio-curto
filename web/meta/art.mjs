// Desenhos dos menus, todos por código: ícones em SVG e a horda que anda atrás do menu principal.
import { CHARACTERS, ITEMS, SLOTS } from './data.mjs';

const svg = (box, body, cls = '') => `<svg class="${cls}" viewBox="0 0 ${box} ${box}" aria-hidden="true">${body}</svg>`;

/// Sucata: uma porca.
export const scrapIcon = svg(20, '<path fill="currentColor" fill-rule="evenodd" d="M6 2h8l5 8-5 8H6l-5-8zM10 6.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z"/>', 'pc-icon');

const SHAPES = {
  detonator: '<path d="M10 2.5 18.5 17h-17z"/>',
  preparer: '<path d="M10 1.5 18.5 10 10 18.5 1.5 10z"/>',
  automatic: '<circle cx="10" cy="10" r="7.5"/>',
  passive: '<path d="M3 3h14v14H3z"/>',
};

/// Item com a forma da categoria: triângulo detona, losango prepara, círculo é automático, quadrado é passivo.
export const itemLabel = id =>
  `<span class="pc-item">${svg(20, `<g fill="currentColor">${SHAPES[ITEMS[id].slot]}</g>`, 'pc-icon')}<span>${ITEMS[id].name}</span></span>`;

export const slotName = id => SLOTS[ITEMS[id].slot].name;

const EMBLEMS = {
  sapador: '<circle cx="60" cy="60" r="13" fill="none" stroke="#0b0d0a" stroke-width="5"/><circle cx="60" cy="60" r="4" fill="#0b0d0a"/>',
  piromaniaca: '<path fill="#0b0d0a" d="M60 40 74 64 67 78H53L46 64l7-7 3 5z"/>',
  eletricista: '<path fill="#0b0d0a" d="M65 38 47 64h11l-4 18 19-26H61z"/>',
  geada: '<path fill="none" stroke="#0b0d0a" stroke-width="5" d="M60 41v38M43.5 50.5l33 19M76.5 50.5l-33 19"/>',
};

/// Personagem visto de cima, como na partida: corpo redondo e arma apontada.
export function portrait(id, locked) {
  const c = CHARACTERS[id].color;
  if (locked) return svg(120, '<g fill="none" stroke="#5b6252" stroke-width="3" stroke-dasharray="7 6"><circle cx="60" cy="60" r="29"/><path d="M53 31V12h14v19"/></g>', 'pc-portrait');
  return svg(120, `<path fill="#aeb4a4" d="M53 34V10h14v24z"/><circle cx="60" cy="60" r="30" fill="${c}"/>${EMBLEMS[id]}`, 'pc-portrait');
}

/// Pavio com `total` trechos, os primeiros `lit` já queimados. Mostra os níveis da oficina.
export const fuseBar = (lit, total) =>
  `<span class="pc-fuse" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${i < lit ? 'lit' : ''}"></i>`).join('')}</span>`;

const TAU = Math.PI * 2;
const COUNT = 300;
// o ciclo: a poça se espalha, há uma espera, e a reação corre em onda a partir do meio
const OIL_AT = 1, OIL_GROW = 1.6, FIRE_AT = 4, WAVE = 260, BLAST = 0.5, CYCLE = 8.5, OIL_RADIUS = 215;

/// Horda ao fundo do menu. Devolve { start, stop }. Com movimento reduzido, desenha um quadro só.
export function createHorde(canvas) {
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let horde = [], w = 0, h = 0, clock = 0, last = 0, frame = 0, spot = { x: 0, y: 0 };

  const born = x => ({ x, y: Math.random() * h, r: 5.5 + Math.random() * 3, v: 7 + Math.random() * 10, oiled: false, fire: 0, burst: -1 });

  function fit() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    w = box.width; h = box.height;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    horde = Array.from({ length: COUNT }, () => born(Math.random() * w));
    begin();
  }

  function begin() {
    clock = 0;
    spot = { x: w * (0.5 + Math.random() * 0.25), y: h * (0.32 + Math.random() * 0.36) };
  }

  function step(dt) {
    const before = clock;
    clock += dt;
    const reach = OIL_RADIUS * Math.min(1, Math.max(0, (clock - OIL_AT) / OIL_GROW));
    for (const z of horde) {
      z.x -= z.v * dt;
      const d = Math.hypot(z.x - spot.x, z.y - spot.y);
      if (clock < FIRE_AT && d < reach) z.oiled = true;
      if (before < FIRE_AT && clock >= FIRE_AT && z.oiled) z.fire = 0.01 + d / WAVE + Math.random() * 0.08;
      if (z.fire > 0 && (z.fire -= dt) <= 0) { z.burst = 0; z.oiled = false; }
      if (z.burst >= 0) z.burst += dt;
      if (z.burst > BLAST || z.x < -20) Object.assign(z, born(w + 10 + Math.random() * 90));
    }
    if (clock > CYCLE) begin();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (const z of horde) {
      if (z.burst >= 0) continue;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU);
      ctx.fillStyle = z.oiled ? '#14101f' : '#5f7a4c'; ctx.fill();
      if (z.oiled) { ctx.strokeStyle = '#9d8aea'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    for (const z of horde) {
      if (z.burst < 0) continue;
      const f = z.burst / BLAST;
      ctx.globalAlpha = 1 - f;
      ctx.fillStyle = f < 0.25 ? '#ffe2a8' : '#ff7a2e';
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r + 26 * Math.sqrt(f), 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function loop(now) {
    frame = requestAnimationFrame(loop);
    step(Math.min(0.05, (now - last) / 1000 || 0));
    last = now;
    draw();
  }

  /// Quadro parado no meio da reação, para quem pede menos movimento.
  function pose() { fit(); for (let i = 0; i < 270; i++) step(1 / 60); draw(); }

  const refit = () => (still.matches ? pose() : fit());
  return {
    start() {
      this.stop();
      addEventListener('resize', refit);
      refit();
      if (!still.matches) { last = performance.now(); frame = requestAnimationFrame(loop); }
    },
    stop() { cancelAnimationFrame(frame); removeEventListener('resize', refit); },
  };
}
