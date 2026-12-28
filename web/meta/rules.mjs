// Regras da progressão: funções puras, sem página nem armazenamento. Nenhuma altera o que recebe.
//
// Contrato com a partida (detalhes em notas/menus-notas.md):
//   buildConfig(progress, personagem, ameaça) → RunConfig, o que a partida recebe;
//   applyResult(progress, RunResult) → { progress, summary }, o que ela devolve.
import { ACHIEVEMENTS, BASE_BONUS, BASE_RULES, BOSSES, CHARACTERS, EVOLVED, ITEMS, SCRAP, THREATS, UPGRADES } from './data.mjs';

export const CONTRACT_VERSION = 1;
export const MAX_THREAT = THREATS.length;

export const formatTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const formatNumber = n => n.toLocaleString('pt-BR');

// tira o ruído do ponto flutuante: 1 + 5 × 0,03 vira 1,15
const tidy = n => Math.round(n * 1e6) / 1e6;

// ---- progresso ----

/// `threat` é a maior ameaça liberada; `seen`, os verbetes da enciclopédia já encontrados. O que está liberado de conteúdo sai das conquistas, não é guardado à parte.
export function newProgress() {
  return {
    scrap: 0,
    upgrades: Object.fromEntries(Object.keys(UPGRADES).map(id => [id, 0])),
    achievements: [],
    seen: [],
    threat: 1,
    runs: 0,
    wins: 0,
    records: { time: 0, kills: 0, bestChain: 0, level: 0 },
    last: { character: 'sapador', threat: 1 },
  };
}

/// A conquista que libera um item (`kind` 'item') ou personagem ('character').
export const unlockedBy = (kind, id) => ACHIEVEMENTS.find(a => a.unlocks?.[kind] === id);

const isUnlocked = (progress, kind, table, id) =>
  Boolean(table[id].free) || progress.achievements.includes(unlockedBy(kind, id)?.id);

export const hasCharacter = (progress, id) => isUnlocked(progress, 'character', CHARACTERS, id);
export const hasItem = (progress, id) => isUnlocked(progress, 'item', ITEMS, id);

/// Anota verbetes encontrados. Sem novidade, devolve o mesmo progresso.
export function discover(progress, ids) {
  const fresh = ids.filter(id => !progress.seen.includes(id));
  return fresh.length ? { ...progress, seen: [...progress.seen, ...fresh] } : progress;
}

// ---- oficina ----

/// Preço do próximo nível, ou null no nível máximo.
export const upgradeCost = (progress, id) => UPGRADES[id].costs[progress.upgrades[id]] ?? null;

export function canBuy(progress, id) {
  const cost = upgradeCost(progress, id);
  return cost !== null && progress.scrap >= cost;
}

/// Compra um nível. Sem sucata ou no nível máximo, devolve o progresso como estava.
export function buyUpgrade(progress, id) {
  if (!canBuy(progress, id)) return progress;
  return {
    ...progress,
    scrap: progress.scrap - upgradeCost(progress, id),
    upgrades: { ...progress.upgrades, [id]: progress.upgrades[id] + 1 },
  };
}

// ---- antes da partida ----

export function threatRules(threat) {
  return Object.assign({ ...BASE_RULES }, ...THREATS.slice(0, threat).map(t => t.set));
}

export function runBonus(progress, character) {
  const bonus = { ...BASE_BONUS };
  for (const [id, u] of Object.entries(UPGRADES)) bonus[u.bonus] += u.step * progress.upgrades[id];
  const { mul = {}, add = {}, set = {} } = CHARACTERS[character];
  for (const k in mul) bonus[k] *= mul[k];
  for (const k in add) bonus[k] += add[k];
  for (const k in bonus) if (typeof bonus[k] === 'number') bonus[k] = tidy(bonus[k]);
  return Object.assign(bonus, set);
}

/// Monta o RunConfig. Personagem ou ameaça ainda não liberados são erro de quem chama.
export function buildConfig(progress, character, threat) {
  if (!Object.hasOwn(CHARACTERS, character)) throw new RangeError(`personagem desconhecido: ${character}`);
  if (!hasCharacter(progress, character)) throw new RangeError(`personagem não liberado: ${character}`);
  if (!Number.isInteger(threat) || threat < 1 || threat > progress.threat) throw new RangeError(`ameaça não liberada: ${threat}`);
  const start = CHARACTERS[character].items;
  return {
    version: CONTRACT_VERSION,
    character,
    threat,
    items: Object.fromEntries(start.map(id => [id, 1])),
    // a arma inicial entra mesmo sem estar liberada, para poder subir de nível
    pool: Object.keys(ITEMS).filter(id => hasItem(progress, id) || start.includes(id)),
    bonus: runBonus(progress, character),
    rules: threatRules(threat),
  };
}

// ---- depois da partida ----

