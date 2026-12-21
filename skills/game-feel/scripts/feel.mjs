// Small, pure game-feel helpers: easing, frame-rate independent smoothing, trauma screen shake,
// hitstop and squash & stretch. Zero dependencies; works in browsers and Node 22+.
// Times are in seconds unless a name says ms.

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// Easing: t in [0, 1] -> progress. All return 0 at t=0 and 1 at t=1.
export const ease = {
  linear: t => t,
  inQuad: t => t * t,
  outQuad: t => 1 - (1 - t) * (1 - t),
  inOutQuad: t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  inCubic: t => t * t * t,
  outCubic: t => 1 - (1 - t) ** 3,
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outExpo: t => (t === 1 ? 1 : 1 - 2 ** (-10 * t)),
  // overshoots past 1 then settles: pops, buttons, items landing in a slot
  outBack: (t, s = 1.70158) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2,
  // pulls back below 0 first: anticipation before a throw or jump
  inBack: (t, s = 1.70158) => (s + 1) * t * t * t - s * t * t,
  outElastic: t => (t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  outBounce: t => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

// Value of a tween at time `elapsed` (clamped), e.g. tween(0, 100, t, 0.25, ease.outBack)
export const tween = (from, to, elapsed, duration, fn = ease.outQuad) =>
  lerp(from, to, fn(clamp(duration > 0 ? elapsed / duration : 1)));

// Frame-rate independent smoothing toward a target. `lambda` ~ 1/seconds; 10 = fast, 2 = lazy.
// `x = lerp(x, target, 0.1)` per frame runs twice as fast at 120 Hz as at 60 Hz; this does not.
export const damp = (current, target, lambda, dt) => lerp(current, target, 1 - Math.exp(-lambda * dt));

// Deterministic smooth noise in [-1, 1] from a seed (sum of sines with seeded phases).
function noise1(seed) {
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const ph = [rnd(), rnd(), rnd()].map(v => v * Math.PI * 2);
  return t => (Math.sin(t * 1.0 + ph[0]) + Math.sin(t * 2.3 + ph[1]) * 0.5 + Math.sin(t * 4.7 + ph[2]) * 0.25) / 1.75;
}

// Trauma screen shake: hits add trauma (0..1), trauma decays linearly, shake = trauma^power.
// Small hits stay subtle, big hits stack up to a cap instead of growing without bound.
export function createShake({
  maxOffset = 12,     // px at trauma 1
  maxAngle = 0.05,    // radians at trauma 1
  decay = 1.6,        // trauma lost per second
  frequency = 18,     // noise speed; higher = more jittery
  power = 2,
  seed = 1,
  scale = 1,          // 0 for reduced motion, 0.5 for a "less shake" setting
} = {}) {
  const nx = noise1(seed), ny = noise1(seed + 101), na = noise1(seed + 202);
  let trauma = 0, time = 0;
  return {
    add(amount) { trauma = clamp(trauma + amount); },
    get trauma() { return trauma; },
    set scale(v) { scale = clamp(v); },
    get scale() { return scale; },
    // call once per frame; returns the camera offset to apply this frame
    update(dt) {
      time += dt;
      trauma = Math.max(0, trauma - decay * dt);
      const k = trauma ** power * scale;
      const t = time * frequency;
      return { x: maxOffset * k * nx(t), y: maxOffset * k * ny(t), angle: maxAngle * k * na(t) };
    },
    reset() { trauma = 0; },
  };
}

// Hitstop (freeze frames): on impact, stop gameplay time for a few dozen ms.
// Overlapping hits take the longest remaining stop, they do not add up into a long freeze.
// update() returns the gameplay dt for this frame; UI, input and audio keep running on real dt.
export function createHitstop({ maxMs = 200 } = {}) {
  let left = 0; // ms
  return {
    hit(ms) { left = Math.max(left, Math.min(ms, maxMs)); },
    get active() { return left > 0; },
    get remainingMs() { return left; },
    update(dtSeconds) {
      const ms = dtSeconds * 1000;
      if (left <= 0) return dtSeconds;
      const used = Math.min(left, ms);
      left -= used;
      return (ms - used) / 1000; // the part of the frame after the stop ended still advances
    },
  };
}

// Squash & stretch that keeps the area: amount > 0 stretches tall, < 0 squashes wide.
export function squash(amount) {
  const sy = 1 + amount;
  if (sy <= 0) throw new RangeError('squash amount must be > -1');
  return { sx: 1 / sy, sy };
}

// Impact squash over time: quick squash, overshoot, settle. t in seconds since landing.
export function landingSquash(t, { depth = 0.25, duration = 0.18 } = {}) {
  if (t >= duration) return { sx: 1, sy: 1 };
  const p = t / duration;
  const amount = -depth * Math.cos(p * Math.PI * 1.5) * (1 - p);
  return squash(amount);
}
