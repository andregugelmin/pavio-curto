// Os robôs que jogam sozinhos. `smoke.mjs` mede o equilíbrio com eles, e na página
// `await jogo.robo(180)` no console joga 180 segundos com a estratégia de preparar e detonar.
import { H, Z, KIND, ITEMS, STATE, PICK, PUDDLE } from './sim.mjs';

// ---- percepção: o robô enxerga só o que cabe na tela ----

const B = 50, BW = 32, BH = 18; // 1600 x 900 em quadrados de 50

/// Zumbi mais próximo, mapa de quantos há por quadrado (todos e encharcados), XP e itens à vista.
export function look(sim) {
  const { w, z, ZS } = sim;
  const px = w[H.px], py = w[H.py], x0 = px - BW * B / 2, y0 = py - BH * B / 2;
  const all = new Float32Array(BW * BH), risk = new Float32Array(BW * BH), oil = new Float32Array(BW * BH), ice = new Float32Array(BW * BH);
  let near = null, nd = Infinity, close = 0;
  for (let i = 0, n = w[H.nz]; i < n; i++) {
    const x = z[i * ZS], y = z[i * ZS + 1];
    const cx = Math.floor((x - x0) / B), cy = Math.floor((y - y0) / B);
    if (cx < 0 || cy < 0 || cx >= BW || cy >= BH) continue;
    // inflado perto pesa por vários: ele fere ao estourar
    all[cy * BW + cx] += 1;
    risk[cy * BW + cx] += z[i * ZS + Z.kind] === KIND.bloated ? 3 : 1;
    const state = z[i * ZS + Z.state];
    if (state === STATE.oil || state === STATE.tar) oil[cy * BW + cx]++;
    // congelado não fere: por enquanto é parede, e não perigo
    if (state === STATE.ice) { ice[cy * BW + cx]++; risk[cy * BW + cx] -= 0.3; continue; }
    if (state === STATE.fire) risk[cy * BW + cx]++;
    if (z[i * ZS + Z.elite]) risk[cy * BW + cx] += 8;
    const d = Math.hypot(x - px, y - py);
    if (d < 130) close++;
    if (d < nd) { nd = d; near = { x, y, d }; }
  }
  // o barril fere até onde a Pólvora leva a explosão
  const blast = 1 + 0.1 * sim.level(POWDER);
  const list = (s, f) => Array.from({ length: w[s.count] }, (_, i) => f(s.base + i * s.stride))
    .filter(o => Math.abs(o.x - px) < 800 && Math.abs(o.y - py) < 450);
  return {
    px, py, x0, y0, all, risk, oil, ice, near, close, hp: w[H.hp] / w[H.hpMax], W: sim.info.worldW, HH: sim.info.worldH,
    orbs: list(sim.sections.orbs, o => ({ x: w[o], y: w[o + 1], v: w[o + 2] })),
    picks: list(sim.sections.picks, o => ({ x: w[o], y: w[o + 1], kind: w[o + 2] })),
    barrels: list(sim.sections.barrels, o => ({ x: w[o], y: w[o + 1], fuse: w[o + 2], kind: w[o + 6], r: w[o + 4] * blast + 15 })),
    spits: list(sim.sections.spits, o => ({ x: w[o], y: w[o + 1] })),
    puddles: list(sim.sections.puddles, o => ({ x: w[o], y: w[o + 1], r: w[o + 3], kind: w[o + 4] })),
  };
}

/// Quadrado mais cheio, contando os vizinhos.
function densest(s, map, min, max) {
  let best = null;
  for (let cy = 0; cy < BH; cy++) for (let cx = 0; cx < BW; cx++) {
    let n = 0, sx = 0, sy = 0;
    for (let y = Math.max(0, cy - 1); y <= Math.min(BH - 1, cy + 1); y++)
      for (let x = Math.max(0, cx - 1); x <= Math.min(BW - 1, cx + 1); x++) {
        const v = map[y * BW + x];
        n += v; sx += v * (s.x0 + (x + 0.5) * B); sy += v * (s.y0 + (y + 0.5) * B);
      }
    if (!n || (best && n <= best.n)) continue;
    const x = sx / n, y = sy / n, d = Math.hypot(x - s.px, y - s.py);
    if (d >= min && d <= max) best = { x, y, n, d };
  }
  return best;
}

