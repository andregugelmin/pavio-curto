// Verificação sem ouvido: toca tudo num OfflineAudioContext e mede o que saiu.
import { createEngine, TIERS, VOICES, CEILING, tierFreq } from './engine.mjs';
import { EVENTS, LOOPS, REEL } from './sounds.mjs';
import { makeWave, random } from './wave.mjs';
import { THEMES, energy } from './tune.mjs';

const RATE = 48000;
const db = x => x > 0 ? 20 * Math.log10(x) : -Infinity;

/// Toca `script(add)` — add(instante, engine => ...) — com um quadro de jogo a cada 1/60 s.
/// `live: true` monta os nós aos poucos, como no jogo, e mede quanto custa; sem isso tudo é montado antes,
/// o que pesa várias vezes mais e só serve quando nada é desligado no meio: desconectar vale desde o começo.
async function render(seconds, script, { state = () => ({}), limiter = true, gains, live = false } = {}) {
  const list = [];
  script((at, run) => list.push({ at, run }));
  for (let i = 0; i < seconds * 60; i++) list.push({ at: i / 60, run: e => e.frame(state(i / 60)) });
  list.sort((a, b) => a.at - b.at);
  const setup = () => {
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
    let t = 0, k = 0;
    const engine = createEngine(ctx, { now: () => t, limiter });
    if (gains) engine.setGains(gains);
    return { ctx, engine, until(x) { for (; k < list.length && list[k].at < x; k++) { t = Math.max(ctx.currentTime, list[k].at); list[k].run(engine); } } };
  };
  // ensaio: pede as amostras que este roteiro usa e espera ficarem prontas, como já estão numa partida em curso
  const trial = setup();
  trial.until(Infinity);
  await trial.engine.bank.idle();

  const { ctx, engine, until } = setup(), slices = [], STEP = 0.1;
  let mark = 0;
  if (live) {
    for (let i = 1; i < seconds / STEP; i++) ctx.suspend(i * STEP).then(() => { slices.push(performance.now() - mark); until((i + 1) * STEP); mark = performance.now(); ctx.resume(); });
    until(STEP);
  } else until(Infinity);
  mark = performance.now();
  const buffer = await ctx.startRendering();
  slices.push(performance.now() - mark);
  // custo no pior segundo e na média, em fração do tempo real
  let worst = 0;
  for (let i = 0; i + 10 <= slices.length; i++) worst = Math.max(worst, slices.slice(i, i + 10).reduce((a, b) => a + b) / 1000);
  return { L: buffer.getChannelData(0), R: buffer.getChannelData(1), stats: engine.stats, music: engine.music, cost: slices.reduce((a, b) => a + b) / 1000 / seconds, worst };
}

function measure({ L, R }, from = 0, to = L.length / RATE) {
  let peak = 0, sum = 0, bent = 0, bad = 0, left = 0, right = 0, end = 0;
  const a = Math.floor(from * RATE), b = Math.min(L.length, Math.floor(to * RATE));
  for (let i = a; i < b; i++) {
    const m = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    if (!Number.isFinite(m)) bad++;
    if (m > peak) peak = m;
    if (m > 0.6) bent++;
    if (m > 0.001) end = i;
    left += L[i] ** 2; right += R[i] ** 2; sum += (L[i] ** 2 + R[i] ** 2) / 2;
  }
  return { peak, rms: Math.sqrt(sum / (b - a)), bent: bent / (b - a), bad, left, right, energy: sum / RATE, end: end / RATE };
}

/// Força de uma frequência num trecho com janela de Hann (Goertzel), 1 = seno de amplitude 1.
function strength({ L, R }, from, seconds, f) {
  const n = Math.floor(seconds * RATE), a = Math.floor(from * RATE), c = 2 * Math.cos(2 * Math.PI * f / RATE);
  let s1 = 0, s2 = 0;
  for (let i = 0; i < n; i++) {
    const x = ((L[a + i] ?? 0) + (R[a + i] ?? 0)) / 2 * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
    const s = x + c * s1 - s2; s2 = s1; s1 = s;
  }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2)) * 4 / n;
}

