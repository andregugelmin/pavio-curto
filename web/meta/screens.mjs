// Telas de fora da partida. Não conhecem a simulação: recebem um elemento, o salvamento e o que fazer ao jogar.
//
//   const menus = createMenus({ root, store, onPlay: config => ..., onPrefs: prefs => ... });
//   menus.open();              // menu principal
//   menus.open('options', { back: () => ... });   // opções no meio da partida; `back` atende o Voltar
//   menus.open('codex', { back: () => ... });     // a enciclopédia, também no meio da partida
//   menus.finish(runResult);   // aplica o resultado da partida, salva e mostra a tela de resultado
import { ACHIEVEMENTS, CHARACTERS, ITEMS, THREATS, TIP_IDS, UPGRADES } from './data.mjs';
import { applyResult, buildConfig, buyUpgrade, canBuy, describe, formatNumber as num, formatTime, hasCharacter, MAX_THREAT, unlockedBy, upgradeCost } from './rules.mjs';
import { CODEX, ENTRY_IDS } from './codex.mjs';
import { CONTROLS, MANUAL, defaultKeys, keyName, rebind } from './controls.mjs';
import { fuseBar, iconArt, itemLabel, portrait, scrapIcon, slotName } from './art.mjs';
import { installNav } from './nav.mjs';

const VOLUMES = { master: 'Volume geral', sfx: 'Efeitos', bed: 'Som da horda', music: 'Música' };

/// Os liga e desliga, por grupo da tela de opções.
const SWITCHES = {
  sound: { muted: 'Sem som' },
  image: { autoQuality: 'Simplificar se a placa não der conta', calm: 'Reduzir piscadas e tremor', colorblind: 'Cores para daltônicos', fps: 'Medidor de FPS' },
  run: { auto: 'Ataque automático', autoPause: 'Pausar ao sair da janela', tips: 'Dicas na próxima partida' },
};

/// `render/renderer.mjs` (QUALITY) diz o que cada uma liga.
const QUALITIES = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };
/// O ícone de cada melhoria da oficina.
const UPGRADE_ICONS = { hp: 'vest', blast: 'powder', cooldown: 'fuse', pickup: 'magnet', reroll: 'luck' };

const NOTICES = {
  corrupt: 'O progresso salvo estava ilegível, então o jogo começou do zero. O arquivo antigo ficou guardado no navegador.',
  future: 'O progresso salvo é de uma versão mais nova do jogo. Recarregue a página para atualizar. Nada do que você fizer agora será salvo.',
  memory: 'O navegador não deixou salvar. O progresso vale só até você fechar esta página.',
};

const scrapAmount = n => `<span class="pc-scrap">${scrapIcon}<span>${num(n)}</span></span>`;
const reward = a => (a.scrap ? `${scrapIcon}<span>${num(a.scrap)} de sucata</span>`
  : a.unlocks.item ? itemLabel(a.unlocks.item) : `<span>${CHARACTERS[a.unlocks.character].name}</span>`);

/// Quanto falta, para as conquistas de um número só: "Seu recorde: 118". Null quando não há o que comparar.
function bestSoFar(progress, when) {
  const [[key, goal], more] = Object.entries(when), best = progress.records[key];
  if (more || !best || best >= goal) return null;
  return key === 'time' ? formatTime(best) : num(best);
}

function upgradeEffect(id, level) {
  const u = UPGRADES[id];
  if (u.bonus === 'rerolls') return `+${level} ${level === 1 ? 'troca' : 'trocas'} de cartas por partida`;
  const pct = Math.round(Math.abs(u.step) * 100) * level;
  return `${u.step < 0 ? '−' : '+'}${pct}% ${u.about}`;
}

