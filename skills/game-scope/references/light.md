# Light budget: one page instead of many skills

For `budget: light` at prototype or demo level. The result is still a game a stranger can play from start to end; what is cut is repeated checking, not screens. Everything required is on this page. Open another skill's `SKILL.md` only when you hit a problem this page does not cover.

## Limits you can count

- About 40 tool calls for the whole build. At 40, finish the open must-haves, run the audit and report.
- At most 8 images opened, sheets included. No sub-agents, no critic rounds.
- Two playtest passes: one to find problems, one to confirm the fixes. A third only if the second shows a broken game.

Save calls by writing whole files, running independent commands together, and collecting all problems of a pass before you fix any of them.

## Order of work

1. **Record.** Write `brief.md`, `rules.md` and `checklist.md` in one call. Keep the usual `skills:` list and give every row the same evidence: `.web-game-skills/handover.md`.
2. **Core action.** Write two one-sentence candidates: "You <verb>, but <cost or risk>, so you must decide <what>."
   - A person can answer: build both as plain shapes in one page, let them play, and wait for the pick.
   - Nobody can answer: pick one by asking what the player decides every few seconds and when the other choice is right. Write `human: not played`.
3. **Art and sound.** Run `node <asset-harmonize-dir>/scripts/asset-lines.mjs --json`. With `open`, use one pack family that fits, plus its UI frames and one sound pack. Kenney pages have no direct zip link, so do not scrape them.
   - A person can answer: show two or three families and wait for a number, even if they took defaults for everything else. Run this from the game's folder and paste all the lines it prints into the chat, including the last ones (search again, draw it in code, split the choice). Write `art_pick: user: <pack>` in the brief.

     ```bash
     node <asset-harmonize-dir>/scripts/asset-candidates.mjs --search dungeon     # real slugs for one plain word
     node <asset-harmonize-dir>/scripts/asset-candidates.mjs "tiny-dungeon|<why it fits, in their language>" "<slug>|<why>" --lang ko --open
     ```
   - Nobody can answer: take the best fit and write `art_pick: default: <pack>`.
   - If they split the choice (for example packs for characters, code for the background), write `art_groups:` and pass `--group` to `asset-add.mjs`.

   Choose 8-12 colours, write them into the brief as `palette:`, and get the chosen packs and the effects in one call (the slugs are examples):

   ```bash
   A=<asset-harmonize-dir>/scripts
   for p in tiny-dungeon ui-pack-adventure impact-sounds; do bash $A/kenney_fetch.sh $p assets-src/; done
   # pixel art only: hit, slash, vanish and pickup effects in your colours
   node $A/fx-bake.mjs --pick impacts/hit-spark,melee/sword-slash,spawn/poof,pickups/collect-burst --palette "#3a1c28,#d9694a,#ffe0a3,#fff6dd"
   ```

   Load `assets/fx/fx-sheets.js` with a `<script>` tag, call `FX.load()` on the title, and draw with `FX.draw(ctx, 'hit-spark', x, y, secondsSinceStart, pixelScale, flip)`, which returns `false` when it is over. `--list <word>` finds other effects. Copy only the pack files you use, record them with `asset-add.mjs` (`--help`), and run `asset-check.mjs`.
4. **Build** everything in the list below. Keep the rules in a pure module so that a Node script can play them. Add a dev query such as `?dev` that jumps near a loss and near a clear.
5. **Check the rules in Node.** One mindless bot and one thoughtful bot, 30 runs each: thoughtful clearly wins, and the game can be both lost and cleared.
6. **Play one pass** from a fresh save with real input, in one steps file: title, tutorial, play, a core hit (`record`), pause, loss, retry, clear.
   `node <web-game-playtest-dir>/scripts/cdp-play.mjs --url <url> --steps steps.json --out playtest --raf --sheet --measure`
   `--measure` measures text size, emoji, sharpness and errors at each `shot`. Put these three in the same file (pause and mute during play, retry on the game-over screen), with your own state and buttons:

   ```json
   {"check": "pause", "state": "[game.t, game.player.x]", "during": [{"hold": "KeyD", "ms": 400}], "resume": {"click": "#resume"}},
   {"check": "mute", "during": [{"press": "Space"}, {"frames": 30}]},
   {"check": "retry", "by": {"click": "#retry"}, "until": "game.mode === 'play'"}
   ```

   Look at the sheets, list every problem, fix them and every `measure FAIL` line together, and run the same file again. The audit wants a measurement newer than the last code change.
7. **Write `handover.md`**, set the rows to `done`, stop your servers, and run `node <game-scope-dir>/scripts/audit.mjs --root .`.

## Must exist (demo)

**Screens**
- Title: name, game art, large Start, visible mute, how to play.
- Pause on `Escape`/`P` and on focus loss: Resume, Restart, mute, Quit to title.
- Game over that says why, and a clear screen with the result. Both have Retry (no page reload) and Title.

**Guidance**
- First-run tutorial, skippable: the game pauses and dims, one card with key or mouse pictures and one short sentence, and only the needed input works.
- Each enemy, tool, pickup and button is introduced once: name, what it is, what it does.
- One short next goal with progress is always visible. A refused action says why, at the spot.

**Look**
- Characters, enemies, background, panels and icons come from the art line. No emoji, no default CSS boxes, no neon shapes on a dark grid.
- Text is 14px or more, in the pack's font or another chosen one. Canvas size = CSS size x `devicePixelRatio`.

**Feel**
- Main action, hit dealt, hit taken, pickup, button and reward each have something visible and a sound on the same frame. `M` mutes. In a pixel-art game the hit, the kill and the pickup use baked effects (step 3), not hand-drawn squares or lines.
- Held or aimed actions show reach, target and result before release.
- No fast gauges and no chained timed inputs. The first minute is winnable.

**Language**: Korean text with inserted names or numbers uses `josa()` from `korean-ui-copy`.

**Safety**: start servers through `process-cleanup`'s `track.sh` and end with its `cleanup.sh`. Never call `localStorage.clear()`; keys carry the game's prefix.

Prototype level needs only: the core action, a readable HUD, a one-line goal, a restart key, and step 6 without art.

## `handover.md`

One line per item with the file that shows it. Name individual screenshots, not only the sheet.

```markdown
# Handover (level: demo, budget: light)
core: throw - you hold one enemy at a time, so you decide whom to grab. human: not played
bots: mindless 12, thoughtful 41 (median of 30); lost 9/30, cleared 21/30
title, mute, how to play: playtest/01-title.png
tutorial: playtest/02-tutorial.png
play, goal, HUD: playtest/03-play.png
pause: playtest/04-pause.png
loss and retry: playtest/05-loss.png, playtest/06-retry.png
clear: playtest/07-clear.png
hit feedback: playtest/hit-004.png (hit-spark effect, flash, knockback, sound on the same frame)
assets: asset-check ok, 18 files
processes: cleanup.sh stopped 1, none left
not checked: sound by ear, second screen size, long-term balance
```

Say in the report that this was a light build and paste the `not checked` line, so the person knows what a `normal` budget would add.
