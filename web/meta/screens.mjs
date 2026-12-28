// Telas de fora da partida. Não conhecem a simulação: recebem um elemento, o salvamento e o que fazer ao jogar.
//
//   const menus = createMenus({ root, store, onPlay: config => ..., onPrefs: prefs => ... });
//   menus.open();              // menu principal
//   menus.open('options', { back: () => ... });   // opções no meio da partida; `back` atende o Voltar
//   menus.finish(runResult);   // aplica o resultado da partida, salva e mostra a tela de resultado
import { ACHIEVEMENTS, CHARACTERS, THREATS, UPGRADES } from './data.mjs';
import { applyResult, buildConfig, buyUpgrade, canBuy, describe, formatNumber as num, formatTime, hasCharacter, MAX_THREAT, unlockedBy, upgradeCost } from './rules.mjs';
import { createHorde, fuseBar, itemLabel, portrait, scrapIcon, slotName } from './art.mjs';
import { installNav } from './nav.mjs';

const VOLUMES = { master: 'Volume geral', sfx: 'Efeitos', bed: 'Som da horda' };

const SWITCHES = { muted: 'Sem som', calm: 'Reduzir piscadas e tremor', tips: 'Dicas na próxima partida' };

const NOTICES = {
  corrupt: 'O progresso salvo estava ilegível, então o jogo começou do zero. O arquivo antigo ficou guardado no navegador.',
  future: 'O progresso salvo é de uma versão mais nova do jogo. Recarregue a página para atualizar. Nada do que você fizer agora será salvo.',
  memory: 'O navegador não deixou salvar. O progresso vale só até você fechar esta página.',
};

const scrapAmount = n => `<span class="pc-scrap">${scrapIcon}<span>${num(n)}</span></span>`;
const reward = a => (a.scrap ? `${scrapIcon}<span>${num(a.scrap)} de sucata</span>`
  : a.unlocks.item ? itemLabel(a.unlocks.item) : `<span>${CHARACTERS[a.unlocks.character].name}</span>`);

function upgradeEffect(id, level) {
  const u = UPGRADES[id];
  if (u.bonus === 'rerolls') return `+${level} ${level === 1 ? 'rerrolagem' : 'rerrolagens'} por partida`;
  const pct = Math.round(Math.abs(u.step) * 100) * level;
  return `${u.step < 0 ? '−' : '+'}${pct}% ${u.about}`;
}

export function createMenus({ root, store, onPlay, onPrefs = () => {} }) {
  let screen = null, choice = null, summary = null, leave = null;
  root.classList.add('pc', 'pc-layer');
  root.hidden = true;
  root.innerHTML = '<canvas class="pc-horde" aria-hidden="true"></canvas><main class="pc-screen"></main>'
    + '<dialog class="pc-dialog" aria-labelledby="pc-ask"><h2 id="pc-ask">Apagar todo o progresso?</h2>'
    + '<p>Sucata, melhorias, conquistas, personagens, ameaças e recordes voltam ao zero. Não dá para desfazer. Os volumes ficam como estão.</p>'
    + '<div class="pc-row"><button data-nav data-do="keep">Manter progresso</button><button data-nav data-do="erase" class="danger">Apagar progresso</button></div></dialog>';
  const view = root.querySelector('.pc-screen');
  const dialog = root.querySelector('dialog');
  const horde = createHorde(root.querySelector('.pc-horde'));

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
      return `<h1 class="pc-title">Pavio<br>Curto</h1>
        <nav><ul class="pc-menu">
          ${entry('choose', 'Jogar')}
          ${entry('workshop', 'Oficina', scrapAmount(p.scrap))}
          ${entry('achievements', 'Conquistas', `${p.achievements.length} de ${ACHIEVEMENTS.length}`)}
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
        return `<li><div><h2>${u.name}</h2>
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
        const done = got.includes(a.id);
        return `<li data-nav tabindex="0" class="${done ? 'done' : ''}"><strong>${a.name}</strong><span>${describe(a.when)}.</span>
          <span class="pc-reward">${reward(a)}</span><span class="pc-mark">${done ? 'Feita' : 'Falta'}</span></li>`;
      }).join('');
      return `${heading('Conquistas', `<div class="pc-wallet">${got.length} de ${ACHIEVEMENTS.length}</div>`)}
        <p class="pc-dim">Cada condição precisa ser cumprida numa única partida.</p><ul class="pc-tiles">${tiles}</ul>`;
    },

    options() {
      const sliders = Object.entries(VOLUMES).map(([id, label]) => {
        const v = Math.round(store.prefs[id] * 100);
        return `<label><span>${label}</span><input data-nav type="range" min="0" max="100" step="5" value="${v}" data-volume="${id}" style="--v:${v}%"><output>${v}%</output></label>`;
      }).join('');
      const switches = Object.entries(SWITCHES).map(([id, label]) => {
        const on = store.prefs[id];
        return `<button data-nav data-do="toggle" data-id="${id}" class="pc-switch" role="switch" aria-checked="${on}"><span>${label}</span><span>${on ? 'Ligado' : 'Desligado'}</span></button>`;
      }).join('');
      const page = `${heading('Opções')}<section class="pc-options">${sliders}${switches}</section>`;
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
        return `<li><strong>${itemLabel(id)}</strong><span>${slotName(id)}</span></li>`;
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
          <section><h2>Liberado</h2>${news ? `<ul class="pc-news">${news}</ul>` : '<p class="pc-dim">Nada novo desta vez.</p>'}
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
      if (next === 'menu') horde.start(); else horde.stop();
    }
    const kept = act && [...view.querySelectorAll(`[data-do="${act}"]`)].find(el => el.dataset.id === id);
    (kept || view.querySelector('[data-first]') || view.querySelector('[data-nav]:not(.pc-back)'))?.focus({ preventScroll: true });
  }

  function hide() {
    leave = null;
    horde.stop();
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
    options: () => open('options'),
    character: id => { choice.character = id; draw('choose'); },
    threat: id => { choice.threat = Number(id); draw('choose'); },
    toggle: id => { onPrefs(store.setPrefs({ [id]: !store.prefs[id] })); draw('options'); },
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
    const id = ev.target.dataset.volume;
    if (!id) return;
    const v = Number(ev.target.value);
    ev.target.style.setProperty('--v', `${v}%`);
    ev.target.nextElementSibling.textContent = `${v}%`;
    onPrefs(store.setPrefs({ [id]: v / 100 }));
  });
  installNav({
    scope: () => (root.hidden ? null : dialog.open ? dialog : view),
    back: () => { if (dialog.open) dialog.close(); else if (screen !== 'menu') close(); },
  });

  return {
    open,
    hide,
    get visible() { return !root.hidden; },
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
