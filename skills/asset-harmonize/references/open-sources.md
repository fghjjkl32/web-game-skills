# Open asset families

A starting list, not a guarantee. "Checked" means the licence wording below was read on the publisher's page on 2026-12-21. Some hosts block automated fetches (HTTP 403), so another agent may fail to recheck them; the licence file in the downloaded archive is then the source to trust. Licences can change between releases: before shipping, open the licence file inside the exact archive you downloaded and record that licence in the manifest. Where the page and the bundled file disagree, the stricter one wins until you ask the author.

Pick one family that covers the cast, props and tiles, then fill gaps from families with the same outline, pixel density and saturation (compare with `asset_sheet.py`).

## 2D sprites, tiles and UI

| Family | Publisher wording | SPDX | Checked | Style fit |
|---|---|---|---|---|
| Kenney 2D packs (Tiny Dungeon, Toon Characters, Pixel Platformer, 1-Bit, Input Prompts, UI Pack - Adventure, Kenney Fonts...) | support page: "all game assets on the asset pages are public domain licensed (CC0)", attribution "not required"; each asset page shows "CC0 License" | `CC0-1.0` | yes, and the `License.txt` inside the Tiny Dungeon 1.0 archive says CC0 too ([support](https://kenney.nl/support), [Tiny Dungeon](https://kenney.nl/assets/tiny-dungeon), [Toon Characters](https://kenney.nl/assets/toon-characters-1), [Input Prompts](https://kenney.nl/assets/input-prompts), [UI Pack - Adventure](https://kenney.nl/assets/ui-pack-adventure), [Kenney Fonts](https://kenney.nl/assets/kenney-fonts)) | Clean, low-detail; many packs share a look, so a whole game can stay in one family. UI packs give 9-slice frames and buttons instead of CSS boxes. Input Prompts cover keyboard and gamepad glyphs for tutorials. |
| Pixel Adventure 1 and 2 (Pixel Frog) | "released under a Creative Commons Zero (CC0) license ... even for commercial purposes. Attribution is not required." | `CC0-1.0` | yes ([1](https://pixelfrog-assets.itch.io/pixel-adventure-1), [2](https://pixelfrog-assets.itch.io/pixel-adventure-2)) | Bright, chunky 32px platformer heroes, enemies, terrain and pickups with full animation sets. Pack 2 is enemies at the same scale. |
| Kings and Pigs (Pixel Frog) | same CC0 wording as above | `CC0-1.0` | yes ([page](https://pixelfrog-assets.itch.io/kings-and-pigs)) | Castle interiors: animated king and pig enemies, doors, boxes, cannons, tiles. Good for compact room-by-room platformers. |
| Ninja Adventure (Pixel-boy) | "released under the Creative Commons Zero (CC0) license ... even commercial ones. Attribution is not required" | `CC0-1.0` | yes ([page](https://pixel-boy.itch.io/ninja-adventure-asset-pack)) | Top-down 16px RPG: characters in four directions, monsters, tilesets, items, UI, music and sounds in one consistent set. |
| game-icons.net | "provided under the terms of the Creative Commons 3.0 BY license ... as long as you credit the original author" | `CC-BY-3.0` | yes ([about](https://game-icons.net/about.html)) | Thousands of monochrome SVG silhouettes in one style. Recolor with CSS masks; put them inside pack frames. Credit each icon's author (shown on its page). |
| Liberated Pixel Cup (LPC) characters on OpenGameArt | mixed per file (CC-BY-SA and GPL variants are common) | per file | no | Layered top-down characters for dress-up. Share-alike: your changed sprites must keep the same licence, and credits are per layer. Read each file's credits before use. |

## 3D models, textures and skies

| Family | Publisher wording | SPDX | Checked | Style fit |
|---|---|---|---|---|
| Quaternius packs (Ultimate Animated Character Pack, Ultimate Nature...) | pack page: "License CC0", "free to use in personal and commercial projects" | `CC0-1.0` | yes ([characters](https://quaternius.com/packs/ultimatedanimatedcharacter.html), [nature](https://quaternius.com/packs/ultimatenature.html)) | Low-poly, flat-shaded, rigged and animated. Convert FBX/Blend to GLB; check foot contact and loop seams in your camera. |
| Kenney 3D packs | same CC0 support-page wording as 2D | `CC0-1.0` | yes (support page) | Simple low-poly kits (city, castle, food, vehicles) that snap together on a grid. |
| Poly Haven (HDRIs, textures, models) | "All assets (HDRIs, textures and 3D models) ... are all licensed as CC0"; this covers the assets, not the site's logo, renders or text | `CC0-1.0` | yes ([license](https://polyhaven.com/license)) | Realistic PBR. Fits grounded 3D; clashes with flat low-poly unless you simplify. Download small resolutions for the web. |

## Sound and music

| Family | Publisher wording | SPDX | Checked | Style fit |
|---|---|---|---|---|
| Kenney audio packs (Impact Sounds, Interface Sounds, RPG Audio...) | asset page: "CC0 License" | `CC0-1.0` | yes ([Impact Sounds](https://kenney.nl/assets/impact-sounds)) | Short clean UI clicks, hits, footsteps. Neutral enough for most styles. |
| 512 Sound Effects (8-bit style), OpenGameArt | "License(s): CC0" | `CC0-1.0` | yes ([page](https://opengameart.org/content/512-sound-effects-8-bit-style)) | Large retro chiptune set; pick a few related cues so hits, pickups and alerts stay distinct. |
| Footsteps (six recordings), OpenGameArt | "License(s): CC0" | `CC0-1.0` | yes ([page](https://opengameart.org/content/footsteps-0)) | Recorded footfalls for grounded games; alternate variants per step. |
| Other OpenGameArt audio | per submission | per file | no | Filter by CC0, then read the licence line on each submission: collections mix licences. |

## Fonts

| Family | Publisher wording | SPDX | Checked | Style fit |
|---|---|---|---|---|
| Google Fonts families | repository README: "Most of the fonts in the collection use the SIL Open Font License, v1.1. Some fonts use the Apache 2 license. The Ubuntu fonts use the Ubuntu Font License v1.0." | `OFL-1.1` / `Apache-2.0` / `Ubuntu-font-1.0` per family | yes ([google/fonts](https://github.com/google/fonts)) | Read the licence file in each family folder. Self-host the files; keep `OFL.txt` next to them. For Korean UI pick a family with Hangul coverage. |
| Atkinson Hyperlegible | repository licence: OFL-1.1 | `OFL-1.1` | yes ([repo](https://github.com/googlefonts/atkinson-hyperlegible)) | Very distinct letters and numerals for small HUD text and dials. |
| Kenney Fonts | "CC0 License" | `CC0-1.0` | yes ([page](https://kenney.nl/assets/kenney-fonts)) | Pixel and rounded display fonts that match Kenney packs. Latin only. |

## Before shipping

- Licence file in the archive matches what you record. Keep it next to the assets (`License.txt`, `OFL.txt`).
- Store pages, collection tags and "free" labels are not licences. Paid tiers can carry different terms from the free release.
- CC-BY: credit author, title, source link, licence link and your changes (`asset-check.mjs --notices` writes them).
- Share-alike (CC-BY-SA): changed files keep the same licence; decide before you recolor.
- NC, ND or no licence: do not ship.
