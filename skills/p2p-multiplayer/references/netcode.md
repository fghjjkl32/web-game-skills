# Netcode details

## Deterministic simulation checklist (lockstep only)

Lockstep needs every peer to compute exactly the same state from the same inputs. Any of these breaks it, usually minutes into a match:

- `Math.random()`: replace with a seeded generator whose seed the host sends at match start; one generator for gameplay, a separate one for cosmetic effects (particles must not consume gameplay random numbers).
- `Date.now()`, `performance.now()` or frame `dt` in gameplay: use the tick number and a fixed step (`1/30` or `1/60` s).
- Float order: `a + b + c` in a different order, `Math.sin`/`Math.pow` across engines, and physics engines with variable steps can differ in the last bits. Use integers or fixed-point (store positions in 1/1000 px) for anything that affects outcomes, or accept host-authoritative instead.
- Iteration order: `Object.keys` of objects with numeric-like keys, `Set`/`Map` built in a different order on each peer, sorting with a comparator that returns 0 for different items. Sort by id explicitly before processing.
- Input arriving on different ticks: inputs are stamped with the tick they apply to, never applied on arrival.
- Detect desync: every N ticks each peer sends a hash of the gameplay state (e.g. FNV-1a over a sorted JSON of positions and HP). On mismatch, log both states and stop the match with a message; never let it continue silently.

## Interpolation buffer

```js
const buffer = [];                       // [{ t: hostTimeMs, entities: Map(id -> {x, y}) }]
const DELAY = 100;                       // ms behind the newest snapshot
let offset = null;                       // hostTime - localTime, smoothed

function onSnapshot(s) {
  const sample = s.t - performance.now();
  offset = offset === null ? sample : offset + (sample - offset) * 0.1;
  if (buffer.length && s.t <= buffer[buffer.length - 1].t) return;   // late or duplicate
  buffer.push(s);
  while (buffer.length > 30) buffer.shift();
}

function sampleAt(id) {
  const renderT = performance.now() + offset - DELAY;
  for (let i = buffer.length - 1; i > 0; i--) {
    const a = buffer[i - 1], b = buffer[i];
    if (a.t <= renderT && renderT <= b.t) {
      const pa = a.entities.get(id), pb = b.entities.get(id);
      if (!pa || !pb) return pb || pa;
      const k = (renderT - a.t) / (b.t - a.t);
      return { x: pa.x + (pb.x - pa.x) * k, y: pa.y + (pb.y - pa.y) * k };
    }
  }
  return buffer.at(-1)?.entities.get(id);   // ran out: hold the newest (or extrapolate a little)
}
```

Interpolate angles along the shortest arc, and do not interpolate teleports (send a `teleport` flag or a jump counter).

## Snapshot sizes

At 20 Hz with 8 players and 50 entities, a JSON snapshot with full names and unrounded floats can reach 10+ KB, i.e. 200 KB/s per client from the host's upload. Cheap reductions: short keys, rounded numbers, only changed entities (diff against the last snapshot the client acknowledged), and a binary format (`Float32Array`/`DataView`) once the shape is stable. Measure: log `JSON.stringify(snapshot).length` in dev builds.

## Fake latency and loss for testing

Wrap `send` in dev builds:

```js
const LAG = Number(new URLSearchParams(location.search).get('lag') || 0);   // ms
const LOSS = Number(new URLSearchParams(location.search).get('loss') || 0); // 0..1, unreliable channel only
function send(conn, msg, { reliable = true } = {}) {
  if (!reliable && Math.random() < LOSS) return;
  const jitter = LAG * 0.2 * Math.random();
  setTimeout(() => conn.send(msg), LAG + jitter);
}
```

Play with `?lag=150` and `?lag=300&loss=0.05`: remote players should move smoothly, the own player should respond instantly, and corrections should not visibly snap more than occasionally. Note that jitter can reorder messages; that is realistic for the unreliable channel and the receiving side must drop old snapshots.

## Lobby flow

1. Title -> "Host" or "Join" (code field, upper-cased; the code alphabet has no `I`, `L`, `O`, `0` or `1`, so nothing can be misread).
2. Host shows the code large, a copy button and a share link (`?join=CODE`); the player list updates live; the host starts the match.
3. Join shows "connecting..." with a 10 s timeout and specific errors: no room, room full, game already started, version mismatch, network blocked.
4. In match: a small connection indicator per player (ping or "away").
5. After the match: back to the lobby with the same room, not to the title.

## Security notes

- A peer can send anything. Validate type, size and range of every field; drop and count bad messages; kick after a threshold.
- WebRTC exposes IP addresses to peers (and through TURN, the relay's). Mention it if strangers can join; friend-code games usually accept it.
- Do not put secrets (API keys, admin flags) in messages or in the client build.
