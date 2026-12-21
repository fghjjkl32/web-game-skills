// Adapter from the pure economy to the simulator's model interface.
import { ZONES, UPGRADES, TUNING, cost, flight, zoneAt } from './economy.mjs';

export const model = {
  milestones: ZONES,
  overheadSeconds: 12, // result screen + shop
  init: () => ({ currency: 0, levels: {}, best: 0 }),
  play(s, rng) {
    const f = flight(s.levels, rng());
    const reached = zoneAt(f.height);
    let earned = f.height * TUNING.coinPerMeter;
    for (let z = s.best + 1; z <= reached; z++) earned += TUNING.firstArrivalBonus * z;
    s.best = Math.max(s.best, reached);
    return { seconds: f.seconds, earned, reached };
  },
  shop: s => UPGRADES
    .filter(u => s.best >= u.unlockZone && (s.levels[u.id] ?? 0) < u.max)
    .map(u => ({ id: u.id, cost: cost(u, s.levels[u.id] ?? 0) })),
  buy(s, id) {
    const u = UPGRADES.find(x => x.id === id);
    s.currency -= cost(u, s.levels[id] ?? 0);
    s.levels[id] = (s.levels[id] ?? 0) + 1;
  },
};
