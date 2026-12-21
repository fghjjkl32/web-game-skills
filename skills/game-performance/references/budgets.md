# Budgets in detail

## Frame budget by refresh rate

| Display | Frame | Your share (about 70%) |
|---|---|---|
| 60 Hz | 16.7 ms | 11-12 ms |
| 90 Hz | 11.1 ms | 8 ms |
| 120 Hz | 8.3 ms | 6 ms |

Simulate with a fixed step (e.g. 60 Hz, accumulate real dt) and render every display frame, so 120 Hz screens do not run the game twice as fast and slow machines do not change physics. Pass `{ budgetMs: 8.33 }` to the probe to judge a 120 Hz target.

## Memory math

- Texture GPU memory = width x height x 4 bytes (RGBA8), +33% with mipmaps. 1024² = 4 MB, 2048² = 16 MB, 4096² = 64 MB.
- A decoded image in memory has the same size as its texture, regardless of how small the PNG/WebP file is.
- Decoded audio: seconds x sample rate x channels x 4 bytes (float32). A 3-minute stereo music track at 48 kHz is ~66 MB decoded. Stream music with an `<audio>` element (`createMediaElementSource`) instead of `decodeAudioData`; decode only short effects.
- Mobile Safari kills tabs that use too much memory, often without an error the game can catch. Keep total GPU + decoded memory well under a few hundred MB for phone targets.

## Loading without hitches

- `img.decode()` returns a promise that resolves when the image is decoded; await it during loading instead of letting the first draw decode it.
- `createImageBitmap(blob)` decodes off the main thread in most browsers and gives a ready-to-upload bitmap.
- Spread asset uploads over several frames on a loading screen; uploading 30 large textures in one frame is a hitch even on desktop GPUs.

## Mobile thermal throttling

Phones and fanless laptops slow down after a few minutes of full load. A game that holds 60 fps for the first minute can fall to 40 after five. Probe again after 5 minutes of play. Capping to 30 fps on Low (render every second rAF, simulate on a fixed step) halves power use.

## 2D canvas specifics

- `shadowBlur`, `filter`, and large `globalCompositeOperation` blends are slow; bake them into sprites.
- Draw from an atlas with `drawImage(atlas, sx, sy, sw, sh, dx, dy, dw, dh)`; switching between many source images costs more than one atlas.
- Round positions to whole device pixels for pixel art (`Math.round(x * dpr) / dpr`) and set `imageSmoothingEnabled = false`; sub-pixel draws blur and cost more.
- `fillText` every frame for many labels is expensive; cache rendered text in an offscreen canvas and redraw only when the text changes.
- Clear only what changed, or layer static backgrounds on a separate canvas underneath.

## three.js / WebGL specifics

- `renderer.info.render.calls` and `.triangles` per frame: print them in the debug overlay. Hundreds of draw calls on mobile is the usual first problem; use `InstancedMesh` and merged geometry.
- Shadows: one shadow-casting light, a small shadow map (1024 or less on mobile), and `castShadow` only on objects that matter.
- Dispose what you remove: `geometry.dispose()`, `material.dispose()`, `texture.dispose()`; otherwise GPU memory grows level after level.
- `renderer.compile(scene, camera)` (or render once off-screen) during loading moves shader compilation out of gameplay.
- Post-processing passes each cost a full-screen draw; at DPR 2 that is 4x the pixels. Run post effects at a lower resolution or turn them off on Low.

## Long tasks and long animation frames

- A long task is main-thread work over 50 ms; a long animation frame (Chrome, `long-animation-frame` entries) is a frame that took over 50 ms from start to paint, and its entry includes the scripts that ran (`entry.scripts`). Read those script entries to find the slow callback.
- Long tasks at regular intervals point to GC or timers; long tasks right after an event point to that event's handler (first hit, level load, save).

## Measurement hygiene

- Close devtools panels you do not need during measurement (they add work), but keep the same setup for before/after runs.
- Disable browser extensions (use a clean profile): ad blockers and recorders inject per-frame work.
- Battery saver modes cap frame rates; plug in laptops.
- Compare medians of three runs; a single run can catch a background update or GC at a bad time.
