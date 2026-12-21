---
name: p2p-multiplayer
description: Use when a browser game needs online play without a game server - WebRTC data channels, PeerJS, a host player acting as the server, room or join codes - or when online players see different game states (desync), movement is jittery or rubber-bands, joins fail on some networks or mobile data, the game breaks when the host leaves or a tab reloads, or two-player testing is needed from one machine.
---

# P2P Multiplayer

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

Browser P2P works well for small rooms (2-8 players, friends sharing a code) when one browser is the authority. It fails when every peer simulates on its own and "syncs" afterwards, when join codes collide, when the host's tab is closed, and when the only test was one tab talking to itself.

## By level

Online play is either in the brief or not; when it is, the level decides how far to go.

| Level | Apply |
|---|---|
| prototype | Host-authoritative, join code, two-tab test. Reconnection off. |
| demo | + heartbeat timeouts, "host left" screen, test on two machines. |
| polished | + reconnection into the same slot, interpolation, TURN fallback, mobile data test. |
| commercial | + host migration or a dedicated relay, rate limits, abuse reporting. |

## Pick the model

| Model | How | Fits | Breaks when |
|---|---|---|---|
| **Host-authoritative** (default) | Clients send inputs; the host simulates and sends snapshots (state or diffs) at 10-30 Hz; clients render interpolated snapshots | action games, physics, co-op, anything with `Math.random` or floats; late join | the host's machine is slow or leaves |
| **Lockstep** | Every peer sends inputs for tick N; all simulate tick N only when all inputs arrived | turn-based, puzzle, card and board games, RTS with many units | simulation is not bit-identical (floats, `Math.random`, `Date.now`, object key order), one slow peer stalls everyone |

Turn-based games: host-authoritative with reliable messages is simpler than lockstep and enough.

## Host as server with PeerJS

```js
import Peer from 'peerjs';
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' } /* + your TURN, see below */] };
const PREFIX = 'mygame-v3-';                       // game + protocol version: old builds cannot join new rooms

// host
const code = makeCode();                            // e.g. 'K7QM' from an unambiguous alphabet
const host = new Peer(PREFIX + code, { config: ICE });
host.on('error', e => { if (e.type === 'unavailable-id') retryWithNewCode(); else showError(e.type); });
host.on('connection', conn => {
  conn.on('open', () => addPlayer(conn));          // register handlers before anything else
  conn.on('data', msg => onClientMessage(conn.peer, msg));
  conn.on('close', () => markAway(conn.peer));
});

// client
const me = new Peer({ config: ICE });
me.on('open', () => {
  const conn = me.connect(PREFIX + typedCode.toUpperCase(), { reliable: true, serialization: 'json' });
  conn.on('open', () => conn.send({ t: 'hello', name: playerName, proto: 3 }));
  conn.on('data', onHostMessage);
});
me.on('error', e => showError(e.type === 'peer-unavailable' ? 'No room with this code.' : e.type));
```

- PeerJS `reliable` defaults to `false`. Use a reliable connection for inputs, chat and events; snapshots can go on a second unreliable connection (`label: 'snap'`), where a lost snapshot is replaced by the next.
- Peer IDs on the public broker are global: prefix with game and protocol version, use 4-6 characters from an alphabet without look-alikes (`ABCDEFGHJKMNPQRSTUVWXYZ23456789`), and handle `unavailable-id` by picking a new code.
- The free public PeerJS broker is for development and small games; it has no uptime promise. Run your own PeerServer for anything public.
- The host is a player too: run the host's own input through the same message path as remote inputs, so host and clients cannot drift into different rules.

## Messages and state

- Every message has a type and the protocol version on `hello`; the host rejects mismatched versions with a visible "update the game" message.
- The host validates every input (rate, range, whose turn) and never trusts client positions, scores or damage. Clients send intents (`{t:'move', dir:'left', seq: 41}`), not results.
- Snapshots carry the host tick and the last input `seq` the host processed per player; clients drop older snapshots that arrive late.
- Keep snapshots small: positions rounded (`Math.round(x * 100) / 100`), only entities that changed, ids instead of names. Data channel messages above roughly 16 KB can be fragmented or refused depending on the browser; split big state (initial world) into chunks.

## Smooth movement

- **Interpolation:** render remote entities ~100 ms (2-3 snapshot intervals) in the past, lerping between the two snapshots around that time. Never snap to each snapshot on arrival.
- **Own player:** apply own input locally right away (prediction), keep unacknowledged inputs, and when a snapshot arrives, reset to the host's state and replay inputs newer than its `seq`. Correct small errors over a few frames (`damp`), large ones instantly.
- **Input delay** (lockstep): schedule each input for tick `now + 2..4` (at 60 Hz, 33-66 ms) so it reaches all peers in time; show a small "waiting for players" marker if a tick stalls.

## Host leaving, reconnects, tabs

- `close` events do not always fire when a tab is killed or the network drops. Send a heartbeat every second and treat 5 s of silence as gone.
- A client that reloads gets a new peer id: give each player a random `playerKey` stored in `sessionStorage` (per tab, so two test tabs are two players) and send it on `hello`; the host puts a returning key back into its old slot.
- When the host leaves, every client must show "the host left" with a button back to the lobby, not a frozen game. Host migration (the oldest client becomes host from the last snapshot) is commercial-level work.
- Hidden tabs throttle timers and rAF: a host in a background tab stops simulating. Run the host simulation on a fixed-step `setInterval` or a Worker, and tell the host player to keep the tab visible.

## NAT and TURN

STUN alone connects most home networks, but fails on many corporate, school and mobile-carrier networks (symmetric NAT). Those players need a TURN relay (paid service or self-hosted coturn); the relay carries all their traffic. Without TURN, show a clear "could not connect, try another network" after ~10 s instead of an endless spinner. Pass ICE servers with the `urls` key; `url` is a deprecated spelling found in old examples. Never commit TURN credentials with long lifetimes; issue short-lived ones from a small server or accept that a public key gets used by others.

## Player text is untrusted

Names, chat and room titles come from other people's browsers. Render them with `textContent` (or the canvas `fillText`), never `innerHTML`; trim and cap length (e.g. 16 characters for names); strip control characters. Check sizes and types of every field the host receives.

## Test it

- **Two profiles, not one tab.** Run two isolated browsers (two headless Chrome instances with separate profiles, or a normal and a private window) so `localStorage`, `sessionStorage` and peer ids differ. Two headless Chromes on one machine can connect over local candidates; if no connection forms, local IPs may be hidden behind mDNS names: start Chrome with `--disable-features=WebRtcHideLocalIpsWithMdns` for the test (the playtest driver does not pass extra flags; use a normal plus a private window instead).
- Data channels do not depend on rAF, so P2P messaging can be checked in background tabs; rendering cannot (see `web-game-playtest` `--raf`).
- With the playtest driver: start the host instance, read the code with `{"eval": "window.__game.roomCode"}`, start the client instance with that code (`?join=K7QM`), then screenshot both. Expose `window.__net = { sent, received, rttMs }` in dev builds and print it from both sides.
- Check: join, play 2 minutes, reload the client (same slot), close the host (clients show "host left"), wrong code (clear message), old protocol version (clear message).
- Then test once on two real machines, one of them on mobile data.

More: [references/netcode.md](references/netcode.md) (deterministic simulation checklist, interpolation buffer code, snapshot sizes, fake latency for testing).
