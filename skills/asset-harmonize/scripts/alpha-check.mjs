#!/usr/bin/env node
// Check that PNG cutouts really have a transparent background (generated "transparent" images often do not).
// Usage: node alpha-check.mjs <file.png>... [--min-transparent 0.05] [--json]
// Passes when the PNG has an alpha channel (or tRNS), all four corners are transparent and at least
// --min-transparent of the pixels are transparent. Exit 1 if any file fails.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Decode a PNG into { width, height, alphaAt(x, y) -> 0..255, hasAlpha }. All bit depths, non-interlaced.
export function decodePng(buf) {
  if (!buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG file');
  let off = 8, ihdr, palAlpha = null, trnsKey = null;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('latin1', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') ihdr = { w: data.readUInt32BE(0), h: data.readUInt32BE(4), depth: data[8], color: data[9], interlace: data[12] };
    else if (type === 'tRNS') { palAlpha = data; trnsKey = data; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (!ihdr) throw new Error('PNG has no IHDR');
  const { w, h, depth, color, interlace } = ihdr;
  if (interlace) throw new Error('interlaced PNG is not supported; re-save without interlacing');
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[color];
  if (!channels) throw new Error(`unknown PNG color type ${color}`);
  const bitsPerPixel = channels * depth;
  const bpp = Math.max(1, bitsPerPixel >> 3); // filter step in bytes
  const stride = Math.ceil((w * bitsPerPixel) / 8);
  const bps = depth === 16 ? 2 : 1;
  const raw = inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = px.subarray(y * stride, (y + 1) * stride);
    const prev = y ? px.subarray((y - 1) * stride, y * stride) : Buffer.alloc(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? out[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (ft === 1) v += a;
      else if (ft === 2) v += b;
      else if (ft === 3) v += (a + b) >> 1;
      else if (ft === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[i] = v & 255;
    }
  }
  // Sample value of channel ch at (x, y): packed bits below 8, high byte for 16-bit.
  const sample = depth < 8
    ? (x, y) => (px[y * stride + ((x * depth) >> 3)] >> (8 - depth - ((x * depth) & 7))) & ((1 << depth) - 1)
    : (x, y, ch) => px[y * stride + x * bpp + ch * bps];
  let alphaAt;
  let hasAlpha = true;
  if (color === 6) alphaAt = (x, y) => sample(x, y, 3);
  else if (color === 4) alphaAt = (x, y) => sample(x, y, 1);
  else if (color === 3 && palAlpha) alphaAt = (x, y) => { const i = sample(x, y, 0); return i < palAlpha.length ? palAlpha[i] : 255; };
  else if ((color === 0 || color === 2) && trnsKey) {
    const key = [];
    for (let ch = 0; ch < channels; ch++) key.push(depth === 16 ? trnsKey.readUInt16BE(ch * 2) >> 8 : trnsKey.readUInt16BE(ch * 2));
    alphaAt = (x, y) => (key.every((k, ch) => sample(x, y, ch) === k) ? 0 : 255);
  } else { hasAlpha = false; alphaAt = () => 255; }
  return { width: w, height: h, hasAlpha, alphaAt };
}

export function checkAlpha(buf, minTransparent = 0.05) {
  const img = decodePng(buf);
  const { width: w, height: h, alphaAt } = img;
  let clear = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alphaAt(x, y) < 16) clear++;
  const share = clear / (w * h);
  const corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].every(([x, y]) => alphaAt(x, y) < 16);
  const problems = [];
  if (!img.hasAlpha) problems.push('no alpha channel (background is opaque)');
  else {
    if (!corners) problems.push('corners are not transparent (background was painted, e.g. a fake checkerboard)');
    if (share < minTransparent) problems.push(`only ${(share * 100).toFixed(1)}% transparent pixels`);
  }
  return { ok: problems.length === 0, width: w, height: h, transparent: Number(share.toFixed(4)), problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: o, positionals } = parseArgs({
    allowPositionals: true,
    options: { 'min-transparent': { type: 'string', default: '0.05' }, json: { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' } },
  });
  if (o.help) { const { readFileSync: rf } = await import('node:fs'); console.log(rf(new URL(import.meta.url), 'utf8').split('\n').slice(1).filter((l, i, a) => a.slice(0, i + 1).every((x) => x.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
  if (!positionals.length) { console.error('usage: node alpha-check.mjs <file.png>... [--min-transparent 0.05] [--json]'); process.exit(1); }
  let bad = 0;
  const results = {};
  for (const f of positionals) {
    let r;
    try { r = checkAlpha(readFileSync(f), Number(o['min-transparent'])); } catch (err) { r = { ok: false, problems: [err.message] }; }
    results[f] = r;
    if (!r.ok) bad++;
    if (!o.json) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${f}${r.width ? ` ${r.width}x${r.height}, ${(r.transparent * 100).toFixed(1)}% transparent` : ''}${r.problems.length ? ` - ${r.problems.join('; ')}` : ''}`);
  }
  if (o.json) console.log(JSON.stringify(results, null, 2));
  process.exit(bad ? 1 : 0);
}
