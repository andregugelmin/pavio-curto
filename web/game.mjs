// A página do jogo: entrada, passo fixo, cartas, pausa e a passagem entre menus e partida.
// Quem desenha é render/, quem toca é audio/, quem guarda o progresso é meta/, e as regras do jogo
// ficam na simulação em Blood (sim.mjs faz a ponte).
import { Sim, H, Z, STEP } from './sim.mjs';
import { createRenderer } from './render/renderer.mjs';
import { optionsFromSim, sectionsFromSim, SimFrames } from './render/from-sim.mjs';
import { createAudio } from './audio/audio.mjs';
import { createEventSounds } from './sound.mjs';
import { createHud } from './hud.mjs';
import { SaveStore } from './meta/save.mjs';
import { createMenus } from './meta/screens.mjs';
import { CHARACTERS } from './meta/data.mjs';
import { buildConfig, newProgress } from './meta/rules.mjs';
import { installNav } from './meta/nav.mjs';

const $ = id => document.getElementById(id);
const tela = $('tela');
// tempo de jogo entre a morte e a tela de resultado, para a morte ser vista
const DEATH_PAUSE = 1.6;
// depois de um engasgo o jogo anda no máximo isto e esquece o resto
const MAX_STEPS = 6;

// função, e não o objeto: em janela com armazenamento bloqueado, só citar localStorage já lança
const store = new SaveStore(() => localStorage);
const audio = createAudio();
const sounds = createEventSounds(audio);
const hud = createHud();
let sim, drawer, frames, menus;

/// A partida em curso, ou null nos menus. `practice`: começou pelo console e não vale progresso.
let run = null;
let paused = false;

// ---- entrada ----

const keys = new Set();
// posição do mouse na tela; vira posição no mapa a cada passo, porque a câmera anda
const mouse = { sx: innerWidth / 2 + 100, sy: innerHeight / 2, fire: false, prep: false, bait: false, tapFire: false, tapPrep: false, tapBait: false };
let zoom = 1, dpr = 1;

const release = () => {
  keys.clear();
  mouse.fire = mouse.prep = mouse.bait = mouse.tapFire = mouse.tapPrep = mouse.tapBait = false;
};
const point = ev => { mouse.sx = ev.clientX; mouse.sy = ev.clientY; };
/// A partida está na frente e recebe o teclado.
const inRun = () => run && !menus.visible;

function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  drawer.resize(innerWidth * dpr, innerHeight * dpr);
  // a janela mostra no máximo viewW x viewH do mapa: quem tem tela larga não vê o anel de nascimento
  zoom = Math.max(tela.width / sim.info.viewW, tela.height / sim.info.viewH);
}

function onKey(ev) {
  // a tecla que fechou um menu já foi usada: o Esc das opções não pode também tirar a pausa
  if (ev.defaultPrevented || !inRun() || ev.ctrlKey || ev.altKey || ev.metaKey) return;
  // com as cartas abertas, o espaço de quem jogava a isca não pode escolher por ele
  if (!paused && (ev.code === 'Space' || ev.code.startsWith('Arrow'))) ev.preventDefault();
  if (ev.repeat) return;
  if (sim.choosing) {
    const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(ev.code);
    if (i >= 0) pick(i);
    if (ev.code === 'KeyT') reroll();
    return;
  }
  if (ev.code === 'Escape' && !sim.w[H.over]) { setPaused(!paused); return; }
  if (paused) return;
  keys.add(ev.code);
  if (ev.code === 'Space') mouse.bait = mouse.tapBait = true;
}

