---
name: game-feel
description: Use when a browser game's actions feel flat, floaty, weak, stiff or "like a spreadsheet", when hits, jumps, landings, pickups, button presses or rewards need impact, when adding screen shake, hitstop, squash and stretch, tweens, particles or sound effects, when sound plays early or late compared to the hit, when the game has no sound or no mute, or when players call a timing gauge or input sequence stressful, unfair or unpleasant.
---

# Game Feel

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

Feel is the 100 ms after an input: the frame where the hit lands, the pause, the shake, the sound and the bounce of the number. Most AI-built games either have none of it, or pile on so much shake and flashing that the game becomes unpleasant. Add feedback per event, tune it while looking at frames, and keep inputs relaxed.

## By level

| Level | Apply |
|---|---|
| prototype | Off. Keep the pacing guard (below) anyway. |
| demo | **Every core event in the feedback table below that the game has** (main action, hit dealt, hit taken, jump/land if any, pickup, button, reward) gets a visual + timing + sound; a mute toggle (`M` and a button on the title screen); record one event per row and write `feel.md`. |
| polished | Demo, plus a sound set with variants, volume sliders, a screen-shake setting, reduced motion, and a frame-by-frame review of every event. |
| commercial | Polished, plus a settings test on a low-end device and a second review by someone who did not tune it. |

A demo is played by strangers; a main action with no sound and no impact frame reads as unfinished. "Demo" limits how long you tune, not which events get feedback.

### The default model look is not juice

Shake, glow and particles added to plain vector shapes (neon circles and triangles on a dark grid) still look like every other generated game. Feel sits on top of art: the hit flash belongs on a sprite from the art line chosen in `asset-harmonize`, and the burst uses particles that match that art. If the brief's art line is `open` or `gen` and the screen is still made of code-drawn primitives, fix the art first (`game-anti-slop`), then tune feel.

## Required record: `.web-game-skills/feel.md`

Write one row per core event the game has. Evidence is a recorded frame from `web-game-playtest` that shows the impact frame (or the `n/a` reason when the event does not exist in this game).

```markdown
# Feel (level: demo)
| Event | Visual | Time | Sound | Evidence |
|---|---|---|---|---|
| Main action (swing) | stretch 1.15 on windup, dust puff | contact frame | swing sound, 2 variants, pitch ±5% | playtest/feel/swing-006.png |
| Hit dealt | white flash 2 frames, knockback 6 px, number pop outBack | hitstop 60 ms | impact | playtest/feel/hit-004.png |
| Hit taken | edge tint, shake trauma 0.3, blink 0.6 s | impact frame | low thud | playtest/feel/hurt-003.png |
| Pickup | coin flies to counter, counter bump | on arrival | blip, pitch up on streak | playtest/feel/pickup-012.png |
| Button | press 2 px, darker frame | pointerdown | click | playtest/feel/button-001.png |
| Reward | 200 ms anticipation, burst, number | after anticipation | chime | playtest/feel/reward-015.png |
| Jump / land | n/a - no jumping in this game | | | |
Mute: M key + title button (playtest/ui-01-title.png)
```

`game-scope`'s completion audit checks that every evidence path exists.

## Let the person tune it: `scripts/tune-panel.mjs`

"Make it snappier" costs several rounds of guessing. Give the person sliders for the 5-10 values that decide the feel (move speed, dash distance, attack delay, hit pause, knockback, shake):

```js
import { createTuning } from './tune-panel.mjs';
const tune = createTuning({
  speed:   { label: 'Move speed', value: 220, min: 80, max: 500, step: 10 },
  hitstop: { label: 'Hit pause (ms)', value: 60, min: 0, max: 200, step: 5 },
}, { key: 'mygame:tune' });
```

Read `tune.speed` where it is used, every frame. The panel appears only with `?tune` in the address; everyone else gets the defaults. The person plays, moves sliders, presses Copy and pastes the JSON back; write those numbers into the code as the new defaults. Re-run the balance bots afterwards, because speed and delay change difficulty. Use names a player understands, in their language.

For pixel-art games, ready-made hit, slash, explosion and pickup effects come from `asset-harmonize` ("Pixel effects").

## Show the result before release

Held, aimed and charged actions (hook, throw, charge shot, placement) need feedback *while* the button is down, not only on impact: draw the full reach, mark the target that would be hit, and show what will happen to it (pulled, pierced, out of reach). Without it the player learns the range by missing. Fire on release and let a second input cancel.

## Helpers: `scripts/feel.mjs`

Copy into the game (pure functions, no dependencies).

```js
import { ease, tween, damp, createShake, createHitstop, landingSquash } from './feel.mjs';
const shake = createShake({ maxOffset: 10, decay: 1.6, scale: reducedMotion ? 0 : 1 });
const hitstop = createHitstop();

function onHit(power) {            // power 0..1
  hitstop.hit(40 + 60 * power);    // ms; overlapping hits take the max, they never add up
  shake.add(0.2 + 0.4 * power);    // trauma; shake = trauma^2 so small hits stay subtle
  sfx.play('hit', { at: 0 });      // same frame as the visual impact, see Sound
}
function frame(realDt) {
  const dt = hitstop.update(realDt); // gameplay time; 0 during hitstop
  world.update(dt);
  ui.update(realDt);                  // menus, input, audio keep running on real time
  const o = shake.update(realDt);
  camera.offset(o.x, o.y, o.angle);   // offset the camera, never move world objects
}
```

