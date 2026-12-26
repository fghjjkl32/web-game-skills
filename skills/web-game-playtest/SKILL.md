---
name: web-game-playtest
description: Use when a browser game (canvas, WebGL, Phaser, three.js, Vite dev server) must be checked by actually playing it before handing it to a person, when a headless or background-tab game freezes or renders black, when screenshots are needed from a real play session, or when someone asks "did you really test this?"
---

# Web Game Playtest

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

Unit tests and bots read internal state. They miss what a player feels: a tool that is not in the hand, a coach card that opens behind a settings window, an objective nobody can find. This skill is about playing the game with real inputs and looking at what is on screen.

## The rule

Before handing a build to a person, start from a fresh save and play the first 30 minutes (or the whole game if shorter) with real inputs: mouse clicks, keys, pointer lock. Take a screenshot at every step that changes the screen and look at every one (opened singly or on a `--sheet`). If you did not do this, the first line of your report says **"Not actually playtested"** and why.

"Tests pass", "the bot reached level 5" and "no console errors" are not a playtest.

## Driver: `scripts/cdp-play.mjs`

Zero-dependency Node 22+ script that launches its own headless Chrome with a throwaway profile, runs a JSON list of steps, writes screenshots and `console.log`, and always kills Chrome on exit.

```bash
node <skill-dir>/scripts/cdp-play.mjs --url http://127.0.0.1:5391/ --steps steps.json --out playtest/ --raf
node <skill-dir>/scripts/cdp-play.mjs --help   # all steps and flags
```

```json
[
  {"label": "title", "until": "document.querySelector('canvas')"},
  {"shot": "01-title.png"},
  {"click": {"text": "Start"}},
  {"frames": 120},
  {"hold": "ArrowRight", "ms": 900},
  {"press": "Space"},
  {"until": "window.__game?.score > 0", "timeout": 30000},
  {"shot": "02-first-score.png"}
]
```

**Look at many screens at once with `--sheet`.** It tiles the shots four to an image (`sheet-1.png`, ...) and each `record` clip into `<clip>-sheet.png`. Opening screenshots one by one is one of the largest costs of a build, because every image stays in the conversation. Open the sheets first, then open a single screenshot only where the sheet shows a problem or text you cannot read. A sheet is too small to judge sharpness; use one full DPR 2 shot for that.

Put a whole pass (title to clear) in one steps file instead of one run per screen.

### Measure with `--measure`

Do not write "text is 14px" or "mute works" from reading the code. Add `--measure` to the title-to-end run and the driver measures the running game at DPR 2 and writes `.web-game-skills/measure.json`; it exits 1 when something fails. The completion audit of `game-scope` requires this file at demo level and above.

| Measured | When | Fails when |
|---|---|---|
| `text` | at every `shot`, page text and canvas text | something readable is under 14 CSS px |
| `emoji` | at every `shot` | an emoji is drawn as text |
| `sharp` | at every `shot` | a large canvas has fewer pixels than CSS size x DPR (a pixelated sprite canvas without text is fine) |
| `errors` | whole run | an uncaught exception happened |
| `mute` | `check` step | no sound while unmuted, or still sound after the toggle |
| `pause` | `check` step | the state moves while paused, or does not move again after resuming |
| `retry` | `check` step, on the game-over screen | the page reloads, or play is not back within 2 s |

```json
{"check": "pause", "state": "[game.t, game.player.x]", "during": [{"hold": "KeyD", "ms": 400}], "resume": {"click": "#resume"}},
{"check": "mute", "during": [{"press": "Space"}, {"frames": 30}]},
{"check": "retry", "by": {"click": "#retry"}, "until": "game.mode === 'play'"}
```

`state` is any value that changes in play; the game must expose it (dev hook). `pause` defaults to `Escape`, `resume` to the same step, `toggle` to `KeyM`. In a turn-based game where the same input has no effect twice, give other steps in `"after"`. Take a `shot` of every screen with text, small key hints included. Two runs may write two files (`--measure .web-game-skills/measure-loss.json`); the audit adds them up.

Not measured: text inside images or WebGL, whether text is hard to read for its colour, whether a sound is pleasant, whether the game is fun. Look, listen and ask a person.

Steps: `until`, `eval`, `click`, `move`, `drag`, `press`, `hold`, `keys`, `look`, `frames`, `wait`, `shot`, `record`, `storage`, `check`.

## Procedure

1. **Serve the game on its own unused port** (e.g. `npx vite --port 5391 --strictPort`). Games that share a port share `localStorage`.
2. **Expose state in dev builds only** (`if (import.meta.env.DEV) window.__game = state`) so `until` can wait on real conditions.
3. **Write steps that follow what a new player would do**, in order: title, tutorial, first goal, first upgrade, first failure, first unlock. Use `until` on conditions, never long fixed `wait`s: loaded machines make scene loads take seconds to tens of seconds.
4. **Run with `--sheet`, look at every screen** and write down what a player would not understand or could not do. Check `playtest/console.log`.
5. **Run once with `--measure`** (DPR 2) after the last code change: a canvas sized in CSS pixels looks sharp at 1x and blurry on high-DPI screens.
6. Fix, re-run from a fresh save, repeat.

## Headless pitfalls (the script handles the first four)

| Symptom | Cause | Fix |
|---|---|---|
| Black canvas, frozen loop | GPU/throttling flags missing | Script passes swiftshader + no-throttling flags |
| Game advances in slow motion or stops | rAF is throttled headless/in hidden tabs | `--raf`: rAF becomes a queue, `{"frames": n}` steps it at exactly 1/60 s, `performance.now()` follows |
| Everything freezes after a key press | CDP `Input.dispatchKeyEvent` stalls headless frames | Keys are dispatched inside the page as `KeyboardEvent`s; mouse uses CDP (safe) |
| Tool call times out | Thousands of frames in one evaluate | `frames` is chunked by 300 |
| Leftover Chrome eating CPU for hours | Driver crashed without killing Chrome | Script kills on exit/signal; check with `ps -Ao pid,etime,command \| grep -- "--remote-debugging-port"` |

More: [references/pitfalls.md](references/pitfalls.md) (pointer lock, saves, browser-extension tabs, multiplayer stubs).

## Save data

Never call `localStorage.clear()`: other games on the same origin lose their saves. Use `{"storage": "backup"}` first, then `{"storage": "remove", "prefix": "mygame"}`. The script refuses a remove without a prefix.

## Report template

```
Playtest: <fresh save | continued save>, <minutes> min of play, <n> screenshots reviewed (DPR 1 and 2)
Reached: <furthest point>
Problems a player would hit: <numbered list, each with screenshot file>
Console: <errors or "none">
Not covered: <what was not played>
```
