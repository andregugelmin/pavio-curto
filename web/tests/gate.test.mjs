// node --test web/tests/gate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGate } from '../gate.mjs';

function make() {
  let t = 1000; const marks = [], gate = createGate({ now: () => t, changed: s => marks.push(s) });
  return { gate, marks, pass(ms) { t += ms; gate.tick(); } };
}
test('o aperto de antes da tela não vale nem depois da espera', () => {
  const { gate, pass } = make();
  gate.down('Mouse0'); gate.down('Enter');
  gate.close(); pass(2000);
  assert.equal(gate.allows('Mouse0'), false);
  assert.equal(gate.allows('Enter'), false);
  gate.down('Mouse0');
  assert.equal(gate.allows('Mouse0'), true);
});
test('o aperto durante a espera não vale, e o seguinte vale', () => {
  const { gate, pass, marks } = make();
  gate.close(); pass(200); gate.down('Digit1');
  assert.equal(gate.allows('Digit1'), false);
  pass(260);
  assert.equal(gate.allows('Digit1'), false);
  gate.down('Digit1');
  assert.equal(gate.allows('Digit1'), true);
  assert.deepEqual(marks, [true, false]);
});
test('quem segue clicando adia a tela, mas não para sempre', () => {
  const { gate, pass } = make();
  gate.close();
  let shut = 0;
  while (gate.shut) { gate.down('Mouse0'); pass(100); shut += 100; assert.ok(shut < 1500); }
  assert.ok(shut >= 1200);
});
test('trocar as cartas fecha de novo; voltar à partida abre na hora', () => {
  const { gate, pass } = make();
  gate.close(); pass(500); gate.down('KeyT');
  assert.equal(gate.allows('KeyT'), true);
  gate.close();
  assert.equal(gate.allows('KeyT'), false);
  gate.open(); gate.down('KeyW');
  assert.equal(gate.allows('KeyW'), true);
});
