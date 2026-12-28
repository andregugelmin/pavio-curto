// O lugar: o posto no meio, a rodovia, o pátio, o motel em ruínas, o ferro-velho, a plantação e o acampamento.
// Tudo é pintura: nada aqui tem colisão. Mudar o mapa é mudar as listas deste arquivo.

const LAND = 1024, PAINT = 2048, UP = Math.PI / 2;

function dice(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function sheet(size, world, back) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d', { alpha: false });
  x.fillStyle = back; x.fillRect(0, 0, size, size); x.scale(size / world.w, size / world.h);
  return x;
}

/// Postes: x, y, cor da luz. `faulty`: falha de vez em quando.
const WARM = [1.5, 1.05, 0.6], COLD = [0.75, 1.05, 1.35], GREEN = [0.75, 1.3, 0.8], RED = [1.6, 0.4, 0.3];
const LAMPS = [
  [1700, 1750, WARM], [2300, 1750, WARM], [1700, 2270, WARM], [2300, 2270, WARM, true], [1330, 1500, COLD], [1330, 2100, WARM], [2700, 2100, COLD, true], [1500, 2560, WARM], [2550, 2560, WARM],
  [300, 2830, WARM], [1250, 3150, WARM, true], [1950, 2830, WARM], [2850, 3150, WARM], [3450, 2830, WARM, true], [3900, 3150, WARM],
  [730, 300, COLD], [1050, 900, COLD, true], [730, 1500, COLD], [1050, 2150, COLD], [730, 3500, COLD],
  [2500, 1370, GREEN, true], [3080, 620, RED], [3620, 620, COLD, true], [3350, 1050, COLD], [1700, 3330, COLD], [2280, 3680, WARM, true], [3150, 3300, WARM, true], [3700, 3800, COLD], [2050, 700, WARM, true], [3750, 1900, WARM, true],
];
/// Adereços colocados à mão: nome, x, y, ângulo.
const PLACED = [
  ['island', 1820, 1880, 0], ['island', 1820, 2120, 0], ['island', 2180, 1880, 0], ['island', 2180, 2120, 0],
  ['pumpRed', 1820, 1858, UP], ['pumpRed', 1820, 1900, UP], ['pumpDown', 1842, 2110, UP], ['pumpRed', 1820, 2142, UP], ['pumpRed', 2180, 1858, UP], ['pumpDown', 2160, 1905, UP], ['pumpRed', 2180, 2098, UP], ['pumpRed', 2180, 2140, UP],
  ['carTaxi', 1905, 1905, 0.8], ['carBlue', 2270, 2060, UP], ['pickup', 1725, 2090, 4.6], ['carBurnt', 2085, 2290, 0.1], ['sign', 1420, 2700, UP], ['cone', 1960, 2310, 0], ['coneDown', 2010, 2345, 0], ['cone', 2150, 2345, 0],
  ['shelf', 2420, 1470, 0], ['shelf', 2490, 1470, 0], ['shelf', 2560, 1500, UP], ['shelf', 2470, 1580, UP], ['counter', 2660, 1530, 0], ['trash', 2330, 1690, 0], ['manhole', 2050, 2520, 0], ['manhole', 1560, 1950, 0], ['manhole', 890, 2400, 0], ['manhole', 2700, 2990, 0],
  ['carRed', 1350, 1560, UP], ['carBurnt', 1470, 1740, UP], ['carBlue', 1590, 1570, -UP], ['pickup', 2620, 2380, 0.2], ['carRed', 2450, 2480, 2.4],
  ['carBurnt', 880, 1250, 1.2], ['carTaxi', 960, 1330, 2.2], ['carRed', 840, 3230, -1.3], ['carBlue', 1400, 2920, 0.15], ['carBurnt', 1560, 3050, 2.8], ['pickup', 2420, 3040, 3.3], ['carRed', 3300, 2930, 0.4], ['carTaxi', 3420, 3010, 3.6], ['cone', 1330, 2960, 0], ['cone', 1350, 3010, 0], ['coneDown', 1300, 3040, 0],
  ['carBlue', 3080, 800, UP], ['carBurnt', 3260, 800, UP], ['carRed', 3520, 800, -UP], ['pickup', 3600, 980, UP], ['carTaxi', 3170, 990, -UP],
  ['carBurnt', 1620, 3430, 0.1], ['pickup', 1980, 3420, 0], ['carBlue', 2200, 3580, 3.1], ['tyres', 1760, 3600, 0], ['sign', 2650, 3250, UP],
];

