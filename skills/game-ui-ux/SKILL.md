---
name: game-ui-ux
description: Use when building or reviewing a browser game's HUD, title screen, pause menu, game-over or clear screen, tutorial, onboarding, tooltips, buttons or screen flow, when text is small or blurry, when players say the game is "unfriendly", "I don't know what to do", "what is this thing", "too much text" or "the UI looks generic", or before handing any game at demo level or above to a person.
---

# Game UI/UX

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

A game can have good rules and still feel "unfriendly": the player does not know what a thing is, why it stopped, where to go next, or how to get back to the menu. Agents tend to ship a canvas with a score in the corner and a wall of instructions on the title screen. This skill is the minimum set of screens, guidance and readability that makes a game playable by someone who did not write it.

`game-anti-slop` lists what looks AI-made; this skill says what to build so the player understands the game. Use both.

## By level

| Level | Must exist |
|---|---|
| prototype | Readable HUD (text >= 14px, canvas sized to `devicePixelRatio`), one-line goal, restart key. |
| demo | **Everything in "Required screens and guidance" below**: title screen with mute, onboarding/tutorial, intro card for every element, readable world-anchored HUD, pause menu, game-over and clear screens with retry, failure reasons. Audit once with the checklist. |
| polished | + settings screen (volume, shake, text size), tooltips on hover and long-press, replayable tutorial, off-screen goal arrows, audit at DPR 1 and 2. |
| commercial | + keyboard/gamepad navigation of every menu, colour-blind-safe status colours, localisation-ready layouts (text up to 40% longer), audit on every platform in the brief. |

A demo is the smallest thing a stranger plays end to end. Cutting the tutorial, the pause menu or the end screens does not make it a smaller demo; it makes it a broken one.

## Required screens and guidance

### Screen flow

```
title (Start, mute, how to play) -> tutorial (first run only, skippable) -> play
play -> pause (Resume, Restart, mute, Quit to title) -> play
play -> game over (why, score/progress, Retry, Title) | clear (result, Retry/Next, Title)
```

- **Title screen**: game name, one picture of the game (not a blank background), a primary Start button, a mute toggle that is visible before the first sound, and "how to play" (replays the tutorial or shows the controls picture).
- **Pause**: `Escape` and `P` (and a visible pause button on touch) stop gameplay time, dim the scene, and show Resume, Restart, mute and Quit to title. Losing focus (`visibilitychange`, `blur`) pauses automatically.
- **Game over / clear**: say why it ended in one line ("The basket was empty for 10 s."), show the result (score, best, what was reached), and a Retry button that restarts in under a second without reloading the page. Clear screens also show what was achieved and what is next.
- No dead ends: every screen has a way forward and a way back.

### HUD readable in the world

- Put numbers next to the thing they describe: hit points over the unit, ammo next to the weapon, the counter above the pile. A corner of text that the eye has to travel to is the fallback, not the default.
- Group HUD items by meaning (resources together, goal together) and keep the play area clear.
- Text is at least 14px at 1x for body and HUD numbers; labels that matter in play are bigger. Use a font from the asset line (pixel or display font) for headings and a readable one for sentences, not the browser default.
- Canvas backing size = CSS size x `devicePixelRatio` (cap at 2-3 for performance, see `game-performance`); draw text on that canvas at scaled size, or render text in DOM over the canvas. Blurry text is the first thing people notice on a laptop screen.
- Status colours need a second channel (icon or shape), and their meaning is taught the first time they appear.

### UI made from the game's art

