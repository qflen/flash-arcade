# Multiplayer cost model

Reproduce with `npm run cost`; the arithmetic lives in [tools/cost.ts](../tools/cost.ts).
Assumes the December 2026 Workers Paid pricing
([Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)):
$5/month subscription, 1M Durable Object requests included then $0.15/M,
400k GB-s of duration included then $12.50/M, 128 MB billed per object,
incoming WebSocket messages billed at 20:1 and outgoing messages free.
Workers requests for the router are not included; static assets are free
and a Worker request carrying a WebSocket upgrade is billed with the
Durable Object request.

## Measured inputs

Upstream application messages per connected player-second, from the local
bot ramp in [tools/loadtest](loadtest/README.md) at four control changes per
second with acknowledgement piggybacking:

| Mode | Messages/s per player |
|---|---|
| Authoritative (`Op.Snapshot` at 20 Hz) | 4.14 |
| Rollback (inputs + two state hashes/s) | 5.87 |
| Presence (one keepalive every 25 s) | 0.04 |

Downstream traffic is free, so the incoming count is the lever. Halving it
roughly halves the request line of the bill.

## Per match-hour

Two players, one hundred matches sharing a shard, so each match pays for
4.6 GB-s of duration. Assuming an even split between the two modes:

| Line | Per match-hour |
|---|---|
| Billed requests (81,000 messages ÷ 20) | 1,802 |
| Request cost | $0.00027 |
| Duration (4.6 GB-s) | $0.00006 |
| **Total** | **$0.00033** |

The earlier plan estimated $0.0005; piggybacking acknowledgements onto
input changes brought it down by about a third. A round's stored result is
one key-value write, under a hundredth of a cent per thousand matches.

## Monthly

| Scenario | Concurrent matches | Requests | Monthly total |
|---|---|---|---|
| 1k daily players, 20 min each | 7 | 9.0M | **$6.20** |
| 10k daily players, 20 min each | 68 | 90M | **$18.36** |
| 10k concurrent, 4 h/day peak | 822 | 1.08B | **$211** |
| 10k concurrent, 24/7 | 4,932 | 6.50B | **$1,252** |

The last two rows include 3,000 concurrent presence sockets and the 16
presence shards they keep awake, counted only for the hours they exist.
Presence hibernates when empty, so off-peak hours cost nothing there.

Day-to-day load is request-bound; the always-on scenarios are increasingly
duration-bound, because a shard holding matches is billed 128 MB for every
wall-clock second it is awake: 66 shard-months of duration is $277 at
10k concurrent 24/7.

## Levers

- **Fewer upstream messages.** Games send on change only and the library
  caps sends at the net tick. A game that changes controls every frame at
  20 Hz costs about 20 messages/s per player instead of 4.14, which is
  nearly five times the request line. The per-game budget test in
  [tests/upstream.test.ts](../tests/upstream.test.ts) fails a game that
  exceeds the target.
- **Bigger shards.** Duration cost is linear in the number of awake shards,
  so doubling matches per shard halves that line and leaves requests
  untouched; 100 is provisional until the staged load test measures the
  real ceiling. Duration is what makes the 24/7 case expensive.
- **Rollback is the dearer mode** because of state hashes. Hashes every 30
  frames cost about 1.7 messages/s per player; hashing every 60 frames
  would save roughly 0.9 messages/s at the cost of slower divergence
  detection.
- **Peer-to-peer** for the versus games would remove match-shard traffic
  entirely and leave only lobby and presence costs.

## Not modelled

CPU time (included in duration billing for Durable Objects), Workers
requests for the router, stored results (trivial), and the `$5` minimum
being charged even at zero usage.
