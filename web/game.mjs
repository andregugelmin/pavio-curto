// A página do jogo: entrada, passo fixo, cartas, pausa e a passagem entre menus e partida.
// Quem desenha é render/, quem toca é audio/, quem guarda o progresso é meta/, e as regras do jogo
// ficam na simulação em Blood (sim.mjs faz a ponte).
import { Sim, H, Z, BOSS, EVENT, EVOLUTIONS, OVER, PICK, ITEM_IDS, STEP } from './sim.mjs';
import { createRenderer } from './render/renderer.mjs';
import { loadArt } from './render/art.mjs';
import { optionsFromSim, sectionsFromSim, SimFrames } from './render/from-sim.mjs';
import { createAudio, EVENTS as SOUNDS } from './audio/audio.mjs';
import { createEventSounds, createSoundLog, loopsOf, musicOf } from './sound.mjs';
import { createFeel } from './feel.mjs';
import { createDanger } from './danger.mjs';
import { createTally } from './result.mjs';
import { createEffects } from './effects.mjs';
import { createGuide, canGuide } from './guide.mjs';
import { createAutoGuide } from './autoguide.mjs';
import { createTips } from './tips.mjs';
import { createDiscoveries } from './discover.mjs';
import { createMarkers } from './markers.mjs';
import { createHud } from './hud.mjs';
import { createChest } from './chest.mjs';
import { createGate } from './gate.mjs';
import { ground } from './aim.mjs';
import { fakeDrops } from './loot.mjs';
import { createFpsMeter } from './fps.mjs';
import { createQualityKeeper } from './quality.mjs';
import { SaveStore } from './meta/save.mjs';
import { createMenus } from './meta/screens.mjs';
import { CHARACTERS } from './meta/data.mjs';
import { ARROWS } from './meta/controls.mjs';
import { ENTRY_IDS } from './meta/codex.mjs';
import { buildConfig, discover, formatNumber, formatTime, newProgress, readResult, scrapFor } from './meta/rules.mjs';
import { createPortraits } from './render/portraits.mjs';
import { installNav } from './meta/nav.mjs';
import { iconArt } from './meta/art.mjs';
import { createShowcase } from './showcase.mjs';

const $ = id => document.getElementById(id);
const tela = $('tela');
// tempo de jogo entre a morte e a tela de resultado, para a morte ser vista
const DEATH_PAUSE = 1.6, WIN_PAUSE = 2.4;
// depois de um engasgo o jogo anda no máximo isto e esquece o resto
const MAX_STEPS = 6;

// função, e não o objeto: em janela com armazenamento bloqueado, só citar localStorage já lança
const store = new SaveStore(() => localStorage);
const audio = createAudio();
const log = createSoundLog(audio, $('sons'));
const sounds = createEventSounds(log.play, log);
const hud = createHud(() => store.prefs.keys), feel = createFeel(), markers = createMarkers(), effects = createEffects();
const danger = createDanger();
let sim, drawer, frames, menus, showcase, meter;

/// A partida em curso, ou null nos menus. `practice`: começou pelo console e não vale progresso.
let run = null;
let paused = false;
/// A partida guiada, enquanto o jogador não aprendeu.
let guide = null;
/// As dicas de primeira vez, e o que foi encontrado para a enciclopédia. Null em partida de teste.
let tips = null, finds = null;
/// Baús abertos que ainda não foram mostrados: { boss, drops } (loot.mjs).
let chests = [];
/// Os sons do sorteio são da sessão de som; enquanto um não existir, toca o parecido que já há, ou nada.
const SPARE = { lootStop: 'cardPick', lootEvolve: 'evolve' };
const gate = createGate({ changed: shut => document.documentElement.classList.toggle('apagada', shut) });
const chest = createChest({
  guard: gate.close,
  play: (name, opts) => { const known = SOUNDS[name] ? name : SPARE[name]; if (known) log.play(known, known === name ? opts : undefined); },
  done: () => { chests.shift(); resume(); },
});
const GREED = ITEM_IDS.indexOf('greed');

// ---- entrada ----

/// Os comandos de andar que estão apertados.
const walking = new Set();
// posição do mouse na tela; vira posição no mapa a cada passo, porque a câmera anda
const mouse = { sx: innerWidth / 2 + 100, sy: innerHeight / 2, fire: false, prep: false, bait: false, tapFire: false, tapPrep: false, tapBait: false };
let zoom = 1, dpr = 1;

