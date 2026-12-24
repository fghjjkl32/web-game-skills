---
name: asset-harmonize
description: Use when a browser game needs sprites, tiles, UI frames, icons, fonts or sound effects, when choosing between drawing art in code, open asset packs or AI-generated images, when someone is about to draw characters with canvas shapes, SVG or emoji, when a new pack is added next to existing art, when assets "don't match", "look pasted in" or "look cheap", or before shipping to check asset licences and credits.
---

# Asset Harmonize

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

Self-drawn shapes and emoji look like placeholders, and two good packs side by side can still clash (one has thick black outlines, the other none). This skill picks where art comes from, checks that it matches before it goes in, recolors it to the game, and records where every shipped file came from.

## 1. Pick the art line

Every project ships from one declared line. Lines combine upward: `gen` may also ship `open` and `code` files; `open` may also ship `code` files.

| Line | Source | Available when |
|---|---|---|
| `code` | drawn by code: Canvas/SVG paths, Three.js geometry, shaders, procedural art from game data | always |
| `open` | open-licence packs ([references/open-sources.md](references/open-sources.md)) | a download host is reachable or packs are already in the repo, and the licence is verified |
| `gen` | AI-generated images ([references/gen-line.md](references/gen-line.md)) | the host has an image tool, or a key for a bundled adapter is set |

Whatever the line, code still draws world composition driven by game state, UI layout, motion and effects.

See what this machine can do (pass `--host-image-tool` if your host has a built-in image generator; key variables are checked for presence only):

```bash
node <skill-dir>/scripts/asset-lines.mjs            # human summary
node <skill-dir>/scripts/asset-lines.mjs --json     # {lines, code, open, gen, default, reason}
```

Choose by fit to the interaction and the art direction, not by what is quickest:

- **Characters, props and tiles: prefer `open`, or `gen` when no family fits and gen is available.** Hand-drawn canvas or SVG characters read as crude and "AI-made" to players. Do not draw them in code unless the style is geometric on purpose or the user picked `code`.
- **`code` fits** procedural or geometric styles (neon vector, blueprint, low-poly from primitives, abstract puzzles), effects, particles, UI frames built from the world's materials, and anything whose shape follows live state.
- **`gen` fits** an original look no pack covers, key art, and a cast that must share one precise style. It costs money per image and needs an approved anchor.

### Show candidates and let the person choose

When a person can answer, do not pick the pack for them. Find two or three families that fit the game, put them on one page with pictures, and wait for a number:

```bash
node <skill-dir>/scripts/asset-candidates.mjs --search dungeon        # Kenney slugs for one plain word
node <skill-dir>/scripts/asset-candidates.mjs "tiny-dungeon|top-down, cast and tiles in one family" \
  "scribble-dungeons|hand-drawn look" https://pixelfrog-assets.itch.io/pixel-adventure-1 --lang ko --open
```

- A candidate is a Kenney slug, any pack page URL or a local image (a generated draft). Write the `|why` in the person's language. `--open` opens the page on their screen (run the script from the game's folder, or pass `--root`); if they are on another machine, show them the images or the source links instead.
- Offer only packs whose licence you can ship and that cover the cast the game needs, and make the candidates differ in look, not three of the same style.
- In the chat, paste the lines the script prints: the numbered packs, the other answers (search again, draw it in code) and the note that the choice can be split. Leave none out; add which one you recommend. Drawing in code is the person's choice to make, so it has to be visible to them.
- After the answer write `art_pick: user: <pack>` in the brief. When nobody can answer: `art_pick: default: <pack>`.
- One preview image per pack is for choosing only; it stays in `.web-game-skills/candidates/`, which git ignores. Do not bulk-download previews.