/// Nota mais forte entre `low` e `high` Hz, e quanto ela se destaca do meio da faixa.
function pitch(r, from, seconds, low = 180, high = 760) {
  const all = [];
  for (let f = low; f <= high; f *= 2 ** (1 / 48)) all.push([strength(r, from, seconds, f), f]);
  const sorted = [...all].sort((x, y) => y[0] - x[0]);
  return { f: sorted[0][1], over: db(sorted[0][0] / sorted[sorted.length >> 1][0]) };
}

/// Põe a onda no roteiro como o jogo faria: um grupo de estouros e o contador, a cada quadro.
function addWave(add, at, n, dx = 0, seed = 7) {
  let total = 0, end = at;
  for (const f of makeWave(n, seed)) {
    const count = total += f.count; end = at + f.t;
    add(end, e => { e.play('pop', { count: f.count, dx: dx + f.dx, dy: f.dy }); e.chain(count); });
  }
  add(end + 0.6, e => e.chain(0));
  return end;
}

/// O pior caso: 600 estouros soltos em 2 s, uma cadeia de 1.000, 40 explosões, 300 fragmentos e todo o resto junto.
export function stressScript(add) {
  const rnd = random(99), place = () => ({ dx: rnd() * 1400 - 700, dy: rnd() * 800 - 400 });
  const many = (n, name, opts = () => ({})) => {
    for (let i = 0; i < n; i++) { const o = { ...place(), ...opts() }; add(0.5 + rnd() * 2, e => e.play(name, o)); }
  };
  many(600, 'pop'); many(40, 'explosion', () => ({ radius: 75 + rnd() * 125 })); many(20, 'mineBlast');
  many(300, 'xp', () => ({ size: 1 + Math.floor(rnd() * 3) })); many(60, 'enraged'); many(20, 'hurt'); many(10, 'barrelFuse');
  many(8, 'missile'); many(8, 'droneDrop'); many(4, 'throw'); many(4, 'oilPool');
  // seis armas automáticas atirando juntas, por cima de tudo
  many(20, 'lance'); many(12, 'boomerang'); many(12, 'shotgun'); many(40, 'turret'); many(10, 'swarm'); many(60, 'swarmBlast'); many(200, 'hit'); many(60, 'crit'); many(4, 'timebomb', () => ({ radius: 170 })); many(4, 'discharge');
  many(1, 'bossWarning'); many(1, 'eliteWarning'); many(3, 'slam'); many(1, 'plate'); many(6, 'howl'); many(4, 'dig'); many(2, 'levelUp');
  addWave(add, 0.6, 1000);
}
/// Um sorteio de baú com os tempos de web/loot.mjs. `rarities`: uma por coluna, evoluções no fim. Devolve os instantes.
export function chestScript(add, rarities, { at = 0.5, size = 1 } = {}) {
  const spin = at + (size > 1 ? 0.88 : 0.55), stops = [], shows = [];
  let t = spin + 0.85, gap = 0.5;
  rarities.forEach((r, i) => { if (i) { t += gap; gap *= 1.2; } if (r === 3) t += 0.9; stops.push(t); if (r === 3) { shows.push(t + 0.35); t += 2.3; } });
  const close = t + 0.45, end = close + 2;
  add(at, e => { e.pause(true); e.play('chest', { size }); });
  add(spin, e => e.play('lootSpin', { columns: stops.length, seconds: stops.at(-1) - spin }));
  stops.forEach((x, i) => add(x, e => e.play('lootStop', { step: i, rarity: rarities[i] })));
  for (const x of shows) add(x, e => e.play('lootEvolve'));
  add(close, e => e.play('lootEnd', { rarity: Math.max(...rarities) }));
  add(end, e => e.pause(false));
  return { at, spin, stops, close, end };
}

const STRESS_SECONDS = 5, allLoops = Object.fromEntries(Object.keys(LOOPS).map(k => [k, 1]));
const stressState = { state: () => ({ horde: 10000, loops: allLoops, music: { scene: 'run', time: 840 } }) };

