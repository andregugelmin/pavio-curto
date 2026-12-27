// Roda a simulação sem navegador: node web/smoke.mjs
// O jogador fica parado sem atirar, para medir a horda crescendo e o buffer de zumbis dobrando.
import { readFileSync } from 'node:fs';

const bytes = readFileSync(new URL('./zumbis.wasm', import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const e = instance.exports;
e.__wasm_call_ctors();

const wl = e.zb_world_len();
const ZS = e.zb_zombie_stride();
const ncell = e.zb_ncell();
const wp = e.blood_alloc(wl * 4, 16) >>> 0;
let cap = 0, zp = 0, gp = 0, grows = 0;

function grow(n) {
  const nzp = e.blood_alloc(n * ZS * 4, 16) >>> 0;
  const ngp = e.blood_alloc((ncell + n) * 4, 16) >>> 0;
  if (zp) {
    new Float32Array(e.memory.buffer, nzp, cap * ZS).set(new Float32Array(e.memory.buffer, zp, cap * ZS));
    e.blood_free(zp, cap * ZS * 4);
    e.blood_free(gp, (ncell + cap) * 4);
    grows++;
  }
  zp = nzp; gp = ngp; cap = n;
}

grow(4096);
e.zb_init(wp, wl, 42);
const world = () => new Float32Array(e.memory.buffer, wp, wl);

const frames = 60 * 300;
let worst = 0;
const t0 = performance.now();
for (let i = 0; i < frames; i++) {
  if (cap - world()[7] < 1024) grow(cap * 2);
  const a = performance.now();
  e.zb_tick(wp, wl, zp, cap * ZS, gp, ncell + cap, 0, 0, 800, 450, 0, 0, 1 / 60);
  worst = Math.max(worst, performance.now() - a);
  if ((i + 1) % (60 * 60) === 0) {
    const w = world();
    console.log(`${(i + 1) / 60}s: ${w[7]} zumbis vivos, ${w[4]} nascidos, capacidade ${cap}`);
  }
}
const w = world();
console.log(`media ${((performance.now() - t0) / frames).toFixed(3)} ms/quadro, pior ${worst.toFixed(2)} ms, buffer dobrou ${grows}x, fim de jogo ${w[19]}`);
