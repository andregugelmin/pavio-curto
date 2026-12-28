// A tela do baú: a tampa abre, as colunas giram pelos ícones do arsenal e param uma a uma no que a simulação já
// sorteou (loot.mjs). Tudo sai do relógio `clock`, então dá para pular, congelar e fotografar qualquer instante.
import { EVOLUTIONS, HEAL_CARD, ITEMS, ITEM_IDS } from './sim.mjs';
import { iconArt } from './meta/art.mjs';
import { RARITY, planLoot, rarityOf, reelAt, summarize } from './loot.mjs';

const $ = id => document.getElementById(id);
/// Altura de um ícone na fita e da janela por onde ele passa, em pixels. As mesmas do game.css.
const CELL = 116, WINDOW = 150;
/// Tamanho da tela sem escala: por ele ela encolhe para caber em qualquer janela.
const SIZES = { elite: [760, 660], boss: [1120, 740] };
const isPassive = i => ITEMS[i]?.slot === 'passiva';
const pickOne = list => list[Math.random() * list.length | 0];

/// `play(nome, opções)` toca um som. `guard()`: a tela abriu ou trocou o que o botão faz (gate.mjs). `done()`: o jogador fechou.
export function createChest({ play, guard, done }) {
  const root = $('bau'), canvas = $('bau-faiscas'), ctx = canvas.getContext('2d'), button = $('bau-ok'), show = $('bau-destaque');
  let chest = null, plan, calm, clock = 0, stopped = 0, shown = -1, ended = false, opened = false, columns = [], bits = [];

  function column(drop, i, sim) {
    const def = ITEMS[drop.item] ?? HEAL_CARD, kind = rarityOf(drop), evo = drop.evolved && EVOLUTIONS[drop.item], heal = def === HEAL_CARD;
    const el = document.createElement('div'), brake = drop.evolved ? 1.7 : i === plan.drops.length - 1 ? 1.1 : 0.7;
    el.className = `coluna ${kind}`;
    el.style.setProperty('--raro', RARITY[kind].color);
    const face = iconArt(ITEM_IDS[drop.item] ?? 'heal', { evolved: drop.evolved });
    // a fita: um ícone a mais em cima, o resultado, e quantos passam até ele chegar
    const n = calm ? 0 : Math.ceil(reelAt(plan.stops[i] - plan.open, brake)) + 2;
    const evolvable = Object.keys(EVOLUTIONS), filler = () => Math.random() < 0.1 ? iconArt(ITEM_IDS[pickOne(evolvable)], { evolved: true }) : iconArt(pickOne(ITEM_IDS));
    const tape = [calm ? '' : filler(), face, ...Array.from({ length: n }, filler)].map(a => `<span>${a}</span>`).join('');
    const tag = heal ? 'Cura' : kind === 'rare' ? (isPassive(drop.item) ? 'Passiva nova' : 'Arma nova') : RARITY[kind].name;
    const level = evo ? `Antes: ${def.name}` : heal ? 'Tudo já está no máximo' : drop.from ? `Nível ${drop.from} para ${drop.to}` : `Nível ${drop.to}`;
    const about = evo ? evo.about : def.about(k => sim.stat(drop.item, drop.to, k));
    el.innerHTML = `<div class="janela"><div class="fita">${tape}</div></div><div class="placa"><em>${tag}</em><strong>${evo ? evo.name : def.name}</strong><b>${level}</b><span>${about}</span></div>`;
    return { el, tape: el.querySelector('.fita'), brake, kind, face, title: evo ? evo.name : def.name, about, was: evo ? def.name : '' };
  }

  function fit() {
    const [w, h] = SIZES[chest.boss ? 'boss' : 'elite'], wish = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--painel')) || 1;
    root.style.setProperty('--bau', Math.min(wish, (innerWidth - 24) / w, (innerHeight - 24) / h).toFixed(3));
    canvas.width = innerWidth; canvas.height = innerHeight;
  }

  /// Faíscas que saem de um ponto da tela, em pixels.
  function burst(x, y, n, color, speed) {
    if (calm) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.5, t: 0, life: 0.6 + Math.random() * 0.9, size: 2 + Math.random() * 4, color: Math.random() < 0.3 ? '#fff3cf' : color });
    }
  }
  const middle = el => { const r = el.getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; };

  function sparks(dt) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (calm) return;
    // o baú do chefe solta moedas enquanto gira
    if (chest.boss && opened && !ended && Math.random() < dt * 40) burst(...middle($('bau-arca')), 1, '#ffc43d', 420);
    ctx.globalCompositeOperation = 'lighter';
    bits = bits.filter(b => (b.t += dt) < b.life);
    for (const b of bits) {
      b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      ctx.globalAlpha = 1 - b.t / b.life; ctx.fillStyle = b.color;
      ctx.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  /// `quiet`: está pulando; revela sem som nem faísca de cada parada.
  function reveal(i, quiet) {
    const c = columns[i];
    c.el.classList.add('parou');
    if (quiet) return;
    play('lootStop', { step: i, rarity: RARITY[c.kind].rank });
    burst(...middle(c.el.firstElementChild), 14 + RARITY[c.kind].rank * 22, RARITY[c.kind].color, 260 + RARITY[c.kind].rank * 110);
  }
  function highlight(i) {
    shown = i;
    show.hidden = i < 0;
    root.classList.toggle('destaque', i >= 0);
    if (i < 0) return;
    const c = columns[i];
    show.innerHTML = `<i class="raios"></i><div class="grande">${c.face}</div><p>${c.was} evoluiu</p><h2>${c.title}</h2><span>${c.about}</span>`;
    play('lootEvolve');
    burst(innerWidth / 2, innerHeight * 0.42, 150, '#ff8a2b', 760);
  }
  function finish(quiet) {
    ended = true;
    if (shown >= 0) highlight(-1);
    root.classList.add('fim');
    $('bau-resumo').textContent = `Você ganhou ${summarize(plan.drops, isPassive)}`;
    button.textContent = 'Continuar'; button.className = 'primary';
    guard();
    play('lootEnd', { rarity: Math.max(...columns.map(c => RARITY[c.kind].rank)) });
    if (quiet) for (const c of columns) burst(...middle(c.el.firstElementChild), 16, RARITY[c.kind].color, 280);
  }

  /// Põe a tela no instante `clock`.
  function update(quiet) {
    if (!opened && clock >= plan.open) { opened = true; root.classList.add('aberto'); if (!quiet) { play('lootSpin', { columns: columns.length, seconds: plan.stops.at(-1) - plan.open }); burst(...middle($('bau-arca')), chest.boss ? 90 : 40, '#ffc43d', chest.boss ? 620 : 420); } }
    while (stopped < columns.length && clock >= plan.stops[stopped]) reveal(stopped++, quiet);
    if (!calm) columns.forEach((c, i) => {
      const left = plan.stops[i] - Math.max(clock, plan.open), at = left < -0.8 ? 0 : reelAt(left, c.brake);
      if (c.at !== at) { c.at = at; c.tape.style.transform = `translateY(${((WINDOW - CELL) / 2 - (at + 1) * CELL).toFixed(1)}px)`; }
      // a última a girar ganha a borda acesa: é nela que se olha
      c.el.classList.toggle('vez', i === stopped && opened);
    });
    if (quiet) return;
    const now = plan.shows.findIndex(s => s && clock >= s[0] && clock < s[1]);
    if (now !== shown) highlight(now);
    if (!ended && clock >= plan.end) finish(false);
  }

  const chestScreen = {
    get open() { return !!chest; },
    /// `chest`: { boss, drops }, de readChests.
    start(next, sim, { calm: quiet }) {
      chest = next; calm = quiet; plan = planLoot(chest, calm);
      clock = stopped = 0; shown = -1; ended = opened = false; bits = [];
      root.className = `pc-veil ${chest.boss ? 'chefe' : 'elite'}${calm ? ' calmo' : ''}`;
      $('bau-titulo').textContent = chest.boss ? 'Tesouro do chefe' : 'Baú de elite';
      $('bau-resumo').textContent = '';
      $('bau-arca').innerHTML = iconArt('chest', { cls: 'fechada' }) + iconArt('chestOpen', { cls: 'aberta' });
      columns = plan.drops.map((d, i) => column(d, i, sim));
      $('bau-colunas').replaceChildren(...columns.map(c => c.el));
      show.hidden = true;
      button.textContent = 'Pular'; button.className = '';
      root.hidden = false;
      fit(); update(false);
      play('chest', { size: chest.boss ? 2 : 1 });
      guard();
      button.focus({ preventScroll: true });
    },
    /// Um quadro. `dt` em segundos reais: a partida está parada.
    frame(dt) { if (!chest) return; clock += Math.min(dt, 0.1); update(false); sparks(Math.min(dt, 0.1)); },
    /// Clique ou tecla: girando, mostra tudo; depois, fecha. Quem barra o aperto de quem estava atirando é gate.mjs.
    press() {
      if (!chest) return;
      if (!ended) { clock = plan.end; update(true); finish(true); return; }
      chestScreen.close(); done();
    },
    close() { chest = null; root.hidden = true; columns = []; bits = []; $('bau-colunas').replaceChildren(); },
    resize() { if (chest) fit(); },
    /// Para capturas: leva a tela ao instante `t`, passando por tudo.
    at(t) { while (chest && clock < t) chestScreen.frame(1 / 60); return { clock, stops: plan.stops, shows: plan.shows, end: plan.end }; },
  };
  root.addEventListener('click', chestScreen.press);
  return chestScreen;
}
