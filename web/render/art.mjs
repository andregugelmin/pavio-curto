// As folhas de arte (geradas por tools/bake.mjs) e como achar um quadro nelas.
import { ATLAS } from './art/atlas.mjs';

const at = name => new URL(`./art/${name}`, import.meta.url).href;

async function picture(name) {
  const res = await fetch(at(name));
  if (!res.ok) throw new Error(`${name} respondeu ${res.status}`);
  return createImageBitmap(await res.blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
}

/// Carrega as folhas do mundo. Chame uma vez, antes de `createRenderer`.
export async function loadArt() {
  const [horde, hordeN, world, worldN] = await Promise.all(['horde.png', 'horde-n.png', 'world.png', 'world-n.png'].map(picture));
  return { horde: { color: horde, normal: hordeN, ...ATLAS.horde }, world: { color: world, normal: worldN, ...ATLAS.world } };
}

/// Estilo CSS que mostra o ícone de um item; sem desenho para ele, o da categoria serve.
export function iconStyle(id, evolved = false) {
  const { names, cols } = ATLAS.icons, rows = Math.ceil(names.length / cols);
  let i = evolved ? names.indexOf(`${id}+`) : -1;
  if (i < 0) i = names.indexOf(id);
  if (i < 0) return null;
  return `background:url('${at('icons.png')}') ${(i % cols) / (cols - 1) * 100}% ${((i / cols) | 0) / (rows - 1) * 100}% / ${cols * 100}% ${rows * 100}% no-repeat`;
}
export function faceStyle(id) {
  const { names } = ATLAS.cast, i = names.indexOf(id);
  return i < 0 ? null : `background:url('${at('cast.png')}') ${i / (names.length - 1) * 100}% 0 / ${names.length * 100}% 100% no-repeat`;
}
