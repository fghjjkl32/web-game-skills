# UI/UX audit checklist

Diagnose first, then number the fails, then fix. Each line of the result names the screenshot that shows it. Items marked **D** are required at demo level and above; **P** from polished; **C** commercial only. Prototype needs items 1, 2 and 14.

## Capture steps

```json
[
  {"until": "document.querySelector('canvas')"},
  {"shot": "ui-01-title.png"},
  {"click": {"text": "Start"}},
  {"frames": 30}, {"shot": "ui-02-tutorial-card.png"},
  {"press": "Enter"}, {"frames": 30}, {"shot": "ui-03-tutorial-spotlight.png"},
  {"until": "window.__game?.tutorialDone", "timeout": 60000},
  {"frames": 600}, {"shot": "ui-04-play.png"},
  {"press": "Escape"}, {"frames": 10}, {"shot": "ui-05-pause.png"},
  {"press": "Escape"},
  {"eval": "window.__game.debugLose()"}, {"frames": 60}, {"shot": "ui-06-game-over.png"},
  {"click": {"text": "Retry"}}, {"frames": 30}, {"shot": "ui-07-after-retry.png"},
  {"eval": "window.__game.debugClear()"}, {"frames": 60}, {"shot": "ui-08-clear.png"}
]
```

Adapt labels, keys and debug hooks to the game; keep the order. Run with `--raf`, once at `--dpr 1` and once at `--dpr 2` into a separate folder. Open every image before writing a line.

## Items

| # | Level | Check | How to see it |
|---|---|---|---|
| 1 | all | Body and HUD text >= 14px at 1x | `cdp-play.mjs --measure`: `text` |
| 2 | all | Text and sprites sharp at DPR 2 (canvas backing = CSS size x DPR) | `--measure`: `sharp`; zoom one DPR 2 shot |
| 3 | D | No emoji, no dingbat icons, no default CSS boxes or browser buttons | `--measure`: `emoji`; title, HUD and pause shots for the rest |
| 4 | D | Panels, buttons and icons come from the art line, recoloured to the palette | Compare with the `asset-harmonize` sheet |
| 5 | D | Buttons differ by role: primary larger and coloured, destructive distinct and confirmed | Title, pause, end shots |
| 6 | D | Title screen: name, game picture, Start, visible mute, how to play | `ui-01` |
| 7 | D | Tutorial: pauses, dims, centre card (picture + short line), blocks other input | `ui-02`; click outside the card and check nothing happens |
| 8 | D | Tutorial spotlight: only the target lit, only the needed input works, reaction on success | `ui-03` |
| 9 | D | Controls shown as key/mouse pictures with one short sentence; not a text wall, not zero text | `ui-02`, `ui-03` |
| 10 | D | Every element on screen has an intro card: name + what it is + what pressing it does | List every element in `ui-04`; find its card |
| 11 | D | Colours, line styles and symbols with meaning are explained on first appearance | `ui-04` and the card that introduced them |
| 12 | D | HUD numbers sit next to what they describe; grouped by meaning; play area clear | `ui-04` |
| 13 | D | One short next goal visible with progress and reward | `ui-04` |
| 14 | all | A way to restart without reloading | `--measure`: `retry` |
| 15 | D | Pause on `Escape`/`P` and on focus loss: Resume, Restart, mute, Quit to title | `ui-05`; `--measure`: `pause`, `mute` |
| 16 | D | Game over says why, shows the result and has Retry (< 1 s) and Title | `ui-06`, `ui-07` |
| 17 | D | Clear screen shows the result and what is next, with Retry/Next and Title | `ui-08` |
| 18 | D | Failure and "cannot do this" explained at the spot (icon + reason), common mistakes blocked beforehand | Force one invalid action, shoot it |
| 19 | D | Guidance in one place at a time; no overlapping banners | All shots |
| 20 | D | Names are plain nouns that say what the thing does; no slang or questions | Read every label |
| 21 | D | Systems revealed one at a time; unusable things hidden; real choices open with comparison | Early vs later play shots |
| 22 | D | Tutorial items/currency do not carry into the main game | Compare resources after tutorial and after retry |
| 23 | P | Off-screen goals get an edge arrow | Shot with the goal off-screen |
| 24 | P | Hover/long-press tooltip repeats the intro text | Hover shot |
| 25 | P | Settings: volume, screen shake, text size; tutorial replay | Settings shot |
| 26 | C | Full keyboard/gamepad navigation of menus, visible focus | Navigate menus with keys only |
| 27 | C | Status colours also differ by icon or shape (colour-blind safe) | Greyscale the play shot |

## Result file: `.web-game-skills/ui-audit.md`

```markdown
# UI audit (level: demo, DPR 1 and 2)
1. pass - HUD 16px, body 15px (playtest/ui-04-play.png)
7. fail - tutorial card does not block clicks on the map (playtest/ui-02-tutorial-card.png)
...
Fixed: 7, 12, 16. Re-checked with playtest/rerun/ui-02-tutorial-card.png ...
```

Every required item ends as `pass` with an existing screenshot path, or as `n/a` with a one-line reason (for example "no placement in this game" for the placement part of 18).
