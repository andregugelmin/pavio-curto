// Salvamento no navegador: { version, progress, prefs } em JSON numa chave só.
// Dado estragado nunca derruba o jogo: campo ruim volta ao padrão e texto ilegível é guardado à parte.
import { ACHIEVEMENTS, CHARACTERS, UPGRADES } from './data.mjs';
import { hasCharacter, MAX_THREAT, newProgress } from './rules.mjs';

export const SAVE_KEY = 'pavio-curto';
export const BACKUP_KEY = 'pavio-curto.copia';
export const SAVE_VERSION = 1;

/// MIGRATIONS[n] recebe o salvamento na versão n e devolve na n + 1. Ao mudar o formato, suba
/// SAVE_VERSION e acrescente aqui a passagem; as antigas ficam, porque rodam em sequência.
export const MIGRATIONS = {};

/// Volumes de 0 a 1, com as chaves que `audio.setVolume` espera: geral, efeitos e som da horda ao fundo.
/// `tips`: dicas da primeira partida; desligam sozinhas quando aprendidas.
/// `muted`: sem som. `calm`: menos piscadas e sem tremor; começa ligado para quem pede menos movimento ao sistema.
export const newPrefs = () => ({
  master: 0.8, sfx: 1, bed: 1, muted: false, tips: true,
  calm: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
});

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const whole = (v, min, max, fallback) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : fallback);
const count = v => whole(v, 0, Number.MAX_SAFE_INTEGER, 0);

/// Aproveita o que for válido e completa o resto com o padrão.
export function cleanProgress(raw) {
  const from = isObject(raw) ? raw : {};
  const part = key => (isObject(from[key]) ? from[key] : {});
  const p = newProgress();
  p.scrap = count(from.scrap);
  for (const id in p.upgrades) p.upgrades[id] = whole(part('upgrades')[id], 0, UPGRADES[id].costs.length, 0);
  const got = Array.isArray(from.achievements) ? from.achievements : [];
  p.achievements = ACHIEVEMENTS.map(a => a.id).filter(id => got.includes(id));
  p.threat = whole(from.threat, 1, MAX_THREAT, 1);
  p.runs = count(from.runs);
  p.wins = count(from.wins);
  for (const k in p.records) p.records[k] = count(part('records')[k]);
  const { character, threat } = part('last');
  if (typeof character === 'string' && Object.hasOwn(CHARACTERS, character) && hasCharacter(p, character)) p.last.character = character;
  p.last.threat = whole(threat, 1, p.threat, 1);
  return p;
}

export function cleanPrefs(raw) {
  const prefs = newPrefs();
  for (const k in prefs) {
    const v = raw?.[k];
    if (typeof prefs[k] === 'boolean') { if (typeof v === 'boolean') prefs[k] = v; }
    else if (Number.isFinite(v)) prefs[k] = Math.min(1, Math.max(0, v));
  }
  return prefs;
}

/// Lê o texto salvo. `status`: 'new' (não havia nada), 'ok', 'migrated', 'corrupt' ou 'future'
/// (gravado por uma versão mais nova do jogo).
export function parseSave(text, { version = SAVE_VERSION, migrations = MIGRATIONS } = {}) {
  const empty = status => ({ status, progress: newProgress(), prefs: newPrefs() });
  if (text === null || text === undefined) return empty('new');
  let data;
  try { data = JSON.parse(text); } catch { return empty('corrupt'); }
  if (!isObject(data) || !Number.isInteger(data.version) || data.version < 1) return empty('corrupt');
  if (data.version > version) return empty('future');
  const from = data.version;
  try {
    for (let v = from; v < version; v++) data = migrations[v](data);
  } catch { return empty('corrupt'); }
  return { status: from < version ? 'migrated' : 'ok', progress: cleanProgress(data?.progress), prefs: cleanPrefs(data?.prefs) };
}

/// Guarda o estado em memória e no navegador. `storage` é o localStorage ou algo com a mesma interface.
/// Sem armazenamento (janela privada, espaço cheio) o jogo segue só em memória e `persistent` fica false.
export class SaveStore {
  constructor(storage, options) {
    this.options = options;
    this.version = options?.version ?? SAVE_VERSION;
    this.persistent = true;
    let text = null;
    try {
      this.storage = typeof storage === 'function' ? storage() : storage;
      text = this.storage.getItem(SAVE_KEY);
    } catch { this.persistent = false; }
    const { status, progress, prefs } = parseSave(text, options);
    this.status = status;
    this.progress = progress;
    this.prefs = prefs;
    // salvamento de versão mais nova não é tocado até o jogador mandar apagar
    if (status === 'future') this.persistent = false;
    if (status === 'corrupt') try { this.storage.setItem(BACKUP_KEY, text); } catch { /* sem espaço para a cópia */ }
    if (status === 'migrated') this.#write();
  }

  /// Troca o progresso pelo que `change` devolver. Relê antes, porque outra aba pode ter gravado.
  updateProgress(change) {
    this.#reread();
    this.progress = change(this.progress);
    this.#write();
    return this.progress;
  }

  setPrefs(change) {
    this.#reread();
    this.prefs = cleanPrefs({ ...this.prefs, ...change });
    this.#write();
    return this.prefs;
  }

  /// Apaga o progresso e mantém os volumes. A confirmação é da tela.
  eraseProgress() {
    this.#reread();
    this.progress = newProgress();
    this.status = 'new';
    this.persistent = Boolean(this.storage);
    try { this.storage.removeItem(BACKUP_KEY); } catch { /* nada a apagar */ }
    this.#write();
  }

  #reread() {
    if (!this.persistent) return;
    try {
      const { status, progress, prefs } = parseSave(this.storage.getItem(SAVE_KEY), this.options);
      if (status === 'future') this.persistent = false;
      if (status === 'ok' || status === 'migrated') Object.assign(this, { progress, prefs });
    } catch { this.persistent = false; }
  }

  #write() {
    if (!this.persistent) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify({ version: this.version, progress: this.progress, prefs: this.prefs }));
    } catch { this.persistent = false; }
  }
}
