---
name: game-scope
description: Use when starting a new browser game, a big new feature, or the first task in a game repository that has no .web-game-skills/brief.md, and before any other skill in this kit; also when the user says "just make a game", changes the target quality or budget, gives taste feedback that should be remembered, or before reporting a game as finished (completion audit of the chosen skills).
---

# Game Scope

How far to take a game decides everything else: a two-hour prototype does not need a critic loop or store art, and a public release does. Ask once, write it down, and let every other skill follow it.

## 1. Ask (one screen, defaults marked)

Ask in the user's language. Present all questions together; accept "use defaults" (e.g. "기본값으로 진행") as one answer. If the agent cannot ask interactively (a headless run, or the user said not to wait), take the defaults below, say so, and record them. Defaults include the skill set from the table in section 3 for the level, which at demo and above always contains `game-ui-ux`, `game-feel`, `game-anti-slop` and `asset-harmonize`, plus `game-core-fun` for a new game; "pick sensible defaults" never means dropping them.

```
1. Level        ① prototype (core fun only, hours) ② jam/demo (one complete round, 1-2 days) [default]
                ③ polished free release ④ commercial quality
2. Budget       ① light (one combined checklist and one playtest pass, no critics, no parallel agents; prototype or demo only) ② normal [default]
                ③ generous (critic rounds, parallel work) ④ custom (e.g. cap per task)
3. Session      play length per session: 5 min / 15 min [default] / 30+ min
4. Platform     PC keyboard+mouse [default] / mobile touch / both
5. Players      single [default] / local multi / online (P2P)
6. Art          fetch open packs [default] / generate images / draw in code   (only lines available here, see below)
                + style: pixel / flat vector / low-poly 3D / other
                + the same for everything [default], or per group: characters, background, UI, effects, sound
7. Language(s)  UI languages, first one is the source [default: the user's language]
8. Save         none / local save [default] / cloud
9. Deploy       local only / single HTML / GitHub Pages [default] / itch.io / other
10. Skills      pre-checked by level (table below); add or remove any
```

Before asking, run `node <asset-harmonize-dir>/scripts/asset-lines.mjs --json` (add `--host-image-tool` if your host can generate images) and offer only the lines in `lines`. Default: `open` when available, else `gen`, else `code`. Characters, props and tiles drawn in code look crude, so recommend `code` as the main line only for geometric or procedural styles; the user may still pick it. Details: `asset-harmonize`.

**Then let the person pick the art by eye.** A word like "pixel" does not say which pack they will like. Once the core action is settled and before any art goes in, show two or three candidates as pictures and wait for a number (`asset-harmonize` section 1, "Show candidates"). This is its own short question: "use defaults" for the list above does not answer it. Skip it only when nobody can answer or the person said to decide everything yourself; then take the best fit, write `art_pick: default: ...`, and offer the candidates page in the final report. If the person chose `code`, there is nothing to show: write `art_pick: user: drawn in code`.

Agents cannot measure tokens exactly. Translate the budget into limits the agent can count (rounds, screenshots, sub-agents). Where the agent shows usage (Claude Code `/cost`, Codex `/status`, Gemini CLI `/stats`), report it at milestones; when close to the budget, stop and ask before continuing.

**`budget: light`: read [references/light.md](references/light.md) now and work from it.** It replaces sections 3 and 6 below and the other skills' `SKILL.md` files, which you then open only for a problem that page does not cover. It works for prototype and demo; if the user picks light with a higher level, say that the level needs `normal` and ask which one to change.

At every budget the cost comes mostly from the number of tool calls and from screenshots opened one by one, because the whole conversation is sent again on each call. So: write whole files, put a full playtest pass in one steps file, look at screens on a `--sheet` (`web-game-playtest`), and group fixes before re-running.

## 2. Record in `.web-game-skills/brief.md`

