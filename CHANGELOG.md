# Changelog

All notable changes are listed here. Versions follow [Semantic Versioning](https://semver.org/).

## [0.2.0] - Unreleased

Changes come from reading the logs of the first A/B run (one puzzle, one action and one growth game, each built once with and once without the kit by a non-interactive agent asked for a jam/demo-level game). In those kit runs, `brief.md` listed `game-feel` but only the action run opened it; only the growth run used pack art (the action run drew neon shapes on a dark grid, the same look as the run without the kit; the puzzle run used no assets); the demo row of `game-feel` allowed almost no feedback; and the kit had no skill for game UI/UX. These changes target those gaps. They are not evidence that the kit makes games better; that needs a new blind comparison.

### Added
- `game-core-fun` (15th skill): compare two or three core actions as plain-shape prototypes before art, check with bots that mindless play does not do as well as thoughtful play (`scripts/bot-check.mjs`), then stop for a person to play and pick. Tried on one set of three action prototypes so far; whether it leads to better games is not yet known. The combat-decision items of `game-anti-slop` moved here.
- `game-ui-ux` (14th skill): screen flow (title with mute, pause, game-over and clear screens with retry), HUD readable in the world, text of 14px or more with a canvas sized to `devicePixelRatio`, UI from the game's art assets, intro cards for every element, coachmark tutorial, failure reasons, goals and progress, a numbered audit list in `references/audit.md` and patterns in `references/patterns.md`. Demo level requires the screens, tutorial, intro cards, readable HUD, pause, mute and end screens.
- `game-scope`: `.web-game-skills/checklist.md` (one row per chosen skill with evidence paths) and a mandatory completion audit before reporting done: read each chosen skill's `SKILL.md`, produce its evidence, fix gaps. `scripts/audit.mjs` fails when rows are not done, evidence files are missing, or image paths named inside evidence files are missing; tests in `tests/audit.test.mjs`.
- `game-anti-slop`: banned default looks (neon/glow shapes on a dark grid with thin sans-serif HUD, flat dashboard, gradient blob, placeholder geometry, terminal), the rule that characters, enemies, backgrounds and UI frames come from the chosen art line, and a look check of the title and play screenshots written to `.web-game-skills/look-check.md`.
- Eval case `game-ui-ux/demo-screens`.
- `budget: light` now has its own one-page guide (`game-scope/references/light.md`) for prototype and demo games. Measured with the prompts of the A/B run plus one line asking for a light budget, one run per cell: action 10.05 USD (normal) to 1.76-2.18 USD, puzzle 7.02 to 1.81-1.91 USD; without the kit the same prompts cost 2.05 and 1.63 USD. Tool-call rounds fell from 107-126 to 24-36 and opened images from 41-48 to 4-7. All light runs had title, tutorial, pause, loss, retry and clear screens; no person has rated them against the normal runs yet.
- `web-game-playtest`: `cdp-play.mjs --sheet` tiles screenshots and recorded frames into contact sheets, also after a failed step.
- `asset-harmonize`: `fx-bake.mjs` bakes effects from patch-gg/pixelfx (MIT, pinned commit, downloaded on demand) into sprite sheets in the game's palette and records them in the manifest; the brief has a `palette:` field fixed before the first asset; a pointer to aldegad/sprite-gen for large animated characters (not tested with this kit).
- `web-game-playtest`: `cdp-play.mjs --measure` measures the running game (text size on page and canvas, emoji, canvas sharpness at DPR 2, uncaught exceptions, and `check` steps for mute, pause and retry) and writes `.web-game-skills/measure.json`. Tested on a small game with one thing broken at a time, and run on four finished games: it found 13px key hints in a light-budget puzzle that had been handed over as 14px or more, and 11-12px HUD text in an action game built without the kit.
- `asset-harmonize`: `asset-candidates.mjs` shows two or three candidate packs as pictures on one page (Kenney slugs, any pack page with a preview image, or local drafts) and prints the lines to put in the chat, always including "search again" and "draw it yourself". `--search` lists Kenney slugs.
- The art choice can be split by group: `art_groups: characters=open, background=code` in the brief, `asset-add.mjs --group`, and `asset-check.mjs` fails when a group ships something else.
- `game-feel`: `tune-panel.mjs`, sliders behind `?tune` so a person can find feel values by playing; a rule to show reach, target and result of held or aimed actions before release.

### Changed
- `game-scope`: at demo level and above `audit.mjs` needs passing measurements newer than the game's code. `measure_skip: mute (reason)` in the brief leaves one out and is printed as a note.
- `game-scope`: picking the art is its own question, which "use defaults" does not answer. The brief records who chose in `art_pick: user: ...` or `default: ...`; at demo level and above `audit.mjs` fails without it and prints a note when nobody was asked. Briefs written before this change need the line added.
- `game-scope`: at demo level and above `game-ui-ux`, `game-feel`, `game-anti-slop` and `asset-harmonize` are always in the chosen skills, including when defaults are taken without asking.
- `game-feel`: demo level now covers every core event the game has (main action, hit dealt and taken, pickup, button, reward, jump and land) with sound and mute, recorded in `.web-game-skills/feel.md` with frame evidence; polished adds settings, reduced motion and frame review. Added a warning that effects on code-drawn vector shapes are not a substitute for art.
- Eval `game-scope/new-game-defaults` also checks the core skills and `checklist.md`.

### Fixed
- `web-game-playtest`: a screenshot as the first step failed with "Not attached to an active page" (7 of 10 runs) because steps started before the page had opened. The driver now waits for the page and retries during reloads (0 of 20).
- Evals: the `web-game-playtest` checks counted, and then stopped, any debugging Chrome that appeared during the run, including those of other agents on the same machine. They now only touch browsers started from the case's own workspace. This was also the cause of the occasional self-test failure.
- `game-core-fun`: the bot check no longer reads as a filter. In a set of eight weapons rated by one person, two `WEAK` ones scored 5 and 4 and two `OK` ones 2 and 1. It now also asks for a separate score for the controls, and to ask before building the game out of a comparison.
- `process-cleanup`: parallel agents on one machine stopped each other's dev servers. All agents that ran `track.sh` without `--session` shared the session `manual`, so one agent's `cleanup.sh` (and `--dead-agents`) also stopped the others' servers, and automatic detection could record an agent CLI process because its prompt text contained `npm run dev`. Now:
  - Without `--session` the session is `agent-<agent pid>-<start hash>`, and every record stores the agent's start time (a seventh column; six-column rows from 0.1.0 are still read).
  - `cleanup.sh` with no options stops only what the calling agent recorded (same agent pid and start time). `--dead-agents` selects a record only when its agent pid and start time are gone, and never selects old rows without an agent start time. `--all` is documented as affecting other agents.
  - Before a stop, the process start time and its executable name must still equal the recorded ones; ancestors of the caller are never stopped.
  - Automatic detection ignores agent CLIs (claude, codex, gemini, cursor-agent, copilot, aider, node running one), shells and ancestors of the caller, and matches `PROCTRACK_PATTERN` against the first words of a command line only. Orphans (parent PID 1) are recorded only when their working directory is inside the current project.
  - Writes to the shared state file take a lock, so parallel agents do not drop each other's rows.
  - New `proctrack.sh free-port` and port guidance in `SKILL.md` (random port in 5400-5999 with `--strictPort`, retry when taken), because parallel agents also collided on the same default port.
  - Tests for two agents, agent command lines with dev-server words, orphans outside the project, old rows and changed commands.

## [0.1.0] - 2026-12-21

### Added
- `game-scope`: intake for level, token budget, skill selection and art line (code/open/gen); writes `.web-game-skills/brief.md`; per-project taste rules in `.web-game-skills/rules.md`.
- `web-game-playtest`: zero-dependency headless Chrome driver (`cdp-play.mjs`) with real mouse input, in-page key events, rAF stepping, pointer-lock stub, screenshots, frame recording and safe storage handling.
- `game-anti-slop`: checklist for look, understanding, onboarding, progression, combat and copy, plus a multi-critic review loop.
- `asset-harmonize`: code/open/gen art lines with availability detection (`asset-lines.mjs`), provenance manifest with `asset-add.mjs` and `asset-check.mjs` (rejects NC/ND/unknown licences, writes `THIRD_PARTY_NOTICES.md`), OpenAI and Gemini image adapters with one-anchor generation, Kenney pack downloader, comparison sheet, palette recolor.
- `game-balance-sim`: headless progression simulator with strategies, stall detection, bisection and sweeps, and a runnable example.
- `korean-ui-copy`: Korean particle selection (`josa.js`) with tests, and UI voice rules.
- `game-store-kit`: store image rules and sizes, crop-to-fill for every size, GIF/WebP/MP4 clips.
- `save-migration`, `web-game-deploy`, `game-feel`, `p2p-multiplayer`, `game-performance`.
- `process-cleanup`: PID tracker that stops only processes the agent started, with hook adapters for Claude Code, Codex CLI, Gemini CLI, Cursor and GitHub Copilot.
- Example game (Timber Camp) with asset manifest, CI checks, evals with a with/without-skills runner, issue templates, Claude Code plugin and marketplace manifests.

[0.1.0]: https://github.com/fghjjkl32/web-game-skills/releases/tag/v0.1.0
