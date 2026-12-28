// Os robôs que jogam sozinhos. `smoke.mjs` mede o equilíbrio com eles, e na página
// `await jogo.robo(180)` no console joga 180 segundos com a estratégia de preparar e detonar.
import { H, Z, KIND, DIG, BOSS, CHARGE as RUSH, ITEMS, STATE, PICK, PUDDLE, EVOLUTIONS } from './sim.mjs';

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
    const kind = z[i * ZS + Z.kind];
    // sob o chão ninguém o vê, mas quando a terra se mexe dá para sair de perto
    if (kind === KIND.digger && z[i * ZS + Z.aux] !== DIG.out) { if (z[i * ZS + Z.aux] === DIG.rising) risk[cy * BW + cx] += 3; continue; }
    // chefe e ninho valem o ataque por muitos
    all[cy * BW + cx] += kind >= KIND.butcher ? 15 : kind === KIND.nest ? 8 : 1;
    // inflado perto pesa por vários: ele fere ao estourar
    risk[cy * BW + cx] += kind === KIND.bloated ? 3 : 1;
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
  const bosses = list(sim.sections.bosses, o => ({ x: w[o + BOSS.x], y: w[o + BOSS.y], kind: w[o + BOSS.kind], phase: w[o + BOSS.phase],
    angle: w[o + BOSS.angle], plates: w[o + BOSS.plates], r: sim.radius(w[o + BOSS.kind]) }));
  return {
    bosses, px, py, x0, y0, all, risk, oil, ice, near, close, hp: w[H.hp] / w[H.hpMax], W: sim.info.worldW, HH: sim.info.worldH,
    orbs: list(sim.sections.orbs, o => ({ x: w[o], y: w[o + 1], v: w[o + 2] })),
    picks: list(sim.sections.picks, o => ({ x: w[o], y: w[o + 1], kind: w[o + 2] })),
    barrels: list(sim.sections.barrels, o => ({ x: w[o], y: w[o + 1], fuse: w[o + 2], kind: w[o + 6], r: w[o + 4] * blast + 15 })),
    spits: list(sim.sections.spits, o => ({ x: w[o], y: w[o + 1] })),
    puddles: list(sim.sections.puddles, o => ({ x: w[o], y: w[o + 1], r: w[o + 3], kind: w[o + 4], gentle: w[o + 6] === 1 })),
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

/// Quanto um ponto é perigoso por causa de um chefe: o corpo, a faixa da investida e o alcance do pisão.
function bossDanger(b, x, y) {
  const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy);
  let c = d < b.r + 60 ? 900 : d < b.r + 140 ? 200 : 0;
  if (b.kind === KIND.butcher && (b.phase === RUSH.aim || b.phase === RUSH.run)) {
    const along = dx * Math.cos(b.angle) + dy * Math.sin(b.angle), side = Math.abs(dy * Math.cos(b.angle) - dx * Math.sin(b.angle));
    if (along > 0 && along < 720 && side < b.r + 40) c += 900;
  }
  if (b.kind === KIND.colossus && d < 200) c += b.phase ? 900 : 250;
  return c;
}

/// Sem nada melhor para fazer com o detonador, todos atiram no chefe que já dá para ferir.
const hunter = reach => (s, act) => {
  if (act.fire || act.prep || act.bait) return act;
  const b = s.bosses.filter(b => !b.plates && Math.hypot(b.x - s.px, b.y - s.py) < reach + b.r)
    .sort((p, q) => Math.hypot(p.x - s.px, p.y - s.py) - Math.hypot(q.x - s.px, q.y - s.py))[0];
  return b ? { ...act, mx: b.x, my: b.y, fire: true } : act;
};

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
      for (const p of s.puddles) if (!p.gentle && p.kind !== PUDDLE.trail && p.kind !== PUDDLE.ice && r < 140 && Math.hypot(p.x - x, p.y - y) < p.r) c += 250 / r;
      for (const p of s.barrels) if (p.kind === 0 && r < 140 && Math.hypot(p.x - x, p.y - y) < p.r) c += (p.fuse > 0 ? 200 : 20) / r;
      for (const p of s.spits) if (r < 140 && Math.hypot(p.x - x, p.y - y) < 40) c += 150 / r;
      for (const b of s.bosses) c += bossDanger(b, x, y) / r;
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
  FLAME, TESLA, MORTAR, CRYO, CHARGE, COIL, PULSE, COCKTAIL, COLD, CAPACITOR, SHRAPNEL, GREED,
  SPRINKLER, TARBALL, EMBERS, FIREWALL, LANCE, AURA, STORM, FENCE, SAW, BOOMERANG, TURRET, SHOTGUN, SWARM, TIMEBOMB, SPIKES, LASER,
  LOADER, SCOPE, CRIT, REGEN, ARMOR, TAPE, FUEL, ICEBREAKER, LUCK, ECHO] = ITEMS.keys();
