// Salvamento no navegador: { version, progress, prefs } em JSON numa chave só.
// Dado estragado nunca derruba o jogo: campo ruim volta ao padrão e texto ilegível é guardado à parte.
import { ACHIEVEMENTS, CHARACTERS, UPGRADES } from './data.mjs';
import { cleanKeys, defaultKeys } from './controls.mjs';
import { ENTRY_IDS } from './codex.mjs';
import { hasCharacter, MAX_THREAT, newProgress } from './rules.mjs';

export const SAVE_KEY = 'pavio-curto';
export const BACKUP_KEY = 'pavio-curto.copia';
export const SAVE_VERSION = 1;

/// MIGRATIONS[n] recebe o salvamento na versão n e devolve na n + 1. Ao mudar o formato, suba
/// SAVE_VERSION e acrescente aqui a passagem; as antigas ficam, porque rodam em sequência.
export const MIGRATIONS = {};

/// Volumes de 0 a 1, com as chaves que `audio.setVolume` espera: geral, efeitos, som da horda ao fundo e música.
/// `panel`: tamanho do painel e das cartas, de 0,8 a 1,5.
/// `shake`: força do tremor da câmera, de 0 a 1; o padrão é leve, e `calm` o desliga de todo.
/// `fps`: o medidor no canto da tela.
/// `tips`: partida guiada; desliga sozinha quando aprendida. `learned`: as outras dicas já vistas (tips.mjs).
/// `muted`: sem som. `calm`: menos piscadas e sem tremor; começa ligado para quem pede menos movimento ao sistema.
/// `quality`: quanto o desenho faz, 'alta', 'media' ou 'baixa'. `autoQuality`: pode baixar sozinha quando a placa não dá conta (quality.mjs).
/// `colorblind`: cores que não dependem de separar verde de vermelho. `autoPause`: pausa ao sair da janela.
/// `auto`: os dois ataques saem sozinhos e só a isca tem botão; desligado, cada um tem o seu.
export const newPrefs = () => ({
  master: 0.8, sfx: 1, bed: 1, music: 0.7, panel: 1, shake: 0.5, muted: false, tips: true,
  calm: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  colorblind: false, fps: true, quality: 'alta', autoQuality: true, autoPause: true, auto: true, learned: [], keys: defaultKeys(),
});
const RANGES = { panel: [0.8, 1.5] };
const CHOICES = { quality: ['alta', 'media', 'baixa'] };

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
  p.seen = ENTRY_IDS.filter(id => Array.isArray(from.seen) && from.seen.includes(id));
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
    const v = raw?.[k], [min, max] = RANGES[k] ?? [0, 1];
    if (k === 'keys') prefs.keys = cleanKeys(v);
    else if (k === 'learned') prefs.learned = Array.isArray(v) ? [...new Set(v.filter(id => typeof id === 'string'))].slice(0, 40) : [];
    else if (CHOICES[k]) { if (CHOICES[k].includes(v)) prefs[k] = v; }
    else if (typeof prefs[k] === 'boolean') { if (typeof v === 'boolean') prefs[k] = v; }
    else if (Number.isFinite(v)) prefs[k] = Math.min(max, Math.max(min, v));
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

  /// Apaga o progresso e mantém as opções. A confirmação é da tela.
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