function listen() {
  addEventListener('resize', resize);
  addEventListener('blur', release);
  addEventListener('keydown', onKey);
  addEventListener('keyup', ev => { keys.delete(ev.code); if (ev.code === 'Space') mouse.bait = false; });
  tela.addEventListener('mousemove', point);
  tela.addEventListener('mousedown', ev => {
    point(ev);
    if (ev.button === 0) mouse.fire = mouse.tapFire = true;
    if (ev.button === 2) mouse.prep = mouse.tapPrep = true;
  });
  addEventListener('mouseup', ev => { if (ev.button === 0) mouse.fire = false; if (ev.button === 2) mouse.prep = false; });
  addEventListener('contextmenu', ev => ev.preventDefault());

  $('rerrolar').onclick = reroll;
  $('continuar').onclick = () => setPaused(false);
  $('opcoes').onclick = () => menus.open('options', { back: () => $('opcoes').focus() });
  $('encerrar').onclick = () => finishRun(true);
  installNav({
    scope: () => !inRun() ? null : !$('subir').hidden ? $('subir') : !$('pausa').hidden ? $('pausa') : null,
    back: () => {}, // o Esc da partida é o de onKey
  });
  // os mesmos dois sons para cartas, pausa e menus: um ao passar de um botão a outro, outro ao escolher
  addEventListener('focusin', ev => { if (ev.target.closest?.('[data-nav]') && ev.relatedTarget) audio.play('cardHover'); });
  addEventListener('click', ev => {
    const el = ev.target.closest?.('button');
    if (el && el.getAttribute('aria-disabled') !== 'true') audio.play('cardPick');
  }, true);
}

// ---- partida ----

/// Começa uma partida com a configuração dos menus (contrato em notas/menus-notas.md).
function startRun(config, { seed = (Math.random() * 1e6) | 0, practice = false } = {}) {
  sim.restart(seed, config);
  run = { config, practice, ending: 0, diedAt: 0 };
  menus.hide();
  late = 0; paused = false;
  frames.reset(); drawer.reset(); hud.reset(); sounds.clear(); audio.reset();
  $('painel').hidden = false;
  $('subir').hidden = $('pausa').hidden = true;
  document.activeElement?.blur();
  release();
  resize();
}

/// Fecha a partida e passa o resultado aos menus, uma única vez.
function finishRun(quit = false) {
  if (!run) return;
  const { practice, diedAt } = run, result = { ...sim.result(), quit };
  // o relógio da simulação segue andando na pausa da morte; o que vale é a hora em que ela chegou
  if (diedAt) result.time = diedAt;
  run = null; paused = false;
  release();
  $('painel').hidden = $('subir').hidden = $('pausa').hidden = true;
  if (practice) menus.open(); else menus.finish(result);
}

function setPaused(on) {
  paused = on;
  $('pausa').hidden = !on;
  audio.pause(on);
  release();
  if (!on) { document.activeElement?.blur(); return; }
  const { character, threat } = run.config;
  $('pausa-partida').textContent = `${CHARACTERS[character].name}, ameaça ${threat}`;
  $('continuar').focus();
}

let opened = 0;
function openCards() {
  opened = performance.now();
  release();
  hud.cards(sim, pick);
  if ($('subir').hidden) { audio.play('levelUp'); audio.pause(true); }
  $('subir').hidden = false;
  $('cartas').firstElementChild.focus();
}
function closeCards() {
  if ($('subir').hidden) return;
  $('subir').hidden = true;
  audio.pause(false);
  document.activeElement?.blur();
}
function pick(i) {
  // quem estava clicando na horda não escolhe carta sem querer
  if (performance.now() - opened < 250) return;
  sim.choose(i);
  if (sim.choosing) openCards(); else closeCards();
}
function reroll() { if (sim.choosing && sim.w[H.rerolls]) { sim.reroll(); openCards(); } }

function readInput() {
  const held = (a, b) => keys.has(a) || keys.has(b) ? 1 : 0, w = sim.w;
  const input = {
    ax: held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
    ay: held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'),
    mx: w[H.px] + (mouse.sx - innerWidth / 2) * dpr / zoom,
    my: w[H.py] + (mouse.sy - innerHeight / 2) * dpr / zoom,
    // o toque fica guardado até o passo seguinte: um clique mais curto que um quadro não se perde
    fire: mouse.fire || mouse.tapFire, prep: mouse.prep || mouse.tapPrep, bait: mouse.bait || mouse.tapBait,
  };
  mouse.tapFire = mouse.tapPrep = mouse.tapBait = false;
  return input;
}

const marks = {};
function step(input = readInput()) {
  sim.step(input);
  sounds.listen(sim);
  drawer.stamp(sectionsFromSim(sim, marks));
  if (sim.w[H.over]) { run.diedAt ||= sim.w[H.time]; run.ending += STEP; }
}

/// Desenha o estado atual e atualiza o painel. `steps`: quantos passos andaram desde o último desenho.
function show(t, steps, alpha) {
  drawer.draw(frames.next({ time: t, steps, alpha, zoom, calm: store.prefs.calm }));
  hud.update(sim, t, store.prefs.calm);
  if (sim.choosing) { if ($('subir').hidden) openCards(); } else closeCards();
}

