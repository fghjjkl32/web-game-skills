---
name: game-scope
description: Use when starting a new browser game, a big new feature, or the first task in a game repository that has no .web-game-skills/brief.md, and before any other skill in this kit; also when the user says "just make a game", changes the target quality or budget, or gives taste feedback that should be remembered.
---

# Game Scope

How far to take a game decides everything else: a two-hour prototype does not need a critic loop or store art, and a public release does. Ask once, write it down, and let every other skill follow it.

## 1. Ask (one screen, defaults marked)

Ask in the user's language. Present all questions together; accept "use defaults" (e.g. "기본값으로 진행") as one answer. If the agent cannot ask interactively, take the defaults, say so, and record them.

```
1. Level        ① prototype (core fun only, hours) ② jam/demo (one complete round, 1-2 days) [default]
                ③ polished free release ④ commercial quality
2. Budget       ① light (minimal checks, no critics, no parallel agents) ② normal [default]
                ③ generous (critic rounds, parallel work) ④ custom (e.g. cap per task)
3. Session      play length per session: 5 min / 15 min [default] / 30+ min
4. Platform     PC keyboard+mouse [default] / mobile touch / both
5. Players      single [default] / local multi / online (P2P)
6. Art line     only lines available here (see below): open packs [default] / generated images / drawn in code
                + style: pixel / flat vector / low-poly 3D / other
7. Language(s)  UI languages, first one is the source [default: the user's language]
8. Save         none / local save [default] / cloud
9. Deploy       local only / single HTML / GitHub Pages [default] / itch.io / other
10. Skills      pre-checked by level (table below); add or remove any
```

Before asking, run `node <asset-harmonize-dir>/scripts/asset-lines.mjs --json` (add `--host-image-tool` if your host can generate images) and offer only the lines in `lines`. Default: `open` when available, else `gen`, else `code`. Characters, props and tiles drawn in code look crude, so recommend `code` as the main line only for geometric or procedural styles; the user may still pick it. Details: `asset-harmonize`.

Agents cannot measure tokens exactly. Translate the budget into limits the agent can count (rounds, screenshots, sub-agents). Where the agent shows usage (Claude Code `/cost`, Codex `/status`, Gemini CLI `/stats`), report it at milestones; when close to the budget, stop and ask before continuing.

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
languages: [ko, en]
save: local
deploy: github-pages
skills: [game-anti-slop, asset-harmonize, web-game-playtest, korean-ui-copy, process-cleanup]
notes: defaults taken without asking (non-interactive run)   # only if true
```

Create `.web-game-skills/rules.md` if missing (see section 4). Commit both files with the game.

## 3. What each level and budget turns on

| Skill | prototype | demo | polished | commercial |
|---|---|---|---|---|
| game-anti-slop | Look + Understanding core items | full checklist, 1 critic pass | full checklist, critic loop to >= 8 | + accessibility items |
| web-game-playtest | 5 min, 3-5 shots | 15 min | 30 min, DPR 1 and 2 | 30 min + every mode/platform |
| asset-harmonize | one family, manifest | + compare sheet | + recolor, asset-check, notices | same |
| game-balance-sim | off | if there is an economy | yes | yes, with sweeps |
| game-feel | off | hit feedback only | full | full |
| korean-ui-copy | if Korean | if Korean | yes | yes |
| save-migration | off | off | if save exists | yes, with fixtures |
| game-performance | off | quick fps check | budget + low-end check | + quality settings |
| p2p-multiplayer | if online | if online | if online | if online |
| web-game-deploy | off | if deploy target set | yes | yes |
| game-store-kit | off | off | thumbnail | full store set |
| process-cleanup | on | on | on | on |

| Budget | Critic rounds | Parallel sub-agents | Playtest screenshots | Evals |
|---|---|---|---|---|
| light | 0 | none | <= 5 | no |
| normal | 1 | <= 2 | <= 20 | no |
| generous | until all >= 8 (cap 5) | allowed | as needed | yes |
| custom | as stated | as stated | as stated | as stated |

Relative cost per skill and what drives it:

| Skill | Cost | Driver |
|---|---|---|
| game-anti-slop | low / high with critics | critic rounds, sub-agents, screenshots read |
| web-game-playtest | medium | play length, screenshots opened and inspected |
| asset-harmonize | low | sheets inspected |
| game-balance-sim | low | sim runs are local; reading tables is cheap |
| game-store-kit | medium | capture pages, image review |
| korean-ui-copy, save-migration, web-game-deploy, process-cleanup | low | mostly scripts |
| game-feel, game-performance, p2p-multiplayer | medium | iterations with playtests |

Skills not in `skills:` stay off unless the user asks for them later.

## 4. Taste rules: `.web-game-skills/rules.md`

When the user gives feedback that should hold for the rest of the project ("no pink", "tutorial must block input", "buttons end in 하기"), append one line immediately:

```markdown
- 2026-12-21: No emoji in UI; use pack icons. (User: "emoji look AI-made")
```

Every skill reads `rules.md` before its own defaults; rules there override the kit. Keep each rule one line with date and reason.

## 5. Changing scope

If the user later raises or lowers the level or budget, update `brief.md` (keep the old line as a comment with the date) and re-check which skills turn on. If `art_line` changes, run `asset-check.mjs` from `asset-harmonize` again.
