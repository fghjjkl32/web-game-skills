[한국어](README.md) | **English** | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | [Español](README.es.md)

# web-game-skills

Skills that stop coding agents from making the same mistakes every time they build a browser game. They use the open [Agent Skills](https://agentskills.io/specification) format (`skills/<name>/SKILL.md`), so the same files work in Claude Code, Codex CLI, Gemini CLI, Cursor and GitHub Copilot.

There are 15 skills; one of them, `process-cleanup`, also runs as an agent hook. Each skill pairs the rules an agent should follow with scripts that make those rules enforceable: a headless-browser play driver, an asset provenance checker, a balance simulator, a Korean particle picker and more.

![The Timber Camp example game, driven by the playtest script](docs/images/timber-camp-play.gif)

## Why

Ask an agent to "make a game" and you often get something that runs but feels off the moment a person looks at it. Every rule in this repository started as a problem someone pointed out in a real agent-built game.

| Symptom | Cause | What the kit does |
|---|---|---|
| "All tests pass", yet the Start button does nothing | Unit tests and bots read internal state. In headless tabs `requestAnimationFrame` can stall and the canvas renders black | `web-game-playtest` plays the game with real mouse and key input and takes a screenshot at every step. An agent that did not play the game must open its report with "Not actually playtested" |
| Emoji icons, rounded CSS boxes and characters drawn with canvas shapes make players say it "looks AI-made" | Agents reach for whatever is fastest to draw | The `game-anti-slop` checklist rules these out, and `asset-harmonize` finds openly licensed packs and checks that they match each other |
| Art with an unknown licence slips in, or credits go missing | A page that says "free" is mistaken for a licence | Every asset gets its source, licence and sha256 in `assets/manifest.json`; `asset-check.mjs` rejects NC, ND and unknown licences and collects CC-BY and similar notices into `THIRD_PARTY_NOTICES.md` |
| Two hours of grinding the same run before anything new unlocks | Costs set by hand are rarely checked against real play time | `game-balance-sim` computes time-to-milestone and stalls for several player types in seconds |
| Korean UI shows "삽가" or "물으로" | A particle is hard-coded after a variable | `josa.js` in `korean-ui-copy` picks the particle from the final consonant, the ㄹ rule, numbers and acronyms |
| Dev servers and headless Chrome keep burning CPU for hours after the agent is done | Background processes are forgotten, and `pkill node` takes the user's own processes with them | `process-cleanup` records only the PIDs the agent started and stops only those |
| Saves vanish after an update | An old save that fails to load is overwritten, or `localStorage.clear()` wipes other games on the same origin | `save-migration` provides a versioned store with migrations and backups |
| You wanted a quick prototype and got critic rounds and store art, plus the token bill | Nobody set the target before starting | `game-scope` asks up front for the level, budget, skills and art line and records them in `brief.md`, which every other skill reads first |
| The brief lists skills that the agent never opens before it reports "done" | Skills are chosen at the start and nothing checks at the end that they were applied | `game-scope` writes `checklist.md` with what each skill must leave behind and where the evidence is; before reporting done the agent re-reads each skill's `SKILL.md` and fills the evidence, and `audit.mjs` fails when an evidence file is missing |
| A demo with no tutorial, no pause, no game-over screen, and a score in small text in a corner | The rules get built; screen flow and guidance get skipped | `game-ui-ux` requires, even at demo level, a title screen with mute, a coachmark tutorial, an intro card for every element, a readable HUD, pause, and end screens with retry, and audits them on screenshots with a numbered list |

## The skills

| Skill | Role | When it is used | Output |
|---|---|---|---|
| `game-scope` | Asks on one screen for the level (prototype, demo, polished free release, commercial), token budget, skills to use and art line (code, open, gen); at the end, audits that every chosen skill was applied | A new game, a big feature, a change of scope or budget, taste feedback worth keeping, right before reporting a game as done | `.web-game-skills/brief.md`, `.web-game-skills/rules.md`, `.web-game-skills/checklist.md`, the `audit.mjs` result |
| `game-core-fun` | Before any art, builds two or three candidate core actions as plain shapes, uses bots to check whether mindless mashing works as well as thinking, then stops for a person to play and pick one | Starting a new game or a new combat, puzzle or growth system; "boring" feedback | Plain-shape prototypes, `bot-check.mjs` result, `.web-game-skills/core-fun.md` |
| `game-anti-slop` | Checklist for look, understanding, onboarding, progression, combat and copy, banned default looks (such as neon shapes on a dark grid), plus a multi-critic review loop | When the design is drafted and before a build goes to a person | Checklist results, `look-check.md`, 1-10 scores per area with concrete fixes |
| `game-ui-ux` | Screen flow (title, pause, game over, clear), a HUD readable in the world, text of 14px or more on a canvas sized to `devicePixelRatio`, UI from the art assets, an intro card per element, coachmark tutorial, failure reasons, goals and progress | Building or reviewing HUD, menus or tutorials; "unfriendly" feedback; before a demo or bigger goes to a person | Numbered audit in `.web-game-skills/ui-audit.md` |
| `asset-harmonize` | Picks the art line, finds and downloads open packs, compares their style, recolors to the palette, bakes pixel effects in the game's colors, records provenance | Sprites, tiles, UI, icons or sounds are needed; licence check before release | Comparison sheet PNG, recolored images, effect sprite sheets, `assets/manifest.json`, `THIRD_PARTY_NOTICES.md` |
| `game-balance-sim` | Moves economy formulas into a pure module and simulates them headlessly | Upgrades, unlocks, idle or incremental progression | Time-to-milestone table per strategy, stall list, parameters tuned to a target time |
| `korean-ui-copy` | Automatic Korean particles and UI voice rules (buttons are nouns or "~하기", descriptions are one 합니다체 sentence) | Writing or reviewing Korean UI text | Strings that go through `josa()` and `format()`, revised copy |
| `game-feel` | Hitstop, trauma-based screen shake, easing, sound timing, relaxed input pacing; from demo level, feedback and sound for every core event plus mute | Actions feel flat, or the shake is so strong it becomes unpleasant | Per-event feedback built on the `feel.mjs` helpers, sliders for a person to tune the values (`tune-panel.mjs`), `feel.md` with frame evidence |
| `save-migration` | Versioned saves, migrations, backups, prefixed keys | The save format changes, or an update ships to people who already have saves | The `save.mjs` store and a test fixture per version |
| `game-performance` | Measures frame-time percentiles and hitches, then walks through the common causes in order | Frame drops, slow start-up, high-DPI cost, low-end devices | `frame-probe.mjs` results (p50, p95, p99, hitch count), quality settings |
| `p2p-multiplayer` | Host-authoritative WebRTC, join codes, handling a host that leaves | Online play between browsers without a game server | Host and client structure, two-tab and two-machine test steps |
| `web-game-playtest` | A driver that operates headless Chrome with real input, and the rules for a playtest | Before handing a build to a person; a headless game that freezes or renders black | Screenshots, `console.log`, a playtest report in a fixed format |
| `web-game-deploy` | Single-HTML builds, GitHub Pages, itch.io, CDN cache traps | Shipping the game anywhere beyond the dev server | One HTML file from `inline-build.mjs`, a deploy checklist |
| `game-store-kit` | Rules and sizes for thumbnails, capsules, icons and screenshots; GIF, WebP and MP4 clips | Store pages, portals, community posts, README images | Images at every size (`fit.py`), clips (`clip.sh`) |
| `process-cleanup` | Records and stops only the processes the agent started; works as a skill and as a hook for each agent | Starting dev servers or headless browsers; ending a session | A record file and the list of processes it stopped |

[AGENTS.md](AGENTS.md) tells the agent which skill fits which situation.

## How it works

### Skills load only when needed

With Agent Skills, an agent reads just each skill's `name` and `description` at start-up, about 100 tokens per skill. When a task matches a description, the agent reads that `SKILL.md`; it opens the `references/` files the body points to only if it needs them, and it runs `scripts/` without reading them. Fifteen installed skills therefore cost almost nothing on work that has nothing to do with games.

```
skills/web-game-playtest/
  SKILL.md          ← read when the task matches (75 lines)
  references/       ← read only when the body points there
  scripts/          ← run, not read (cdp-play.mjs)
```

### Flow

```mermaid
flowchart TD
  A[game-scope<br/>level, budget, skills, art line] --> B[".web-game-skills/brief.md<br/>rules.md"]
  B --> N[game-core-fun<br/>compare plain prototypes, a person picks]
  N --> C[asset-harmonize<br/>check lines, pick assets, write manifest]
  N --> D[game-anti-slop · game-ui-ux<br/>review the design draft]
  C --> E[Build]
  D --> E
  E -.as needed.-> F[game-feel · game-balance-sim · korean-ui-copy<br/>save-migration · p2p-multiplayer · game-performance]
  F -.-> E
  E --> G[web-game-playtest<br/>play with real input, read the screenshots]
  G --> H[game-anti-slop<br/>pre-handoff checklist and critic loop]
  H -->|areas under 8| E
  H --> K[game-scope<br/>completion audit: checklist.md, audit.mjs]
  K --> I[web-game-deploy]
  I --> J[game-store-kit]
  P[process-cleanup<br/>records PIDs all session, cleans up at the end] -.-> G
```

The level and budget in `brief.md` set how hard each skill works. A prototype skips the critic loop and store art and keeps the playtest to five minutes and three to five screenshots. `rules.md` collects the user's taste rules ("no pink-dominated palette", "the tutorial must block other input"), one dated line each, and those rules override the kit's defaults.

With the budget set to `light`, the agent works from a single page (`skills/game-scope/references/light.md`) instead of many skills. It is available for prototypes and demos. The required screens stay; repeated checking is cut, and screenshots are viewed several to an image.

### The playtest driver

`skills/web-game-playtest/scripts/cdp-play.mjs` is a dependency-free Node script. It launches its own headless Chrome with a throwaway profile, connects to the Chrome DevTools Protocol over WebSocket and runs a JSON list of steps (`click`, `hold`, `until`, `shot` and so on) in order.

With `--measure` it measures the running game: text size, emoji, sharpness on high-DPI screens, uncaught errors, mute, pause and retry. The result goes to `.web-game-skills/measure.json`. From demo level up, `audit.mjs` fails when that result is missing, failed, or older than the last code change. It cannot measure text inside images or WebGL, how a sound feels, or whether the game is fun.

- Chrome starts with SwiftShader rendering and background throttling turned off, so the canvas does not come out black.
- Mouse input goes through CDP `Input` events. If an invisible layer covers the Start button, the click is blocked just as it would be for a player, which `element.click()` never shows.
- Keys are dispatched inside the page as `KeyboardEvent`s, because CDP key events can stall frames in headless mode.
- With `--raf`, `requestAnimationFrame` becomes a queue that `{"frames": n}` advances by exactly 1/60 s, with `performance.now()` kept in step. The same steps give the same result on a slow machine.
- Chrome is always killed on exit, including on errors and Ctrl-C. `{"storage": "backup"}` saves every `localStorage` key to a file; `{"storage": "remove"}` deletes only keys with a given prefix and is refused without one.

### Process tracking

`process-cleanup` follows one rule: stop only what the agent started.

1. Processes launched with `track.sh -- <command>`, or new dev servers and `--remote-debugging-port` processes that a hook sees appear around a shell command, are recorded. Only descendants of the agent process, or processes detached to PID 1, qualify, so anything the user starts in their own terminal is never recorded.
2. Each record stores the PID and the process start time. If the start time no longer matches at cleanup, the PID was reused by another program and is skipped.
3. When a session ends, only that session's records and their children are stopped. The next session start cleans up after agents that have already exited.

The test (`skills/process-cleanup/tests/test-proctrack.sh`) launches real dummy servers and checks that the agent's processes stop while a pre-existing process, an unrelated process and a forged record survive.

### Art lines

Each game picks one source for its art. The split follows the approach of [HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything).

| Line | Where the art comes from | Available when |
|---|---|---|
| `code` | Drawn by code, no external files (Canvas and SVG, Three.js geometry, shaders, procedural art) | Always |
| `open` | Openly licensed packs (Kenney, Pixel Frog, Quaternius, Poly Haven and others) | They can be downloaded and the licence has been checked |
| `gen` | AI-generated images | The agent has an image tool, or an API key for a bundled adapter (OpenAI, Gemini) is set |

- `asset-lines.mjs` reports which lines this machine can use: whether asset hosts are reachable, whether packs are already in the repo, whether key variables are set. Keys are checked for presence only and their values are never printed. `game-scope` offers only the lines it reports.
- `asset-candidates.mjs` builds a page that shows two or three candidate packs as pictures, and the agent waits for you to pick a number. You can also answer "search again" or "draw it yourself", or split the choice, such as fetched characters with a background drawn in code. `asset-check.mjs` fails when the files do not match a split choice. When nobody can answer, the agent picks and records that in `brief.md`.
- Lines include the ones below them: a `gen` project may also ship `open` and `code` files, and an `open` project may ship `code` files.
- `asset-add.mjs` hashes files into the manifest. `asset-check.mjs` fails on files missing from the manifest, entries whose file is gone, hash mismatches, files above the declared line, and NC, ND or unknown licences. With `--notices` it writes `THIRD_PARTY_NOTICES.md` for licences that require attribution.
- The `gen` line starts from a frozen style spec and one anchor image a person has approved. Derivatives are generated with the anchor attached as a reference, and generation is refused if the spec has changed. Provider calls cost money, so nothing is sent without `--yes`.

## Supported agents and installation

| Agent | Install | Project skills | User skills | Process-cleanup hook |
|---|---|---|---|---|
| Claude Code | Plugin marketplace (below) | `.claude/skills/` | `~/.claude/skills/` | Included in the plugin |
| Codex CLI | `npx skills add` or copy | `.agents/skills/` | `~/.agents/skills/` | [codex-hooks.json](skills/process-cleanup/adapters/codex-hooks.json) |
| Gemini CLI | `npx skills add` or copy | `.gemini/skills/`, `.agents/skills/` | `~/.gemini/skills/`, `~/.agents/skills/` | [gemini-settings.json](skills/process-cleanup/adapters/gemini-settings.json) |
| Cursor | `npx skills add` or copy | `.agents/skills/`, `.cursor/skills/` | `~/.agents/skills/`, `~/.cursor/skills/` | [cursor-hooks.json](skills/process-cleanup/adapters/cursor-hooks.json) |
| GitHub Copilot | `npx skills add` or copy | `.github/skills/`, `.agents/skills/` | `~/.copilot/skills/`, `~/.agents/skills/` | [copilot-hooks.json](skills/process-cleanup/adapters/copilot-hooks.json) |

Paths were checked against each agent's official docs on 2026-12-21 ([docs/research-notes.md](docs/research-notes.md)) and may change between versions.

**Claude Code** (installs the skills and the hook)

```
/plugin marketplace add fghjjkl32/web-game-skills
/plugin install web-game-skills@web-game-skills
```

**npx skills** ([vercel-labs/skills](https://github.com/vercel-labs/skills), Node 22.20 or later)

```bash
npx skills add fghjjkl32/web-game-skills            # into the current project
npx skills add fghjjkl32/web-game-skills -g         # for your user account
npx skills add fghjjkl32/web-game-skills -a <agent> # for one agent only
```

**Copy by hand**

```bash
git clone https://github.com/fghjjkl32/web-game-skills.git
mkdir -p .agents/skills && cp -R web-game-skills/skills/* .agents/skills/   # pick the path from the table
```

For an agent without hooks, add the [two process-cleanup lines](skills/process-cleanup/SKILL.md#automatic-mode-with-hooks) to your project's `AGENTS.md`.

## Try it

Talk to the agent as usual, or name a skill directly.

```
I want a browser game where you catch falling apples in a basket. Let's settle the scope with game-scope first.
```

```
Play the current build for real and check the screenshots. Tell me where a first-time player gets stuck.
```

```
Simulate the upgrade costs. I'd like the second area to take under 20 minutes.
```

```
Check the source and licence of every asset, and put anything that needs credit into THIRD_PARTY_NOTICES.
```

## Example game: Timber Camp

[examples/timber-camp](examples/timber-camp) is a small game built by the kit's rules. Chop trees, carry the logs to camp, upgrade your tools at the workbench, then build a gate and a cabin. No build step and no dependencies.

- The art comes from Kenney's CC0 packs (Tiny Town, Tiny Dungeon, Input Prompts Pixel). Every file is listed in `assets/manifest.json` and passes `asset-check.mjs`.
- The tutorial uses coachmarks: the game pauses, the screen dims, one card appears, then only the target is lit and only the needed action is allowed.
- All economy formulas live in `src/economy.js`, which both the game and `sim.mjs` import.
- `playtest/steps.json` plays the game in the order a new player would; the last steps add logs through `?dev` to skip the grind.

```bash
cd examples/timber-camp
bash ../../skills/process-cleanup/scripts/track.sh -- python3 -m http.server 5417 --bind 127.0.0.1   # a port no other game uses, recorded for cleanup
node ../../skills/web-game-playtest/scripts/cdp-play.mjs \
  --url "http://127.0.0.1:5417/?dev&lang=en" --steps playtest/steps.json --out playtest-out/ --raf
node sim.mjs                                    # balance table
node ../../skills/asset-harmonize/scripts/asset-check.mjs
bash ../../skills/process-cleanup/scripts/cleanup.sh   # stop only the server started above
```

| Tutorial card | Workbench |
|---|---|
| ![A tutorial card showing the key and mouse for the next action](docs/images/timber-camp-tutorial.png) | ![Upgrading the axe and backpack at the workbench](docs/images/timber-camp-upgrade.png) |

## Repository layout

```
skills/<name>/          15 skills: SKILL.md, references/, scripts/, tests/
hooks/hooks.json        process-cleanup hook for the Claude Code plugin
.claude-plugin/         Claude Code plugin and marketplace manifests
AGENTS.md               tells agents which skill to use when
examples/timber-camp/   example game
evals/                  with/without-skill eval cases and their runner
tools/                  tests, skill format check, link check, privacy check
docs/                   research notes, project log, README images
```

## Requirements

- Node 22 or later. The playtest driver uses Node's built-in WebSocket; the other Node scripts have no dependencies either.
- Chrome or Chromium, for playtests and store image capture.
- Python 3.9 or later with Pillow, for the comparison sheet, recoloring and store image sizes (`python3 -m pip install pillow`).
- ffmpeg, for GIF, WebP and MP4 clips.
- bash and `ps`, for process cleanup. Works on macOS and Linux; use WSL on Windows.

To check the repository itself:

```bash
bash tools/run-tests.sh
node tools/validate-skills.mjs
node tools/check-links.mjs
bash tools/privacy-check.sh
```

## Limitations

- **The kit does not make games more fun.** It does not supply fun or design taste. Its only claim is that it prevents the failures listed above, backed by script tests and eval cases.
- The rules come from one person's feedback on games that agents built. If your taste differs, write your own rules in `.web-game-skills/rules.md`; they take priority over the kit's defaults.
- Agents can skip instructions. Small models sometimes saw a skill listed and never opened it (see the results in [evals/README.md](evals/README.md)).
- Reading and following skills costs tokens. Lowering the level and budget in `game-scope` cuts critic rounds and screenshots.
- There are 13 eval cases, and only 4 of them have been run with Claude Code, once or twice per mode. They show whether a skill changes the agent's behaviour; they are not a quality benchmark.
- The `gen` adapters were written from the official docs and tested against fake responses, but have not been called against the real paid APIs.

## Roadmap

- **Blind A/B quality test**: build puzzle, action and progression games from the same prompts with and without the kit, and have people who do not know which is which play and compare them. The results will be published in this README whichever way they go. A first, non-blind run was used only to find gaps in the kit (the 0.2.0 changes); the blind comparison has not been done yet.
- More eval cases, and more runs per case.
- Run the eval runner for real on more agents (so far only Claude Code has been run).

## Contributing

See [CONTRIBUTING.en.md](CONTRIBUTING.en.md). Bug reports and skill requests go through the issue templates.

## Acknowledgements

Splitting art into `code`, `open` and `gen` lines was inspired by [HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything) (MIT).

Pixel effects are baked from [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) (MIT), downloaded when needed. This repository contains no pixelfx code.

## License

[MIT](LICENSE). The Kenney assets in the example game are CC0; each pack's licence file sits next to its assets.