const release = () => {
  walking.clear();
  mouse.fire = mouse.prep = mouse.bait = mouse.tapFire = mouse.tapPrep = mouse.tapBait = false;
};
const point = ev => { mouse.sx = ev.clientX; mouse.sy = ev.clientY; };
/// Aperta (`down`) ou solta o comando ligado a uma tecla ou botão do mouse. O toque fica guardado até o passo seguinte.
function press(code, down) {
  const bound = store.prefs.keys, id = Object.keys(bound).find(k => bound[k] === code) ?? ARROWS[code];
  if (!id || id === 'meter') return;
  if (id === 'fire' || id === 'prep' || id === 'bait') {
    mouse[id] = down;
    if (down) mouse[{ fire: 'tapFire', prep: 'tapPrep', bait: 'tapBait' }[id]] = true;
  } else if (down) walking.add(id); else walking.delete(id);
}
/// A partida está na frente e recebe o teclado.
const inRun = () => run && !menus.visible;

/// O mundo cresce com a janela, então a interface também: 1 até 1600 x 900, 1,2 em 1080p, 1,6 em 1440p.
/// `--tela` vale para os menus; `--painel`, para o que fica por cima da partida, já com o tamanho escolhido nas opções.
function scaleUi() {
  const size = Math.min(2.4, Math.max(1, Math.min(innerWidth / 1600, innerHeight / 900))), { style } = document.documentElement;
  style.setProperty('--tela', size.toFixed(3));
  style.setProperty('--painel', (size * store.prefs.panel).toFixed(3));
}

function resize() {
  scaleUi(); chest.resize();
  dpr = Math.min(devicePixelRatio || 1, 2);
  drawer.resize(innerWidth * dpr, innerHeight * dpr);
  // a janela mostra no máximo viewW x viewH do mapa: quem tem tela larga não vê o anel de nascimento
  zoom = Math.max(tela.width / sim.info.viewW, tela.height / sim.info.viewH);
  meter.refresh();
}

function onKey(ev) {
  // a tecla que fechou um menu já foi usada: o Esc das opções não pode também tirar a pausa
  if (ev.defaultPrevented || !inRun() || ev.ctrlKey || ev.altKey || ev.metaKey) return;
  // na partida o espaço joga a isca, e não pode apertar um botão nem rolar a página
  if (!paused && !waiting() && (ev.code === 'Space' || ev.code.startsWith('Arrow'))) ev.preventDefault();
  if (ev.repeat) return;
  // Enter e Espaço já acionam o botão com foco
  if (chest.open) { if (ev.code === 'Escape') chest.press(); return; }
  if (!$('vitoria').hidden || $('sair').open) return;
  if (sim.choosing) {
    const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(ev.code);
    if (i >= 0) pick(i);
    if (ev.code === 'KeyT') reroll();
    return;
  }
  if (ev.code === 'Escape' && !sim.w[H.over]) { setPaused(!paused); return; }
  if (paused) return;
  press(ev.code, true);
}

