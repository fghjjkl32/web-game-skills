# Tuning game feel

## Starting values (60 fps)

| Effect | Small | Medium | Big | Notes |
|---|---|---|---|---|
| Hitstop | 2-3 frames (33-50 ms) | 4-6 frames (66-100 ms) | 8-12 frames (130-200 ms) | Attacker and target both freeze |
| Shake trauma | 0.15-0.25 | 0.3-0.5 | 0.6-1.0 | `maxOffset` 6-12 px at 720p, scale with screen height |
| Shake decay | 2.0 /s | 1.6 /s | 1.2 /s | Gone in under ~0.8 s |
| Knockback | 4-8 px | 12-24 px | 40+ px | `outQuad` over 100-150 ms |
| Flash | 1 frame | 2 frames | 3 frames + edge tint | White or the target's light color |
| Squash depth | 0.1 | 0.2-0.25 | 0.35 | Over 120-200 ms |
| Number pop | scale 1.2 | 1.4 | 1.6 | `outBack`, 200-300 ms, then float up and fade |
| Particles | 4-8 | 10-16 | 20-40 | 200-500 ms lifetime |

Change one value at a time, record frames, look, then play at speed.

## Juice audit

Go through the core loop and write one line per event: what the player sees, hears and feels now. Any event with no feedback in two of the three columns is a candidate. Events players repeat hundreds of times (pickups, basic attacks, footsteps) get *less* intensity than rare ones (boss hit, level up), or the rare ones stop standing out.

## Overdone effects (remove when you see them)

- Shake on every action, including UI clicks and pickups.
- Hitstop on rapid-fire or damage-over-time ticks: the game stutters.
- Several full-screen flashes per second.
- Chromatic aberration, blur or vignette pulses on every hit: noise, and costly on low-end GPUs.
- Long (> 400 ms) anticipation on frequent actions: reads as lag.
- Every UI element bouncing: nothing stands out; animate only what changed.
- A fanfare per reward item when ten arrive at once: batch into one chime and one count-up.

## Input feel

- Buffer inputs for ~100-150 ms: a jump pressed slightly before landing still jumps.
- Coyote time ~80-120 ms: jumping just after leaving a ledge still works.
- Variable jump height: releasing early cuts upward velocity.
- Respond on `keydown`/`pointerdown`, not on release, for actions; on release only for drag-and-drop.
- Visual response in the same frame as the input, even if the action itself has a windup.

## Sound mixing

- One master `GainNode` -> music gain and effects gain -> destination. Sliders map to gain on a curve (`gain = value ** 2`), not linearly.
- A `DynamicsCompressorNode` on the effects bus stops clipping when many sounds overlap.
- Duck music by ~30% for a moment on big events instead of making the effect louder.
- Never play the same buffer twice in the same frame; merge into one louder play.
