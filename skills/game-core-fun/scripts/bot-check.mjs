#!/usr/bin/env node
// Compare mindless and thoughtful bots on prototype rules. Zero dependencies, Node 22+.
//
//   node bot-check.mjs --game ./core-check.mjs [--runs 100] [--ratio 0.7] [--max-ticks 100000] [--json]
//
// Exit 0: thoughtful play clearly wins in every candidate. 1: a candidate is WEAK. 2: bad usage or adapter.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

export function median(list) {
  const a = [...list].sort((x, y) => x - y), m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

export function check(game, { runs = 100, ratio = 0.7, maxTicks = 100000 } = {}) {
  for (const k of ['create', 'step', 'over', 'score']) if (typeof game[k] !== 'function') throw new Error(`adapter must export function ${k}()`);
  if (!Array.isArray(game.candidates) || !game.candidates.length) throw new Error('adapter must export a non-empty candidates array');
  const bots = Object.entries(game.bots || {});
  if (!bots.some(([, b]) => b.mindless) || !bots.some(([, b]) => !b.mindless)) throw new Error('adapter needs at least one mindless and one thoughtful bot');
  return game.candidates.map(candidate => {
    const rows = bots.map(([bot, b]) => {
      const scores = [];
      for (let seed = 1; seed <= runs; seed++) {
        const s = game.create(candidate, seed);
        let n = 0;
        while (!game.over(s)) {
          if (n >= maxTicks) throw new Error(`${candidate}/${bot} seed ${seed}: round did not end in ${maxTicks} ticks`);
          game.step(s, b.act(s, n++));
        }
        const v = game.score(s);
        if (!Number.isFinite(v)) throw new Error(`${candidate}/${bot} seed ${seed}: score is ${v}`);
        scores.push(v);
      }
      return { bot, mindless: !!b.mindless, median: median(scores), min: Math.min(...scores), max: Math.max(...scores) };
    });
    const top = m => Math.max(...rows.filter(r => r.mindless === m).map(r => r.median));
    const mindless = top(true), thoughtful = top(false);
    const share = thoughtful > 0 ? mindless / thoughtful : Infinity;
    return { candidate, rows, share, ok: share < ratio };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
async function main() {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
  const file = opt('game'), runs = Number(opt('runs', 100)), ratio = Number(opt('ratio', 0.7)), maxTicks = Number(opt('max-ticks', 100000));
  if (!file || !Number.isInteger(runs) || runs < 1 || !(ratio > 0) || !(maxTicks > 0)) {
    console.error('usage: node bot-check.mjs --game ./core-check.mjs [--runs 100] [--ratio 0.7] [--max-ticks 100000] [--json]');
    process.exit(2);
  }
  try {
    const result = check(await import(pathToFileURL(resolve(file)).href), { runs, ratio, maxTicks });
    if (a.includes('--json')) console.log(JSON.stringify(result, (k, v) => (v === Infinity ? 'Infinity' : v), 2));
    else for (const c of result) {
      for (const r of c.rows) console.log(`      ${c.candidate} / ${r.bot} (${r.mindless ? 'mindless' : 'thoughtful'}): median ${r.median}, range ${r.min}..${r.max}`);
      console.log(`${c.ok ? 'OK   ' : 'WEAK '} ${c.candidate}: mindless play reaches ${Number.isFinite(c.share) ? Math.round(c.share * 100) + '%' : 'at least 100%'} of thoughtful play`);
    }
    process.exit(result.every(c => c.ok) ? 0 : 1);
  } catch (e) { console.error(`error: ${e.message}`); process.exit(2); }
}
