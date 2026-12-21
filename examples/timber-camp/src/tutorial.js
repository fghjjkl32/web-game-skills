// Coachmark tutorial: a paused, dimmed center card, then a spotlight on the target where only the
// needed input is allowed. The next card appears when the step is done. Seen-state lives in the save.

const near = (p, o, r) => Math.hypot(p.x - (o.x + 0.5), p.y - (o.y + 0.8)) <= r;

export const STEPS = [
  {
    id: 'move', pic: [['wasd'], ['d85']], allow: ['move'],
    target: g => g.world.trees[0],
    done: g => near(g.player, g.world.trees[0], 1.7),
  },
  {
    id: 'chop', pic: [['space'], ['or'], ['p77'], ['tree']], allow: ['move', 'chop'],
    target: g => g.world.trees[0],
    done: g => g.state.felled >= 1,
  },
  {
    id: 'deliver', pic: [['t130'], ['to'], ['t106']], allow: ['move', 'chop'],
    target: g => g.world.pile,
    done: g => g.state.delivered > 0,
  },
  {
    id: 'bench', pic: [['p87'], ['or'], ['p77'], ['d72']], allow: ['move', 'interact', 'ui'],
    when: g => g.state.goal >= 2, // the "upgrade the axe" goal is showing
    target: g => g.world.bench,
    done: g => g.state.levels.axe >= 1,
  },
];

export class Tutorial {
  constructor(saved) {
    this.step = saved?.step ?? 0;
    this.phase = 'idle'; // idle | card | spot
    this.replay = false;
  }

  get current() { return STEPS[this.step] ?? null; }
  get finished() { return this.step >= STEPS.length; }
  /** True while the game must stay paused (the center card is open). */
  get paused() { return this.phase === 'card'; }

  allows(action) {
    if (this.phase === 'card') return false;
    if (this.phase === 'spot') return this.current.allow.includes(action);
    return true;
  }

  /** Called every frame. Returns 'card' when a new card should be shown. */
  update(g) {
    const s = this.current;
    if (!s) { this.phase = 'idle'; return null; }
    if (this.phase === 'idle' && (!s.when || s.when(g) || this.replay)) { this.phase = 'card'; return 'card'; }
    if (this.phase === 'spot' && s.done(g)) {
      this.step++;
      this.phase = 'idle';
      if (this.finished) this.replay = false;
      return 'advanced';
    }
    return null;
  }

  confirm(g) {
    // In a replay the action may already be done; then go straight to the next card.
    if (this.replay && this.current.done(g)) { this.step++; this.phase = 'idle'; if (this.finished) this.replay = false; return; }
    this.phase = 'spot';
  }

  skip() { this.step = STEPS.length; this.phase = 'idle'; this.replay = false; }
  restart() { this.step = 0; this.phase = 'idle'; this.replay = true; }
  toSave() { return { step: this.step }; }
}
