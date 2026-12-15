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
second with acknowledgement piggybacking. **Local measurements**, 15 Dec 2026,
on one 8 vCPU cloud machine running the bots and `wrangler dev` together; the
rates held from 300 to 1,600 requested players:

| Mode | Messages/s per player | Range over the ramp |
|---|---|---|
| Authoritative (`Op.Snapshot` at 20 Hz) | 4.15 | 4.14-4.16 |
| Rollback (inputs + two state hashes/s) | 5.89 | 5.88-5.91 |
| Presence (one keepalive every 25 s) | 0.038 | 0.038-0.039 |

Downstream traffic is free, so the incoming count is the lever. Halving it
roughly halves the request line of the bill.

## Local capacity ramp (measured, not production)

Same machine, bots on `test-grid` and `test-rally` (60 Hz sim, 20 Hz net -
the tick rates of Volt & Moss and Tin Tussle), ramp spread over the run,
40 second hold. Every number below is a **contended local measurement**: the
generator and the Worker share 8 vCPUs and one `wrangler dev` process, so it
is a floor for Cloudflare, never a ceiling.

| Requested players | Matches | Steady population | Tick lag p95 | Snapshot p95 | Relay p95 | Peak shard occupancy | Awake shards | Result |
|---|---|---|---|---|---|---|---|---|
| 300 | 108 | 300 | 17 ms | 54 ms | 3 ms | 100 | 2 | pass |
| 400 | 160 | 400 | 17 ms | 54 ms | 5 ms | 100 | 2 | pass |
| 800 | 320 | 800 | 18 ms | 57 ms | 13 ms | 100 | 4 | pass |
| 1,200 | 480 | 1,200 | 31 ms | 80 ms | 43 ms | 100 | 5 | pass |
| 1,600 | 640 | 1,000 | 32 ms | 74 ms | 36 ms | 100 | 6 | fail |

What this supports:

- **100 matches per shard holds at the one-tick budget.** At 800 players three
  shards carried 100 matches each and a fourth took the remaining 20, all at
  18 ms p95 tick lag; at 1,200 players four shards carried 100 each and a fifth
  took the remaining 80, with the full ones at 19-25 ms against a 50 ms tick.
  `MatchShard` refuses the 101st match (`server/match-shard.ts`), so no local
  run can observe a shard above 100; `matchesPerShard = 100` in
  [tools/cost.ts](../tools/cost.ts) stays as a measured floor rather than a
  guess.
- **The local ceiling is the Worker process, not a shard.** workerd saturated
  one core (92-98 % at 800 players, 109-129 % at 1,200) while the bot process
  stayed at 0.47 of a core and the machine at 25-30 % of eight. The ceiling on
  this box is roughly 480-550 concurrent matches in one `wrangler dev`.
- **The 1,600 player run failed on match loss, not latency.** About 300
  matches were removed in two simultaneous batches (paired `opponent left` and
  `match closed` per player) while surviving matches still reported 32 ms p95.
  The suspected cause was the frame budget: `player.messages.take()` threw, and
  the shard's single `catch` removed the whole match, so one flooding client
  ended its partner's match too. That path now closes only the offender's
  socket and lets the match follow the normal 15 second grace, which is worth
  re-measuring on staging.
- **Latency at 1,200 players** (tick 31 ms, input-to-snapshot 80 ms,
  input-to-relay 43 ms p95) is the honest low-water mark for a single
  contended box; production should read better because bots and Worker no
  longer share cores.

Not measured locally: behaviour above one Worker process, CPU-time billing
filigree, and anything at 5,000 bots. Those need the staged run against
Cloudflare in [go-live.md](go-live.md) step 2.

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
