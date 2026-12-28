// Dicas de primeira vez, depois da partida guiada: a primeira arma de fogo, gelo e choque, o primeiro elite,
// o primeiro baú e cada chefe. Uma por vez, no mesmo formato da guia; some quando o jogador faz a ação.
// Só lógica, sem página: game.mjs mostra o que `view` diz.
import { H, BOSS, EVENT, EVOLUTIONS, ITEMS, ITEM_IDS, KIND, PICK, STEP } from './sim.mjs';

const at = id => ITEM_IDS.indexOf(id);
const own = (sim, ...ids) => ids.some(id => sim.level(at(id)) > 0);

/// O que mostrar ao lado do texto: a tecla, ou só a mira quando o ataque sai sozinho.
const key = (sim, command) => (!sim.auto ? command : command === 'fire' ? 'aim' : null);
/// Na mão, a tecla faz sentido; vinda por carta, a mesma arma dispara sozinha.
const held = (sim, id) => sim.fireItem === at(id) || sim.prepItem === at(id);
const alone = sim => ITEMS.findIndex((it, i) => it.slot !== 'passiva' && sim.level(i) > 0 && i !== sim.fireItem && i !== sim.prepItem);
/// Arma no nível 5, com a passiva certa, à espera de um baú.
const ripe = sim => Object.keys(EVOLUTIONS).map(Number).find(i => sim.level(i) >= 5 && sim.level(EVOLUTIONS[i].passive) > 0 && !sim.evolved(i));

/// Na ordem de importância. `when`: já é a hora. `view`: o texto para o que está na mão. `done`: evento que mostra
/// que o jogador fez, e quantas vezes. `time`: some sozinha depois de tantos segundos e conta como vista.
const TIPS = [
  { id: 'chest', time: 15, when: (sim, s) => s.chest !== null, target: s => s.chest,
    view: () => ({ note: 'Baú', text: 'Pegue: ele sorteia itens para você' }), done: [EVENT.loot, 1] },
  { id: 'butcher', time: 12, when: (sim, s) => s.boss === KIND.butcher, done: [EVENT.charge, 3],
    view: () => ({ note: 'Açougueiro', text: 'Ele avisa e corre reto: saia da faixa vermelha' }) },
  { id: 'hive', time: 10, when: (sim, s) => s.boss === KIND.hive, done: [EVENT.split, 1],
    view: () => ({ note: 'Colmeia', text: 'Ataque sem parar: ela solta ninhos' }) },
  { id: 'colossus', time: 16, when: (sim, s) => s.boss === KIND.colossus, done: [EVENT.plate, 1],
    view: sim => ({ note: 'Colosso: tiro não quebra placa', text: `Faça uma cadeia de ${sim.info.colossusChain} dentro do círculo` }) },
  { id: 'evolve', time: 12, when: sim => ripe(sim) !== undefined, done: [EVENT.evolve, 1],
    view: sim => ({ note: `${ITEMS[ripe(sim)]?.name ?? 'Arma'} pronta`, text: 'Abra um baú: ela evolui' }) },
  { id: 'elite', time: 9, when: (sim, s) => s.elite,
    view: () => ({ note: 'Elite', text: 'É forte, e solta um baú quando cai' }), done: [EVENT.eliteDeath, 1] },
  { id: 'arsenal', time: 9, when: sim => alone(sim) >= 0, done: [EVENT.levelUp, 4],
    view: sim => ({ note: ITEMS[alone(sim)]?.name ?? 'Arma nova', text: 'Dispara sozinha. Mire só o seu ataque' }) },
  { id: 'fire', time: 10, when: sim => own(sim, 'flame', 'cocktail', 'embers', 'firewall'), done: [EVENT.ignite, 15],
    view: sim => ({ note: 'Fogo', ...(held(sim, 'flame') ? { keys: key(sim, 'fire'), text: 'Queime onde há gente junta: ele se espalha' }
      : { text: 'Fogo em cima de óleo começa uma cadeia' }) }) },
  { id: 'ice', time: 10, when: sim => own(sim, 'cryo', 'pulse', 'lance', 'aura'), done: [EVENT.shatter, 5],
    view: sim => {
      const how = own(sim, 'tesla') ? 'dê choque' : own(sim, 'flame') ? null : 'exploda';
      const text = how ? `Congele a horda e ${how}: ela quebra` : 'Congelado não anda nem fere: use para fugir';
      return held(sim, 'cryo') ? { note: 'Gelo', keys: key(sim, 'prep'), text: sim.auto && how ? `Ela congela onde cai: ${how} ali` : text } : { note: 'Gelo', text: how ? `Congelado e parado: ${how}, que ele quebra` : text };
    } },
  { id: 'shock', time: 10, when: sim => own(sim, 'tesla', 'coil', 'storm', 'fence'), done: [EVENT.arc, 25],
    view: sim => ({ note: 'Choque', ...(held(sim, 'tesla') ? { keys: key(sim, 'fire'), text: 'Mire em fila: o raio atravessa e salta' }
      : { text: 'Choque em óleo corre pela poça e atordoa todos' }) }) },
];

/// `learned`: ids já vistos, nas opções salvas. `learn(id)`: chamado quando mais uma foi vista.
export function createTips(learned, learn) {
  const left = TIPS.filter(t => !learned.includes(t.id)).map(t => ({ ...t, age: 0, count: 0 }));
  const signs = { chest: null, elite: false, boss: null };
  let shown = null, view = null;

  return {
    /// Depois de cada passo. `quiet`: a partida guiada está falando, e as dicas esperam.
    update(sim, quiet) {
      view = null;
      if (!left.length || sim.w[H.over]) return;
      const { w } = sim, { picks, bosses } = sim.sections;
      signs.chest = null;
      signs.boss = w[bosses.count] ? w[bosses.base + BOSS.kind] : null;
      for (let i = 0; i < w[picks.count]; i++) {
        const o = picks.base + i * picks.stride;
        if (w[o + 2] === PICK.chest) signs.chest = { x: w[o], y: w[o + 1], r: 26 };
      }
      if (sim.eventCount(EVENT.eliteWarning)) signs.elite = true;
      if (sim.eventCount(EVENT.eliteDeath)) signs.elite = false;
      for (let i = left.length - 1; i >= 0; i--) {
        const t = left[i];
        // conta mesmo sem estar na tela: quem já fez não precisa ouvir
        t.count += sim.eventCount(t.done[0]);
        const over = t.count >= t.done[1] || t.age > t.time;
        if (!over) continue;
        left.splice(i, 1);
        learn(t.id);
      }
      if (quiet) return;
      shown = left.find(t => t.when(sim, signs)) ?? null;
      if (!shown) return;
      shown.age += STEP;
      view = { id: shown.id, keys: null, part: null, refused: false, target: shown.target?.(signs) ?? null, ...shown.view(sim) };
    },
    /// No formato de `guide.view`, ou null.
    get view() { return view; },
  };
}
