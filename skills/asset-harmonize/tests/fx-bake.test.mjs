import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { parsePalette, tile, PLAYER } from '../scripts/fx-bake.mjs';

test('palette is sorted dark to bright and rejects non-hex', () => {
  assert.deepEqual(parsePalette('#fff, #102030,#888888'), ['#102030', '#888888', '#fff']);
  assert.throws(() => parsePalette('red,#fff'), /red/);
  assert.throws(() => parsePalette(''), /hex/);
});

const clip = (n) => ({ w: 2, h: 1, fps: 10, frames: Array.from({ length: n }, (_, i) => ({ clear: Uint8Array.of(200, i, 0, 40, 9, 9, 9, 200) })) });

test('one-shots are cut and faded, loops and short clips stay whole', () => {
  const cut = tile(clip(20), { loop: false, seconds: 0.8 });
  assert.equal(cut.frames, 8);
  const alpha = (s, f) => s.data[(Math.floor(f / s.cols) * s.width + (f % s.cols) * 2 + 1) * 4 + 3];
  assert.deepEqual([alpha(cut, 0), alpha(cut, 6), alpha(cut, 7)], [200, 200, 100]);
  assert.equal(tile(clip(20), { loop: true, seconds: 0.8 }).frames, 20);
  assert.equal(alpha(tile(clip(4), { loop: false, seconds: 0.8 }), 3), 200);
});

test('half-transparent colour is stored as it is, not darkened', () => {
  assert.deepEqual([...tile(clip(1), { loop: false, seconds: 1 }).data.subarray(0, 4)], [200, 0, 0, 40]);
});

test('player draws the right frame, ends one-shots and wraps loops', () => {
  const sheet = { src: 'a.png', w: 40, h: 20, px: 10, py: 15, cols: 4, fps: 30, loop: false };
  const calls = [];
  const ctx = { globalAlpha: 1, save() {}, restore() {}, translate() {}, scale() {}, drawImage: (...a) => calls.push(a.slice(1)) };
  const g = { Image: class { complete = true; naturalWidth = 1; }, FX_BASE: '', FX_SHEETS: { a: { ...sheet, frames: 30 }, l: { ...sheet, frames: 6, loop: true } } };
  vm.runInNewContext(PLAYER, g);
  assert.equal(g.FX.draw(ctx, 'a', 0, 0, 5.01 / 30, 2), true);
  assert.deepEqual(calls[0], [40, 20, 40, 20, -20, -30, 80, 40]); // frame 5: column 1, row 1
  assert.equal(g.FX.draw(ctx, 'a', 0, 0, 1.01, 2), false);
  assert.equal(g.FX.draw(ctx, 'l', 0, 0, 7.01 / 30, 1), true);
  assert.deepEqual(calls.at(-1).slice(0, 2), [40, 0]); // frame 7 wraps to 1
});
