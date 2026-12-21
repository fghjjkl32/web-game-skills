# Save pitfalls in detail

## Shared origins

- `localStorage` is per origin (scheme + host + port). Every game on `localhost:5173`, every project page on one `user.github.io`, and every game a host serves from one shared iframe domain read and write the same store. Check the origin of the frame the game runs in (devtools, `location.origin` inside the frame) before choosing key names.
- A "reset" button that calls `localStorage.clear()` or loops over `Object.keys(localStorage)` without a prefix check deletes other games' progress. Use `store.wipe()`.
- Dev and production builds on the same origin share keys. Use a different prefix in dev (`mygame-dev:save`) if dev builds write formats that production cannot read.

## Old builds and caches

- A browser, service worker or CDN can serve yesterday's JS for hours. That build reads today's save, does not understand it, and writes its own shape over it. The `newer` status exists for this; keep it, and show "reload to update".
- With a service worker, update the worker before the page writes a save in the new format, or the old page in another tab keeps writing the old format.

## Multiple tabs

Two tabs of the same game each hold state in memory and save over each other. Options, cheapest first:

1. Listen for the `storage` event; when `mygame:save` changes in another tab, show "the game is open in another tab" and stop saving.
2. A `BroadcastChannel('mygame')` ping at startup; the newer tab takes over and the older one stops saving.

## Storage limits and loss

- `localStorage` holds strings only, usually around 5 MB per origin, and writes are synchronous: large saves stall the frame. Keep saves small (ids and counts, not rendered data) or move big data (replays, screenshots, levels) to IndexedDB.
- Browsers may evict storage for sites the user has not visited recently, and private windows drop it on close. `navigator.storage.persist()` can ask for persistent storage; it is a request, not a guarantee.
- Storage in a cross-site iframe can be partitioned or blocked depending on browser settings. Test the save on the real host, not only on localhost.
- `setItem` can throw (quota, disabled storage). `store.save()` returns `{ok:false}`; show a "progress could not be saved" notice instead of failing silently.

## IndexedDB

The same rules apply: an envelope with a version, ordered migrations, a copy of the old record before overwriting, and no `deleteDatabase` of a shared name. IndexedDB's own `onupgradeneeded` version is for object store schemas, not your data shape; keep a data `version` inside the record as well.

## Export and import

For long games, offer "export save" (download the raw envelope string as a `.json` file) and "import save" (run it through the same `load()` path by writing it to the key first, after backing up the current one). This turns support requests into a file the player can send, and gives you real fixtures.

## Fixtures

- Capture fixtures from a real browser session of the released build, including a "late game" save with every system used; hand-written fixtures miss the fields nobody remembers.
- Remove anything personal from fixtures (player names typed by people, ids from servers) before committing.
- A test per fixture: `load()` returns `migrated`, `validate` passes, and a few known numbers survive (coins, level, unlocked count).
