---
name: save-migration
description: Use when a browser game stores progress in localStorage or IndexedDB, when the save format changes (renamed fields, new systems, removed currencies), before shipping an update to people who already have saves, when players report lost or reset progress after an update, when a "delete save" or "reset" button is added, or when several games or builds run on the same origin (localhost ports, one static host).
---

# Save Migration

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

A save bug costs more than any other bug: the player loses hours and does not come back. Most losses come from four things: an update that reads an old save as garbage and writes a fresh one over it, `localStorage.clear()` wiping other games on the same origin, an old cached build overwriting a newer save, and a tutorial flag buried in the main save so that resetting the tutorial resets progress.

## By level

| Level | Apply |
|---|---|
| prototype | Off. Prefix the key with the game id and never call `localStorage.clear()`. |
| demo | Off unless people keep saves between builds; then use the store with version 1. |
| polished | Store with versioning, backup and notice; a fixture per released version. |
| commercial | All of the above plus export/import of a save file and a test per migration. |

## The store: `scripts/save.mjs`

Copy `scripts/save.mjs` into the game (zero dependencies, ESM).

```js
import { createSaveStore } from './save.mjs';
const store = createSaveStore({
  key: 'mygame:save',            // game id prefix, always
  version: 3,
  migrations: {                  // migrations[n]: version n data -> version n+1 data
    0: raw => ({ coins: raw.gold ?? 0, level: raw.lvl ?? 1 }),  // 0 = old save without an envelope
    1: d => ({ ...d, inventory: [] }),
    2: ({ tutorialDone, ...rest }) => rest,
  },
  validate: d => typeof d.coins === 'number',
});
const r = store.load();          // status: empty | ok | migrated | corrupt | failed | newer
const state = r.data ?? newGame();
if (r.notice) showNotice(r.notice);   // visible, in the game's own UI
startGame(state);
store.confirm();                 // game is running on migrated data: drop the pre-migration backup
```

On disk: `{"v":1,"version":3,"savedAt":...,"data":{...}}`. What the store guarantees:

- Migrations run in order from the saved version to the current one, on a `structuredClone`, so a throwing step leaves nothing half-changed. A step that forgets to `return` is reported, not saved as `undefined`.
- Before the main key is overwritten, the raw old string is copied to `mygame:save.bak.v<from>` and kept until `confirm()`. A crash between load and first frame leaves the backup in place.
- Corrupt JSON, a throwing migration or a failed `validate` never overwrite the save: the raw string goes to `mygame:save.bak.<status>-<time>`, `data` is `null`, and `notice` says a copy was kept.
- A save written by a newer build (`version` above current) returns `newer` and `save()` refuses until reload. Without this, a CDN-cached old build silently downgrades the save.
- `wipe()` removes only the key and its own backups. `save()` returns `{ok:false, error}` on quota or disabled storage instead of throwing.

## Rules

1. **Prefix every key** with the game id (`mygame:save`, `mygame:settings`, `mygame:tutorial`). Never `localStorage.clear()`, never iterate and delete keys without your prefix. All games served from `localhost:5173` (or one GitHub Pages user site) share one `localStorage`.
2. **Bump `version` for every released format change**, including removals. Unreleased changes during development can stay on the same version only if no one outside the team has a save.
3. **Commit a fixture of every released version** (`tests/fixtures/v1.json` ...): copy a real save from the browser (`localStorage.getItem('mygame:save')`) before changing the format, not one written by hand afterwards. Test that each fixture loads to the current shape.
4. **Migrations are pure and frozen.** They use only their input, never current constants (`START_COINS` changes later and rewrites history). Do not edit a migration after release; add a new one.
5. **Keep tutorial, settings and progress in separate keys.** Resetting the tutorial or volume must not touch progress, and a broken settings key must not block loading the game.
6. **Failure is visible.** When `notice` is set, show it in the game (not `alert`, not only the console), and keep a "restore previous save" action in settings while a backup exists (`store.backups()`, `store.restore(key)`).
7. **Write less, at safe points.** Save on checkpoints, shop purchases and `visibilitychange` to hidden (not `beforeunload`, which mobile browsers often skip). Do not write every frame.

## Playtest the update path

Before shipping a format change, with `web-game-playtest`:

1. Load the previous build (or inject a fixture: `{"eval": "localStorage.setItem('mygame:save', <fixture string>)"}` then reload).
2. Load the new build; check status `migrated`, the numbers on screen, and that `mygame:save.bak.v<n>` exists until the game has started.
3. Inject `corrupt.txt`: the game starts fresh, shows the notice, and the backup key holds the broken string.
4. Check other keys on the origin are unchanged (`{"storage": "backup"}` before and after, diff the two files).

More: [references/pitfalls.md](references/pitfalls.md) (IndexedDB, multiple tabs, export/import, Safari limits).

## Verify

```bash
node --test <skill-dir>/tests/*.test.mjs
```

Covers migration from each fixture (legacy, v1, v2), current-version load, corrupt JSON, throwing and non-returning migrations, validate rejection, newer-build refusal, other keys left alone, restore and storage errors.
