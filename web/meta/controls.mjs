// Teclas e botões do mouse que o jogador pode trocar. Só regras: quem escuta é game.mjs, quem mostra é screens.mjs.
// Um comando guarda o `code` do teclado ('KeyW') ou 'Mouse0', 'Mouse1', 'Mouse2' (esquerdo, meio, direito).

export const CONTROLS = {
  up: { name: 'Andar para cima', code: 'KeyW' },
  left: { name: 'Andar para a esquerda', code: 'KeyA' },
  down: { name: 'Andar para baixo', code: 'KeyS' },
  right: { name: 'Andar para a direita', code: 'KeyD' },
  fire: { name: 'Ataque principal', code: 'Mouse0' },
  prep: { name: 'Segundo ataque', code: 'Mouse2' },
  bait: { name: 'Isca', code: 'Space' },
  meter: { name: 'Detalhes do medidor de FPS', code: 'F3' },
};
/// Só valem com o ataque automático desligado.
export const MANUAL = ['fire', 'prep'];
/// Andam sempre, a não ser que o jogador dê outro uso a elas.
export const ARROWS = { ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right' };

export const defaultKeys = () => Object.fromEntries(Object.entries(CONTROLS).map(([id, c]) => [id, c.code]));

// Esc é sempre a pausa; o resto o navegador ou o sistema usa. Das teclas de função, só estas a página pode tomar para si
const RESERVED = /^(Escape|Tab|Control|Alt|Meta|ContextMenu|F(?![23489]$)\d|PrintScreen|$)/;
export const canBind = code => typeof code === 'string' && code.length < 24 && !RESERVED.test(code);

/// Troca a tecla de um comando. Se ela já era de outro, os dois trocam entre si.
export function rebind(keys, id, code) {
  if (!canBind(code)) return keys;
  const other = Object.keys(keys).find(k => keys[k] === code);
  return { ...keys, ...(other && { [other]: keys[id] }), [id]: code };
}

/// Aproveita o que foi salvo se todos os comandos tiverem teclas válidas e diferentes; senão, o padrão.
export function cleanKeys(raw) {
  const keys = defaultKeys();
  for (const id in keys) if (canBind(raw?.[id])) keys[id] = raw[id];
  return new Set(Object.values(keys)).size === Object.keys(keys).length ? keys : defaultKeys();
}

const NAMES = {
  Mouse0: 'Botão esquerdo', Mouse1: 'Botão do meio', Mouse2: 'Botão direito', Mouse3: 'Botão lateral 1', Mouse4: 'Botão lateral 2',
  Space: 'Espaço', ShiftLeft: 'Shift esquerdo', ShiftRight: 'Shift direito', Enter: 'Enter', Backspace: 'Backspace', CapsLock: 'Caps Lock',
  ArrowUp: 'Seta para cima', ArrowDown: 'Seta para baixo', ArrowLeft: 'Seta para a esquerda', ArrowRight: 'Seta para a direita',
};
// o mesmo `code` tem letras diferentes em cada teclado; onde o navegador conta, vale a do jogador
let layout;
globalThis.navigator?.keyboard?.getLayoutMap?.().then(map => { layout = map; }, () => {});

export const keyName = code => NAMES[code] ?? layout?.get(code)?.toUpperCase() ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
