// Time-to-goal table for Timber Camp, using the same formulas as the game (src/economy.js).
// Run from the repository root:  node examples/timber-camp/sim.mjs
// One simulated "run" is one trip: walk out, chop until the backpack is full, walk back, shop.
import { compare, strategies } from '../../skills/game-balance-sim/scripts/balance.mjs';
import {
  TUNING, UPGRADES, BUILDS, GOALS, nextCost, maxLevel, swingsPerTree, capacity, goalProgress, freshState,
} from './src/economy.js';

// Distances in tiles, measured on the map in src/world.js.
const WALK = { westForest: 7, eastForest: 9, betweenTrees: 2.5 };

function advanceGoals(s) {
  let reward = 0;
  while (s.goal < GOALS.length && goalProgress(GOALS[s.goal], s) >= GOALS[s.goal].target) {
    reward += GOALS[s.goal].reward;
    s.goal++;
  }
  return reward;
}

const model = {
  milestones: GOALS.map(g => ({ id: g.id, name: `${g.id} (${g.target})` })),
  overheadSeconds: 4, // dropping logs, opening the workbench, reading the goal
  init: () => ({ ...freshState(), currency: 0 }),
  play(s, rng) {
    const reward0 = advanceGoals(s); // purchases from the last shop visit
    const skill = 0.7 + 0.3 * rng(); // real players wander and miss trees
    const cap = capacity(s.levels.pack);
    const trees = Math.ceil(cap / TUNING.logsPerTree);
    const out = s.built.gate && rng() < 0.5 ? WALK.eastForest : WALK.westForest;
    const walk = (2 * out + trees * WALK.betweenTrees) / TUNING.walkTilesPerSecond;
    const chop = trees * swingsPerTree(s.levels.axe) * TUNING.swingSeconds;
    const seconds = (walk + chop) / skill;
    s.felled += trees;
    s.delivered += trees * TUNING.logsPerTree;
    const reward1 = advanceGoals(s);
    return { seconds, earned: trees * TUNING.logsPerTree + reward0 + reward1, reached: s.goal - 1 };
  },
  shop(s) {
    const offers = UPGRADES.filter(u => s.levels[u.id] < maxLevel(u.id))
      .map(u => ({ id: u.id, cost: nextCost(u.id, s.levels[u.id]) }));
    if (!s.built.gate) offers.push({ id: 'gate', cost: BUILDS.gate.cost });
    else if (!s.built.cabin) offers.push({ id: 'cabin', cost: BUILDS.cabin.cost });
    return offers;
  },
  buy(s, id) {
    const offer = this.shop(s).find(o => o.id === id);
    s.currency -= offer.cost;
    if (id in BUILDS) s.built[id] = true; else s.levels[id]++;
  },
};

/** A player who only buys what the visible goal asks for. */
const followGoals = (s, offers) => {
  const want = GOALS[s.goal]?.id;
  const o = offers.find(x => x.id === want);
  return o && o.cost <= s.currency ? o.id : null;
};

const { text } = compare({
  model,
  strategies: { 'follow-goals': followGoals, cheapest: strategies.cheapest, priciest: strategies.priciest },
  maxRuns: 200,
  seed: 3,
  stallRuns: 8,
});
console.log(text);
