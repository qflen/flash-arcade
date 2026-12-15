# Online game integration

Keep [the manifest](../games/README.md) free of imports that touch browser
APIs. `games/<slug>/sim/index.ts` default-exports a `Sim<State>` from
[protocol/game.ts](protocol/game.ts). Both runtimes use that object. State
must be structured-cloneable; optional `clone(state)` can supply a faster
deep copy. No wall clock or unseeded random numbers in the simulation.

1. `init(seed, context?)` starts a new round. Online, the server supplies
   `context: { mode: 'party' | 'quickplay', host: Seat }`. In a party the
   host follows the creator across side swaps. Keep this in your snapshot
   if it affects match rules. `validInput(bits)` checks a complete
   unsigned 16-bit control mask (zero means neutral). Reject unknown bits
   and illegal combinations. Validate actions against game rules in `step`.
2. Each frame calls `applyInput(state, seat, bits)` for seats 0 then 1,
   even for held buttons, then `step(state)` once. **Mutate** the state.
   Keep previous controls in it for edge detection. `result(state)` returns
   `null` while playing, then `p1` (seat 0), `p2`, `draw`, or `won`/`lost`
   for the team. The server decides when the round ends.
3. `encodeSnapshot(state, base?)` returns a `Uint8Array`; `decodeSnapshot(bytes,
   base?)` reconstructs a new independent state. No base means a keyframe.
   Include all state needed to resume play. Never mutate a base. Aim for
   <1 KiB deltas and <16 KiB keyframes (64 KiB hard limit). Use `Writer`
   and `Reader` in `protocol/wire.ts`: `uint` for unsigned varints, `u16`
   for integers, `position` for coordinates quantised to 16 bits.
4. `mode: 'authoritative'` uses `simHz: 60, netHz: 20` or `10,10` for a
   grid. `interpolate(predicted, from, to, alpha, local)` returns a render
   state: keep the local hero from `predicted`, blend remote positions from
   `from` to `to` by `alpha` (100 ms buffer). Don't modify snapshot history.
   `mode: 'rollback'` runs at 60 Hz. Use deterministic integer math and
   `hash(state)` returning a uint32 covering all gameplay state. Clients
   delay inputs two frames and roll back up to eight frames.

## Client

```ts
import { connect } from '../../net/client/index.ts';
import sim from './sim/index.ts';

const session = connect({
  slug: game.slug, sim, launch,
  onStatus(status) {
    drawLobby(status);
  },
});
```

`connect` takes `party`, `join`, or `quickplay` launches. Handle `title`
and `solo` locally. Draw the lobby yourself. See [types.ts](client/types.ts)
for the complete status union. Show `link` when `hosting`. On
`still-searching` (30 s), offer solo/CPU while the search continues.
Pause local practice on `playing` and use `seat`. Render `session.sample()`
as read-only; it is `null` before the first state. Call `session.input(bits)`
on changes, including `input(0)` on blur. The library runs its own clock.
`reconnecting` and `opponent-disconnected` are temporary; `opponent-left`
ends the session. `session.forfeit()` ends a round. In `finished`, read
`result`, `forfeitedBy`, `voted` and `opponentVoted`; `session.rematch()`
votes for another round with swapped seats. `session.close()` leaves.
`status.restartAt` is set while a deployed backend is draining. Show the
remaining time, and stop offering rematch (`session.rematch()` is ignored).
A session that ends because of the restart reports `error` with
`reason: 'Server restarted. Start a new match.'` rather than
`opponent-left`. Releases are described in [server/drain.md](../server/drain.md).

The portal owns one `watchPresence(null, callback)` on the wall or
`watchPresence(game.slug, callback)` in a game frame and calls the returned
cleanup function on exit. Don't subscribe a second time in the game. During
a match the watcher switches to cached HTTP and the match shard reports
the players. Counts are `{total, games}` by slug.

## Two-browser test

In `tests/<slug>.spec.ts`, call `multiplayer` from `./multiplayer.ts` with:

- `slug` and `read(page)` returning `{status, phases, frames}` (current
  status, observed phase history, and number of gameplay renders).
- `play(p1, p2)` driving both players and checking that each sees both
  inputs. Return the expected official `Result`; allow at least two more
  seconds of gameplay for performance sampling.
- `action(page, name)` invoking `rematch`, `forfeit` or `leave` in the game.
- Optional `acceptInvite(guest)` after invite navigation, `finish(p1,p2)`
  for party decisions after FPS sampling, and `roundTimeout` in ms for
  the official result (default 20,000; test budget adds 30,000).

See `tests/multiplayer.spec.ts` for the complete example.
Run `npm test -- tests/<slug>.spec.ts`.
Key scripted tests on simulation state (hero position, pickups, scores), never on
wall-clock step counts: acknowledgements arrive within a second, so an input's
stamped frame can shift by a frame or two between runs.

The harness uses two isolated Chromium contexts, 4×
CPU slowdown and ordered WebSocket delivery with 120 ± 30 ms round trip
and delayed retransmission of 2% of messages. The party case checks a
completed round, both votes, side swap and forfeit. Quickplay checks
reconnection and departure. The example games exist only in the separate
`dist-e2e` and `tests/worker.ts` builds.
