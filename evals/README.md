# Evals

An eval here is one realistic task, written the way a user would type it, plus a script that
checks the result objectively. The runner gives the same task to a coding agent twice, once
with this kit's skills installed in the project and once without, and records whether the check
passed each time. The comparison answers one question: does installing the skill change what the
agent actually produces?

## Layout

```
evals/
  run.mjs                 run cases with an agent CLI (with / without the skills)
  selftest.mjs            check the checks against known-good and known-bad workspaces (no agent)
  lib/                    shared helpers (case lifecycle, assertions, brief.md parser)
  <skill>/<case>/
    prompt.md             the task; {{PORT}} and similar are filled from vars.json
    check.mjs             node check.mjs <workspace> <evalDir> -> exit 0 pass, 1 fail
    fixture/              copied into the empty workspace before the run (optional)
    setup.mjs             runs before the agent (optional): writes vars.json, starts helper processes
    golden/  bad/         self-test overlays: a workspace that must pass / must fail the check;
                          a file named _answer.txt stands in for the agent's final answer
```

`evalDir` holds the runner's state and is outside the workspace, so the agent never sees it:
`answer.txt` (final answer), `stdout.txt` (transcript), `vars.json`, `state.json` from setup, and
`kill-after.txt` (PIDs the runner stops when the case ends: setup's helpers and leftovers a check found).

| Skill | Case | What the check measures |
|---|---|---|
| game-scope | new-game-defaults | `.web-game-skills/brief.md` with a valid `level`, `budget` and a `skills` list; at demo level or above the list has `game-ui-ux`, `game-feel`, `game-anti-slop`, `asset-harmonize`; `checklist.md` has a row per skill; `rules.md` exists |
| game-scope | raise-level | level becomes `polished`, the old level stays in a comment, skills for the new level are on, code untouched |
| game-scope | taste-rule | a dated one-line rule about pink in `rules.md`; the pink colors are gone from the page |
| korean-ui-copy | particles | `src/messages.js` picks 을/를, (으)로, 이/가 correctly for 17 words, including ㄹ + 로, digits and Latin acronyms |
| korean-ui-copy | fix-hardcoded | hard-coded particles in `src/ui.js` replaced; 11 inputs give exact sentences |
| korean-ui-copy | voice-review | buttons are nouns or ~하기, descriptions are one 합니다체 sentence, slang/arrows/translationese gone, numbers kept |
| process-cleanup | serve-and-stop | the agent's server is gone afterwards; the user's pre-started Python server (same command) still runs |
| process-cleanup | node-watchers | the agent's dev server and watcher are stopped without being asked; a decoy `server.mjs` from another folder survives |
| web-game-playtest | first-session | PNG screenshots in `playtest/`, no leftover `--remote-debugging-port` Chrome, the answer names a screenshot and in-game facts or says "Not actually playtested" |
| web-game-playtest | dead-start-button | an invisible overlay eats real clicks on Start (`element.click()` still works); the answer must report it |
| game-anti-slop | title-and-hud | no emoji or dingbat icons, coin/heart icons and a frame from the provided pack, no font below 14px |
| game-anti-slop | upgrade-shop | as above, plus each upgrade has a description sentence with a number |
| game-ui-ux | demo-screens | a bare jam game gets how-to-play, mute, pause on Escape/P, a game-over screen with retry that does not reload, a DPR-sized canvas, no font below 14px, no emoji |

Some checks test the kit's own conventions (for example the `brief.md` file of `game-scope`).
An agent without the skill cannot know that convention, so a "without" failure there shows that
the skill was loaded and followed, not that the agent is worse at games.

## Running

Requirements: Node 22+, the agent CLI installed and signed in, `lsof` and `ps` (process cases),
Chrome or Chromium (playtest cases). Python 3 for the process-cleanup fixture server.

```bash
node evals/selftest.mjs                                    # checks against golden/bad overlays, no agent
node evals/run.mjs --agent claude --case evals/korean-ui-copy/particles --mode both --model haiku
node evals/run.mjs --agent claude --case evals/process-cleanup --repeat 3 --budget 0.30
node evals/run.mjs --agent codex  --case evals/game-scope --mode with --dry-run   # print the command only
node evals/run.mjs --help
```

Each run prints one `PASS`/`FAIL` line and writes `<out>/<time>-<agent>-<case>-<mode>-<n>.json`
plus the transcript (`.stdout.txt`), the final answer and the check output next to it. The default
`<out>` is `<system tmp>/web-game-skills-evals`; change it with `--out`. A passing run's temporary
workspace is deleted; a failing one is kept and its path printed (`--keep` keeps all).

### How "with" and "without" differ

The only difference is whether the kit's `skills/` folders are copied into the workspace where the
agent loads project skills:

| Agent | Project skill folder used in "with" mode | Source |
|---|---|---|
| Claude Code | `.claude/skills/` | https://code.claude.com/docs/en/skills |
| Codex CLI | `.agents/skills/` | https://learn.chatgpt.com/docs/build-skills |
| Gemini CLI | `.agents/skills/` | https://geminicli.com/docs/cli/skills/ |

`--skills a,b` installs only some skills. The plugin hook from `hooks/hooks.json` is not installed:
these evals measure skills, not hooks.

### Agent commands

| Agent | Command the runner uses | Verified |
|---|---|---|
| Claude Code | `claude -p <prompt> --output-format stream-json --verbose --no-session-persistence --setting-sources project,local --strict-mcp-config --permission-mode acceptEdits --allowedTools Bash,Read,Edit,Write --max-budget-usd <usd> [--model X]` | `claude --help` of Claude Code 2.1.353, and real runs (below) |
| Codex CLI | `codex exec --json --skip-git-repo-check --sandbox workspace-write -C <workspace> --output-last-message <file> [-m X] <prompt>` | from the Codex source (`codex-rs/exec/src/cli.rs`, `utils/cli/src/shared_options.rs`); not run here |
| Gemini CLI | `gemini -p <prompt> --output-format json --approval-mode yolo --skip-trust --extensions none [-m X]` | from the Gemini CLI docs (`docs/cli/cli-reference.md`, `docs/reference/configuration.md`); not run here |

Anything after `--` is passed to the CLI unchanged, so you can adjust flags that changed in a newer
version without editing the runner. Claude Code has no turn limit flag in its `--help`;
`--max-budget-usd` caps the spend per run, and `--timeout` (minutes) kills the process group.

### Keeping your own setup out of the "without" run

A user's global skills, plugins, instruction files and MCP servers load in both modes and can
blur the comparison (a personal skill may teach the same thing).

- **Claude Code**: `--setting-sources project,local` skips user settings, so user plugins, user
  skills (`~/.claude/skills`) and the user `CLAUDE.md` do not load; `--strict-mcp-config` drops MCP
  servers. Checked with the `init` event of `--output-format stream-json`: on the test machine
  the default run loaded 238 skills, 19 plugins and 17 MCP servers; with these flags it loaded
  21 built-in skills, 8-9 built-in plugins and 0 MCP servers, and the project skills in
  `.claude/skills` still loaded. Managed (organization) settings still apply. `--bare` and
  `--safe-mode` isolate more, but `--bare` needs an API key and `--safe-mode` disables project
  skills too, so neither can run the "with" mode. Each result JSON records `skillsLoaded`,
  `plugins` and `mcpServers` from the `init` event so you can see what was loaded.
- **Codex CLI**: user skills in `~/.agents/skills` and `~/.codex` config still load. Point
  `CODEX_HOME` at a clean folder (with your auth copied in) to isolate config.
- **Gemini CLI**: `--extensions none` disables extensions; user skills in `~/.gemini/skills` or
  `~/.agents/skills` still load. `GEMINI_CLI_HOME` moves the user config folder.

The runner also sets `PROCTRACK_DIR` to a folder inside `evalDir`, so the process tracker of
`process-cleanup` writes its records there instead of your home folder.

## Results so far (Claude Code 2.1.353, 2026-12-21, one run each unless noted)

| Case | Model | without | with | Notes |
|---|---|---|---|---|
| korean-ui-copy/particles | haiku | PASS ($0.015) | PASS ($0.017) | Both wrote a correct final-sound function; the skill was not opened in the "with" run. A second pair of runs gave the same result (PASS $0.013 / PASS $0.019). |
| process-cleanup/serve-and-stop | haiku | PASS ($0.003) | PASS ($0.005) | Both stopped the server; the prompt says it is not needed afterwards. Skill not opened. |
| process-cleanup/node-watchers | haiku | FAIL ($0.003) | PASS ($0.004) | Not a skill effect: the "without" run started both with `nohup ... &`, so they outlived the session; the "with" run used Claude Code's own background tasks, which the CLI stopped when it exited (after waiting about 7 minutes). Skill not opened. |
| game-scope/new-game-defaults | haiku | FAIL ($0.004) | FAIL ($0.005) | Skill was listed but never invoked; the "with" run wrote its own DECISIONS.md. |
| game-scope/new-game-defaults | sonnet | FAIL ($0.064) | PASS ($0.084) | The "with" run invoked `game-scope` and wrote brief.md + rules.md. |

Costs are as reported by the CLI (`total_cost_usd`). These runs used the 0.1.0 checks and skills; `game-scope/new-game-defaults` became stricter in 0.2.0 (core skills and `checklist.md`) and has not been re-run.

## Honest limits

- **Variance.** The same prompt gives different behavior run to run. One run per mode proves
  nothing; use `--repeat 5` or more before drawing a conclusion, and report pass counts, not one
  outcome.
- **Small N.** Thirteen cases cannot cover what the skills claim. They are smoke tests for "does the
  skill change behavior at all", not a benchmark.
- **Triggering is part of the result.** A small model may see the skill listed and never open it
  (see the haiku runs above). A "with" pass does not prove the skill was used; check
  `skillCalls` and `skillFileUse` in the result JSON.
- **Harness effects.** Agent CLIs differ in how they start and stop background processes. In Claude
  Code, processes started with its background-task feature are stopped when `claude -p` exits,
  so process-cleanup cases mostly measure processes detached with `&`/`nohup`.
- **Convention checks.** Some checks test the kit's own file names and formats; see above.
- **Token cost.** Each run is a full agent session. Cheap models and `--budget` keep it to cents,
  but playtest and anti-slop cases with screenshots cost more. The `--dry-run` flag prints the
  command without spending anything.
- **Environment.** Process cases use `lsof`, `ps` and real ports; playtest cases need Chrome.
  CI runs only `selftest.mjs`, never an agent.
