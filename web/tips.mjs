// Dicas de primeira vez, depois da partida guiada: a primeira arma de fogo, gelo e choque, o primeiro elite,
// o primeiro baú e cada chefe. Uma por vez, no mesmo formato da guia; some quando o jogador faz a ação.
// Só lógica, sem página: game.mjs mostra o que `view` diz.
import { H, BOSS, EVENT, ITEM_IDS, KIND, PICK, STEP } from './sim.mjs';

const at = id => ITEM_IDS.indexOf(id);
const own = (sim, ...ids) => ids.some(id => sim.level(at(id)) > 0);

/// Na ordem de importância. `when`: já é a hora. `view`: o texto para o que está na mão. `done`: evento que mostra
/// que o jogador fez, e quantas vezes. `time`: some sozinha depois de tantos segundos e conta como vista.
const TIPS = [
  { id: 'chest', time: 15, when: (sim, s) => s.chest !== null, target: s => s.chest,
    view: () => ({ note: 'Baú', text: 'Pegue: ele melhora uma arma sua' }), done: [EVENT.chest, 1] },
  { id: 'butcher', time: 12, when: (sim, s) => s.boss === KIND.butcher, done: [EVENT.charge, 3],
    view: () => ({ note: 'Açougueiro', text: 'Ele avisa e corre reto: saia da faixa vermelha' }) },
  { id: 'hive', time: 10, when: (sim, s) => s.boss === KIND.hive, done: [EVENT.split, 1],
    view: () => ({ note: 'Colmeia', text: 'Ataque sem parar: ela solta ninhos' }) },
  { id: 'colossus', time: 16, when: (sim, s) => s.boss === KIND.colossus, done: [EVENT.plate, 1],
    view: sim => ({ note: 'Colosso', text: `Cadeia de ${sim.info.colossusChain} dentro do círculo quebra uma placa` }) },
  { id: 'elite', time: 9, when: (sim, s) => s.elite,
    view: () => ({ note: 'Elite', text: 'É forte, e solta um baú quando cai' }), done: [EVENT.eliteDeath, 1] },
  { id: 'fire', time: 10, when: sim => own(sim, 'flame', 'cocktail'), done: [EVENT.ignite, 15],
    view: sim => ({ note: 'Fogo', ...(own(sim, 'flame') ? { keys: 'fire', text: 'Queime onde há gente junta: ele se espalha' }
      : { text: 'Os Coquetéis caem sozinhos. Fogo acende óleo' }) }) },
  { id: 'ice', time: 10, when: sim => own(sim, 'cryo', 'pulse'), done: [EVENT.shatter, 5],
    view: sim => {
      const how = own(sim, 'tesla') ? 'dê choque' : own(sim, 'flame') ? null : 'exploda';
      const text = how ? `Congele a horda e ${how}: ela quebra` : 'Congelado não anda nem fere: use para fugir';
      return own(sim, 'cryo') ? { note: 'Gelo', keys: 'prep', text } : { note: 'Gelo', text: how ? `O Pulso congela à sua volta. Depois, ${how}` : text };
    } },
  { id: 'shock', time: 10, when: sim => own(sim, 'tesla', 'coil'), done: [EVENT.arc, 25],
    view: sim => ({ note: 'Choque', ...(own(sim, 'tesla') ? { keys: 'fire', text: 'Mire em fila: o raio atravessa e salta' }
      : { text: 'A Bobina atira sozinha. Choque em óleo atordoa todos' }) }) },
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
