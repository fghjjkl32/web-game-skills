# Ledger

Project log so interrupted work can resume. Requirements and decisions are the source of truth for v0.1.0.

## Requirements (fixed)
- 13 skills in v0.1.0 (15 from 0.2.0, adding game-ui-ux and game-core-fun): game-scope, web-game-playtest, game-anti-slop, asset-harmonize, game-balance-sim, korean-ui-copy, game-store-kit, game-feel, save-migration, game-performance, p2p-multiplayer, web-game-deploy, process-cleanup (skill + hook).
- Agent-agnostic: open Agent Skills format (`skills/<name>/SKILL.md`, frontmatter `name` + `description` only). No agent-specific tool names in skill bodies; per-agent notes only where a capability differs.
- Scripts: plain Node (22+, zero deps), POSIX shell, or Python 3 (Pillow where noted). Runnable from any terminal.
- Claude Code plugin manifests in `.claude-plugin/` are one install path; READMEs document the others.
- Repo name `web-game-skills`. Remote: `fghjjkl32/web-game-skills`, made PUBLIC on 2026-12-22 at the owner's request. Plugin names must not start with `claude-`.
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
- `evals/selftest.mjs` failed once inside run-tests during review fixes (output not captured); 5 standalone runs and 3 full run-tests runs afterwards passed. Cause found 2026-12-24: other agents' debugging Chrome, see CHANGELOG.
- Eval runs (Claude Code, haiku/sonnet): see evals/README.md. Small N; not a quality benchmark.

## Open after v0.1.0
- Blind A/B quality experiment (separate task).
- Timber Camp: hit marks over a tree are not explained in game; input-prompt icons have no dark outline unlike the other packs; no sound; the "priciest" sim strategy stalls 9 runs after the gate (target 8 or fewer).
- `gen` adapters tested with fake responses only, not against the real paid APIs.
- Codex CLI and Gemini CLI eval commands are taken from their docs and source; not run yet.

## 0.2.0 (unreleased, 2026-12-22)
Reason: logs of the first A/B run (puzzle, action, growth; non-interactive, jam/demo level). Kit runs listed `game-feel` in `brief.md` but only the action run read it; only the growth run used pack art; the action run's neon-on-dark-grid look matched the run without the kit; `game-feel` demo row allowed almost no juice; no UI/UX skill.
- [x] New skill `game-ui-ux` (14 skills now): screens, HUD, readability, intro cards, coachmark tutorial, failure reasons, goals; numbered audit -> `.web-game-skills/ui-audit.md`.
- [x] `game-feel`: demo = every core event + sound + mute; `.web-game-skills/feel.md` with frame evidence; default-look warning.
- [x] `game-anti-slop`: banned default looks, art must come from the chosen line, look check -> `.web-game-skills/look-check.md`.
- [x] `game-scope`: `checklist.md`, mandatory completion audit, `scripts/audit.mjs` + tests; core four skills always on at demo+ (also non-interactive).
- [x] Eval `game-ui-ux/demo-screens`; `game-scope/new-game-defaults` check tightened (not re-run with an agent).
- [x] `process-cleanup` safety fix after parallel agents on one machine stopped each other's dev servers: agent-derived default session, agent start time in every record (7th column, old 6-column rows kept and never selected by `--dead-agents`), default cleanup limited to the calling agent, command check before a stop, agent CLIs/shells/ancestors never recorded, pattern matched on leading words only, orphans only inside the project folder, state-file lock, `free-port` and port guidance. Tests cover two agents, prompt text with `npm run dev`, an orphan outside the project, old rows and a changed command; the new tests fail against the 0.1.0 script.
- [ ] Re-run the A/B comparison with 0.2.0 (separate task).
- [x] Light budget guide, contact sheets, fx-bake, tune panel, palette field (2026-12-24). Light runs: round 1 did not find `kenney_fetch.sh` (puzzle fell back to code-drawn art), round 2 used it but skipped `fx-bake.mjs`, round 3 (action only) used both after the exact commands were written into the guide. Lesson: a pointer to `--help` is skipped; a command to copy is run.
- Compared with five popular game skills by reading their READMEs (Claude-Code-Game-Studios, awesome-gamedev-agent-skills, pixelfx, godogen, sprite-gen); only pixelfx was run.
- [x] Art choice asked with pictures, split by group, recorded and audited (2026-12-24). Checked with one real three-turn conversation (Claude Code, light, dungeon game): it showed three packs, asked again for the pack after "use defaults", and recorded a split answer correctly. The first try wrote the page into the skill's folder and left out "draw it yourself"; the script now refuses its own folder and prints the chat lines. The build after a split answer, the normal budget and other agents were not run.
- [x] Completion audit measures by itself (2026-12-26). One new light build (action, Claude Code, 1.88 USD, 33 turns) used it without help: the mute check failed three times, the agent then found and fixed a click-to-dash that made no sound, and passed. Not measured: text in images or WebGL, contrast, focus-loss pause, 3D games (none tried).
- [ ] A person compares light and normal runs. [ ] Codex and Gemini runs.
