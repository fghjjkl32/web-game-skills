---
name: game-store-kit
description: Use when making a thumbnail, cover, capsule, icon, screenshot set, GIF or short clip for a browser game's store page, portal, community post or README, or when a thumbnail "looks childish", "has too much text" or "doesn't look like the game".
---

# Game Store Kit

Store images decide whether anyone clicks. Agent-made thumbnails tend to add slogans, badges and question-style taglines, reuse one sticker template for every game, and draw new art that does not match the game.

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`).

## Rules for thumbnails and capsules

- **Text = the title, plus an official subtitle if the game has one.** No taglines, feature lists, "NEW", "4 players", questions, ratings or calls to action. Show genre, player count and features with the picture (two characters facing off for a versus game, a moving car for a racer).
- **Use the game's own art**: import the game's drawing code or sprites into a capture page. Do not redraw the hero.
- **Match the game's mood**: a cute game can use bold rounded lettering; a dark game gets calm lighting and serif or metallic lettering. Do not reuse one frame style across games.
- **Readable small**: shrink to card size (about 300px wide) and check that the title and the main character are still recognizable.

Platform rules (checked 2026-12; re-check before submitting):

| Platform | Sizes | Text rule | Source |
|---|---|---|---|
| Steam | header 920x430, small 462x174, main 1232x706, vertical 748x896, library 600x900, hero 3840x1240, screenshots >= 1920x1080 | Capsules: game name and official subtitle only | partner.steamgames.com/doc/store/assets |
| Poki | square, >= 628x628, full bleed | No text at all; show the main character | developers.poki.com/guide/game-thumbnail |
| Google Play | icon 512x512, feature graphic 1024x500, screenshots 320-3840 px, long side <= 2.3x short | No "best", "#1", "new", "sale", "play now" | support.google.com/googleplay/android-developer/answer/9866151 |
| itch.io | cover 630x500 recommended | No official rule; large readable title | upload form text |

## Capture from the real game

1. Add a capture page (e.g. `tools/thumb.html`) that imports the game's asset loader and draw functions and paints one composed scene onto a canvas at 1920x1080. Await `document.fonts.load()` for the title font before drawing, then set `window.__done = true`.
2. Screenshot it with the `web-game-playtest` driver at the exact size:

```bash
node <web-game-playtest-dir>/scripts/cdp-play.mjs --url http://127.0.0.1:5391/tools/thumb.html \
  --size 1920x1080 --steps '[{"until":"window.__done"},{"shot":"cover.png"}]' --out store/
```

3. Cut every store size from one large capture, keeping the subject in frame:

```bash
python3 <skill-dir>/scripts/fit.py store/cover.png --out store/sizes --focus 0.5,0.45
```

It warns when a size needs upscaling: capture larger instead of shipping blurry art.

## Clips (GIF, animated WebP, MP4)

Record frames from real play with the driver's `record` step, then encode:

```json
[{"until": "document.querySelector('canvas')"}, {"click": {"text": "Start"}}, {"record": "clip", "count": 90, "every": 2}]
```

```bash
bash <skill-dir>/scripts/clip.sh store clip store/promo 30 640   # promo.gif promo.webp promo.mp4
```

The GIF uses a generated palette (no banding). If the local ffmpeg lacks libwebp, WebP is written with Pillow. Some community sites strip `<video>`; use GIF or animated WebP there.

## Hosting pitfalls

- Raw file hosts (e.g. raw.githubusercontent.com) cache responses, including 404s, for minutes. When you replace an image, **upload it under a new file name** or link a commit-pinned URL instead of overwriting.
- Sites pick a thumbnail by their own priority (an explicit thumbnail field, then the Open Graph image of a linked page, then the first image). Verify the final thumbnail in the site's own preview.

Requirements: ffmpeg, Python 3 + Pillow, Node 22+ and Chrome for capture.
