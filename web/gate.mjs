// A trava das telas que abrem no meio da ação: cartas, baú, vitória, pausa e o resultado. Quem estava atirando não
// escolhe nada sem querer: só vale o clique ou a tecla que começou com a tela já aberta e acesa.

/// Milissegundos até a tela acender, e o máximo quando o jogador continua clicando.
const WAIT = 450, MOST = 1200;

/// `changed(shut)`: a tela apagou ou acendeu. `now` em milissegundos, no mesmo relógio de Event.timeStamp.
export function createGate({ changed = () => {}, now = () => performance.now() } = {}) {
  /// O último aperto de cada tecla ou botão do mouse: true se começou com a tela acesa.
  const presses = new Map();
  let shutAt = 0, litAt = 0, dark = false, lastKey = null;
  const lit = t => t >= litAt;
  const light = () => { if (dark) { dark = false; changed(false); } };

  const gate = {
    get shut() { return !lit(now()); },
    /// Uma tela abriu, ou mudou o que oferece: o que já foi apertado não vale para ela.
    close() {
      for (const code of presses.keys()) presses.set(code, false);
      shutAt = now(); litAt = shutAt + WAIT;
      dark = true; changed(true);
    },
    /// A tela fechou: a partida recebe tudo na hora.
    open() { litAt = 0; light(); },
    /// A cada quadro: acende quando a espera acaba.
    tick() { if (dark && lit(now())) light(); },
    down(code, t = now()) {
      const ok = lit(t);
      presses.set(code, ok);
      // ainda está atirando: espera ele parar
      if (!ok && code.startsWith('Mouse')) litAt = Math.min(shutAt + MOST, Math.max(litAt, t + WAIT));
    },
    /// Este aperto pode agir? Sem ter visto o aperto (leitor de tela, código), basta a tela estar acesa.
    allows: (code, t = now()) => lit(t) && presses.get(code) !== false,

    /// Liga aos eventos da janela. Tem de vir antes dos outros ouvintes, porque barra os que não valem.
    /// `free(ev)`: tecla que passa sempre.
    listen(target, { free = () => false } = {}) {
      const drop = ev => { ev.preventDefault(); ev.stopImmediatePropagation(); };
      target.addEventListener('mousedown', ev => gate.down(`Mouse${ev.button}`, ev.timeStamp), true);
      target.addEventListener('keydown', ev => {
        if (!ev.repeat) { lastKey = ev.code; gate.down(ev.code, ev.timeStamp); }
        if (free(ev) || ev.ctrlKey || ev.altKey || ev.metaKey) return;
        if (!gate.allows(ev.code, ev.timeStamp)) drop(ev);
      }, true);
      target.addEventListener('click', ev => {
        // `detail` é 0 no clique que veio do Enter ou do Espaço
        const code = !ev.isTrusted ? null : ev.detail ? 'Mouse0' : lastKey;
        if (!gate.allows(code, ev.timeStamp)) drop(ev);
      }, true);
      target.addEventListener('blur', () => presses.clear());
    },
  };
  return gate;
}
