# Changelog

All notable changes are listed here. Versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-21

### Added
- `game-scope`: intake for level, token budget and skill selection; writes `.web-game-skills/brief.md`; per-project taste rules in `.web-game-skills/rules.md`.
- `web-game-playtest`: zero-dependency headless Chrome driver (`cdp-play.mjs`) with real mouse input, in-page key events, rAF stepping, pointer-lock stub, screenshots, frame recording and safe storage handling.
- `game-anti-slop`: checklist for look, understanding, onboarding, progression, combat and copy, plus a multi-critic review loop.
- `asset-harmonize`: Kenney pack downloader, comparison sheet with outline/saturation/scale metrics, palette recolor, license records.
- `game-balance-sim`: headless progression simulator with strategies, stall detection, bisection and sweeps, and a runnable example.
- `korean-ui-copy`: Korean particle selection (`josa.js`) with tests, and UI voice rules.
- `game-store-kit`: store image rules and sizes, crop-to-fill for every size, GIF/WebP/MP4 clips.
- `save-migration`, `web-game-deploy`, `game-feel`, `p2p-multiplayer`, `game-performance`.
- `process-cleanup`: PID tracker that stops only processes the agent started, with hook adapters for Claude Code, Codex CLI, Gemini CLI, Cursor and GitHub Copilot.
- Example game, CI checks, evals, Claude Code plugin and marketplace manifests.
