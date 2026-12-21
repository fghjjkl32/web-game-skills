# Ledger

Project log so interrupted work can resume. Requirements and decisions are the source of truth for v0.1.0.

## Requirements (fixed)
- 13 skills: game-scope, web-game-playtest, game-anti-slop, asset-harmonize, game-balance-sim, korean-ui-copy, game-store-kit, game-feel, save-migration, game-performance, p2p-multiplayer, web-game-deploy, process-cleanup (skill + hook).
- Agent-agnostic: open Agent Skills format (`skills/<name>/SKILL.md`, frontmatter `name` + `description` only). No agent-specific tool names in skill bodies; per-agent notes only where a capability differs.
- Scripts: plain Node (22+, zero deps), POSIX shell, or Python 3 (Pillow where noted). Runnable from any terminal.
- Claude Code plugin manifests in `.claude-plugin/` are one install path; READMEs document the others.
- Repo name `web-game-skills`. Remote: PRIVATE `fghjjkl32/web-game-skills` (never public). Plugin names must not start with `claude-`.
- READMEs in ko (primary), en, ja, zh-CN, es with a language switcher. Each covers why (symptom -> skill), what (role, trigger, outputs per skill), how (progressive loading, flow from game-scope, playtest driver, process tracking, art lines), agents and install, prompts, example game, layout, requirements, limitations, roadmap, acknowledgements, license. Written natively per language; Korean follows plain, complete-sentence style. No claims beyond the code.
- Root AGENTS.md tells any agent which skill to use when.
- No private data (company, product or people names, emails, home paths, private URLs, ids). Personal terms live in a file outside the repo (`PRIVACY_TERMS_FILE`).

## Decisions
- `game-scope` asks level, budget, skills and art line once and writes `.web-game-skills/brief.md`; `.web-game-skills/rules.md` holds dated taste rules that override kit defaults.
- Art lines `code` / `open` / `gen` (idea from HKUDS/Game-Anything, MIT): `asset-lines.mjs` detects availability, `assets/manifest.json` records source, licence and sha256, `asset-check.mjs` rejects NC/ND/unknown licences and writes `THIRD_PARTY_NOTICES.md` for attribution licences. `gen` uses one frozen spec + one approved anchor; paid calls need `--yes`.
- README honesty: no claim that games get better or more fun; only prevention of the listed failure modes, backed by tests and evals. Limitations section required. Roadmap: blind A/B quality test (with vs without the kit, puzzle/action/progression), run separately after v1.
- Evals compare with/without skills through agent CLIs; CI runs only `evals/selftest.mjs`, never an agent.
- Recolor script uses Python Pillow. Hook/skill name `process-cleanup`.

## Status (2026-12-21)
- [x] 13 skills with scripts and tests; AGENTS.md, CHANGELOG, CONTRIBUTING (ko/en)
- [x] asset lines + manifest + asset-check; game-scope art-line question
- [x] example game Timber Camp with CREDITS.md and assets/manifest.json (asset-check ok); README images in docs/images
- [x] tools/ checks, CI workflow, issue templates
- [x] evals with runner; first Claude Code results in evals/README.md
- [x] READMEs x5
- [x] independent review pass and fixes
- [x] private remote created (https://github.com/fghjjkl32/web-game-skills, PRIVATE), main pushed, tag v0.1.0 pushed; GitHub Actions CI passed on the release commit

## Verification log
- Checks: `bash tools/run-tests.sh`, `node tools/validate-skills.mjs`, `node tools/check-links.mjs`, `PRIVACY_TERMS_FILE=<outside repo> bash tools/privacy-check.sh` all pass at the release commit.
- Timber Camp playtest with real input (`--raf`, ko, DPR 2): title to cabin, 0 console errors, screenshots reviewed; server stopped with `cleanup.sh`, no headless Chrome left.
- `evals/selftest.mjs` failed once inside run-tests during review fixes (output not captured); 5 standalone runs and 3 full run-tests runs afterwards passed. Watch for a flaky case.
- Eval runs (Claude Code, haiku/sonnet): see evals/README.md. Small N; not a quality benchmark.

## Open after v0.1.0
- Blind A/B quality experiment (separate task).
- Timber Camp: hit marks over a tree are not explained in game; input-prompt icons have no dark outline unlike the other packs; no sound; the "priciest" sim strategy stalls 9 runs after the gate (target 8 or fewer).
- `gen` adapters tested with fake responses only, not against the real paid APIs.
- Codex CLI and Gemini CLI eval commands are taken from their docs and source; not run yet.
