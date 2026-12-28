// Peças comuns dos testes.

export const run = (change = {}) => ({
  character: 'sapador', threat: 1, won: false, time: 100, kills: 100, bestChain: 5, level: 5, bosses: [], chests: 0, evolved: [], ...change,
});

export const victory = (change = {}) => run({
  won: true, time: 930, kills: 110000, bestChain: 500, level: 42, bosses: ['acougueiro', 'colmeia', 'colosso'], chests: 9, evolved: ['saw', 'storm'], ...change,
});

/// localStorage de mentira. `fail` lista os métodos que lançam.
export function fakeStorage(initial = {}, fail = []) {
  const data = new Map(Object.entries(initial));
  const guard = name => { if (fail.includes(name)) throw new Error(`${name} bloqueado`); };
  return {
    data,
    getItem(k) { guard('getItem'); return data.get(k) ?? null; },
    setItem(k, v) { guard('setItem'); data.set(k, String(v)); },
    removeItem(k) { guard('removeItem'); data.delete(k); },
  };
}
