// Leitura e escrita de PNG só com o Node, para as ferramentas de arte. Cores em RGB ou RGBA de 8 bits.
import { deflateSync } from 'node:zlib';

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = buf => { let c = 0xffffffff; for (const b of buf) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function chunk(name, data) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0); out.write(name, 4, 'latin1'); data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, data.length + 8)), data.length + 8);
  return out;
}

/// `pixels`: Uint8Array com `channels` números por ponto (1, 3 ou 4). Com `palette` (RGBA), cada ponto é um índice.
export function encodePng(pixels, width, height, channels, palette) {
  const line = width * channels, raw = Buffer.alloc((line + 1) * height), tries = palette ? [0] : [0, 1, 2, 4];
  const best = Buffer.alloc(line), row = Buffer.alloc(line);
  for (let y = 0; y < height; y++) {
    let least = Infinity, chosen = 0;
    const at = y * line;
    for (const f of tries) {
      let sum = 0;
      for (let x = 0; x < line; x++) {
        const v = pixels[at + x], a = x >= channels ? pixels[at + x - channels] : 0, b = y ? pixels[at + x - line] : 0;
        let p = 0;
        if (f === 1) p = a; else if (f === 2) p = b;
        else if (f === 4) { const c = y && x >= channels ? pixels[at + x - line - channels] : 0, q = a + b - c, da = Math.abs(q - a), db = Math.abs(q - b), dc = Math.abs(q - c); p = da <= db && da <= dc ? a : db <= dc ? b : c; }
        const d = (v - p) & 255; row[x] = d; sum += d < 128 ? d : 256 - d;
      }
      if (sum < least) { least = sum; chosen = f; row.copy(best); }
    }
    raw[y * (line + 1)] = chosen; best.copy(raw, y * (line + 1) + 1);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = palette ? 3 : { 1: 0, 3: 2, 4: 6 }[channels];
  const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head)];
  if (palette) {
    const n = palette.length / 4, rgb = Buffer.alloc(n * 3), alpha = Buffer.alloc(n);
    for (let i = 0; i < n; i++) { rgb.set(palette.subarray(i * 4, i * 4 + 3), i * 3); alpha[i] = palette[i * 4 + 3]; }
    parts.push(chunk('PLTE', rgb), chunk('tRNS', alpha));
  }
  parts.push(chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(parts);
}
