// O que fere o jogador é reconhecido, medido e mostrado: node --test web/tests/danger.test.mjs
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES, createDanger } from '../danger.mjs';
import { EVENT, H, HARMS } from '../sim.mjs';
import { broken, close, open, options, run, until } from './navegador.mjs';

/// Uma simulação de mentira: só o que danger.mjs lê.
const fake = (w = {}, harm = []) => {
  const world = []; Object.assign(world, { [H.hp]: 100, [H.hpMax]: 100, [H.px]: 0, [H.py]: 0, [H.inFire]: 0, [H.inGoo]: 0, [H.over]: 0, [H.nboss]: 0, [H.steps]: 0 });
  for (const k in w) world[H[k]] = w[k];
  let events = [];
  return { w: world, harm: () => harm, eachEvent: fn => events.forEach(e => fn(...e)), step(danger, list = []) { events = list; world[H.steps]++; for (const e of list) if (e[0] === EVENT.hurt) world[H.hp] -= e[3]; danger.listen(this); return danger.view(this); } };
};
const hurt = v => [EVENT.hurt, 0, 0, v, 0];

test('cada fonte tem nome, e a pior é a mostrada', () => {
  for (const id of HARMS) assert.ok(SOURCES[id], id);
  const of = (list, w, harm) => { const d = createDanger(); return fake(w, harm).step(d, list).source; };
  assert.equal(of([hurt(6)], {}, [{ source: 'spit', damage: 6 }]), 'spit');
  assert.equal(of([hurt(6), hurt(1)], {}, [{ source: 'boss', damage: 6 }, { source: 'contact', damage: 1 }]), 'boss');
  assert.equal(of([hurt(6)], { inFire: 1 }, [{ source: 'spit', damage: 6 }]), 'groundFire');
  assert.equal(of([hurt(6)]), 'other', 'dano que a simulação não nomeou');
  assert.equal(of([], { inFire: 1 }), 'groundFire', 'avisa antes do dano');
  assert.equal(of([], { inGoo: 1 }), 'goo');
  assert.equal(of([]), null);
  assert.equal(of([hurt(50)], { over: 1 }), null);
});
test('o aviso cresce com a velocidade da perda e some depois', () => {
  const lose = v => { const d = createDanger(), s = fake(); let view; for (let i = 0; i < 40; i++) view = s.step(d, [hurt(v)]); return view; };
  const slow = lose(0.05), fast = lose(0.5);
  assert.ok(slow.pain < fast.pain && fast.falling && !slow.falling);
  const d = createDanger(), s = fake(); let view = s.step(d, [hurt(20)]);
  assert.ok(view.lag > view.hp, 'a barra mostra de onde caiu');
  for (let i = 0; i < 90; i++) view = s.step(d);
  assert.deepEqual([view.source, view.pain, view.lag === view.hp], [null, 0, true]);
});
test('vida baixa vale até curar', () => {
  const d = createDanger(), s = fake({ hp: 29 });
  for (let i = 0; i < 300; i++) assert.equal(s.step(d).low, true);
  s.w[H.hp] = 31;
  assert.equal(s.step(d).low, false);
});

before(open, { timeout: 60000 });
after(close);
const SCENE = `(({ kind, tame, hp = 100, calm = false }) => {
  jogo.recomecar(7); jogo.avancar(30, 0);
  const s = jogo.sim, w = s.w, H = jogo.H, p = s.sections.puddles, x = w[H.px], y = w[H.py];
  w[H.hp] = hp; w[p.count] = 0;
  if (kind !== undefined) { w.set([x, y, 9, 90, kind, -1, tame], p.base); w[p.count] = 1; }
  jogo.avancar(20, 0);
  const shown = id => { const e = document.getElementById(id); return !e.hidden && getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0.05; };
  // quanto da borda da poça está com o branco ou o vermelho de perigo, lido do que foi desenhado
  const tela = document.getElementById('tela'), c = document.createElement('canvas'); c.width = tela.width; c.height = tela.height;
  const g = c.getContext('2d'); jogo.avancar(0); g.drawImage(tela, 0, 0);
  const z = Math.max(tela.width / s.info.viewW, tela.height / s.info.viewH); let hits = 0;
  for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36; let hit = false;
    for (let r = 78; r < 98 && !hit; r++) { const [R, G, B] = g.getImageData(tela.width / 2 + Math.cos(a) * r * z, tela.height / 2 + Math.sin(a) * r * z, 1, 1).data; hit = R > 190 && G > 165 && B > 150; }
    hits += hit; }
  return { edge: hits / 72, danger: shown('dano'), kind: document.getElementById('dano').className, text: document.querySelector('#dano strong').textContent, border: shown('ferido'), weak: document.getElementById('fraco').classList.contains('ligado'), life: w[H.hp] };
})`;
const scene = opts => run(`${SCENE}(${JSON.stringify(opts)})`);

test('na página: o fogo que fere tem borda de perigo e aviso; o do próprio jogador, não', options, async () => {
  const bad = await scene({ kind: 2, tame: 0 });
  assert.ok(bad.edge > 0.7, `borda ${bad.edge}`);
  assert.deepEqual([bad.danger, bad.border, bad.text], [true, true, 'Fogo no chão: saia!']);
  assert.match(bad.kind, /groundFire/);
  const own = await scene({ kind: 2, tame: 1 });
  assert.ok(own.edge < 0.3, `borda ${own.edge}`);
  assert.deepEqual([own.danger, own.border, own.life], [false, false, 100]);
});
test('na página: a gosma avisa que prende, sem sinal de dano', options, async () => {
  const goo = await scene({ kind: 4, tame: 0 });
  assert.deepEqual([goo.danger, goo.border, goo.text], [true, false, 'Gosma: você está lento']);
});
test('na página: vida baixa fica na tela, e nada pulsa com piscadas reduzidas', options, async () => {
  const low = await scene({ hp: 25 });
  assert.deepEqual([low.weak, low.danger, low.border], [true, true, false]);
  assert.equal((await scene({ hp: 60 })).weak, false);
  const still = await run(`(() => { const all = ['fraco', 'vida'].map(id => document.getElementById(id)); all.push(document.querySelector('#dano svg')); document.getElementById('dano').className = 'groundFire';
    for (const id of ['fraco', 'vida', 'dano']) document.getElementById(id).classList.add('calmo'); document.getElementById('fraco').classList.add('ligado'); document.getElementById('vida').classList.add('caindo'); document.getElementById('dano').hidden = false;
    return all.map(e => getComputedStyle(e).animationName); })()`);
  assert.deepEqual(still, ['none', 'none', 'none']);
});
test('na página: a fonte que a simulação diz é a que aparece', options, async t => {
  const got = await run(`(() => { jogo.recomecar(7); const s = jogo.sim, w = s.w, H = jogo.H; w[H.time] = 400; let n = 0;
    for (; n < 1800 && !s.harm().length && !w[H.over]; n++) { jogo.avancar(1, 0); w[H.inFire] = 0; }
    jogo.avancar(0); return { n, harm: s.harm(), text: document.querySelector('#dano strong').textContent, kind: document.getElementById('dano').className }; })()`);
  if (!got.harm.length) return t.skip('este zumbis.wasm ainda não diz a fonte do dano');
  assert.equal(got.kind.split(' ')[0], got.harm[0].source);
});
test('nada quebrou na página', options, () => assert.deepEqual(broken, []));
