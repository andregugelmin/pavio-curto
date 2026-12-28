// O painel da partida e as cartas, em HTML por cima do desenho. Só lê a simulação.
import { LOW, SOURCES } from './danger.mjs';
import { H, BOSS, BOSSES, CARD, CARRY, ELITES, EVOLUTIONS, HEAL_CARD, HIVELING, ITEMS, ITEM_IDS, KIND, OVER } from './sim.mjs';
import { fuseBar, iconArt } from './meta/art.mjs';
import { keyName } from './meta/controls.mjs';
import { FAMILIES, ITEMS as MENU_ITEMS } from './meta/data.mjs';
import { formatNumber, formatTime } from './meta/rules.mjs';
import { TIERS } from './audio/audio.mjs';
import { PRIZE_TIME } from './feel.mjs';

const $ = id => document.getElementById(id);
const GREED = ITEM_IDS.indexOf('greed');
/// Nome do item agora: o da evolução, se ele já evoluiu.
const nameOf = (sim, i) => (sim.evolved(i) ? EVOLUTIONS[i].name : ITEMS[i].name);
/// O que falta para a arma evoluir: { evo, level, passive, ready }, ou null se ela não evolui ou já evoluiu. `level` e
/// `passive`: já cumpridos. Pronta, a evolução vem no próximo baú.
function recipe(sim, i, at = sim.level(i)) {
  const evo = EVOLUTIONS[i];
  if (!evo || sim.evolved(i)) return null;
  const level = at >= MAX_LEVEL, passive = sim.level(evo.passive) > 0;
  return { evo, level, passive, ready: level && passive };
}
/// As armas que o jogador tem e que esta passiva faz evoluir.
const helps = (sim, i) => Object.entries(EVOLUTIONS).filter(([arm, e]) => e.passive === i && sim.level(+arm) > 0 && !sim.evolved(+arm)).map(([arm]) => +arm);
const isPassive = i => ITEMS[i].slot === 'passiva';
const familyOf = i => FAMILIES[MENU_ITEMS[ITEM_IDS[i]]?.family];
/// Primeiro o que está na mão, depois na ordem da tabela, que não muda durante a partida.
const carried = (sim, passive) => ITEMS.map((_, i) => i).filter(i => sim.level(i) > 0 && isPassive(i) === passive)
  .sort((a, b) => (b === sim.fireItem) - (a === sim.fireItem) || (b === sim.prepItem) - (a === sim.prepItem) || a - b);
/// Ícone do item pela posição em ITEMS; fora da lista é a cura.
const art = (i, evolved) => iconArt(ITEM_IDS[i] ?? 'heal', { evolved });
/// A receita desenhada: [passiva] + nível 5 → [evolução]. O que já está cumprido aparece aceso.
function recipeLine(sim, i, at) {
  const r = recipe(sim, i, at);
  if (!r) return '';
  const passive = ITEMS[r.evo.passive].name;
  const text = r.ready ? `Pronta: vira ${r.evo.name} no próximo baú` : `Com ${passive} e no nível ${MAX_LEVEL}, vira ${r.evo.name}`;
  return `<span class="receita${r.ready ? ' ja' : ''}"><span class="conta" aria-hidden="true"><i class="${r.passive ? 'tem' : ''}">${art(r.evo.passive)}</i>+<i class="nivel ${r.level ? 'tem' : ''}">${MAX_LEVEL}</i>→<i class="tem">${art(i, true)}</i></span><span>${text}</span></span>`;
}
/// Numa passiva: que armas ela leva a evoluir, primeiro as que o jogador tem.
function passiveLine(sim, i) {
  const mine = helps(sim, i), arms = mine.length ? mine : Object.entries(EVOLUTIONS).filter(([, e]) => e.passive === i).map(([arm]) => +arm);
  if (!arms.length) return '';
  const names = arms.map(a => mine.length ? `${ITEMS[a].name} em ${EVOLUTIONS[a].name}` : ITEMS[a].name).join(' e ');
  return `<span class="receita${mine.length ? ' sua' : ''}"><span class="conta" aria-hidden="true">${arms.map(a => `<i class="${mine.length ? 'tem' : ''}">${art(a, mine.length > 0)}</i>`).join('')}</span><span>${mine.length ? `Evolui ${names}` : `Faz evoluir: ${names}`}</span></span>`;
}
const FEMININE = new Set(['cryo', 'charge']);
const comma = n => String(n).replace('.', ',');
const MAX_LEVEL = 5;
// do branco ao fogo: a cadeia esquenta a cada faixa do multiplicador
const BOSS_NOTICE = 5;
const BOSS_NAMES = { [KIND.butcher]: 'Açougueiro', [KIND.hive]: 'Colmeia', [HIVELING]: 'Colmeia dividida', [KIND.colossus]: 'Colosso' };
const TIER_COLORS = { 1: '#eef0e8', 1.5: '#ffe08a', 2: '#ffc04d', 3: '#ff9a1f', 4: '#ff6a2b', 5: '#ff3d3d' };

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