```markdown
# Game brief
date: 2026-12-21
level: demo            # prototype | demo | polished | commercial
budget: normal         # light | normal | generous | custom: <limit>
session: 15 min
platform: pc
players: single
art_line: open         # code | open | gen (asset-harmonize checks shipped files against it)
art_style: flat vector, Kenney packs
art_groups: characters=open, background=code   # only when the person split the choice; other groups follow art_line, which is the highest line used
art_pick: user: tiny-dungeon + ui-pack-adventure (from 3)   # user: ... | default: ... (nobody asked) | todo until picked
palette: "#1d2b3a,#3e6b5a,#8fbf7a,#f2e8c9,#c8553d"   # 8-12 colours, fixed before the first asset (asset-harmonize)
languages: [ko, en]
save: local
deploy: github-pages
skills: [game-core-fun, game-ui-ux, game-feel, game-anti-slop, asset-harmonize, web-game-playtest, korean-ui-copy, process-cleanup]
notes: defaults taken without asking (non-interactive run)   # only if true
```

Create `.web-game-skills/rules.md` if missing (see section 4). Commit both files with the game.

### Then write `.web-game-skills/checklist.md`

One row per skill in `skills:`: what must exist when the game is handed over, and where the evidence will be. Fill the Must column from each skill's level table now; leave Status `todo`. This file is what the completion audit (section 6) checks.

```markdown
# Completion checklist (level: demo)
| Skill | Must exist at the end | Evidence | Status |
|---|---|---|---|
| game-core-fun | candidates compared, bot check, a person's answer or `human: not played` | .web-game-skills/core-fun.md | todo |
| game-ui-ux | title with mute, coachmark tutorial, intro card per element, HUD >= 14px at DPR 2, pause, game-over/clear with retry, failure reasons | .web-game-skills/ui-audit.md | todo |
| game-feel | feedback + sound for every core event, mute | .web-game-skills/feel.md | todo |
| game-anti-slop | checklist passes, no banned default look on title/play shots | .web-game-skills/look-check.md | todo |
| asset-harmonize | characters, enemies, backgrounds, UI frames from the brief's art line; manifest; asset-check ok | assets/manifest.json | todo |
| web-game-playtest | real-input play from a fresh save, screenshots read, DPR 2 | playtest/ | todo |
| korean-ui-copy | particles via josa(), voice rules | src/i18n/ko.js | todo |
| process-cleanup | no process left running | .web-game-skills/cleanup.txt (cleanup.sh output) | todo |
```

Status is `todo`, `done` or `n/a: <reason>`. Evidence is one or more paths relative to the project root, separated by commas.

## 3. What each level and budget turns on

| Skill | prototype | demo | polished | commercial |
|---|---|---|---|---|
| game-core-fun | new game: 2 candidates | new game: 3 candidates + first-3-minutes stop | same | + outside players |
| game-anti-slop | Look + Understanding core items | full checklist, 1 critic pass | full checklist, critic loop to >= 8 | + accessibility items |
| web-game-playtest | 5 min, 3-5 shots | 15 min | 30 min, DPR 1 and 2 | 30 min + every mode/platform |
| asset-harmonize | one family, manifest | + compare sheet; characters, enemies, backgrounds and UI from the line | + recolor, asset-check, notices | same |
| game-balance-sim | off | if there is an economy | yes | yes, with sweeps |
| game-ui-ux | readable HUD, restart | required screens + tutorial + intro cards, 1 audit | + settings, tooltips, DPR 1 and 2 | + keyboard nav, colour-blind safe |
| game-feel | off | every core event + sound + mute, `feel.md` | + settings, reduced motion, frame review | + low-end test, second reviewer |
| korean-ui-copy | if Korean | if Korean | yes | yes |
| save-migration | off | off | if save exists | yes, with fixtures |
| game-performance | off | quick fps check | budget + low-end check | + quality settings |
| p2p-multiplayer | if online | if online | if online | if online |
| web-game-deploy | off | if deploy target set | yes | yes |
| game-store-kit | off | off | thumbnail | full store set |
| process-cleanup | on | on | on | on |

