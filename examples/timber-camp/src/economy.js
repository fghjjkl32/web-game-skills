// Pure numbers and formulas for Timber Camp. No DOM: the game and sim.mjs both import this file.

export const TUNING = {
  treeHp: 6,            // axe hits a tree can take
  logsPerTree: 2,       // logs dropped by one felled tree
  swingSeconds: 0.35,   // time between two axe swings
  regrowSeconds: 25,    // a stump becomes a tree again after this
  walkTilesPerSecond: 5,
};

/** Upgrades bought at the workbench. Level 0 is the starting tool. */
export const UPGRADES = [
  { id: 'axe', icon: 'axe', costs: [6, 18, 40], power: [1, 2, 3, 6] },
  { id: 'pack', icon: 'pack', costs: [10, 24, 50], capacity: [6, 10, 16, 24] },
];

/** Things built in the world with banked logs. */
export const BUILDS = {
  gate: { cost: 30 },
  cabin: { cost: 50 },
};

/** Goals in order. One is shown at a time. `reward` is paid in logs when it completes. */
export const GOALS = [
  { id: 'chop', target: 1, reward: 0 },        // fell one tree
  { id: 'deliver', target: 10, reward: 4 },    // bring 10 logs to the log pile
  { id: 'axe', target: 1, reward: 4 },         // upgrade the axe once
  { id: 'pack', target: 1, reward: 0 },        // upgrade the backpack once
  { id: 'gate', target: 1, reward: 10 },       // build the gate in the fence
  { id: 'cabin', target: 1, reward: 0 },       // build the cabin behind the fence
];

export const upgrade = id => UPGRADES.find(u => u.id === id);
export const maxLevel = id => upgrade(id).costs.length;
/** Cost of the next level, or null at max level. */
export const nextCost = (id, level) => upgrade(id).costs[level] ?? null;
export const axePower = level => upgrade('axe').power[level];
export const swingsPerTree = level => Math.ceil(TUNING.treeHp / axePower(level));
export const capacity = level => upgrade('pack').capacity[level];

/** Progress value for a goal from plain counters. */
export function goalProgress(goal, s) {
  switch (goal.id) {
    case 'chop': return s.felled;
    case 'deliver': return s.delivered;
    case 'axe': return s.levels.axe;
    case 'pack': return s.levels.pack;
    case 'gate': return s.built.gate ? 1 : 0;
    case 'cabin': return s.built.cabin ? 1 : 0;
    default: return 0;
  }
}

export function freshState() {
  return {
    bank: 0,          // logs in the camp pile: the one currency
    carried: 0,       // logs in the backpack, not spendable yet
    delivered: 0,     // total logs ever brought to the pile
    felled: 0,
    levels: { axe: 0, pack: 0 },
    built: { gate: false, cabin: false },
    goal: 0,
  };
}
