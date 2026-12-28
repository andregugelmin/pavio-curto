// node --test web/tests/guide.test.mjs   (SEMENTES=40 para mais partidas, DETALHE=1 para ver cada uma)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim, H, STEP } from '../sim.mjs';
import { createGuide, GOAL } from '../guide.mjs';
import { createAutoGuide } from '../autoguide.mjs';
import { createNovice } from '../novato.mjs';
import { buildConfig, newProgress } from '../meta/rules.mjs';

const module = await WebAssembly.compile(readFileSync(new URL('../zumbis.wasm', import.meta.url)));
const SEEDS = Number(process.env.SEMENTES ?? 20);

/// Segundos até a primeira cadeia de 25, ou null se não saiu em um minuto.
async function firstChain(seed, character, guided, auto) {
  const sim = await Sim.create(module, seed, { ...buildConfig(newProgress(), character, 1), auto });
  let s = seed * 7919 % 2147483647;
  const rnd = () => (s = s * 48271 % 2147483647) / 2147483647;
  const think = createNovice(rnd), guide = guided ? (auto ? createAutoGuide : createGuide)(sim) : null, path = [];
  while (sim.w[H.time] < 60 && !sim.w[H.over]) {
    while (sim.choosing) sim.choose(Math.floor(rnd() * 3));
    const act = think(sim, guide ? guide.view : undefined, STEP);
    if (guide?.locked && act.fire) { act.fire = false; guide.refuse(); }
    sim.step(act);
    guide?.update(act);
    const id = guide?.view?.id;
    if (id && id !== path.at(-1)?.[0]) path.push([id, +sim.w[H.time].toFixed(1)]);
    if (sim.w[H.best] >= GOAL) return { at: sim.w[H.time], path };
  }
  return { at: null, path, best: sim.w[H.best], over: sim.w[H.over] };
}

for (const auto of [true, false]) for (const character of ['sapador', 'piromaniaca']) {
  test(`quem segue as dicas faz uma cadeia de 25 no primeiro minuto: ${character}, ${auto ? 'automático' : 'botões'}`, async t => {
    const runs = [], alone = [];
    for (let seed = 1; seed <= SEEDS; seed++) { runs.push(await firstChain(seed, character, true, auto)); alone.push(await firstChain(seed, character, false, auto)); }
    if (process.env.DETALHE) for (const r of runs) t.diagnostic(JSON.stringify(r));
    const sorted = list => list.filter(r => r.at).map(r => r.at).sort((a, b) => a - b), times = sorted(runs);
    const line = l => `${l.length} de ${SEEDS}, mediana ${l[l.length >> 1]?.toFixed(1)} s, pior ${l.at(-1)?.toFixed(1)} s`;
    t.diagnostic(`com guia: ${line(times)}; sem guia: ${line(sorted(alone))}`);
    assert.ok(times.length >= SEEDS * 0.9);
  });
}