| Budget | Critic rounds | Parallel sub-agents | Playtest screenshots | Evals |
|---|---|---|---|---|
| light | 0 | none | on sheets, <= 8 images opened | no |
| normal | 1 | <= 2 | <= 20 | no |
| generous | until all >= 8 (cap 5) | allowed | as needed | yes |
| custom | as stated | as stated | as stated | as stated |

Relative cost per skill and what drives it:

| Skill | Cost | Driver |
|---|---|---|
| game-anti-slop | low / high with critics | critic rounds, sub-agents, screenshots read |
| game-core-fun | medium | plain-shape prototypes, one bot adapter; saves cost when a weak idea is dropped early |
| game-ui-ux | medium | tutorial and end screens to build, audit screenshots |
| web-game-playtest | medium | play length, screenshots opened and inspected |
| asset-harmonize | low | sheets inspected |
| game-balance-sim | low | sim runs are local; reading tables is cheap |
| game-store-kit | medium | capture pages, image review |
| korean-ui-copy, save-migration, web-game-deploy, process-cleanup | low | mostly scripts |
| game-feel, game-performance, p2p-multiplayer | medium | iterations with playtests |

Skills not in `skills:` stay off unless the user asks for them later. At demo level and above, `game-ui-ux`, `game-feel`, `game-anti-slop` and `asset-harmonize` are always in `skills:`; the user may remove one only by saying so, and the brief records that as a note.

## 4. Taste rules: `.web-game-skills/rules.md`

When the user gives feedback that should hold for the rest of the project ("no pink", "tutorial must block input", "buttons end in 하기"), append one line immediately:

```markdown
- 2026-12-21: No emoji in UI; use pack icons. (User: "emoji look AI-made")
```

Every skill reads `rules.md` before its own defaults; rules there override the kit. Keep each rule one line with date and reason.

`game-core-fun` runs before `asset-harmonize`, art and content. It includes a stop where a person plays; do not skip past it when a person is available.

## 5. Changing scope

If the user later raises or lowers the level or budget, update `brief.md` (keep the old line as a comment with the date) and re-check which skills turn on. If `art_line` changes, run `asset-check.mjs` from `asset-harmonize` again.

## 6. Completion audit (before reporting done)

This step is mandatory. A skill named in the brief has not been applied until its checklist row has evidence. Earlier runs listed skills in the brief and then never opened them.

1. For every row in `checklist.md`, **open that skill's `SKILL.md` now and read it**, even if you think you know it; it may never have been read in this session. Compare what it requires at the brief's level with what the game has.
2. Produce the evidence each row names: `game-ui-ux` writes `ui-audit.md`, `game-feel` writes `feel.md`, `game-anti-slop` writes `look-check.md`, `asset-harmonize` runs `asset-check.mjs`, `web-game-playtest` leaves screenshots. Evidence files must point at real screenshots or frames.
3. Fix whatever is missing, re-capture, and set the row to `done` (or `n/a: <reason>` for a skill that truly does not apply; the four core skills cannot be n/a at demo level and above).
4. After the last code change, play the title-to-end steps once more with `cdp-play.mjs --measure` and the `mute`, `pause` and `retry` checks (`web-game-playtest`, "Measure"). It writes `.web-game-skills/measure.json`.
5. Run the audit script and repeat until it passes:

```bash
node <skill-dir>/scripts/audit.mjs --root .
```

It exits 1 and lists every problem: a skill in the brief without a row, a core skill missing at demo level or above, a row that is not `done`, evidence paths that do not exist, an `art_pick:` that does not say who chose the art (demo and above), and image paths inside evidence files that do not exist. At demo level and above it also fails when the measurements are missing, failed, or older than the game's code.

If something truly cannot be measured or does not apply, name it with a reason in the brief: `measure_skip: mute (the person asked for no sound)`. The audit prints it as a note; repeat it in the report. Never use it for a check that fails.

6. In the final report, paste the audit's last line and list the rows. If you stop before it passes (budget reached), say which rows are still open; do not call the game done.

The script checks what can be measured and that the other evidence exists, not that the game is good. Look at the screenshots yourself.

## Verify the script

```bash
node --test <skill-dir>/tests/*.test.mjs
```