function listen() {
  // primeiro de todos: barra o clique e a tecla de quem estava jogando quando a tela abriu
  gate.listen(window, { free: ev => ev.code === store.prefs.keys.meter || (ev.code === 'Escape' && paused) });
  addEventListener('resize', resize);
  addEventListener('blur', () => {
    release();
    if (store.prefs.autoPause && inRun() && !paused && !waiting() && !sim.w[H.over]) setPaused(true);
  });
  // fechar a aba no meio da partida perde o que ela renderia
  addEventListener('beforeunload', ev => { if (run && !run.practice && sim.w[H.over] !== OVER.dead) ev.preventDefault(); });
  addEventListener('keydown', onKey);
  // o medidor vale em qualquer tela; F3 é a busca do navegador, por isso o preventDefault
  addEventListener('keydown', ev => {
    if (ev.code !== store.prefs.keys.meter || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    ev.preventDefault();
    if (!ev.repeat) meter.toggle();
  });
  addEventListener('mousedown', ev => { if (`Mouse${ev.button}` === store.prefs.keys.meter) meter.toggle(); });
  $('fps').addEventListener('mousemove', point);
  addEventListener('keyup', ev => { press(ev.code, false); });
  tela.addEventListener('mousemove', point);
  tela.addEventListener('mousedown', ev => {
    point(ev);
    if (ev.button) ev.preventDefault();
    press(`Mouse${ev.button}`, true);
  });
  addEventListener('mouseup', ev => press(`Mouse${ev.button}`, false));
  addEventListener('contextmenu', ev => ev.preventDefault());

  $('rerrolar').onclick = reroll;
  $('continuar').onclick = () => setPaused(false);
  $('opcoes').onclick = () => menus.open('options', { back: () => $('opcoes').focus() });
  $('enciclopedia').onclick = () => menus.open('codex', { back: () => $('enciclopedia').focus() });
  $('encerrar').onclick = askLeave;
  $('receber').onclick = () => { finishRun(); };
  $('semfim-ir').onclick = () => { goEndless(); };
  $('sair-nao').onclick = () => $('sair').close();
  $('sair-sim').onclick = () => { $('sair').close(); finishRun(true); };
  installNav({
    scope: () => !inRun() ? null : $('sair').open ? $('sair') : !$('vitoria').hidden ? $('vitoria') : !$('bau').hidden ? $('bau') : !$('subir').hidden ? $('subir') : !$('pausa').hidden ? $('pausa') : null,
    back: () => $('sair').close(), // fora da pergunta, o Esc da partida é o de onKey
  });
  // os mesmos dois sons para cartas, pausa e menus: um ao passar de um botão a outro, outro ao escolher
  addEventListener('focusin', ev => { if (ev.target.closest?.('[data-nav]') && ev.relatedTarget) log.play('cardHover'); });
  addEventListener('click', ev => {
    const el = ev.target.closest?.('button');
    if (el && el.getAttribute('aria-disabled') !== 'true') log.play('cardPick');
  }, true);
}

// ---- partida ----

/// A tela escurece e abre: a troca entre menu e partida não é um corte seco.
function curtain() {
  if (store.prefs.calm) return;
  $('cortina').getAnimations().forEach(a => a.cancel());
  $('cortina').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
}

/// Começa uma partida com a configuração dos menus (contrato em notas/menus-notas.md).
const teach = () => (sim.auto ? createAutoGuide(sim) : createGuide(sim));
function startRun(config, { seed = (Math.random() * 1e6) | 0, practice = false } = {}) {
  curtain();
  config = { auto: store.prefs.auto, ...config };
  sim.restart(seed, config);
  run = { config, practice, ending: 0, tally: createTally() };
  menus.hide();
  late = 0; paused = false; chests = []; gate.open();
  guide = !practice && store.prefs.tips && canGuide(sim) ? teach() : null;
  tips = practice ? null : createTips(store.prefs.learned, id => store.setPrefs({ learned: [...store.prefs.learned, id] }));
  finds = practice ? null : createDiscoveries(store.progress.seen, ids => {
    const known = ids.filter(id => ENTRY_IDS.includes(id));
    if (known.length) store.updateProgress(p => discover(p, known));
  });
  keeper.reset(); $('ajuste').hidden = true;
  frames.reset(); drawer.reset(); hud.reset(); feel.reset(); danger.reset(); effects.reset(); markers.reset(); sounds.clear(); audio.reset();
  $('painel').hidden = false;
  $('subir').hidden = $('pausa').hidden = $('vitoria').hidden = true; chest.close();
  document.activeElement?.blur();
  release();
  resize();
}

/// Fecha a partida e passa o resultado aos menus, uma única vez.
function finishRun(quit = false) {
  if (!run) return;
  const { practice, wonLevel, tally } = run, result = { ...tally.result(sim), quit, ...(wonLevel && { wonLevel }) };
  run = null; paused = false;
  release();
  $('painel').hidden = $('subir').hidden = $('pausa').hidden = $('vitoria').hidden = true; chest.close();
  audio.pause(false);
  curtain();
  if (practice) menus.open(); else menus.finish(result);
}

/// A partida acabou e a pausa para ver o fim passou.
function endRun() {
  if (sim.w[H.over] === OVER.won) openVictory(); else { finishRun(); gate.close(); }
}
/// Venceu: mostra o que a partida rendeu e pergunta se ela continua.
function openVictory() {
  if (!$('vitoria').hidden || chests.length) return;
  gate.close();
  release();
  run.wonLevel = sim.w[H.level];
  const result = run.tally.result(sim), { character, threat } = run.config;
  $('vitoria-partida').textContent = `${CHARACTERS[character].name}, ameaça ${threat}, nível ${result.level}`;
  $('vitoria-numeros').innerHTML = [[formatTime(result.time), 'de partida'], [formatNumber(result.kills), 'abates'], [formatNumber(result.bestChain), 'maior cadeia']]
    .map(([n, label]) => `<div><dd>${n}</dd><dt>${label}</dt></div>`).join('');
  $('vitoria-sucata').textContent = run.practice ? 'Partida de teste: nada dela será guardado.' : `${formatNumber(scrapFor(readResult(result)).total)} de sucata, mais as conquistas.`;
  $('vitoria').hidden = false;
  audio.pause(true);
  $('receber').focus();
}
function goEndless() {
  $('vitoria').hidden = true;
  sim.endless();
  run.ending = 0;
  resume();
}

function setPaused(on) {
  paused = on;
  $('pausa').hidden = !on;
  audio.pause(on);
  release();
  if (!on) { resume(); return; }
  gate.close();
  const { character, threat } = run.config;
  $('pausa-partida').textContent = `${CHARACTERS[character].name}, ameaça ${threat}`;
  hud.loadout(sim);
  $('continuar').focus();
}

function askLeave() {
  const { total } = scrapFor(readResult(run.tally.result(sim)));
  $('sair-texto').textContent = run.practice ? 'É uma partida de teste: nada dela será guardado.'
    : `Ela termina agora e não dá para voltar. Você leva ${formatNumber(total)} de sucata e as conquistas que já cumpriu.`;
  $('sair').showModal();
  $('sair-nao').focus();
}

/// De volta à partida: o botão que ainda estiver apertado não atira nem arremessa; só um aperto novo.
function resume() {
  gate.open();
  release();
  audio.pause(false);
  document.activeElement?.blur();
}
function openCards() {
  gate.close();
  release();
  hud.cards(sim, pick);
  $('subir').classList.toggle('calmo', store.prefs.calm);
  if ($('subir').hidden) { log.play('levelUp'); audio.pause(true); }
  $('subir').hidden = false;
  $('cartas').firstElementChild.focus();
}
function closeCards() {
  if ($('subir').hidden) return;
  $('subir').hidden = true;
  resume();
}
/// O baú para o jogo e revela o que veio; a simulação já aplicou.
function openChest() {
  if (chest.open) return;
  release();
  audio.pause(true);
  chest.start(chests[0], sim, { calm: store.prefs.calm, shake: store.prefs.shake });
}
/// O jogo espera por uma tela: cartas, baú ou vitória.
const waiting = () => sim.choosing || chests.length > 0 || !$('vitoria').hidden;

function pick(i) {
  sim.choose(i);
  if (sim.choosing) openCards(); else closeCards();
}
function reroll() { if (sim.choosing && sim.w[H.rerolls]) { sim.reroll(); openCards(); } }

const MORTAR = ITEM_IDS.indexOf('mortar');
/// O ponto do chão sob a mira (aim.mjs). `lob`: o que sai agora cai em arco no cursor, em vez de voar reto até ele.
function aimed(lob = sim.fireItem === MORTAR) {
  const w = sim.w;
  return ground(sim, w[H.px] + (mouse.sx - innerWidth / 2) * dpr / zoom, w[H.py] + (mouse.sy - innerHeight / 2) * dpr / zoom, lob);
}
function readInput() {
  const held = id => walking.has(id) ? 1 : 0, w = sim.w, prep = mouse.prep || mouse.tapPrep, bait = mouse.bait || mouse.tapBait;
  // o passo só leva um ponto: vale o do arremesso no instante em que ele sai
  const auto = !!sim.auto, lob = (!auto && prep && w[H.prepCd] <= STEP) || (bait && w[H.baitCd] <= STEP), at = lob ? aimed(true) : aimed();
  const input = {
    ax: held('right') - held('left'),
    ay: held('down') - held('up'),
    mx: at.x,
    my: at.y,
    // o toque fica guardado até o passo seguinte: um clique mais curto que um quadro não se perde
    // no ataque automático os botões não disparam nada: a simulação solta os dois sozinha
    fire: !auto && (mouse.fire || mouse.tapFire), prep: !auto && prep, bait,
  };
  mouse.tapFire = mouse.tapPrep = mouse.tapBait = false;
  return input;
}

const marks = {};
function step(input = readInput()) {
  if (guide?.locked && input.fire) { input.fire = false; guide.refuse(); }
  sim.step(input);
  run.tally.listen(sim);
  sounds.listen(sim);
  feel.listen(sim); danger.listen(sim);
  effects.listen(sim);
  chests.push(...sim.chests());
  if (guide) {
    guide.update(input);
    if (guide.done) { guide = null; store.setPrefs({ tips: false }); }
  }
  tips?.update(sim, !!guide);
  finds?.listen(sim);
  marks.soft = effects.soft;
  drawer.stamp(sectionsFromSim(sim, marks));
  if (sim.w[H.over]) run.ending += STEP;
}

/// O que merece uma seta na borda quando está fora da tela. Kit, só o mais próximo e só para quem precisa.
function offscreen() {
  const { w } = sim, out = [], { picks, elites, bosses } = sim.sections;
  for (let i = 0; i < w[bosses.count]; i++) { const o = bosses.base + i * bosses.stride; out.push({ kind: 'boss', x: w[o + BOSS.x], y: w[o + BOSS.y] }); }
  for (let i = 0; i < w[elites.count]; i++) { const o = elites.base + i * elites.stride; out.push({ kind: 'elite', x: w[o], y: w[o + 1] }); }
  let kit = null, near = Infinity;
  for (let i = 0; i < w[picks.count]; i++) {
    const o = picks.base + i * picks.stride;
    if (w[o + 2] === PICK.chest) out.push({ kind: 'chest', x: w[o], y: w[o + 1] });
    if (w[o + 2] !== PICK.kit || w[H.hp] >= w[H.hpMax]) continue;
    const d = Math.hypot(w[o] - w[H.px], w[o + 1] - w[H.py]);
    if (d < near) { near = d; kit = { kind: 'kit', x: w[o], y: w[o + 1] }; }
  }
  if (kit) out.push(kit);
  return out;
}

/// Desenha o estado atual e atualiza o painel. `steps`: quantos passos andaram desde o último desenho.
function show(t, steps, alpha) {
  const { calm } = store.prefs, tip = sim.w[H.over] ? null : guide?.view ?? tips?.view;
  const scene = frames.next({ time: t, steps, alpha, zoom, calm,
    // com o jogo parado a tela também para
    shake: paused || waiting() ? 0 : feel.shake * store.prefs.shake });
  drawer.draw(effects.into(scene, sim));
  hud.update(sim, t, { calm, prize: feel.prize, tip, danger: danger.view(sim) });
  markers.update(sim, { scale: zoom / dpr, camera: scene.camera, mouse, aimed: aimed(), things: offscreen(), target: tip?.target });
  log.draw();
  // o baú primeiro: as cartas de um nível ganho junto esperam
  if (chests.length) openChest(); else if (chest.open) { chest.close(); resume(); }
  else if (sim.choosing) { if ($('subir').hidden) openCards(); } else closeCards();
}

// ---- laço ----

let last = 0, late = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  meter.begin(ms);
  turn(ms);
  meter.end();
}
function turn(ms) {
  gate.tick();
  const t = ms / 1000, passed = Math.max(0, t - last);
  last = t;
  if (!inRun()) { audio.frame({ horde: 0, chain: 0, mult: 1, loops: {}, music: musicOf(run ? sim : null) }); if (!run) showcase.frame(t, passed); return; }
  let steps = 0;
  if (!paused && !waiting()) {
    late = Math.min(late + passed * feel.speed(passed), MAX_STEPS * STEP);
    while (late >= STEP && !waiting()) { late -= STEP; step(); steps++; }
    // as cartas abriram: mostra o passo inteiro, sem deixar a cena a meio caminho
    if (waiting()) late = STEP;
  }
  show(t, steps, late / STEP);
  chest.frame(passed);
  if (steps) keeper.frame(passed, meter.gpu);
  const w = sim.w;
  sounds.flush(w[H.px], w[H.py]);
  // com a Ganância as faixas são menores: o som recebe a cadeia na medida das faixas normais
  const ease = 1 - sim.stat(GREED, sim.level(GREED), 0);
  audio.frame({ horde: w[H.nz], chain: w[H.chain] / ease, mult: w[H.mult], loops: w[H.over] ? {} : loopsOf(sim), music: musicOf(sim) });
  if (ended()) endRun();
}
const ended = () => run.ending > (sim.w[H.over] === OVER.won ? WIN_PAUSE : DEATH_PAUSE);

