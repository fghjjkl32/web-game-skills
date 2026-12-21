---
name: game-performance
description: Use when a browser game stutters, hitches, drops frames, runs hot or drains battery, feels slow on laptops, phones or high-DPI screens, freezes when a level, sound or texture loads, gets slower the longer it runs, or before release when a frame-time budget, a low-end device check or a graphics quality setting is needed; also when someone reports "lag" from a headless or automated test.
---

# Game Performance

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

At 60 Hz every frame has 16.7 ms for input, simulation, rendering and the browser's own work; aim for about 10-12 ms of your own so the browser has room. Players feel the worst frames, not the average: a game at "58 fps" with one 120 ms hitch every few seconds feels worse than a steady 45. Measure percentiles and hitches, find the cause, fix one thing, measure again.

## By level

| Level | Apply |
|---|---|
| prototype | Off. Cap DPR at 2 anyway. |
| demo | Quick fps check: one probe run in a real browser during normal play. |
| polished | Budget (p95 <= 16.7 ms, no hitches in normal play) + low-end check at 4x CPU throttling. |
| commercial | + quality settings menu, per-scene probes recorded before and after each optimization. |

## Measure: `scripts/frame-probe.mjs`

Records `requestAnimationFrame` deltas for a few seconds and reports `fps`, `p50Ms`, `p95Ms`, `p99Ms`, `maxMs`, `missed` (frames over 1.5x budget), `hitches` (over 50 ms), long tasks, long animation frames (Chrome) and a rough per-frame allocation estimate from `performance.memory` (Chrome).

```bash
node <skill-dir>/scripts/frame-probe.mjs --snippet --ms 5000   # expression to paste in a devtools console
node <skill-dir>/scripts/frame-probe.mjs --step --ms 5000      # same, as a web-game-playtest {"eval"} step
node <skill-dir>/scripts/frame-probe.mjs --analyze frames.json # stats for saved frame times
```

In a dev build: `import { startFrameProbe } from './frame-probe.mjs'; console.table(await startFrameProbe({ durationMs: 5000 }))`. Expose it on a debug key so a tester can run it during the heaviest scene.

Measure while something is happening (combat, many particles, scrolling the map), not on an idle title screen. Run 3 times and compare medians.

## Real browser vs headless

| Question | Real browser (visible tab, real GPU) | Headless (playtest driver) |
|---|---|---|
| Absolute fps, frame-time budget | yes | **no**: software rendering (SwiftShader) is many times slower than a GPU |
| Relative change (before/after one fix, same machine) | yes | yes, if the machine is otherwise idle |
| Allocation per frame, GC drops, long tasks | yes | yes |
| Hitches from loading, decoding, shader compile | yes | partly |

- Never measure in the driver's `--raf` mode: its clock is virtual, every frame is exactly 16.67 ms. The probe reports `virtualClock: true`; discard the run.
- Hidden or background tabs throttle rAF to ~1 Hz or stop it. The probe stops after `durationMs + 3 s` and reports `stopped` instead of hanging.
- Check the load average first (`uptime`). On a loaded machine (other builds, other agents' browsers) headless numbers are noise; say so in the report instead of reporting "lag".

## Common causes, in order of likelihood

1. **Canvas too large for the GPU.** Backing size = CSS size x `devicePixelRatio`. A full-screen canvas at DPR 3 is 9x the pixels of DPR 1. Cap: `const dpr = Math.min(devicePixelRatio, settings.maxDpr ?? 2)`; three.js `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`. A quality setting "Low" can use 1 or even 0.75 with CSS upscaling.
2. **Garbage per frame.** New arrays/objects/closures in the update loop (`entities.filter(...)`, `{x, y}` per particle, `[...list]`, string concatenation for keys) make the heap saw-tooth and GC pauses show up as regular hitches. Probe signs: `allocKBPerFrame` in the tens or hundreds, many `gcDrops`. Fix: pools for particles/bullets, reuse vectors, loop with indices, keep scratch objects at module level.
3. **Work that only happens sometimes:** pathfinding for all units on the same frame, saving to `localStorage` (synchronous) mid-combat, building a texture atlas on first use, `JSON.stringify` of the whole state. Spread over frames, do it at load, or move to a Worker.
4. **Loading on first use:** `decodeAudioData` and image decode on the first hit, shader compile on the first explosion (WebGL). Preload and decode during a loading screen; render each material/effect once off-screen at load (`renderer.compile(scene, camera)` in three.js).
5. **Layout thrash from DOM UI:** reading `offsetWidth`/`getBoundingClientRect` after writing styles in the same frame, updating many DOM nodes per frame (HUD numbers). Update text only when the value changes; batch reads before writes; animate `transform`/`opacity` only.
6. **Draw calls and overdraw:** hundreds of separate sprites/meshes, large transparent layers stacked, `shadowBlur`/`filter` on 2D canvas (very slow). Use an atlas and batching (instanced meshes), bake glows into sprites, keep alpha-blended full-screen layers to a few.
7. **Textures too large:** a 4096x4096 RGBA texture is 64 MB of GPU memory (plus ~33% for mipmaps) whatever its PNG size. Keep atlases at 2048 or less for mobile, resize source art to the size it is drawn at, compress (KTX2/Basis) for big 3D scenes.

## Use the Performance API to find the slow part

```js
performance.mark('update-start'); world.update(dt); performance.mark('update-end');
performance.measure('update', 'update-start', 'update-end');
// later, once:
const m = performance.getEntriesByName('update'); console.log(Math.max(...m.map(e => e.duration)));
performance.clearMarks(); performance.clearMeasures();   // or entries pile up and become the leak
```

Mark the big phases (input, update, physics, render, UI), find the one that grows in bad frames, then use the browser profiler on that phase. Keep marks out of release builds or behind a flag.

## Low-end check

- In a real Chrome: DevTools Performance panel, CPU throttling 4x (mid-range phone) and 6x (low-end); record 10 s of the heaviest scene.
- With your own CDP client: send `Emulation.setCPUThrottlingRate` with `{ "rate": 4 }` to the page target before the probe, and `{ "rate": 1 }` after. (The playtest driver does not expose raw CDP commands; run the probe without throttling there and compare relatively.)
- On a real phone, connect remote debugging and run the probe snippet in its console. Test at least one high-DPI screen.

## Quality settings

When the low-end check fails the budget, add a setting instead of lowering quality for everyone:

| Setting | Low | Medium | High |
|---|---|---|---|
| Max DPR | 1 | 1.5 | 2 |
| Particles | 25% | 60% | 100% |
| Shadows / post effects | off | basic | full |
| Draw distance / visible units | short | medium | full |

Default by a quick check at startup (probe 2 s on the title screen: p95 over 20 ms -> Medium, over 33 ms -> Low), let the player override, and save it in the settings key (not the progress save).

## Report template

```
Probe: <scene>, <real browser + GPU | headless (relative only)>, DPR <n>, CPU throttle <none|4x>, load avg <x>
Before: p50 <a> / p95 <b> / max <c> ms, hitches <n>, alloc <k> KB/frame
Change: <one fix>
After:  p50 / p95 / max, hitches, alloc
Not measured: <devices, scenes>
```

More: [references/budgets.md](references/budgets.md) (memory and texture math, audio decode costs, mobile thermal throttling, three.js and 2D canvas specifics).

## Verify the probe

```bash
node --test <skill-dir>/tests/*.test.mjs
```

Covers percentile math, verdicts, heap statistics, the injected snippet running in an isolated context with a fake rAF (normal, virtual clock, stalled rAF) and the CLI.
