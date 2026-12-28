// Som do Pavio Curto: é só este arquivo que a página do jogo importa.
//
//   import { createAudio } from './audio/audio.mjs';
//   const audio = createAudio();             // não faz som nem cria contexto ainda
//   audio.unlockOn(window);                  // liga no primeiro clique ou tecla
//   audio.play('explosion', { dx, dy, radius: 75 });
//   audio.frame({ horde, chain, mult, loops, music });     // uma vez por quadro
//
// A lista de eventos está em EVENTS; a API inteira, em notas/som-notas.md.
import { createEngine } from './engine.mjs';
export { EVENTS, LOOPS } from './sounds.mjs';
export { TIERS, VOICES, CEILING } from './engine.mjs';

const GESTURES = ['pointerdown', 'keydown'];
// o ouvido percebe volume em escala não linear: metade do controle soa perto da metade
const curve = v => v * v;

export function createAudio() {
  const volume = { master: 0.8, sfx: 1, bed: 1, music: 0.7 };
  let muted = false, paused = false, engine, ctx;

  const apply = () => engine?.setGains({ master: muted ? 0 : curve(volume.master), sfx: curve(volume.sfx), bed: curve(volume.bed), music: curve(volume.music) });
  const running = () => ctx?.state === 'running';

  /// Chame dentro de um gesto do usuário. Devolve se o som ficou ligado; sem Web Audio, o jogo segue mudo.
  async function unlock() {
    try {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'interactive' });
        engine = createEngine(ctx, { seed: 1 + Math.floor(Math.random() * 1e9) });
        engine.warm();
        apply();
        engine.pause(paused);
        // aba escondida não roda quadros, então o fundo ficaria preso tocando
        document.addEventListener('visibilitychange', () => document.hidden ? ctx.suspend() : ctx.resume());
      }
      if (ctx.state !== 'running') await ctx.resume();
    } catch (e) { console.warn('som indisponível:', e); }
    return running();
  }

  return {
    unlock,
    /// Liga o som no primeiro gesto feito em `target` e depois para de escutar.
    unlockOn(target = window) {
      const go = async () => { if (await unlock()) GESTURES.forEach(g => target.removeEventListener(g, go, true)); };
      GESTURES.forEach(g => target.addEventListener(g, go, true));
    },
    // com o contexto parado nada é agendado: senão tudo sairia de uma vez na volta
    play: (name, opts) => running() && engine.play(name, opts),
    chain(count, mult) { if (running()) engine.chain(count, mult); },
    frame(state) { if (running()) engine.frame(state); },
    // estas duas valem mesmo com o som parado, para ele voltar no estado certo
    pause(on = true) { paused = !!on; engine?.pause(paused); },
    reset() { paused = false; engine?.reset(); },

    /// Volumes de 0 a 1 (master, sfx, bed e music); passe só os que mudam. Nada é gravado: quem salva é o módulo de progresso.
    setVolume(v) {
      for (const k in volume) if (Number.isFinite(v[k])) volume[k] = Math.min(1, Math.max(0, v[k]));
      apply();
    },
    setMuted(on) { muted = !!on; apply(); },
    get volume() { return { ...volume }; },
    get muted() { return muted; },
    get running() { return running(); },
    /// Para a demonstração e para depurar: contagem de vozes e o nó de saída.
    get engine() { return engine; },
  };
}
