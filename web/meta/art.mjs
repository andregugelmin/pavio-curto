// Desenhos dos menus e do painel: os ícones e retratos das folhas de render/art e os sinais em SVG.
import { FAMILIES, ITEMS } from './data.mjs';
import { faceStyle, iconStyle } from '../render/art.mjs';

const svg = (box, body, cls = '') => `<svg class="${cls}" viewBox="0 0 ${box} ${box}" aria-hidden="true">${body}</svg>`;

/// Sucata: uma porca.
export const scrapIcon = svg(20, '<path fill="currentColor" fill-rule="evenodd" d="M6 2h8l5 8-5 8H6l-5-8zM10 6.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z"/>', 'pc-icon');

const SHAPES = {
  detonator: '<path d="M10 2.5 18.5 17h-17z"/>',
  preparer: '<path d="M10 1.5 18.5 10 10 18.5 1.5 10z"/>',
  automatic: '<circle cx="10" cy="10" r="7.5"/>',
  passive: '<path d="M3 3h14v14H3z"/>',
};

/// Ícone de um item (ou de render/tools/things.mjs, EXTRA). Item que ainda não tem desenho mostra a forma da categoria.
export function iconArt(id, { evolved = false, cls = '' } = {}) {
  const style = iconStyle(id, evolved);
  if (style) return `<i class="pc-ico ${cls}" style="${style}" aria-hidden="true"></i>`;
  return `<i class="pc-ico sem ${cls}" aria-hidden="true">${svg(20, `<g fill="currentColor">${SHAPES[ITEMS[id]?.slot] ?? SHAPES.passive}</g>`)}</i>`;
}
export const itemLabel = id => `<span class="pc-item">${iconArt(id)}<span>${ITEMS[id].name}</span></span>`;

/// 'Passiva', ou 'Arma' e a família dela: nas cartas toda arma dispara sozinha, então a mão de origem não importa.
export const slotName = id => (ITEMS[id].slot === 'passive' ? 'Passiva' : `Arma, ${FAMILIES[ITEMS[id].family].name.toLowerCase()}`);

/// Retrato do personagem; o que ainda não foi liberado aparece só em silhueta.
export const portrait = (id, locked) => `<span class="pc-portrait${locked ? ' preso' : ''}" style="${faceStyle(id)}" aria-hidden="true"></span>`;

/// Pavio com `total` trechos, os primeiros `lit` já queimados. Mostra os níveis da oficina.
export const fuseBar = (lit, total) =>
  `<span class="pc-fuse" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${i < lit ? 'lit' : ''}"></i>`).join('')}</span>`;
