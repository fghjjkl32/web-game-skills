// Headless progression simulator core. Zero dependencies. Node 18+.
//
// You supply a MODEL (pure game formulas, no DOM) and one or more STRATEGIES (how a player spends).
// simulate() plays many runs and reports when each milestone is first reached and where progress stalls.
//
//   model = {
//     milestones: [{ id, name }],                      // ordered goals: zones, levels, unlocks
//     init(): state,                                   // fresh save, must include { currency }
//     play(state, rng): { seconds, earned, reached },  // one run/round/day; reached = best milestone index this run
//     shop(state): [{ id, cost }],                     // what can be bought right now (unlocks and caps applied)
//     buy(state, id): void,                            // apply a purchase (deduct cost, raise level)
//     overheadSeconds?: number,                        // menu/shop time added per run (default 10)
//   }
//   strategy = (state, offers, model) => id | null     // pick one purchase, or null to stop shopping

/** Deterministic RNG so two runs of the sim give the same table. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const affordable = (s, offers) => offers.filter(o => o.cost <= s.currency);

export const strategies = {
  /** Always buy the cheapest affordable item: a typical impatient player. */
  cheapest: (s, offers) => affordable(s, offers).sort((a, b) => a.cost - b.cost)[0]?.id ?? null,
  /** Buy the most expensive affordable item: a "big purchase" player. */
  priciest: (s, offers) => affordable(s, offers).sort((a, b) => b.cost - a.cost)[0]?.id ?? null,
  /** Never buy: shows whether progress is possible on grinding alone. */
  none: () => null,
};

/** Weighted strategy: lower weight = more attractive. weights = { upgradeId: number }. */
export function weighted(weights) {
  return (s, offers) => affordable(s, offers)
    .sort((a, b) => a.cost * (weights[a.id] ?? 1) - b.cost * (weights[b.id] ?? 1))[0]?.id ?? null;
}

/**
 * Simulate one player.
 * @param {object} o
 * @param {object} o.model
 * @param {Function} o.strategy
 * @param {number} [o.maxRuns=500]
 * @param {number} [o.seed=1]
 * @param {number} [o.stallRuns=8] runs without a new milestone that count as a stall
 */
export function simulate({ model, strategy, maxRuns = 500, seed = 1, stallRuns = 8 }) {
  const r = rng(seed);
  const s = model.init();
  const first = new Map();
  const stalls = [];
  const overhead = model.overheadSeconds ?? 10;
  let clock = 0;
  let lastNew = 0;
  let best = -1;
  let run = 0;
  while (run < maxRuns && best < model.milestones.length - 1) {
    run++;
    const out = model.play(s, r);
    clock += out.seconds + overhead;
    s.currency += out.earned;
    if (out.reached > best) {
      for (let m = best + 1; m <= out.reached; m++) first.set(m, { run, seconds: clock });
      if (run - lastNew > stallRuns) stalls.push({ milestone: best, fromRun: lastNew + 1, toRun: run, runs: run - lastNew });
      best = out.reached;
      lastNew = run;
    }
    for (let guard = 0; guard < 10000; guard++) {
      const id = strategy(s, model.shop(s), model);
      if (id == null) break;
      model.buy(s, id);
    }
  }
  const finished = best >= model.milestones.length - 1;
  if (!finished && run - lastNew > stallRuns) stalls.push({ milestone: best, fromRun: lastNew + 1, toRun: run, runs: run - lastNew, unfinished: true });
  return { first, stalls, runs: run, seconds: clock, finished, state: s };
}

/** Time-to-milestone table for several strategies side by side, plus a stall list. */
export function compare({ model, strategies: strats, ...opts }) {
  const results = Object.fromEntries(Object.entries(strats).map(([k, fn]) => [k, simulate({ model, strategy: fn, ...opts })]));
  const names = Object.keys(results);
  const pad = (v, n) => String(v).padStart(n);
  const lines = [`${'milestone'.padEnd(18)}${names.map(n => pad(n, 20)).join('')}`];
  model.milestones.forEach((m, i) => {
    const cells = names.map(n => {
      const f = results[n].first.get(i);
      return pad(f ? `run ${f.run} / ${(f.seconds / 60).toFixed(1)} min` : '-', 20);
    });
    lines.push(`${String(m.name ?? m.id).slice(0, 17).padEnd(18)}${cells.join('')}`);
  });
  const stallLines = names.flatMap(n => results[n].stalls.map(st =>
    `  ${n}: stuck after "${st.milestone >= 0 ? model.milestones[st.milestone].name ?? model.milestones[st.milestone].id : 'start'}" for ${st.runs} runs (runs ${st.fromRun}-${st.toRun})${st.unfinished ? ', never finished' : ''}`));
  return { results, text: `${lines.join('\n')}\n\nStalls (> ${opts.stallRuns ?? 8} runs without progress):\n${stallLines.length ? stallLines.join('\n') : '  none'}` };
}

/**
 * Bisection on one numeric parameter. measure(value) must change monotonically with value.
 * increasing=true means a bigger value gives a bigger measure. Returns the value that hits target.
 */
export function bisect({ lo, hi, target, measure, iterations = 30, increasing = true }) {
  for (let i = 0; i < iterations; i++) {
    const mid = (lo + hi) / 2;
    if ((measure(mid) > target) === increasing) hi = mid; else lo = mid;
  }
  return (lo + hi) / 2;
}

/** Grid sweep: rows of { value, ...measure(value) }. Print with console.table. */
export function sweep(values, measure) {
  return values.map(v => ({ value: v, ...measure(v) }));
}
