// Gera a arte do jogo: node web/render/tools/bake.mjs [horde,world,icons]
// Escreve web/render/art/*.png e web/render/art/atlas.mjs. Meio minuto a um minuto com 12 núcleos.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { Model, preview, render, V, TILT } from './sdf.mjs';
import { encodePng } from './png.mjs';
import { LOOKS as HORDE } from './horde.mjs';
import { LOOKS as CAST } from './cast.mjs';
import * as T from './things.mjs';

const OUT = new URL('../art/', import.meta.url);
const HALF = Math.PI, clean = x => Math.max(0, Math.min(1, x));
const things = (map, scale) => Object.entries(map).map(([name, v]) => ({ name, build: typeof v === 'function' ? v : v.build, dirs: v.dirs ?? 1, scale, full: true, anims: { still: 1 } }));

/// O que entra em cada folha. `dirs` cobre meia volta, de baixo para cima pela direita; a outra metade é espelhada.
const SHEETS = {
  horde: Object.entries(HORDE).map(([name, l]) => ({ name, build: l.build, size: l.size, dirs: name === 'nest' ? 1 : 5,
    scale: { fat: 1.7, nest: 1.5, butcher: 1.35, hive: 1.35, colossus: 1.3 }[name] ?? 2, anims: { walk: 8, attack: 3, die: 4 } })),
  world: [
    ...Object.entries(CAST).map(([name, l]) => ({ name, build: l.build, size: l.size, dirs: 9, scale: 2.2, anims: { walk: 8, die: { n: 5, dirs: 5 } } })),
    ...Object.entries(T.WEAPONS).map(([id, build]) => ({ name: `hand:${id}`, build, size: 1.12, dirs: 17, scale: 2.2, anims: { still: 1 } })),
    ...things(T.THINGS, 2.4), ...things(Object.fromEntries(Object.entries(T.SCENERY).map(([k, v]) => [`s:${k}`, v])), 1.5),
  ],
};
const ICON = 112, FACE = { w: 200, h: 240 };
const iconList = [...Object.entries(T.ITEMS), ...Object.entries(T.EVOLVED).map(([k, v]) => [`${k}+`, v]), ...Object.entries(T.EXTRA)];

function jobs(sheet) {
  if (sheet === 'icons') return [...iconList.map(([name], i) => ({ sheet, icon: i })), ...Object.keys(CAST).map(name => ({ sheet, face: name }))];
  const all = [];
  SHEETS[sheet].forEach((l, look) => { for (const [anim, a] of Object.entries(l.anims)) { const n = a.n ?? a, dirs = a.dirs ?? l.dirs; for (let d = 0; d < dirs; d++) for (let f = 0; f < n; f++) all.push({ sheet, look, anim, d, f, n, dirs }); } });
  return all;
}

/// O menor quadro onde a figura cabe com folga, pelas peças que ela tem.
function room(model, angle, tilt = TILT) {
  const ca = Math.cos(angle), sa = Math.sin(angle), box = [1e9, 1e9, -1e9, -1e9];
  for (const p of model.prims) { const X = p.c[0] * ca - p.c[1] * sa, Y = p.c[0] * sa + p.c[1] * ca, y = Y * Math.sin(tilt) - p.c[2] * Math.cos(tilt), r = p.reach + 5; box[0] = Math.min(box[0], X - r); box[1] = Math.min(box[1], y - r); box[2] = Math.max(box[2], X + r); box[3] = Math.max(box[3], y + r); }
  return box;
}