`ease.outBack` for pops, `ease.inBack` for anticipation, `damp(x, target, 10, dt)` instead of `x += (target - x) * 0.1` (which runs twice as fast at 120 Hz).

## Feedback per event

These are the core events. Every one the game has gets feedback at demo level and above; within an event, pick a few of the listed effects, more is not better.

| Event | Visual | Time | Sound |
|---|---|---|---|
| Main action (swing, shoot, place, merge) | anticipation only if heavy, a puff/trail at the source, the object reacts on contact | input frame (or contact frame after a windup) | short action sound, 2-4 variants |
| Hit dealt | white flash on target 1-2 frames, knockback, hitstop 40-100 ms, number pops (`outBack`) | impact frame | short impact, pitch ±5% |
| Hit taken | screen-edge tint, small shake (trauma 0.3), brief invulnerability blink | impact frame | lower, duller than hit dealt |
| Jump / land | stretch on takeoff, `landingSquash` on landing, dust puff | takeoff / contact frame | soft thud on land only |
| Pickup | item flies to its counter (`outCubic`), counter bumps | on arrival at the counter | rising blip, pitch up on streaks |
| Button | press-down 2 px + darker frame on pointerdown, release on up | pointerdown | UI click |
| Reward / level up | anticipation 150-300 ms (`inBack`), burst of particles, then the number | after anticipation | one rising chime, not a fanfare per item |

## Rules that are easy to get wrong

- **Shake the camera, never the world.** Moving objects for shake breaks collisions and hit tests. Cap trauma at 1, decay over 0.3-0.6 s, and stop shaking during menus.
- **Hitstop freezes gameplay time only.** Input buffering, UI, audio and particles that are not tied to the hit keep running; otherwise the game reads as a stutter. 2-6 frames for normal hits, up to ~12 frames for a finishing blow. Never on every bullet of a rapid-fire weapon.
- **Squash and stretch keeps the area** (`sx * sy = 1`), anchored at the feet for landing, at the center for impacts.
- **Particles: few, short, fast.** 6-20 per burst, 200-500 ms lifetime, start fast and ease out, inherit a bit of the hit direction. Pool them; allocating per particle causes GC stutter (`game-performance`).
- **Anticipation before big moves only.** A 100-200 ms windup on a heavy attack reads well; on the basic action it reads as input lag.
- **Flashing:** no full-screen flash more than 3 times per second (photosensitivity guideline); prefer flashing the target sprite.

## Sound

- **CC0 packs:** Kenney audio packs (interface, impact, UI and RPG sound sets, CC0, kenney.nl) cover clicks, hits, pickups and chimes. Keep one or two packs so the set sounds like one game. Record the pack in `CREDITS.md` (`asset-harmonize`).
- **Formats:** Kenney packs ship `.ogg`. Convert for Safari and keep both: `ffmpeg -i hit.ogg -codec:a libmp3lame -qscale:a 4 hit.mp3`.
- **Use Web Audio, not `<audio>` per effect.** Decode once at load (`decodeAudioData`) and play `AudioBufferSourceNode`s; `<audio>` elements add tens of ms of latency and fail when many overlap. Resume the `AudioContext` on the first input.
- **Sync to the impact frame.** Play the hit sound when the hitstop starts (contact), not when the attack button is pressed. For windups, schedule at the contact time (`source.start(ctx.currentTime + windup)`).
- **Variation:** 2-4 variants per frequent sound, random pitch ±5%, and a per-sound voice cap (e.g. 4) so ten pickups do not clip.
- **Volume:** master, music and effects sliders, a mute key (`M`) and mute button visible on the title screen; saved in its own key (`mygame:settings`). Start effects around -12 dB below music peaks and lower than you think.

## Accessibility and comfort

- Read `matchMedia('(prefers-reduced-motion: reduce)')` and offer a "screen shake" setting (off / low / full) that sets `shake.scale` to 0 / 0.5 / 1. Reduced motion also turns off camera kick, parallax wobble and full-screen flashes; keep hitstop and sound, which carry the feedback.

## Pacing guard

Feel work must not turn the game into a reflex test:

- No fast-moving gauges (stop-the-needle meters that cross in under ~1.5 s).
- No chained timed inputs (press A, then B within 300 ms, then C).
- At most one timing input per turn or action; the rest is decision-making.
- Start with generous windows (hit window >= 300 ms, or auto-success on the first fights) and tighten only after the player has succeeded several times.
- Players described fast gauges and chained inputs as "unpleasant". When in doubt, slow it down.

## Verify the feel with frames

Feel cannot be checked from code. With `web-game-playtest`, record the event frame by frame in `--raf` mode and open the images:

```json
[{"until": "window.__game?.ready"}, {"press": "KeyJ"}, {"record": "hit", "count": 24, "every": 1}]
```

Record one event per row of `feel.md` (`{"record": "<event>", ...}` with `--out playtest/feel/` writes `playtest/feel/<event>-NNN.png`) and put the impact frame's path in the Evidence column.

Check in the frames: the impact frame has flash + hitstop (2-6 identical gameplay frames while particles/shake still move), shake is gone within ~0.5 s, squash returns to 1, the number pops once. Check `console.log` timestamps of `sfx.play` against the impact frame. Then play it for a minute at normal speed; frames show timing, not pleasantness.

More: [references/tuning.md](references/tuning.md) (starting values, juice audit list, common overdone effects).

## Verify the helpers

```bash
node --test <skill-dir>/tests/*.test.mjs
```
