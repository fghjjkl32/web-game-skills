// Pure game formulas for a small "launch a rocket, buy upgrades, fly higher" loop.
// No DOM, no rendering: the real game and the simulator import the same numbers.

export const ZONES = [
  { id: 'field', name: 'Field', height: 0 },
  { id: 'clouds', name: 'Clouds', height: 300 },
  { id: 'storm', name: 'Storm', height: 900 },
  { id: 'jet', name: 'Jet stream', height: 2200 },
  { id: 'edge', name: 'Edge of space', height: 5000 },
  { id: 'station', name: 'Space station', height: 10000 },
  { id: 'moon', name: 'Moon', height: 20000 },
];

export const TUNING = {
  costGrowth: 1.45, // each level costs this much more than the previous one
  coinPerMeter: 0.05,
  firstArrivalBonus: 40, // x zone index, paid once
};

export const UPGRADES = [
  { id: 'thrust', name: 'Thrust', base: 20, max: 25, unlockZone: 0 },
  { id: 'fuel', name: 'Fuel tank', base: 30, max: 25, unlockZone: 0 },
  { id: 'aero', name: 'Nose cone', base: 120, max: 15, unlockZone: 2 },
  { id: 'booster', name: 'Booster', base: 600, max: 10, unlockZone: 3 },
];

export const cost = (u, level) => Math.round(u.base * TUNING.costGrowth ** level);

/** Stats from upgrade levels. */
export function stats(levels) {
  const l = id => levels[id] ?? 0;
  return {
    thrust: 10 + 3 * l('thrust') + 12 * l('booster'),
    burn: 4 + 0.8 * l('fuel'),
    drag: 0.02 / (1 + 0.15 * l('aero')),
  };
}

/** Height reached in one launch. `skill` 0..1 is how well the player steers (random per run). */
export function flight(levels, skill) {
  const st = stats(levels);
  const top = (st.thrust * st.burn) ** 1.5 * (0.7 + 0.3 * skill) / (1 + st.drag * 100);
  return { height: top, seconds: 8 + st.burn * 1.5 };
}

export function zoneAt(height) {
  let z = 0;
  ZONES.forEach((zone, i) => { if (height >= zone.height) z = i; });
  return z;
}
