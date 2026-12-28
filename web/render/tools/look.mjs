// Folha de conferência: node web/render/tools/look.mjs <saida.png> <aparência,...> [animação:quadros ...] [--zoom 3] [--dirs 0,1,2]
import { writeFileSync } from 'node:fs';
import { Model, preview, render } from './sdf.mjs';
import { encodePng } from './png.mjs';

const argv = process.argv.slice(2), opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i < 0 ? d : argv.splice(i, 2)[1]; };
const zoom = Number(opt('zoom', 2)), scale = Number(opt('scale', 2)), dirs = opt('dirs', '0,1,2,3,4').split(',').map(Number), mod = opt('de', './people.mjs');
const { LOOKS } = await import(mod);
const [out, names, ...anims] = argv, list = names === 'todos' ? Object.keys(LOOKS) : names.split(',');
const frames = (anims.length ? anims : ['walk:1']).flatMap(a => { const [n, k = 1] = a.split(':'); return Array.from({ length: +k }, (_, i) => [n, n === 'walk' ? i / k : (i + (k > 1 ? 1 : 0)) / k]); });
const TINTS = [[0.62, 0.3, 0.28], [0.3, 0.42, 0.6], [0.62, 0.55, 0.3], [0.45, 0.35, 0.55]];
const size = Math.max(...list.map(n => (LOOKS[n].size ?? 1) * (LOOKS[n].cell ?? 58))), cw = Math.ceil(size * scale * zoom), cols = frames.length * dirs.length;
const W = cw * cols, H = cw * list.length, sheet = new Uint8Array(W * H * 4);
for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0, k = ((x / 24 | 0) + (y / 24 | 0)) & 1; sheet.set([52 + k * 4, 54 + k * 4, 60 + k * 4, 255], i * 4); }
const t0 = performance.now();
list.forEach((name, row) => { const L = LOOKS[name], s = L.size ?? 1; frames.forEach(([anim, t], f) => dirs.forEach((d, k) => {
  const m = new Model(); m.place({ scale: s }, mm => L.build(mm, anim, t));
  const a = [Math.PI / 2, Math.PI / 4, 0, -Math.PI / 4, -Math.PI / 2][d];
  preview(sheet, W, render(m, a, { w: size, h: size, x: size / 2, y: size * 0.74 }, scale), (f * dirs.length + k) * cw, row * cw, { zoom, tint: TINTS[row % 4] });
})); });
writeFileSync(out, encodePng(sheet, W, H, 4));
console.log(`${W}x${H}, ${((performance.now() - t0) / list.length / cols).toFixed(0)} ms por quadro`);
