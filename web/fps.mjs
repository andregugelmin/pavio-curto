// O medidor de FPS no canto: um número, ou os detalhes com o gráfico do tempo de quadro.
// Mede os quadros que o navegador de fato mostrou, pela hora que ele dá a cada um; o que o jogo gastou em cada parte vem
// de cronômetros em volta da simulação e do desenho. Nada aqui cria objeto por quadro: tudo mora em vetores fixos.
import { H } from './sim.mjs';

/// Quanto o gráfico e os números dos detalhes olham para trás, e quanto o número simples olha, em ms.
const WINDOW = 8000, SHORT = 500;
/// De quanto em quanto tempo os números e o gráfico mudam. O gráfico anda um pouco mais liso que o texto.
const TEXT_EVERY = 250, DRAW_EVERY = 50;
/// Quadros lembrados: 8 s até a 500 por segundo.
const CAP = 4096;
const PARTS = 4, SIM = 0, DRAW = 1, REST = 2, STEPS = 3;
/// O gráfico: tamanho em pixels da página, altura em ms e as duas linhas (60 e 30 quadros por segundo).
const WIDTH = 268, HEIGHT = 84, TOP = 50, LINES = [16.7, 33.3];
const QUALITIES = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

/// As contas, sem página: `push` guarda um quadro e `read` resume os últimos `span` ms em `out`.
export function createFrameLog() {
  const time = new Float32Array(CAP), parts = new Float32Array(CAP * PARTS), slow = new Float32Array(64);
  let head = 0, size = 0;
  const out = { n: 0, fps: 0, min: 0, low: 0, worst: 0, frame: 0, sim: 0, draw: 0, rest: 0, steps: 0 };
  return {
    clear() { head = size = 0; },
    /// `ms`: do quadro anterior até este. O resto é o que o jogo gastou para fazê-lo.
    push(ms, sim, draw, rest, steps) {
      time[head] = ms;
      const o = head * PARTS;
      parts[o + SIM] = sim; parts[o + DRAW] = draw; parts[o + REST] = rest; parts[o + STEPS] = steps;
      head = (head + 1) % CAP; size = Math.min(CAP, size + 1);
    },
    /// O mesmo objeto a cada chamada. `low`: FPS dos quadros que formam o 1% mais lento.
    read(span) {
      let n = 0, total = 0, sim = 0, draw = 0, rest = 0, steps = 0, worst = 0;
      for (; n < size && total < span; n++) {
        const i = (head - 1 - n + CAP) % CAP, o = i * PARTS;
        total += time[i]; worst = Math.max(worst, time[i]);
        sim += parts[o + SIM]; draw += parts[o + DRAW]; rest += parts[o + REST]; steps += parts[o + STEPS];
      }
      // os mais lentos, do maior ao menor, por inserção: são poucos
      const k = Math.min(slow.length, Math.ceil(n / 100));
      slow.fill(0);
      for (let j = 0; j < n; j++) {
        const v = time[(head - 1 - j + CAP) % CAP];
        if (!k || v <= slow[k - 1]) continue;
        let at = k - 1;
        for (; at > 0 && slow[at - 1] < v; at--) slow[at] = slow[at - 1];
        slow[at] = v;
      }
      let tail = 0;
      for (let j = 0; j < k; j++) tail += slow[j];
      const d = Math.max(1, n);
      out.n = n; out.frame = total / d; out.worst = worst;
      out.fps = total ? n * 1000 / total : 0; out.min = worst ? 1000 / worst : 0; out.low = tail ? k * 1000 / tail : 0;
      out.sim = sim / d; out.draw = draw / d; out.rest = rest / d; out.steps = steps / d;
      return out;
    },
    /// O quadro mais lento de cada coluna, com a mais nova à direita. `end`: hora do último quadro, para as colunas não
    /// mudarem de valor enquanto andam. Um engasgo ocupa todas as colunas do tempo que durou.
    columns(into, span, end) {
      const step = span / into.length, last = Math.floor(end / step);
      into.fill(0);
      for (let j = 0, t = end; j < size; j++) {
        const v = time[(head - 1 - j + CAP) % CAP];
        const b = last - Math.floor(t / step);
        t -= v;
        const a = Math.min(into.length - 1, last - Math.floor(t / step));
        if (b >= into.length) break;
        for (let c = b; c <= a; c++) into[into.length - 1 - c] = Math.max(into[into.length - 1 - c], v);
      }
      return into;
    },
  };
}

