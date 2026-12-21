// Run: node --test skills/game-performance/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { frameStats, heapStats, probeSnippet } from '../scripts/frame-probe.mjs';

const SCRIPT = fileURLToPath(new URL('../scripts/frame-probe.mjs', import.meta.url));

test('percentiles use nearest rank and the verdict reports hitches first', () => {
  const d = [...Array(95).fill(16), 20, 25, 30, 40, 100];
  const r = frameStats(d);
  assert.equal(r.frames, 100);
  assert.equal(r.p50Ms, 16);
  assert.equal(r.p95Ms, 16);
  assert.equal(r.p99Ms, 40);
  assert.equal(r.maxMs, 100);
  assert.equal(r.missed, 3, 'frames over 1.5 x budget (25 ms): 30, 40, 100');
  assert.equal(r.hitches, 1);
  assert.deepEqual(r.worstMs, [100, 40, 30, 25, 20]);
  assert.match(r.verdict, /1 hitch/);
});

test('steady 60 fps is within budget; slow p95 is reported', () => {
  const ok = frameStats(Array(120).fill(1000 / 60));
  assert.equal(ok.fps, 60);
  assert.equal(ok.missed, 0);
  assert.equal(ok.verdict, 'within budget');
  const slow = frameStats([...Array(80).fill(16.7), ...Array(20).fill(24)]);
  assert.equal(slow.hitches, 0);
  assert.match(slow.verdict, /p95 24 ms is over budget/);
  assert.equal(frameStats([12, 12], { budgetMs: 8.33 }).missed, 0, '12 ms is under 1.5 x 8.33');
});

test('empty and invalid input', () => {
  assert.deepEqual(frameStats([]), { frames: 0, verdict: 'no frames recorded' });
  assert.equal(frameStats([NaN, -1, 16]).frames, 1);
});

test('heap stats: rises are allocation, drops are GCs', () => {
  const mb = 1048576;
  const h = heapStats([10 * mb, 10 * mb + 2048, 10 * mb + 4096, 9 * mb, 9 * mb + 1024]);
  assert.equal(h.gcDrops, 1);
  assert.equal(h.allocKBPerFrame, 1.25); // (2 + 2 + 1) KB of rises over 4 frame steps
  assert.equal(heapStats([1]), null);
});

function fakePage({ deltas, hidden = false, withMemory = true }) {
  let now = 0, i = 0, heap = 50 * 1048576;
  const queue = [], timers = [];
  const ctx = {
    devicePixelRatio: 2,
    document: { hidden },
    performance: { get memory() { return withMemory ? { usedJSHeapSize: heap } : undefined; } },
    requestAnimationFrame: cb => queue.push(cb),
    setTimeout: (cb, ms) => timers.push({ at: now + ms, cb }),
  };
  ctx.globalThis = ctx;
  const run = () => {
    while (queue.length) {
      const cb = queue.shift();
      if (i > 0) { now += deltas[(i - 1) % deltas.length]; heap += 4096; }
      i++;
      cb(now);
    }
    now += 10_000;
    for (const t of timers) if (t.at <= now) t.cb();
  };
  return { ctx, run };
}

test('the snippet is self-contained and measures rAF deltas in a page', async () => {
  const { ctx, run } = fakePage({ deltas: [16, 16, 16, 34] });
  const p = vm.runInNewContext(probeSnippet({ durationMs: 400 }), ctx);
  run();
  const r = await p;
  assert.ok(r.frames >= 20 && r.frames <= 25, `frames ${r.frames}`);
  assert.equal(r.maxMs, 34);
  assert.equal(r.virtualClock, false);
  assert.equal(r.devicePixelRatio, 2);
  assert.equal(r.heap.allocKBPerFrame, 4);
  assert.equal(r.stopped, undefined);
});

test('the snippet flags a virtual clock (manual rAF mode) and never hangs on a stalled rAF', async () => {
  const fixed = fakePage({ deltas: [1000 / 60] });
  const p1 = vm.runInNewContext(probeSnippet({ durationMs: 500 }), fixed.ctx);
  fixed.run();
  assert.equal((await p1).virtualClock, true);

  const ctx = { document: { hidden: true }, performance: {}, requestAnimationFrame: () => {}, setTimeout: cb => cb() };
  ctx.globalThis = ctx;
  const r = await vm.runInNewContext(probeSnippet({ durationMs: 500 }), ctx);
  assert.equal(r.frames, 0);
  assert.equal(r.hidden, true);
  assert.match(r.stopped, /rAF stalled/);
});

test('CLI --step prints a playtest eval step; --analyze reads a file', () => {
  const step = spawnSync(process.execPath, [SCRIPT, '--step', '--ms', '1000'], { encoding: 'utf8' });
  assert.equal(step.status, 0);
  const obj = JSON.parse(step.stdout);
  assert.equal(obj.label, 'frame probe');
  assert.match(obj.eval, /"durationMs":1000/);
  const file = join(mkdtempSync(join(tmpdir(), 'probe-')), 'frames.json');
  writeFileSync(file, JSON.stringify({ deltas: [16, 16, 80] }));
  const an = spawnSync(process.execPath, [SCRIPT, '--analyze', file], { encoding: 'utf8' });
  assert.equal(an.status, 0, an.stderr);
  assert.equal(JSON.parse(an.stdout).hitches, 1);
  assert.equal(spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' }).status, 2);
});