/// `lands`: [cor, x, y, largura, altura] em unidades do mapa. A cor diz o material; o resto é asfalto.
const GRASS = '#f00', DIRT = '#0f0', SLAB = '#00f', ROAD = '#000';
const LANDS = [
  [DIRT, 560, 0, 160, 4000], [DIRT, 1060, 0, 120, 4000],
  [ROAD, 1250, 1350, 1550, 1300], [ROAD, 1450, 2600, 340, 300], [ROAD, 2280, 2600, 340, 300], [ROAD, 1000, 1820, 280, 230],
  [ROAD, 2950, 520, 780, 600], [ROAD, 3250, 1100, 200, 1800], [SLAB, 2980, 300, 720, 200], [ROAD, 1480, 3300, 940, 420], [ROAD, 1800, 3100, 220, 220],
  [DIRT, 2980, 3260, 860, 620], [DIRT, 180, 3300, 480, 560],
  [SLAB, 0, 2800, 4000, 46], [SLAB, 0, 3134, 4000, 46], [SLAB, 700, 0, 44, 4000], [SLAB, 1036, 0, 44, 4000],
  [ROAD, 0, 2846, 4000, 288], [ROAD, 744, 0, 292, 4000], [ROAD, 1000, 1850, 100, 170], [ROAD, 1480, 2780, 280, 80], [ROAD, 2310, 2780, 280, 80], [ROAD, 3270, 2780, 160, 80], [ROAD, 1820, 3120, 180, 80],
  [SLAB, 1690, 1740, 620, 520], [SLAB, 2350, 1410, 390, 230],
];

