---
name: asset-harmonize
description: Use when a browser game needs sprites, tiles, UI frames, icons or sound effects, when someone is about to draw game art with canvas shapes, SVG or emoji, when a new asset pack is being added next to existing art, or when assets "don't match", "look pasted in" or "look cheap".
---

# Asset Harmonize

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

Self-drawn shapes and emoji look like placeholders, and two good packs side by side can still clash (one has thick black outlines, the other none). This skill finds free game-ready packs, checks that they match before they go in, recolors them to the game, and records licenses.

## 1. Find packs (CC0 first)

| Source | License | Notes |
|---|---|---|
| kenney.nl | CC0 | Largest consistent set: platformer, UI, input prompts, 1-bit, particles, sounds |
| opengameart.org | mixed | Filter by CC0; check every file's license, not the collection's |
| itch.io (search "CC0 assets") | per pack | Read the pack page; "free" is not a license |
| game-icons.net | CC BY 3.0 | One consistent icon style; needs attribution |

Prefer one family per game. Before adding a second family, run step 3.

## 2. Download

```bash
bash <skill-dir>/scripts/kenney_fetch.sh tiny-dungeon assets-src/   # unzips to assets-src/tiny-dungeon/
```

Kenney pages carry no direct zip link: the script reads `data-download-id` from the page and asks `/download-link/<id>` with a `Referer` header (without it the API answers forbidden).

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

Each group is a row at native scale on the game's background, bottoms aligned. Printed per sprite: saturation, brightness, `edge` (share of the silhouette that is dark: above ~0.5 means an outline) and height. Open the sheet and check:

- **Outline**: all packs outlined, or none.
- **Saturation/brightness**: within ~0.1 of each other, or recolor.
- **Scale**: a character and a door should make sense together at the scale you will draw them; pixel density should match (do not mix 16px and 64px art at the same on-screen size).

If outline style differs, do not use the pack. Recoloring fixes color, not line work.

## 4. Recolor to the game palette

```bash
python3 <skill-dir>/scripts/recolor.py --palette "#1d2b3a,#3e6b5a,#8fbf7a,#f2e8c9" --keep-dark 0.12 \
  assets-src/new-pack/PNG/ --out src/assets/recolored/
```

`ramp` (default) maps brightness onto the palette so shading survives; `nearest` snaps to palette colors for pixel art; `--mix 0.5` tints instead of replacing; `--keep-dark` preserves outlines. Originals are never overwritten. Re-run the comparison sheet afterwards.

For monochrome icons, a CSS `mask-image` + `background-color` recolors at runtime without new files. If the page is hosted under a different base path, build mask URLs from JS as absolute URLs (`new URL('assets/x.png', location.href).href`); relative `url()` in a CSS variable resolves against the stylesheet's folder.

## 5. Record licenses

Add every pack to `CREDITS.md` as you add it, and copy the pack's license file next to the assets:

```markdown
| Pack | Author | License | Source | Used for |
|---|---|---|---|---|
| Tiny Dungeon | Kenney | CC0 1.0 | https://kenney.nl/assets/tiny-dungeon | tiles, hero |
```

CC0 needs no credit, but recording it lets anyone verify the license later. CC BY needs visible credit in the game.

Requirements: Python 3.9+ with Pillow (`python3 -m pip install pillow`), curl, unzip.
