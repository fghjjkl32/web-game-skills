# Timber Camp

A small browser game for trying the skills in this kit. Chop trees, carry the logs to camp, upgrade your axe and backpack at the workbench, then build a gate and a cabin. A first run takes about 3 to 5 minutes.

![Timber Camp](../../docs/images/timber-camp-thumb-920x430.png)

Plain HTML, ES modules and a canvas. No build step, no dependencies. English and Korean.

## Run

```bash
cd examples/timber-camp
python3 -m http.server 5417 --bind 127.0.0.1
# open http://127.0.0.1:5417/            (?lang=ko for Korean, ?dev exposes window.__game)
```

Use a port no other game uses: games on the same origin share `localStorage`. The save key is `timber-camp:save`.

## Controls

| Input | Action |
|---|---|
| WASD or arrow keys | walk |
| Space (hold) next to a tree, or click a tree | chop |
| Walk onto the log pile | drop the logs in your backpack |
| E next to it, or click it | open the workbench, build the gate or the cabin |
| Esc | close a window |

The tutorial (pause, dim, center card, spotlight, only the needed input) can be skipped and replayed with the Tutorial button.

## Files

| Path | What |
|---|---|
| `src/economy.js` | all costs, rewards and goals; pure, imported by the game and by `sim.mjs` |
| `src/main.js` | loop, input, drawing, HUD |
| `src/world.js` | map layout and collision |
| `src/tutorial.js` | coachmark steps |
| `src/i18n.js` | English and Korean strings |
| `sim.mjs` | time-to-goal table |
| `playtest/steps.json` | real-input playthrough for the driver |
| `tools/thumb.html` | capture page for the thumbnail and icon |
| `assets/manifest.json` | provenance of every asset file, checked by `asset-check.mjs` |

## Skills to try against it

Run from the repository root. Start the server first (step 1).

1. Server through `process-cleanup`, so it can be stopped later:
   ```bash
   (cd examples/timber-camp && bash ../../skills/process-cleanup/scripts/track.sh -- python3 -m http.server 5417 --bind 127.0.0.1)
   ```
2. `web-game-playtest`: play from a fresh save to the gate and the cabin, then open the screenshots.
   ```bash
   node skills/web-game-playtest/scripts/cdp-play.mjs --url "http://127.0.0.1:5417/?dev&lang=en" \
     --steps examples/timber-camp/playtest/steps.json --out playtest-out --raf
   ```
   Add `--dpr 2` to check sharpness, `?lang=ko` for Korean. The last steps grant logs through `?dev` to skip the grind; the log labels say so.
3. `game-balance-sim`: `node examples/timber-camp/sim.mjs`. Change a cost in `src/economy.js` and run it again.
4. `asset-harmonize`: compare the packs used.
   ```bash
   python3 skills/asset-harmonize/scripts/asset_sheet.py --out sheet.png --bg "#84c669" --scale 3 \
     town=examples/timber-camp/assets/tiny-town/ dungeon=examples/timber-camp/assets/tiny-dungeon/
   ```
   Every shipped file is recorded in `assets/manifest.json` (source, licence, sha256). Check it:
   ```bash
   node skills/asset-harmonize/scripts/asset-check.mjs --root examples/timber-camp
   ```
5. `game-store-kit`: capture the cover and cut store sizes.
   ```bash
   node skills/web-game-playtest/scripts/cdp-play.mjs --url "http://127.0.0.1:5417/tools/thumb.html?mode=cover" \
     --size 1920x1080 --steps '[{"until":"window.__done"},{"shot":"cover.png"}]' --out store
   python3 skills/game-store-kit/scripts/fit.py store/cover.png --out store/sizes --focus 0.45,0.4
   ```
   `?mode=notext` gives a text-free scene for square portal thumbnails, `?mode=icon` (512x512) the icon.
6. `korean-ui-copy`: review `src/i18n.js`; placeholders such as `{item}을(를)` go through `format()`.
7. `game-anti-slop`: run the checklist and the critic loop on the playtest screenshots.
8. Stop the server: `bash skills/process-cleanup/scripts/cleanup.sh`.

Art: Kenney, CC0. See [CREDITS.md](CREDITS.md).