export function createScene(world) {
  const rnd = dice(4177), span = (a, b) => a + (b - a) * rnd(), props = [], land = sheet(LAND, world, '#f00'), paint = sheet(PAINT, world, '#000');
  const kx = world.w / 4000, ky = world.h / 4000;
  if (kx !== 1 || ky !== 1) { land.scale(kx, ky); paint.scale(kx, ky); }
  // manchas de terra na grama
  for (let i = 0; i < 150; i++) { land.globalAlpha = span(0.4, 0.9); land.fillStyle = DIRT; land.beginPath(); land.ellipse(span(0, 4000), span(0, 4000), span(30, 190), span(25, 130), span(0, 3), 0, 7); land.fill(); }
  land.globalAlpha = 1;
  for (const [c, x, y, w, h] of LANDS) { land.fillStyle = c; land.fillRect(x, y, w, h); }
  // acampamento no canto de cima, à esquerda
  land.fillStyle = DIRT; land.beginPath(); land.ellipse(330, 420, 230, 180, 0.3, 0, 7); land.fill();

  // borda macia: o ruído do shader a desfaz em torrões
  const soft = sheet(LAND, world, '#f00'); soft.setTransform(1, 0, 0, 1, 0, 0); soft.filter = 'blur(3px)'; soft.drawImage(land.canvas, 0, 0);

  // ---- tinta no chão ----
  const line = (c, w, ...p) => { paint.strokeStyle = c; paint.lineWidth = w; paint.beginPath(); paint.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) paint.lineTo(p[i], p[i + 1]); paint.stroke(); };
  const WHITE = '#f00', YELLOW = '#0f0', dash = d => paint.setLineDash(d);
  paint.globalCompositeOperation = 'lighter';
  line(WHITE, 5, 0, 2862, 744, 2862); line(WHITE, 5, 1036, 2862, 4000, 2862); line(WHITE, 5, 0, 3118, 744, 3118); line(WHITE, 5, 1036, 3118, 4000, 3118);
  line(WHITE, 5, 760, 0, 760, 2846); line(WHITE, 5, 1020, 0, 1020, 2846); line(WHITE, 5, 760, 3134, 760, 4000); line(WHITE, 5, 1020, 3134, 1020, 4000);
  dash([70, 50]); line(YELLOW, 7, 0, 2990, 730, 2990); line(YELLOW, 7, 1050, 2990, 4000, 2990); line(YELLOW, 7, 890, 0, 890, 2830); line(YELLOW, 7, 890, 3150, 890, 4000); dash([]);
  for (let i = 0; i < 8; i++) { line(WHITE, 16, 775 + i * 33, 2790, 775 + i * 33, 2838); line(WHITE, 16, 1052, 2868 + i * 33, 1100, 2868 + i * 33); }
  // vagas: do posto, do motel e da parada de caminhões
  const stalls = (x, y, n, w, h) => { for (let i = 0; i <= n; i++) line(WHITE, 5, x + i * w, y, x + i * w, y + h); };
  stalls(1290, 1490, 6, 60 * 2, 130); stalls(1290, 1680, 4, 120, 130); stalls(2990, 730, 8, 88, 140); stalls(2990, 910, 8, 88, 140); stalls(1530, 3350, 6, 140, 150);
  // o caminho das bombas
  line(YELLOW, 7, 1690, 1740, 2310, 1740, 2310, 2260, 1690, 2260, 1690, 1740);
  const arrow = (x, y, a) => { paint.save(); paint.translate(x, y); paint.rotate(a); line(WHITE, 11, -46, 0, 24, 0); paint.fillStyle = WHITE; paint.beginPath(); paint.moveTo(56, 0); paint.lineTo(16, -24); paint.lineTo(16, 24); paint.fill(); paint.restore(); };
  arrow(2000, 2380, -UP); arrow(1610, 2560, -UP); arrow(2450, 2700, UP); arrow(2440, 1960, UP); arrow(1560, 2130, -UP); arrow(1150, 1935, 0); arrow(600, 2925, Math.PI); arrow(1200, 3055, 0); arrow(825, 1700, UP); arrow(955, 1700, -UP);
  const words = (t, x, y, size, a = 0, c = WHITE) => { paint.save(); paint.translate(x, y); paint.rotate(a); paint.scale(0.8, 1.25); paint.fillStyle = c; paint.font = `900 ${size}px Impact, "Arial Narrow", sans-serif`; paint.textAlign = 'center'; paint.fillText(t, 0, 0); paint.restore(); };
  words('DEVAGAR', 1610, 2500, 62); words('SAÍDA', 2450, 2640, 62); words('AR', 2620, 2230, 60, 0, YELLOW); words('ÁGUA', 2620, 2300, 46, 0, YELLOW); words('PARE', 890, 2740, 70); words('MOTEL', 3350, 1300, 84); words('CAMINHÕES', 1950, 3300 + 250, 60);
  // hachura amarela em volta da loja
  for (let i = 0; i < 20; i++) line(YELLOW, 6, 2350 + i * 19, 1655, 2338 + i * 19 + 28, 1690);
  // óleo velho, pneus e marcas de freada
  const stain = (x, y, r, a) => { const g = paint.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,255,${a})`); g.addColorStop(1, 'rgba(0,0,255,0)'); paint.fillStyle = g; paint.fillRect(x - r, y - r, 2 * r, 2 * r); };
  for (let i = 0; i < 120; i++) stain(span(1260, 2790), span(1360, 2640), span(12, 60), span(0.3, 0.9));
  for (let i = 0; i < 150; i++) stain(span(0, 4000), span(2860, 3120), span(12, 50), span(0.2, 0.7));
  for (let i = 0; i < 60; i++) { stain(span(3000, 3700), span(540, 1090), span(12, 50), span(0.3, 0.8)); stain(span(1500, 2400), span(3320, 3700), span(15, 70), span(0.3, 0.8)); }
  for (let i = 0; i < 34; i++) { // duas rodas, a mesma curva
    const h = i % 2 ? [span(100, 3800), span(2900, 3080)] : [span(1350, 2650), span(1450, 2550)], a = i % 2 ? span(-0.25, 0.25) : span(0, 6.28), len = span(120, 380), bend = span(-90, 90);
    for (const off of [-13, 13]) { paint.strokeStyle = `rgba(0,0,255,${span(0.35, 0.7)})`; paint.lineWidth = 9; paint.save(); paint.translate(...h); paint.rotate(a); paint.beginPath(); paint.moveTo(0, off); paint.quadraticCurveTo(len / 2, off, len, off + bend); paint.stroke(); paint.restore(); }
  }

  // ---- peças ----
  const put = (name, x, y, angle = 0) => props.push({ name, x: x * kx, y: y * ky, angle });
  for (const p of PLACED) put(...p);
  // paredes da loja e do motel, com falhas
  const walls = (x0, y0, x1, y1, skip) => { let i = 0; for (let x = x0 + 36; x < x1; x += 74) for (const y of [y0, y1]) if (++i % skip) put('wall', x, y, UP); for (let y = y0 + 36; y < y1; y += 74) for (const x of [x0, x1]) if (++i % skip) put('wall', x, y, 0); };
  walls(2350, 1410, 2740, 1640, 4); for (let i = 0; i < 4; i++) walls(2980 + i * 180, 300, 3160 + i * 180, 500, 3);
  const scatter = (names, n, x0, y0, x1, y1) => { for (let i = 0; i < n; i++) put(names[(rnd() * names.length) | 0], span(x0, x1), span(y0, y1), span(0, 6.28)); };
  scatter(['rubble', 'bricks', 'bricks', 'trash'], 12, 2330, 1400, 2780, 1680); scatter(['rubble', 'bricks', 'shelf'], 16, 2990, 310, 3690, 500);
  scatter(['bricks', 'trash', 'tyres', 'coneDown', 'bones'], 22, 1270, 1370, 2780, 2640); scatter(['tyres', 'trash', 'bones', 'rubble'], 16, 0, 2870, 4000, 3110); scatter(['trash', 'bricks', 'bones'], 10, 770, 0, 1010, 4000);
  scatter(['trash', 'bones', 'tyres'], 10, 3000, 540, 3700, 1090); scatter(['tyres', 'trash'], 12, 1500, 3320, 2400, 3700);
  // ferro-velho em fileiras
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) if (rnd() < 0.8) put(['carBurnt', 'carBurnt', 'carRed', 'carBlue', 'pickup', 'carTaxi'][(rnd() * 6) | 0], 3060 + i * 135 + span(-12, 12), 3340 + r * 145 + span(-10, 10), span(-0.3, 0.3) + (rnd() < 0.5 ? 0 : Math.PI));
  scatter(['tyres', 'tyres', 'rubble'], 16, 2990, 3270, 3830, 3870);
  // plantação, acampamento e mato
  for (let r = 0; r < 7; r++) for (let i = 0; i < 11; i++) if (rnd() < 0.72) put('grass', 210 + i * 42 + span(-6, 6), 3340 + r * 78 + span(-5, 5), 0);
  scatter(['bones', 'trash', 'rubble'], 9, 180, 300, 480, 540);
  const wild = (x, y) => { for (const [, a, b, w, h] of LANDS) if (x > a - 25 && x < a + w + 25 && y > b - 25 && y < b + h + 25) return false; return true; };
  for (let i = 0; i < 900; i++) { const x = span(20, 3980), y = span(20, 3980); if (wild(x, y)) put(rnd() < 0.2 ? 'bushes' : 'grass', x, y, span(0, 6)); }
  props.sort((a, b) => a.y - b.y);
  const lamps = LAMPS.map(([x, y, color, faulty], i) => ({ x: x * kx, y: y * ky, color, faulty: !!faulty, seed: i * 3.7, flip: i % 2 === 1 }));
  return { land: soft.canvas, paint: paint.canvas, props, lamps };
}
