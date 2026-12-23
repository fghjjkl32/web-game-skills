---
name: game-anti-slop
description: Use when designing, building or reviewing a browser game's look, UI, onboarding, progression or combat, especially before showing a build to a person, or when feedback says the game "looks AI-made", "feels generic", "is not fun", "is unfriendly", "has too much text" or "I don't know what to do", or when the game is built from neon or glowing shapes on a dark grid, flat cards or other code-drawn placeholder art.
---

# Game Anti-Slop

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

AI-built games fail in the same recognizable ways: emoji icons, rounded CSS boxes, self-drawn shapes instead of art, walls of text, every system unlocked at once, numbers that only differ by size. Players read these as "made by AI" within seconds and stop caring about the rules underneath.

Apply this checklist twice: **when the design is drafted** (cheap to fix) and **before handoff** (with real screenshots from `web-game-playtest`). Screens, tutorial and HUD rules live in `game-ui-ux`; event feedback in `game-feel`.

## Banned default looks

These are what a model draws when nothing tells it otherwise. A game that looks like one of them looks like every other generated game, whatever its rules are. They are banned unless `.web-game-skills/rules.md` or the user explicitly asks for that exact look.

| Default look | How to recognise it |
|---|---|
| Neon vector arcade | Glowing (`shadowBlur`, additive) circles, triangles and lines on a near-black background with a faint grid or star field; HUD in thin sans-serif or monospace in a corner |
| Flat dashboard | Rounded grey or white cards, system font, pastel accent, a row of identical buttons; the game is a form |
| Gradient blob | Purple-blue or teal-pink gradients, blurred circles behind glassy panels, emoji or dingbat icons |
| Placeholder geometry (fine only in the throwaway prototypes of `game-core-fun`) | Characters and enemies as plain coloured squares or circles with a letter or face drawn on, a solid-colour floor |
| Terminal | Green or amber monospace text on black as the whole presentation |

Where the art comes from:

- Characters, enemies, items, backgrounds and UI frames come from the art line chosen with `asset-harmonize` and recorded as `art_line` in the brief. **When the `open` line is available it is the default**, also for action and arcade games; download a pack that fits the genre (space shooter, top-down, platformer, puzzle tiles) rather than drawing shapes.
- Code-drawn art (`art_line: code`) only when the user chose it or no other line is available, and then with a deliberate, named style written in `art_style` (for example "paper cut-out with drop shadows", "ink lines on cream paper", "chunky low-poly with flat light"), its own palette and a display font. Neon glow on a dark grid is not a style choice; it is the default.
- Effects (glow, shake, particles) do not fix a default look. Replace the art first, then tune `game-feel`.

### Look check (title and play screenshots)

Before handoff, open the title screenshot and one play screenshot (DPR 2) and write in `.web-game-skills/look-check.md`:

```markdown
# Look check
art_line: open (brief) - shipped files match: yes (asset-check ok)
banned looks: none | <which one and what shows it>
title: playtest/ui-01-title.png - pack frames, pack font, game art behind the title
play: playtest/ui-04-play.png - player, enemies, background and HUD frames from <pack>; no code-drawn primitives except effects
```

If a banned look matches, or characters/enemies/background are code-drawn while the brief's line is `open` or `gen`, it is a fail: fix before any other polish.

## Checklist

### Look
- [ ] No emoji anywhere in the game UI. No CSS default boxes as panels. Panels, buttons and icons come from a game asset pack (9-slice frames, icon sheets). See `asset-harmonize`.
- [ ] No self-drawn primitive art (canvas circles, hand-written SVG blobs) for characters, enemies, items or backgrounds unless `art_line` is `code` with a named style. Use a CC0 game pack; emoji image sets are not game art.
- [ ] None of the banned default looks above (checked on the title and play screenshots, written to `look-check.md`).
- [ ] All packs on screen share outline, saturation and scale. Recolor to the game palette.
- [ ] Palette is gender-neutral; one hue (e.g. all pink) does not dominate.
- [ ] The default protagonist is appealing by default; diversity is offered as customization, not forced onto the default. Offer more than one body type when it matters.
- [ ] Cute characters: clean faces, a few large round shapes. No clustered dots, seeds, holes or bumps (trypophobia-like), no thin insect legs, no fern-like fine leaves.
- [ ] Canvas backing size = CSS size x `devicePixelRatio`; no small source art stretched up. Check a 2x screenshot.

