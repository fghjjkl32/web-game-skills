// Find the cost growth that puts "Space station" at a target play time for the cheapest-first player,
// then print a sweep so you can see how sensitive the curve is.
// Run: node skills/game-balance-sim/examples/rocket-climb/tune.mjs [targetMinutes=25]
import { simulate, strategies, bisect, sweep } from '../../scripts/balance.mjs';
import { model } from './model.mjs';
import { TUNING, ZONES } from './economy.mjs';

const target = Number(process.argv[2] ?? 25);
const STATION = ZONES.findIndex(z => z.id === 'station');

function minutesToStation(growth) {
  TUNING.costGrowth = growth;
  const r = simulate({ model, strategy: strategies.cheapest, maxRuns: 600, seed: 7 });
  const f = r.first.get(STATION);
  return f ? f.seconds / 60 : Infinity;
}

const original = TUNING.costGrowth;
const best = bisect({ lo: 1.1, hi: 2.2, target, measure: minutesToStation, increasing: true, iterations: 25 });
console.table(sweep([1.3, 1.4, 1.45, 1.5, 1.6, Number(best.toFixed(3))], g => ({ minutesToStation: Number(minutesToStation(g).toFixed(1)) })));
console.log(`costGrowth ${best.toFixed(3)} reaches the space station in about ${target} min (currently ${original}). Copy it into economy.mjs if it looks right.`);
TUNING.costGrowth = original;
