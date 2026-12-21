# Playtest pitfalls in detail

## rAF queue (`--raf`)

Injected with `Page.addScriptToEvaluateOnNewDocument`, so it is in place before the game's first script:

- `requestAnimationFrame(cb)` stores `cb` instead of scheduling it.
- `window.__run(n)` calls the stored callbacks n times, adding exactly 1000/60 ms each time.
- `performance.now()` and `Date.now()` return the virtual clock, so `dt = now - last` stays 16.7 ms.
- `setTimeout`/`setInterval` still run in real time. If the game uses timers for gameplay (spawns, cooldowns), either run with `wait` steps or move those timers onto the frame clock in dev builds.
- An autopilot bot should be called from inside the frame loop, not from `setInterval`, or it will act at the wrong rate.

When not to use it: when you need to measure real performance (fps, hitches). Run without `--raf` and with the throttling flags; note that headless swiftshader is far slower than a real GPU.

## Pointer lock and first-person games

Headless Chrome cannot grant pointer lock. With `--pointer-lock`, `requestPointerLock()` succeeds, `document.pointerLockElement` is the requested element, and `{"look": [dx, dy]}` sends a `mousemove` with `movementX/Y`. Click the canvas first if the game only locks on click. Check that the crosshair target, held tool and hand model are right in screenshots; these are the things bots never notice.

## Agents whose browser tool opens a background tab

Browser-extension tools often drive a tab that is not visible, and Chrome barely runs rAF there. Inject the same queue from the page console:

```js
window.__q = []; window.requestAnimationFrame = cb => (window.__q.push(cb), 0);
window.__run = n => { for (let i = 0; i < n; i++) { const q = window.__q; window.__q = []; q.forEach(cb => cb(performance.now())); } };
```

A loop that already started will not re-register, so reload the game module (fetch the built JS, `import()` it from a Blob URL after replacing the canvas) or prefer `cdp-play.mjs`, which injects before load. Keep each `__run` under ~300 frames to stay inside tool timeouts.

## Multiplayer and platform globals

If the game expects a host-provided global (a lobby/room API), stub it before load with an `eval` you control, or add a dev-only query flag. P2P features can be checked with two real browser tabs; that does not depend on rAF.

## Saves

- Back up storage before touching it; restore with `Object.entries(backup).forEach(([k, v]) => localStorage.setItem(k, v))`.
- Some browser tools mask keys that look like tokens (`a.b.c`). That is display masking, not your data.
- Give each game its own port so origins differ.

## Load and timing

On a busy machine (high load average) startup and scene changes take seconds to tens of seconds. Use `until` with a generous `timeout` and keep commands short so no single call runs for minutes without output.

## Cleaning up

The script kills its Chrome. If an older run crashed, find leftovers with:

```bash
ps -Ao pid,ppid,etime,command | grep -- "--remote-debugging-port" | grep -v grep
```

Only kill the ones you started (see the `process-cleanup` skill).
