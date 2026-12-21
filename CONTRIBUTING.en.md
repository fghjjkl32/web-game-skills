# Contributing

[한국어](CONTRIBUTING.md)

## Changing or adding a skill

1. Create `skills/<name>/SKILL.md` with frontmatter containing only `name` and `description`. `name` must equal the folder name; `description` starts with "Use when" and says only when to use the skill.
2. Keep the body short and in English. Long material goes to `references/`, runnable code to `scripts/`, tests to `tests/`.
3. Do not use tool names that exist in only one agent. Write steps any agent can follow ("run this command", "open the screenshot file and look at it").
4. Scripts use Node 22+ without dependencies, bash, or Python 3 (Pillow if needed). Add tests for anything with logic.
5. Prefer rules that come from real failures over general advice agents already know.

## Before opening a pull request

```bash
bash tools/run-tests.sh
node tools/validate-skills.mjs
node tools/check-links.mjs
bash tools/privacy-check.sh
```

Never commit company names, personal names, email addresses, home-directory paths or private URLs.

## Issues

For bugs, include the steps to reproduce and the agent you used (Claude Code, Codex CLI, Gemini CLI, Cursor, GitHub Copilot, ...).
