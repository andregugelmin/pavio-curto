// Uma cadeia de mentira no ritmo da onda real, para a demonstração e para a verificação.
// Mesma regra do jogo: o míssil acende quem está a 75; cada estouro acende quem está a 55, de 0,06 a 0,12 s depois.
// O espalhamento (raio de 15 × raiz de N) foi acertado pela simulação real, em que 1.274 abates levaram 0,77 s.

export function random(seed) {
  return () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
}

/// Devolve os abates por quadro de 1/60 s: [{ t, count, dx, dy }], com o lugar em relação ao centro da horda.
export function makeWave(n, seed = 7) {
  const rnd = random(seed), R = 15 * Math.sqrt(n);
  const pts = Array.from({ length: n }, () => {
    const a = rnd() * 2 * Math.PI, r = R * Math.sqrt(rnd());
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, t: Infinity, done: false };
  });
  for (const p of pts) if (Math.hypot(p.x, p.y) < 75) p.t = 0;
  for (let k = 0; k < n; k++) {
    let p;
    for (const q of pts) if (!q.done && (!p || q.t < p.t)) p = q;
    if (p.t === Infinity) {   // ilha fora do alcance: acende pelo vizinho mais perto, para dar exatamente N
      let near = Infinity;
      for (const q of pts) if (q.done) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < near) { near = d; p.t = q.t + 0.09; } }
      if (p.t === Infinity) p.t = 0;
    }
    p.done = true;
    for (const q of pts) if (!q.done && Math.hypot(q.x - p.x, q.y - p.y) < 55) q.t = Math.min(q.t, p.t + 0.06 + rnd() * 0.06);
  }
  const frames = new Map();
  for (const p of pts) {
    const i = Math.round(p.t * 60), f = frames.get(i) ?? { t: i / 60, count: 0, dx: 0, dy: 0 };
    f.count++; f.dx += p.x; f.dy += p.y; frames.set(i, f);
  }
  return [...frames.values()].sort((a, b) => a.t - b.t).map(f => ({ ...f, dx: f.dx / f.count, dy: f.dy / f.count }));
}