// ---- laço ----

let last = 0, late = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const t = ms / 1000, passed = Math.max(0, t - last);
  last = t;
  if (!inRun()) { audio.frame({ horde: 0, chain: 0, mult: 1 }); return; }
  let steps = 0;
  if (!paused && !sim.choosing) {
    late = Math.min(late + passed, MAX_STEPS * STEP);
    while (late >= STEP && !sim.choosing) { late -= STEP; step(); steps++; }
    // as cartas abriram: mostra o passo inteiro, sem deixar a cena a meio caminho
    if (sim.choosing) late = STEP;
  }
  show(t, steps, late / STEP);
  const w = sim.w;
  sounds.flush(w[H.px], w[H.py]);
  audio.frame({ horde: w[H.nz], chain: w[H.chain], mult: w[H.mult] });
  if (run.ending > DEATH_PAUSE) finishRun();
}

// ---- opções ----

function applyPrefs(prefs) {
  audio.setVolume(prefs);
  audio.setMuted(prefs.muted);
}

// ---- console ----

const freshConfig = () => buildConfig(newProgress(), 'sapador', 1);

/// Para depurar e para os robôs. Partida começada por aqui não mexe no progresso salvo.
const debug = {
  mundo: () => sim.w, zumbis: () => sim.z, mouse, keys, H, Z,
  /// Partida nova, de propósito igual para a mesma semente.
  recomecar: (seed, config = freshConfig()) => startRun(config, { seed, practice: true }),
  /// jogo.avancar(600) simula 10 segundos de uma vez e desenha; para quando abre uma escolha de carta,
  /// a não ser que receba a carta a pegar: jogo.avancar(600, 0). Devolve quantos passos andou.
  avancar(n, carta) {
    if (!run) debug.recomecar();
    let i = 0;
    for (; i < n; i++) {
      while (sim.choosing && carta !== undefined) sim.choose(carta);
      if (sim.choosing) break;
      step();
    }
    sounds.clear();
    show(performance.now() / 1000, Math.max(1, i), 1);
    if (run.ending > DEATH_PAUSE) finishRun();
    return i;
  },
  /// Joga sozinho até `segundos` de partida, ou até `parar(mundo)` dar verdadeiro; deixa o jogo congelado.
  async robo(segundos, { estrategia = 'c', parar } = {}) {
    const { look, pickCard, strategies } = await import('./robo.mjs');
    if (!run) debug.recomecar();
    const { prefer, make } = strategies[estrategia], think = make();
    let act;
    paused = true;
    for (let i = 0; sim.w[H.time] < segundos && !sim.w[H.over] && !parar?.(sim.w); i++) {
      while (sim.choosing) sim.choose(pickCard(sim, prefer));
      if (i % 6 === 0) act = think(look(sim), sim.w);
      step(act);
    }
    debug.avancar(0);
    const w = sim.w;
    return { tempo: w[H.time], vida: w[H.hp], nivel: w[H.level], abates: w[H.kills], maior: w[H.best], fim: !!w[H.over] };
  },
  pausar: v => { paused = v; },
  escolher: i => { opened = 0; pick(i); },
};

try {
  const res = await fetch('zumbis.wasm');
  if (!res.ok) throw new Error(`zumbis.wasm respondeu ${res.status}`);
  sim = await Sim.create(await WebAssembly.compile(await res.arrayBuffer()), 1);
  drawer = createRenderer(tela, optionsFromSim(sim));
  frames = new SimFrames(sim);
  menus = createMenus({ root: $('menus'), store, onPlay: config => startRun(config), onPrefs: applyPrefs });
  applyPrefs(store.prefs);
  audio.unlockOn(window);
  listen();
  resize();
  menus.open();
  window.jogo = Object.assign(debug, { sim, menus, audio, store, desenho: drawer });
  requestAnimationFrame(frame);
} catch (err) {
  $('erro').hidden = false;
  // o módulo de desenho já explica o que houve com o navegador ou a placa
  $('erro').textContent = err.name === 'RenderError' ? err.message
    : `O jogo não carregou: ${err.message}. Abra a página por um servidor local, não pelo arquivo direto.`;
  console.error(err);
}
