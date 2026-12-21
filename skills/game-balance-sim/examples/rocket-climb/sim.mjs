// Time-to-unlock table for three player types.
// Run: node skills/game-balance-sim/examples/rocket-climb/sim.mjs
import { compare, strategies, weighted } from '../../scripts/balance.mjs';
import { model } from './model.mjs';

const { text } = compare({
  model,
  strategies: {
    cheapest: strategies.cheapest,
    priciest: strategies.priciest,
    'thrust-first': weighted({ thrust: 0.5, booster: 0.7 }),
  },
  maxRuns: 300,
  seed: 7,
});
console.log(text);
