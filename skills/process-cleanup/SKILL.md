---
name: process-cleanup
description: Use when starting dev servers, preview servers, headless Chrome or other long-running background processes during an agent session, when a machine becomes slow after agent work, or when asked to stop "the servers you started" without touching anything else.
---

# Process Cleanup

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

Agents start dev servers and headless browsers in the background and forget them. A few orphaned software-rendered Chrome instances can hold 100-250% CPU for hours. Killing by name (`pkill chrome`, `pkill node`) is worse: it takes down the user's own browser and servers.

`scripts/proctrack.sh` records exactly which processes the agent started and stops only those.

## Use it directly (any agent)

```bash
bash <skill-dir>/scripts/track.sh -- npx vite --port 5391 --strictPort   # start + record; prints pid and log file
bash <skill-dir>/scripts/proctrack.sh list                               # recorded processes, running or gone
bash <skill-dir>/scripts/cleanup.sh --dry-run                            # what would be stopped
bash <skill-dir>/scripts/cleanup.sh                                      # stop this session's processes
bash <skill-dir>/scripts/cleanup.sh --dead-agents                        # stop leftovers whose agent has exited
```

Start background work through `track.sh` instead of `cmd &`. Before ending a session, run `cleanup.sh` and report what was stopped. At the start of a session, `cleanup.sh --dead-agents` removes leftovers from crashed sessions.

## Guarantees

- Only PIDs in the state file (`~/.local/state/proctrack/records.tsv`, or `$XDG_STATE_HOME/proctrack/` when set; override with `PROCTRACK_DIR`) are signalled, together with their own child processes.
- Each record stores the process start time; a PID reused by another program is skipped.
- Automatic detection records a process only if it (a) matches `PROCTRACK_PATTERN` (dev servers, `--remote-debugging-port`, and similar), (b) appeared during the agent's shell command, and (c) descends from the agent process or was detached to PID 1. Processes the user starts in their own terminal are not recorded.
- `--dry-run` never signals.

## Automatic mode with hooks

`proctrack.sh hook <start|pre|post|end>` reads the agent's hook JSON on stdin (`session_id`, `sessionId` or `conversation_id`): `pre` snapshots matching processes before a shell command, `post` records the new ones, `end` stops the session's records, `start` cleans up after dead agents.

| Agent | Config file | Template |
|---|---|---|
| Claude Code | installed with the plugin (`hooks/hooks.json`) | - |
| Codex CLI | `~/.codex/hooks.json` or `.codex/hooks.json` | [adapters/codex-hooks.json](adapters/codex-hooks.json) |
| Gemini CLI | `hooks` in `.gemini/settings.json` | [adapters/gemini-settings.json](adapters/gemini-settings.json) |
| Cursor | `.cursor/hooks.json` | [adapters/cursor-hooks.json](adapters/cursor-hooks.json) |
| GitHub Copilot | `.github/hooks/proctrack.json` | [adapters/copilot-hooks.json](adapters/copilot-hooks.json) |

Replace `<SKILLS>` in a template with the absolute path of the folder that contains the skill folders (for example `/path/to/project/.agents/skills`, or `<clone>/skills`). Hook formats change; compare with the agent's current hook docs before relying on them. Some agents do not wait for session-end hooks, so the `start` hook (cleanup after dead agents) is the safety net. For agents without hooks, add this to `AGENTS.md` or the agent's instruction file:

```markdown
Start long-running processes with `bash <SKILLS>/process-cleanup/scripts/track.sh -- <command>`.
Before finishing, run `bash <SKILLS>/process-cleanup/scripts/cleanup.sh` and report what it stopped.
```

## Verify

`bash <skill-dir>/tests/test-proctrack.sh` launches real dummy servers and checks that the agent's processes are stopped while a pre-existing process, an unrelated process and a forged record survive.

Requirements: bash, ps and a standard macOS or Linux userland. Windows: use WSL.