// ---- opções ----

/// A placa não deu conta e o desenho baixou um degrau: diz uma vez por partida, sem parar nada.
const keeper = createQualityKeeper((name, fell) => {
  drawer.setQuality(name);
  if (!fell || !run || run.eased) return;
  run.eased = true;
  $('ajuste').hidden = false;
  setTimeout(() => { $('ajuste').hidden = true; }, 5000);
});

let wasAuto = store.prefs.auto;
function applyPrefs(prefs) {
  // trocado no meio da partida, vale na hora, e a lição recomeça no modo novo
  if (prefs.auto !== wasAuto && run) { sim.auto = prefs.auto; if (guide) guide = teach(); }
  wasAuto = prefs.auto;
  audio.setVolume(prefs);
  audio.setMuted(prefs.muted);
  drawer.setColorblind(prefs.colorblind);
  keeper.set(prefs.quality, prefs.autoQuality);
  scaleUi();
  meter.refresh();
}

// ---- console ----

const freshConfig = () => buildConfig(newProgress(), 'sapador', 1);

/// Para depurar e para os robôs. Partida começada por aqui não mexe no progresso salvo.
const debug = {
  mundo: () => sim.w, zumbis: () => sim.z, mouse, walking, H, Z,
  /// Partida nova, de propósito igual para a mesma semente.
  recomecar: (seed, config = freshConfig()) => startRun(config, { seed, practice: true }),
  /// jogo.avancar(600) simula 10 segundos de uma vez e desenha; para quando abre uma escolha de carta,
  /// a não ser que receba a carta a pegar: jogo.avancar(600, 0). Devolve quantos passos andou.
  avancar(n, carta) {
    if (!run) debug.recomecar();
    let i = 0;
    for (; i < n; i++) {
      while (sim.choosing && carta !== undefined) sim.choose(carta);
      if (carta !== undefined) chests = [];
      if (waiting()) break;
      step();
      sounds.flush(0, 0, log.ask);
    }
    show(performance.now() / 1000, Math.max(1, i), 1);
    if (ended()) endRun();
    return i;
  },
  /// Joga sozinho até `segundos` de partida, ou até `parar(mundo)` dar verdadeiro; deixa o jogo congelado.
  async robo(segundos, { estrategia = 'c', parar } = {}) {
    const { look, pickCard, strategies } = await import('./robo.mjs');
    if (!run) debug.recomecar();
    // os robôs jogam pelos botões
    sim.auto = false;
    const { prefer, make } = strategies[estrategia], think = make();
    let act;
    // o robô não segue dicas, e a trava do detonador o deixaria sem atirar
    guide = null; paused = true;
    for (let i = 0; sim.w[H.time] < segundos && !sim.w[H.over] && !parar?.(sim.w); i++) {
      while (sim.choosing) sim.choose(pickCard(sim, prefer));
      chests = [];
      if (i % 6 === 0) act = think(look(sim), sim.w);
      step({ ...act });
      sounds.flush(0, 0, log.ask);
    }
    debug.avancar(0);
    const w = sim.w;
    return { tempo: w[H.time], vida: w[H.hp], nivel: w[H.level], abates: w[H.kills], maior: w[H.best], fim: w[H.over], chefes: sim.result().bosses };
  },
  /// Joga como quem só faz o que as dicas mandam (novato.mjs), até `parar(dica)` ou `segundos`; congela no fim.
  async novato(parar = () => false, segundos = 60) {
    const { createNovice } = await import('./novato.mjs');
    if (!guide) debug.guia();
    const think = createNovice(Math.random);
    paused = true;
    while (guide && sim.w[H.time] < segundos && !sim.w[H.over] && !parar(guide.view, sim.w)) {
      while (sim.choosing) sim.choose(0);
      chests = [];
      step(think(sim, guide.view, STEP));
      sounds.flush(0, 0, log.ask);
    }
    debug.avancar(0);
    return { dica: guide?.view?.id ?? null, tempo: sim.w[H.time], maior: sim.w[H.best] };
  },
  /// Liga as dicas de primeira vez na partida atual, todas como não vistas.
  dicas() { if (!run) debug.recomecar(); return tips = createTips([], () => {}); },
  /// Marca a enciclopédia inteira como vista, ou volta ao zero. Mexe no progresso salvo.
  enciclopedia: (tudo = true) => store.updateProgress(p => ({ ...p, seen: tudo ? ENTRY_IDS : [] })),
  pausar: v => { paused = v; },
  /// O que os eventos pediram de som desde o começo: { eventos, sons, faltam }. jogo.sons.painel() mostra ao vivo.
  sons: Object.assign(() => log.report(), { painel: log.panel, limpar: log.clear }),
  /// Liga a partida guiada na partida atual, mesmo já aprendida.
  guia() { if (!run) debug.recomecar(); return guide = teach(); },
  /// Mostra a tela do baú com um item e um nível, sem mexer na partida.
  /// Em que segundo está a animação do baú aberto.
  tempoDoBau: () => chest.clock,
  /// Mostra um baú sem mexer na partida: jogo.bau([['saw', 3], ['luck', 1], ['missile', 'evolve']], true) é o de um chefe.
  /// Devolve a tela: `.at(2)` leva a animação ao segundo 2.
  bau(itens, chefe = false) { if (!run) debug.recomecar(); chests = [{ boss: chefe, drops: fakeDrops(itens) }]; chest.close(); debug.avancar(0); return chest; },
  /// O que a partida atual devolveria aos menus agora.
  resultado: () => run?.tally.result(sim) ?? sim.result(),
  /// Dá qualquer arma ou passiva na partida atual: jogo.dar('saw', 5), jogo.dar('saw', 5, true) já evoluída, jogo.dar({ saw: 5, loader: 1 }).
  /// Sem nada, devolve os id. A partida passa a ser de teste e não vale progresso.
  dar(item, nivel = 5, evoluida = false) {
    if (item === undefined) return ITEM_IDS;
    if (!run) debug.recomecar();
    run.practice = true; tips = finds = null;
    for (const [id, n] of Object.entries(typeof item === 'string' ? { [item]: nivel } : item)) {
      const i = ITEM_IDS.indexOf(id);
      if (i < 0) throw new RangeError(`item desconhecido: ${id}`);
      sim.w[H.items + i] = n;
      if (EVOLUTIONS[i]) sim.w[H.evolved + i] = evoluida ? 1 : 0;
    }
  },
  semfim: goEndless,
  escolher: pick,
};

