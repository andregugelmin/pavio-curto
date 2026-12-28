import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameLog, possibleFps } from '../fps.mjs';

const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) < e, `${a} não é ${b}`);

test('média, mínimo e 1% pior saem dos quadros da janela', () => {
  const log = createFrameLog();
  for (let i = 0; i < 1000; i++) log.push(i % 100 === 50 ? 50 : 10, 2, 3, 1, 1);
  const r = log.read(1e6);
  assert.equal(r.n, 1000);
  near(r.frame, 10.4); near(r.fps, 1000 / 10.4); near(r.min, 20); near(r.low, 20); near(r.worst, 50);
  near(r.sim, 2); near(r.draw, 3); near(r.rest, 1); near(r.steps, 1);
});

test('o que passou da janela não conta, e o vetor dá a volta', () => {
  const log = createFrameLog();
  for (let i = 0; i < 9000; i++) log.push(100, 0, 0, 0, 0);
  for (let i = 0; i < 100; i++) log.push(10, 0, 0, 0, 0);
  near(log.read(1000).fps, 100);
  assert.equal(log.read(1e9).n, 4096);
  log.clear();
  assert.deepEqual([log.read(1000).n, log.read(1000).fps, log.read(1000).low], [0, 0, 0]);
});

test('no gráfico um engasgo ocupa o tempo que durou e não muda de tamanho ao andar', () => {
  const log = createFrameLog(), bars = new Float32Array(100);
  let now = 5000;
  const push = ms => { now += ms; log.push(ms, 0, 0, 0, 0); };
  for (let i = 0; i < 100; i++) push(10);
  push(200);
  for (let i = 0; i < 30; i++) {
    push(10);
    const wide = log.columns(bars, 1000, now).filter(v => v === 200).length;
    assert.ok(wide === 20 || wide === 21, `${wide} colunas`);
  }
});

test('o FPS possível é o do mais lento entre processador e placa', () => {
  assert.deepEqual([possibleFps(2, 0), possibleFps(2, 4), possibleFps(5, 4), possibleFps(0, 4)], [500, 250, 200, 0]);
});
