# Ledger

Working log so an interrupted session can resume. Newest decisions at the bottom of each section.

## Requirements (fixed)
- 7 components: web-game-playtest, game-anti-slop, asset-harmonize, game-balance-sim, korean-ui-copy, game-store-kit, process-cleanup (hook/tracker).
- Agent-agnostic: open Agent Skills format (`skills/<name>/SKILL.md`, frontmatter `name` + `description` only). No agent-specific tool names in skill bodies; per-agent notes only where a capability differs.
- Scripts: plain Node (>=18, zero deps), POSIX shell, or Python. Runnable from any terminal.
- Claude Code plugin manifests in `.claude-plugin/` are one install path; README documents others.
- Repo name: `web-game-skills` (local folder development/projects/web-game-skills). Name appears only in manifests + READMEs. Remote: PRIVATE fghjjkl32/web-game-skills (never public). Plugin names must not start with `claude-`.
- READMEs: README.md (ko, primary), README.en.md, README.ja.md, README.zh-CN.md, README.es.md, language switcher on top. Each explains Why (symptom -> what the skill does), What (per skill: role, trigger, outputs), How (progressive skill loading, flow diagram, CDP/rAF/PID mechanisms), supported agents + install, example prompts, structure, requirements, license, contributing. Korean via fluent-korean-docs rules. Natural per language, no claims beyond the code.
- Root AGENTS.md tells any agent which skill to use when.
- No private data (company/product/people names, emails, home paths, URLs of private artifacts, ids).

## Status
- [x] research (see docs/research-notes.md)
- [x] scripts: cdp-play.mjs (tested on a local game, screenshots checked), josa.js + 10 tests pass, balance.mjs + rocket-climb example runs, recolor.py/asset_sheet.py/kenney_fetch.sh tested, proctrack.sh + test ALL PASS, fit.py + clip.sh tested
- [ ] SKILL.md x7, AGENTS.md, README.md (ko), README.en.md, LICENSE, manifests
- [ ] verification: josa tests, sim example, cleanup test, cdp-play on a real local game, plugin validate
- [ ] review pass, privacy grep, commits
- [ ] rename + remote creation + push (blocked on final name)

## Decisions
- Recolor script: Python Pillow (widely installed, `pip install pillow`).
- Hook name: `process-cleanup` (was cleanup-after-claude).

## Scope additions (v1)
A. `game-scope` entry skill (done: skills/game-scope/SKILL.md) — level, budget, skills selection, brief.md; all skills read brief.md + rules.md first (done).
B. `.web-game-skills/rules.md` per-project taste rules (documented in game-scope; README to explain).
C. `examples/` small original demo game with CC0 pack + CREDITS.md; real screenshots/GIF for READMEs into docs/images/.
D. CI: script tests, SKILL.md frontmatter validation, privacy grep, markdown link check (scripts in tools/, workflow in .github/workflows/ci.yml; run locally).
E. `evals/`: prompts + assertions per key skill, runner comparing with/without skill for claude -p / codex exec / gemini -p; run Claude Code variant on 1-2 evals.
F. 5 more skills: save-migration, web-game-deploy, game-feel, p2p-multiplayer, game-performance.
G. CHANGELOG.md, CONTRIBUTING.md (ko/en), issue templates, tag v0.1.0 after all passes.
READMEs x5 languages last (after C for images), include game-scope as step 1, all 12 skills + process-cleanup.

## Plan / owners
- [x] base 7 components + game-scope + manifests (orchestrator)
- [ ] F five skills (subagent "skills5")
- [ ] C example game + images (subagent "example")
- [ ] D CI + E evals (subagent "ci-evals")
- [ ] AGENTS.md, CHANGELOG, CONTRIBUTING, issue templates (orchestrator)
- [ ] READMEs x5 (subagent "readme", after C/F)
- [ ] review (opus reviewer) + fixes, privacy grep
- [ ] remote create + push + tag v0.1.0

Note on skill TDD: baseline failures come from real recorded feedback on past agent-built games (not re-run as pressure scenarios); evals (E) provide with/without comparisons for key skills.

## README honesty constraints (user decision)
- Do not claim the kit makes games better/more fun. Claim only prevention of listed failure modes, backed by tests/evals.
- Include "한계/Limitations": no fun or design taste created; rules come from one maker's feedback (customize via rules.md); agents can skip instructions; skills cost tokens (scale via game-scope).
- Roadmap: blind A/B quality experiment (with vs without kit) after v1, done separately.

## Asset lines (user request)
- code / open / gen lines per project (brief.md `art_line`, assets/manifest.json), asset-lines.mjs detection, asset-check.mjs provenance (sha256, licence, line), THIRD_PARTY_NOTICES for CC-BY/OFL, gen adapters, curated open-sources.md. Owner: subagent "assets". README acknowledgement: inspired by HKUDS/Game-Anything (MIT).
- After example agent finishes: add assets/manifest.json to the example game and run asset-check (orchestrator).
- Experiment games (puzzle/action/growth) for blind A/B: NOT in this repo task; coordinator handles after v1.

## Finisher log (2026-12-21, after the first orchestrator stopped)
- Done: assets committed by its agent (f0421ee, 51d9846). Committed tools/ + CI (07bf848), evals (8e90f2f), issue templates (63cd4b5). Fixed: .omc/ ignored, fake key in asset-lines test tripped the token check, eval --dry-run leaked temp dirs.
- Checks at 07bf848: run-tests 106 passed, validate-skills 13 skills 0 errors, check-links 0 broken, privacy-check ok with the terms file.
- Example finished by its agent (f8e6a1d). Added assets/manifest.json (64 entries, line open), asset-check ok. Playtest re-run by finisher: ko, DPR 2, --raf, title to cabin, 0 console errors, screenshots opened; server stopped with cleanup.sh, no Chrome left.
- Eval re-run: korean-ui-copy/particles haiku with/without both PASS (recorded in evals/README.md).
- README.md (ko) and README.en.md written; ja/zh-CN/es delegated to one opus writer.
- Next: opus review of the whole repo, fixes, rerun checks, remote + push + tag v0.1.0.
