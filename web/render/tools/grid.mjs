// Folha com vários objetos, um por casa: node web/render/tools/grid.mjs <saida.png> <módulo> <prefixo|nome,nome> [giro] [escala] [casa]
import { writeFileSync } from 'node:fs';
import { Model, preview, render } from './sdf.mjs';
import { encodePng } from './png.mjs';
const [out, mod, pick, turn = 90, scale = 4, cell = 34, tilt = 0.55] = process.argv.slice(2), { LOOKS } = await import(mod);
const names = Object.keys(LOOKS).filter(n => pick === '*' ? !/[:]/.test(n) : pick.endsWith(':') ? n.startsWith(pick) : pick.split(',').includes(n)), per = 9, w = Math.round(cell * scale), rows = Math.ceil(names.length / per), W = w * per, H = w * rows, sheet = new Uint8Array(W * H * 4);
for (let i = 0; i < W * H; i++) sheet.set([58, 60, 66, 255], i * 4);
names.forEach((n, i) => { const m = new Model(); LOOKS[n].build(m, 'walk', 0); preview(sheet, W, render(m, turn * Math.PI / 180, { w: +cell, h: +cell, x: cell / 2, y: cell * 0.78 }, +scale, { tilt: +tilt }), (i % per) * w, ((i / per) | 0) * w); });
writeFileSync(out, encodePng(sheet, W, H, 4)); console.log(names.join(' '));
