#!/usr/bin/env node
// Record frame times in a running page and report p50/p95/p99/max, missed frames, hitches,
// long tasks and a rough per-frame allocation estimate. Zero dependencies.
//
// In the page (import into a dev build):
//   import { startFrameProbe } from './frame-probe.mjs';
//   console.table(await startFrameProbe({ durationMs: 5000 }));
//
// From the command line:
//   node frame-probe.mjs --snippet [--ms 5000] [--budget 16.7]   print a JS expression to evaluate in the page
//   node frame-probe.mjs --step    [--ms 5000] [--budget 16.7]   print a web-game-playtest step: {"eval": "..."}
//   node frame-probe.mjs --analyze frames.json [--budget 16.7]   stats for a JSON array of frame times (ms)
//
// Do not measure under the playtest driver's --raf mode: its clock is virtual (every frame is
// exactly 16.67 ms). The probe flags that as "virtualClock": true.
// No top-level Node imports: this file is also imported by browser builds.

const round = v => Math.round(v * 100) / 100;

// deltas: frame durations in ms. Percentiles use the nearest-rank method.
export function frameStats(deltas, { budgetMs = 1000 / 60, hitchMs = 50 } = {}) {
  const d = deltas.filter(x => Number.isFinite(x) && x >= 0);
  const n = d.length;
  if (n === 0) return { frames: 0, verdict: 'no frames recorded' };
  const s = [...d].sort((a, b) => a - b);
  const pct = p => s[Math.min(n - 1, Math.max(0, Math.ceil((p / 100) * n) - 1))];
  const mean = d.reduce((a, b) => a + b, 0) / n;
  const missed = d.filter(x => x > budgetMs * 1.5).length; // at least one display refresh skipped
  const hitches = d.filter(x => x > hitchMs).length; // visible stutter
  const r = {
    frames: n,
    budgetMs: round(budgetMs),
    fps: round(1000 / mean),
    meanMs: round(mean),
    p50Ms: round(pct(50)),
    p95Ms: round(pct(95)),
    p99Ms: round(pct(99)),
    maxMs: round(s[n - 1]),
    missed,
    missedPct: round((missed / n) * 100),
    hitches,
    worstMs: s.slice(-5).reverse().map(round),
  };
  r.verdict = hitches > 0 ? `${hitches} hitch(es) over ${hitchMs} ms`
    : r.p95Ms > budgetMs * 1.2 ? `p95 ${r.p95Ms} ms is over budget ${r.budgetMs} ms`
    : 'within budget';
  return r;
}

// samples: usedJSHeapSize per frame (bytes). Rises are allocations, drops are garbage collections.
// Chrome rounds this value unless started with --enable-precise-memory-info; treat it as rough.
export function heapStats(samples) {
  if (samples.length < 2) return null;
  let rise = 0, drops = 0;
  for (let i = 1; i < samples.length; i++) {
    const dv = samples[i] - samples[i - 1];
    if (dv > 0) rise += dv;
    else if (dv < 0) drops++;
  }
  return {
    startMB: round(samples[0] / 1048576),
    endMB: round(samples[samples.length - 1] / 1048576),
    allocKBPerFrame: round(rise / 1024 / (samples.length - 1)),
    gcDrops: drops,
  };
}

export function startFrameProbe({ durationMs = 5000, budgetMs = 1000 / 60, hitchMs = 50, maxFrames = 100000 } = {}) {
  const g = globalThis;
  return new Promise(done => {
    const deltas = [], heap = [], observers = [];
    const long = { count: 0, totalMs: 0 }, loaf = { count: 0, maxMs: 0 };
    let start = null, last = null, finished = false;
    const watch = (type, fn) => {
      try {
        const o = new g.PerformanceObserver(list => list.getEntries().forEach(fn));
        o.observe({ type });
        observers.push(o);
      } catch { /* type not supported in this browser */ }
    };
    if (g.PerformanceObserver) {
      watch('longtask', e => { long.count++; long.totalMs += e.duration; });
      watch('long-animation-frame', e => { loaf.count++; loaf.maxMs = Math.max(loaf.maxMs, e.duration); });
    }
    const finish = reason => {
      if (finished) return;
      finished = true;
      observers.forEach(o => o.disconnect());
      let r;
      try {
        r = frameStats(deltas, { budgetMs, hitchMs });
      } catch (e) {
        return done({ frames: deltas.length, verdict: `probe error: ${e.message}` }); // never leave the caller hanging
      }
      r.longTasks = { count: long.count, totalMs: Math.round(long.totalMs) };
      r.longAnimationFrames = { count: loaf.count, maxMs: Math.round(loaf.maxMs) };
      r.heap = heapStats(heap);
      r.virtualClock = deltas.length > 10 && deltas.every(x => Math.abs(x - deltas[0]) < 1e-6);
      r.hidden = !!(g.document && g.document.hidden);
      r.devicePixelRatio = g.devicePixelRatio ?? null;
      if (reason) r.stopped = reason;
      done(r);
    };
    const tick = now => {
      if (finished) return;
      if (start === null) {
        start = last = now;
      } else {
        deltas.push(now - last);
        last = now;
        const m = g.performance && g.performance.memory && g.performance.memory.usedJSHeapSize;
        if (m) heap.push(m);
        if (now - start >= durationMs || deltas.length >= maxFrames) return finish();
      }
      g.requestAnimationFrame(tick);
    };
    g.requestAnimationFrame(tick);
    // rAF stops in hidden tabs and in manual-rAF test modes: never hang the caller
    g.setTimeout(() => finish('timeout: rAF stalled (hidden tab or manual rAF queue)'), durationMs + 3000);
  });
}

// A self-contained expression that runs the probe in a page and evaluates to a Promise of the stats.
export function probeSnippet(opts = {}) {
  return `(() => { const round = ${round}; const frameStats = ${frameStats}; const heapStats = ${heapStats}; `
    + `return (${startFrameProbe})(${JSON.stringify(opts)}); })()`;
}

async function main(argv) {
  const opt = name => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const opts = {};
  if (opt('--ms')) opts.durationMs = Number(opt('--ms'));
  if (opt('--budget')) opts.budgetMs = Number(opt('--budget'));
  if (argv.includes('--snippet')) { console.log(probeSnippet(opts)); return 0; }
  if (argv.includes('--step')) { console.log(JSON.stringify({ label: 'frame probe', eval: probeSnippet(opts) })); return 0; }
  if (opt('--analyze')) {
    const { readFileSync } = await import('node:fs');
    const data = JSON.parse(readFileSync(opt('--analyze'), 'utf8'));
    const deltas = Array.isArray(data) ? data : data.deltas;
    if (!Array.isArray(deltas)) { console.error('expected a JSON array of frame times or {"deltas": [...]}'); return 1; }
    console.log(JSON.stringify(frameStats(deltas, opts), null, 2));
    return 0;
  }
  console.log('usage: node frame-probe.mjs --snippet | --step | --analyze <file.json>  [--ms 5000] [--budget 16.7]');
  return argv.includes('--help') ? 0 : 2;
}

// CLI entry, without top-level await so older browser build targets can still import this file.
if (typeof process !== 'undefined' && process.argv?.[1]) {
  Promise.all([import('node:url'), import('node:path')]).then(async ([{ pathToFileURL }, { resolve }]) => {
    if (import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = await main(process.argv.slice(2));
  });
}
