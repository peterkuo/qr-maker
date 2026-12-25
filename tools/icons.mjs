// Custom QR finder-pattern icon for QR Maker (deep indigo #234B5E + warm paper #F6F5F1).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

// 13x13 minimalist QR motif (centered inside padding)
const GRID = [
  '1111101011111',
  '1000100010001',
  '1010101010101',
  '1000100010001',
  '1111101011111',
  '0000001000000',
  '1011011101010',
  '0000001010101',
  '1111100110011',
  '1000101001100',
  '1010101110111',
  '1000100010001',
  '1111101011101'
];

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const pad = Math.round(n * 0.16);
  const cell = (n - pad * 2) / GRID.length;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let ink = false;
      const gx = Math.floor((x - pad) / cell);
      const gy = Math.floor((y - pad) / cell);
      if (gx >= 0 && gx < GRID.length && gy >= 0 && gy < GRID.length) {
        ink = GRID[gy][gx] === '1';
      }
      data.writeUIntBE(ink ? 0xf6f5f1 : 0x234b5e, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
