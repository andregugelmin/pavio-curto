// O painel da partida e as cartas, em HTML por cima do desenho. Só lê a simulação.
import { H, ITEMS, CARD } from './sim.mjs';
import { fuseBar } from './meta/art.mjs';
import { formatNumber, formatTime } from './meta/rules.mjs';

const $ = id => document.getElementById(id);
const comma = n => String(n).replace('.', ',');
const MAX_LEVEL = 5;
// do branco ao fogo: a cadeia esquenta a cada faixa do multiplicador
const TIER_COLORS = { 1: '#eef0e8', 1.5: '#ffe08a', 2: '#ffc04d', 3: '#ff9a1f', 4: '#ff6a2b', 5: '#ff3d3d' };
const CARD_KINDS = { [CARD.fresh]: 'Item novo', [CARD.swap]: 'Troca o seu preparador, no mesmo nível', [CARD.heal]: 'Cura' };

// escrever no documento custa mais que comparar: só vai o que mudou
const written = new Map();
function write(id, text) { if (written.get(id) !== text) { written.set(id, text); $(id).textContent = text; } }

const bars = new Map();
function bar(id, part, text, cls, on) {
  let b = bars.get(id);
  if (!b) { const el = $(id); bars.set(id, b = { el, fill: el.firstElementChild, label: el.lastElementChild }); }
  const width = `${(Math.max(0, Math.min(1, part)) * 100).toFixed(1)}%`;
  if (b.width !== width) b.fill.style.width = b.width = width;
  if (b.text !== text) b.label.textContent = b.text = text;
  if (cls && b.on !== on) b.el.classList.toggle(cls, b.on = on);
}

export function createHud() {
  // a cadeia some do cabeçalho quando fecha; o painel segura o último valor para ele apagar devagar
  let shown, itemsKey;

  function chain(w, t) {
    const n = w[H.chain];
    if (n > 0) {
      if (n !== shown.n) shown.bump = t;
      Object.assign(shown, { n, mult: w[H.mult], t });
    }
    const age = t - shown.t, el = $('cadeia');
    // um ou dois abates soltos não são uma cadeia
    el.hidden = shown.n < 3 || age > 0.8;
    if (el.hidden) return;
    const pop = 1 + 0.18 * Math.max(0, 1 - (t - shown.bump) / 0.12);
    el.style.opacity = 1 - Math.max(0, age) / 0.8;
    el.style.color = TIER_COLORS[shown.mult] ?? TIER_COLORS[5];
    el.firstElementChild.style.fontSize = `${(44 + 16 * shown.mult) * pop}px`;
    el.firstElementChild.textContent = formatNumber(shown.n);
    el.lastElementChild.textContent = shown.mult > 1 ? `em cadeia, XP ×${comma(shown.mult)}` : 'em cadeia';
  }

  function items(sim) {
    const levels = ITEMS.map((_, i) => sim.level(i)), key = levels.join();
    if (key === itemsKey) return;
    itemsKey = key;
    $('itens').innerHTML = ITEMS.map((it, i) => levels[i]
      ? `<li aria-label="${it.name}, nível ${levels[i]} de ${MAX_LEVEL}"><span>${it.name}</span>${fuseBar(levels[i], MAX_LEVEL)}</li>` : '').join('');
  }

  return {
    reset() { shown = { n: 0, mult: 1, t: -9, bump: -9 }; itemsKey = ''; },

    /// `t` em segundos, do relógio da página.
    update(sim, t, calm) {
      const { w, info } = sim;
      bar('xp', w[H.xpCur] / w[H.xpNeed], `Nível ${w[H.level]}`);
      const hp = w[H.hp] / w[H.hpMax];
      bar('vida', hp, `Vida ${Math.ceil(w[H.hp])} de ${Math.round(w[H.hpMax])}`, 'baixa', hp < 0.35);
      const wait = (cd, name, ready) => cd > 0 ? `${name} em ${comma(cd.toFixed(1))} s` : `${name} ${ready}`;
      const prep = sim.level(2) ? ITEMS[2].name : ITEMS[1].name;
      bar('prep', 1 - w[H.prepCd] / w[H.prepMax], wait(w[H.prepCd], prep, 'pronto'), 'cheia', w[H.prepCd] <= 0);
      bar('isca', 1 - w[H.baitCd] / info.baitCooldown, wait(w[H.baitCd], 'Isca', 'pronta'), 'cheia', w[H.baitCd] <= 0);
      if (!w[H.over]) write('tempo', formatTime(w[H.time]));
      write('abates', formatNumber(w[H.kills]));
      write('maior', formatNumber(w[H.best]));
      write('vivos', formatNumber(w[H.nz]));
      $('ferido').style.opacity = calm ? (w[H.hurt] > 0 ? 0.35 : 0) : Math.min(1, w[H.hurt] / 0.25) * 0.8;
      $('dica').hidden = w[H.time] > 25;
      items(sim);
      chain(w, t);
    },

    /// Monta as três cartas da subida de nível.
    cards(sim, pick) {
      const left = sim.w[H.rerolls];
      $('subir-titulo').textContent = `Nível ${sim.w[H.level]}`;
      $('cartas').replaceChildren(...sim.cards().map((c, i) => {
        const b = document.createElement('button');
        b.className = 'carta';
        b.dataset.nav = '';
        const kind = CARD_KINDS[c.type] ?? `Nível ${c.level}`;
        const level = c.type === CARD.heal ? '' : fuseBar(c.level, MAX_LEVEL);
        b.innerHTML = `<span class="topo"><span>${c.slot}</span><span>tecla ${i + 1}</span></span><strong>${c.name}</strong><span class="tipo">${kind}${level}</span><span>${c.about}</span>`;
        b.onclick = () => pick(i);
        return b;
      }));
      $('rerrolar').textContent = left ? `Trocar as cartas (T), ${left === 1 ? 'resta 1 vez' : `restam ${left} vezes`}` : 'Sem trocas de carta';
      $('rerrolar').setAttribute('aria-disabled', left ? 'false' : 'true');
    },
  };
}
