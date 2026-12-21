# Research notes (checked 2026-12-21)

Sources for paths and formats used in the READMEs and adapters. Re-check before relying on them; these tools change fast.

## Agent Skills format
- Spec: https://agentskills.io/specification — `name` (1-64, a-z 0-9 -, must equal the folder name) and `description` (1-1024 chars) are required. Optional: license, compatibility, metadata, allowed-tools. Keep SKILL.md under 500 lines; optional `scripts/`, `references/`, `assets/`.
- Validator: `skills-ref validate <dir>` (https://github.com/agentskills/agentskills/tree/main/skills-ref).

## Where agents load skills
| Agent | Project | User | Source |
|---|---|---|---|
| Claude Code | `.claude/skills/` (or plugin) | `~/.claude/skills/` | https://code.claude.com/docs/en/skills |
| Codex CLI | `.agents/skills/` | `~/.agents/skills/` | https://learn.chatgpt.com/docs/build-skills |
| Gemini CLI | `.gemini/skills/` or `.agents/skills/` | `~/.gemini/skills/` or `~/.agents/skills/` | https://geminicli.com/docs/cli/skills/ |
| Cursor | `.agents/skills/`, `.cursor/skills/` | `~/.agents/skills/`, `~/.cursor/skills/` | https://docs.grok.com/build/agents-window/skills (cursor.com/docs redirects here) |
| GitHub Copilot | `.github/skills/`, `.agents/skills/` | `~/.copilot/skills/`, `~/.agents/skills/` | https://docs.github.com/en/copilot/concepts/agents/about-agent-skills |
- `npx skills add owner/repo` = https://github.com/vercel-labs/skills (Node >= 22.20). `-g` global, `-a <agent>` repeatable, `-s <skill>`, `--copy`. Private repos work through git credentials or `gh`.

## Hooks
- Claude Code: https://code.claude.com/docs/en/hooks — PreToolUse/PostToolUse/SessionStart/SessionEnd; stdin JSON has `session_id`. SessionEnd default timeout is short (1.5 s), so set `timeout`. Plugin hooks live in `hooks/hooks.json` with a top-level `"hooks"` key and `${CLAUDE_PLUGIN_ROOT}`.
- Codex CLI: https://learn.chatgpt.com/docs/hooks — `~/.codex/hooks.json` or `.codex/hooks.json`; events include SessionStart, PreToolUse, PostToolUse, SessionEnd; stdin has `session_id`.
- Gemini CLI: https://geminicli.com/docs/hooks/reference/ — `hooks` in `.gemini/settings.json`; BeforeTool/AfterTool (matcher `run_shell_command`), SessionStart/SessionEnd; stdin has `session_id`; timeout in ms; the CLI does not wait for SessionEnd.
- Cursor: https://docs.grok.com/build/agents-window/hooks — `.cursor/hooks.json`, `"version": 1`, beforeShellExecution/afterShellExecution/sessionStart/sessionEnd; id field is `conversation_id`.
- GitHub Copilot: https://docs.github.com/en/copilot/reference/hooks-configuration — `.github/hooks/*.json`, `"version": 1`, preToolUse/postToolUse/sessionStart/sessionEnd; id field `sessionId`.

## Store image sizes
- Steam: https://partner.steamgames.com/doc/store/assets/standard and .../libraryassets — header 920x430, small 462x174, main 1232x706, vertical 748x896, library capsule 600x900, hero 3840x1240, logo 1280 wide/720 tall, screenshots >= 1920x1080. Rules on text: https://partner.steamgames.com/doc/store/assets/rules
- Poki: https://developers.poki.com/guide/game-thumbnail — square, at least 628x628, no text, no borders.
- Google Play: https://support.google.com/googleplay/android-developer/answer/9866151 — icon 512x512 PNG, feature graphic 1024x500 (no alpha), screenshots 320-3840 px, long side <= 2.3x short side.
- itch.io cover 630x500 (from the upload form text; no official doc page found).

## Adapter formats verified (2026-12-21)
- Cursor `hooks.json`: `{"version": 1, "hooks": {"<event>": [{"command": "..."}]}}`; events `sessionStart`, `sessionEnd`, `beforeShellExecution`, `afterShellExecution`; optional `timeout` (s), `matcher`. Matches `skills/process-cleanup/adapters/cursor-hooks.json`.
- GitHub Copilot hooks: `{"version": 1, "hooks": {"<event>": [{"type": "command", "bash": "...", "timeoutSec": 30}]}}`; `command` is a cross-platform fallback; cloud agent honors only `bash`. Matches `adapters/copilot-hooks.json`.