/// `keys()`: os comandos em vigor, { up: 'KeyW', ... }.
export function createHud(keys) {
  // a cadeia some do cabeçalho quando fecha; o painel segura o último valor para ele apagar devagar
  let shown, itemsKey;

  function chain(sim, t, calm, prize) {
    const { w } = sim;
    const n = w[H.chain];
    if (n > 0) {
      if (n !== shown.n) shown.bump = t;
      // faixa nova: o número salta mais e assenta no tamanho dela
      if (w[H.mult] > shown.mult) shown.rise = t;
      Object.assign(shown, { n, mult: w[H.mult], t });
    }
    const el = $('cadeia'), won = n === 0 && prize ? prize : null;
    const left = won ? (PRIZE_TIME - won.age) / 0.5 : 1 - (t - shown.t) / 0.8;
    // um ou dois abates soltos não são uma cadeia
    el.hidden = left <= 0 || (!won && shown.n < 3);
    if (el.hidden) { shown.mult = 1; return; }
    const kills = won?.kills ?? shown.n, mult = won?.mult ?? shown.mult;
    const pop = calm ? 1 : 1 + 0.12 * Math.max(0, 1 - (t - shown.bump) / 0.12) + 0.45 * Math.max(0, 1 - (t - shown.rise) / 0.3) ** 2;
    const [number, label, track] = el.children;
    el.style.opacity = Math.min(1, left);
    el.style.color = TIER_COLORS[mult] ?? TIER_COLORS[5];
    number.style.fontSize = `${46 + 18 * mult}px`;
    number.style.transform = `scale(${pop.toFixed(3)})`;
    number.textContent = formatNumber(kills);
    // a Ganância encurta as faixas
    const at = TIERS.findLastIndex(x => mult >= x.mult), next = TIERS[at + 1], ease = 1 - sim.stat(GREED, sim.level(GREED), 0);
    const goal = next && Math.ceil(next.from * ease - 1e-3), from = TIERS[at].from * ease;
    label.className = won ? 'premio' : '';
    label.textContent = won ? `+${formatNumber(won.xp)} XP de prêmio`
      : !next ? `XP ×${comma(mult)}, no máximo` : `${mult > 1 ? `XP ×${comma(mult)}, f` : 'F'}altam ${formatNumber(Math.max(1, goal - kills))} para ×${comma(next.mult)}`;
    track.hidden = !!won || !next;
    if (next) track.firstElementChild.style.width = `${Math.min(100, (kills - from) / (goal - from) * 100).toFixed(1)}%`;
  }

  /// Os 6 espaços de arma e os 6 de passiva, com os vazios à vista. A arma pronta para evoluir pulsa.
  function items(sim) {
    const key = ITEMS.map((_, i) => sim.level(i) + (sim.evolved(i) ? '!' : '')).join() + sim.fireItem + sim.prepItem;
    if (key === itemsKey) return;
    itemsKey = key;
    for (const [id, passive, max] of [['armas', false, CARRY.weapons], ['passivas', true, CARRY.passives]]) {
      const have = carried(sim, passive);
      $(id).innerHTML = Array.from({ length: Math.max(max, have.length) }, (_, n) => {
        const i = have[n];
        if (i === undefined) return `<li class="vazio" aria-label="espaço livre"></li>`;
        const level = sim.level(i), state = sim.evolved(i) ? 'evoluida' : recipe(sim, i)?.ready ? 'pronta' : level === MAX_LEVEL ? 'maximo' : '';
        return `<li class="${state}" aria-label="${nameOf(sim, i)}, ${state === 'evoluida' ? 'evoluída' : `nível ${level} de ${MAX_LEVEL}`}">${art(i, sim.evolved(i))}${fuseBar(level, MAX_LEVEL)}</li>`;
      }).join('');
    }
    const hand = sim.prepItem;
    $('prep').querySelector('b').innerHTML = hand < 0 ? '' : art(hand, sim.evolved(hand));
  }

  // cada chefe vivo tem uma barra; as partes da Colmeia dividem uma só
  function bosses(sim) {
    const { w, info } = sim, s = sim.sections.bosses, rows = new Map();
    for (let i = 0; i < w[s.count] && w[H.over] === OVER.playing; i++) {
      const o = s.base + i * s.stride, kind = w[o + BOSS.kind];
      const row = rows.get(kind) ?? { hp: 0, max: 0, plates: 0, n: 0 };
      row.n++; row.hp += w[o + BOSS.hp]; row.max += w[o + BOSS.hpMax]; row.plates = w[o + BOSS.plates];
      rows.set(kind, row);
    }
    const parts = rows.get(HIVELING);
    // quem já morreu saiu da lista, mas ainda conta na barra
    shown.parts = parts ? Math.max(shown.parts, parts.n) : 0;
    if (parts) parts.max *= shown.parts / parts.n;
    const el = $('chefes'), key = [...rows.keys()].join();
    if (shown.bosses !== key) {
      shown.bosses = key;
      el.innerHTML = [...rows.keys()].map(k => `<div><b>${BOSS_NAMES[k]}</b><span></span><i><b></b></i></div>`).join('');
    }
    [...rows].forEach(([kind, r], i) => {
      const [, note, track] = el.children[i].children, armor = kind === KIND.colossus && r.plates > 0;
      const chain = Math.min(w[H.chain], info.colossusChain);
      const text = armor ? `${r.plates} ${r.plates === 1 ? 'placa' : 'placas'}. Cadeia perto dele: ${chain} de ${info.colossusChain}` : kind === HIVELING ? `${r.n} de ${shown.parts} partes` : '';
      if (note.textContent !== text) note.textContent = text;
      track.classList.toggle('placas', armor);
      track.firstElementChild.style.width = `${(armor ? chain / info.colossusChain : r.hp / r.max) * 100}%`;
    });
  }

  // o mouse desenhado com o botão aceso: quem está jogando reconhece sem ler
  const keyArt = (command, code = keys()[command]) => code === 'Mouse0' || code === 'Mouse2'
    ? `<svg viewBox="0 0 40 52" aria-label="${keyName(code)}"><path fill="var(--fire)" d="${code === 'Mouse0' ? 'M19 3A16 16 0 0 0 4 19v4h15z' : 'M21 3a16 16 0 0 1 15 16v4H21z'}"/><rect x="3" y="2" width="34" height="48" rx="17"/><path d="M3 24h34M20 2v22"/></svg>`
    : command === 'aim' ? `<svg viewBox="-16 -8 72 68" aria-label="Mire com o mouse"><path fill="var(--fire)" d="M20 -8l7 7H13zM20 60l7-7H13zM-16 26l9-7v14zM56 26l-9-7v14z"/><rect x="3" y="2" width="34" height="48" rx="17"/><path d="M20 10v9"/></svg>`
    : command === 'move' ? ['up', 'left', 'down', 'right'].map(c => `<kbd>${keyName(keys()[c])}</kbd>`).join('') : `<kbd>${keyName(code)}</kbd>`;

  function guide(view, py) {
    const el = $('guia');
    el.hidden = !view;
    if (!view) return;
    const [note, line, track] = el.children, text = view.text;
    if (shown.guide !== view.id + text) {
      shown.guide = view.id + text;
      $('guia-tecla').innerHTML = view.keys ? keyArt(view.keys) : '';
      line.lastElementChild.textContent = text;
      el.classList.toggle('agora', view.id === 'shoot' || view.id === 'burn');
      // o texto fica do lado oposto ao alvo, para não cobrir a horda
      el.classList.toggle('alto', !!view.target && view.target.y > py);
    }
    el.classList.toggle('recusa', view.refused);
    note.hidden = !view.note && !view.refused;
    note.textContent = view.refused ? 'Ainda não' : view.note;
    track.hidden = view.part === null;
    if (view.part !== null) track.firstElementChild.style.width = `${(view.part * 100).toFixed(0)}%`;
  }

  /// O aviso de dano: dentes em volta do jogador, o nome do que fere, a borda da tela e a queda na barra.
  function hurt(d, calm) {
    const { style } = $('dano'), hurting = d.source && d.source !== 'goo', force = hurting ? Math.max(0.35, d.pain) : 0;
    $('dano').hidden = !d.source && !d.low;
    if (shown.source !== d.source) {
      shown.source = d.source;
      $('dano').lastElementChild.textContent = SOURCES[d.source] ?? '';
      $('dano').className = $('ferido').className = d.source ?? '';
    }
    style.setProperty('--dor', force.toFixed(2)); $('ferido').style.setProperty('--dor', force.toFixed(2));
    for (const el of [$('dano'), $('ferido'), $('fraco'), $('vida')]) el.classList.toggle('calmo', !!calm);
    $('ferido').style.opacity = hurting ? (d.source === 'groundFire' ? Math.max(0.45, d.pain) : Math.max(0.12, d.pain)) * (calm ? 0.6 : 1) : 0;
    $('fraco').classList.toggle('ligado', d.low);
    $('vida').classList.toggle('caindo', d.falling);
    const pc = v => `${(Math.max(0, Math.min(1, v)) * 100).toFixed(1)}%`;
    for (const el of [$('vida').children[1], $('dano-vida').firstElementChild]) { el.style.left = pc(d.hp); el.style.width = pc(d.lag - d.hp); }
    $('dano-vida').lastElementChild.style.width = pc(d.hp); $('dano-vida').classList.toggle('baixa', d.low);
  }
  $('dano').firstElementChild.innerHTML = Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30})" d="M-13 -96L13 -96L0 -66z"/>`).join('');

  return {
    reset() { shown = { parts: 0, bosses: null, n: 0, mult: 1, t: -9, bump: -9, rise: -9, source: undefined }; itemsKey = ''; },

    /// `t` em segundos, do relógio da página. `prize` vem de feel.mjs; `tip`, de guide.mjs; `danger`, de danger.mjs.
    update(sim, t, { calm, prize, tip, danger }) {
      const { w, info } = sim;
      bar('xp', w[H.xpCur] / w[H.xpNeed], `Nível ${w[H.level]}`);
      const hp = w[H.hp] / w[H.hpMax];
      bar('vida', hp, `Vida ${Math.ceil(w[H.hp])} de ${Math.round(w[H.hpMax])}`, 'baixa', hp < LOW);
      const wait = (cd, name, ready) => cd > 0 ? `${name} em ${comma(cd.toFixed(1))} s` : `${name} ${ready}`;
      const hand = sim.prepItem, prep = hand < 0 ? 'Preparador' : nameOf(sim, hand);
      bar('prep', 1 - w[H.prepCd] / w[H.prepMax], wait(w[H.prepCd], prep, FEMININE.has(ITEM_IDS[hand]) ? 'pronta' : 'pronto'), 'cheia', w[H.prepCd] <= 0);
      bar('isca', 1 - w[H.baitCd] / info.baitCooldown, wait(w[H.baitCd], 'Isca', 'pronta'), 'cheia', w[H.baitCd] <= 0);
      write('tempo', formatTime(w[H.time]));
      write('abates', formatNumber(w[H.kills]));
      write('maior', formatNumber(w[H.best]));
      write('vivos', formatNumber(w[H.nz]));
      hurt(danger, calm);
      items(sim);
      bosses(sim);
      $('semfim').hidden = !w[H.endless];
      const left = (w[H.bossCalls] + 1) * info.bossEvery - w[H.time], boss = left > 0 && left <= BOSS_NOTICE && w[H.spawnOn];
      const coming = (boss || w[H.eliteMod] > 0) && !w[H.over];
      $('aviso').hidden = !coming;
      if (coming) write('aviso', boss ? `${BOSSES[w[H.bossCalls] % BOSSES.length].name} em ${Math.ceil(left)}` : `Elite chegando: ${ELITES[w[H.eliteMod]]}`);
      chain(sim, t, calm, prize);
      guide(tip, w[H.py]);
    },

    /// Monta as três cartas da subida de nível.
    cards(sim, pick) {
      const left = sim.w[H.rerolls], arms = carried(sim, false).length, passives = carried(sim, true).length;
      $('subir-titulo').textContent = `Nível ${sim.w[H.level]}`;
      $('subir-nota').textContent = arms <= 2 && !passives ? (sim.auto ? 'O resto do arsenal vem daqui, e mira sozinho.' : 'Você começa com o seu ataque. O resto vem daqui e dispara sozinho.')
        : `Armas: ${arms} de ${CARRY.weapons}. Passivas: ${passives} de ${CARRY.passives}.`;
      $('cartas').replaceChildren(...sim.cards().map((c, i) => {
        const b = document.createElement('button'), heal = c.type === CARD.heal, passive = !heal && isPassive(c.item), fresh = c.type === CARD.fresh;
        const family = heal || passive ? null : familyOf(c.item);
        b.className = `carta ${heal ? 'cura' : passive ? 'passiva' : 'arma'}${fresh ? ' nova' : ''}`;
        if (family) b.style.setProperty('--cor', family.color);
        b.style.setProperty('--i', i);
        b.dataset.nav = '';
        const held = !heal && (c.item === sim.fireItem || c.item === sim.prepItem);
        const what = heal ? 'Cura' : passive ? 'Passiva' : family?.name ?? 'Arma';
        const kind = heal ? '' : fresh ? (passive ? 'Passiva nova' : 'Arma nova') : `Nível ${c.level - 1} para ${c.level}`;
        b.innerHTML = `<span class="topo"><span>${what}</span><kbd aria-label="tecla ${i + 1}">${i + 1}</kbd></span><span class="quadro">${heal ? iconArt('heal') : art(c.item, sim.evolved(c.item))}${fresh ? '<em>Nova</em>' : ''}</span>`
          + `<strong>${heal ? c.name : nameOf(sim, c.item)}</strong>${heal ? '' : `<span class="tipo">${kind}${fuseBar(c.level, MAX_LEVEL)}</span>`}<span>${c.about}</span>`
          + (fresh && !passive ? '<span class="sozinha">Dispara sozinha</span>' : held ? `<span class="sozinha">${!sim.auto ? 'Na sua mão' : c.item === sim.fireItem ? 'Você mira' : 'Cai sozinho na horda'}</span>` : '')
          + (heal ? '' : passive ? passiveLine(sim, c.item) : recipeLine(sim, c.item, c.level));
        b.onclick = () => pick(i);
        return b;
      }));
      $('rerrolar').textContent = left ? `Trocar as cartas (T), ${left === 1 ? 'resta 1 vez' : `restam ${left} vezes`}` : 'Sem trocas de carta';
      $('rerrolar').setAttribute('aria-disabled', left ? 'false' : 'true');
    },

    /// Tudo o que o jogador carrega, para a pausa, com o que falta para cada evolução.
    loadout(sim) {
      const row = i => {
        const level = sim.level(i), r = recipe(sim, i), family = familyOf(i), held = i === sim.fireItem || i === sim.prepItem;
        const need = r && `<ul class="falta"><li class="${r.level ? 'tem' : ''}">Nível ${MAX_LEVEL}</li><li class="${r.passive ? 'tem' : ''}">${art(r.evo.passive)}${ITEMS[r.evo.passive].name}</li><li class="${r.ready ? 'ja' : ''}">Baú</li><li class="vira">${art(i, true)}${r.evo.name}</li></ul>`;
        const forArms = isPassive(i) ? helps(sim, i) : [];
        return `<li${family ? ` style="--cor:${family.color}"` : ''}>${art(i, sim.evolved(i))}<strong>${nameOf(sim, i)}</strong><span class="tipo"><span>${isPassive(i) ? '' : `${family?.name ?? ''}${held ? ', na mão' : ''}`}</span>${fuseBar(level, MAX_LEVEL)}</span>`
          + `<p>${ITEMS[i].about(k => sim.stat(i, level, k))}${sim.evolved(i) ? `. <b>${EVOLUTIONS[i].about}</b>` : ''}</p>${need || ''}${forArms.length ? `<p class="serve">Para evoluir: ${forArms.map(a => ITEMS[a].name).join(', ')}</p>` : ''}</li>`;
      };
      const block = (title, passive, max) => {
        const have = carried(sim, passive), free = max - have.length;
        return `<section><h2>${title} <small>${have.length} de ${max}</small></h2><ul>${have.map(row).join('')}${free > 0 ? `<li class="vazio">${free === 1 ? '1 espaço livre' : `${free} espaços livres`}</li>` : ''}</ul></section>`;
      };
      $('pausa-itens').innerHTML = block('Armas', false, CARRY.weapons) + block('Passivas', true, CARRY.passives);
    },
  };
}