function draw(job) {
  if (job.sheet === 'icons') return job.face ? face(job.face) : icon(iconList[job.icon][1]);
  const l = SHEETS[job.sheet][job.look], m = new Model(), t = job.anim === 'walk' ? job.f / job.n : (job.f + 1) / job.n;
  m.place({ scale: l.size ?? 1 }, mm => l.build(mm, job.anim, t));
  const angle = job.dirs === 1 ? Math.PI / 2 : Math.PI / 2 - (l.full ? job.d / job.dirs * 2 : job.d / (job.dirs - 1)) * HALF;
  const b = room(m, angle), s = l.scale, x = Math.ceil(-b[0] * s / 2) * 2, y = Math.ceil(-b[1] * s / 2) * 2, w = x + Math.ceil(b[2] * s / 2) * 2, h = y + Math.ceil(b[3] * s / 2) * 2;
  const img = render(m, angle, { w: w / s, h: h / s, x: x / s, y: y / s }, s, l.name.startsWith('s:') ? { ink: 0.6 } : {});
  // corta o vazio, sem perder o halo que serve ao contorno de estado; em passos pares, porque a normal tem metade do tamanho
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (img.normal[(j * w + i) * 3 + 2] > 40) { x0 = Math.min(x0, i); y0 = Math.min(y0, j); x1 = Math.max(x1, i + 1); y1 = Math.max(y1, j + 1); }
  x0 &= ~1; y0 &= ~1; x1 = Math.min(w, (x1 + 1) & ~1); y1 = Math.min(h, (y1 + 1) & ~1);
  const cw = x1 - x0, ch = y1 - y0, color = new Uint8Array(cw * ch * 4), normal = new Uint8Array(cw * ch / 4 * 3);
  for (let j = 0; j < ch; j++) color.set(img.color.subarray(((j + y0) * w + x0) * 4, ((j + y0) * w + x1) * 4), j * cw * 4);
  for (let j = 0; j < ch / 2; j++) for (let i = 0; i < cw / 2; i++) for (let c = 0; c < 3; c++) { let v = 0; for (const [a, e] of [[0, 0], [1, 0], [0, 1], [1, 1]]) v += img.normal[((y0 + j * 2 + e) * w + x0 + i * 2 + a) * 3 + c]; normal[(j * cw / 2 + i) * 3 + c] = v / 4; }
  return { color, normal, w: cw, h: ch, left: x - x0, top: y - y0 };
}

/// Ícone com a luz já pintada: lateral quente e contraluz fria.
function lit(img) {
  const out = new Uint8Array(img.w * img.h * 4);
  for (let i = 0; i < img.w * img.h; i++) {
    const nx = img.normal[i * 3] / 127.5 - 1, ny = img.normal[i * 3 + 1] / 127.5 - 1, k = 0.92 + 0.5 * (-0.55 * nx - 0.7 * ny), back = Math.max(0, 0.8 * nx + 0.45 * ny - 0.35) * 0.5, body = img.normal[i * 3 + 2] > 140 ? 1 : 0;
    [[1.04, 0.35], [1, 0.45], [0.94, 0.7]].forEach(([warm, cold], c) => { out[i * 4 + c] = Math.min(255, img.color[i * 4 + c] * k * warm + body * back * cold * 255); });
    out[i * 4 + 3] = img.color[i * 4 + 3];
  }
  return { w: img.w, h: img.h, color: out };
}
function icon(build) {
  const m = new Model(); build(m, 'walk', 0);
  const angle = 1.22, tilt = 0.5, b = [1e9, 1e9, -1e9, -1e9], small = 1.5, r = room(m, angle, tilt), w = r[2] - r[0], h = r[3] - r[1];
  // primeiro pequeno, só para achar o tamanho certo
  const probe = render(m, angle, { w, h, x: -r[0], y: -r[1] }, small, { tilt });
  for (let i = 0; i < probe.w * probe.h; i++) if (probe.color[i * 4 + 3] > 20) { const x = (i % probe.w) / small + r[0], y = ((i / probe.w) | 0) / small + r[1]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x + 1 / small); b[3] = Math.max(b[3], y + 1 / small); }
  const side = Math.max(b[2] - b[0], b[3] - b[1]) * 1.05, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, scale = ICON / side;
  return lit(render(m, angle, { w: side, h: side, x: side / 2 - cx, y: side / 2 - cy }, scale, { tilt, ink: 2.6 / scale, crease: 1 }));
}
const HANDS = { sapador: 'missile', piromaniaca: 'flame', eletricista: 'tesla', geada: 'mortar' };
function face(name) {
  const m = new Model(), scale = 7.2;
  CAST[name].build(m, 'walk', 0.25);
  m.place({ to: [11, 1.5, 15], turn: { yaw: 0.28, pitch: -0.42 } }, () => T.WEAPONS[HANDS[name]](m));
  return lit(render(m, 1.12, { w: FACE.w / scale, h: FACE.h / scale, x: FACE.w / scale / 2 - 1, y: FACE.h / scale * 1.27 }, scale, { tilt: 0.3, ink: 0.42, crease: 0.9 }));
}

// ---- montagem ----