**Different answers per group.** If the person wants, say, packs for characters and code for the background, prefix candidates with the group (`characters=tiny-dungeon ui=ui-pack-adventure`; groups: `characters`, `background`, `ui`, `effects`, `sound`), write `art_groups: characters=open, background=code` in the brief with `art_line` set to the highest line used, and pass `--group` to `asset-add.mjs`. `asset-check.mjs` then fails when a group ships something else than what was chosen. Do not press for it: most games look better from one family.

Record the choice in `.web-game-skills/brief.md` (`art_line:` and `art_style:`, written by `game-scope`) and one line of reasons per asset group in the manifest's `reason` field.

## 2. Find and download (open line)

Start from [references/open-sources.md](references/open-sources.md). Prefer one family per game. Before adding a second family, run step 3. Pass on NC, ND and unknown licences, and "free" with no licence.

```bash
bash <skill-dir>/scripts/kenney_fetch.sh tiny-dungeon assets-src/   # unzips to assets-src/tiny-dungeon/, prints zip sha256
```

Kenney pages carry no direct zip link: the script reads `data-download-id` from the page and asks `/download-link/<id>` with a `Referer` header (without it the API answers forbidden).

Pin downloads: record the source page and the zip's sha256 (printed by the script, or `shasum -a 256 file.zip`) in the manifest entry's `changes` or an `assets-src/SOURCES.md`, and keep the downloaded pack in the repo (`assets-src/`) as the offline copy. Hosts change files and pages disappear; the build must not depend on them.

Pitfalls:
- **Open the PNG before choosing by name.** Names describe the surface, not the body: a "dirt" block can be grey rock inside; "sand"/"grass" blocks may be the brown earth you wanted.
- **Hi-res folders may be numbered differently** (`Sprites` vs `Sprites X2`). Build the lookup from the folder you ship.
- **Background images may be opaque** with a white band; mask or blend instead of stacking on a sky color.
- Particle "flame" sprites can look like smoke; preview before naming effects.
- Convert `.ogg` to `.mp3` with ffmpeg if Safari support matters.

## 3. Compare before adopting

```bash
python3 <skill-dir>/scripts/asset_sheet.py --out compare.png --bg "#55707a" \
  current=src/assets/player.png,src/assets/tree.png candidate=assets-src/new-pack/PNG/
```

Each group is a row at native scale on the game's background, bottoms aligned. Printed per sprite: saturation, brightness, `edge` (share of the silhouette that is dark: above ~0.5 means an outline) and height. Open the sheet and check at play scale:

- **Outline**: all sources outlined, or none.
- **Saturation/brightness**: within ~0.1 of each other, or recolor.
- **Scale**: a character and a door make sense together at the scale you will draw them; pixel density matches (do not mix 16px and 64px art at the same on-screen size).
- **Pivots**: feet on the same baseline through each animation cycle; frames do not jitter.

If outline style differs, do not use the pack. Recoloring fixes color, not line work. The same sheet works for generated images and code-baked sprites next to pack art.

## 4. Recolor to the game palette

```bash
python3 <skill-dir>/scripts/recolor.py --palette "#1d2b3a,#3e6b5a,#8fbf7a,#f2e8c9" --keep-dark 0.12 \
  assets-src/new-pack/PNG/ --out src/assets/recolored/
```

`ramp` (default) maps brightness onto the palette so shading survives; `nearest` snaps to palette colors for pixel art; `--mix 0.5` tints instead of replacing; `--keep-dark` preserves outlines. Originals are never overwritten. Re-run the comparison sheet afterwards, and describe the change in the manifest's `changes`.

For monochrome icons, a CSS `mask-image` + `background-color` recolors at runtime without new files. If the page is hosted under a different base path, build mask URLs from JS as absolute URLs (`new URL('assets/x.png', location.href).href`); relative `url()` in a CSS variable resolves against the stylesheet's folder.

**Fix the palette first.** Before the first asset goes in, choose about 8-12 colours (background, ground, player, enemy, reward, danger, text and their shades) and write them in the brief as `palette:`. Tiles, characters, UI and effects are all recoloured to it. A game that adds its colours one asset at a time ends up looking assembled.