/// Confere e normaliza um RunResult. Campo que falta ou não é número é erro de integração, então lança.
export function readResult(raw) {
  if (raw === null || typeof raw !== 'object') throw new TypeError('resultado da partida ausente');
  const whole = (key, min, max = Number.MAX_SAFE_INTEGER) => {
    if (typeof raw[key] !== 'number' || !Number.isFinite(raw[key])) throw new TypeError(`resultado: ${key} precisa ser número`);
    return Math.min(max, Math.max(min, Math.floor(raw[key])));
  };
  if (typeof raw.character !== 'string' || !Object.hasOwn(CHARACTERS, raw.character)) throw new TypeError(`resultado: personagem desconhecido: ${raw.character}`);
  if (typeof raw.won !== 'boolean') throw new TypeError('resultado: won precisa ser true ou false');
  if (!Array.isArray(raw.bosses)) throw new TypeError('resultado: bosses precisa ser uma lista');
  for (const b of raw.bosses) if (typeof b !== 'string' || !Object.hasOwn(BOSSES, b)) throw new TypeError(`resultado: chefe desconhecido: ${b}`);
  return {
    character: raw.character,
    threat: whole('threat', 1, MAX_THREAT),
    won: raw.won,
    // o jogador encerrou pela pausa; só muda o título da tela de resultado
    quit: raw.quit === true,
    time: whole('time', 0),
    kills: whole('kills', 0),
    bestChain: whole('bestChain', 0),
    level: whole('level', 1),
    // nível na hora da vitória: o modo sem fim continua a partida e não pode tirar o que ela já valeu
    wonLevel: raw.wonLevel === undefined ? whole('level', 1) : whole('wonLevel', 1),
    bosses: [...new Set(raw.bosses)],
    // o que a página junta ao resultado da simulação (../result.mjs); partida antiga não traz
    chests: raw.chests === undefined ? 0 : whole('chests', 0),
    evolved: Array.isArray(raw.evolved) ? [...new Set(raw.evolved)].filter(id => typeof id === 'string' && Object.hasOwn(EVOLVED, id)) : [],
    // cartas de sucata, que só saem com tudo no máximo
    scrap: raw.scrap === undefined ? 0 : whole('scrap', 0),
  };
}

/// Sucata da partida por origem. Não inclui a que vem de conquistas.
export function scrapFor(result) {
  const kills = Math.floor(Math.sqrt(result.kills));
  const chain = SCRAP.chain.find(([from]) => result.bestChain >= from)?.[1] ?? 0;
  const win = result.won ? SCRAP.win : 0;
  const threat = Math.round((kills + chain + win) * SCRAP.threatBonus * (result.threat - 1));
  return { kills, chain, win, threat, cards: result.scrap, total: kills + chain + win + threat + result.scrap };
}

const CHECKS = {
  time: (r, v) => r.time >= v,
  kills: (r, v) => r.kills >= v,
  bestChain: (r, v) => r.bestChain >= v,
  level: (r, v) => r.level >= v,
  levelMax: (r, v) => (r.wonLevel ?? r.level) <= v,
  threat: (r, v) => r.threat >= v,
  chests: (r, v) => (r.chests ?? 0) >= v,
  evolutions: (r, v) => (r.evolved?.length ?? 0) >= v,
  evolution: (r, v) => Boolean(r.evolved?.includes(v)),
  boss: (r, v) => r.bosses.includes(v),
  won: (r, v) => r.won === v,
  character: (r, v) => r.character === v,
};

export const meets = (result, when) => Object.entries(when).every(([k, v]) => CHECKS[k](result, v));

/// A condição em português, escrita a partir da própria regra para as duas nunca discordarem.
export function describe(when) {
  const parts = [];
  if (when.won) parts.push('vença a partida');
  if (when.boss) parts.push(`derrote ${BOSSES[when.boss]}`);
  if (when.time) parts.push(`sobreviva ${formatTime(when.time)}`);
  if (when.kills) parts.push(`abata ${formatNumber(when.kills)} zumbis`);
  if (when.bestChain) parts.push(`faça uma cadeia de ${formatNumber(when.bestChain)}`);
  if (when.level) parts.push(`chegue ao nível ${when.level}`);
  if (when.chests) parts.push(when.chests > 1 ? `abra ${when.chests} baús` : 'abra um baú');
  if (when.evolutions) parts.push(when.evolutions > 1 ? `evolua ${when.evolutions} armas` : 'evolua uma arma');
  if (when.evolution) parts.push(`evolua ${ITEMS[when.evolution].name} para ${EVOLVED[when.evolution].name}`);
  let text = parts.join(' e ');
  if (when.character) text += ` com ${CHARACTERS[when.character].article} ${CHARACTERS[when.character].name}`;
  if (when.threat) text += when.threat === MAX_THREAT ? ` na ameaça ${MAX_THREAT}` : ` na ameaça ${when.threat} ou maior`;
  if (when.levelMax) text += ` sem passar do nível ${when.levelMax}`;
  return text[0].toUpperCase() + text.slice(1);
}

/// Aplica o resultado de uma partida. `summary` é o que a tela de resultado mostra:
/// result, scrap (por origem, com `achievements` e `total`), achievements (ids novos),
/// unlocked ([{ kind: 'item' | 'character' | 'threat', id }]) e records (chaves de recordes batidos).
export function applyResult(progress, raw) {
  const result = readResult(raw);
  const fresh = ACHIEVEMENTS.filter(a => !progress.achievements.includes(a.id) && meets(result, a.when));
  const scrap = scrapFor(result);
  scrap.achievements = fresh.reduce((sum, a) => sum + (a.scrap ?? 0), 0);
  scrap.total += scrap.achievements;

  const unlocked = fresh.filter(a => a.unlocks).map(a => {
    const [kind, id] = Object.entries(a.unlocks)[0];
    return { kind, id };
  });
  const threat = result.won ? Math.max(progress.threat, Math.min(MAX_THREAT, result.threat + 1)) : progress.threat;
  if (threat > progress.threat) unlocked.push({ kind: 'threat', id: threat });

  const records = Object.keys(progress.records).filter(k => result[k] > progress.records[k]);
  return {
    progress: {
      ...progress,
      scrap: progress.scrap + scrap.total,
      achievements: [...progress.achievements, ...fresh.map(a => a.id)],
      threat,
      runs: progress.runs + 1,
      wins: progress.wins + (result.won ? 1 : 0),
      records: { ...progress.records, ...Object.fromEntries(records.map(k => [k, result[k]])) },
      last: { character: result.character, threat: result.threat },
    },
    summary: { result, scrap, achievements: fresh.map(a => a.id), unlocked, records },
  };
}