try {
  const [res, art] = await Promise.all([fetch('zumbis.wasm'), loadArt()]);
  if (!res.ok) throw new Error(`zumbis.wasm respondeu ${res.status}`);
  sim = await Sim.create(await WebAssembly.compile(await res.arrayBuffer()), 1);
  drawer = createRenderer(tela, { ...optionsFromSim(sim), art });
  frames = new SimFrames(sim);
  const picture = createPortraits(art, () => store.prefs.colorblind);
  menus = createMenus({ root: $('menus'), store, picture, onPlay: config => startRun(config), onPrefs: applyPrefs });
  showcase = createShowcase({ sim, drawer, frames, menus, calm: () => store.prefs.calm, zoom: () => zoom });
  $('isca').querySelector('b').innerHTML = iconArt('bait');
  meter = createFpsMeter({ root: $('fps'), sim, drawer, prefs: () => store.prefs });
  applyPrefs(store.prefs);
  audio.unlockOn(window);
  if (new URLSearchParams(location.search).has('sons')) log.panel(true);
  listen();
  resize();
  menus.open();
  window.jogo = Object.assign(debug, { sim, menus, audio, store, desenho: drawer, fps: meter });
  requestAnimationFrame(frame);
} catch (err) {
  $('erro').hidden = false;
  // o módulo de desenho já explica o que houve com o navegador ou a placa
  $('erro').textContent = err.name === 'RenderError' ? err.message
    : `O jogo não carregou: ${err.message}. Abra a página por um servidor local, não pelo arquivo direto.`;
  console.error(err);
}
