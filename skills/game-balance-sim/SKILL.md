---
name: game-balance-sim
description: Use when a game has an economy, upgrades, unlocks, levels or idle/incremental progression and someone asks whether it is balanced, how long it takes to reach a stage, why players get stuck or bored, or which cost/reward value to pick.
---

# Game Balance Sim

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

Balance guessed from formulas on paper is usually wrong by a factor of two somewhere, and nobody plays long enough during development to notice a 20-run grind in hour two. A headless simulator answers "when does a player reach X, and where do they get stuck" in seconds.

## Shape

```
economy.mjs   pure numbers and formulas (no DOM). The real game imports this file too.
model.mjs     adapter: init / play one run / shop / buy
sim.mjs       compare player strategies -> time-to-milestone table + stalls
tune.mjs      bisect or sweep one parameter toward a target time
```

Core library: `scripts/balance.mjs` (zero deps): `simulate`, `compare`, `strategies` (`cheapest`, `priciest`, `none`), `weighted(weights)`, `bisect`, `sweep`, seeded `rng`.

Runnable example (a rocket that flies higher with upgrades):

```bash
node <skill-dir>/examples/rocket-climb/sim.mjs     # table + stall list for 3 player types
node <skill-dir>/examples/rocket-climb/tune.mjs 25 # cost growth that reaches the space station in ~25 min
```

The example is deliberately unbalanced: its table shows 26 runs before the second zone, which is exactly the kind of stall this tool exists to catch.

## Steps

1. **Extract formulas** from the game into a pure module: costs, rewards, stats, unlock thresholds. Game code and sim import the same file, so tuning moves both.
2. **Write `play()` honestly.** It returns seconds spent, currency earned and the best milestone reached in one run. Model player imperfection with the seeded rng (a skill factor, a pickup rate), not perfect play.
3. **Add overhead**: menus, shop and result screens cost real time (`overheadSeconds`).
4. **Compare strategies**: at least `cheapest` and one targeted strategy. A big gap between them means one upgrade dominates.
5. **Read the table**:
   - first milestone within the first few minutes;
   - gaps between milestones grow smoothly, without a sudden wall;
   - stalls (more than `stallRuns` runs without progress) are the boring parts. Fix them with a cheaper key upgrade, a first-arrival bonus, or a new short goal in between.
6. **Tune one parameter at a time** with `bisect` toward a target (e.g. reach the midpoint at 25 minutes), print a `sweep` to see sensitivity, copy the value into the economy file, re-run `sim.mjs`.
7. **Then play it.** The sim does not feel pacing: fast gauges, input pressure and boring repetition only show up in a real playtest (`web-game-playtest`).

## Pitfalls

- Sim reading game state through the DOM or `Math.random()`: results drift between runs. Pass the rng in.
- Formulas copied into the sim instead of imported: the game and the sim drift apart.
- One strategy only: hides dominant upgrades and dead ones (never bought by any strategy).
- Tuning for the optimal player: real players are slower. Add a skill factor below 1.
- A tuner that runs silently for minutes: keep iterations small and print progress.
