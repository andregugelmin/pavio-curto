// O que cada explosão e cada reação solta no ar: receitas em camadas. A animação é da placa (FX_VS); aqui só nasce.
// Efeito novo: uma receita em BURSTS com o nome que `frame.bursts` traz.

export const PUFF = { smoke: 0, fire: 1, ember: 2, debris: 3, flash: 4, wave: 5, steam: 6, ice: 7, dust: 8, plasma: 9, torch: 10 };
/// Soma dos raios ao quadrado que o fogo pode ocupar ao mesmo tempo: perto de um terço da tela.
const FIRE_ROOM = 130000;
const rnd = (a, b) => a + (b - a) * Math.random(), TAU = Math.PI * 2;

/// `now`: relógio do jogo. `density`: de 0 a 1, quanto dos enfeites sai nesta qualidade.
export class Sparks {
  lights = [];
  #cells = new Float64Array(4096).fill(-9); #load = 0; #loadAt = 0;
  constructor(smoke, blaze, density) { this.smoke = smoke; this.blaze = blaze; this.density = density; this.now = 0; }
  clear() { this.smoke.clear(); this.blaze.clear(); this.lights.length = 0; this.#cells.fill(-9); this.#load = 0; }
  #put(list, kind, x, y, vx, vy, delay, life, from, to, rise, drag) { list.add(x, y, vx, vy, this.now + delay, life, from, to, kind, Math.random(), rise, drag); }
  cloud(kind, x, y, vx, vy, delay, life, from, to, rise = 14, drag = 2) { this.#put(this.smoke, kind, x, y, vx, vy, delay, life, from, to, rise, drag); }
  spark(kind, x, y, vx, vy, delay, life, from, to, rise = 0, drag = 3) { this.#put(this.blaze, kind, x, y, vx, vy, delay, life, from, to, rise, drag); }
  light(x, y, r, color, life = 0.4, power = 1) { this.lights.push({ x, y, r, color, life, power, born: this.now }); }
  /// `n` vezes em volta de um ponto; com pouca densidade, menos vezes (e às vezes nenhuma).
  around(n, fn) { const k = n * this.density, m = Math.floor(k) + (Math.random() < k % 1 ? 1 : 0); for (let i = 0; i < m; i++) { const a = rnd(0, TAU); fn(Math.cos(a), Math.sin(a), Math.random()); } }

  /// Se neste pedaço do mapa já passou `wait` segundos desde o último efeito do grupo (0 a 7). Marca quando deixa passar.
  free(group, x, y, wait, cell = 80) {
    const i = ((Math.floor(x / cell) * 73856093 ^ Math.floor(y / cell) * 19349663 ^ group * 83492791) >>> 0) % 4096;
    if (this.now - this.#cells[i] < wait && this.now >= this.#cells[i]) return false;
    this.#cells[i] = this.now; return true;
  }
  /// Quanto fogo ainda cabe na tela, de 0 a 1. Cada bola ocupa sua área e a devolve em meio segundo.
  #room() { const t = this.now - this.#loadAt; if (t) { this.#load = t < 0 ? 0 : this.#load * Math.exp(-t / 0.3); this.#loadAt = this.now; } return Math.max(0, 1 - this.#load / FIRE_ROOM); }

  /// Explosão. `share`: de 0 a 1, cai quando muitas nascem juntas. `soft`: de arma automática, que é apoio: menor e sem onda.
  /// Onde já há fogo, ou quando a tela está cheia dele, sobra só a centelha: quem joga precisa ver a horda por baixo.
  blast(x, y, r, share = 1, soft = false) {
    const room = this.#room(), open = this.free(0, x, y, 0.3, Math.max(70, r * 0.9));
    if (soft) { r *= 0.8; share *= 0.5; }
    if (!open || Math.random() > room * (soft ? 1.2 : 1.6)) {
      if (this.free(1, x, y, 0.12)) { this.spark(PUFF.flash, x, y, 0, 0, 0, 0.1, r * 0.55, r * 0.3); this.around(3, (c, s) => this.spark(PUFF.ember, x, y, c * r * rnd(1.5, 4.5), s * r * rnd(1.2, 3.4), 0, rnd(0.3, 0.8), rnd(1.3, 2.2), 0.6, rnd(8, 40), 3.2)); }
      return;
    }
    this.#load += r * r;
    r *= 0.72 + 0.28 * room; share *= 0.3 + 0.7 * room;
    const k = Math.sqrt(r / 60) * (0.7 + 0.3 * room);
    this.spark(PUFF.flash, x, y, 0, 0, 0, 0.13, r * 1.5, r * 0.9);
    this.spark(PUFF.fire, x, y, 0, 0, 0, 0.42 * k, r * 0.4, r * 0.98, 10);
    this.around(4 * share + 1, (c, s, q) => this.spark(PUFF.fire, x + c * r * 0.42, y + s * r * 0.34, c * r * 0.7, s * r * 0.5, q * 0.07, rnd(0.34, 0.62) * k, r * 0.18, r * rnd(0.42, 0.62), 26));
    if (!soft && (share > 0.25 || Math.random() < share * 3)) this.spark(PUFF.wave, x, y, 0, 0, 0, 0.36 * k, r * 0.35, r * 1.55);
    this.around(r / 5 * (0.25 + 0.75 * share), (c, s, q) => this.spark(PUFF.ember, x, y, c * r * rnd(1.5, 5.5), s * r * rnd(1.2, 4), 0, rnd(0.45, 1.5), rnd(1.3, 2.4), 0.6, rnd(8, 46), 3.2));
    this.around(r / 11 * share, (c, s) => this.spark(PUFF.debris, x, y, c * r * rnd(0.8, 2.6), s * r * rnd(0.6, 2), 0, rnd(0.9, 1.7), rnd(1.8, 4.2), 1.8, rnd(70, 190), 1.6));
    this.around(3 * share, (c, s) => this.cloud(PUFF.dust, x + c * r * 0.5, y + s * r * 0.4, c * r * 1.6, s * r * 1.2, 0, 0.9, r * 0.35, r * 0.75, 2, 4));
    this.around(3.4 * share + 0.25, (c, s, q) => this.cloud(PUFF.smoke, x + c * r * 0.36, y + s * r * 0.3, c * 16, s * 12, 0.1 + q * 0.15, rnd(1.5, 3.3) * k, r * 0.3, r * rnd(0.6, 0.95), rnd(12, 26), 1));
    this.light(x, y, r * 3.6 + 60, [2.7, 1.5, 0.62], 0.5 * k, 0.3 + 0.7 * share);
  }
}

/// Uma receita por nome: (faíscas, x, y, raio, ângulo).
export const BURSTS = {
  plasma(p, x, y, r) { p.spark(PUFF.plasma, x, y, 0, 0, 0, 0.5, r * 0.4, r * 1.05); p.spark(PUFF.flash, x, y, 0, 0, 0, 0.16, r * 1.3, r); p.spark(PUFF.wave, x, y, 0, 0, 0, 0.4, r * 0.3, r * 1.5); p.around(4, (c, s, q) => p.spark(PUFF.plasma, x + c * r * 0.4, y + s * r * 0.35, c * r, s * r, q * 0.08, 0.5, r * 0.2, r * 0.5, 20)); p.light(x, y, r * 4, [2.6, 0.7, 2.8], 0.45); },
  shatter(p, x, y, r) { p.around(10, (c, s) => p.spark(PUFF.ice, x, y, c * r * rnd(1, 4), s * r * rnd(0.8, 3), 0, rnd(0.6, 1.2), rnd(1.8, 4.4), 1.4, rnd(50, 150), 2.4)); p.cloud(PUFF.steam, x, y, 0, 0, 0, 0.7, r * 0.3, r * 0.85, 6); p.light(x, y, r * 2.6, [0.6, 1.3, 1.7], 0.28, 0.6); },
  cryo(p, x, y, r) { p.spark(PUFF.flash, x, y, 0, 0, 0, 0.18, r * 1.1, r * 0.6); p.around(26, (c, s) => p.spark(PUFF.ice, x, y, c * r * rnd(1.5, 4), s * r * rnd(1.2, 3), 0, rnd(0.6, 1.3), rnd(1.8, 4), 1.2, rnd(40, 150), 2.6)); p.around(9, (c, s) => p.cloud(PUFF.steam, x + c * r * 0.4, y + s * r * 0.35, c * r * 1.2, s * r, 0, rnd(0.9, 1.9), r * 0.2, r * 0.48, 8, 2.4)); p.light(x, y, r * 2.6, [0.7, 1.5, 2], 0.5); },
  vapor(p, x, y, r) { p.around(7, (c, s, q) => p.cloud(PUFF.steam, x + c * r * 0.4 * q, y + s * r * 0.35 * q, c * 40, s * 30, q * 0.1, rnd(0.9, 2), r * 0.2, r * 0.6, 34, 1.6)); },
  short(p, x, y, r) { p.around(7, (c, s) => p.spark(PUFF.ember, x, y - 14, c * rnd(80, 320), s * rnd(60, 240), 0, rnd(0.2, 0.6), 1.6, 0.5, 20, 3)); p.light(x, y, r * 5, [1.7, 1.5, 0.45], 0.25, 0.7); },
  superconductor(p, x, y, r) { p.spark(PUFF.flash, x, y, 0, 0, 0, 0.15, r * 1.4, r); p.around(8, (c, s) => p.spark(PUFF.ice, x, y, c * rnd(80, 260), s * rnd(60, 200), 0, rnd(0.5, 0.9), rnd(2, 4), 1.4, rnd(60, 150), 2.4)); p.light(x, y, r * 4, [1.2, 1.7, 1.6], 0.35); },
  slam(p, x, y, r) { p.spark(PUFF.wave, x, y, 0, 0, 0, 0.55, r * 0.25, r * 1.25); p.around(16, (c, s) => p.cloud(PUFF.dust, x + c * r * 0.35, y + s * r * 0.3, c * r * 1.9, s * r * 1.5, 0, rnd(0.9, 1.7), r * 0.12, r * 0.32, 10, 2.6)); p.around(22, (c, s) => p.spark(PUFF.debris, x + c * r * 0.3, y + s * r * 0.25, c * r * rnd(0.6, 1.8), s * r * rnd(0.5, 1.4), 0, rnd(0.9, 1.8), rnd(2, 6), 2, rnd(80, 230), 1.4)); },
  plate(p, x, y, r) { BURSTS.slam(p, x, y, r * 0.8); p.around(24, (c, s) => p.spark(PUFF.ember, x, y - 40, c * rnd(150, 600), s * rnd(100, 400), 0, rnd(0.4, 1), 2.2, 0.6, 30, 2.6)); p.light(x, y, r * 2.4, [1.8, 1.5, 1], 0.4); },
  dig(p, x, y, r) { p.around(8, (c, s) => p.spark(PUFF.debris, x, y, c * rnd(20, 110), s * rnd(15, 80), 0, rnd(0.6, 1.1), rnd(1.6, 3.4), 1.6, rnd(60, 150), 1.6)); p.around(3, (c, s) => p.cloud(PUFF.dust, x, y, c * 40, s * 30, 0, 0.9, r * 0.3, r * 0.8, 8)); },
  /// Um golpe do jato do lança-chamas, dez por segundo; `r` é o alcance.
  flame(p, x, y, r, angle) {
    for (let i = 0; i < 5 + 5 * p.density; i++) { const a = angle + rnd(-0.27, 0.27), v = r * rnd(2, 3.1); p.spark(PUFF.fire, x + Math.cos(a) * 22, y + Math.sin(a) * 18 - 14, Math.cos(a) * v, Math.sin(a) * v, i * 0.012, rnd(0.36, 0.55), 4, r * rnd(0.12, 0.2), 14, 2.4); }
    p.around(4, () => { const a = angle + rnd(-0.35, 0.35), v = r * rnd(2, 4); p.spark(PUFF.ember, x, y - 8, Math.cos(a) * v, Math.sin(a) * v, 0, rnd(0.4, 0.9), 1.6, 0.5, 26, 2.6); });
    if (Math.random() < 0.5 * p.density) p.cloud(PUFF.smoke, x + Math.cos(angle) * r * 0.8, y + Math.sin(angle) * r * 0.8, Math.cos(angle) * 40, Math.sin(angle) * 40, 0.15, 1.6, r * 0.08, r * 0.25, 24);
    p.light(x + Math.cos(angle) * r * 0.5, y + Math.sin(angle) * r * 0.5, r * 1.25, [2.1, 1.05, 0.36], 0.2, 0.8);
  },
  elite(p, x, y, r) { p.light(x, y, r * 3, [2, 1.4, 0.4], 0.6); p.around(18, (c, s) => p.spark(PUFF.ember, x, y, c * r * rnd(1, 4), s * r * rnd(1, 3), 0, rnd(0.6, 1.2), 2, 0.6, 40, 2.6)); },
  muzzle(p, x, y, r, angle) { p.spark(PUFF.flash, x, y, 0, 0, 0, 0.09, 30, 16); for (let i = 0; i < 3; i++) p.cloud(PUFF.smoke, x, y, Math.cos(angle) * rnd(10, 70), Math.sin(angle) * rnd(10, 70), 0, rnd(0.5, 1), 4, 15, 14, 3); p.light(x, y, 190, [2.2, 1.4, 0.7], 0.12, 0.8); },
  // ---- armas automáticas: discretas, porque seis disparam ao mesmo tempo ----
  puff(p, x, y, r, angle) { p.around(4, (c, s) => p.cloud(PUFF.dust, x + c * r * 0.3, y + s * r * 0.25, c * r + Math.cos(angle) * 30, s * r * 0.8 + Math.sin(angle) * 30, 0, rnd(0.4, 0.8), r * 0.15, r * 0.5, 8, 3)); p.light(x, y, 90, [1.4, 1, 0.6], 0.12, 0.4); },
  tick(p, x, y, r) { p.spark(PUFF.flash, x, y, 0, 0, 0, 0.06, r, r * 0.5); if (Math.random() < 0.35) p.light(x, y, 110, [1.8, 1.2, 0.5], 0.08, 0.6); },
  frostShot(p, x, y, r, angle) { p.around(9, () => { const a = angle + rnd(-0.5, 0.5), v = rnd(80, 320); p.spark(PUFF.ice, x + Math.cos(a) * 16, y + Math.sin(a) * 12 - 10, Math.cos(a) * v, Math.sin(a) * v, 0, rnd(0.3, 0.6), rnd(1.6, 3), 1, 20, 3); }); p.light(x, y, 130, [0.5, 1.2, 1.6], 0.16, 0.6); },
  shotgun(p, x, y, r, angle) {
    const mx = x + Math.cos(angle) * 24, my = y + Math.sin(angle) * 17 - 12; p.spark(PUFF.flash, mx, my, 0, 0, 0, 0.08, 38, 20);
    for (let i = 0; i < 4; i++) { const a = angle + rnd(-0.4, 0.4), v = rnd(120, 340); p.spark(PUFF.fire, mx, my, Math.cos(a) * v, Math.sin(a) * v, 0, rnd(0.12, 0.22), 6, 17, 0, 3); }
    p.around(7, () => { const a = angle + rnd(-0.45, 0.45), v = rnd(200, 620); p.spark(PUFF.ember, mx, my, Math.cos(a) * v, Math.sin(a) * v, 0, rnd(0.15, 0.4), 1.6, 0.5, 10, 3); });
    p.around(3, () => { const a = angle + rnd(-0.3, 0.3); p.cloud(PUFF.smoke, mx, my, Math.cos(a) * 90, Math.sin(a) * 90, 0.03, rnd(0.5, 0.9), 6, 22, 10, 3); }); p.light(mx, my, 210, [2.1, 1.3, 0.6], 0.13, 0.9);
  },
  hit(p, x, y) { p.around(3, (c, s) => p.spark(PUFF.ember, x, y, c * rnd(60, 200), s * rnd(40, 140), 0, rnd(0.12, 0.28), 1.5, 0.5, 10, 3)); },
  crit(p, x, y, r) { p.spark(PUFF.flash, x, y, 0, 0, 0, 0.14, r, r * 0.3); p.around(9, (c, s) => p.spark(PUFF.ember, x, y, c * rnd(180, 420), s * rnd(140, 340), 0, rnd(0.2, 0.42), 2.3, 0.6, 14, 3)); p.light(x, y, 110, [2, 1.5, 0.5], 0.16, 0.8); },
  discharge(p, x, y, r) { p.spark(PUFF.flash, x, y, 0, 0, 0, 0.16, r * 0.9, r * 0.5); p.spark(PUFF.wave, x, y, 0, 0, 0, 0.35, r * 0.3, r * 1.2); p.around(26, (c, s) => p.spark(PUFF.ember, x + c * r * 0.4, y + s * r * 0.4, c * r * rnd(1, 4), s * r * rnd(1, 3), 0, rnd(0.25, 0.6), 1.9, 0.5, 20, 3)); p.light(x, y, r * 2.6, [1.7, 1.6, 0.7], 0.3, 1); },
  spring(p, x, y, r) { p.spark(PUFF.wave, x, y, 0, 0, 0, 0.3, r * 0.4, r * 1.2); p.around(20, (c, s, q) => p.spark(PUFF.debris, x + c * r * q, y + s * r * q * 0.9, c * 50, s * 40, 0, rnd(0.6, 1.1), rnd(2, 4), 2, rnd(130, 280), 1.4)); p.around(9, (c, s, q) => p.cloud(PUFF.dust, x + c * r * q, y + s * r * q, c * 40, s * 30, 0, 0.8, r * 0.12, r * 0.34, 14, 2)); p.light(x, y, r * 2, [1.3, 1, 0.8], 0.2, 0.6); },
  /// O jato do Napalm: maçarico. Sai azul e branco do cano e só fica laranja na ponta, com gotas que caem acesas.
  napalm(p, x, y, r, angle) {
    for (let i = 0; i < 6 + 6 * p.density; i++) { const a = angle + rnd(-0.24, 0.24), v = r * rnd(2.3, 3.5); p.spark(PUFF.torch, x + Math.cos(a) * 22, y + Math.sin(a) * 18 - 14, Math.cos(a) * v, Math.sin(a) * v, i * 0.01, rnd(0.42, 0.66), 6, r * rnd(0.17, 0.27), 18, 2.3); }
    p.around(6, () => { const a = angle + rnd(-0.32, 0.32), v = r * rnd(1.6, 3.6); p.spark(PUFF.ember, x, y - 8, Math.cos(a) * v, Math.sin(a) * v, 0, rnd(0.6, 1.2), 2.8, 0.8, -10, 2.2); });
    p.light(x + Math.cos(angle) * r * 0.25, y + Math.sin(angle) * r * 0.25, r * 1.1, [0.5, 0.95, 2.2], 0.2, 0.8); p.light(x + Math.cos(angle) * r * 0.8, y + Math.sin(angle) * r * 0.8, r, [2.1, 1.05, 0.36], 0.2, 0.7);
  },
  /// O míssil da Fragmentação abre em estrela: riscos longos que levam aos pedaços.
  cluster(p, x, y, r) { for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2; for (let k = 0; k < 3; k++) p.spark(PUFF.ember, x, y - 6, Math.cos(a) * r * (3 + k * 1.6), Math.sin(a) * r * (2.6 + k * 1.4), 0, 0.45 + k * 0.08, 3.4 - k * 0.6, 0.8, 12, 2.6); } p.light(x, y, r * 3.4, [2.4, 0.5, 0.7], 0.35, 0.9); },
  oil(p, x, y, r) { p.around(10, (c, s) => p.spark(PUFF.debris, x, y, c * r * rnd(0.6, 1.8), s * r * rnd(0.5, 1.4), 0, rnd(0.5, 0.9), rnd(2, 4), 1, rnd(50, 130), 1.6)); },
  smoke(p, x, y, r) { p.cloud(PUFF.smoke, x, y, 0, 0, 0, 1.4, r * 0.3, r, 22); },
};