- No emoji, no default CSS boxes (rounded grey/brown rectangles, browser buttons, system fonts). Panels, buttons, tabs, bars and icons come from the asset line chosen in `asset-harmonize` (9-slice frames, icon sheets, the pack's font), recoloured to the game palette.
- Buttons are not a row of identical rectangles. The primary action is larger and differently coloured; secondary actions are smaller; destructive ones ("Quit", "Reset save") look different and ask for confirmation inside the page.
- Buttons press down on `pointerdown` and play a click (see `game-feel`).

### Every element is introduced

- Every tool, building, enemy type, pickup, room and button gets an **intro card** on first appearance: picture, **name** (a plain noun that says what it does), **one line of what it is**, **one line of what happens when you press or touch it**. The same text shows on hover (and long-press on touch).
- Line styles, symbols, colours and sounds that carry meaning are explained once when they first appear.
- Reveal systems one at a time. Objects the player cannot use yet are hidden, not shown with "unlocks later". Choices meant to be choices are open from the start with comparison info.
- Keep the explanations a player needs to decide (what a stat raises, how two weapons differ, what a place is for). "Less text" means fewer paragraphs, not removing these.

### Onboarding and tutorial (coachmarks)

1. **Explain step**: pause the game, dim the whole screen, show one centre card (picture + one short sentence + confirm). All other input is blocked.
2. **Do step**: spotlight only the target (cut-out in the dim layer + arrow), allow only the input that step needs, wait for success, then react (sound, small burst) and show the next card.
3. Controls are shown as **pictures of the keys or mouse buttons** from an input-prompt pack, next to a short sentence. Not zero text: one or two short lines per step, plus a short intro scene that shows the goal.
4. Placement steps show the exact tile and direction in the world, not "somewhere near".
5. One place for guidance at a time (not a top banner and a bottom card together).
6. Save "tutorial seen"; offer Skip on the first card and Replay from the title or pause menu.
7. Tutorial items and currency do not carry over into the main game.

Implementation sketch and the dim/spotlight code: [references/patterns.md](references/patterns.md).

### The game explains failure

- When something stops, cannot be placed, or the player loses, the game says why, at the place it happened (icon + short reason) and, for common mistakes, **before** the mistake (red outline on an invalid spot, disabled button with the missing requirement shown).
- Never fail silently: a click that does nothing gets a "no" sound and a reason.

### Goals and progress

- One short next goal is always visible, with progress (3/5, a bar) and its reward.
- Growth is visible: level, unlocks, numbers getting bigger on screen, new areas.
- Goals off-screen get an arrow at the screen edge pointing to them, with distance if useful.
- Goals are small and come often in the first minutes (one every 30-90 s), then grow.

## Audit (diagnose -> number -> fix)

Run the numbered checklist in [references/audit.md](references/audit.md) on real screenshots:

1. **Capture.** With `web-game-playtest`, play from a fresh save through title, tutorial, a few minutes of play, pause, a loss and a clear (use a debug query like `?dev` to reach them quickly). Run once at `--dpr 2`. Open every image.
2. **Diagnose.** Go through the list item by item and write `n. pass | fail - what the screenshot shows (file)`. Do not fix while diagnosing.
3. **Number.** Collect the fails as a numbered list, highest player impact first. When a person is available, show the list and let them pick numbers; in a non-interactive run, fix all fails that are required for the level.
4. **Fix and re-capture.** Fix, re-run the same steps, and re-check the failed items against new screenshots.

Write the result to `.web-game-skills/ui-audit.md` (one line per item with the screenshot path as evidence). `game-scope`'s completion audit points at this file.

## Red flags

| Thought | Reality |
|---|---|
| "It's only a demo, it doesn't need a tutorial" | The demo is what a stranger plays first. No tutorial means they quit in 20 seconds. |
| "The controls are on the title screen" | Nobody reads a paragraph before pressing Start. Teach each control when it is needed. |
| "Players will figure out what the icons mean" | They will ask "what is this?" Name it and say what pressing it does. |
| "The score in the corner is the HUD" | Put the number where the eye already is. |
| "Refresh the page to restart" | A Retry button that takes under a second is what makes "one more try" happen. |
| "It looks sharp on my screen" | Check a DPR 2 screenshot. |