export async function verify(progress = () => {}) {
  const rows = [];
  const check = (group, name, ok, text, data = {}) => { rows.push({ group, name, ok: !!ok, text, ...data }); progress(rows.length); };
  const dB = x => `${db(x).toFixed(1).replace('.', ',')} dBFS`, num = (x, n = 2) => x.toFixed(n).replace('.', ',');
  const LIMIT = CEILING + 1e-4;

  // 1. cada evento sozinho
  for (const [name, def] of Object.entries(EVENTS)) {
    const m = measure(await render(4, add => add(0.05, e => e.play(name))));
    check('eventos', name, m.peak > 0.02 && m.peak <= LIMIT && !m.bad && m.end < 3.8,
      `pico ${dB(m.peak)}, energia ${num(1000 * m.energy)}, dura ${num(m.end - 0.05)} s`, { peak: m.peak, seconds: m.end - 0.05, label: def.label });
  }
  // o evento repetido vinte vezes no mesmo instante não pode passar do teto nem virar vinte vozes
  {
    const r = await render(2, add => { for (let i = 0; i < 20; i++) add(0.05, e => e.play('explosion', { radius: 200 })); }), m = measure(r);
    check('limites', 'vinte explosões no mesmo instante', m.peak <= LIMIT && r.stats.voices <= 2, `pico ${dB(m.peak)}, ${r.stats.voices} vozes, ${r.stats.merged} agrupadas`);
  }

  // 2. cadeia: o tom de cada faixa, primeiro sozinha e devagar
  const slow = await render(8, add => TIERS.forEach((tier, i) => {
    for (let k = 0; k < 10; k++) add(0.1 + i + k * 0.08, e => e.chain((i ? tier.from : 4) + k + 1, tier.mult));
  }));
  let before = 0;
  TIERS.forEach((tier, i) => {
    const p = pitch(slow, 0.1 + i + 0.35, 0.3), want = tierFreq(i), ok = Math.abs(Math.log2(p.f / want)) < 1 / 24 && p.f > before;
    before = p.f;
    check('tom da cadeia', `faixa ${num(tier.mult, 1)}×`, ok, `medido ${num(p.f, 0)} Hz, esperado ${num(want, 0)} Hz`, { hz: p.f });
  });

  // depois a onda de verdade, com os estouros por cima
  for (const n of [10, 60, 400, 1000]) {
    const r = await render(5, add => addWave(add, 0.2, n)), m = measure(r);
    const found = r.stats.tiers.map(s => ({ ...pitch(r, s.t, 0.1), want: tierFreq(s.tier) }));
    const up = found.length === TIERS.filter(t => t.from && n >= t.from).length
      && found.every((p, i) => Math.abs(Math.log2(p.f / p.want)) < 1 / 12 && (!i || p.f > found[i - 1].f));
    const wave = makeWave(n);
    check('onda real', `${n} abates em ${num(wave.at(-1).t)} s`, up && m.peak <= LIMIT,
      `notas ${found.map(p => num(p.f, 0)).join(' → ')} Hz, destaque mínimo ${num(Math.min(...found.map(p => p.over)), 0)} dB, pico ${dB(m.peak)}`, { peak: m.peak });
  }

  // 3. o prêmio cresce com a faixa
  const rewards = [];
  for (let i = 0; i < TIERS.length; i++) {
    const r = await render(5, add => { add(0.05, e => e.chain(Math.max(5, TIERS[i].from), TIERS[i].mult)); add(1.5, e => e.chain(0)); });
    rewards.push(measure(r, 1.5));
  }
  check('prêmio', 'cadeia abaixo de 10 termina sem prêmio', rewards[0].peak < 0.001, `pico ${dB(rewards[0].peak)}`);
  check('prêmio', 'cresce de faixa em faixa', rewards.every((m, i) => i < 2 || (m.energy > rewards[i - 1].energy && m.end > rewards[i - 1].end)),
    `energia ${rewards.slice(1).map(m => num(m.energy * 1000, 1)).join(' < ')}; duração ${rewards.slice(1).map(m => num(m.end - 1.5)).join(' < ')} s`);

  // 4. estresse
  const raw = measure(await render(STRESS_SECONDS, stressScript, { ...stressState, limiter: false }));
  const s = await render(STRESS_SECONDS, stressScript, stressState), m = measure(s), busy = measure(s, 0.5, 2.5);
  const max = Object.values(VOICES).reduce((a, b) => a + b);
  check('estresse', 'pico dentro do limite', m.peak <= LIMIT && !m.bad, `pico ${dB(m.peak)} (sem o limitador seria ${dB(raw.peak)}; limite ${dB(CEILING)})`, { peak: m.peak, raw: raw.peak });
  check('estresse', 'não vira ruído chapado', busy.bent < 0.1 && db(busy.peak / busy.rms) > 6,
    `nos 2 s cheios: média ${dB(busy.rms)}, pico ${num(db(busy.peak / busy.rms), 1)} dB acima dela, ${num(busy.bent * 100, 1)}% das amostras na parte curva do teto`);
  check('estresse', 'vozes dentro do teto', s.stats.peakVoices <= max, `${s.stats.calls} chamadas viraram ${s.stats.voices} vozes (${s.stats.merged} agrupadas, ${s.stats.stolen} roubadas); no máximo ${s.stats.peakVoices} de ${max} ao mesmo tempo`);
  const notes = s.stats.tiers.map(x => ({ ...pitch(s, x.t, 0.1), want: tierFreq(x.tier) }));
  check('estresse', 'a cadeia continua audível no meio de tudo', notes.length === 5 && notes.every((p, i) => Math.abs(Math.log2(p.f / p.want)) < 1 / 12 && (!i || p.f > notes[i - 1].f)),
    `notas ${notes.map(p => num(p.f, 0)).join(' → ')} Hz, destaque mínimo ${num(Math.min(...notes.map(p => p.over)), 0)} dB`);
  check('estresse', 'tudo sai de amostras prontas', s.stats.synthesized === 0, `${s.stats.synthesized} sons calculados na hora, ${s.music.stats.notes} notas de música`);
  // cinco vezes, e vale a menor: outro programa na máquina só pode somar tempo. Todas aparecem no resultado
  const costs = [];
  for (let i = 0; i < 5; i++) costs.push(await render(STRESS_SECONDS, stressScript, { ...stressState, live: true }));
  const [cost] = costs.sort((a, b) => a.worst - b.worst);
  check('custo', 'pior caso, com música', cost.worst < 0.2, `${num(cost.worst * 100, 1)}% do tempo real no pior segundo, ${num(cost.cost * 100, 1)}% na média; as cinco medidas do pior segundo: ${costs.map(c => num(c.worst * 100, 1)).join(', ')}%`, { cost: cost.worst });
  const calm = await render(STRESS_SECONDS, () => {}, { state: () => ({ horde: 10000, music: { scene: 'run', time: 840 } }), live: true });
  check('custo', 'só a música e o fundo', calm.worst < 0.1, `${num(calm.worst * 100, 1)}% no pior segundo, até ${calm.music.stats.peakNotes} notas ao mesmo tempo`, { cost: calm.worst });
  {
    const { bank, warm } = createEngine(new OfflineAudioContext(2, 128, RATE)), t0 = performance.now();
    await warm();
    const mb = bank.stats.bytes / 2 ** 20;
    check('custo', 'memória das amostras', mb < 60 && !bank.stats.failed, `${bank.stats.samples} amostras, ${num(mb, 0)} MB; as que faltavam levaram ${num((performance.now() - t0) / 1000, 1)} s`);
  }
  const quietLoops = await render(7, () => {}, { state: t => ({ horde: t < 1 ? 5000 : 0, loops: t < 1 ? allLoops : {} }) });
  check('custo', 'som contínuo calado é desligado', quietLoops.stats.steady === 0, `${quietLoops.stats.steady} fontes ligadas 6 s depois de parar`);

  // 5. fundo, lugar no espaço e volumes
  const bed = [];
  for (const horde of [0, 50, 500, 3000, 10000]) bed.push(measure(await render(8, () => {}, { state: () => ({ horde }) }), 4).rms);
  check('fundo', 'cresce com a horda', bed[0] < 1e-4 && bed.every((x, i) => !i || x > bed[i - 1]), `0, 50, 500, 3.000 e 10.000 zumbis: ${bed.map(dB).join(', ')}`);

  const at = async (dx, dy = 0) => measure(await render(2, add => add(0.05, e => e.play('explosion', { dx, dy }))));
  const [near, mid, far, out, left, right] = [await at(0), await at(0, 400), await at(0, 900), await at(0, 1700), await at(-500), await at(500)];
  check('espaço', 'mais longe é mais baixo', near.rms > mid.rms && mid.rms > far.rms && far.rms > out.rms && out.peak === 0, `0, 400, 900 e 1.700: ${[near, mid, far, out].map(x => dB(x.rms)).join(', ')}`);
  check('espaço', 'esquerda e direita', left.left > 4 * left.right && right.right > 4 * right.left,
    `a 500 de lado, ${num(db(Math.sqrt(left.left / left.right)), 1)} dB a mais no ouvido certo`);

  const boom = add => add(0.5, e => e.play('explosion'));
  const quiet = async gains => measure(await render(2, boom, { gains, state: () => ({ horde: 3000 }) }), 0.45);
  const [mute, noSfx, half] = [await quiet({ master: 0, sfx: 1, bed: 1 }), await quiet({ master: 1, sfx: 0, bed: 1 }), await quiet({ master: 0.25, sfx: 1, bed: 1 })];
  const full = await quiet({ master: 1, sfx: 1, bed: 1 });
  check('volumes', 'mudo cala tudo', mute.peak < 1e-4, `pico ${dB(mute.peak)}`);
  check('volumes', 'efeitos em zero deixam só o fundo', noSfx.peak > 0.002 && noSfx.peak < full.peak / 3, `pico ${dB(noSfx.peak)}, contra ${dB(full.peak)} com tudo`);
  check('volumes', 'volume geral abaixa por igual', Math.abs(db(half.peak / full.peak) + 12) < 0.5, `${num(db(half.peak / full.peak), 1)} dB com ganho 0,25`);

  // 6. mistura: seis armas atirando sem parar ficam por baixo do que importa
  const armed = add => {
    const rnd = random(5);
    for (const [name, every, opts] of [['missile', 0.5], ['turret', 0.12], ['lance', 0.7], ['shotgun', 0.8], ['shock', 0.3], ['hit', 0.05, { count: 8 }], ['crit', 0.2]])
      for (let t = 0.1 + rnd() * 0.2; t < 4; t += every) { const o = { dx: rnd() * 400 - 200, dy: rnd() * 300 - 150, level: 1, ...opts }; add(t, e => e.play(name, o)); }
  };
  const three = { state: () => ({ loops: { saw: 1, laser: 1, embers: 1 } }) }, arms = await render(4, armed, three), floor = measure(arms, 1, 4);
  const worstArms = Math.max(...Array.from({ length: 12 }, (_, i) => measure(arms, 1 + i / 4, 1.25 + i / 4).rms));
  check('mistura', 'armas no próprio teto', arms.stats.voices / 4 < 32, `${num(arms.stats.voices / 4, 0)} sons de arma por segundo, média ${dB(floor.rms)}, pior quarto de segundo ${dB(worstArms)}`);
  for (const [name, play] of [['explosão', e => e.play('explosion')], ['ferimento', e => e.play('hurt', { strength: 0.6 })], ['aviso de chefe', e => e.play('bossWarning')], ['degrau da cadeia', e => e.chain(12)]]) {
    const alone = measure(await render(1, add => add(0.05, play)), 0.05, 0.3).rms;
    check('mistura', `${name} acima das armas`, db(alone / worstArms) >= 3, `${num(db(alone / floor.rms), 1)} dB acima da média das armas, ${num(db(alone / worstArms), 1)} dB acima do pior momento delas`);
  }

  // 7. música: cada tema soa, sem buraco e sem estourar
  const NAMES = { menu: 'menu', run: 'partida', boss0: 'Açougueiro', boss1: 'Colmeia', boss2: 'Colosso', victory: 'vitória', defeat: 'derrota' };
  const FULL = { time: 700, boss: { hp: 0.3 } }, windows = (r, from, to, size = 0.5) => Array.from({ length: Math.floor((to - from) / size) }, (_, i) => measure(r, from + i * size, from + (i + 1) * size).rms);
  for (const scene of Object.keys(THEMES)) {
    const r = await render(14, () => {}, { state: () => ({ horde: 4000 * (scene !== 'menu'), music: { scene, ...FULL } }), gains: { master: 1, sfx: 1, bed: 0, music: 1 } });
    const from = 0.6 + (THEMES[scene].wait ?? 0), w = windows(r, from, 14), low = Math.min(...w), m = measure(r, from);
    check('música', `tema ${NAMES[scene]}`, low > 10 ** (-55 / 20) && m.peak <= LIMIT && !m.bad && db(m.rms) > -36 && db(m.rms) < -14, `média ${dB(m.rms)}, pico ${dB(m.peak)}, trecho mais baixo ${dB(low)}`, { peak: m.peak });
  }

  // as camadas entram com o tempo, com a horda e com a cadeia
  const heard = l => Object.values(l).filter(v => v > 0.05).length, levels = [];
  for (const [time, horde] of [[20, 100], [180, 1200], [420, 3000], [780, 7000]]) {
    const r = await render(8, () => {}, { state: () => ({ horde, music: { scene: 'run', time } }), gains: { master: 1, sfx: 0, bed: 0, music: 1 }, limiter: false });
    levels.push({ time, horde, on: heard(r.music.layers), notes: r.music.stats.notes, rms: measure(r, 1).rms });
  }
  check('música', 'cresce com o tempo e a horda', levels.every((x, i) => !i || (x.on > levels[i - 1].on && x.notes > levels[i - 1].notes && x.rms > levels[i - 1].rms)),
    levels.map(x => `${x.time / 60 | 0}:${String(x.time % 60).padStart(2, '0')} com ${x.horde}: ${x.on} camadas, ${num(x.notes / 8, 0)} notas/s, ${dB(x.rms)}`).join('; '));
  const few = energy({ time: 300, horde: 200 }), lots = energy({ time: 300, horde: 6000 });
  check('música', 'a horda sozinha também conta', heard(THEMES.run.levels({ time: 300, horde: 6000 })) > heard(THEMES.run.levels({ time: 300, horde: 200 })), `aos 5:00, energia ${num(few)} com 200 zumbis e ${num(lots)} com 6.000`);
  {
    const seen = [], at = 2;
    const r = await render(5, add => { add(at, e => e.chain(30)); add(at + 1.5, e => e.chain(0)); for (let i = 0; i < 48; i++) add(0.005 + i / 10, e => seen.push([i / 10, e.music.layers.cadeia ?? 0])); }, { state: () => ({ horde: 1000, music: { scene: 'run', time: 300 } }) });
    const on = seen.slice(-48).filter(x => x[1] > 0).map(x => x[0]);
    check('música', 'camada da cadeia entra e sai com ela', r.stats.tiers.length === 2 && on[0] >= at && on[0] <= at + 0.15 && on.at(-1) < at + 1.65, `cadeia de 2,0 a 3,5 s; camada ligada de ${num(on[0], 1)} a ${num(on.at(-1), 1)} s`);
  }
  {
    // só a música, com e sem uma cadeia de 10: quanto ela se abaixa no degrau
    const only = { state: () => ({ horde: 4000, music: { scene: 'run', time: 700 } }), gains: { master: 1, sfx: 0, bed: 0, music: 1 } };
    const plain = await render(4, () => {}, only), low = await render(4, add => { add(2, e => e.chain(12)); add(3.2, e => e.chain(0)); }, only);
    const dip = db(measure(low, 2.05, 2.3).rms / measure(plain, 2.05, 2.3).rms);
    check('música', 'abaixa quando a cadeia sobe', dip < -6, `${num(dip, 1)} dB no degrau`);
  }
  {
    const change = [['menu', 0], ['run', 6], ['boss0', 14], ['run', 22], ['boss1', 30], ['boss2', 38], ['defeat', 46]], END = 54;
    const r = await render(END, add => add(46, e => e.play('death')), { state: t => ({ horde: 3000, music: { scene: change.findLast(c => t >= c[1])[0], ...FULL } }), gains: { master: 1, sfx: 1, bed: 0, music: 1 }, live: true });
    const w = change.slice(1).map(([, at]) => Math.min(...windows(r, at - 0.5, at + 3, 0.25)));
    check('música', 'troca de tema sem buraco', r.music.stats.changes.length === change.length && w.every(x => db(x) > -50) && measure(r).peak <= LIMIT && !r.music.stats.late, `${change.length - 1} trocas; quarto de segundo mais baixo em volta delas ${dB(Math.min(...w))}, pico ${dB(measure(r).peak)}`);
  }
  {
    // quinze minutos de composição, sem renderizar: quanto se repete
    const bars = [], bpm = THEMES.run.bpm;
    for (let n = 0, t; (t = n * 240 / bpm) < 900; n++) bars.push(JSON.stringify(THEMES.run.bar(n, { time: t, horde: t * 8, tier: 0 }, 77)));
    const parts = Array.from({ length: bars.length >> 3 }, (_, i) => bars.slice(i * 8, i * 8 + 8).join()), once = new Set(bars).size;
    check('música', 'quinze minutos sem parte repetida', new Set(parts).size === parts.length && once / bars.length > 0.9, `${parts.length} partes de 8 compassos, todas diferentes; ${once} compassos distintos em ${bars.length}`);
  }
  {
    const only = music => render(3, () => {}, { state: () => ({ music: { scene: 'run', time: 700 } }), gains: { master: 1, sfx: 0, bed: 0, music } });
    const [zero, one] = [measure(await only(0), 0.2), measure(await only(1), 0.2)];
    check('volumes', 'música tem volume próprio', zero.peak < 1e-4 && one.peak > 0.05, `em zero ${dB(zero.peak)}; em 1, com efeitos em zero, ${dB(one.peak)}`);
  }

  // 8. sorteio do baú, com o jogo pausado como na tela
  {
    const play = async (script, seconds = 4) => measure(await render(seconds, add => { add(0, e => e.pause(true)); script(add); }), 0.25), solo = (name, opts) => play(add => add(0.3, e => e.play(name, opts)));
    const louder = (a, b) => db(b.energy / a.energy) / 2, long = m => num(m.end - 0.3);
    for (const [label, n, size] of [['elite', 3, 1], ['chefe', 5, 2]]) {
      let s;
      const r = await render(7, add => { s = chestScript(add, Array(n).fill(0), { size }); });
      const got = s.stops.map((t, i) => ({ ...pitch(r, t + 0.02, 0.2, 700, 2000), want: REEL[i] }));
      check('baú', `paradas do baú de ${label} sobem`, got.every((p, i) => Math.abs(Math.log2(p.f / p.want)) < 1 / 24 && (!i || p.f > got[i - 1].f)), `${got.map(p => num(p.f, 0)).join(' → ')} Hz, destaque mínimo ${num(Math.min(...got.map(p => p.over)), 0)} dB com o giro por baixo`);
    }
    const open = [await solo('chest', { size: 1 }), await solo('chest', { size: 2 })];
    check('baú', 'o de chefe abre maior', louder(...open) > 3 && open[1].end > open[0].end, `${num(louder(...open), 1)} dB a mais de energia; ${long(open[1])} s contra ${long(open[0])}`);
    // a mesma coluna com cada prêmio; a evolução traz o destaque, 0,35 s depois
    const prize = [];
    for (let rarity = 0; rarity < 4; rarity++) prize.push(await play(add => { add(0.3, e => e.play('lootStop', { step: 2, rarity })); if (rarity === 3) add(0.65, e => e.play('lootEvolve')); }));
    const gaps = [1, 2, 3].map(i => louder(prize[i - 1], prize[i]));
    check('baú', 'prêmios com pesos diferentes', gaps.every(g => g >= 5) && prize.every((m, i) => !i || m.end > prize[i - 1].end), `energia: novo ${num(gaps[0], 1)} dB acima do nível a mais, nível máximo ${num(gaps[1], 1)} acima do novo, evolução ${num(gaps[2], 1)} acima do máximo; duração ${prize.map(long).join(', ')} s`);

    // o giro: conta os estalos pelo som, em janelas de 5 ms, em cada quinto da duração
    const spun = await render(5, add => add(0.1, e => e.play('lootSpin', { seconds: 4 }))), env = windows(spun, 0.1, 4.1, 0.005), hits = Array(5).fill(0), top = Math.max(...env);
    let quiet = true;
    env.forEach((x, i) => { if (quiet && x > top * 0.35) { hits[Math.floor(i / env.length * 5)]++; quiet = false; } else if (x < top * 0.25) quiet = true; });
    check('baú', 'giro acelera e desacelera', hits[1] > hits[0] && hits[1] > hits[3] && hits[3] > hits[4] && hits[4] > 0, `estalos ouvidos em cada quinto de 4 s: ${hits.join(', ')}`);

    // a música: a mesma partida com e sem baú, e só ela no volume
    const only = { state: () => ({ horde: 4000, music: { scene: 'run', time: 700 } }), gains: { master: 1, sfx: 0, bed: 0, music: 1 }, limiter: false };
    let s;
    const plain = await render(12, () => {}, only), held = await render(12, add => { s = chestScript(add, [0, 1, 2]); }, only);
    const change = (from, to) => db(measure(held, from, to).rms / measure(plain, from, to).rms), during = change(s.at + 1, s.close), after = change(s.end + 2, 12);
    check('baú', 'música abaixa e volta', during < -9 && during > -20 && Math.abs(after) < 1, `${num(during, 1)} dB durante o sorteio, ${num(after, 1)} dB depois`);

    // pular ou fechar no pior momento: giro correndo e evolução no auge. Com o resumo, o que sobra tem de ser só ele
    const CUT = 3.4, noisy = finish => add => { add(0, e => e.pause(true)); add(1, e => e.play('chest', { size: 2 })); add(1.5, e => e.play('lootSpin', { seconds: 3 })); add(2.6, e => e.play('lootStop', { step: 4, rarity: 3 })); add(2.95, e => e.play('lootEvolve')); add(CUT, finish); };
    const raw = { limiter: false }, shut = await render(5, noisy(e => e.pause(false)), raw), skip = await render(5, noisy(e => e.play('lootEnd', { rarity: 3 })), raw), alone = await render(5, add => { add(0, e => e.pause(true)); add(CUT, e => e.play('lootEnd', { rarity: 3 })); }, raw);
    const edge = (from, to) => { let m = 0; for (let i = Math.floor(from * RATE); i < to * RATE; i++) m = Math.max(m, Math.abs(shut.L[i] - shut.L[i - 1])); return m; };
    const was = edge(CUT - 0.3, CUT), now = edge(CUT, CUT + 0.06), rest = measure(shut, CUT + 0.06);
    let left = 0;
    for (let i = Math.floor((CUT + 0.06) * RATE); i < skip.L.length; i++) left = Math.max(left, Math.abs(skip.L[i] - alone.L[i]));
    check('baú', 'fechar no meio corta limpo', rest.peak < 1e-3 && now <= was * 1.05, `60 ms depois, pico ${dB(rest.peak)}; antes era ${dB(measure(shut, CUT - 0.1, CUT).peak)}. Maior salto entre amostras no corte ${num(now, 3)}, contra ${num(was, 3)} antes dele`);
    check('baú', 'pular deixa só o resumo', left < 1e-3 && measure(skip, CUT + 0.1, CUT + 0.6).rms > 0.01, `60 ms depois, o que sobra do sorteio tem pico ${dB(left)}; o resumo tem média ${dB(measure(skip, CUT + 0.1, CUT + 0.6).rms)}`);

    // cinco evoluções no mesmo baú, por cima da música
    const full = { state: () => ({ horde: 10000, music: { scene: 'boss2', time: 900, boss: { hp: 0.3 } } }), live: true }, runs = [];
    for (let i = 0; i < 3; i++) runs.push(await render(24, add => chestScript(add, [3, 3, 3, 3, 3], { size: 2 }), full));
    const [best] = runs.sort((a, b) => a.worst - b.worst), m = measure(best);
    check('baú', 'cinco evoluções no mesmo baú', m.peak <= LIMIT && !m.bad && best.worst < 0.2 && !best.stats.dropped && !best.stats.synthesized, `pico ${dB(m.peak)}, até ${best.stats.peakVoices} vozes; pior segundo ${runs.map(x => num(x.worst * 100, 1)).join(', ')}%`);
  }

  return { ok: rows.every(r => r.ok), rows };
}