/// O que quem só atira pega: a arma da mão e as que ferem sem aplicar estado.
const NEUTRAL = [SAW, LASER, TURRET, BOOMERANG, SHOTGUN, SPIKES, SWARM, TIMEBOMB, LOADER, FUSE, POWDER, SCOPE, CRIT, VEST, ARMOR, REGEN, BOOTS, ECHO, MINES, DRONE, MAGNET, MIX, GREED, LUCK, TAPE];
const still = { ax: 0, ay: 0 };
const moving = s => { const [ax, ay] = walk(s); return { ax, ay }; };

/// Alvo de quem só atira: o mais próximo, ou o chefe quando ninguém está em cima.
const target = (s, reach) => {
  const b = s.bosses.find(b => !b.plates && Math.hypot(b.x - s.px, b.y - s.py) < Math.min(reach, 600));
  return b && !(s.near?.d < 90) ? { ...b, d: 0 } : s.near;
};

/// Só atirar, com o detonador do personagem. O Lança-chamas só abre com alguém ao alcance.
const shooter = (reach = Infinity) => () => s => {
  const t = target(s, reach);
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
    // quem já está em cima vem antes do gelo lá longe
    if (s.close >= 3 && s.near?.d < 80) return { ...move, mx: s.near.x, my: s.near.y, fire: true };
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
    name: 'b) só mísseis', role: 'shoot', prefer: [MISSILE, ...NEUTRAL],
    make: () => s => {
      const t = target(s, 600);
      return { ...moving(s), mx: t?.x ?? s.px, my: t?.y ?? s.py, fire: !!t };
    },
  },
  c: {
    name: 'c) preparar e detonar: óleo e mísseis', role: 'prepare', prefer: [CAN, POWDER, FUSE, MISSILE, SPIKES, TARBALL, MIX, SAW, BOOMERANG, FUEL, ARMOR, VEST, REGEN, BOOTS],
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
    name: 'd) controle: mísseis no aglomerado, com isca, sem óleo', prefer: [MISSILE, ...NEUTRAL],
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
    prefer: [FLAME, EMBERS, TARBALL, FUEL, COLD, BARREL, SPRINKLER, FIREWALL, VEST, COIL, TRAIL, FUSE, POWDER, TAPE, ARMOR, BOOTS, COCKTAIL, REGEN, MAGNET],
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
    prefer: [CRYO, LANCE, MORTAR, ICEBREAKER, FUSE, AURA, POWDER, COLD, COIL, SWARM, PULSE, FUEL, VEST, BOOTS, SHRAPNEL, ARMOR, REGEN, MAGNET], make: freezer(0),
  },
  h: {
    name: 'h) choque: granada e Rifle Tesla', character: 'eletricista', role: 'prepare',
    prefer: [TESLA, CRYO, FENCE, CAPACITOR, FUSE, LANCE, STORM, COLD, COIL, FUEL, SCOPE, AURA, VEST, BOOTS, ARMOR, REGEN, MAGNET], make: freezer(0.6),
  },
  i: {
    name: 'i) só Lança-chamas', character: 'piromaniaca', role: 'shoot',
    prefer: [FLAME, ...NEUTRAL], make: shooter(170),
  },
  j: {
    name: 'j) só Morteiro', character: 'geada', role: 'shoot',
    prefer: [MORTAR, ...NEUTRAL], make: shooter(),
  },
  k: {
    name: 'k) só Rifle Tesla', character: 'eletricista', role: 'shoot',
    prefer: [TESLA, ...NEUTRAL], make: shooter(520),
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

// ---- ataque automático, o padrão do jogo: a simulação dispara e arremessa; ao robô restam andar, mirar e a isca ----

/// Mira no que já está preparado (`ripe`), quando juntou o bastante ou a horda chegou perto. Enquanto não junta, mira em
/// quem está em cima ou no aglomerado mais limpo, para não gastar o preparo cedo.
const aimer = ({ ripe, reach, enough = () => 10 }) => () => (s, w) => {
  const move = moving(s), at = (t, bait = false) => ({ ...move, mx: t?.x ?? s.px, my: t?.y ?? s.py, bait });
  const map = ripe(s), clump = densest(s, map, 0, reach);
  if (w[H.baitCd] <= 0) {
    // a isca junta a horda na poça mais nova; sem poça, no preparo que já existe
    const pool = s.puddles.filter(p => (p.kind === PUDDLE.oil || p.kind === PUDDLE.ice) && Math.hypot(p.x - s.px, p.y - s.py) > 150).at(-1);
    const t = pool ?? (s.close >= 5 ? densest(s, s.all, 150, 480) : null);
    if (t) return at(t, true);
  }
  if (clump && (clump.n >= enough(w[H.time]) || (s.near?.d < 70 && clump.n >= 6))) return at(clump);
  if (s.near?.d < 90) return at(s.near);
  const boss = s.bosses.find(b => !b.plates && Math.hypot(b.x - s.px, b.y - s.py) < reach + b.r);
  if (boss) return at(boss);
  return at(densest(s, s.all.map((n, i) => n - map[i]), 90, reach) ?? clump ?? s.near);
};

/// O Lança-chamas só abre com alguém na frente: varre quem está perto e, sem ninguém, acende o barril ao alcance.
const sweeper = () => (s, w) => {
  const move = moving(s), at = (t, bait = false) => ({ ...move, mx: t?.x ?? s.px, my: t?.y ?? s.py, bait });
  const far = s.barrels.filter(p => { const d = Math.hypot(p.x - s.px, p.y - s.py); return d > p.r && d < 460; }).at(-1);
  if (far && w[H.baitCd] <= 0) return at(far, true);
  return at((s.near?.d < 60 && s.near) || densest(s, s.all, 0, 190) || s.near);
};

const AUTO = {
  c: aimer({ ripe: s => s.oil, reach: 600, enough: t => Math.min(45, 10 + 0.25 * t) }), f: sweeper,
  g: aimer({ ripe: s => s.ice, reach: 480 }), h: aimer({ ripe: s => s.ice, reach: 480 }),
};

// quem prepara também caça o chefe, até onde a arma alcança
for (const [key, reach] of Object.entries({ c: 600, f: 170, g: 480, h: 480 })) {
  const { make } = strategies[key], hunt = hunter(reach);
  strategies[key].make = () => { const think = make(); return (s, w) => hunt(s, think(s, w)); };
  strategies[key].auto = AUTO[key];
}
// quem começa também joga no automático. Os que só atiram ficam nos botões: no automático, todo mundo prepara
strategies.e.auto = strategies.e.make;

/// Quem não planeja tudo de antemão, e joga como a estratégia dela: `monta` completa o que já tem e aceita o que o
/// sorteio traz; `acaso` pega qualquer carta. São elas que medem a variedade: cada semente dá outra construção.
for (const key of ['c', 'f', 'g', 'h']) {
  const base = strategies[key], family = base.name.slice(3).split(':')[0];
  strategies[key + 'm'] = { ...base, name: `${key}m) ${family}, montando com o que vem`, pick: 'monta', suit: key, prefer: null };
  strategies[key + 'r'] = { ...base, name: `${key}r) ${family}, cartas ao acaso`, pick: 'acaso', prefer: null };
}

/// Gerador próprio do robô, para a escolha dele não mexer no sorteio da partida.
export function chance(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/// O que combina com o ataque de cada personagem, pelo que as cartas dizem: o que prepara, o que detona o que ele
/// prepara e as passivas que aumentam a reação. Não há ordem: são muitas, e o sorteio decide quais vêm.
const SUITS = {
  // o que queima o óleo sozinho (fogo e choque) rouba a cadeia dele: fica de fora
  c: [TRAIL, SPRINKLER, TARBALL, DRONE, MINES, TIMEBOMB, SWARM, CRYO, POWDER, FUEL, COLD, MIX, FUSE, TAPE],
  f: [EMBERS, FIREWALL, COCKTAIL, BARREL, CHARGE, CAN, SPRINKLER, TARBALL, TRAIL, STORM, TESLA, COLD, FUEL, TAPE, POWDER, FUSE, CAPACITOR],
  g: [LANCE, AURA, PULSE, TIMEBOMB, SWARM, DRONE, MINES, MISSILE, SPIKES, SAW, ICEBREAKER, SHRAPNEL, COLD, FUEL, POWDER, FUSE],
  h: [STORM, FENCE, COIL, LANCE, AURA, PULSE, CAN, SPRINKLER, CAPACITOR, COLD, FUEL, ICEBREAKER, SCOPE, FUSE],
};

/// O que mantém qualquer um de pé.
const GUARDS = [VEST, ARMOR, REGEN, BOOTS];

/// Quanto quem monta quer uma carta. Primeiro o que combina com o ataque dele, depois terminar o que começou e
/// a passiva que evolui uma arma dele; dentro disso, o sorteio.
function appeal(sim, c, roll, first, suit) {
  if (c.item >= ITEMS.length) return sim.w[H.hp] < sim.w[H.hpMax] * 0.4 ? 50 : 0;
  const hand = c.item === sim.fireItem || c.item === sim.prepItem || c.item === first;
  const evolves = EVOLUTIONS[c.item], partner = Object.entries(EVOLUTIONS).some(([arm, e]) => e.passive === c.item && sim.level(+arm) > 0 && !sim.evolved(+arm));
  let v = roll * 2 + (hand ? 5 : suit.includes(c.item) ? 4 : GUARDS.includes(c.item) ? 3 : 0);
  if (c.level > 1) v += c.level * 0.8;
  if (partner && c.level === 1) v += 4;
  if (evolves && !sim.evolved(c.item) && sim.level(evolves.passive) > 0) v += 2;
  return v;
}

// quem só atira foge das que preparam sozinhas
const STATES = [CAN, CRYO, FLAME, TESLA, TRAIL, COIL, PULSE, COCKTAIL, SPRINKLER, TARBALL, EMBERS, FIREWALL, LANCE, AURA, STORM, FENCE], THROWN = [BARREL, CHARGE];
/// Que carta o robô escolhe. `strategy` traz `pick` ou a lista `prefer`; `roll` sorteia.
export function pickCard(sim, strategy, roll = Math.random) {
  // a página passa só a lista
  const { prefer, pick, first, suit } = Array.isArray(strategy) || !strategy ? { prefer: strategy } : strategy;
  if (pick === 'acaso') return Math.floor(roll() * 3);
  const cards = sim.cards();
  if (pick === 'monta') {
    const v = cards.map(c => appeal(sim, c, roll(), first, SUITS[suit] ?? []));
    return v.indexOf(Math.max(...v));
  }
  if (!prefer) return 1;
  let best = 0, rank = Infinity;
  cards.forEach((c, i) => {
    const r = prefer.indexOf(c.item);
    // carta fora da lista vale menos que a cura
    const v = r < 0 ? (c.item >= ITEMS.length ? 50 : STATES.includes(c.item) ? 199 : THROWN.includes(c.item) ? 150 : 99) : r;
    if (v < rank) { rank = v; best = i; }
  });
  return best;
}