/// Movimento, igual para todos os robôs que andam: entre 16 direções, a que passa por menos zumbis,
/// com um puxão para o melhor XP ou item à vista. Ferido, foge mais e coleta menos, menos o kit.
function walk(s) {
  // um alvo de cada vez: o que vale mais pela distância
  let goal = null, worth = 0;
  const want = (o, k) => {
    const v = k / (Math.hypot(o.x - s.px, o.y - s.py) + 60);
    if (v > worth) { worth = v; goal = o; }
  };
  for (const o of s.orbs) want(o, Math.sqrt(o.v));
  for (const o of s.picks) want(o, o.kind === PICK.kit ? (s.hp < 0.7 ? 25 : 0) : o.kind === PICK.chest ? 30 : 15);
  const gd = goal ? Math.hypot(goal.x - s.px, goal.y - s.py) + 1 : 1;
  const pull = goal ? { x: (goal.x - s.px) / gd, y: (goal.y - s.py) / gd } : { x: 0, y: 0 };
  const k = 9 * (0.3 + 0.7 * s.hp);
  let best = [0, 0], cost = Infinity;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, dx = Math.cos(a), dy = Math.sin(a);
    let c = -(dx * pull.x + dy * pull.y) * k;
    for (const r of [35, 75, 130, 200, 280]) {
      const x = s.px + dx * r, y = s.py + dy * r;
      if (x < 40 || y < 40 || x > s.W - 40 || y > s.HH - 40) { c += 500 / r; continue; }
      // poça atrasa, fogo e cuspe ferem
      for (const p of s.puddles) if (p.kind !== PUDDLE.trail && r < 140 && Math.hypot(p.x - x, p.y - y) < p.r) c += 250 / r;
      for (const p of s.barrels) if (p.kind === 0 && r < 140 && Math.hypot(p.x - x, p.y - y) < p.r) c += (p.fuse > 0 ? 200 : 20) / r;
      for (const p of s.spits) if (r < 140 && Math.hypot(p.x - x, p.y - y) < 40) c += 150 / r;
      const cx = (x - s.x0) / B | 0, cy = (y - s.y0) / B | 0;
      for (let yy = Math.max(0, cy - 1); yy <= Math.min(BH - 1, cy + 1); yy++)
        for (let xx = Math.max(0, cx - 1); xx <= Math.min(BW - 1, cx + 1); xx++)
          c += s.risk[yy * BW + xx] * (xx === cx && yy === cy ? 3 : 1) * 30 / r;
    }
    if (c < cost) { cost = c; best = [dx, dy]; }
  }
  return best;
}

// ---- estratégias: recebem o que o robô vê e devolvem movimento, mira e botões ----

const [MISSILE, CAN, BARREL, MINES, DRONE, TRAIL, POWDER, FUSE, MIX, MAGNET, BOOTS, VEST,
  FLAME, TESLA, MORTAR, CRYO, CHARGE, COIL, PULSE, COCKTAIL, COLD, CAPACITOR, SHRAPNEL, GREED] = ITEMS.keys();
const still = { ax: 0, ay: 0 };
const moving = s => { const [ax, ay] = walk(s); return { ax, ay }; };

/// Só atirar, com o detonador do personagem. O Lança-chamas só abre com alguém ao alcance.
const shooter = (reach = Infinity) => () => s => {
  const t = s.near;
  return { ...moving(s), mx: t?.x ?? s.px, my: t?.y ?? s.py, fire: !!t && t.d < reach };
};

/// Congela o aglomerado e detona enquanto o gelo dura. `delay`: quanto esperar, depois do arremesso,
/// para a arma acertar com o gelo já no lugar.
const freezer = delay => () => {
  let thrown = -99, spot = null;
  return (s, w) => {
    const now = w[H.time], move = moving(s), since = now - thrown;
    // cercado, congela quem está em cima; senão, o maior aglomerado
    const crowd = (s.near?.d < 110 && densest(s, s.all, 0, 200)) || densest(s, s.all, 110, 480);
    if (w[H.prepCd] <= 0 && crowd && crowd.n >= 6) {
      thrown = now; spot = crowd;
      return { ...move, mx: crowd.x, my: crowd.y, prep: true };
    }
    const ice = densest(s, s.ice, 0, 500);
    if (since >= delay && since < 3 && (ice || since < 0.7)) {
      const t = ice ?? spot;
      return { ...move, mx: t.x, my: t.y, fire: true };
    }
    if (w[H.baitCd] <= 0 && crowd && s.close >= 5) return { ...move, mx: crowd.x, my: crowd.y, bait: true };
    // a granada recarrega: abre caminho se alguém chegou perto, ou gasta o tiro que não faz falta
    if (s.near?.d < 100) return { ...move, mx: s.near.x, my: s.near.y, fire: true };
    if (w[H.prepCd] > 1 && crowd) return { ...move, mx: crowd.x, my: crowd.y, fire: true };
    return { ...move, mx: s.px, my: s.py };
  };
};

