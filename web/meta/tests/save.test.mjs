import test from 'node:test';
import assert from 'node:assert/strict';
import { UPGRADES } from '../data.mjs';
import { applyResult, buyUpgrade, newProgress } from '../rules.mjs';
import { BACKUP_KEY, SAVE_KEY, SAVE_VERSION, SaveStore, cleanProgress, newPrefs, parseSave } from '../save.mjs';
import { fakeStorage, victory } from './helpers.mjs';

const saved = (progress, extra = {}) => JSON.stringify({ version: SAVE_VERSION, progress, prefs: newPrefs(), ...extra });

test('grava e lê de volta o mesmo progresso', () => {
  const storage = fakeStorage();
  const a = new SaveStore(storage);
  assert.equal(a.status, 'new');
  a.updateProgress(p => applyResult(p, victory()).progress);
  a.setPrefs({ bed: 0.25 });
  const b = new SaveStore(storage);
  assert.equal(b.status, 'ok');
  assert.deepEqual(b.progress, { ...a.progress, achievements: b.progress.achievements });
  assert.deepEqual([...b.progress.achievements].sort(), [...a.progress.achievements].sort());
  assert.equal(b.prefs.bed, 0.25);
});

test('texto ilegível começa do zero e guarda uma cópia', () => {
  for (const text of ['{quebrado', 'null', '[]', '7', '{"version":"1"}', '{"version":0}', '']) {
    const storage = fakeStorage({ [SAVE_KEY]: text });
    const s = new SaveStore(storage);
    assert.equal(s.status, 'corrupt', text);
    assert.deepEqual(s.progress, newProgress());
    assert.equal(storage.data.get(BACKUP_KEY), text);
  }
});

test('campo ruim volta ao padrão sem levar os outros junto', () => {
  const p = cleanProgress({ scrap: 120, upgrades: { hp: 99, blast: -3, cooldown: 'x', falsa: 2 }, achievements: ['demolicao', 'demolicao', 'inventada', 4],
    threat: 44, runs: null, records: { time: 300, kills: 'muitos' }, last: { character: 'geada', threat: 7 } });
  assert.equal(p.scrap, 120);
  assert.deepEqual(p.upgrades, { hp: 5, blast: 0, cooldown: 0, pickup: 0, reroll: 0 });
  assert.deepEqual(p.achievements, ['demolicao']);
  assert.deepEqual([p.threat, p.runs, p.records.time, p.records.kills], [10, 0, 300, 0]);
  // a Geada não está liberada, então a última escolha não vale
  assert.deepEqual(p.last, { character: 'sapador', threat: 7 });
  for (const raw of [undefined, null, [], 'x', { upgrades: null, records: 3, last: null }]) assert.deepEqual(cleanProgress(raw), newProgress());
});

test('migra passando por todas as versões e grava no formato novo', () => {
  const options = { version: 3, migrations: {
    1: d => ({ version: 2, progress: { ...d.progress, scrap: d.progress.sucata } }),
    2: d => ({ ...d, version: 3, progress: { ...d.progress, scrap: d.progress.scrap * 10 } }),
  } };
  const storage = fakeStorage({ [SAVE_KEY]: '{"version":1,"progress":{"sucata":7}}' });
  const s = new SaveStore(storage, options);
  assert.deepEqual([s.status, s.progress.scrap], ['migrated', 70]);
  const now = JSON.parse(storage.data.get(SAVE_KEY));
  assert.deepEqual([now.version, now.progress.scrap], [3, 70]);
  assert.equal(new SaveStore(storage, options).status, 'ok');
});

test('migração que falha conta como dado estragado', () => {
  assert.equal(parseSave('{"version":1}', { version: 2, migrations: { 1: () => { throw new Error('x'); } } }).status, 'corrupt');
  assert.equal(parseSave('{"version":1}', { version: 2, migrations: {} }).status, 'corrupt');
});

test('salvamento de versão mais nova não é sobrescrito, só apagado a pedido', () => {
  const text = saved({ scrap: 9 }, { version: SAVE_VERSION + 1 });
  const storage = fakeStorage({ [SAVE_KEY]: text });
  const s = new SaveStore(storage);
  s.updateProgress(p => ({ ...p, scrap: 50 }));
  assert.deepEqual([s.status, s.persistent, s.progress.scrap], ['future', false, 50]);
  assert.equal(storage.data.get(SAVE_KEY), text);
  s.eraseProgress();
  assert.equal(s.persistent, true);
  assert.equal(new SaveStore(storage).status, 'ok');
});

test('sem armazenamento o jogo segue em memória', () => {
  const blocked = () => { throw new Error('bloqueado'); };
  for (const storage of [blocked, fakeStorage({}, ['getItem']), fakeStorage({}, ['setItem']), undefined]) {
    const s = new SaveStore(storage);
    s.updateProgress(p => ({ ...p, scrap: 100 }));
    s.updateProgress(p => buyUpgrade(p, 'hp'));
    assert.deepEqual([s.progress.scrap, s.persistent], [100 - UPGRADES.hp.costs[0], false]);
    s.eraseProgress();
    assert.equal(s.progress.scrap, 0);
  }
});

test('duas abas não apagam o progresso uma da outra', () => {
  const storage = fakeStorage();
  const a = new SaveStore(storage), b = new SaveStore(storage);
  a.updateProgress(p => ({ ...p, scrap: p.scrap + 100 }));
  b.updateProgress(p => ({ ...p, scrap: p.scrap + 10 }));
  assert.equal(new SaveStore(storage).progress.scrap, 110);
});

test('apagar zera o progresso e mantém os volumes', () => {
  const storage = fakeStorage();
  const s = new SaveStore(storage);
  s.setPrefs({ master: 0.3 });
  s.updateProgress(p => ({ ...p, scrap: 500 }));
  s.eraseProgress();
  const again = new SaveStore(storage);
  assert.deepEqual([again.progress, again.prefs.master], [newProgress(), 0.3]);
});

test('volume fica entre 0 e 1', () => {
  const s = new SaveStore(fakeStorage());
  assert.deepEqual(s.setPrefs({ master: 7, sfx: -1, bed: NaN, panel: 9 }), { ...newPrefs(), master: 1, sfx: 0, bed: 1, panel: 1.5 });
});

test('sem som e menos piscadas são gravados, e valor inválido volta ao padrão', () => {
  const storage = fakeStorage();
  new SaveStore(storage).setPrefs({ muted: true, calm: true });
  const s = new SaveStore(storage);
  assert.deepEqual([s.prefs.muted, s.prefs.calm], [true, true]);
  assert.deepEqual([s.setPrefs({ muted: 1, calm: 'não' })].map(p => [p.muted, p.calm]), [[false, false]]);
});
