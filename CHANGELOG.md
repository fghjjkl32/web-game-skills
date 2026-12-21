# Changelog

All notable changes are listed here. Versions follow [Semantic Versioning](https://semver.org/).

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