// A regra das cartas é uma só: a primeira da lista de preferência que aparecer. Cada estratégia tem a sua
// lista, com o que serve a ela no topo; ninguém pega o que não usa se houver outra coisa.
export const strategies = {
  a: {
    name: 'a) parado, sem atirar', prefer: [],
    make: () => s => ({ ...still, mx: s.px, my: s.py }),
  },
  b: {
    name: 'b) só mísseis', role: 'shoot', prefer: [MISSILE, POWDER, FUSE, MINES, DRONE, BOOTS, VEST, MAGNET, MIX],
    make: () => s => {
      const t = s.near;
      return { ...moving(s), mx: t?.x ?? s.px, my: t?.y ?? s.py, fire: !!t };
    },
  },
  c: {
    name: 'c) preparar e detonar: óleo e mísseis', role: 'prepare', prefer: [CAN, POWDER, FUSE, TRAIL, MISSILE, BOOTS, MAGNET, VEST, MIX, MINES, DRONE],
    make: () => {
      let last = 0, thrown = -99, firing = 0;
      return (s, w) => {
        const now = w[H.time], move = moving(s);
        const oil = densest(s, s.oil, 0, 650);
        // segura o dedo enquanto a horda encharca. Solta quando juntou bastante, quando a horda
        // está em cima, ou quando o óleo está para secar; para assim que a reação pega
        const enough = oil && now - thrown > 0.9 &&
          (oil.n >= Math.min(60, 12 + 0.3 * now) || now - last > 5 || (s.near?.d < 70 && oil.n >= 8));
        if (!firing && enough) firing = now;
        if (firing && (!oil || w[H.pending] > 0 || now - firing > 1.2)) { firing = 0; last = now; }
        const crowd = densest(s, s.all, 150, 520);
        // isca dentro da poça mais nova: a horda vem se encharcar sozinha, longe do jogador
        const pool = s.puddles.filter(p => p.kind === 0 && Math.hypot(p.x - s.px, p.y - s.py) > 150).at(-1);
        const bait = !!pool && w[H.baitCd] <= 0;
        if (bait) return { ...move, mx: pool.x, my: pool.y, bait };
        if (firing) return { ...move, mx: oil.x, my: oil.y, fire: true };
        // alguém seco chegou perto demais: gasta mísseis para abrir caminho
        if (s.near?.d < 90 && w[H.prepCd] > 0) return { ...move, mx: s.near.x, my: s.near.y, fire: true };
        const prep = !!crowd && w[H.prepCd] <= 0;
        if (prep) thrown = now;
        // mira um pouco à frente do aglomerado, que está vindo na direção do jogador
        const lead = crowd ? Math.min(50 / crowd.d, 0.4) : 0;
        return { ...move, mx: crowd ? crowd.x + (s.px - crowd.x) * lead : s.px, my: crowd ? crowd.y + (s.py - crowd.y) * lead : s.py, prep };
      };
    },
  },
  // controle: como (b), mas com isca e mira no aglomerado, como (c). Separa o ganho do óleo do ganho de jogar melhor.
  d: {
    name: 'd) controle: mísseis no aglomerado, com isca, sem óleo', prefer: [MISSILE, POWDER, FUSE, MINES, DRONE, BOOTS, VEST, MAGNET, MIX],
    make: () => (s, w) => {
      const crowd = densest(s, s.all, 150, 520);
      const bait = !!crowd && w[H.baitCd] <= 0 && s.close >= 6;
      const t = bait ? crowd : densest(s, s.all, 0, 650);
      return { ...moving(s), mx: t?.x ?? s.px, my: t?.y ?? s.py, fire: !!t && !bait, bait };
    },
  },
  // as outras famílias, cada uma com o personagem que começa com ela
  f: {
    name: 'f) fogo: barris e Lança-chamas', character: 'piromaniaca', role: 'prepare',
    prefer: [TRAIL, FLAME, BARREL, VEST, FUSE, BOOTS, POWDER, COCKTAIL, MIX, MAGNET, COLD, MINES, DRONE],
    make: () => {
      let burn = 0, last = 0;
      return (s, w) => {
        const now = w[H.time], move = moving(s);
        const crowd = densest(s, s.all, 230, 500);
        // barris no meio da horda, na cara dela; a isca junta todos em volta deles
        if (w[H.prepCd] <= 0 && crowd) {
          const lead = Math.min(40 / crowd.d, 0.3);
          return { ...move, mx: crowd.x + (s.px - crowd.x) * lead, my: crowd.y + (s.py - crowd.y) * lead, prep: true };
        }
        const b = s.barrels.filter(p => { const d = Math.hypot(p.x - s.px, p.y - s.py); return d > p.r && d < 460; }).at(-1);
        if (b && w[H.baitCd] <= 0) return { ...move, mx: b.x, my: b.y, bait: true };
        // segura o fogo até a horda chegar perto, e então varre
        const t = s.near;
        if (!burn && t?.d < 130 && (s.close >= 8 || now - last > 4 || t.d < 60)) burn = now;
        if (burn && (!t || t.d > 160 || (now - burn > 1 && t.d > 110))) { burn = 0; last = now; }
        const aim = densest(s, s.all, 0, 190) ?? t;
        // com um barril perto demais, só abre o jato se não houver saída
        const trap = s.barrels.some(p => p.kind === 0 && Math.hypot(p.x - s.px, p.y - s.py) < p.r);
        return { ...move, mx: aim?.x ?? s.px, my: aim?.y ?? s.py, fire: !!burn && !!aim && (!trap || t.d < 45) };
      };
    },
  },
  g: {
    name: 'g) gelo: granada e Morteiro', character: 'geada', role: 'prepare',
    prefer: [CRYO, BOOTS, FUSE, COIL, PULSE, POWDER, VEST, MORTAR, COLD, SHRAPNEL, MAGNET, MINES, DRONE, MIX], make: freezer(0),
  },
  h: {
    name: 'h) choque: granada e Rifle Tesla', character: 'eletricista', role: 'prepare',
    prefer: [CRYO, TESLA, FUSE, POWDER, CAPACITOR, COLD, COIL, PULSE, BOOTS, VEST, MAGNET, MINES, DRONE, MIX], make: freezer(0.6),
  },
  i: {
    name: 'i) só Lança-chamas', character: 'piromaniaca', role: 'shoot',
    prefer: [FLAME, FUSE, MINES, DRONE, BOOTS, VEST, POWDER, MAGNET, MIX], make: shooter(170),
  },
  j: {
    name: 'j) só Morteiro', character: 'geada', role: 'shoot',
    prefer: [MORTAR, POWDER, FUSE, MINES, DRONE, BOOTS, VEST, MAGNET, MIX], make: shooter(),
  },
  k: {
    name: 'k) só Rifle Tesla', character: 'eletricista', role: 'shoot',
    prefer: [TESLA, FUSE, MINES, DRONE, POWDER, BOOTS, VEST, MAGNET, MIX], make: shooter(520),
  },
  // iniciante descuidado: decide devagar, atira no mais próximo, só recua do que já está perto, não desvia
  // de poça, cuspe nem inflado, nunca prepara, não usa a isca, não busca kit e pega a carta do meio
  e: {
    name: 'e) descuidado: só atira e ignora kits', prefer: null, every: 24,
    make: () => s => {
      const t = s.near;
      let ax = 0, ay = 0;
      if (t?.d < 170) {
        // foge do centro de quem está em volta
        let n = 0, x = 0, y = 0;
        for (let cy = 5; cy < 13; cy++) for (let cx = 12; cx < 20; cx++) {
          const v = s.all[cy * BW + cx];
          n += v; x += v * (s.x0 + (cx + 0.5) * B); y += v * (s.y0 + (cy + 0.5) * B);
        }
        if (n) { ax = s.px - x / n; ay = s.py - y / n; }
      } else {
        const o = s.orbs.sort((p, q) => Math.hypot(p.x - s.px, p.y - s.py) - Math.hypot(q.x - s.px, q.y - s.py))[0];
        if (o) { ax = o.x - s.px; ay = o.y - s.py; }
      }
      const l = Math.hypot(ax, ay) || 1;
      return { ax: ax / l, ay: ay / l, mx: t?.x ?? s.px, my: t?.y ?? s.py, fire: !!t };
    },
  },
};

// quem só atira foge das que preparam sozinhas; as de arremesso ele leva e nunca usa
const PREPARES = [TRAIL, COIL, PULSE, COCKTAIL], THROWN = [CAN, BARREL, CRYO, CHARGE];
export function pickCard(sim, prefer) {
  if (!prefer) return 1;
  const cards = sim.cards();
  let best = 0, rank = Infinity;
  cards.forEach((c, i) => {
    const r = prefer.indexOf(c.item);
    // carta fora da lista vale menos que a cura
    const v = r < 0 ? (c.item >= ITEMS.length ? 50 : PREPARES.includes(c.item) ? 199 : THROWN.includes(c.item) ? 150 : 99) : r;
    if (v < rank) { rank = v; best = i; }
  });
  return best;
}
