// O que aponta para o mapa, em HTML por cima do desenho: setas na borda para o que está fora da tela,
// recargas em volta do cursor, onde o segundo ataque cai e o alvo da partida guiada.
import { H, ELITES } from './sim.mjs';

const $ = id => document.getElementById(id);
const MARGIN = 44;

/// O que ganha seta. A forma também muda, para não depender só da cor.
const POINTERS = {
  kit: { label: 'Kit', color: '#f2f2ea', icon: '<path fill="#d63a3c" d="M8 3h4v5h5v4h-5v5H8v-5H3V8h5z"/>' },
  chest: { label: 'Baú', color: '#f0c040', icon: '<path fill="#5a3d08" d="M2 4h16v5H2zM2 11h6v2h4v-2h6v6H2z"/>' },
  boss: { label: 'Chefe', color: '#ff3d3d', icon: '<path fill="#2a0505" d="M3 2l3 5h8l3-5 1 11-5 5H7l-5-5zM6 10l4 2-4 1zM14 10l-4 2 4 1z"/>' },
  elite: { label: 'Elite', color: '#ff6b63', icon: '<path fill="#3a0a08" d="M3 3l4 4h6l4-4v9l-4 5H7l-4-5zM6 9v3h3zM14 9v3h-3z"/>' },
};

// os três arcos do cursor: esquerdo o detonador, direito o preparador, embaixo a isca. No ataque automático o preparador
// não sai para onde se mira, e o arco dele some: a recarga fica no painel, e um círculo no chão diz onde ele cai
const R = 21, ARC = 100, LENGTH = R * ARC * Math.PI / 180;
const arc = (name, from) => {
  const at = d => `${(R * Math.cos(d * Math.PI / 180)).toFixed(2)} ${(R * Math.sin(d * Math.PI / 180)).toFixed(2)}`;
  const d = `M${at(from)}A${R} ${R} 0 0 1 ${at(from + ARC)}`;
  return `<path class="sombra" d="${d}"/><path class="${name}" d="${d}" stroke-dasharray="${LENGTH} ${LENGTH}"/>`;
};

