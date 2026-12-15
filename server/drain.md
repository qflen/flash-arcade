# Production match drain — launch plan

Staging is a single disposable Worker. Do not use its in-place deploy
workflow for production. A code change can reset an active Durable Object,
drop its sockets and lose its in-memory matches and signing key. There is
[no reliable pre-shutdown callback](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/).
Deferred updates alone cannot guarantee a match will finish.

## Two backends, one stable router

Keep `blue` and `green` as separately named Workers with independent match
namespaces. Give the public router a service binding to each. Do not deploy
over a color still serving matches. Keep presence on the stable side with
the existing hub/shards and qualify match counts by color. No new Durable
Object class is needed.

1. Deploy the standby color, validate client compatibility, and exercise a
   party and quickplay round there. Keep the previous client protocol
   readable until its matches finish.
2. Switch new allocations to the new color, including allocations from
   pending party rooms and queues. Route new lobby connections there. Keep
   existing party joins resolvable by encoding the owning color in the
   random code's first character. Include the match color in the signed
   ticket and route reconnects to that color **before** ticket validation
   there. Do not send an old ticket to the new match namespace.
3. Send an authenticated internal drain command to the old color. Use the
   existing hub's shard reports plus a final allocation fence to find every
   occupied shard. Refuse further reservations there and prevent rematch
   votes from starting a new round. Send a binary restart notice with a
   deadline, repeated on reconnect. Each game draws “Server restarting”
   and a countdown and offers to return to the lobby for a fresh match.
4. Allow the 30-minute round cap plus disconnect grace and the results
   screen. Apply a hard wall-clock deadline as well: repeated disconnects
   can otherwise extend a paused round indefinitely. Warn again before
   closing remaining sockets. A forced closure is not a player forfeit.
   Recycle the color only once matches and outstanding lobbies are empty.
   Queue further releases rather than overwriting a draining color.

Before launch, hold both game modes open across a cutover. Check that
old matches finish, a 15-second reconnect returns to the old seat, new
matches use the new backend, presence is counted once, and the deadline
notice and return path work. Roll back by reversing new allocations and
draining the failed color, not by resetting its active objects. This
protects planned releases, not unexpected platform resets; recovery from
those requires persisted checkpoints and a separate resumption contract.
