# Online game integration

Keep [the manifest](../games/README.md) free of imports that touch browser
APIs. `games/<slug>/sim/index.ts` default-exports a `Sim<State>` from
[protocol/game.ts](protocol/game.ts). Both runtimes use that object. State
must be structured-cloneable; optional `clone(state)` can supply a faster
deep copy. No wall clock or unseeded random numbers in the simulation.

1. `init(seed)` starts a new round. `validInput(bits)` checks a complete
   unsigned 16-bit control mask (zero means neutral). Reject unknown bits
   and illegal combinations. Validate actions against game rules in `step`.
2. Each frame calls `applyInput(state, seat, bits)` for seats 0 then 1,
   even for held buttons, then `step(state)` once. **Mutate** the state.
   Keep previous controls in it for edge detection. `result(state)` returns
   `null` while playing, then `p1` (seat 0), `p2`, `draw`, or `won`/`lost`
   for the team. The server decides when the round ends.
3. `encodeSnapshot(state, base?)` returns a `Uint8Array`; `decodeSnapshot(bytes,
   base?)` reconstructs a new independent state. No base means a keyframe.
   Include all state needed to resume play. Never mutate a base.
4. `mode: 'authoritative'` uses `simHz: 60, netHz: 20` or `10,10` for a
   grid. `interpolate(predicted, from, to, alpha, local)` returns a render
   state: keep the local hero from `predicted`, blend remote positions from
   `from` to `to` by `alpha` (100 ms buffer). Don't modify snapshot history.
   `mode: 'rollback'` runs at 60 Hz. Use deterministic integer math and
   `hash(state)` returning a uint32 covering all gameplay state. Clients
   delay inputs two frames and roll back up to eight frames.

## Client

```ts
import { connect, watchPresence } from '../../net/client/index.ts';
import sim from './sim/index.ts';

const stopPresence = watchPresence(game.slug, counts => drawCounts(counts));
const session = connect({
  slug: game.slug, sim, launch,
  onStatus(status) {
    if (status.phase === 'playing') stopPresence();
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
Stop presence on exit, and subscribe again on return to a lobby. The portal
uses `watchPresence(null, callback)`; counts are `{total, games}` by slug.
