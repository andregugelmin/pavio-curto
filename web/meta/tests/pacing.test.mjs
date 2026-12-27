// Ritmo: quantas partidas até liberar tudo. A curva do jogador é uma suposição, não medida:
// morre cada vez mais tarde, vence pela primeira vez na nona partida e depois perde uma a cada cinco.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, CHARACTERS, ITEMS, UPGRADES } from '../data.mjs';
import { applyResult, buyUpgrade, canBuy, hasCharacter, hasItem, newProgress, upgradeCost } from '../rules.mjs';

const DEATHS = [150, 240, 320, 400, 480, 560, 620, 780];

/// Abates: 80% do que nasce até ali (o robô do marco 1a chega a 95% aos 5:00). Nível: a meta de ritmo do GDD.
function playedFor(time, extra) {
  const minutes = time / 60;
  const level = minutes < 2 ? 5 * minutes : minutes < 6 ? 10 + 2.5 * (minutes - 2) : 20 + 2.5 * (minutes - 6);
  return { time, kills: 0.8 * (8 * time + 0.15 * time * time), level: Math.round(level), scrap: 0,
    bosses: [[300, 'acougueiro'], [600, 'colmeia']].filter(([t]) => time > t + 30).map(([, b]) => b), ...extra };
}

export function career(limit = 60) {
  let p = newProgress();
  const done = {}, log = [];
  for (let n = 1; n <= limit; n++) {
    const wins = n > DEATHS.length && (n - DEATHS.length) % 5 !== 0;
    const cast = Object.keys(CHARACTERS).filter(c => hasCharacter(p, c));
    const base = { character: cast[n % cast.length], threat: p.threat, won: wins, bestChain: Math.round(40 * n ** 1.15) };
    const r = playedFor(wins ? 930 : DEATHS[n - 1] ?? 700, base);
    if (wins) r.bosses.push('colosso');
    const out = applyResult(p, r);
    p = out.progress;
    // compra sempre a mais barata
    for (;;) {
      const id = Object.keys(UPGRADES).filter(u => canBuy(p, u)).sort((a, b) => upgradeCost(p, a) - upgradeCost(p, b))[0];
      if (!id) break;
      p = buyUpgrade(p, id);
    }
    log.push(`${n}: ${wins ? 'venceu' : 'morreu'} aos ${r.time}s, ameaça ${r.threat}, +${out.summary.scrap.total}, liberou ${out.summary.unlocked.map(u => u.id).join(' ') || '-'}; sobra ${p.scrap}`);
    done.content ??= Object.keys(ITEMS).every(i => hasItem(p, i)) && cast.length === 4 ? n : undefined;
    done.workshop ??= Object.keys(UPGRADES).every(u => upgradeCost(p, u) === null) ? n : undefined;
    done.threat ??= p.threat === 10 ? n : undefined;
    done.achievements ??= p.achievements.length === ACHIEVEMENTS.length ? n : undefined;
  }
  return { done, log, missing: ACHIEVEMENTS.filter(a => !p.achievements.includes(a.id)).map(a => a.id) };
}

test('nas cinco primeiras partidas, toda partida libera ou compra algo', () => {
  const { log } = career(5);
  for (const line of log) assert.doesNotMatch(line, /liberou -/);
});

test('tudo é liberado em cerca de 20 partidas', t => {
  const { done, log, missing } = career();
  t.diagnostic(JSON.stringify(done) + ' nunca nesta curva: ' + missing.join(' '));
  if (process.env.RITMO) log.slice(0, 25).forEach(l => t.diagnostic(l));
  assert.ok(done.content <= 15, `conteúdo na partida ${done.content}`);
  for (const k of ['workshop', 'threat']) assert.ok(done[k] >= 17 && done[k] <= 24, `${k} na partida ${done[k]}`);
});