### Place and touch
- [ ] The player sees *where* they are and *what* they touch: a machine, a counter, a field. Not floating panels on a blank page.
- [ ] Numbers live in the world where possible (scoreboard, filled tube, pile of rewards) instead of HUD text.
- [ ] Core actions have a physical step (pull a lever, swing a tool), not only a button.

### Understanding
- [ ] Every room, building, device, character and button has: a name that says what it does, one line of what it is, one line of what clicking it does. Shown on first appearance and on hover.
- [ ] Names are plain nouns ("Speed boost", "Left-right patrol"), not questions or slang.
- [ ] Line styles, colors and symbols that carry meaning are explained the first time they appear.
- [ ] Choices that are meant to be choices are open from the start, with comparison info. Locks need a reason the player can see.
- [ ] Objects the player cannot use yet are not shown at all (or are clearly broken). No "unlocks in stage 3" labels on clutter.

### Onboarding
- [ ] Tutorial uses coachmarks: pause, dim, one center card (picture + one short line + confirm), block other input, then spotlight the target and allow only the needed action; next card on success. Seen-state saved, replay available, skip button present.
- [ ] Placement steps show the exact tile and direction in the world, not "somewhere on the ore".
- [ ] Guidance appears in one place at a time.
- [ ] Text is not zero: keep a short intro scene, one-line tutorial sentences, item names and tooltips, stat/weapon/place descriptions. Cut long paragraphs and text-only windows. Body text at least 14px.
- [ ] When something stops working, the game says why, in the world (icon + reason) and before the mistake where possible.
- [ ] Tutorial items and currency do not carry into the main game.

### Progression
- [ ] One short next goal is always visible, with progress and reward.
- [ ] Growth is visible: levels, unlocks, bigger numbers on screen, new areas.
- [ ] Off-screen goals get an edge-of-screen arrow.
- [ ] One upgrade currency, named after the content, earned from the core action. No materials that appear from nowhere.
- [ ] Balance checked with `game-balance-sim`: no long stalls, first unlock within minutes.

### Combat and pacing
- [ ] The core action passed `game-core-fun`: a real decision, something to save up, tools that act differently, something to do on the opponent's turn.
- [ ] No fast gauges, no chained timed inputs, no time pressure in the first sessions. One timing input per turn, slow first. The first fights are winnable.

### Copy
- [ ] Buttons are verbs or nouns ("Start", "Upgrade"), descriptions are complete plain sentences ("Movement speed increases by 25%."). No slang, puns, taglines or chatty narrator text. Korean UI: see `korean-ui-copy`.
- [ ] The middle dot `·` only separates list items.

## Critique loop before handoff

After the checklist, run independent critics on the playtest screenshots and the code: **fun, UI/UX, art, code, performance, "does it feel AI-made", overall quality**. Each scores 1-10 with concrete fixes. Fix, re-playtest, re-score only the areas under 8. Stop when every area is 8 or more. Details and the critic prompt: [references/critique-loop.md](references/critique-loop.md).

## Red flags

| Thought | Reality |
|---|---|
| "I'll swap in real art later" | The first impression is the art. Players judged three reworks before the rules mattered. |
| "Emoji are quick placeholders" | They ship. Use pack icons from day one. |
| "The tutorial text explains it" | Players do not read it. Show it, block other input, make them do it. |
| "Unlock everything so they can explore" | Too many options with no goal reads as "unfriendly". One goal at a time. |
| "The sim says it's balanced" | Sims do not feel fast gauges. Play it. |