### Pixel effects

Asset packs rarely include hits, slashes, explosions or pickups. For a pixel-art game, bake them from the pixelfx library (244 effects, MIT) in your palette instead of drawing particles by hand:

```bash
node <skill-dir>/scripts/fx-bake.mjs --list slash
node <skill-dir>/scripts/fx-bake.mjs --pick impacts/hit-spark,melee/sword-slash,spawn/poof,pickups/collect-burst \
  --palette "#3a1c28,#8a3b3b,#d9694a,#f2a65a,#ffe0a3,#fff6dd"
```

It writes sprite sheets and `fx-sheets.js` to `assets/fx/` and records them in the manifest. Load the script with a normal `<script>` tag, call `FX.load()` on the title screen, and draw with `FX.draw(ctx, 'hit-spark', x, y, secondsSinceStart, pixelScale, flip)`; it returns `false` when the effect is over.

- Use the same `pixelScale` as the sprites, and check the preview images it prints. The anchor point is the ground under the effect, so pass the feet position.
- Effects with a floor (ground slam, explosions with smoke columns) are drawn from the side. For a top-down game choose round ones: hit spark, poof, collect burst.
- Only the main colours follow `--palette`; smoke, sparks and stars keep their own.
- An effect alone looks like a sticker. Pair it with the hit pause, knockback and sound in `game-feel`.
- Not for flat vector or 3D games: pixels next to smooth shapes clash.

## 5. Record provenance: `assets/manifest.json`

Every shipped asset file has one entry. Never write `sha256` by hand; let the helper hash it:

```bash
node <skill-dir>/scripts/asset-add.mjs assets/tiles/ --line open --title "Tiny Dungeon" \
  --source https://kenney.nl/assets/tiny-dungeon --author Kenney --license CC0-1.0 \
  --reason "one pixel family for tiles and cast"
node <skill-dir>/scripts/asset-add.mjs assets/fx/spark.png --line code --changes "baked by tools/fx.mjs"
node <skill-dir>/scripts/asset-add.mjs assets/tiles/wall.png --changes "recolored to palette"   # re-hash after an edit
```

Paths are relative to `--root` (default `.`). Entry fields, licence ids and generated-image fields: [references/manifest.md](references/manifest.md).

Check before every handoff or deploy:

```bash
node <skill-dir>/scripts/asset-check.mjs [--root .] [--manifest assets/manifest.json] [--assets-dir assets] [--line open] [--notices]
```

It exits 1 and lists every problem: a shipped file with no entry, an entry whose file is gone, a sha256 mismatch, an entry above the declared line (a `gen` image in an `open` project), a group that differs from `art_groups`, a missing, unknown, NC or ND licence, and for `gen` assets a missing prompt, model or anchor link. Licence texts (`License.txt`, `OFL.txt`) may sit next to assets without entries.

Attribution licences (CC-BY-*, OFL-1.1, Apache-2.0, MIT): `--notices` writes `THIRD_PARTY_NOTICES.md` (title, file, author, source, licence link, changes). Ship it, keep each pack's original licence file next to its assets, and show credits in the game (a Credits screen). CC0 needs no credit; the entry still lets anyone verify it later.

## 6. Generated images (gen line)

Follow [references/gen-line.md](references/gen-line.md): freeze a style and camera spec, generate and approve one hero anchor, derive every other image from it, check alpha with `scripts/alpha-check.mjs`, and record provider, model and the full prompt. A host's built-in image tool works the same way; record its output with `asset-add.mjs --line gen`.

Requirements: Node 22+ (manifest, lines, gen scripts; no packages), Python 3.9+ with Pillow for `asset_sheet.py` and `recolor.py` (`python3 -m pip install pillow`), curl and unzip for `kenney_fetch.sh`.

Tests: `node --test <skill-dir>/tests/*.test.mjs`

Asset-line model inspired by HKUDS/Game-Anything (MIT).
