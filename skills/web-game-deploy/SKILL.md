---
name: web-game-deploy
description: Use when a browser game must be published or shared outside the dev server - as one self-contained HTML file, on GitHub Pages, as an itch.io HTML5 zip, on a static or artifact host, or through a raw-file CDN - and when a deployed build shows a blank page, unstyled or wrong-colored text, broken Korean/Japanese characters, missing images or sounds, 404s under a sub-path, old code after an update, or debug query presets that stop working.
---

# Web Game Deploy

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

A game that runs on `localhost` fails on hosts in predictable ways: the host wraps the page and drops the doctype and charset, a sub-path breaks absolute URLs, a file type is rejected, the CDN serves yesterday's build, or a Content Security Policy blocks `fetch` of a `data:` URI. Check each target against the list below before calling it deployed.

## By level

| Level | Apply |
|---|---|
| prototype | Off (local only), unless the brief names a deploy target. |
| demo | The one target in `brief.md`; open the deployed URL once and play the first minute. |
| polished | Target + fresh-profile check + cache-busting plan + a second browser (Safari or Firefox). |
| commercial | All targets in the brief, a release checklist, and a rollback (previous build kept). |

## Single HTML file: `scripts/inline-build.mjs`

For hosts that take one HTML file (artifact or paste hosts, email, a single itch.io HTML upload).

```bash
npx vite build                                             # one JS chunk, see config below
node <skill-dir>/scripts/inline-build.mjs dist game.html --embed
```

It inlines the module script and stylesheets, embeds referenced images/audio/fonts/json/glb as base64 `data:` URIs with `--embed`, and fails with a reason on: more than one JS chunk, a classic (non-module) entry, `</script` in the JS or `</style` in the CSS, and referenced file types it cannot embed (e.g. `.wasm`). Unreferenced files (robots.txt, public files nobody imports) are listed as left out.

Vite config for one chunk:

```js
// vite.config.js
export default {
  base: './',
  build: {
    assetsInlineLimit: 100_000_000,            // optional: let Vite inline assets itself
    cssCodeSplit: false,
    modulePreload: { polyfill: false },
    rolldownOptions: { output: { codeSplitting: false } },        // Vite 8 (Rolldown)
    // rollupOptions: { output: { inlineDynamicImports: true } }, // Vite 7 and older
  },
};
```

Pitfalls the script does not fix:

- **Hosts that wrap your page** (insert it into their own document, or render it in a frame without your `<head>`) lose the doctype and `<meta charset>`: text renders in quirks mode, non-ASCII text turns into mojibake, and the host's stylesheet decides `body` color and font (dark text on your dark background). Set `background`, `color` and `font-family` explicitly on `html, body` and on your root element, not only via inherited defaults.
- **Preview the single file locally through a wrapper** that has `<!doctype html><meta charset="utf-8">`, or serve it over `http://` (`npx serve`, `python3 -m http.server`). Opening a fragment with `file://` shows a different result from the host.
- **`fetch('data:...')` can be blocked by the host's CSP** (`connect-src`). Decode embedded data instead: `Uint8Array.from(atob(b64), c => c.charCodeAt(0))` for binaries, `JSON.parse(atob(b64))` for JSON, then `decodeAudioData`/`GLTFLoader.parse` on the buffer. `img.src = dataUri` is usually allowed (`img-src`), `fetch` often is not.
- **Hosts that reject some file types** in multi-file uploads (`.glb`, `.wasm`, `.bin`, fonts): ship them inside a JS or JSON file as base64 and decode as above. Size grows by a third; check the host's size cap.
- **CSS `url()` built in JS** (`el.style.background = 'url(assets/x.png)'`) resolves against the host page's URL, not your script. Build absolute URLs: `` `url(${new URL('assets/x.png', location.href)})` `` or import the asset so the bundler rewrites it.
- **Query-string presets** (`?level=5`, `?debug`) can be dropped by hosts that load the game in a frame with their own URL. Read them from `location.search` and also from `location.hash`, and provide an in-game debug toggle for anything a tester needs.

## GitHub Pages

- A project site lives at `https://<user>.github.io/<repo>/`: set `base: '/<repo>/'` (or `'./'`) or every `/assets/...` URL 404s. A user site (`<user>.github.io` repo) uses `base: '/'`.
- All project sites of one user share one origin, so they share `localStorage` (see `save-migration`: prefix keys).
- Pages serves with a short cache lifetime and its CDN can still show the old build for minutes. Vite's hashed file names fix the JS/CSS; `index.html` itself can lag. Check with a fresh profile or `?v=<commit>` before reporting a bug as fixed.
- SPA routes 404 on reload: use hash routes, or copy `index.html` to `404.html` in the deploy step.
- Deploy from Actions (`actions/upload-pages-artifact` + `actions/deploy-pages`) or a `gh-pages` branch; a `.nojekyll` file is needed on branch deploys when file names start with `_`.

## itch.io HTML5

From the itch.io docs (https://itch.io/docs/creators/html5, checked 2026-12-21): a ZIP must contain an `index.html` entry point; at most 1,000 files after extraction; file name including path at most 240 characters; all extracted content at most 500MB; any single file at most 200MB; file names are case sensitive (UTF-8). Use relative paths. Re-check the page before relying on these numbers.

- Zip the *contents* of `dist/` so `index.html` is at the zip root: `cd dist && zip -r ../game.zip .` (zipping the folder puts it one level down).
- Case sensitivity catches games developed on macOS/Windows: `Hero.png` imported as `hero.png` works locally and 404s on the host. Search the build for mismatches before upload.
- The game runs in an iframe on another domain: set the embed size to the game's design resolution, enable the fullscreen button, and test keyboard focus (click to focus the frame; arrow keys and Space must not scroll the page: `preventDefault` on game keys).

## Raw-file URLs and CDNs

Raw GitHub URLs and jsDelivr-style CDNs cache by URL for minutes to days. Never reuse a file name for changed content: use hashed names, a version folder (`/v12/`), or commit-pinned URLs (`.../<commit-sha>/game.js`) and update the reference. Purging a CDN cache is not a deploy plan.

## Verify a deploy

1. Open the deployed URL in a fresh profile (playtest driver: `node <playtest-skill-dir>/scripts/cdp-play.mjs --url <deployed-url> ...`), not the dev server.
2. Console: no 404s, no CSP errors, no mixed content (`http://` assets on an `https://` page).
3. Screenshot the title screen and the first minute of play; open the images: fonts, colors and non-ASCII text correct, sounds play after the first input.
4. Reload: the save is still there and other keys on the origin are untouched.
5. Report the URL, the commit or build hash it serves, and what was checked.

More: [references/hosts.md](references/hosts.md) (headers, MIME types, audio formats, size budgets, release checklist).

## Verify the script

```bash
node --test <skill-dir>/tests/*.test.mjs
```

Covers inlining with `$&`/`$'` in minified code, embedding with sub-path bases and `new URL(..., import.meta.url)`, name collisions, `</script`, `</style`, code-split builds, unknown types, classic scripts, missing doctype/charset and CLI exit codes.
