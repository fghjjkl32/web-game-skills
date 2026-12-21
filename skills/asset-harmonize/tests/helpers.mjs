// Shared test helpers: temp projects, script runner, tiny PNG encoder.
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const SCRIPTS = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts');

export function project(files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'asset-test-'));
  for (const [p, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), content);
  }
  return root;
}

export function run(script, args, { cwd, env } = {}) {
  const r = spawnSync(process.execPath, [join(SCRIPTS, script), ...args], {
    cwd, encoding: 'utf8', env: env ?? { PATH: process.env.PATH },
  });
  return { code: r.status, out: r.stdout + r.stderr };
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

// pixel(x, y) -> [r, g, b, a]; colorType 6 (RGBA) or 2 (RGB, alpha ignored). filter: PNG filter type per row.
export function png(w, h, pixel, { colorType = 6, filter = 0 } = {}) {
  const ch = colorType === 6 ? 4 : 3;
  const rows = [];
  let prev = Buffer.alloc(w * ch);
  for (let y = 0; y < h; y++) {
    const line = Buffer.alloc(w * ch);
    for (let x = 0; x < w; x++) pixel(x, y).slice(0, ch).forEach((v, i) => { line[x * ch + i] = v; });
    const enc = Buffer.alloc(w * ch);
    for (let i = 0; i < line.length; i++) enc[i] = filter === 2 ? (line[i] - prev[i]) & 255 : filter === 1 ? (line[i] - (i >= ch ? line[i - ch] : 0)) & 255 : line[i];
    rows.push(Buffer.from([filter]), enc);
    prev = line;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = colorType;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// A centred opaque square on a transparent background.
export const cutout = (w = 16, h = 16) => png(w, h, (x, y) => (x > 3 && x < w - 4 && y > 3 && y < h - 4 ? [200, 80, 40, 255] : [0, 0, 0, 0]));
