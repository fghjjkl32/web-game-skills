# Hosts in detail

## MIME types and headers

- Module scripts must be served as JavaScript (`text/javascript`). Some simple hosts serve unknown extensions (`.mjs`, `.glb`, `.wasm`, `.ktx2`) as `application/octet-stream` or `text/plain`; a module with the wrong type is refused with a console error, `WebAssembly.instantiateStreaming` needs `application/wasm`. Fall back to `WebAssembly.instantiate(await res.arrayBuffer())`.
- `SharedArrayBuffer` (some physics/audio worklets, threaded wasm) needs cross-origin isolation headers (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`). GitHub Pages cannot set custom headers; avoid features that need them or pick a host that can.
- `file://` blocks module scripts that import other files and `fetch` of local files. Always test through an HTTP server.

## Audio formats

- Safari does not play Ogg Vorbis in every version; ship `.mp3` (or `.m4a`) as the main format, or both with a runtime check (`new Audio().canPlayType('audio/ogg; codecs="vorbis"')`). Convert: `ffmpeg -i in.ogg -codec:a libmp3lame -qscale:a 4 out.mp3`.
- Audio does not start before a user gesture. Resume the `AudioContext` on the first `pointerdown`/`keydown`, and do not count "no sound on the title screen" as a deploy bug.

## Size budgets

- Every embedded or base64 file costs +33%. A single HTML over a few MB parses slowly on phones; prefer multi-file hosting when the game has large audio or 3D models.
- Hosts cap upload size (single HTML, zip, per file). Look up the current cap for the host and print the output size (`inline-build.mjs` does).
- Compress before embedding: `.webp` for large images, mono 22-44 kHz mp3 for sound effects, Draco/Meshopt only if the loader is included.

## Frames and embeds

- Many hosts run the game in an `<iframe>` on another domain. `localStorage` there may be partitioned per top-level site or blocked by browser privacy settings; the game must still start when `localStorage` throws.
- `window.top`, `document.referrer` and `location.search` of the host page are not yours. Do not depend on them.
- Fullscreen needs `allowfullscreen` on the host's iframe; pointer lock needs a user click inside the frame.
- Keys reach the frame only after it has focus: show "click to play" and focus the canvas on click.

## Cache busting

| Target | What changes on deploy | Fix |
|---|---|---|
| Vite build | hashed JS/CSS names change, `index.html` does not | short cache on `index.html` (host default) |
| Raw GitHub URL | nothing, same URL | commit-pinned URL or new file name |
| jsDelivr-style CDN | `@latest`/branch URLs cached | pin `@<version>` or `@<commit>` |
| Service worker | old worker serves old files | versioned cache name, `skipWaiting` + reload prompt |

## Release checklist

1. Build from a clean checkout of the commit being released; record the commit hash in the game (title screen footer or `console.info`).
2. Run the game's tests and the inline-build tests if a single file is produced.
3. Deploy; open the deployed URL in a fresh profile; play the first minute; read the console.
4. Load a save from the previous release (fixture or real) and check it migrates (`save-migration`).
5. Keep the previous build available (tag, folder or release asset) so a broken deploy can be rolled back in one step.
6. Report: URL, commit, checks done, anything not checked.
