// Run: node --test skills/game-feel/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ease, tween, damp, createShake, createHitstop, squash, landingSquash, clamp } from '../scripts/feel.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test('every easing starts at 0 and ends at 1', () => {
  for (const [name, fn] of Object.entries(ease)) {
    close(fn(0), 0, 1e-9);
    close(fn(1), 1, 1e-9);
    assert.ok(Number.isFinite(fn(0.5)), name);
  }
});

test('quad/cubic/expo are monotonic; back overshoots and anticipates', () => {
  for (const name of ['inQuad', 'outQuad', 'inOutQuad', 'inCubic', 'outCubic', 'inOutCubic', 'outExpo']) {
    let prev = -Infinity;
    for (let i = 0; i <= 100; i++) {
      const v = ease[name](i / 100);
      assert.ok(v >= prev - 1e-12, `${name} decreases at ${i}`);
      prev = v;
    }
  }
  assert.ok(Math.max(...Array.from({ length: 101 }, (_, i) => ease.outBack(i / 100))) > 1.05);
  assert.ok(Math.min(...Array.from({ length: 101 }, (_, i) => ease.inBack(i / 100))) < -0.05);
});

test('tween clamps outside its duration', () => {
  assert.equal(tween(10, 20, -1, 1), 10);
  assert.equal(tween(10, 20, 5, 1), 20);
  close(tween(0, 100, 0.5, 1, ease.linear), 50);
  assert.equal(tween(0, 1, 0, 0), 1);
});

test('damp gives the same result at 60 Hz and 120 Hz', () => {
  let a = 0, b = 0;
  for (let i = 0; i < 60; i++) a = damp(a, 100, 8, 1 / 60);
  for (let i = 0; i < 120; i++) b = damp(b, 100, 8, 1 / 120);
  close(a, b, 1e-9);
  assert.ok(a > 99 && a < 100);
});

test('shake: trauma clamps, decays to zero, offset stays within max', () => {
  const s = createShake({ maxOffset: 10, maxAngle: 0.1, decay: 2, seed: 7 });
  s.add(0.7); s.add(0.7);
  assert.equal(s.trauma, 1);
  let maxSeen = 0;
  for (let i = 0; i < 60; i++) {
    const o = s.update(1 / 60);
    maxSeen = Math.max(maxSeen, Math.abs(o.x), Math.abs(o.y));
    assert.ok(Math.abs(o.angle) <= 0.1 + 1e-12);
  }
  assert.ok(maxSeen > 0 && maxSeen <= 10, `max offset ${maxSeen}`);
  close(s.trauma, 0, 1e-9);
  assert.deepEqual(s.update(1 / 60), { x: 0, y: 0, angle: 0 });
});

test('shake: small hits are much weaker than big ones (trauma squared)', () => {
  const peak = amount => {
    const s = createShake({ seed: 3, decay: 0 });
    s.add(amount);
    let m = 0;
    for (let i = 0; i < 120; i++) { const o = s.update(1 / 60); m = Math.max(m, Math.hypot(o.x, o.y)); }
    return m;
  };
  const r = peak(0.2) / peak(1);
  assert.ok(r > 0.02 && r < 0.06, `ratio ${r}`);
});

test('shake: deterministic per seed, and scale 0 (reduced motion) gives no movement', () => {
  const run = seed => { const s = createShake({ seed }); s.add(1); return [1, 2, 3].map(() => s.update(1 / 60).x); };
  assert.deepEqual(run(5), run(5));
  assert.notDeepEqual(run(5), run(6));
  const still = createShake({ scale: 0 });
  still.add(1);
  assert.deepEqual(still.update(1 / 60), { x: 0, y: 0, angle: 0 });
});

test('hitstop: freezes gameplay dt, passes the leftover of the last frame, overlapping hits take the max', () => {
  const h = createHitstop();
  assert.equal(h.update(0.016), 0.016);
  h.hit(50);
  assert.equal(h.update(0.02), 0);
  assert.equal(h.update(0.02), 0);
  close(h.update(0.02), 0.01, 1e-12);
  assert.equal(h.active, false);
  h.hit(60); h.hit(30); h.hit(40);
  close(h.remainingMs, 60);
  h.hit(10_000);
  assert.equal(h.remainingMs, 200, 'capped by maxMs');
});

test('squash keeps area and landingSquash settles to 1', () => {
  for (const a of [-0.5, -0.2, 0, 0.3, 1]) { const { sx, sy } = squash(a); close(sx * sy, 1, 1e-12); }
  assert.throws(() => squash(-1), RangeError);
  const first = landingSquash(0);
  assert.ok(first.sy < 1 && first.sx > 1, 'squashed wide on impact');
  assert.deepEqual(landingSquash(0.5), { sx: 1, sy: 1 });
  assert.equal(clamp(2), 1);
});