function assemble(sheet, list, results) {
  const WIDTH = sheet === 'horde' ? 4096 : 2048, blocks = {};
  list.forEach((job, i) => { const l = SHEETS[sheet][job.look], key = `${l.name}/${job.anim}`; blocks[key] ??= [i, l.anims[job.anim].dirs ?? l.dirs, job.n, l.scale]; });
  // encaixe no ponto mais baixo do perfil, dos altos para os baixos; dois pontos de folga entre os quadros
  const sky = new Int32Array(WIDTH / 2), spots = [];
  let H = 0;
  for (const i of results.map((_, i) => i).sort((p, q) => results[q].h - results[p].h || results[q].w - results[p].w)) {
    const c = results[i], n = c.w / 2 + 1;
    let best = 1e9, at = 0;
    for (let x = 0; x + n <= sky.length; x++) { let y = 0; for (let k = 0; k < n; k++) if (sky[x + k] > y) { y = sky[x + k]; if (y >= best) break; } if (y < best) { best = y; at = x; } }
    spots[i] = [at * 2, best]; sky.fill(best + c.h + 2, at, at + n); H = Math.max(H, best + c.h + 2);
  }
  H = (H + 7) & ~7;
  const color = new Uint8Array(WIDTH * H * 4), normal = new Uint8Array(WIDTH * H / 4 * 3);
  for (let i = 0; i < WIDTH * H / 4; i++) normal[i * 3] = normal[i * 3 + 1] = 128;
  const cells = results.flatMap((c, i) => {
    const [x, y] = spots[i];
    for (let j = 0; j < c.h; j++) color.set(c.color.subarray(j * c.w * 4, (j + 1) * c.w * 4), ((y + j) * WIDTH + x) * 4);
    for (let j = 0; j < c.h / 2; j++) normal.set(c.normal.subarray(j * c.w / 2 * 3, (j + 1) * c.w / 2 * 3), ((y / 2 + j) * WIDTH / 2 + x / 2) * 3);
    return [x, y, c.w, c.h, c.left, c.top];
  });
  const kb = (name, data) => { writeFileSync(new URL(name, OUT), data); return `${name} ${(data.length / 1e6).toFixed(1)} MB`; };
  console.log(`${WIDTH}x${H}`, kb(`${sheet}.png`, encodePng(color, WIDTH, H, 4)), kb(`${sheet}-n.png`, encodePng(normal, WIDTH / 2, H / 2, 3)));
  return { w: WIDTH, h: H, blocks, cells };
}
function strip(name, cells, per) {
  const { w, h } = cells[0], W = w * per, H = h * Math.ceil(cells.length / per), out = new Uint8Array(W * H * 4);
  cells.forEach((c, i) => { for (let j = 0; j < h; j++) out.set(c.color.subarray(j * w * 4, (j + 1) * w * 4), ((((i / per) | 0) * h + j) * W + (i % per) * w) * 4); });
  const png = encodePng(out, W, H, 4);
  writeFileSync(new URL(name, OUT), png); console.log(name, `${W}x${H}`, `${(png.length / 1e6).toFixed(2)} MB`);
}

if (!isMainThread) parentPort.on('message', ({ i, job }) => { const r = draw(job), send = [r.color.buffer]; if (r.normal) send.push(r.normal.buffer); parentPort.postMessage({ i, r }, send); });
else {
  mkdirSync(OUT, { recursive: true });
  const file = new URL('atlas.mjs', OUT), was = existsSync(file) ? (await import(file)).ATLAS : {}, want = (process.argv[2] ?? 'horde,world,icons').split(','), atlas = { ...was };
  for (const sheet of want) {
    const list = jobs(sheet), results = [], started = performance.now(); let next = 0, done = 0;
    await new Promise((ok, fail) => { for (let k = 0; k < Math.min(12, Math.max(1, availableParallelism() - 4)); k++) {
      const w = new Worker(new URL(import.meta.url)), give = () => { if (next < list.length) { w.postMessage({ i: next, job: list[next] }); next++; } else w.terminate(); };
      w.on('error', fail); w.on('message', ({ i, r }) => { results[i] = r; if (++done === list.length) ok(); give(); }); give();
    } });
    console.log(`${sheet}: ${list.length} quadros em ${((performance.now() - started) / 1000).toFixed(1)} s`);
    if (sheet === 'icons') {
      const n = iconList.length, faces = results.slice(n);
      strip('icons.png', results.slice(0, n), 8); strip('cast.png', faces, faces.length);
      atlas.icons = { size: ICON, cols: 8, names: iconList.map(([k]) => k) }; atlas.cast = { ...FACE, names: Object.keys(CAST) };
    } else atlas[sheet] = assemble(sheet, list, results);
  }
  writeFileSync(file, `// Gerado por ../tools/bake.mjs: não edite. blocks: primeiro quadro, direções, quadros, pontos por unidade. cells, seis por quadro: x, y, largura, altura, pés (x, y).\nexport const ATLAS = ${JSON.stringify(atlas).replace(/"((?:horde|world|icons|cast))":/g, '\n  "$1":').replace(/\],"/g, '],\n    "')};\n`);
}
