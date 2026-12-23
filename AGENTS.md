# Agent guide: web-game-skills

This repository is a set of Agent Skills (`skills/<name>/SKILL.md`) for building browser games. Any coding agent can use them: read a skill's `SKILL.md` when its situation comes up, then load its `references/` and run its `scripts/` only as needed.

## Start here

1. **`game-scope`** before building or extending a game. It asks for the level (prototype / demo / polished / commercial), the token budget, which skills to use and the art line (code / open / gen), and writes `.web-game-skills/brief.md`.
2. Every skill reads `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first. `rules.md` holds the user's taste rules; they override the kit's defaults. When the user gives feedback that should last, append it there as one dated line.
3. Use only the skills listed in `brief.md` unless the user asks for more. At demo level and above the list always includes `game-ui-ux`, `game-feel`, `game-anti-slop` and `asset-harmonize`, also in non-interactive runs. For a new game it also includes `game-core-fun`, which comes before art and stops for a person to play.
4. `game-scope` also writes `.web-game-skills/checklist.md` (one row per chosen skill, with evidence paths). Before you report a game as done, run the completion audit in `game-scope`: open each chosen skill's `SKILL.md`, produce its evidence, fix what is missing, and run `node skills/game-scope/scripts/audit.mjs` until it passes.

## Which skill when

| Situation | Skill |
|---|---|
| New game, new big feature, no brief yet, scope or budget changes; before reporting a game as done | `game-scope` |
| New game or new combat/puzzle/growth system, before art; "boring", "samey", weapons that differ only in numbers | `game-core-fun` |
| Designing or reviewing look, UI, onboarding, progression, combat; "looks AI-made", "not fun"; neon shapes on a dark grid | `game-anti-slop` |
| HUD, title/pause/game-over screens, tutorial, onboarding, tooltips, text size; "unfriendly", "what is this?" | `game-ui-ux` |
| Need sprites, tiles, UI frames, icons, sounds; adding a new asset pack; checking asset licences before shipping | `asset-harmonize` |
| Economy, upgrades, unlock pacing, "is it balanced", "where do players get stuck" | `game-balance-sim` |
| Korean UI text, inserting names or numbers before particles | `korean-ui-copy` |
| Feedback and sound for every core event, shake, hitstop, easing, sound timing, timing-input pacing | `game-feel` |
| Save format changes, old saves, localStorage keys | `save-migration` |
| Frame drops, slow start-up, high-DPI cost, low-end devices | `game-performance` |
| Online play between browsers, join codes, host leaving | `p2p-multiplayer` |
| Before handing a build to a person; "did you really test it?"; frozen or black headless game | `web-game-playtest` |
| Single-HTML build, GitHub Pages, itch.io, asset hosting caches | `web-game-deploy` |
| Thumbnail, capsule, icon, screenshots, GIF for a store or post | `game-store-kit` |
| Starting dev servers or headless browsers; cleaning up before you finish | `process-cleanup` |

## Rules for every agent

- Start long-running processes with `bash skills/process-cleanup/scripts/track.sh -- <command>` and run `bash skills/process-cleanup/scripts/cleanup.sh` before you finish. Never kill processes by name.
- Never call `localStorage.clear()` on a shared origin; remove only your game's prefixed keys after a backup.
- Do not say a game was tested unless you played it with real inputs and looked at the screenshots. Otherwise write "Not actually playtested" first.
- Run scripts through their interpreter (`node`, `bash`, `python3`); paths in skills are relative to the skill folder.

## Working on this repository

- Tests: `bash tools/run-tests.sh`. Skill format: `node tools/validate-skills.mjs`. Links: `node tools/check-links.mjs`. Privacy: `bash tools/privacy-check.sh`.
- Keep `SKILL.md` frontmatter to `name` and `description`; the description says when to use the skill and starts with "Use when".
- Write skill bodies in tool-neutral terms; put agent-specific notes in a short per-agent line.
