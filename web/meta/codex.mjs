// A enciclopédia: o que existe no jogo e o que fazer com cada coisa. Cada verbete aparece inteiro depois de
// encontrado numa partida (discover.mjs); antes, só a pista. `art` diz o que desenhar: o ícone de um
// item (`item`) ou um retrato (render/portraits.mjs).

import { EVOLVED, FAMILIES, ITEMS } from './data.mjs';

const zombie = (kind, more) => ({ kind, ...more });
const state = name => zombie('walker', { state: name });
const BLAST = { blast: true };

export const CODEX = [
  { id: 'reactions', name: 'Reações', about: 'Dois estados no mesmo zumbi reagem. É daqui que saem as cadeias.', entries: [
    { id: 'deflagration', name: 'Deflagração', hint: 'Óleo e fogo, ou óleo e explosão', art: [state('oil'), BLAST],
      text: 'O encharcado explode e acende os encharcados perto dele. É a base das cadeias grandes.' },
    { id: 'shortCircuit', name: 'Curto-circuito', hint: 'Óleo e choque', art: [state('oil'), state('shock')],
      text: 'O choque corre por todos os encharcados encostados, fere e atordoa por 2 s.' },
    { id: 'tar', name: 'Piche', hint: 'Óleo e gelo', art: [state('oil'), state('ice')],
      text: 'Metade da velocidade por 8 s, e continua valendo como óleo. Dá tempo de juntar mais gente.' },
    { id: 'shatter', name: 'Estilhaço', hint: 'Gelo e explosão', art: [state('ice'), BLAST],
      text: 'O congelado quebra e fere quem está em volta. Se os vizinhos também estão congelados, quebram junto.' },
    { id: 'superconductor', name: 'Supercondutor', hint: 'Gelo e choque', art: [state('ice'), state('shock')],
      text: 'Dano triplo de choque, e o congelado estilhaça.' },
    { id: 'plasma', name: 'Plasma', hint: 'Fogo e choque', art: [state('fire'), state('shock')],
      text: 'Um pulso que põe fogo nos vizinhos. Quem ele acendeu não faz outro plasma.' },
    { id: 'vapor', name: 'Vapor', hint: 'Fogo e gelo', art: [state('fire'), state('ice')],
      text: 'Um anula o outro e sobe uma nuvem: quem está nela perde você de vista por 3 s. Serve para fugir.' },
  ] },
  { id: 'states', name: 'Estados', about: 'Cada zumbi tem um estado por vez. A cor do corpo e o que há em volta dele dizem qual é.', entries: [
    { id: 'oil', name: 'Óleo', hint: 'Galão, Rastro, Aspersor ou Bola de piche', art: [state('oil')], text: 'Dura 12 s e não faz nada sozinho. É o combustível: espera fogo, explosão ou choque.' },
    { id: 'fire', name: 'Fogo', hint: 'Lança-chamas, Coquetéis, Brasas ou Muralha', art: [state('fire')], text: 'Queima por 4 s e passa para quem encosta. Em você também fere, o dobro do contato normal.' },
    { id: 'ice', name: 'Gelo', hint: 'Granada, Pulso, Lança ou Aura', art: [state('ice')], text: 'Parado por 3 s, e não fere. Pronto para quebrar.' },
    { id: 'shock', name: 'Choque', hint: 'Rifle Tesla, Bobina, Nuvem ou Cerca', art: [state('shock')], text: 'Fere, corta a velocidade pela metade e salta para um vizinho.' },
  ] },
  { id: 'weapons', name: 'Armas', about: 'O personagem começa com duas, e você mira a principal. As outras vêm por carta e miram sozinhas, até seis.', entries: Object.entries(ITEMS).filter(([, it]) => it.family).map(([id, it]) => (
    { id: `item-${id}`, name: it.name, hint: FAMILIES[it.family].name, art: [{ item: id }], text: `${it.about}. Nível 3: ${it.at3}. Nível 5: ${it.at5}.` })) },
  { id: 'evolutions', name: 'Evoluções', about: 'Arma no nível 5, com a passiva certa: o próximo baú a transforma.', entries: Object.entries(EVOLVED).map(([id, e]) => (
    { id: `evo-${id}`, name: e.name, hint: `${ITEMS[id].name} e ${ITEMS[e.passive].name}`, art: [{ item: id, evolved: true }], text: `${e.about}.` })) },
  { id: 'passives', name: 'Passivas', about: 'Melhoram tudo o que você carrega, até seis. Várias fazem uma arma evoluir.', entries: Object.entries(ITEMS).filter(([, it]) => it.slot === 'passive').map(([id, it]) => {
    const arms = Object.keys(EVOLVED).filter(a => EVOLVED[a].passive === id).map(a => ITEMS[a].name);
    return { id: `item-${id}`, name: it.name, hint: arms.length ? `Evolui ${arms.join(' e ')}` : 'Passiva', art: [{ item: id }], text: `${it.about}.` };
  }) },
  { id: 'enemies', name: 'Inimigos', about: 'Quem chega e o que cada um pede de você.', entries: [
    { id: 'walker', name: 'Andarilho', hint: 'Desde o começo', art: [zombie('walker')], text: 'Anda reto até você. É o combustível.' },
    { id: 'runner', name: 'Corredor', hint: 'Desde o começo', art: [zombie('runner')], text: 'Rápido, em zigue-zague, com pouca vida. Fugir não basta.' },
    { id: 'bloated', name: 'Inflado', hint: 'A partir dos 2:00', art: [zombie('bloated')], text: 'Explode ao morrer. Ótimo dentro da horda, perigoso perto de você.' },
    { id: 'spitter', name: 'Cuspidor', hint: 'A partir dos 3:00', art: [zombie('spitter')], text: 'Para longe e cospe. Vá até ele.' },
    { id: 'fat', name: 'Gordo', hint: 'A partir dos 4:00', art: [zombie('fat')], text: 'Lento, com muita vida. A gosma que ele deixa atrasa você.' },
    { id: 'howler', name: 'Uivador', hint: 'A partir dos 6:00', art: [zombie('howler')], text: 'Acelera os zumbis em volta. Alvo prioritário.' },
    { id: 'armored', name: 'Blindado', hint: 'A partir dos 7:00', art: [zombie('armored')], text: 'Quase ignora explosão. Fogo, gelo e choque funcionam normalmente.' },
    { id: 'cleaner', name: 'Faxineiro', hint: 'A partir dos 8:00', art: [zombie('cleaner')], text: 'Limpa o estado de quem está em volta. Tire-o de perto antes de preparar a horda.' },
    { id: 'digger', name: 'Escavador', hint: 'A partir dos 9:00', art: [zombie('digger')], text: 'Some no chão e surge perto de você. Não fique parado.' },
    { id: 'nest', name: 'Ninho', hint: 'A partir dos 10:00', art: [zombie('nest')], text: 'Não anda, mas solta andarilhos até ser destruído. Atravesse a horda e acabe com ele.' },
  ] },
  { id: 'elites', name: 'Elites', about: 'Um zumbi comum bem maior, a cada 90 s. O anel em volta mostra o tipo. Todos soltam um baú.', entries: [
    { id: 'elite1', name: 'Veloz', hint: 'Elite', art: [zombie('walker', { elite: 1 })], text: '60% mais rápido. Congele ou deixe a horda no caminho dele.' },
    { id: 'elite2', name: 'Regenerador', hint: 'Elite', art: [zombie('walker', { elite: 2 })], text: 'Recupera vida o tempo todo. Bata forte de uma vez, não aos poucos.' },
    { id: 'elite3', name: 'Explosivo', hint: 'Elite', art: [zombie('walker', { elite: 3 })], text: 'Estoura numa área enorme ao morrer. Mate de longe, no meio da horda.' },
    { id: 'elite4', name: 'Isolante', hint: 'Elite', art: [zombie('walker', { elite: 4 })], text: 'Nenhum estado pega nele. Só explosão resolve.' },
    { id: 'elite5', name: 'Escoltado', hint: 'Elite', art: [zombie('walker', { elite: 5 })], text: 'Anda com uma escolta em volta. Encharque a escolta: ela é a bomba.' },
  ] },
  { id: 'bosses', name: 'Chefes', about: 'Três por partida, em hora marcada.', entries: [
    { id: 'acougueiro', name: 'Açougueiro', hint: 'Aos 5:00', art: [zombie('butcher')], text: 'Avisa e investe em linha reta. Saia da frente e deixe-o atropelar a horda.' },
    { id: 'colmeia', name: 'Colmeia', hint: 'Aos 10:00', art: [zombie('hive')], text: 'Lenta, solta ninhos. Ao morrer, vira três menores.' },
    { id: 'colosso', name: 'Colosso', hint: 'Aos 15:00', art: [zombie('colossus')], text: 'Três placas de armadura. Tiro não as quebra: cada uma cai com uma cadeia de 60 ou mais perto dele.' },
  ] },
];

export const ENTRIES = CODEX.flatMap(group => group.entries);
export const ENTRY_IDS = ENTRIES.map(e => e.id);
