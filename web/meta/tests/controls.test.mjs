import test from 'node:test';
import assert from 'node:assert/strict';
import { canBind, cleanKeys, defaultKeys, keyName, rebind } from '../controls.mjs';
import { CODEX, ENTRY_IDS } from '../codex.mjs';
import { discover, newProgress } from '../rules.mjs';
import { cleanProgress, SaveStore } from '../save.mjs';
import { fakeStorage } from './helpers.mjs';

test('trocar para uma tecla ocupada inverte as duas, e nenhuma se perde', () => {
  const k = rebind(defaultKeys(), 'bait', 'KeyW');
  assert.deepEqual([k.bait, k.up], ['KeyW', 'Space']);
  assert.equal(new Set(Object.values(k)).size, Object.keys(defaultKeys()).length);
});

test('Esc, Ctrl e as teclas que o navegador usa não entram', () => {
  for (const code of ['Escape', 'ControlLeft', 'AltRight', 'F1', 'F5', 'F6', 'F10', 'F11', 'F12', 'Tab', '', undefined]) assert.equal(canBind(code), false, code);
  assert.deepEqual(rebind(defaultKeys(), 'bait', 'Escape'), defaultKeys());
  assert.ok(canBind('KeyF') && canBind('Mouse1') && canBind('ShiftLeft') && canBind('F3'));
});

test('controles salvos com repetição ou lixo voltam ao padrão', () => {
  assert.deepEqual(cleanKeys({ up: 'KeyS' }), defaultKeys());
  assert.deepEqual(cleanKeys(null), defaultKeys());
  assert.equal(cleanKeys({ bait: 'KeyQ', up: 7 }).bait, 'KeyQ');
  // salvo antes de existir o medidor
  const { meter, ...before } = defaultKeys();
  assert.deepEqual(cleanKeys({ ...before, bait: 'KeyE' }), { ...before, bait: 'KeyE', meter });
});

test('controles e dicas vistas sobrevivem a fechar o jogo', () => {
  const storage = fakeStorage();
  const s = new SaveStore(storage);
  s.setPrefs({ keys: rebind(s.prefs.keys, 'fire', 'KeyJ'), learned: ['ice', 'ice', 3] });
  const again = new SaveStore(storage);
  assert.deepEqual([again.prefs.keys.fire, again.prefs.learned], ['KeyJ', ['ice']]);
});

test('nomes de tecla', () => {
  assert.deepEqual(['KeyW', 'Digit4', 'Space', 'Mouse2', 'Numpad5'].map(keyName), ['W', '4', 'Espaço', 'Botão direito', 'Num 5']);
});

test('a enciclopédia não repete verbete, e o que foi visto fica guardado', () => {
  assert.equal(new Set(ENTRY_IDS).size, ENTRY_IDS.length);
  assert.equal(CODEX.find(g => g.id === 'reactions').entries.length, 7);
  const p = discover(discover(newProgress(), ['oil', 'tar']), ['tar']);
  assert.deepEqual(p.seen, ['oil', 'tar']);
  assert.equal(discover(p, ['oil']), p);
  assert.deepEqual(cleanProgress({ seen: ['tar', 'nada', 'tar'] }).seen, ['tar']);
  assert.deepEqual(cleanProgress({}).seen, []);
});