export function createFpsMeter({ root, sim, drawer, prefs, onToggle = () => {} }) {
  root.innerHTML = '<div class="fps-caixa"><button type="button" tabindex="-1" aria-expanded="false"><b></b> <span>FPS</span></button>'
    + `<div class="fps-mais" hidden><canvas aria-hidden="true"></canvas><dl></dl></div></div>`;
  const button = root.querySelector('button'), number = root.querySelector('b'), more = root.querySelector('.fps-mais');
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d'), list = root.querySelector('dl');
  const log = createFrameLog(), bars = new Float32Array(WIDTH), cells = {};
  for (const [id, label] of Object.entries({
    fps: 'FPS médio', sim: 'Simulação', min: 'FPS mínimo', draw: 'Desenho', low: '1% pior', rest: 'Resto do jogo', worst: 'Pior quadro', wait: 'Espera',
    zombies: 'Zumbis', steps: 'Passos por quadro', particles: 'Partículas', quality: 'Qualidade',
  })) {
    const row = document.createElement('div'), dt = document.createElement('dt');
    dt.textContent = label;
    cells[id] = document.createElement('dd');
    row.append(dt, cells[id]);
    list.append(row);
  }
  let detailed = false, last = 0, began = 0, simMs = 0, drawMs = 0, steps = 0, textAt = 0, drawAt = 0, colors = null;
  const work = { sim: 0, draw: 0, rest: 0, steps: 0 };

  // cronômetros em volta do que custa: valem para a partida, para o fundo do menu e para o console
  const tick = sim.step, draw = drawer.draw, stamp = drawer.stamp;
  sim.step = input => { const t = performance.now(); tick.call(sim, input); simMs += performance.now() - t; steps++; };
  drawer.draw = scene => { const t = performance.now(); draw.call(drawer, scene); drawMs += performance.now() - t; };
  drawer.stamp = scene => { const t = performance.now(); stamp.call(drawer, scene); drawMs += performance.now() - t; };

  // a aba escondida não mostra quadros: o buraco não é engasgo
  document.addEventListener('visibilitychange', () => { last = 0; });

  const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const ms = v => `${decimal.format(v)} ms`;

  function texts() {
    write(number, whole.format(log.read(SHORT).fps));
    if (!detailed) return;
    const r = log.read(WINDOW), { w } = sim;
    write(cells.fps, decimal.format(r.fps)); write(cells.min, decimal.format(r.min)); write(cells.low, decimal.format(r.low)); write(cells.worst, ms(r.worst));
    write(cells.sim, ms(r.sim)); write(cells.draw, ms(r.draw)); write(cells.rest, ms(r.rest));
    write(cells.wait, ms(Math.max(0, r.frame - r.sim - r.draw - r.rest)));
    write(cells.zombies, whole.format(w[H.nz])); write(cells.particles, whole.format(w[sim.sections.particles.count]));
    write(cells.steps, decimal.format(r.steps)); write(cells.quality, QUALITIES[prefs().quality]);
  }

  /// O canvas acompanha o tamanho do painel e a densidade da tela.
  function fit() {
    const k = (devicePixelRatio || 1) * prefs().panel;
    canvas.width = Math.round(WIDTH * k); canvas.height = Math.round(HEIGHT * k);
    const css = getComputedStyle(root), get = name => css.getPropertyValue(name).trim();
    colors = { good: get('--fps-bom'), warn: get('--fire'), bad: get('--danger'), line: get('--dim'), text: get('--text'), font: `600 11px ${get('--display')}` };
    drawAt = 0;
  }
  function bar(from, to, color) {
    ctx.fillStyle = color;
    for (let i = 0; i < WIDTH; i++) {
      const v = bars[i];
      if (v > from && v <= to) { const h = Math.min(v, TOP) / TOP * HEIGHT; ctx.fillRect(i, HEIGHT - h, 1.5, h); } // 1,5: em escala quebrada não ficam frestas
    }
  }
  function graph(now) {
    log.columns(bars, WINDOW, now);
    ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    // um pouco de folga em cada linha: a hora do quadro oscila em torno dela
    bar(0, LINES[0] * 1.1, colors.good); bar(LINES[0] * 1.1, LINES[1] * 1.1, colors.warn); bar(LINES[1] * 1.1, Infinity, colors.bad);
    ctx.font = colors.font; ctx.textBaseline = 'bottom';
    for (let i = 0; i < LINES.length; i++) {
      const y = HEIGHT - LINES[i] / TOP * HEIGHT;
      ctx.fillStyle = colors.line; ctx.fillRect(0, Math.round(y), WIDTH, 1);
      ctx.strokeStyle = '#0b0d0a'; ctx.lineWidth = 3;
      const label = i ? '33 ms' : '16,7 ms';
      ctx.strokeText(label, 4, y - 1); ctx.fillStyle = colors.text; ctx.fillText(label, 4, y - 1);
    }
  }

  const meter = {
    /// No começo e no fim de cada quadro do navegador; `now` é a hora que ele deu ao quadro.
    begin(now) {
      if (last && now > last) log.push(now - last, work.sim, work.draw, work.rest, work.steps);
      last = now;
      began = performance.now(); simMs = drawMs = steps = 0;
      if (root.hidden) return;
      if (now - textAt >= TEXT_EVERY) { textAt = now; texts(); }
      if (detailed && now - drawAt >= DRAW_EVERY) { drawAt = now; graph(now); }
    },
    end() {
      work.sim = simMs; work.draw = drawMs; work.steps = steps;
      work.rest = Math.max(0, performance.now() - began - simMs - drawMs);
    },
    /// Abre ou fecha os detalhes. Com o medidor desligado nas opções, a tecla ainda os abre.
    toggle() { detailed = !detailed; meter.refresh(); onToggle(detailed); },
    /// Depois de mudar as opções ou o tamanho da janela.
    refresh() {
      root.hidden = !prefs().fps && !detailed;
      more.hidden = !detailed;
      root.classList.toggle('aberto', detailed);
      button.setAttribute('aria-expanded', detailed);
      textAt = drawAt = 0;
      if (detailed) fit();
    },
    get detailed() { return detailed; },
    /// Para conferir no console: `jogo.fps.ler()` traz os números crus dos últimos 8 s.
    ler: (span = WINDOW) => ({ ...log.read(span) }),
  };
  // sem foco: o espaço da isca não pode acionar o botão
  button.addEventListener('mousedown', ev => ev.preventDefault());
  button.addEventListener('click', meter.toggle);
  meter.refresh();
  return meter;
}
