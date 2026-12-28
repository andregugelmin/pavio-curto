// Baixa a qualidade do desenho quando a placa não dá conta e a devolve quando sobra tempo. Só lógica, sem página.
// Olha a placa, e não o processador: ali o peso é quase todo da simulação, que a qualidade não muda, e o jogo
// ficaria mais feio sem ficar mais rápido. Navegador que não mede a placa fica com a escolha do jogador.
// A escolha das opções é o teto: daqui nunca sai nada melhor que ela.

/// Do mais bonito ao mais leve. `leve` é a baixa sem trocar as folhas de arte, que custaria um engasgo no meio da partida.
export const LADDER = ['alta', 'media', 'leve'];
/// Quadro caro demais para 60 por segundo, com folga para o navegador; e quadro com sobra de verdade, em ms.
const HEAVY = 14.5, LIGHT = 8;
/// Janela em que se decide baixar, e quanto dela precisa ser cara.
const WINDOW = 1.5, SHARE = 0.25;
/// Segundos leves antes de subir de novo. Dobra a cada queda, para a qualidade não ficar indo e voltando.
const CALM = 12, MAX_CALM = 120;

/// `apply(nome, caiu)` recebe a qualidade nova.
export function createQualityKeeper(apply) {
  let top = 0, at = 0, time = 0, heavy = 0, calm = 0, wait = CALM, on = true;
  const clear = () => { time = heavy = calm = 0; };
  const move = (to, fell) => { at = to; clear(); apply(LADDER[at], fell); };
  return {
    /// Depois de mudar as opções. Com `auto` desligado, ou escolhida a baixa, vale só o que o jogador pediu.
    set(quality, auto) {
      const i = LADDER.indexOf(quality), was = `${top} ${on}`;
      on = auto && i >= 0; top = Math.max(0, i);
      if (!on) { at = top; clear(); apply(quality, false); return; }
      if (was !== `${top} ${on}`) { wait = CALM; move(top, false); }
    },
    /// Um quadro de partida. `passed`: segundos desde o anterior. `cost`: ms da placa, 0 se não dá para medir.
    /// Não se olha o intervalo entre quadros: tela de 30 Hz ou aba escondida parecem lentas sem que baixar ajude.
    frame(passed, cost) {
      if (!on || passed > 0.5) return;
      time += passed;
      if (cost > HEAVY) heavy += passed;
      calm = cost < LIGHT ? calm + passed : 0;
      if (time >= WINDOW) {
        const share = heavy / time;
        time = heavy = 0;
        if (share > SHARE && at < LADDER.length - 1) { wait = Math.min(MAX_CALM, wait * 2); move(at + 1, true); return; }
      }
      if (calm > wait && at > top) move(at - 1, false);
    },
    /// Partida nova: começa do que o jogador escolheu.
    reset() { wait = CALM; if (on && at !== top) move(top, false); else clear(); },
    get now() { return LADDER[at]; },
  };
}