export function createMarkers() {
  const root = $('marcas');
  root.innerHTML = `<svg id="mira" viewBox="-28 -28 56 56">${arc('fogo', 160)}${arc('preparo', -80)}${arc('isca', 40)}<circle class="ponto" r="2.6"/></svg><div id="alvo" hidden></div><div id="pes" hidden></div>`;
  const aim = $('mira'), feet = $('pes'), goal = $('alvo'), arcs = ['fogo', 'preparo', 'isca'].map(c => ({ el: aim.querySelector(`.${c}`), max: 1, was: 0, shown: -1 }));
  const pool = [], bars = [], falls = [];

  function recharge(i, left) {
    const a = arcs[i];
    // a recarga cheia muda com nível e passivas: vale a maior desde o último uso
    if (left > a.was) a.max = left;
    a.was = left;
    const part = left > 0 ? Math.round((1 - left / a.max) * 50) / 50 : 1;
    if (part === a.shown) return;
    a.shown = part;
    a.el.style.strokeDashoffset = LENGTH * (1 - part);
    a.el.classList.toggle('pronto', part === 1);
  }

  function point(i, kind, x, y, angle) {
    let el = pool[i];
    if (!el) { el = pool[i] = document.createElement('div'); el.className = 'seta'; root.append(el); }
    if (el.dataset.kind !== kind) {
      const k = POINTERS[kind];
      el.dataset.kind = kind;
      el.style.setProperty('--cor', k.color);
      el.innerHTML = `<i></i><svg viewBox="0 0 20 20">${k.icon}</svg><span>${k.label}</span>`;
    }
    el.hidden = false;
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    el.firstElementChild.style.transform = `rotate(${angle.toFixed(3)}rad)`;
    // o nome fica do lado contrário ao da ponta
    el.classList.toggle('acima', Math.sin(angle) > 0.5);
  }

  /// O círculo de onde o segundo ataque automático vai cair, do arremesso até um instante depois de chegar.
  function landing(sim, camera, scale, cx, cy) {
    const { w } = sim, s = sim.sections.throws, now = w[H.time];
    for (const f of falls) f.held = false;
    for (let i = 0; sim.auto && i < w[s.count]; i++) {
      const o = s.base + i * s.stride;
      // os respingos e quiques saem de onde o primeiro caiu: o círculo já está lá
      if (w[o + 5] !== sim.prepItem || w[o + 7] > 0) continue;
      const x = w[o] + w[o + 2] * w[o + 4], y = w[o + 1] + w[o + 3] * w[o + 4];
      let f = falls.find(f => f.until > now && Math.hypot(f.x - x, f.y - y) < 3);
      if (!f) {
        f = falls.find(f => !(f.until > now));
        if (!f) { falls.push(f = { el: document.createElement('div') }); f.el.className = 'queda'; root.append(f.el); }
        Object.assign(f, { x, y, r: sim.stat(sim.prepItem, sim.level(sim.prepItem), 0) });
      }
      f.until = now + 0.6;
      f.held = true;
    }
    for (const f of falls) {
      f.el.hidden = !(f.until > now);
      if (f.el.hidden) continue;
      const r = f.r * scale;
      f.el.style.opacity = f.held ? 1 : ((f.until - now) / 0.6).toFixed(2);
      f.el.style.width = f.el.style.height = `${(r * 2).toFixed(0)}px`;
      f.el.style.transform = `translate(${(cx + (f.x - camera.x) * scale - r).toFixed(1)}px, ${(cy + (f.y - camera.y) * scale - r).toFixed(1)}px)`;
    }
  }

  /// Nome do modificador e vida em cima de cada elite à vista. A simulação já traz a lista pronta.
  function elites(sim, camera, scale, cx, cy) {
    const { w } = sim, s = sim.sections.elites;
    let n = 0;
    for (let i = 0; i < w[s.count]; i++) {
      const o = s.base + i * s.stride, dx = (w[o] - camera.x) * scale, dy = (w[o + 1] - camera.y) * scale;
      if (Math.abs(dx) > cx || Math.abs(dy) > cy) continue;
      let el = bars[n];
      if (!el) { el = bars[n] = document.createElement('div'); el.className = 'vida-elite'; el.innerHTML = '<div><span></span><i><b></b></i></div>'; root.append(el); }
      n++;
      const [name, bar] = el.firstElementChild.children, text = ELITES[w[o + 5]] ?? 'Elite';
      if (name.textContent !== text) name.textContent = text;
      bar.firstElementChild.style.width = `${Math.max(0, w[o + 2] / w[o + 3] * 100).toFixed(1)}%`;
      el.hidden = false;
      el.style.transform = `translate(${(cx + dx).toFixed(1)}px, ${(cy + dy - 44 * scale).toFixed(1)}px)`;
    }
    for (let i = n; i < bars.length; i++) bars[i].hidden = true;
  }

  return {
    reset() { for (const a of arcs) Object.assign(a, { max: 1, was: 0, shown: -1 }); goal.hidden = true; for (const f of falls) { f.until = -1; f.el.hidden = true; } },

    /// `scale`: pixels de CSS por unidade do mapa. `things`: [{ kind, x, y }] no mapa. `target`: { x, y, r } ou null.
    /// `aimed`: o ponto do chão sob a mira (aim.mjs); sobre um corpo, um anel nos pés dele diz quem vai levar o tiro.
    update(sim, { scale, camera, mouse, aimed, things, target }) {
      const { w } = sim, W = innerWidth, HH = innerHeight;
      aim.style.transform = `translate(${mouse.sx - 28}px, ${mouse.sy - 28}px)`;
      aim.classList.toggle('automatica', !!sim.auto);
      aim.classList.toggle('travada', !!aimed?.body);
      feet.hidden = !aimed?.body;
      if (aimed?.body) {
        const r = (aimed.radius + 5) * scale, x = W / 2 + (aimed.x - camera.x) * scale, y = HH / 2 + (aimed.y - camera.y) * scale;
        feet.style.width = `${(r * 2).toFixed(0)}px`; feet.style.height = `${(r * 1.24).toFixed(0)}px`;
        feet.style.transform = `translate(${(x - r).toFixed(1)}px, ${(y - r * 0.62).toFixed(1)}px)`;
      }
      recharge(0, w[H.fireCd]); recharge(1, w[H.prepCd]); recharge(2, w[H.baitCd]);

      const panels = things.length ? [$('esquerda'), $('direita')].map(el => el.getBoundingClientRect()) : [];
      // o contador da cadeia e o aviso ocupam o meio, em cima
      for (const id of things.length ? ['cadeia', 'aviso'] : []) if (!$(id).hidden) panels.push({ left: W / 2 - 170, right: W / 2 + 170, bottom: $(id).getBoundingClientRect().bottom });
      const boss = things.length && $('chefes').firstChild ? $('chefes').getBoundingClientRect() : null;
      let n = 0;
      const cx = W / 2, cy = HH / 2;
      for (const t of things) {
        const dx = (t.x - camera.x) * scale, dy = (t.y - camera.y) * scale;
        if (Math.abs(dx) < cx && Math.abs(dy) < cy) continue;
        // anda do centro até a borda, na direção da coisa; em cima desvia da barra de XP
        const k = Math.min((cx - MARGIN) / Math.abs(dx), (cy - MARGIN - 20) / Math.abs(dy));
        let x = cx + dx * k, y = cy + dy * k;
        // em cima há painel e contador: a seta desce para baixo deles
        for (const box of panels) if (x > box.left - 24 && x < box.right + 24 && y < box.bottom + 30) y = box.bottom + 30;
        if (boss && x > boss.left - 24 && x < boss.right + 24 && y > boss.top - 30) y = boss.top - 30;
        point(n++, t.kind, x, y, Math.atan2(dy, dx));
      }
      for (let i = n; i < pool.length; i++) pool[i].hidden = true;

      elites(sim, camera, scale, cx, cy);
      landing(sim, camera, scale, cx, cy);

      goal.hidden = !target;
      if (target) {
        const r = target.r * scale;
        goal.style.width = goal.style.height = `${(r * 2).toFixed(0)}px`;
        goal.style.transform = `translate(${(cx + (target.x - camera.x) * scale - r).toFixed(1)}px, ${(cy + (target.y - camera.y) * scale - r).toFixed(1)}px)`;
      }
    },
  };
}