/// `picture(look)` dá o endereço do retrato de um verbete, ou null; sem ela, a enciclopédia fica só com texto.
export function createMenus({ root, store, onPlay, onPrefs = () => {}, picture = () => null }) {
  let screen = null, choice = null, summary = null, leave = null, listening = null;
  root.classList.add('pc', 'pc-layer');
  root.hidden = true;
  root.innerHTML = '<main class="pc-screen"></main>'
    + '<dialog class="pc-dialog" aria-labelledby="pc-ask"><h2 id="pc-ask">Apagar todo o progresso?</h2>'
    + '<p>Sucata, melhorias, conquistas, personagens, ameaças e recordes voltam ao zero. Não dá para desfazer. As opções ficam como estão.</p>'
    + '<div class="pc-row"><button data-nav data-do="keep">Manter progresso</button><button data-nav data-do="erase" class="danger">Apagar progresso</button></div></dialog>';
  const view = root.querySelector('.pc-screen');
  const dialog = root.querySelector('dialog');

  const heading = (title, aside = '') =>
    `<header class="pc-head"><button data-nav data-do="menu" class="pc-back">Voltar</button><h1>${title}</h1>${aside}</header>`;

  const notice = () => {
    const key = NOTICES[store.status] ? store.status : store.persistent ? null : 'memory';
    return key ? `<p class="pc-notice" role="status">${NOTICES[key]}</p>` : '';
  };

  const SCREENS = {
    menu() {
      const p = store.progress;
      const entry = (go, label, note = '') => `<li><button data-nav data-do="${go}"><span>${label}</span><small>${note}</small></button></li>`;
      return `<h1 class="pc-title" aria-label="Pavio Curto"><span>Pavio</span><span>Curto</span></h1>
        <nav><ul class="pc-menu">
          ${entry('choose', 'Jogar')}
          ${entry('workshop', 'Oficina', scrapAmount(p.scrap))}
          ${entry('achievements', 'Conquistas', `${p.achievements.length} de ${ACHIEVEMENTS.length}`)}
          ${entry('codex', 'Enciclopédia', `${p.seen.length} de ${ENTRY_IDS.length}`)}
          ${entry('options', 'Opções')}
        </ul></nav>
        <p class="pc-foot">${p.runs ? `Recordes: ${formatTime(p.records.time)} de partida, ${num(p.records.kills)} abates, cadeia de ${num(p.records.bestChain)}` : 'A horda é o combustível.'}</p>
        ${notice()}`;
    },

    choose() {
      const p = store.progress;
      const cards = Object.entries(CHARACTERS).map(([id, c]) => {
        const open = hasCharacter(p, id);
        return `<li><button data-nav data-do="character" data-id="${id}" aria-pressed="${choice.character === id}" ${open ? '' : 'aria-disabled="true"'}>
          ${portrait(id, !open)}<strong>${c.name}</strong>
          ${open ? `<span class="pc-loadout">${c.items.map(itemLabel).join('')}</span><span>${c.trait}</span>`
            : `<span>Bloqueado. ${describe(unlockedBy('character', id).when)} para liberar.</span>`}</button></li>`;
      }).join('');
      const nodes = THREATS.map((t, i) => {
        const n = i + 1, open = n <= p.threat;
        return `<button data-nav data-do="threat" data-id="${n}" class="${n <= choice.threat ? 'lit' : ''}" aria-pressed="${choice.threat === n}"
          ${open ? '' : 'aria-disabled="true"'} aria-label="Ameaça ${n}, ${t.name}${open ? '' : ', bloqueada'}">${n}</button>`;
      }).join('');
      const active = THREATS.slice(choice.threat > 1 ? 1 : 0, choice.threat).reverse();
      return `${heading('Preparar partida')}
        <p class="pc-dim">${store.prefs.auto ? 'Os ataques saem sozinhos. Você cuida de onde pisa, da mira do ataque principal e da isca.' : 'Você começa só com o ataque do personagem. O resto do arsenal vem nas cartas, e dispara sozinho.'}</p>
        <ul class="pc-cast">${cards}</ul>
        <section class="pc-threat">
          <div><h2>Ameaça ${choice.threat}: ${THREATS[choice.threat - 1].name}</h2>
            <div class="pc-nodes">${nodes}</div>
            <p class="pc-dim">${p.threat < MAX_THREAT ? `Vença na ameaça ${p.threat} para liberar a ${p.threat + 1}.` : 'Todas as ameaças estão liberadas.'}
            ${choice.threat > 1 ? `Sucata +${(choice.threat - 1) * 10}%.` : ''}</p></div>
          <button data-nav data-first data-do="play" class="primary">Começar partida</button>
          <ul class="pc-rules">${active.map(t => `<li>${t.rule}</li>`).join('')}</ul>
        </section>`;
    },

    workshop() {
      const p = store.progress;
      const rows = Object.entries(UPGRADES).map(([id, u]) => {
        const level = p.upgrades[id], cost = upgradeCost(p, id), can = canBuy(p, id);
        const text = cost === null ? 'No máximo' : can ? `Comprar por ${scrapAmount(cost)}` : `${scrapAmount(cost)} <small>faltam ${num(cost - p.scrap)}</small>`;
        return `<li>${iconArt(UPGRADE_ICONS[id] ?? 'powder')}<div><h2>${u.name}</h2>
            <p>${level ? upgradeEffect(id, level) : 'Ainda sem melhoria'}${cost === null ? '' : ` <span class="pc-dim">Próximo nível: ${upgradeEffect(id, level + 1)}</span>`}</p></div>
          <div class="pc-level">${fuseBar(level, u.costs.length)}<span>${level} de ${u.costs.length}</span></div>
          <button data-nav data-do="buy" data-id="${id}" aria-label="${u.name}: ${cost === null ? 'no máximo' : `próximo nível custa ${cost} de sucata`}" ${can ? '' : 'aria-disabled="true"'}>${text}</button></li>`;
      }).join('');
      return `${heading('Oficina', `<div class="pc-wallet" aria-live="polite">${scrapAmount(p.scrap)}</div>`)}
        <p class="pc-dim">Melhorias valem em todas as partidas, com qualquer personagem.</p><ul class="pc-shop">${rows}</ul>`;
    },

    achievements() {
      const got = store.progress.achievements;
      const tiles = ACHIEVEMENTS.map(a => {
        const done = got.includes(a.id), best = done ? null : bestSoFar(store.progress, a.when);
        return `<li data-nav tabindex="0" class="${done ? 'done' : ''}"><strong>${a.name}</strong><span>${describe(a.when)}.${best ? ` Seu recorde: ${best}.` : ''}</span>
          <span class="pc-reward">${reward(a)}</span><span class="pc-mark">${done ? 'Feita' : 'Falta'}</span></li>`;
      }).join('');
      return `${heading('Conquistas', `<div class="pc-wallet">${got.length} de ${ACHIEVEMENTS.length}</div>`)}
        <p class="pc-dim">Cada condição precisa ser cumprida numa única partida.</p><ul class="pc-tiles">${tiles}</ul>`;
    },

    codex() {
      const seen = store.progress.seen;
      const groups = CODEX.map(g => {
        const tiles = g.entries.map(e => {
          const open = seen.includes(e.id);
          const art = open ? e.art.map(look => { if (look.item) return iconArt(look.item, { evolved: look.evolved }); const src = picture(look); return src ? `<img src="${src}" alt="">` : ''; }).join('') : '<b>?</b>';
          return `<li data-nav tabindex="0" class="${open ? 'done' : ''}"><div class="pc-art">${art}</div>
            <div><strong>${open ? e.name : 'Ainda não visto'}</strong><small>${e.hint}</small>${open ? `<p>${e.text}</p>` : ''}</div></li>`;
        }).join('');
        const n = g.entries.filter(e => seen.includes(e.id)).length;
        return `<section class="pc-codex"><h2>${g.name} <small>${n} de ${g.entries.length}</small></h2><p class="pc-dim">${g.about}</p><ul>${tiles}</ul></section>`;
      }).join('');
      return `${heading('Enciclopédia', `<div class="pc-wallet">${seen.length} de ${ENTRY_IDS.length}</div>`)}${groups}`;
    },

    options() {
      const sliders = Object.entries(VOLUMES).map(([id, label]) => {
        const v = Math.round(store.prefs[id] * 100);
        return `<label><span>${label}</span><input data-nav type="range" min="0" max="100" step="5" value="${v}" data-volume="${id}" style="--v:${v}%"><output>${v}%</output></label>`;
      }).join('');
      const switches = group => Object.entries(SWITCHES[group]).map(([id, label]) => {
        const on = store.prefs[id];
        return `<button data-nav data-do="toggle" data-id="${id}" class="pc-switch" role="switch" aria-checked="${on}"><span>${label}</span><span>${on ? 'Ligado' : 'Desligado'}</span></button>`;
      }).join('');
      const size = Math.round(store.prefs.panel * 100);
      const panel = `<label><span>Tamanho do painel</span><input data-nav type="range" min="80" max="150" step="5" value="${size}" data-panel style="--v:${(size - 80) / 0.7}%"><output>${size}%</output></label>`;
      const force = Math.round(store.prefs.shake * 100);
      const shake = `<label><span>Tremor da câmera</span><input data-nav type="range" min="0" max="100" step="5" value="${force}" data-shake style="--v:${force}%"><output>${force}%</output></label>`;
      const keys = Object.entries(CONTROLS).filter(([id]) => !store.prefs.auto || !MANUAL.includes(id)).map(([id, c]) => {
        const name = listening === id ? 'Aperte a nova tecla' : keyName(store.prefs.keys[id]);
        return `<button data-nav data-do="listen" data-id="${id}" class="pc-switch" aria-checked="${listening === id}"><span>${c.name}</span><span>${name}</span></button>`;
      }).join('');
      const quality = `<div class="pc-choice" role="group" aria-label="Qualidade do desenho"><span>Qualidade do desenho</span>${Object.entries(QUALITIES).map(([id, label]) =>
        `<button data-nav data-do="quality" data-id="${id}" aria-pressed="${store.prefs.quality === id}">${label}</button>`).join('')}</div>`;
      const page = `${heading('Opções')}<div class="pc-two"><div class="pc-stack"><section class="pc-options"><h2>Som</h2>${sliders}${switches('sound')}</section>
        <section class="pc-options"><h2>Imagem</h2>${quality}${panel}${shake}${switches('image')}</section></div>
        <div class="pc-stack"><section class="pc-options"><h2>Partida</h2>${switches('run')}
        <p class="pc-dim">${store.prefs.auto ? 'Os dois ataques saem sozinhos: o principal vai para onde você mira, o segundo cai na horda, numa direção sorteada.' : 'Cada ataque sai com o botão dele, na direção da mira.'}</p></section>
        <section class="pc-options"><h2>Controles</h2>${keys}
        <p class="pc-dim">Escolha um comando e aperte a tecla ou o botão do mouse. Esc cancela. As setas também andam, e Esc é sempre a pausa.</p>
        <button data-nav data-do="resetKeys">Voltar aos controles originais</button></section></div></div>`;
      // no meio da partida não se apaga o progresso
      return leave ? page : `${page}
        <section class="pc-options"><h2>Progresso</h2><p class="pc-dim">O progresso fica guardado só neste navegador.</p>
        <button data-nav data-do="ask" class="danger">Apagar progresso</button></section>${notice()}`;
    },

    result() {
      const { result: r, scrap, achievements, unlocked, records } = summary;
      const stat = (key, label, value) => `<div><dt>${label}</dt><dd>${value}</dd>${records.includes(key) ? '<dd class="pc-record">Recorde</dd>' : ''}</div>`;
      const line = (label, n) => (n ? `<tr><th scope="row">${label}</th><td>+${num(n)}</td></tr>` : '');
      const news = unlocked.map(({ kind, id }) => {
        if (kind === 'threat') return `<li><strong>Ameaça ${id}: ${THREATS[id - 1].name}</strong><span>${THREATS[id - 1].rule}</span></li>`;
        if (kind === 'character') return `<li>${portrait(id)}<strong>${CHARACTERS[id].name}</strong><span>Personagem. ${CHARACTERS[id].trait}</span></li>`;
        return `<li>${iconArt(id)}<strong>${ITEMS[id].name}</strong><span>${slotName(id)}</span></li>`;
      }).join('');
      const names = ACHIEVEMENTS.filter(a => achievements.includes(a.id)).map(a => a.name);
      return `<div class="pc-result ${r.won ? 'won' : ''}">
        <header><h1>${r.won ? 'O Colosso caiu' : r.quit ? 'Partida encerrada' : 'Você virou comida'}</h1>
          <p class="pc-dim">${CHARACTERS[r.character].name}, ameaça ${r.threat}, nível ${r.level}</p></header>
        <dl>${stat('time', 'Tempo', formatTime(r.time))}${stat('kills', 'Abates', num(r.kills))}${stat('bestChain', 'Maior cadeia', num(r.bestChain))}</dl>
        <div class="pc-columns">
          <section><h2>Sucata ganha</h2><table>
            ${line('Abates', scrap.kills)}${line('Maior cadeia', scrap.chain)}${line('Vitória', scrap.win)}${line(`Ameaça ${r.threat}`, scrap.threat)}${line('Cartas de sucata', scrap.cards)}${line('Conquistas', scrap.achievements)}
            <tr class="pc-total"><th scope="row">Total</th><td>${scrapAmount(scrap.total)}</td></tr></table>
            <p class="pc-dim">Você tem ${num(store.progress.scrap)} para gastar.</p></section>
          <section><h2>Liberado</h2>${news ? `${unlocked.some(u => ITEMS[u.id] && u.kind !== 'threat') ? '<p class="pc-dim">As armas e passivas já podem sair nas cartas da próxima partida.</p>' : ''}<ul class="pc-news">${news}</ul>` : '<p class="pc-dim">Nada novo desta vez.</p>'}
            ${names.length ? `<p class="pc-dim">${names.length === 1 ? 'Conquista' : 'Conquistas'}: ${names.join(', ')}.</p>` : ''}</section>
        </div>
        ${notice()}
        <div class="pc-row pc-actions"><button data-nav data-first data-do="play" class="primary">Jogar de novo</button>
          <button data-nav data-do="choose">Trocar personagem</button><button data-nav data-do="workshop">Oficina</button><button data-nav data-do="menu">Menu</button></div></div>`;
    },
  };

  /// Desenha a tela. Ao redesenhar a mesma, o foco volta ao mesmo botão; no menu, à opção de onde se veio.
  function draw(next) {
    const same = next === screen;
    const { do: act, id } = (same ? view.contains(document.activeElement) && document.activeElement.dataset : next === 'menu' && { do: screen }) || {};
    screen = next;
    root.hidden = false;
    root.dataset.screen = next;
    view.innerHTML = SCREENS[next]();
    if (!same) {
      root.scrollTop = 0;
      // a entrada da tela só toca quando ela muda, não quando se redesenha
      view.classList.remove('entra'); void view.offsetWidth; view.classList.add('entra');
    }
    const kept = act && [...view.querySelectorAll(`[data-do="${act}"]`)].find(el => el.dataset.id === id);
    (kept || view.querySelector('[data-first]') || view.querySelector('[data-nav]:not(.pc-back)'))?.focus({ preventScroll: true });
  }

  function hide() {
    listening = null;
    leave = null;
    if (dialog.open) dialog.close();
    root.hidden = true;
    view.innerHTML = '';
    screen = null;
  }

  function open(next = 'menu', { back = null } = {}) {
    if (!Object.hasOwn(SCREENS, next) || (next === 'result' && !summary)) throw new RangeError(`tela desconhecida: ${next}`);
    // a última escolha pode ter sumido se o progresso foi apagado, inclusive em outra aba
    if (next === 'choose') choice = { ...store.progress.last };
    leave = back;
    draw(next);
  }

  /// Fecha a tela atual: volta a quem a abriu ou ao menu principal.
  function close() {
    const back = leave;
    if (!back) { open('menu'); return; }
    hide();
    back();
  }

  const ACTIONS = {
    menu: close,
    choose: () => open('choose'),
    workshop: () => open('workshop'),
    achievements: () => open('achievements'),
    codex: () => open('codex'),
    options: () => open('options'),
    character: id => { choice.character = id; draw('choose'); },
    threat: id => { choice.threat = Number(id); draw('choose'); },
    toggle: id => {
      const on = !store.prefs[id];
      // ligar as dicas é querer ver todas de novo; desligar é não querer nenhuma
      onPrefs(store.setPrefs({ [id]: on, ...(id === 'tips' && { learned: on ? [] : TIP_IDS }) }));
      draw('options');
    },
    quality: id => { onPrefs(store.setPrefs({ quality: id })); draw('options'); },
    listen: id => { listening = id; draw('options'); },
    resetKeys: () => { onPrefs(store.setPrefs({ keys: defaultKeys() })); draw('options'); },
    buy: id => { store.updateProgress(p => buyUpgrade(p, id)); draw('workshop'); },
    play() {
      const { character, threat } = screen === 'choose' ? choice : store.progress.last;
      const config = buildConfig(store.progress, character, threat);
      store.updateProgress(p => ({ ...p, last: { character, threat } }));
      hide();
      onPlay(config);
    },
    ask: () => { dialog.showModal(); dialog.querySelector('[data-do="keep"]').focus(); },
    keep: () => dialog.close(),
    erase() { dialog.close(); store.eraseProgress(); summary = null; open('menu'); },
  };

  root.addEventListener('click', ev => {
    const el = ev.target.closest('[data-do]');
    if (el && el.getAttribute('aria-disabled') !== 'true') ACTIONS[el.dataset.do](el.dataset.id);
  });
  root.addEventListener('input', ev => {
    const el = ev.target, id = 'panel' in el.dataset ? 'panel' : 'shake' in el.dataset ? 'shake' : el.dataset.volume;
    if (!id) return;
    const v = Number(el.value);
    el.style.setProperty('--v', `${(v - el.min) / (el.max - el.min) * 100}%`);
    el.nextElementSibling.textContent = `${v}%`;
    onPrefs(store.setPrefs({ [id]: v / 100 }));
  });

  // ---- trocar uma tecla: a próxima tecla ou botão é a resposta, e não vale para mais nada ----
  function bind(code) {
    const id = listening;
    listening = null;
    if (code !== 'Escape') onPrefs(store.setPrefs({ keys: rebind(store.prefs.keys, id, code) }));
    draw('options');
  }
  const swallow = ev => { ev.preventDefault(); ev.stopImmediatePropagation(); };
  addEventListener('keydown', ev => { if (listening) { swallow(ev); if (!ev.repeat) bind(ev.code); } }, true);
  addEventListener('mousedown', ev => {
    if (!listening) return;
    swallow(ev);
    bind(`Mouse${ev.button}`);
    // o clique que completa este aperto não pode acionar o botão que está embaixo
    addEventListener('click', swallow, true);
    addEventListener('mouseup', () => setTimeout(() => removeEventListener('click', swallow, true)), { once: true, capture: true });
  }, true);

  installNav({
    scope: () => (root.hidden ? null : dialog.open ? dialog : view),
    back: () => { if (dialog.open) dialog.close(); else if (screen !== 'menu') close(); },
  });

  return {
    open,
    hide,
    get visible() { return !root.hidden; },
    /// A tela aberta, ou null.
    get screen() { return screen; },
    /// Chame uma vez por partida: cada chamada paga a sucata de novo.
    finish(runResult) {
      let done;
      store.updateProgress(p => { done = applyResult(p, runResult); return done.progress; });
      summary = done.summary;
      draw('result');
      return summary;
    },
  };
}
